/* preshift.js — 診前單 Pre-shift 的純函式層(2026-11-20,Ting:「我可以自己選時間,因為 preceptor 可能不固定,
 * 然後添加選擇性病例(今天要看的)……有時間有病例有內容,跟勾選今天目前完成的病人,跟一個小病歷紀錄框寫心得……
 * 這些心得新增到每個病例後面加上添加時間」)。
 *
 * 零 DOM、node 可直接 require;真值表 scripts/validate-preshift.js。畫面在 js/preshift-ui.js。
 *
 * 儲存:key = acuting-preshift-v1,跟病例同一個雲端、同一個通行碼。**病例本身一個字都不改** ——
 *   這裡只存「哪天、幾點、看哪個病例(caseId)、勾了沒」與「心得(caseId + 時間戳)」。
 *   病例頁讀這份資料把心得畫在病例最後面;病例被刪了,心得還在(只加不刪)。
 *
 * 寫入一律「操作」而不是「整本換掉」:apply(op) 先重讀最新那本、在最新那本上做這一步、再寫。
 *   另一台裝置剛加了一位病人或一則心得 → 這一步疊在它上面,不會蓋掉;寫入被拒(409)→ 重讀再做一次。
 *   (藥櫃的做法是拒絕並請她重做;心得是她剛打的字,重做等於叫她重打,所以這裡改成自動疊上去。)
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "acuting-preshift-v1";
  const SCHEMA = 1;
  const MAX_NOTE_CHARS = 4000;

  const str = (v) => (v === null || v === undefined ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const isISODate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(str(s));
  // 時間可以留空(還不知道幾點);有填就要是 HH:MM
  const isTime = (s) => s === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(str(s));
  // 班表當天會變(2026-12-11 Ting:「當天的班表有可能會改,所以也要增加彈性更改的空間」)。
  // 取消 / 沒來 不刪那一列:留著、標起來、可以恢復;移出名單才是真的拿掉。
  const STATUSES = { cancelled: "已取消 Cancelled", noshow: "沒來 No-show" };
  const isStatus = (s) => s === "" || Object.prototype.hasOwnProperty.call(STATUSES, s);

  function emptyData() { return { schema: SCHEMA, days: {}, notes: [] }; }

  // 讀進來的東西不信任:形狀不對的列丟掉,但**不丟心得的字**(text 有字就留)
  function normalize(raw) {
    const d = emptyData();
    if (!raw || typeof raw !== "object") return d;
    const days = raw.days && typeof raw.days === "object" ? raw.days : {};
    for (const date of Object.keys(days)) {
      if (!isISODate(date)) continue;
      const entries = arr(days[date] && days[date].entries)
        .filter((e) => e && str(e.id) && str(e.caseId))
        .map((e) => ({
          id: str(e.id),
          caseId: str(e.caseId),
          time: isTime(str(e.time)) ? str(e.time) : "",
          done: e.done === true,
          doneAt: e.done === true ? str(e.doneAt) : "",
          addedAt: str(e.addedAt),
          status: isStatus(str(e.status)) && e.done !== true ? str(e.status) : "",
          statusAt: isStatus(str(e.status)) && str(e.status) && e.done !== true ? str(e.statusAt) : "",
        }));
      d.days[date] = { entries };
    }
    d.notes = arr(raw.notes)
      .filter((n) => n && str(n.id) && str(n.text).trim())
      .map((n) => ({
        id: str(n.id),
        caseId: str(n.caseId),            // "" = 當天的總心得,不屬於任何病例
        date: isISODate(n.date) ? str(n.date) : "",
        text: str(n.text),
        createdAt: str(n.createdAt),
      }));
    return d;
  }

  const clone = (d) => JSON.parse(JSON.stringify(d));
  const dayOf = (d, date) => (d.days[date] || (d.days[date] = { entries: [] }));

  // ── 操作(每一個都回傳新的一本,不改輸入) ──
  function addEntry(data, date, caseId, time, now, newId) {
    if (!isISODate(date)) throw new Error("日期格式不對");
    if (!str(caseId)) throw new Error("沒有選病例");
    if (!isTime(str(time))) throw new Error("時間格式要像 14:30");
    const d = clone(data), day = dayOf(d, date);
    // 同一天同一個病例只排一次:重複加 = 更新時間(另一台裝置剛好也加了同一位時不會出現兩列)
    const dup = day.entries.find((e) => e.caseId === caseId);
    if (dup) { if (str(time)) dup.time = str(time); return d; }
    day.entries.push({ id: newId("ps"), caseId: str(caseId), time: str(time), done: false, doneAt: "", addedAt: now, status: "", statusAt: "" });
    return d;
  }
  function setTime(data, date, entryId, time) {
    if (!isTime(str(time))) throw new Error("時間格式要像 14:30");
    const d = clone(data), e = arr(d.days[date] && d.days[date].entries).find((x) => x.id === entryId);
    if (!e) throw new Error("這一列已經不在名單上(可能另一台裝置移除了)");
    e.time = str(time);
    return d;
  }
  function setDone(data, date, entryId, done, now) {
    const d = clone(data), e = arr(d.days[date] && d.days[date].entries).find((x) => x.id === entryId);
    if (!e) throw new Error("這一列已經不在名單上(可能另一台裝置移除了)");
    if (done && e.status) throw new Error("這位標成「" + STATUSES[e.status] + "」,先按恢復再勾完成");
    e.done = !!done;
    e.doneAt = done ? now : "";
    return d;
  }
  // 取消 / 沒來 / 恢復("")。標了就不算完成;恢復只清狀態,時間與心得都不動。
  function setStatus(data, date, entryId, status, now) {
    if (!isStatus(str(status))) throw new Error("狀態只能是取消、沒來或恢復");
    const d = clone(data), e = arr(d.days[date] && d.days[date].entries).find((x) => x.id === entryId);
    if (!e) throw new Error("這一列已經不在名單上(可能另一台裝置移除了)");
    e.status = str(status);
    e.statusAt = e.status ? now : "";
    if (e.status) { e.done = false; e.doneAt = ""; }
    return d;
  }
  // 改到別天:從這天拿掉、加到那天(那天已經有這位 → 只更新時間,不多一列)。心得跟著病例,不用搬。
  function moveEntry(data, fromDate, entryId, toDate, time, now, newId) {
    if (!isISODate(toDate)) throw new Error("要改到哪一天?日期格式不對");
    if (toDate === fromDate) throw new Error("同一天不用改,直接改時間就好");
    if (!isTime(str(time))) throw new Error("時間格式要像 14:30");
    const e = arr(data.days[fromDate] && data.days[fromDate].entries).find((x) => x.id === entryId);
    if (!e) throw new Error("這一列已經不在名單上(可能另一台裝置移除了)");
    return addEntry(removeEntry(data, fromDate, entryId), toDate, e.caseId, str(time) || e.time, now, newId);
  }
  // 還算數的人(沒取消、沒標沒來):計數與「下一位」只看這些
  const activeEntries = (entries) => arr(entries).filter((e) => !e.status);
  // 移出名單只動排程,不碰心得,也不碰病例
  function removeEntry(data, date, entryId) {
    const d = clone(data), day = d.days[date];
    if (day) day.entries = day.entries.filter((x) => x.id !== entryId);
    return d;
  }
  // 心得只加不改不刪
  function addNote(data, note, now, newId) {
    const text = str(note && note.text).trim();
    if (!text) throw new Error("心得是空的");
    if (text.length > MAX_NOTE_CHARS) throw new Error(`心得太長(上限 ${MAX_NOTE_CHARS} 字)`);
    const date = str(note.date);
    if (date && !isISODate(date)) throw new Error("日期格式不對");
    const d = clone(data);
    d.notes.push({ id: newId("psn"), caseId: str(note.caseId), date, text, createdAt: now });
    return d;
  }

  // ── 讀 ──
  // 有時間的照時間排,沒時間的排最後(照加入順序)
  function dayEntries(data, date) {
    const list = arr(data.days[date] && data.days[date].entries).map((e, i) => ({ e, i }));
    list.sort((a, b) => {
      const ta = a.e.time || "99:99", tb = b.e.time || "99:99";
      return ta.localeCompare(tb) || a.i - b.i;
    });
    return list.map((x) => x.e);
  }
  const byCreated = (a, b) => str(a.createdAt).localeCompare(str(b.createdAt));
  function caseNotes(data, caseId) { return data.notes.filter((n) => n.caseId === caseId && caseId).sort(byCreated); }
  function dayNotes(data, date) { return data.notes.filter((n) => !n.caseId && n.date === date).sort(byCreated); }
  function datesWithEntries(data) { return Object.keys(data.days).filter((k) => data.days[k].entries.length).sort(); }

  // ── 病例摘要(只讀病例,不改) ──
  // 注意事項:安全旗標原文 + 過敏原文 + 「文字裡提到」的關鍵字(自動找的,一定附原句讓她核對)
  const KEYWORD_RULES = [
    ["pneumothorax", "氣胸 Pneumothorax", /氣胸|pneumothorax/i],
    ["pregnancy", "懷孕 / 備孕 Pregnancy / TTC", /懷孕|妊娠|孕期|備孕|試孕|不孕|pregnan|\bTTC\b|trying to conceive|\bIVF\b|\bIUI\b|embryo transfer|植入|取卵/i],
    ["hypertension", "高血壓 Hypertension", /高血壓|hypertension|\bHTN\b/i],
    ["anticoagulant", "抗凝血 / 抗血小板 Anticoagulant", /抗凝|抗血小板|血液稀釋|稀釋血液|blood[- ]?thinner|anticoagul|antiplatelet|warfarin|coumadin|apixaban|eliquis|rivaroxaban|xarelto|dabigatran|clopidogrel|plavix|heparin|enoxaparin|lovenox/i],
    ["pacemaker", "心律調節器 Pacemaker", /心律調節器|節律器|去顫器|pacemaker|\bAICD\b|(?:\bimplanted|\bcardiac|\bs\/p|\b(?:has|with) an)\s+ICD\b(?![\s-]*(?:9|10|code))|\bICD\s+(?:implant|placement|placed|device|in situ)|defibrillator/i],   // 單獨的 ICD 是診斷碼,不是去顫器
    ["seizure", "癲癇 Seizure", /癲癇|seizure|epilep/i],
    ["bleeding", "出血傾向 Bleeding disorder", /血友病|hemophilia|出血傾向|bleeding disorder|thrombocytopenia|血小板低/i],
    ["diabetes", "糖尿病 Diabetes", /糖尿病|diabet|\bDM\b|insulin|胰島素/i],
    ["cancer", "癌症 Cancer / 化療", /癌|cancer|carcinoma|chemo|化療|放療|tumou?r|腫瘤/i],
    ["redflag", "紅旗 Red flag", /red flag|紅旗|轉診|refer(ral)? to (er|ed|md)|急診/i],
  ];
  const NEGATION = /(無|沒有|否認|未曾|非|no|denies|denied|negative for|without|r\/o)\s*[:：]?\s*$/i;   // 全形冒號也算(原本兩個都是半形)
  // 家人的病:「爸爸高血壓」「family history: diabetes」。只用在慢性病 / 癌症,而且只降成「?」不拿掉 ——
  // 抗凝血、節律器、氣胸、懷孕寧可多問。「mother of two」是病人自己。
  const FAMILY = /(?:爸|媽|父親|母親|父母|家族|家人|祖父|祖母|外公|外婆|爺爺|奶奶|阿公|阿嬤|兄弟|姊妹|姐妹|哥哥|姊姊|姐姐|弟弟|妹妹|\b(?:family (?:history|hx)|fhx|father|mother|dad|mom|parents?|brother|sister|siblings?|grand(?:father|mother|parents?)|aunt|uncle)\b(?! of\b))(?:(?!病人|患者|本人|自己|自述|\b(?:patient|pt|self|she|he)\b)[^。;；.\n]){0,24}$/i;
  const FAMILY_CODES = new Set(["hypertension", "diabetes", "cancer"]);
  // 較早就診寫過、最近一診沒再寫的也要提醒;懷孕會過去、紅旗字樣多半是當次的事,只看最近一診
  const RECENT_ONLY = new Set(["pregnancy", "redflag"]);

  /* 抗凝血 / 抗血小板藥名跟診後摘要共用 js/avs.js 的 AcuTingDrugAlias(C8 Rev 2)。只加不減:上面那條字典照舊先比,
   * 這裡只補它不認得的寫法(中文藥名、Aspirin…)。avs.js 沒載入 → 只剩舊字典,跟以前一樣。
   * 過敏不等於在用:補上的寫法若緊鄰「過敏」只標「?」,不算在用。 */
  const ALLERGY_BEFORE = /(?:過敏|过敏|\ballerg(?:y|ic|ies)(?:\s+to)?)\s*[:：]?\s*$/i, ALLERGY_AFTER = /^\s*(?:過敏|过敏|allerg)/i;
  const ANTICOAG_RE = KEYWORD_RULES.find((r) => r[0] === "anticoagulant")[2];
  function extraDrugHits(text) {
    const A = global.AcuTingDrugAlias, t = str(text);
    return A ? A.findDrugMentions(t).filter((h) => !ANTICOAG_RE.test(h.word)).map((h) => ({ index: h.index, length: h.word.length, allergy: ALLERGY_BEFORE.test(t.slice(0, h.index)) || ALLERGY_AFTER.test(t.slice(h.index + h.word.length)) })) : [];
  }
  /** 旗標說的是「可能在用」。過敏欄、寫明沒有、別人的、以前用過或已停的都不算。判讀用診後摘要同一支引擎;
   *  引擎沒載入 → 當成算(跟以前一樣)。 */
  const NOT_IN_USE = new Set(["absent", "allergy", "unrelated", "other_person", "historical", "resolved"]);
  function flagInUse(a) {
    const E = global.AcuTingAVS;
    if (a.level !== "flag" || a.source === "過敏") return false;
    return !E || typeof E.explainSafetyFlags !== "function" || E.explainSafetyFlags([a.label]).some((r) => /^safety.anti(?:coagulant|platelet)$/.test(str(r.token)) && !NOT_IN_USE.has(r.state));
  }
  /** 旗標用的是舊字典不認得的藥名(阿斯匹靈…),而且說的是可能在用 */
  const flagNamesDrug = (a) => extraDrugHits(a.label).length > 0 && flagInUse(a);

  /** 這個藥名在原文裡怎麼寫的(SOL S9-1a:診前單照結帳那一套分)。回 "" = 一般提到。引擎沒載入 → ""。 */
  const ALLERGY_KIND = { allergy_only: "allergy", allergy_with_other_text: "allergy", allergy_scope_unclear: "allergy_scope", allergy_negated: "allergy_denied", allergy_but_in_use: "conflict" };
  function allergyKind(text, hit) {
    const E = global.AcuTingAVS, A = global.AcuTingDrugAlias;
    if (!E || !A || typeof E.explainSafetyFlags !== "function") return hit.allergy ? "allergy" : "";
    const s = Math.max(...[..."\n;；。"].map((c) => text.lastIndexOf(c, hit.index - 1))) + 1, rest = text.slice(hit.index).search(/[\n;；。]/);
    const seg = text.slice(s, rest < 0 ? text.length : hit.index + rest), at = hit.index - s;
    const m = A.findDrugMentions(seg).find((x) => x.index < at + hit.length && at < x.index + x.word.length);
    const row = m && E.explainSafetyFlags([seg.trim()]).find((r) => r.term === m.term && ALLERGY_KIND[r.reason]);
    return row ? ALLERGY_KIND[row.reason] : "";
  }
  /** 同一個藥同時有過敏與使用紀錄(過敏欄 × 用藥帳 × 文字)。共用結帳的 assessSafety,不另寫判讀。 */
  function allergyConflicts(item, last) {
    const E = global.AcuTingAVS;
    if (!E || typeof E.assessSafety !== "function") return [];
    const skip = new Set(["用藥", "上次西藥"]);   // 這兩格 assessSafety 自己會讀
    return E.assessSafety({ kase: item, note: last || {}, texts: textSources(item, last).filter(([k]) => !skip.has(k)) }).allergies.filter((a) => a.inUse);
  }

  function snippetAround(text, index, len) {
    const s = Math.max(0, index - 14), e = Math.min(text.length, index + len + 14);
    return (s > 0 ? "…" : "") + text.slice(s, e).replace(/\s+/g, " ").trim() + (e < text.length ? "…" : "");
  }

  /* SOAP「西藥」有兩格:自由文字 westernMeds、藥卡 medicationLinks(2026-12-28 修 bug:兩格過去都沒讀)。
   * 上次勾的藥卡 = 當時在用,跟用藥帳同一條路提醒;用藥帳已列同一個藥 → 以用藥帳為準。
   * 用藥帳寫已停 → 兩邊對不上,不說在用,只列「確認」。更早就診的藥卡也只列「確認」。 */
  const SOAP_MED = "soap_last_";
  function visitMedCards(item, note) {
    const legacy = (global.AcuTingDrugAlias || {}).LEGACY_DRUG_IDS || {}, canon = (id) => legacy[str(id)] || str(id);
    const rows = arr(item.agentExposures).filter((e) => e && str(e.agentId));
    return [...new Map(arr(note && note.medicationLinks).map((x) => str(x).trim()).filter(Boolean).map((id) => [canon(id), id])).entries()].map(([key, id]) => {
      const same = rows.filter((e) => canon(e.agentId) === key).map((e) => e.status);
      return { id, ledger: same.some((x) => x === "current" || x === "prn") ? "listed" : same.includes("stopped") ? "stopped" : "" };
    });
  }
  const lastMedExposures = (item, last) => visitMedCards(item, last).filter((m) => !m.ledger).map((m) => ({ id: SOAP_MED + m.id, agentId: m.id, agentType: "drug", status: "current" }));
  /** 「西藥」這一格給文字比對的內容:原文 + 要請她確認的藥卡(只有抗凝血 / 抗血小板藥) */
  function visitMedText(item, note, isLast) {
    const A = global.AcuTingDrugAlias;
    const cards = !A ? [] : visitMedCards(item, note).filter((m) => (isLast ? m.ledger === "stopped" : !m.ledger))
      .map((m) => { const h = A.drugById(m.id); return h ? h.term + (m.ledger ? "(已停 stopped)" : "") : ""; }).filter(Boolean);
    return [str(note.westernMeds).trim(), ...cards].filter(Boolean).join("; ");
  }

  function textSources(item, last) {
    const out = [
      ["病名", item.caseTitle], ["主訴", item.chiefComplaint], ["既往史", item.pastHistory],
      ["現病史", item.historyPresent], ["用藥", item.currentMeds], ["婦科史", item.menstrualObHistory],
      ["西醫診斷", arr(item.westernConditions).join("、")],
    ];
    if (last) out.push(["上次 S", last.subjective], ["上次 A", last.assessment], ["上次 P", last.plan], ["上次醫囑", last.advice], ["上次西藥", visitMedText(item, last, true)]);
    return out.filter(([, t]) => str(t).trim());
  }
  const questionOf = (n) => splitSupervisorField(n && n.referralOrSupervisorQuestion).question;
  function olderSources(item, last) {
    return arr(item.soapNotes).filter((n) => n && typeof n === "object" && n !== last)
      .sort((a, b) => str(b.visitDate).localeCompare(str(a.visitDate)))
      .flatMap((n) => { const w = str(n.visitDate) || "較早一診"; return [[w + " S", n.subjective], [w + " A", n.assessment], [w + " P", n.plan], [w + " 醫囑", n.advice], [w + " 西藥", visitMedText(item, n, false)], [w + " 問 preceptor", questionOf(n)]]; })
      .filter(([, t]) => str(t).trim());
  }
  /** 在這些來源裡找一條規則:確定是病人的優先;只找到否定句或家人的 → 標「?」 */
  function findMention(code, re, sources, skipConflict) {
    const g = new RegExp(re.source, re.flags.replace("g", "") + "g");
    let soft = null;
    for (const [src, t] of sources) {
      const text = str(t);
      const found = [...text.matchAll(g)].map((m) => ({ index: m.index, length: m[0].length }));
      if (code === "anticoagulant") { found.push(...extraDrugHits(text)); for (const m of found) m.kind = allergyKind(text, m); }
      for (const m of found) {
        const before = text.slice(0, m.index);
        const negated = NEGATION.test(before.slice(-12));
        const family = !negated && FAMILY_CODES.has(code) && FAMILY.test(before.slice(-48));
        const hit = { source: src, snippet: snippetAround(text, m.index, m.length), negated, family, allergy: ["allergy", "allergy_scope", "allergy_denied"].includes(m.kind), kind: m.kind || "" };
        if (m.kind === "conflict") { if (skipConflict) continue; hit.negated = false; return hit; }   // skipConflict:最上面已經列了
        if (hit.allergy) hit.negated = false;   // 「沒有阿斯匹靈過敏」說的不是「沒有在用」
        if (!negated && !family && !hit.allergy) return hit;
        soft = soft || hit;
      }
    }
    return soft;
  }

  // SOL S9-1a、1b、1d 定稿
  const ALLERGY_TAIL = { allergy: "(有過敏紀錄，尚未確認目前是否使用)", allergy_scope: "(過敏紀錄涉及的藥物不明確，請逐項確認)", allergy_denied: "(此紀錄否認對該藥過敏，但未確認用藥狀態)" };
  function attentionItems(item, last, ic) {
    const out = [];
    for (const f of arr(item.safetyFlags)) if (str(f).trim()) out.push({ level: "flag", label: str(f).trim(), source: "安全旗標" });
    for (const f of arr(last && last.safetyFlagLinks)) if (str(f).trim()) out.push({ level: "flag", label: str(f).trim(), source: "上次 SOAP 安全警示" });
    const allergies = str(item.allergies).trim();
    if (allergies && !/^(無|沒有|none|nkda|nka|no known.*|-|—)$/i.test(allergies)) out.push({ level: "flag", label: "過敏 " + allergies, source: "過敏" });
    // SOL S9-1c:過敏與使用紀錄矛盾 → 排最前面,兩項紀錄都留著
    const conflicts = allergyConflicts(item, last);
    out.unshift(...conflicts.map((a) => ({ level: "flag", code: "anticoagulant", structured: true, conflict: true, label: `重要安全提醒：${a.label} 同時有過敏及目前用藥紀錄。請在治療決策前優先確認。`, source: "過敏紀錄 × 用藥紀錄" })));
    const flagText = out.filter((x) => !x.conflict).map((x) => x.label).join(" "), older = olderSources(item, last);
    // 抗凝血的「已經是旗標了」只算說在用的旗標:過敏欄寫 warfarin、旗標寫「not on warfarin」,不能蓋掉用藥欄裡正在吃的 Eliquis
    const anticoagFlagged = out.some((x) => !x.conflict && ANTICOAG_RE.test(x.label) && flagInUse(x));
    for (const [code, label, re] of KEYWORD_RULES) {
      if (code === "anticoagulant" ? anticoagFlagged : re.test(flagText)) continue;   // 已經是旗標了,不重複
      const sources = textSources(item, last);
      if (code !== "redflag" && last) sources.push(["上次問 preceptor", questionOf(last)]);   // 這欄也放行政原文,紅旗字樣不算
      if (!RECENT_ONLY.has(code)) sources.push(...older);
      const hit = findMention(code, re, sources, conflicts.length > 0);
      if (hit) out.push({ level: hit.negated || hit.family || hit.allergy ? "maybe" : "mention", code, label: label + (hit.family ? "(可能是家人的)" : hit.allergy ? ALLERGY_TAIL[hit.kind] : ""), source: hit.source, snippet: hit.snippet, negated: hit.negated, family: hit.family, allergy: hit.allergy });
    }
    // D38:結構化用藥裡帶「出血風險」旗標的藥(藥卡 integrative_clinical_flags)。跟上面「文字提到」分開列,
    // 不合併成同一句 —— 一個是她記在用藥清單裡的事實,一個是自動在文字裡找到、要她核對的線索。
    for (const d of arr(ic && ic.drugs)) {
      if (!arr(d.flags).some((x) => x && x.id === "bleeding_risk")) continue;
      out.push({ level: "flag", code: "anticoagulant", structured: true, label: `用藥有出血風險:${str(d.name)}`, source: str(d.exposureId).startsWith(SOAP_MED) ? "上次 SOAP 西藥(藥卡旗標)" : "結構化用藥(藥卡旗標)" });
    }
    // 用藥帳只打藥名、沒選藥卡(或藥卡沒帶旗標):用共用對照認。藥名比對不是藥卡旗標,來源要寫清楚讓她核對。
    const A = global.AcuTingDrugAlias, carded = new Set(arr(ic && ic.drugs).filter((d) => arr(d.flags).some((x) => x && x.id === "bleeding_risk")).map((d) => str(d.exposureId)).filter(Boolean));
    const later = [];
    for (const e of A ? [...arr(item.agentExposures), ...lastMedExposures(item, last)] : []) {
      if (!e || carded.has(str(e.id))) continue;
      const name = str(e.nameText).trim(), byId = A.drugById(str(e.agentId)), hit = byId || A.findDrugMentions(name)[0];
      // 停用、暫停、狀態沒填:不當成在用,也不准不出聲(S9-3)
      if (hit && e.status !== "current" && e.status !== "prn") { later.push({ level: "maybe", code: "anticoagulant", verify: true, label: `${name || hit.term}：請確認目前用藥狀態及最後一次使用時間`, source: "用藥帳" }); continue; }
      if (hit) out.push({ level: "flag", code: "anticoagulant", structured: true, label: `用藥有出血風險:${name || hit.term}`, source: str(e.id).startsWith(SOAP_MED) ? "上次 SOAP 西藥(藥名比對,沒有藥卡旗標,請核對)" : "用藥帳(藥名比對,沒有藥卡旗標,請核對)" });
    }
    if (!out.some((x) => x.code === "anticoagulant")) out.push(...later);   // 別處已經提醒同一類藥就不重複
    return out;
  }

  const firstFilled = (...xs) => xs.map((x) => (Array.isArray(x) ? x.filter(Boolean).join(" · ") : str(x).trim())).find(Boolean) || "";
  const clip = (s, n) => (str(s).length > n ? str(s).slice(0, n) + "…" : str(s));

  function lastNoteOf(item) {
    const notes = arr(item && item.soapNotes).filter((n) => n && typeof n === "object");
    if (!notes.length) return null;
    // 就診日最新的那一診;同日或沒日期的用 updatedAt / 順序
    return [...notes].map((n, i) => ({ n, i })).sort((a, b) =>
      str(b.n.visitDate).localeCompare(str(a.n.visitDate)) || str(b.n.updatedAt).localeCompare(str(a.n.updatedAt)) || b.i - a.i)[0].n;
  }

  const daysBetween = (a, b) => (isISODate(a) && isISODate(b) ? Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000) : null);

  // ── 草稿(2026-11-20 Ting:每位病人事先要看到 3 本次要問 / 4 可能遇到的問題 / 5 要扎的穴位 / 6 建議 / 7 更新的中藥處方)。
  // Ting 選「依病歷規則產生」(不是 AI 寫):每一行都是從病歷某一欄搬過來或由一條寫死的規則對出來,一定帶 source,
  // 畫面上一律標「草稿」,跟病歷事實分開。這裡不產生任何病歷沒有的臨床內容 —— 「可能遇到的問題」的文字來自
  // 知識庫穴位卡自己的 cautions(opts.pointCautions),不是這支程式寫的。
  // 前後不能黏英文字母(「STRESS3」不是 ST),可以黏中文(「合谷LI4」)
  // 病歷寫法很雜:「Liv 3」「P6」「UB 40」也收(2026-12-01 星期五名單:一位病人的 11 個穴位只認出 8 個)
  const POINT_CODE_RE = /(?<![A-Za-z])(LU|LIV|LI|ST|SP|HT|SI|BL|UB|KI|PC|P|SJ|TE|TB|GB|LR|LV|DU|GV|REN|CV)\s?-?(\d{1,2})(?!\d)/gi;
  const CANON = { P: "PC", LIV: "LR", UB: "BL" };
  const CODE_ALIAS = { LV: "LR", TB: "SJ", TE: "SJ", DU: "GV", REN: "CV" };
  // 去重鍵:病歷寫 LV-3、連結寫 LR3 是同一個穴(2026-12-09 修 bug:重點卡與診前單都列兩次)。對照照 auto-link 的寫法。
  const KEY_ALIAS = { P: "PC", LIV: "LR", LV: "LR", UB: "BL", SJ: "TE", TB: "TE", DU: "GV", REN: "CV" };
  const dedupeKey = (code) => { const m = /^([A-Z]+)(\d+)$/.exec(code); return m && KEY_ALIAS[m[1]] ? KEY_ALIAS[m[1]] + m[2] : code; };
  function pointCodesOf(note) {
    const out = [], seen = new Set();
    const push = (raw, canon) => { const k = canon.toUpperCase(), key = dedupeKey(k); if (!seen.has(key)) { seen.add(key); out.push({ raw, code: k }); } };
    for (const l of arr(note && note.acupointLinks)) { const m = /^([A-Za-z]+)\s?-?(\d{1,2})$/.exec(str(l).trim()); if (m) push(str(l).trim(), m[1] + m[2]); else if (str(l).trim()) push(str(l).trim(), str(l).trim()); }
    const text = str(note && note.pointsUsed);
    let m; POINT_CODE_RE.lastIndex = 0;
    // 十四經代號 + 董氏奇穴編號(77.17 這種;2026-12-01 第一次實用時漏掉了整組下三皇),照病歷裡出現的順序
    const hits = [];
    while ((m = POINT_CODE_RE.exec(text))) hits.push({ i: m.index, raw: m[0], code: (CANON[m[1].toUpperCase()] || m[1].toUpperCase()) + m[2] });
    const TUNG_RE = /(?<![\d.])(\d{2}\.\d{1,3})(?!\.?\d)/g;
    while ((m = TUNG_RE.exec(text))) hits.push({ i: m.index, raw: m[1], code: m[1] });
    hits.sort((a, b) => a.i - b.i).forEach((h) => push(h.raw, h.code));
    return out;
  }
  // 知識庫的穴位代號有的用 LR、有的用 LV:兩個都查
  function cautionFor(code, lookup) {
    if (typeof lookup !== "function") return "";
    const m = /^([A-Z]+)(\d+)$/.exec(code);
    const tries = [code];
    if (m) { if (CODE_ALIAS[m[1]]) tries.push(CODE_ALIAS[m[1]] + m[2]); for (const [a, b] of Object.entries(CODE_ALIAS)) if (b === m[1]) tries.push(a + m[2]); }
    for (const t of tries) { const c = str(lookup(t)).trim(); if (c) return c; }
    return "";
  }
  const firstSentenceWith = (text, re) => {
    const parts = str(text).split(/[\n。;;!!]|(?<=\.)\s/).map((x) => x.trim()).filter(Boolean);
    const hit = parts.find((p) => re.test(p));
    return hit ? clip(hit, 70) : "";
  };
  const RISK = {
    pregnancy: /孕|pregnan/i,
    pneumothorax: /氣胸|pneumothorax|肺尖|傷及肺/i,
    anticoagulant: /出血|動脈|血管|bleed|arter/i,
  };
  // attention 裡「病人有這件事」的判準:旗標原文命中,或文字提到且不是否定句
  function patientHas(attention, code) {
    const rule = KEYWORD_RULES.find((r) => r[0] === code);
    return attention.some((a) => (a.level === "flag" && rule && rule[2].test(a.label)) || (code === "anticoagulant" && flagNamesDrug(a)) || (a.code === code && (a.level === "mention" || a.structured === true)));
  }

  // 週交接檔把「Provider: 王醫師 · Visit type: … · Location: …」寫在 referralOrSupervisorQuestion 的第一行(SOAP 沒有看診者欄位)。
  // 那是病歷事實,不是要問 preceptor 的問題:拆出來放病歷區,剩下的才是問題(2026-12-01 第一次實用時看到它冒充成「本次要問」)。
  function splitSupervisorField(v) {
    const lines = str(v).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    // 修 bug(2026-12-02):原本 [::] 兩個都是半形,中文輸入法的全形「：」(Provider：某醫師)會被當成要問的問題。
    const isProv = (l) => /^(provider|preceptor|supervisor|attending)\s*[:：]/i.test(l);
    return { provider: lines.filter(isProv).join(" · "), question: lines.filter((l) => !isProv(l)).join("\n") };
  }

  // 最近 RX_WINDOW_DAYS 天(含今天)開過的方劑 / 中藥連結。沒有 today → 全部有日期的就診。沒日期、在今天之後的不算。
  const RX_WINDOW_DAYS = 180;
  function recentRxLinks(item, today) {
    const f = new Set(), h = new Set(), dates = new Set();
    for (const n of arr(item && item.soapNotes)) {
      if (!n || typeof n !== "object") continue;
      const d = str(n.visitDate).slice(0, 10);
      if (!isISODate(d)) continue;
      if (isISODate(today)) { const ago = daysBetween(d, today); if (ago === null || ago < 0 || ago > RX_WINDOW_DAYS) continue; }
      const fl = arr(n.formulaLinks).map(str).filter(Boolean), hl = arr(n.herbLinks).map(str).filter(Boolean);
      if (!fl.length && !hl.length) continue;
      fl.forEach((x) => f.add(x)); hl.forEach((x) => h.add(x)); dates.add(d);
    }
    return { formulaLinks: [...f], herbLinks: [...h], dates: [...dates].sort() };
  }

  /** D38 交互檢查:目前用藥 × 上次處方 / 在用的補充劑。三層各自一行,措辭固定;判斷是醫師的。
   *  最後一行(低等級,不進「今天先看」)點名哪幾項其實沒有比對到:藥卡沒標風險類別、沒有卡、處方只有文字……
   *  過去這些項目在診前單上完全不出聲,看起來像比過沒事(2026-12-24)。沒有目前用藥 → 這一行不出現(另有「問用藥」提醒)。 */
  function addInteraction(list, add, ic, sourceA) {
    if (!ic) return;
    for (const a of arr(ic.tierA)) add(list, `${a.drugName} × ${a.otherName}${a.via ? "(" + a.via + ")" : ""}:${a.evidenceLabel}${a.effectZh ? " — " + clip(a.effectZh, 80) : ""}`, sourceA, { level: "high" });
    const groups = new Map();
    for (const b of arr(ic.tierB)) {
      const k = b.drugId + "|" + b.riskClassId;
      const g = groups.get(k) || { drug: b.drugName, risk: b.riskName, others: [] };
      g.others.push(b.otherName + (b.via ? "(" + b.via + ")" : ""));
      groups.set(k, g);
    }
    for (const g of groups.values()) add(list, `兩張卡都標了${g.risk}:${g.drug} × ${g.others.join("、")} —— 不是交互作用的證據`, "藥卡旗標 × 中藥卡 / 補充劑卡旗標(D38 B 層)", { level: "low" });
    for (const c of arr(ic.tierC)) add(list, `${c.drugName}:針刺注意「${clip(str(c.noteZh || c.noteEn).replace(/\*\*([^*]+)\*\*/g, "$1"), 120)}」`, `藥卡「${c.drugName}」的針刺注意`, { level: "high" });
    const S = global.AcuTingClinicalSafetySummary || (typeof require === "function" ? require("./clinical-safety-summary.js") : null);
    const missing = S ? S.missingText(S.interactionState(ic), ic) : str(ic.notComparedText);
    if (missing) add(list, `交互檢查沒有比對到:${missing}。沒有提醒不代表沒有風險`, "交互檢查的比對範圍", { level: "low", kind: "ic_gap" });
  }

  function buildDrafts(item, last, attention, o) {
    const d = { ask: [], problems: [], points: [], suggestions: [], herbs: [] };
    const add = (list, text, source, extra) => { const t = str(text).trim(); if (t) list.push(Object.assign({ text: t, source }, extra || {})); };
    // 3. 本次要問 —— 文字裡提到、但沒有正式旗標的事,初診也要問
    for (const a of attention) {
      if (a.level === "mention") add(d.ask, `確認:${a.label}`, `病歷只在「${a.source}」文字提到,沒有正式旗標`, { kind: "mention" });
      else if (a.verify) add(d.ask, `確認:${a.label}`, `病歷「${a.source}」`, { kind: "maybe" });
      else if (a.level === "maybe") add(d.ask, a.family || a.allergy ? `確認:${a.label}:「${a.snippet}」` : `確認:${a.label}(病歷寫的可能是「沒有」:「${a.snippet}」)`, `病歷「${a.source}」`, { kind: "maybe" });
    }
    // 初診也要列(2026-12-24 修正):新病人記了用藥、還沒有就診紀錄時,藥卡的針刺注意過去算了卻沒印出來。
    if (!last) { addInteraction(d.problems, add, o.ic, "藥卡標籤的中藥交互列 × 結構化用藥"); return d; }
    const when = str(last.visitDate) || "上次";
    const src = (field) => `${when} SOAP「${field}」`;
    const q = splitSupervisorField(last.referralOrSupervisorQuestion).question;
    d.ask.unshift(...(q ? [{ text: q, source: src("問 preceptor"), kind: "preceptor" }] : []));
    // D38 第 1 期:上次陽性的檢查 / 紅旗組合 → 「轉了嗎?」「確認:…」。排在最前面(在看病人之前就提醒)。
    // opts.examQuestions(last) 由 js/exam-check.js previsitQuestions 算;沒給(模組沒載入)→ 這段不出現,不假裝比對過。
    if (typeof o.examQuestions === "function") {
      const eq = arr(o.examQuestions(last)).map((q) => ({ text: str(q.text), source: q.kind && q.kind.indexOf("rfp") === 0 ? src("S/O 與症狀卡") + " × 紅旗組合" : src("西醫檢查"), kind: str(q.kind), level: "high" })).filter((q) => q.text);
      d.ask.unshift(...eq);
    }
    for (const ev of arr(last.adverseEvents)) add(d.ask, `上次的不良反應現在如何:${str(ev.nameText || ev.eventId)}${ev.severity ? "(" + ev.severity + ")" : ""}`, src("不良事件"));
    for (const m of arr(last.outcomeMetrics)) {
      if (!m || m.valueNumber === undefined || m.valueNumber === null || m.valueNumber === "") continue;
      const label = typeof o.metricLabel === "function" ? o.metricLabel(m.metricId) : str(m.metricId).replace(/^metric\./, "");
      add(d.ask, `再量一次 ${label}(上次 ${m.valueNumber})`, src("成效指標"));
    }
    add(d.ask, last.followUp ? `追蹤:${clip(str(last.followUp).trim(), 120)}` : "", src("下次計畫"));
    // 2026-12-08:用藥清單是空的 → 中藥 × 西藥交互檢查(D38)沒東西可比。最近 180 天的處方碰到藥卡標的風險類別時提醒去問。
    // 類別與藥名都來自中藥卡 safety_flags × integrativeFlagCrosswalk;這裡不判斷輕重、不說有沒有交互作用。
    const icR = o.icRecent;
    if (icR && arr(icR.herbRisk).length && !arr(icR.drugs).some((x) => x && x.section !== "supplementRecords")) {
      const cls = arr(icR.herbRisk).map((r) => {
        const names = arr(r.herbs).map((x) => str(x.name)).filter(Boolean);
        return `${r.name}(${names.slice(0, 3).join("、")}${names.length > 3 ? ` 等 ${names.length} 味` : ""})`;
      });
      const ds = arr(o.rxDates);
      // 有寫、只是狀態沒確認,不准說成「沒記錄」(SOL S9-2c)
      const lead = arr(icR.unsure).length ? "用藥紀錄的狀態不明" : "目前用藥沒記錄";
      add(d.ask, `${lead},中藥 × 西藥交互檢查沒東西可比:問在吃什麼西藥,記進「目前用藥」。最近處方碰到 ${cls.join("、")}`,
        `中藥卡旗標 × 最近 ${RX_WINDOW_DAYS} 天的處方(${ds.length > 1 ? ds[0] + " – " + ds[ds.length - 1] : ds[0] || ""});${arr(icR.unsure).length ? "用藥帳狀態沒確認" : "結構化用藥是空的"}`, { kind: "ask_meds" });
    }
    // 5. 要扎的穴位(延續上次)+ 4. 可能遇到的問題(病人旗標 × 穴位卡 cautions)
    const has = { pregnancy: patientHas(attention, "pregnancy"), pneumothorax: patientHas(attention, "pneumothorax"), anticoagulant: patientHas(attention, "anticoagulant") };
    const LABEL = { pregnancy: "懷孕 / 備孕", pneumothorax: "氣胸史", anticoagulant: "抗凝血" };
    for (const { raw, code } of pointCodesOf(last)) {
      const caution = cautionFor(code, o.pointCautions);
      const hits = Object.keys(RISK).filter((k) => has[k] && RISK[k].test(caution));
      d.points.push({ text: raw, code, source: src("用穴"), warn: hits.length > 0 });
      for (const k of hits) { const quote = firstSentenceWith(caution, RISK[k]); d.problems.push({ text: `${raw}:病人有${LABEL[k]},穴位卡寫「${quote}」`, source: `穴位卡 ${code} 的注意事項 × 病人${LABEL[k]}`, level: "high", kind: "point_flag", risk: k, riskLabel: LABEL[k], raw, code, quote }); }
      if (!hits.length && RISK.pneumothorax.test(caution)) d.problems.push({ text: `${raw}:「${firstSentenceWith(caution, RISK.pneumothorax)}」`, source: `穴位卡 ${code} 的注意事項(深度)`, level: "low" });
    }
    if (!d.points.length) add(d.points, firstFilled(last.pointsUsed, arr(last.acupointLinks)), src("用穴"));
    // 解析一定會漏(「Ren 12, 6」「3 yellows」「shàng lián quán」「Zheng Jin」):畫面上永遠附病歷原文,穴位不會因為解析漏掉而從診前單消失
    d.pointsRaw = str(last.pointsUsed).trim();
    addInteraction(d.problems, add, o.ic, "藥卡標籤的中藥交互列 × " + src("方藥"));
    for (const ev of arr(last.adverseEvents)) add(d.problems, `上次發生過:${str(ev.nameText || ev.eventId)}`, src("不良事件"), { level: "high" });
    // 6. 建議(上次的治則 / 計畫 / 醫囑 / 無效時的備案,原文)
    add(d.suggestions, last.treatmentPrinciple ? `治則:${clip(str(last.treatmentPrinciple).trim(), 120)}` : "", src("治則"));
    // 帳單碼(CPT …)不是建議(2026-12-09 Ting:診前卡上沒用)
    const planText = str(last.plan).split(/\r?\n/).filter((l) => !/\bCPT\b|\bbilling\b/i.test(l)).join("\n").trim();
    add(d.suggestions, planText ? clip(planText, 200) : "", src("P 計畫"));
    add(d.suggestions, last.advice ? `醫囑:${clip(str(last.advice).trim(), 160)}` : "", src("醫囑"));
    add(d.suggestions, last.ifIneffectivePlan ? `若沒效:${clip(str(last.ifIneffectivePlan).trim(), 160)}` : "", src("若無效的備案"));
    // 7. 中藥處方(延續上次,原文)
    const fname = typeof o.formulaName === "function" ? o.formulaName : (x) => x;
    add(d.herbs, firstFilled(last.formulaHerbs, arr(last.formulaLinks).map(fname), arr(last.herbLinks)), src("方藥"));
    if (d.herbs.length && has.pregnancy) d.herbs.push({ text: "病人有懷孕 / 備孕紀錄:處方要請 preceptor 確認", source: "規則:懷孕 / 備孕 × 有處方", level: "high" });
    return d;
  }

  // ── 速查(2026-12-09 Ting:「三分鐘看完 —— 能回答主治醫師、問病人狀況、幫忙下針」;她每天在 ChatGPT 做的速查表)──
  // 順序:需要注意 → 主要症狀 + 分數 → 上次治療(照 Set 原文)→ 今天要問。全部從既有欄位搬,或沿用上面的規則句;每句帶出處,
  // 不產生病歷沒有的臨床內容。整天最上面的「一分鐘安全複習」用 keywords(每人最多 3 個)。
  const LONG_GAP_DAYS = 180;
  const RISK_SHORT = { pregnancy: "懷孕", pneumothorax: "氣胸", anticoagulant: "抗凝血" };
  const shortRule = (text) => { for (const [, label, re] of KEYWORD_RULES) if (re.test(str(text))) return label.split(" ")[0]; return ""; };
  /** 用穴原文照「Set 1 (15 min):」分組;沒有 Set 標題的行各自一列。原文一個字不改。 */
  function pointSets(text) {
    const out = [];
    let cur = null;
    for (const raw of str(text).split(/\r?\n/)) {
      const l = raw.trim();
      if (!l) continue;
      const m = /^(Set\s*\d+\b[^:：]*?)\s*[:：]\s*(.*)$/i.exec(l);
      if (m) { cur = { head: m[1].trim(), items: m[2].trim() }; out.push(cur); }
      else if (cur) cur.items = cur.items ? cur.items + "\n" + l : l;
      else out.push({ head: "", items: l });
    }
    return out;
  }
  /** 「Provider: 某醫師 · Visit type: …」→ 「某醫師」 */
  const providerName = (v) => { const m = /(?:provider|preceptor|supervisor|attending)\s*[:：]\s*([^·|;\n]+)/i.exec(str(v)); return m ? m[1].trim() : ""; };
  function buildQuick(item, last, attention, d, o, extra) {
    const lastVisit = last ? str(last.visitDate) : "";
    const gap = lastVisit && o.today ? daysBetween(lastVisit, o.today) : null;
    const watch = [];
    const W = (text, source, kind, keyword) => { const t = str(text).trim(); if (t) watch.push({ text: t, source: str(source), kind, keyword: str(keyword).trim() }); };
    // 0. 過敏與使用紀錄矛盾:最上面(SOL S9-1c)
    for (const a of arr(attention)) if (a.conflict) W(a.label, a.source, "flag", "過敏與用藥矛盾");
    // 1. 上次扎過、而穴位卡寫了病人這個風險不能扎 —— 同一個風險併成一句(孕婦的 LI4、GB21)
    const byRisk = new Map();
    for (const p of arr(d.problems)) if (p.level === "high" && p.kind === "point_flag") { const g = byRisk.get(p.risk) || []; g.push(p); byRisk.set(p.risk, g); }
    for (const [risk, list] of byRisk) {
      const pts = [...new Set(list.map((p) => p.raw))];
      W(`上次扎過 ${pts.join("、")},病人有${list[0].riskLabel} —— 穴位卡:${list.map((p) => `${p.raw}「${p.quote}」`).join(";")}`,
        `穴位卡 ${[...new Set(list.map((p) => p.code))].join("、")} 的注意事項 × 病人${list[0].riskLabel}`, "point_flag", `${pts.join("/")} × ${RISK_SHORT[risk] || list[0].riskLabel}`);
    }
    // 2. 其他高風險:藥卡交互 A 層 / 針刺注意 C 層、上次的不良反應
    for (const p of arr(d.problems)) if (p.level === "high" && p.kind !== "point_flag") W(p.text, p.source, "problem", clip(str(p.text).split(/[::]/)[0], 12));
    // 3. 她記的安全旗標 / 過敏(原文)
    for (const a of arr(attention)) if (a.level === "flag" && !a.conflict) W(a.label, a.source, "flag", a.structured ? "抗凝血藥" : (shortRule(a.label) || (flagNamesDrug(a) ? "抗凝血" : clip(a.label, 10))));
    // 4. 最近開過心律類中藥(制川烏 / 制草烏;類別來自中藥卡旗標)
    const heart = arr(extra.icRecent && extra.icRecent.herbRisk).find((r) => r.id === "heart_rhythm");
    if (heart) {
      const names = [...new Set(arr(heart.herbs).map((h) => str(h.name)).filter(Boolean))];
      W(`最近 ${RX_WINDOW_DAYS} 天開過 ${names.join("、")}(中藥卡標:${heart.name})`, "中藥卡旗標 × 最近處方", "herb", `${names[0]}(${heart.name})`);
    }
    // 5. 很久沒來
    if (gap !== null && gap > LONG_GAP_DAYS) W(`上次就診是 ${gap} 天前:近況、用藥、旗標都要重新問`, `上次就診 ${lastVisit}`, "gap", `${Math.floor(gap / 30)} 個月沒來`);
    // 6. 文字提到、沒有正式旗標(⚑)
    for (const a of arr(attention)) if (a.level === "mention") W(`確認:${a.label}`, `${a.source}文字提到,沒有正式旗標`, "mention", (shortRule(a.label) || clip(a.label, 8)) + "?");
    // 被前面關鍵字包含的不再占名額(「GB21/LI4 × 懷孕」已經講了「懷孕」)
    const keywords = [];
    for (const w of watch) { const k = w.keyword; if (k && !keywords.some((x) => x.includes(k) || k.includes(x))) keywords.push(k); }
    keywords.splice(3);
    const metric = typeof o.metricLabel === "function" ? o.metricLabel : (id) => str(id).replace(/^metric\./, "");
    const has = (v) => v !== undefined && v !== null && str(v).trim() !== "";
    const scores = !last ? [] : [
      ...arr(last.outcomeMetrics).filter((m) => m && has(m.valueNumber)).map((m) => `${metric(m.metricId)} ${m.valueNumber}`),
      ...arr(last.prePostScores).filter((m) => m && (has(m.scoreBefore) || has(m.scoreAfter))).map((m) => `${metric(m.metricId)} 治療前 ${has(m.scoreBefore) ? m.scoreBefore : "—"} → 後 ${has(m.scoreAfter) ? m.scoreAfter : "—"}`),
    ];
    const sets = last ? pointSets(last.pointsUsed) : [];
    if (last && !sets.length && arr(last.acupointLinks).length) sets.push({ head: "", items: arr(last.acupointLinks).join(", ") });
    const fname = typeof o.formulaName === "function" ? o.formulaName : (x) => x;
    return {
      watch, keywords, gap, provider: last ? providerName(last.referralOrSupervisorQuestion) : "",
      symptoms: { cc: str(item.chiefComplaint).trim() || str(item.caseTitle).trim(), scores, lastS: last ? clip(str(last.subjective).trim(), 240) : "", lastDate: lastVisit },
      treatment: last ? {
        sets,
        method: clip([str(last.modalities).trim(), str(last.technique).trim()].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(" · "), 140),
        pattern: clip(firstFilled(last.tcmPattern, arr(last.tcmPatternSelections).map((s) => (s && typeof s === "object" ? str(s.label || s.name_zh || s.id) : str(s))), arr(item.tcmPatterns)), 90),
        herbs: clip(firstFilled(last.formulaHerbs, arr(last.formulaLinks).map(fname), arr(last.herbLinks)), 180),
        source: `${lastVisit || "上次"} SOAP`,
      } : null,
      // 「確認:…」已列在需要注意,不重複
      ask: arr(d.ask).filter((x) => x.kind !== "mention"),
    };
  }

  /** opts: { today: "YYYY-MM-DD", caseSearch: js/case-search.js 的 api(可省), formulaName(id), pointCautions(code) → 字串, metricLabel(id) }
   *  caseSearch.caseLabel 第二個參數要 Date(傳 ISO 字串會在 ageOf 丟錯 —— 第一版就踩到,真值表用真的 case-search 守著)。 */
  function summarizeCase(item, opts) {
    const o = opts || {};
    if (!item) return null;
    const cs = o.caseSearch && typeof o.caseSearch.caseLabel === "function" ? o.caseSearch : null;
    const lab = cs ? cs.caseLabel(item, isISODate(o.today) ? new Date(o.today + "T12:00:00") : new Date()) || {} : {};
    const last = lastNoteOf(item);
    const fname = typeof o.formulaName === "function" ? o.formulaName : (x) => x;
    const visits = arr(item.soapNotes).length;
    const lastVisit = last ? str(last.visitDate) : "";
    // D38:opts.interactionCheck(item, last) → js/interaction-check.js 的結果。沒給(舊呼叫端 / 模組沒載入)→ null,
    // 畫面照舊只有文字比對 —— 不會假裝比對過。
    // 上次 SOAP 勾的西藥跟用藥帳一起比(跟 SOAP 表單上的即時檢查同一個算法);病例本身不改
    const withMeds = Object.assign({}, item, { agentExposures: [...arr(item.agentExposures), ...lastMedExposures(item, last)] });
    const ic = typeof o.interactionCheck === "function" ? o.interactionCheck(withMeds, last) : null;
    const attention = attentionItems(item, last, ic);
    // 交互檢查只看上次那一診;「要不要問用藥」看最近 180 天開過的全部(顆粒藥常一次吃好幾週,上次沒開不代表沒在吃)
    const recent = recentRxLinks(item, o.today);
    const icRecent = typeof o.interactionCheck === "function" && (recent.formulaLinks.length || recent.herbLinks.length)
      ? o.interactionCheck(withMeds, { formulaLinks: recent.formulaLinks, herbLinks: recent.herbLinks }) : null;
    const drafts = buildDrafts(item, last, attention, Object.assign({}, o, { ic, icRecent, rxDates: recent.dates }));
    return {
      caseId: str(item.id),
      displayCode: str(lab.displayCode || item.displayCode).trim(),
      patientId: str(item.patientCode).trim(),
      sexAge: str(lab.sexAge),
      // Ting 的命名標準(2026-11-20,OneNote / OS / ChatGPT 共用):`★ CODE · ID · F39 · CC; CC` —— 性別年齡不帶斜線
      sexAgeStd: str(lab.sexAge).replace("/", ""),
      marker: lab.highlight && cs && cs.CASE_HIGHLIGHTS && cs.CASE_HIGHLIGHTS[lab.highlight] ? str(cs.CASE_HIGHLIGHTS[lab.highlight].icon) : "",
      title: str(item.caseTitle).trim(),
      chiefComplaint: str(item.chiefComplaint).trim(),
      visits,
      lastVisit,
      daysSince: lastVisit && o.today ? daysBetween(lastVisit, o.today) : null,
      last: last ? {
        pattern: firstFilled(last.tcmPattern, arr(last.tcmPatternSelections).map((s) => (s && typeof s === "object" ? str(s.label || s.name_zh || s.id) : str(s))), arr(item.tcmPatterns)),
        principle: clip(str(last.treatmentPrinciple).trim(), 80),
        points: firstFilled(last.pointsUsed, arr(last.acupointLinks)),
        herbs: firstFilled(last.formulaHerbs, arr(last.formulaLinks).map(fname)),
        assessment: clip(str(last.assessment).trim(), 160),
        plan: clip(str(last.plan).trim(), 160),
        followUp: clip(str(last.followUp).trim(), 120),
        askPreceptor: clip(splitSupervisorField(last.referralOrSupervisorQuestion).question, 160),
        provider: splitSupervisorField(last.referralOrSupervisorQuestion).provider,
      } : null,
      attention,
      // 2. 病況(病歷原文,事實)
      conditions: [
        ["西醫診斷", arr(item.westernConditions).join("、")], ["中醫病名", arr(item.easternDiseases).join("、")],
        ["目前證型", arr(item.tcmPatterns).join("、")],
        ["結構化用藥", arr(item.agentExposures).filter((e) => e && (e.status === "current" || e.status === "prn"))
          .map((e) => str(e.nameText).trim() || (ic && str((arr(ic.drugs).find((x) => x.exposureId === str(e.id)) || {}).name)) || "(未命名)")
          .join("、")],
        ["目前用藥", clip(str(item.currentMeds).trim(), 160)],
        ["既往史", clip(str(item.pastHistory).trim(), 160)],
      ].filter(([, v]) => str(v).trim()).map(([label, text]) => ({ label, text })),
      drafts,
      quick: buildQuick(item, last, attention, drafts, o, { icRecent }),
      interaction: ic,
      // 上次 SOAP「西藥」兩格(病歷原文);診前卡的「目前用藥」一起印
      lastMeds: last ? { date: lastVisit, text: str(last.westernMeds).trim(), cards: visitMedCards(item, last).map((m) => ({ ...m, name: str((arr(ic && ic.drugs).find((d) => str(d.agentId) === m.id) || {}).name) || m.id })) } : null,
    };
  }

  // ── 讀寫 session:每一步都疊在最新那本上 ──
  // io = { read() → string|null, write(string) (可能丟錯), refresh?() }
  function makeStore(io) {
    let data = null, baseRaw = null, error = "";
    function load() {
      error = "";
      try {
        const raw = io.read();
        data = normalize(raw ? JSON.parse(raw) : null);
        baseRaw = raw;
      } catch (e) { data = null; error = str((e && e.message) || e); }
      return data;
    }
    function ensure() {
      try { if (data && str(io.read()) === str(baseRaw)) return data; } catch (_) { if (data) return data; }
      return load();
    }
    /** op(data) → 新的一本。回傳 {ok, message, retried} */
    function apply(op) {
      let lastErr = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        if (!ensure()) return { ok: false, message: "讀不到診前單:" + (error || "未知原因"), retried: attempt > 0 };
        let next;
        try { next = op(data); } catch (e) { return { ok: false, message: str(e && e.message), retried: attempt > 0 }; }
        const s = JSON.stringify(next);
        try {
          io.write(s);
          data = normalize(next); baseRaw = s;
          return { ok: true, message: "", retried: attempt > 0 };
        } catch (e) {
          lastErr = e;
          try { if (typeof io.refresh === "function") io.refresh(); } catch (_) { /* */ }
          data = null;   // 下一輪強制重讀
        }
      }
      load();
      return { ok: false, message: "沒有存到:" + str((lastErr && lastErr.message) || lastErr), retried: true };
    }
    return { load, ensure, apply, data: () => data, error: () => error };
  }

  // ── 匯入排程(2026-11-30 Ting:「我以後給你病例也會給你時間,你順便直接幫我排這個日期的所有病人 preshift list 跟時間」)──
  // Claude 寫不進她的雲端(只有她登入的瀏覽器可以),所以 Claude 給她一段排程,她貼進診前單 → 預覽 → 加入。
  // 接受兩種:
  //   文字:一行日期(2026-12-01 或 2026/12/1),之後每行「時間 代號」(順序不拘、後面可以接標題,例
  //         「14:30 XAA · PT-000000 · F00 · Example」);時間可省略或寫 --:--;12h 的 9:30am / 2:30 PM 也收。
  //   JSON:{schema:"acuting-preshift-schedule-v1", date, entries:[{code, time}]},或週交接檔裡的 preshift 區塊。
  // 配對只用:顯示代號、系統病人 ID、舊編號(formerPatientCodes)、病例 id —— 不比姓名、不猜。
  const SCHEDULE_SCHEMA = "acuting-preshift-schedule-v1";
  const keyOf = (s) => str(s).trim().toUpperCase().replace(/[\s.]+/g, "");
  // 日期要「單獨站著」:前後黏著英數或連字號就不算(例:新病人的病例 id「case.handoff.h1201-p01-2026-11-27」
  // 裡的 2026-11-27 不是排程日期 —— 2026-12-01 第一次實用就被它切斷 id、整行對不到)
  const DATE_RE = /(?<![A-Za-z0-9-])(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?(?![A-Za-z0-9-])/;
  function parseDateLoose(s) {
    const m = DATE_RE.exec(str(s));
    if (!m) return "";
    const iso = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    const t = Date.parse(iso + "T00:00:00Z");
    return isNaN(t) || new Date(t).toISOString().slice(0, 10) !== iso ? "" : iso;
  }
  function parseTimeLoose(s) {
    const m = /(?:^|[^\d])(\d{1,2})[:：](\d{2})\s*(am|pm|a\.m\.|p\.m\.)?/i.exec(str(s));
    if (!m) return { time: "", rest: str(s) };
    let h = Number(m[1]); const min = Number(m[2]); const ap = (m[3] || "").toLowerCase().replace(/\./g, "");
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    const time = `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
    return { time: isTime(time) ? time : "", bad: !isTime(time), rest: str(s).replace(m[0], " ") };
  }
  /** → { date, rows:[{line, time, tokens, caseId?}], errors:[] } */
  function parseSchedule(text, fallbackDate) {
    const out = { date: "", rows: [], errors: [] };
    const raw = str(text).trim();
    if (!raw) { out.errors.push("是空的"); return out; }
    if (raw[0] === "{") {
      let j;
      try { j = JSON.parse(raw); } catch (e) { out.errors.push("JSON 讀不懂:" + str(e && e.message)); return out; }
      const block = j && j.schema === SCHEDULE_SCHEMA ? j : (j && j.preshift && typeof j.preshift === "object" ? j.preshift : null);
      if (!block) { out.errors.push(`不是排程檔(schema 要是 ${SCHEDULE_SCHEMA},或週交接檔裡要有 preshift 區塊)`); return out; }
      out.date = isISODate(block.date) ? str(block.date) : parseDateLoose(block.date);
      for (const e of arr(block.entries)) {
        const t = str(e && e.time).trim();
        const ok = t === "" || isTime(t);
        if (!ok) out.errors.push(`時間格式不對:${t}(${str(e && e.code)})`);
        out.rows.push({ line: `${t} ${str(e && e.code)}`.trim(), time: ok ? t : "", tokens: [str(e && e.code)].filter(Boolean), caseId: str(e && e.caseId) });
      }
    } else {
      for (const line of raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
        const d = parseDateLoose(line);
        const tt = parseTimeLoose(d ? line.replace(DATE_RE, " ") : line);
        const tokens = tt.rest.split(/[\s·,,、;;|()()\[\]【】]+/).map((x) => x.trim()).filter((x) => /[A-Za-z0-9]/.test(x) && !/^(am|pm|--:?--)$/i.test(x));
        if (d && !tokens.length && !tt.time) { if (!out.date) out.date = d; else if (d !== out.date) out.errors.push(`出現第二個日期 ${d}(一次只排一天)`); continue; }
        if (d && !out.date) out.date = d;
        if (tt.bad) out.errors.push(`時間格式不對:${line}`);
        if (!tokens.length) { out.errors.push(`這行沒有代號:${line}`); continue; }
        out.rows.push({ line, time: tt.time, tokens });
      }
    }
    if (!out.date) {
      if (isISODate(fallbackDate)) out.date = fallbackDate;
      else out.errors.push("沒有日期");
    }
    if (!out.rows.length && !out.errors.length) out.errors.push("沒有任何病人");
    return out;
  }
  // 一個鍵可能對到同一位病人的好幾個病例:候選照「最近就診」排,預設選第一個,畫面讓她改
  function indexCases(cases) {
    const idx = new Map();
    const lastOf = (c) => { const n = lastNoteOf(c); return n ? str(n.visitDate) : ""; };
    const put = (k, c) => { const kk = keyOf(k); if (!kk) return; if (!idx.has(kk)) idx.set(kk, []); if (!idx.get(kk).includes(c)) idx.get(kk).push(c); };
    for (const c of arr(cases)) {
      if (!c || !str(c.id) || c.deleted || c.archived === true) continue;
      put(c.displayCode, c); put(c.patientCode, c); put(c.id, c);
      for (const f of arr(c.formerPatientCodes)) put(f, c);
    }
    for (const list of idx.values()) list.sort((a, b) => lastOf(b).localeCompare(lastOf(a)) || str(b.updatedAt).localeCompare(str(a.updatedAt)));
    return idx;
  }
  /** → rows 加上 {caseId, candidates:[caseId], matchedBy} ;caseId "" = 對不到 */
  function matchSchedule(parsed, cases) {
    const idx = indexCases(cases);
    const seen = new Set();
    return arr(parsed && parsed.rows).map((r) => {
      const keys = r.caseId ? [r.caseId, ...r.tokens] : r.tokens;
      for (const t of keys) {
        const hit = idx.get(keyOf(t));
        if (hit && hit.length) {
          // 同一份排程裡同一個病例出現第二次(例:新編號一行、舊編號又一行)→ 標重複,預覽不算、加入時略過
          const dup = seen.has(hit[0].id);
          seen.add(hit[0].id);
          return Object.assign({}, r, { caseId: dup ? "" : hit[0].id, candidates: dup ? [] : hit.map((c) => c.id), matchedBy: t, dupOf: dup ? hit[0].id : "" });
        }
      }
      return Object.assign({}, r, { caseId: "", candidates: [], matchedBy: "", dupOf: "" });
    });
  }
  /** 只加對得到的列;同日已在名單 = 更新時間(addEntry 的規則)。回傳 {data, added, updated, skipped} */
  function applySchedule(data, date, rows, now, newId) {
    if (!isISODate(date)) throw new Error("日期格式不對");
    let d = data, added = 0, updated = 0, skipped = 0;
    const before = new Set(arr(data.days[date] && data.days[date].entries).map((e) => e.caseId));
    const seen = new Set();
    for (const r of arr(rows)) {
      if (!r.caseId || seen.has(r.caseId)) { skipped++; continue; }
      seen.add(r.caseId);
      d = addEntry(d, date, r.caseId, r.time || "", now, newId);
      if (before.has(r.caseId)) updated++; else added++;
    }
    return { data: d, added, updated, skipped };
  }

  const api = {
    pointSets, LONG_GAP_DAYS,
    STORAGE_KEY, SCHEMA, MAX_NOTE_CHARS, KEYWORD_RULES, SCHEDULE_SCHEMA,
    parseSchedule, indexCases, matchSchedule, applySchedule,
    emptyData, normalize, isISODate, isTime,
    addEntry, setTime, setDone, removeEntry, addNote, setStatus, moveEntry, STATUSES, activeEntries,
    dayEntries, caseNotes, dayNotes, datesWithEntries,
    lastNoteOf, attentionItems, summarizeCase, daysBetween, pointCodesOf, buildDrafts,
    splitSupervisorField,   // 學習佇列(js/learning-queue.js)用同一條「Provider 那行不是問題」規則,validate-learning-queue 比對兩支
    makeStore,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingPreshift = api;
})(typeof window !== "undefined" ? window : globalThis);
