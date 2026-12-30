/* interaction-check.js — 中西藥交互「只列配對與來源」的純函式層(D38,Ting 2026-11-25 核准「Approve D38」)。
 *
 * 零 DOM、node 可直接 require;真值表 scripts/validate-interaction-check.js。
 * 畫面:app.js 病例頁「交互檢查」卡 + 用藥列的針刺注意;js/preshift.js 診前單。
 *
 * 三層分開回傳,**絕不混在一起**(設計 §4):
 *   A 有記載的配對  —— 索引(buildIndex)裡 藥 × (中藥 / 方中的中藥 / 補充劑) 的列,逐字帶來源。
 *   B 兩張卡都標了同一類風險 —— 藥卡 integrative_clinical_flags × 中藥卡 safety_flags / 補充劑 interaction_flags,
 *     透過 data/config/integrative_flag_crosswalk.json。**這不是交互作用的宣稱**,措辭固定,見 TEXT.tierBNote。
 *   C 針刺注意 —— 藥卡自己的 acupuncture_note_zh / _en,逐字。
 *
 * 系統不判斷嚴重度、不擋處方、不跳視窗。「沒命中」永遠寫「已比對 N 條…這不代表安全」,
 * 「無交互作用」這幾個字不准出現(真值表會掃)。
 *
 * 沒得比也要說(2026-12-24):卡片在、但那一層要讀的欄位是空的(藥卡沒標風險類別、中藥卡沒有 safety_flags、
 * 藥卡沒寫針刺注意……)→ 進 gaps,畫面列出名字與缺哪一塊。過去三層都不出聲,
 * 只剩「沒有兩張卡都標了同一類風險」,讀起來像查過沒事。這裡只說哪張卡缺什麼,不判斷那個藥有沒有風險。
 *
 * 單一形狀:畫面只讀 buildIndex 的輸出,不直接讀藥卡的 herb_drug_interactions_graded ——
 * 之後非標籤來源的 herb_drug_edges.json(第 3 期)也併進同一個 buildIndex,畫面不用改。
 * (設計原本寫「建置時產生索引」;改成執行時由同一個函式推出,驗證器呼叫的也是這個函式,形狀只有一種。)
 */
(function (global) {
  "use strict";

  const str = (v) => (v === null || v === undefined ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const recs = (K, key) => arr(K && K[key] && K[key].records);

  const TEXT = {
    noCard: "⊘ 未做安全檢查:知識庫沒有這張卡",
    noAgentId: "⊘ 未做安全檢查:這筆用藥沒有連到知識庫卡片",
    noComposition: "⊘ 此方沒有結構化組成,未比對",
    notInKnowledge: "⊘ 知識庫裡找不到這個項目,未比對",
    tierAHeading: "有記載的配對",
    tierBHeading: "兩張卡都標了同一類風險",
    tierBNote: "這不是交互作用的證據:只是藥卡和中藥卡各自標了同一類要審核的風險。判斷是醫師的。",
    tierCHeading: "針刺注意(藥卡原文)",
    noPrescription: "沒有可比對的處方或中藥 / 補充劑。",
    noActiveDrug: "目前沒有「使用中 / 需要時」的用藥。",
    legacyCard: "⊘ 沒有比對:連到的是舊版藥物資料,改連到新的藥卡才會比對",
    herbNoCard: "⊘ 方裡這一味沒有連到中藥卡,未比對",
    rxTextOnly: "⊘ 只有文字,沒有連到方劑卡或中藥卡,未比對",
    statusUnknown: "⊘ 用藥狀態不明,未比對;先確認還有沒有在吃",
    noDrugCard: "沒有比對:目前用藥裡沒有連到藥卡的西藥;這不代表安全。",
    notAssurance: "沒有提醒不代表沒有風險。",
  };
  // 「為什麼沒有比對」的短句,跟名字併成一組顯示。英文對照在 js/clinical-brief-ui.js 的 GAP_WHY_EN(真值表守著兩邊一致)。
  const WHY = {
    noCard: "知識庫沒有這張卡",
    noAgentId: "沒有連到知識庫卡片",
    legacyCard: "連到舊版藥物資料",
    statusUnknown: "用藥狀態不明",
    noComposition: "此方沒有結構化組成",
    notInKnowledge: "知識庫裡找不到這個項目",
    herbNoCard: "方裡這一味沒有連到中藥卡",
    rxTextOnly: "只有文字,沒有連到方劑卡或中藥卡",
    drugNoRows: "藥卡沒有記載中藥或補充劑的配對",
    drugNoFlags: "藥卡沒有標風險類別",
    herbNoFlags: "中藥卡沒有標風險類別",
    suppNoFlags: "補充劑卡沒有標交互類別",
    noHerbClass: "藥卡標的風險,中藥卡沒有對應的類別",
    noSuppClass: "藥卡標的風險,補充劑卡沒有對應的類別",
    noBothClass: "藥卡標的風險,中藥卡和補充劑卡都沒有對應的類別",
    noCrosswalk: "風險類別對照表沒有載入",
    noNote: "藥卡沒有寫針刺注意",
    medTextOnly: "只有文字,沒有連到藥卡",
  };
  // 有卡、沒命中:一定帶比對了幾條。0 條 = 沒有資料可比,直接這樣說(「已比對 0 條…沒有符合」讀起來像查過)。
  const noHitText = (n) => (n > 0 ? `已比對 ${n} 條有記載的配對,沒有符合;這不代表安全。` : "沒有比對:藥卡沒有記載任何中藥或補充劑的配對;這不代表安全。");
  const NO_RX = /^(?:無|沒有|沒開藥?|未開藥?|無處方|none|no herbs?|n\/?a|[-—]+)[\s。.]*$/i;
  /** A 層沒命中時的整句。r = check() 的結果。 */
  const noHitTextA = (r) => (r.hasDrugCard ? noHitText(r.comparedA) : TEXT.noDrugCard);

  // 標籤列 evidence 的顯示字;查不到的值顯示「證據等級未標」,不印生 enum。
  const EVIDENCE_LABELS = {
    documented_clinical: "標籤記載",
    pharmacokinetic: "可能影響血中濃度",
    pharmacodynamic: "可能影響藥效",
    unknown: "標籤未分級",
  };
  const evidenceLabel = (v) => EVIDENCE_LABELS[str(v)] || "證據等級未標";

  // 名稱:中文 → 英文。兩個都沒有時顯示「(卡片沒有名稱)」—— 不印 id(卡面不准出現記錄 id)。
  const nameOf = (r) => str(r && (r.name_zh || r.name_en || r.generic_name_en)).trim() || "(卡片沒有名稱)";

  function lookup(K, id) {
    const s = str(id).trim();
    if (!s) return null;
    const sections = s.startsWith("drug.") ? ["pharmDrugs"]
      : s.startsWith("supp.") ? ["supplementRecords"]
      : s.startsWith("med.") ? ["medications"]
      : s.startsWith("herb.") ? ["herbs"]
      : s.startsWith("formula.") ? ["formulas"]
      : [];
    for (const sec of sections) {
      const hit = recs(K, sec).find((r) => r && r.id === s);
      if (hit) return { record: hit, section: sec };
    }
    return null;
  }

  /** 單一形狀的交互索引。目前只有標籤來源(藥卡 herb_drug_interactions_graded 裡 `with` 指得到卡片的列)。
   *  `with` 是空的那幾列(標籤寫的植物知識庫沒有卡)不進索引 —— 它們仍在藥卡上顯示,這裡無從配對。 */
  function buildIndex(K) {
    const out = [];
    for (const d of recs(K, "pharmDrugs")) {
      arr(d.herb_drug_interactions_graded).forEach((row, i) => {
        const other = str(row && row.with).trim();
        if (!other) return;
        const kind = other.startsWith("herb.") ? "herb" : other.startsWith("supp.") ? "supp" : other.startsWith("formula.") ? "formula" : "";
        if (!kind) return;
        out.push({
          id: `label:${d.id}#${i}`,
          origin: arr(row.sources).every((x) => /^dailymed:/.test(str(x))) ? "label" : "reference",
          direction: "caution",
          drugId: d.id,
          otherId: other,
          otherKind: kind,
          labelEn: str(row.with_label_en),
          labelZh: str(row.with_label_zh),
          effectZh: str(row.effect_zh),
          effectEn: str(row.effect_en),
          evidence: str(row.evidence),
          evidenceLabel: evidenceLabel(row.evidence),
          sources: arr(row.sources).map(str).filter((x) => x.trim()),
          noteZh: str(row.note_zh),
        });
      });
    }
    return out;
  }

  function crosswalkOf(K) {
    const cw = K && K.integrativeFlagCrosswalk;
    return {
      classes: arr(cw && cw.risk_classes),
      drugLabels: (cw && cw.drug_flag_labels) || {},
      suppLabels: (cw && cw.supplement_flag_labels) || {},
    };
  }
  // 藥卡旗標的中文名:對照表沒有的旗標不顯示(回 ""),不印生 enum。
  function drugFlagLabel(K, flag) {
    const l = crosswalkOf(K).drugLabels[str(flag)];
    return l ? str(l.name_zh || l.name_en) : "";
  }
  // 中藥卡旗標的中文名:用既有的 safetyFlagVocabulary;查不到不顯示。
  function herbFlagLabel(K, flag) {
    const v = K && K.safetyFlagVocabulary;
    const f = arr(v && v.flags).find((x) => x && x.id === str(flag));
    return f ? str(f.name_zh || f.name_en) : "";
  }
  // 補充劑卡旗標的名稱 { zh, en }。對照表沒有的旗標回 null:畫面不列那個標籤、不印生 enum,
  // 備註全文照樣顯示。沒登記的旗標由 validate-interaction-check.js 擋在入庫前。
  function suppFlagLabel(K, flag) {
    const l = crosswalkOf(K).suppLabels[str(flag)];
    return l ? { zh: str(l.name_zh), en: str(l.name_en) } : null;
  }

  /* B 層命中時,把中藥卡自己寫到「這一類藥」的警語句逐字帶出來(2026-12-30):只印類別名看不出原因,
   * 也看不出「依據是補充劑,不是煎劑」這種限制。只挑句子、不改寫;卡上沒寫到就是空的,不補字。
   * 要對到藥名或藥類才算 —— 「有鎮靜安神作用」講的是證型,不是交互。 */
  const HERB_QUOTE_TERMS = {
    bleeding: /抗凝|抗血小板|血液稀釋|防止血栓|華法林|warfarin|heparin|阿司匹[林靈]|阿斯匹[林靈]/i,
    glucose: /降(?:血)?糖[^，。；]{0,8}藥|胰島素|insulin|metformin|糖尿病藥|降糖或降壓藥|降(?:血)?糖.*(?:交互作用|安全)審核/i,
    blood_pressure_therapy: /降(?:血)?壓藥|降血壓\/降血糖藥|降壓方向/,
    sedation: /鎮靜(?:劑|藥)|安眠藥|苯二氮|benzodiazepine|巴比妥|麻醉劑/i,
    diuretic_therapy: /利尿劑|利尿藥/,
    immune: /免疫抑制|tacrolimus/i,
    mao_inhibitor: /MAOI|單胺氧化酶/i,
    heart_rhythm: /強心苷|地高辛|digoxin|抗心律|antiarrhythmic|心律不整/i,
    low_potassium: /低血鉀|電解質|利尿劑|強心苷|心臟糖苷/,
    low_blood_pressure: /低血壓/,
  };
  const SOURCE_REMARK = /不沿用/;   // 講資料來源怎麼取捨的句子,不是給開方看的警語
  function herbQuotes(record, classId) {
    const re = HERB_QUOTE_TERMS[str(classId)];
    if (!re || !record) return [];
    return [...new Set([...arr(record.contraindications_zh), ...arr(record.cautions_zh)]
      .filter((x) => typeof x === "string").map((x) => x.trim()).filter((x) => x && re.test(x) && !SOURCE_REMARK.test(x)))];
  }

  const isActive = (e) => e && (e.status === "current" || e.status === "prn");
  // 沒寫狀態、或寫 unknown:不知道還有沒有在吃 → 不當成在用去比,但要說沒比(跟診前卡「狀態不明」同一把尺)
  const isUnsure = (e) => !!e && ["", "unknown"].includes(str(e.status).trim());

  /** 把處方展開成中藥清單。formulaLinks / herbLinks 是 id(SOAP 的 picker 存的就是 id)。 */
  function expandPrescription(K, rx) {
    const herbs = new Map();   // herbId → { herbId, name, via: [{ kind, formulaId, formulaName }] }
    const unresolved = [];     // { id, name?, text, why }
    const addHerb = (herbId, via) => {
      const hit = lookup(K, herbId);
      if (!hit) { unresolved.push({ id: herbId, text: TEXT.notInKnowledge, why: WHY.notInKnowledge }); return; }
      const cur = herbs.get(herbId) || { herbId, name: nameOf(hit.record), via: [] };
      cur.via.push(via);
      herbs.set(herbId, cur);
    };
    for (const fid of arr(rx && rx.formulaLinks).map(str).filter(Boolean)) {
      const hit = lookup(K, fid);
      if (!hit) { unresolved.push({ id: fid, text: TEXT.notInKnowledge, why: WHY.notInKnowledge }); continue; }
      const comp = arr(hit.record.composition).filter((c) => c && str(c.herb_id).startsWith("herb."));
      if (!comp.length) { unresolved.push({ id: fid, name: nameOf(hit.record), text: TEXT.noComposition, why: WHY.noComposition }); continue; }
      // 組成表裡沒有 herb_id 的那一味(例:龜鹿二仙膠的鹿角)也要說沒比對,不能因為別味有連就整首當作比過
      for (const c of arr(hit.record.composition)) {
        if (c && !str(c.herb_id).startsWith("herb.")) unresolved.push({ id: fid, name: `${nameOf(hit.record)}的${str(c.herb_zh || c.name_zh || c.herb_en || c.name_en).trim() || "一味藥"}`, text: TEXT.herbNoCard, why: WHY.herbNoCard });
      }
      const seen = new Set();
      for (const c of comp) {
        if (seen.has(c.herb_id)) continue;
        seen.add(c.herb_id);
        addHerb(c.herb_id, { kind: "formula", formulaId: fid, formulaName: nameOf(hit.record) });
      }
    }
    for (const hid of arr(rx && rx.herbLinks).map(str).filter(Boolean)) addHerb(hid, { kind: "herb" });
    return { herbs: [...herbs.values()], unresolved };
  }

  const viaText = (via) => {
    const names = arr(via).filter((v) => v.kind === "formula").map((v) => v.formulaName);
    const direct = arr(via).some((v) => v.kind === "herb");
    const exposure = arr(via).some((v) => v.kind === "exposure");
    const parts = [];
    if (names.length) parts.push(`在${[...new Set(names)].join("、")}裡`);
    if (direct) parts.push("單味開立");
    if (exposure) parts.push("病人自己在用");
    return parts.join(";");
  };

  /* 「目前用藥」文字欄裡、用藥清單沒有的藥名(SOL S9-2b/S9-3:沒連到藥卡的不准靜默略過,也不准算比過)。
   * 認不認得都列:這裡不判斷是不是藥,只拿掉劑量、頻率和「無」。covered = 已經在清單裡的名稱。 */
  const DOSE_WORDS = /\d+(?:[.,/]\d+)*\s*(?:mcg|mg|g|ml|iu|units?|%|毫克|公克|毫升|顆|粒|錠|包|次|天|週|月)?|\b(?:tabs?|tablets?|caps?|capsules?|pills?|once|twice|daily|weekly|qd|bid|tid|qid|qhs|qam|qpm|prn|po|as needed|a day|per day|every|day|night|morning|at bedtime|with food|times?|x)\b|每日|每天|每晚|每週|早上|晚上|睡前|飯後|飯前|需要時|一次|一天/gi;
  const NO_MED_TEXT = /^(?:無|没有|沒有|否認|目前)*(?:無|没有|沒有|否認)(?:用藥|服藥|西藥|任何藥物?)?$|^(?:none|nil|n\/a|no (?:known |current )?(?:meds?|medications?|medicines?)|denies(?: any)? (?:meds?|medications?))$|^[-—\s.。]*$/i;
  function medTextItems(text, covered) {
    const known = arr(covered).flatMap((x) => str(x).split(/[\s(（/]+/)).map((x) => x.toLowerCase().replace(/[)）]/g, "")).filter((x) => /[\u4e00-\u9fff]{2,}|[a-z]{4,}/.test(x));
    return [...new Set(str(text).split(/[\n;；,，、]/).map((x) => x.trim()).filter((x) => x && !NO_MED_TEXT.test(x)
      && x.replace(DOSE_WORDS, "").replace(/[^A-Za-z\u4e00-\u9fff]/g, "").length >= 2 && !known.some((k) => x.toLowerCase().includes(k))))];
  }

  /** 主函式。input = { exposures: case.agentExposures, formulaLinks, herbLinks }
   *  exposures 裡 status ∈ {current, prn} 的才算「目前用藥」。
   *  agentId 是 herb.* / formula.* 的暴露(病人在別處拿的中藥)也算進中藥那一側。 */
  function check(K, input) {
    const exposures = arr(input && input.exposures).filter(isActive);
    const index = buildIndex(K);
    const drugs = [];
    const supps = [];            // 補充劑:既是 A/B 的「另一側」,本身也可能有卡
    const rxHerbs = expandPrescription(K, input);
    const herbMap = new Map(rxHerbs.herbs.map((h) => [h.herbId, h]));
    // 處方欄只有文字、沒有連到任何卡片 → 沒有東西可以展開,要說出來。整欄只寫「無 / none」不算有處方。
    const rxText = str(input && input.rxText).trim();
    if (rxText && !NO_RX.test(rxText) && !arr(input.formulaLinks).length && !arr(input.herbLinks).length) {
      rxHerbs.unresolved.push({ id: "", name: "處方欄", text: TEXT.rxTextOnly, why: WHY.rxTextOnly });
    }

    for (const e of exposures) {
      const id = str(e.agentId).trim();
      const label = str(e.nameText).trim();
      if (id.startsWith("herb.") || id.startsWith("formula.")) {
        // 病人自己在吃的中藥 / 中成藥:併進中藥那一側
        const extra = expandPrescription(K, id.startsWith("herb.") ? { herbLinks: [id] } : { formulaLinks: [id] });
        for (const h of extra.herbs) {
          const cur = herbMap.get(h.herbId) || { herbId: h.herbId, name: h.name, via: [] };
          cur.via.push(...h.via.map((v) => (v.kind === "herb" ? { kind: "exposure" } : v)));
          herbMap.set(h.herbId, cur);
        }
        rxHerbs.unresolved.push(...extra.unresolved);
        continue;
      }
      const hit = lookup(K, id);
      // med.* 是舊版名單(D15,只留給舊病例解析),三層都不讀它 → 算沒比對,不能因為「查得到」就當作比過
      const miss = !id ? "noAgentId" : !hit ? "noCard" : hit.section === "medications" ? "legacyCard" : "";
      const row = {
        exposureId: str(e.id), agentId: id,
        name: label || (hit ? nameOf(hit.record) : ""),
        names: hit ? [hit.record.name_zh, hit.record.name_en, hit.record.generic_name_en, ...arr(hit.record.brand_names)].map(str).filter(Boolean) : [],
        checked: !miss,
        reason: miss ? TEXT[miss] : "", why: miss ? WHY[miss] : "",
        section: hit ? hit.section : "",
        flags: [], acupunctureNote: null, comparedRows: 0,
      };
      if (hit && hit.section === "pharmDrugs") {
        row.flags = arr(hit.record.integrative_clinical_flags).map(str).filter(Boolean)
          .map((f) => ({ id: f, label: drugFlagLabel(K, f) }));
        const zh = str(hit.record.acupuncture_note_zh).trim(), en = str(hit.record.acupuncture_note_en).trim();
        row.acupunctureNote = zh || en ? { zh, en } : null;
        row.comparedRows = index.filter((x) => x.drugId === id).length;
      }
      if (hit && hit.section === "supplementRecords") {
        supps.push({ suppId: id, name: row.name, record: hit.record });
      }
      drugs.push(row);
    }
    const unsure = arr(input && input.exposures).filter(isUnsure).map((e) => {
      const hit = lookup(K, e.agentId);
      return { id: str(e.agentId).trim(), name: str(e.nameText).trim() || (hit ? nameOf(hit.record) : "(未命名的用藥)"), text: TEXT.statusUnknown, why: WHY.statusUnknown };
    });
    const herbs = [...herbMap.values()];
    // Deduplicate active drug and supplement records by canonical ID so duplicate active
    // exposures (e.g., current + prn for the same agent) never duplicate tierA/B/C/gaps
    // or double-count comparedA.
    const seenDrugIds = new Set();
    const drugRows = [];
    for (const d of drugs) {
      if (d.section !== "pharmDrugs" || seenDrugIds.has(d.agentId)) continue;
      seenDrugIds.add(d.agentId);
      drugRows.push(d);
    }
    const seenSuppIds = new Set();
    const uniqueSupps = [];
    for (const s of supps) {
      if (seenSuppIds.has(s.suppId)) continue;
      seenSuppIds.add(s.suppId);
      uniqueSupps.push(s);
    }
    supps.length = 0;
    supps.push(...uniqueSupps);

    // ── A ──
    const tierA = [];
    for (const d of drugRows) {
      for (const x of index.filter((r) => r.drugId === d.agentId)) {
        const h = x.otherKind === "herb" ? herbMap.get(x.otherId) : null;
        const s = x.otherKind === "supp" ? supps.find((p) => p.suppId === x.otherId) : null;
        if (!h && !s) continue;
        tierA.push({
          drugId: d.agentId, drugName: d.name,
          otherId: x.otherId, otherKind: x.otherKind, otherName: h ? h.name : s.name,
          via: h ? viaText(h.via) : "病人在用的補充劑",
          labelOnSource: x.labelEn || x.labelZh,
          effectZh: x.effectZh, effectEn: x.effectEn,
          evidenceLabel: x.evidenceLabel, sources: x.sources, noteZh: x.noteZh,
        });
      }
    }

    // ── B ──
    const { classes } = crosswalkOf(K);
    const tierB = [];
    for (const d of drugRows) {
      const dflags = new Set(d.flags.map((f) => f.id));
      for (const rc of classes) {
        const dHit = arr(rc.drug_flags).filter((f) => dflags.has(f));
        if (!dHit.length) continue;
        for (const h of herbs) {
          const hr = lookup(K, h.herbId);
          const hflags = arr(hr && hr.record.safety_flags).map(str);
          const oHit = arr(rc.herb_flags).filter((f) => hflags.includes(f));
          if (!oHit.length) continue;
          tierB.push({
            riskClassId: str(rc.id), riskName: str(rc.name_zh),
            drugId: d.agentId, drugName: d.name,
            drugFlags: dHit.map((f) => ({ id: f, label: drugFlagLabel(K, f) })),
            otherId: h.herbId, otherKind: "herb", otherName: h.name, via: viaText(h.via),
            otherFlags: oHit.map((f) => ({ id: f, label: herbFlagLabel(K, f) })),
            otherQuotes: herbQuotes(hr.record, rc.id),
          });
        }
        for (const s of supps) {
          const notes = arr(s.record.key_safety_notes).filter((n) => n && arr(n.interaction_flags).some((f) => arr(rc.supplement_flags).includes(str(f))));
          if (!notes.length) continue;
          const oHit = [...new Set(notes.flatMap((n) => arr(n.interaction_flags).map(str)).filter((f) => arr(rc.supplement_flags).includes(f)))];
          tierB.push({
            riskClassId: str(rc.id), riskName: str(rc.name_zh),
            drugId: d.agentId, drugName: d.name,
            drugFlags: dHit.map((f) => ({ id: f, label: drugFlagLabel(K, f) })),
            otherId: s.suppId, otherKind: "supp", otherName: s.name, via: "病人在用的補充劑",
            otherFlags: oHit.map((f) => ({ id: f, label: (suppFlagLabel(K, f) || { zh: "" }).zh })),
            // 補充劑卡的備註本身就掛著這個旗標 → 逐字引用,不改寫
            otherQuotes: notes.map((n) => str(n.note_zh || n.note_en).trim()).filter(Boolean),
          });
        }
      }
    }

    // 比了哪幾類(scopeB:每一側、每個藥各比了什麼)、哪幾項在這一層完全沒得比(gaps.B)。
    //   藥卡沒有旗標          → 不管這次有沒有處方都列:少的不只是配對,診前單的出血風險提醒也讀同一個欄位。
    //   有旗標、但對側沒有對應類別 → 只在有對側、而且兩側都比不到時列(比得到一側的,scopeB 已經寫明是哪一側)。
    //   中藥 / 補充劑沒有旗標 → 只在「至少一個藥比得到那一側」時列,不然點名了也沒有意義。
    const sides = [
      herbs.length ? { side: "中藥", key: "herb_flags" } : null,
      supps.length ? { side: "補充劑", key: "supplement_flags" } : null,
    ].filter(Boolean);
    const noClassWhy = !classes.length ? WHY.noCrosswalk : sides.length === 2 ? WHY.noBothClass : supps.length ? WHY.noSuppClass : WHY.noHerbClass;
    const scopeB = [];
    const gapsB = [];
    for (const d of drugRows) {
      if (!d.flags.length) { gapsB.push({ id: d.agentId, name: d.name, why: WHY.drugNoFlags }); continue; }
      const mine = sides.map((s) => ({ side: s.side, drugId: d.agentId, drugName: d.name,
        classes: classes.filter((rc) => arr(rc[s.key]).length && d.flags.some((f) => arr(rc.drug_flags).includes(f.id))).map((rc) => str(rc.name_zh || rc.name_en)) }))
        .filter((x) => x.classes.length);
      scopeB.push(...mine);
      if (sides.length && !mine.length) gapsB.push({ id: d.agentId, name: d.name, why: noClassWhy });
    }
    if (scopeB.some((x) => x.side === "中藥")) {
      for (const h of herbs) {
        const hr = lookup(K, h.herbId);
        if (!arr(hr && hr.record.safety_flags).length) gapsB.push({ id: h.herbId, name: h.name, why: WHY.herbNoFlags });
      }
    }
    if (scopeB.some((x) => x.side === "補充劑")) {
      // 補充劑卡的規格(SUPP_CARD_TEMPLATE)要求每條備註都標交互旗標,空陣列 = 標過、沒有 → 算比過;整張卡沒有這個欄位才算沒得比
      for (const s of supps) {
        if (!arr(s.record.key_safety_notes).some((n) => n && Array.isArray(n.interaction_flags))) gapsB.push({ id: s.suppId, name: s.name, why: WHY.suppNoFlags });
      }
    }
    const gaps = {
      A: drugRows.filter((d) => !d.comparedRows).map((d) => ({ id: d.agentId, name: d.name, why: WHY.drugNoRows })),
      B: gapsB,
      C: drugRows.filter((d) => !d.acupunctureNote).map((d) => ({ id: d.agentId, name: d.name, why: WHY.noNote })),
    };

    // 同一組 藥 × 東西 已經有 A(有記載的配對)時,B 不再重列 —— A 是更強的那一層,重列只會稀釋它。
    const aPairs = new Set(tierA.map((a) => a.drugId + "|" + a.otherId));
    for (let i = tierB.length - 1; i >= 0; i--) if (aPairs.has(tierB[i].drugId + "|" + tierB[i].otherId)) tierB.splice(i, 1);

    // ── C ──
    const tierC = drugRows.filter((d) => d.acupunctureNote).map((d) => ({ drugId: d.agentId, drugName: d.name, noteZh: d.acupunctureNote.zh, noteEn: d.acupunctureNote.en }));

    // 處方碰到哪些風險類別(只看中藥卡 safety_flags × 對照表,不管有沒有記用藥)。
    // 診前單在「用藥清單是空的」時拿它提醒去問(2026-12-08:63 位病人結構化用藥 0 位,A/B/C 三層一直沒東西可比,畫面上看不出來)。
    const herbRisk = classes.filter((rc) => arr(rc.herb_flags).length).map((rc) => ({
      id: str(rc.id), name: str(rc.name_zh || rc.name_en),
      herbs: herbs.filter((h) => {
        const hr = lookup(K, h.herbId);
        const f = arr(hr && hr.record.safety_flags).map(str);
        return arr(rc.herb_flags).some((x) => f.includes(str(x)));
      }).map((h) => ({ herbId: h.herbId, name: h.name, via: viaText(h.via) })),
    })).filter((r) => r.herbs.length);

    // 診前單與匯出用的一份:沒有卡的藥 + B 層沒得比的 + 處方裡沒比對到的(A、C 層的空欄位太常見,只在病例頁那張卡上列)。
    // 用藥清單裡一個西藥都沒有 → 空的:沒有西藥時整件事都沒得比,診前單另有「問用藥」提醒。
    const hasMedicine = drugs.some((d) => d.section !== "supplementRecords");
    const medText = medTextItems(input && input.medText, [...drugs.flatMap((d) => [d.name, ...d.names]), ...unsure.map((u) => u.name)])
      .map((name) => ({ id: "", name: name.length > 40 ? name.slice(0, 40) + "…" : name, why: WHY.medTextOnly }));
    const notCompared = !hasMedicine ? [...unsure, ...medText] : [
      ...unsure, ...medText, ...drugs.filter((d) => !d.checked).map((d) => ({ id: d.agentId, name: d.name || "(未命名的用藥)", why: d.why })),
      ...gapsB,
      ...rxHerbs.unresolved.map((u) => ({ id: u.id, name: u.name || "處方裡的一項", why: u.why })),
    ];

    return {
      drugs, unsure, herbs, supplements: supps.map((s) => ({ suppId: s.suppId, name: s.name })), herbRisk,
      unresolved: rxHerbs.unresolved,
      tierA, tierB, tierC,
      scopeB, gaps, hasDrugCard: drugRows.length > 0, hasMedicine,
      notCompared, notComparedText: gapText(notCompared), medText,
      pastOnly: !exposures.length && arr(input && input.exposures).some((e) => e && !isUnsure(e)), noRecord: !arr(input && input.exposures).length && !str(input && input.medText).trim(),
      comparedA: drugRows.reduce((n, d) => n + d.comparedRows, 0),
      hasOtherSide: herbs.length > 0 || supps.length > 0,
    };
  }

  // 藥卡的針刺注意有 markdown 粗體(**神經軸麻醉與脊椎穿刺**)。畫面上不准印出星號:
  // boldMarks 吃「已經 escape 過的 HTML」轉成 <strong>;plainMarks 給純文字(診前單)用,只拿掉星號、字一個不少。
  const boldMarks = (escapedHtml) => str(escapedHtml).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const plainMarks = (text) => str(text).replace(/\*\*([^*]+)\*\*/g, "$1");

  /** B 層依「藥 × 風險類別」分組(一組底下列所有命中的中藥 / 補充劑),畫面一組一行,不會一味一行洗版。 */
  function groupTierB(tierB) {
    const groups = new Map();
    for (const b of arr(tierB)) {
      const k = b.drugId + "|" + b.riskClassId;
      const g = groups.get(k) || { drugId: b.drugId, drugName: b.drugName, riskClassId: b.riskClassId, riskName: b.riskName, drugFlags: b.drugFlags, items: [] };
      g.items.push(b);
      groups.set(k, g);
    }
    return [...groups.values()];
  }

  /** 同一個原因併成一組:「呋塞米、地高辛(藥卡沒有標風險類別);桃仁(中藥卡沒有標風險類別)」。沒有 → ""。 */
  function gapText(gaps) {
    const by = new Map();
    for (const g of arr(gaps)) {
      const names = by.get(g.why) || [];
      if (!names.includes(g.name)) names.push(g.name);
      by.set(g.why, names);
    }
    return [...by].map(([why, names]) => `${names.join("、")}(${why})`).join(";");
  }
  const gapNames = (gaps) => [...new Set(arr(gaps).map((g) => g.name))].join("、");
  /** B 層比了哪幾類:「中藥 × 華法林(出血類)、舍曲林(出血類、鎮靜類)」 */
  function scopeText(scopeB) {
    const by = new Map();
    for (const x of arr(scopeB)) by.set(x.side, [...new Set([...(by.get(x.side) || []), `${x.drugName}(${x.classes.join("、")})`])]);
    return [...by].map(([side, list]) => `${side} × ${list.join("、")}`).join(";");
  }

  const api = { TEXT, WHY, isUnsure, medTextItems, noHitText, noHitTextA, gapText, gapNames, scopeText, boldMarks, plainMarks, groupTierB, EVIDENCE_LABELS, evidenceLabel, buildIndex, expandPrescription, check, lookup, drugFlagLabel, herbFlagLabel, herbQuotes, HERB_QUOTE_TERMS, suppFlagLabel };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingInteractionCheck = api;
})(typeof window !== "undefined" ? window : globalThis);
