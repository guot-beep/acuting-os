/* visit-handoff.js — 「就診交接」匯入的純函式層(2026-11-02,D34 續四)。
 *
 * 為什麼不用既有的「匯入病例」:那條路以病例 id 合併,同 id 病例的 soapNotes 整個陣列
 * 會被匯入檔取代 —— 想「替既有病人加一次就診」就得把她系統裡現有的 SOAP 全部原樣帶進來,
 * 帶錯一筆就蓋掉。每週交接的本質是「加一次就診」,所以獨立一條只會 append 的路。
 *
 * 規則(交接檔自帶的 instructionsForClaude + 專案紅線):
 *   - 配對:交接檔裡的代號只是「候選」,在她系統裡找到才算數 —— 先比病人編號(patientCode,永久鍵),
 *     再比顯示代號(displayCode,例 AQZ;只有剛好一位病人是這個代號才算);都找不到就擱著。
 *   - 沒有代號的病人不自動建立:要她在預覽裡填顯示代號(族群字母 + 名姓縮寫,例 AQZ)、並勾「建立新病人」。
 *     新病人的永久編號由系統產生(不是縮寫、不是年齡,11/02 Labeling Standard 第 5 條)。
 *   - 同一病例已有同日 SOAP → 預設不匯入(她勾了才加)。同一筆交接匯過一次 → 不再匯。
 *   - 既有病例的欄位不覆蓋:只補空白欄位(可取消)+ 新的安全旗標併進去。
 *   - visitNumber 不推算;空的就是空的。
 * 這裡不碰 DOM、不碰儲存;scripts/validate-visit-handoff.js 在 node 裡跑真值表。
 */
(function (global) {
  "use strict";

  const SCHEMA = "acuting-visit-handoff-v1";
  // 顯示代號:族群字母 + 名姓縮寫(與 js/case-search.js 的 parseDisplayCode 同一條規則)。
  const DISPLAY_CODE_RE = /^([A-Za-z])([A-Za-z]{1,4})$/;
  // 活動義診(2026-11-30):一次性病人不設顯示代號,病人編號直接用活動流水號(EVT-S00-01)。
  // 至少一個連字號 + 含數字,才不會跟顯示代號(純字母)或舊編號以外的打字錯誤混在一起。
  const OUTREACH_SERIAL_RE = /^[A-Z][A-Z0-9]*(-[A-Z0-9]+)+$/;
  const isOutreachSerial = (code) => OUTREACH_SERIAL_RE.test(str(code).trim()) && /[0-9]/.test(str(code));
  const str = (v) => (v === null || v === undefined ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const filled = (v) => (Array.isArray(v) ? v.length > 0 : v !== "" && v !== null && v !== undefined);

  const normalizeCode = (code) => str(code).trim();
  const compactDisplay = (code) => str(code).trim().replace(/[\s.-]+/g, "");
  function isDisplayCode(code) {
    return DISPLAY_CODE_RE.test(compactDisplay(code));
  }
  const normalizeDisplay = (code) => (isDisplayCode(code) ? compactDisplay(code).toUpperCase() : str(code).trim());

  // 標註欄位(D35 標題:★ 顯示代號 性別/年齡 ❤️ 🌙)。2026-11-05 加「只補標註」項目(沒有 note、只有 labels):
  // 一次替既有病人補代號與標註,一樣只填空白、不覆蓋。詞彙表只認 js/case-search.js 那一份,這裡不另抄。
  const LABEL_KEYS = ["displayCode", "categoryPrimary", "categorySecondary", "treatmentStage", "caseHighlight", "careContexts", "birthYear"];
  const LABEL_NAMES = { displayCode: "顯示代號", categoryPrimary: "主類別", categorySecondary: "次類別", treatmentStage: "治療進度",
    caseHighlight: "病例價值", careContexts: "照護情境", birthYear: "出生年" };
  function vocab() {
    if (global.AcuTingCaseSearch) return global.AcuTingCaseSearch;
    if (typeof require === "function") return require("./case-search.js");
    throw new Error("找不到 AcuTingCaseSearch 詞彙表");
  }
  // 只檢查帶來的標註值認不認得;onlyLabelKeys = 只補標註項目(不收其他欄位)。
  function labelErrors(l, onlyLabelKeys) {
    const S = vocab();
    const e = [];
    if (onlyLabelKeys) for (const k of Object.keys(l)) if (!LABEL_KEYS.includes(k)) e.push(`只補標註不收「${k}」`);
    if (filled(l.displayCode) && !isDisplayCode(l.displayCode)) e.push(`顯示代號格式不對:${str(l.displayCode)}(族群字母 + 名姓縮寫,例 AQZ)`);
    if (filled(l.categoryPrimary) && !S.CASE_CATEGORIES[l.categoryPrimary]) e.push(`不認得的主類別:${str(l.categoryPrimary)}`);
    if (l.categorySecondary !== undefined && !Array.isArray(l.categorySecondary)) e.push("次類別要是清單");
    const sec = arr(l.categorySecondary);
    for (const k of sec) if (!S.CASE_CATEGORIES[k]) e.push(`不認得的次類別:${str(k)}`);
    if (sec.length > S.MAX_SECONDARY_CATEGORIES) e.push(`次類別最多 ${S.MAX_SECONDARY_CATEGORIES} 個`);
    if (filled(l.categoryPrimary) && sec.includes(l.categoryPrimary)) e.push("次類別不能跟主類別重複");
    if (filled(l.treatmentStage) && !S.CASE_STAGES[l.treatmentStage]) e.push(`不認得的治療進度:${str(l.treatmentStage)}`);
    if (filled(l.caseHighlight) && !S.CASE_HIGHLIGHTS[l.caseHighlight]) e.push(`不認得的病例價值:${str(l.caseHighlight)}`);
    if (l.careContexts !== undefined && !Array.isArray(l.careContexts)) e.push("照護情境要是清單");
    for (const k of arr(l.careContexts)) if (!S.CARE_CONTEXTS[k]) e.push(`不認得的照護情境:${str(k)}`);
    if (filled(l.birthYear)) {
      const y = Number(l.birthYear);
      if (!Number.isInteger(y) || y < 1900 || y > new Date().getFullYear()) e.push(`出生年不對:${str(l.birthYear)}`);
    }
    return e;
  }
  // 次類別跟主類別是一組:病例已經有自己的主類別時,不單獨補次類別(可能跟她的主類別重複或不搭)。
  const pickLabels = (o) => Object.fromEntries(LABEL_KEYS.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));
  // 設了 🌙 就同步舊 status(app 的 setCaseFields / 表單存檔也是這樣做),舊消費端才不脫節。
  const legacyStatusFor = (stage) => vocab().CASE_STAGES[stage].legacyStatus;
  function keepCategoryPair(fields, warnings) {
    if (fields.includes("categorySecondary") && !fields.includes("categoryPrimary")) {
      warnings.push("病例已有主類別,次類別不另補");
      return fields.filter((k) => k !== "categorySecondary");
    }
    return fields;
  }

  // D39 §6(2026-12-09):note 的 v1 欄位清單 = app.js normalizeSoapNote 的白名單(scripts/validate-case-learning.js 比對兩份不准漂移)。
  // 清單外的欄位以前被 normalizeSoapNote 靜默丟掉,現在這一列報錯不匯。
  const NOTE_KEYS_V1 = ["id", "visitDate", "visitNumber", "cycleDay", "fertilityPhase", "workflowLink", "cyclePhase", "tongueBody",
    "tongueCoating", "pulse", "vitals", "tcmPattern", "pathomechanism", "treatmentPrinciple", "modalities", "modalitiesPerformed", "advice",
    "westernConditionLinks", "easternDiseaseLinks", "tcmPatternSelections", "patternDifferentials", "tcmPatternLinks", "safetyFlagLinks",
    "subjective", "symptomLinks", "objective", "assessment", "plan", "pointsUsed", "acupointLinks", "retentionMinutes", "technique",
    "needleCount", "needleDepthText", "deqiResponse", "needleStimulation", "needleTypeText", "formulaHerbs", "formulaLinks", "herbLinks",
    "westernMeds", "medicationLinks", "outcomes", "outcomeMetricLinks", "outcomeVerdict", "outcomeMetrics", "prePostScores",
    "lifestyleFactors", "examFindings", "referralDecision", "adverseEvents", "avsSnapshots", "effectDurationDays",
    "referralOrSupervisorQuestion", "followUp", "patientPerspective", "differentialConsidered", "reflection", "ifIneffectivePlan",
    "createdAt", "updatedAt"];
  // 交接檔(ChatGPT 產的)不准帶:醫師結論(D17 §6)與 Ting 自己的推理欄位。AI 的推理放 learning。
  const FORBIDDEN_NOTE_KEYS = ["tcmPatternSelections", "patternDifferentials", "pathomechanism", "reflection", "differentialConsidered"];
  // 臨床狀態與功能狀態會放行或擋下衛教(衛教契約 §4),只能由醫師在系統裡確認;AI 產的交接檔不准帶。
  const FORBIDDEN_CASE_KEYS = ["clinicalStates", "functionalStatus"];
  const SYSTEM_NOTE_KEYS = ["id", "createdAt", "updatedAt"];   // applyHandoff 會蓋掉
  function learningApi() {
    if (global.AcuTingCaseLearning) return global.AcuTingCaseLearning;
    if (typeof require === "function") return require("./case-learning.js");
    return null;
  }

  // 交接檔只收這個 schema;形狀不對就整份拒絕(訊息只講形狀,不轉述內容)。
  function parseHandoff(json) {
    const doc = typeof json === "string" ? JSON.parse(json) : json;
    if (!doc || doc.schema !== SCHEMA || !Array.isArray(doc.items)) throw new Error(`不是就診交接檔(需要 schema = ${SCHEMA} 與 items 陣列)`);
    const refs = new Set();
    doc.items.forEach((it, i) => {
      if (!it || typeof it !== "object") throw new Error(`第 ${i + 1} 筆不是物件`);
      if (!str(it.ref)) throw new Error(`第 ${i + 1} 筆缺 ref`);
      if (refs.has(it.ref)) throw new Error(`ref 重複:第 ${i + 1} 筆`);
      refs.add(it.ref);
      const hasNote = !!it.note && typeof it.note === "object";
      const hasLabels = !!it.labels && typeof it.labels === "object" && !Array.isArray(it.labels);
      if (!hasNote && !hasLabels) throw new Error(`第 ${i + 1} 筆缺 note(或只補標註的 labels)`);
      for (const k of FORBIDDEN_CASE_KEYS) if (it.newCase && it.newCase[k] !== undefined) throw new Error(`第 ${i + 1} 筆的 newCase 不准帶 ${k} —— 要由醫師在系統裡確認`);
      if (hasNote && hasLabels) throw new Error(`第 ${i + 1} 筆同時有 note 與 labels —— 就診的標註請放在 newCase`);
    });
    return doc;
  }

  const noteIdFor = (ref) => `soap.handoff.${ref}`;
  const caseIdFor = (ref) => `case.handoff.${ref}`;

  // 同一位病人有多個病例時預設接到哪一個:治療中的優先,再看最近一次就診。
  function defaultTargetCase(list) {
    const last = (c) => arr(c.soapNotes).map((n) => str(n.visitDate)).filter(Boolean).sort().pop() || "";
    return [...list].sort((a, b) => {
      const act = (str(b.status || "active") === "active") - (str(a.status || "active") === "active");
      return act || last(b).localeCompare(last(a));
    })[0];
  }

  // D39 §6:note 的欄位檢查。有內容的禁帶欄位 / 清單外欄位 → 這一列報錯;空值只提醒(沒有東西會丟)。
  function noteContract(row, it) {
    if (!it.note || row.status === "already_imported") return;
    const keys = Object.keys(it.note);
    const banned = keys.filter((k) => FORBIDDEN_NOTE_KEYS.includes(k));
    const unknown = keys.filter((k) => !NOTE_KEYS_V1.includes(k));
    const bannedFilled = banned.filter((k) => filled(it.note[k]) && !(typeof it.note[k] === "string" && !it.note[k].trim()));
    const unknownFilled = unknown.filter((k) => filled(it.note[k]) && !(typeof it.note[k] === "string" && !it.note[k].trim()));
    if (bannedFilled.length) row.errors.push(`交接檔的 note 不能帶 ${bannedFilled.join("、")} —— 醫師結論與 Ting 自己的推理不由交接檔寫(D39 §6);AI 的分析請放 learning`);
    if (unknownFilled.length) row.errors.push(`note 有 v1 清單以外的欄位:${unknownFilled.join("、")} —— 以前會被靜默丟掉,現在擋下(D39 §6),請改交接檔`);
    const emptyOnes = [...banned.filter((k) => !bannedFilled.includes(k)), ...unknown.filter((k) => !unknownFilled.includes(k))];
    if (emptyOnes.length) row.warnings.push(`note 帶了空的 ${emptyOnes.join("、")}(交接檔不該有這些欄位;這次是空的,沒有內容會丟)`);
    const sys = keys.filter((k) => SYSTEM_NOTE_KEYS.includes(k));
    if (sys.length) row.warnings.push(`note 的 ${sys.join("、")} 由系統產生,交接檔帶的值不會用`);
  }

  // D39 §6:item.learning → 學習層。以 noteIdFor(ref) 為鍵;opts.learningDoc = 目前的學習層(算「新加幾項」),
  // opts.learningError = 學習層讀不到 / 讀不懂(這時不准寫,避免拿空的蓋掉雲端那份)。
  function planRowLearning(row, it, cases, opts) {
    if (it.learning === undefined) return;
    if (!it.note) { row.errors.push("只補標註的項目不能帶 learning(學習項目要掛在一次就診上)"); return; }
    const L = learningApi();
    if (!L) { row.errors.push("學習層模組沒載入,帶 learning 的這筆不能匯入(不會靜默丟掉)"); return; }
    const noteId = noteIdFor(row.ref);
    let ctx;
    if (row.status === "already_imported") {
      const at = L.locate(cases, noteId);
      if (!at) { row.errors.push("learning:找不到當初匯入的那筆 SOAP(可能被刪掉或 id 被改過),學習項目不匯入"); return; }
      if (str(it.note.visitDate) !== at.visitDate) {
        row.errors.push(`learning:系統裡這筆 SOAP 的就診日期是 ${at.visitDate || "(空)"},交接檔寫 ${str(it.note.visitDate) || "(空)"} —— 不符,學習項目不匯入`);
        return;
      }
      ctx = { note: at.note, caseId: at.caseId, caseNotes: arr(at.caseRecord.soapNotes), caseRecord: at.caseRecord };
    } else if (row.status === "append") {
      const target = cases.find((c) => c.id === row.targetCaseId) || {};
      ctx = { note: it.note, caseId: row.targetCaseId, caseNotes: [...arr(target.soapNotes), it.note], caseRecord: target };
    } else if (row.status === "new_patient") {
      ctx = { note: it.note, caseId: caseIdFor(row.ref), caseNotes: [it.note], caseRecord: it.newCase || {} };
    } else return;   // 身分還沒對上:等她選好再算
    const v = L.validateLearning(it.learning, ctx);
    row.errors.push(...v.errors.map((e) => `learning:${e}`));
    row.warnings.push(...v.warnings.map((w) => `learning:${w}`));
    const summary = { noteId, caseId: ctx.caseId, visitDate: str(ctx.note.visitDate), total: arr(it.learning && it.learning.items).length,
      add: 0, same: 0, conflicts: [], gaps: [], apply: false };
    if (opts.learningError) row.errors.push(`learning:${opts.learningError} —— 這次不能寫學習項目(避免蓋掉雲端那份)`);
    else if (!v.errors.length) {
      const m = L.mergeLearning(opts.learningDoc || L.emptyDoc(), noteId, { caseId: ctx.caseId, visitDate: str(ctx.note.visitDate), items: v.items });
      if (m.error) row.errors.push(`learning:${m.error}`);
      summary.add = m.added; summary.same = m.same; summary.conflicts = m.conflicts;
      if (m.conflicts.length) row.warnings.push(`learning:${m.conflicts.length} 項的 id 已經在學習層、內容不同 —— 保留原本那筆,不覆蓋(${m.conflicts.join("、")})`);
      // §5 refs 只放既有知識卡 id;卡不存在 → 寫入後進知識缺口。只提醒、不擋(缺卡不是交接檔的錯)。
      // opts.refExists 沒給 = 沒辦法判斷 → 不列(unresolvedRefs 回 []),不會把整包都當缺口。
      // 只看這次真的新加的項目:重放同一份交接檔是零變化,不能把缺口的「遇到幾次」再灌一次。
      const added = new Set(arr(m.addedIds));
      summary.gaps = typeof L.unresolvedRefs === "function" ? L.unresolvedRefs(v.items.filter((x) => added.has(str(x && x.id))), opts.refExists) : [];
      if (summary.gaps.length) row.warnings.push(`learning:引用的知識卡查不到 ${summary.gaps.join("、")} —— 照樣匯入,寫入後記進知識缺口`);
    }
    row.learning = summary;
  }

  // 2026-12-09 Ting「一班只匯入一次」:同一份交接檔裡,同一位病人同一天有兩筆以上 → 這幾筆全部擋下(都不匯)。
  // 多段錄音要在交接檔產出前合成一筆。病人身分用「解析之後」的:既有病人 = 病人編號(交接檔寫顯示代號、舊編號也會對到同一位);
  // 早就匯入過的 = 當初那筆所在病例的病人編號;新病人 = 預覽填的顯示代號(活動義診 = 活動流水號)。還沒對上身分的列不算。
  // 格式閘門 scripts/check-visit-handoff-file.js 擋同一條(訊息同樣寫 one visit = one item)。
  function sameVisitInFile(rows, cases) {
    const caseOfNote = new Map(), caseById = new Map(cases.map((c) => [c.id, c]));
    for (const c of cases) for (const n of arr(c.soapNotes)) if (n && n.id) caseOfNote.set(n.id, c);
    const groups = new Map();
    for (const r of rows) {
      if (!r.visitDate) continue;
      let who = "";
      if (r.status === "append") who = "pt:" + r.code;
      else if (r.status === "already_imported") {
        const c = caseOfNote.get(noteIdFor(r.ref)) || caseById.get(caseIdFor(r.ref));
        who = c && str(c.patientCode).trim() ? "pt:" + str(c.patientCode).trim() : "";
      } else if (r.status === "new_patient") {
        if (r.outreach) who = isOutreachSerial(r.code) ? "pt:" + r.code : "";
        else who = isDisplayCode(r.code) ? "new:" + normalizeDisplay(r.code) : "";
      }
      if (!who) continue;
      const k = who + "|" + r.visitDate;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      for (const r of list) {
        const others = list.filter((x) => x !== r).map((x) => x.ref).join("、");
        r.errors.push(`同一位病人同一天(${r.visitDate})在這份交接檔有 ${list.length} 筆(另見 ${others})—— 一次就診只能一筆(one visit = one item):`
          + `請 Ting 先把多段錄音合成一筆再交,這幾筆都不匯入`
          + (r.status === "new_patient" && !r.outreach ? "。如果其實是兩位不同的新病人、只是顯示代號相同:先匯入一位,下一批再匯入另一位" : ""));
      }
    }
  }

  // choices[ref] = { code, caseId, include, createNew, fillEmpty }(都可省略)
  // opts = { learningDoc, learningError }(都可省略;D39 學習層)
  function planHandoff(cases, items, choices, opts) {
    choices = choices || {};
    opts = opts || {};
    const byCode = new Map();
    const byDisplay = new Map();   // 顯示代號 → Set(病人編號)
    const byFormer = new Map();    // 舊編號(轉成 PT- 之前的)→ Set(現在的病人編號)
    for (const c of cases) {
      const code = str(c.patientCode).trim();
      if (!code) continue;
      if (!byCode.has(code)) byCode.set(code, []);
      byCode.get(code).push(c);
      for (const f of arr(c.formerPatientCodes)) {
        const fc = str(f).trim();
        if (fc) { if (!byFormer.has(fc)) byFormer.set(fc, new Set()); byFormer.get(fc).add(code); }
      }
      const dc = normalizeDisplay(c.displayCode);
      if (dc) { if (!byDisplay.has(dc)) byDisplay.set(dc, new Set()); byDisplay.get(dc).add(code); }
    }
    const existingNoteIds = new Set(cases.flatMap((c) => arr(c.soapNotes).map((n) => n.id)));
    const existingCaseIds = new Set(cases.map((c) => c.id));
    const rows = items.map((it) => {
      const ch = choices[it.ref] || {};
      const typed = ch.code !== undefined ? ch.code : it.patientCode;
      const code = normalizeCode(typed);
      const row = { ref: it.ref, code, candidateCode: str(it.patientCode), visitDate: str(it.note && it.note.visitDate), status: "", include: false,
        targetCaseId: "", targetChoices: [], sameDate: false, newFlags: [], fillFields: [], fillEmpty: false, errors: [], warnings: [] };
      if (existingNoteIds.has(noteIdFor(it.ref)) || existingCaseIds.has(caseIdFor(it.ref))) {
        row.status = "already_imported";
        return row;
      }
      if (!code) { row.status = "needs_code"; return row; }
      // 先比病人編號;再比舊編號(轉成 PT- 之前的,剛好一位才接上);再比顯示代號(剛好一位才接上,兩位以上要她改填病人編號)
      let ownerCode = byCode.has(code) ? code : "";
      const viaFormer = !ownerCode && byFormer.get(code);
      if (viaFormer && viaFormer.size === 1) {
        ownerCode = [...viaFormer][0];
        row.warnings.push(`${code} 是舊病人編號,已接到現在的 ${ownerCode}(交接檔下次請寫新編號)`);
      }
      if (viaFormer && viaFormer.size > 1) {
        row.status = "ambiguous";
        row.errors.push(`舊編號 ${code} 對到 ${viaFormer.size} 位病人,請改填現在的病人編號(${[...viaFormer].join("、")})`);
        return row;
      }
      const viaDisplay = !ownerCode && byDisplay.get(normalizeDisplay(code));
      if (viaDisplay && viaDisplay.size === 1) ownerCode = [...viaDisplay][0];
      if (viaDisplay && viaDisplay.size > 1) {
        row.status = "ambiguous";
        row.errors.push(`有 ${viaDisplay.size} 位病人的顯示代號都是 ${normalizeDisplay(code)},請改填病人編號(${[...viaDisplay].join("、")})`);
        return row;
      }
      const owned = ownerCode ? byCode.get(ownerCode) : null;
      if (ownerCode) row.code = ownerCode;
      // 只補標註:不加 SOAP,只填這位病人空著的標註欄位;已經有值的一律不動(不一樣就提醒)。
      if (!it.note) {
        if (!owned || !owned.length) { row.status = "code_not_found"; row.errors.push("只補標註只接既有病人 —— 系統裡找不到這個代號"); return row; }
        row.status = "labels";
        const L = it.labels;
        row.errors.push(...labelErrors(L, true));
        if (row.errors.length) return row;
        const target = owned.find((c) => c.id === ch.caseId) || defaultTargetCase(owned);
        row.targetCaseId = target.id;
        row.targetChoices = owned.map((c) => ({ id: c.id, title: str(c.caseTitle), status: str(c.status || "active"), visits: arr(c.soapNotes).length }));
        let fields = LABEL_KEYS.filter((k) => k !== "displayCode" && filled(L[k]) && !filled(target[k])
          && !(k === "birthYear" && filled(target.birthYearMonth)));
        fields = keepCategoryPair(fields, row.warnings);
        for (const k of LABEL_KEYS) {
          if (k !== "displayCode" && filled(L[k]) && filled(target[k]) && JSON.stringify(target[k]) !== JSON.stringify(k === "birthYear" ? Number(L[k]) : L[k])) {
            row.warnings.push(`${LABEL_NAMES[k]}已經有值,不覆蓋`);
          }
        }
        // 顯示代號是病人層級:這位病人每個病例都還沒有才補(補到他所有病例);已有不同的 → 不動、提醒。
        if (filled(L.displayCode)) {
          const want = normalizeDisplay(L.displayCode);
          const have = [...new Set(owned.map((c) => normalizeDisplay(c.displayCode)).filter(Boolean))];
          if (!have.length) {
            fields.unshift("displayCode");
            const others = [...(byDisplay.get(want) || [])].filter((p) => p !== ownerCode);
            if (others.length) row.warnings.push(`已經有別的病人的顯示代號是 ${want}(${others.join("、")})—— 顯示代號可以重複,確認不是同一人`);
          } else if (!have.includes(want)) row.warnings.push(`這位病人已經有顯示代號 ${have.join("、")},不改成 ${want}`);
        }
        row.fillFields = fields;
        row.fillEmpty = true;
        row.include = fields.length > 0 && (ch.include !== undefined ? !!ch.include : true);
        return row;
      }
      if (owned && owned.length) {
        const target = owned.find((c) => c.id === ch.caseId) || defaultTargetCase(owned);
        row.status = "append";
        row.targetCaseId = target.id;
        row.targetChoices = owned.map((c) => ({ id: c.id, title: str(c.caseTitle), status: str(c.status || "active"), visits: arr(c.soapNotes).length }));
        row.sameDate = !!row.visitDate && arr(target.soapNotes).some((n) => str(n.visitDate) === row.visitDate);
        row.include = ch.include !== undefined ? !!ch.include : !row.sameDate;
        const have = new Set(arr(target.safetyFlags).map(str));
        row.newFlags = arr(it.safetyFlags).map(str).filter((f) => f && !have.has(f));
        // safetyFlags 不走「補空白」:上面 newFlags 已經逐條併入,兩邊都做會重複處理。
        row.fillFields = keepCategoryPair(Object.keys(it.newCase || {}).filter((k) => k !== "id" && k !== "patientCode" && k !== "soapNotes" && k !== "safetyFlags"
          && filled(it.newCase[k]) && !filled(target[k])
          && !(k === "birthYear" && filled(target.birthYearMonth))), row.warnings);   // 已有出生年月就不另補出生年
        row.errors.push(...labelErrors(pickLabels(it.newCase), false));
        row.fillEmpty = ch.fillEmpty !== undefined ? !!ch.fillEmpty : true;
        if (row.sameDate) row.warnings.push(`這個病例 ${row.visitDate} 已經有一筆 SOAP —— 可能重複,預設不匯入`);
        return row;
      }
      // 系統裡沒有這個代號
      if (!it.newCase) { row.status = "code_not_found"; row.errors.push("系統裡找不到這個代號,而這筆沒有附新病人的病例資料"); return row; }
      row.status = "new_patient";
      if (str(it.newCase.outreachEventId).trim()) {
        // 活動義診病人:編號 = 活動流水號,沒有顯示代號;❤️★🌙 這類標註不需要(她 11/30:「病人是一次性的,所以不用標示太多」)。
        row.outreach = true;
        if (!isOutreachSerial(code)) row.errors.push("活動義診病人的編號要是活動流水號(大寫英數 + 連字號,例 EVT-S00-01)");
        else if (byCode.has(code) || byFormer.has(code)) row.errors.push(`編號 ${code} 已經有病人在用 —— 活動流水號不能重複`);
        const outLabels = pickLabels(it.newCase);
        if (filled(outLabels.displayCode)) row.errors.push("活動義診病人不設顯示代號(編號就是活動流水號)");
        const tri = str(it.newCase.outreachTriage).trim();
        if (tri && !["red", "yellow", "green"].includes(tri)) row.errors.push(`紅旗分級只能是 red / yellow / green(收到 ${tri})`);
        delete outLabels.displayCode;
        row.errors.push(...labelErrors(outLabels, false));
        row.include = !row.errors.length && ch.createNew !== false;   // 檔案明說是活動病人:預設勾,她可以取消
        return row;
      }
      // 交接檔帶來的候選代號在系統裡找不到 → 擱著。要建立新病人,得由她自己打一個顯示代號,
      // 不拿交接檔的舊代號(例:上一批交接的舊代號)直接當新病人的代號。
      if (ch.code === undefined && row.candidateCode) {
        row.errors.push("系統裡找不到這個候選代號。是新病人的話,請在代號欄改填顯示代號(族群字母 + 名姓縮寫,例 AQZ)");
      } else if (!isDisplayCode(code)) {
        row.errors.push(code === row.candidateCode
          ? "系統裡找不到這個候選代號。是新病人的話,請填顯示代號(族群字母 + 名姓縮寫,例 AQZ)"
          : "新病人請填顯示代號:族群字母 + 名姓縮寫,例 AQZ(只用字母)");
      } else {
        row.code = normalizeDisplay(code);
        if (byDisplay.has(row.code)) row.warnings.push(`已經有病人的顯示代號是 ${row.code} —— 如果是同一人,改填他的病人編號(${[...byDisplay.get(row.code)].join("、")})`);
      }
      const newLabels = pickLabels(it.newCase);
      delete newLabels.displayCode;   // 新病人的顯示代號用她在預覽打的那個
      row.errors.push(...labelErrors(newLabels, false));
      row.include = !row.errors.length && ch.createNew === true;
      return row;
    });
    // 兩筆新病人填同一個顯示代號:顯示代號本來就不唯一,不擋;但提醒 —— 同一人兩次就診會變成兩位病人
    const newCodes = new Map();
    for (const r of rows) if (r.status === "new_patient" && !r.errors.length) newCodes.set(r.code, (newCodes.get(r.code) || 0) + 1);
    for (const r of rows) if (r.status === "new_patient" && newCodes.get(r.code) > 1) r.warnings.push(`另一筆新病人也填了 ${r.code} —— 如果是同一人,先建立一筆、寫入後再把另一筆接上`);
    sameVisitInFile(rows, cases);
    rows.forEach((r, i) => noteContract(r, items[i]));
    rows.forEach((r, i) => planRowLearning(r, items[i], cases, opts));
    for (const r of rows) if (r.errors.length) r.include = false;
    // 學習項目:這一列沒錯、真的有新項目,而且 SOAP 這次會寫入(或早就匯入過 —— 重放補學習項目)才寫。
    for (const r of rows) if (r.learning) r.learning.apply = !r.errors.length && r.learning.add > 0 && (r.include || r.status === "already_imported");
    // 每一列各自獨立:有錯的列不匯,不擋其他列。
    return { rows, toApply: rows.filter((r) => r.include), learningToApply: rows.filter((r) => r.learning && r.learning.apply) };
  }

  // 回傳 { doc, results }(不改原物件)。只處理 plan.learningToApply。計畫之後學習層被改到對不上 → throw,整批不寫。
  function applyHandoffLearning(doc, items, plan) {
    const L = learningApi();
    if (!L) throw new Error("學習層模組沒載入");
    const byRef = new Map(items.map((it) => [it.ref, it]));
    let out = doc || L.emptyDoc();
    const results = [];
    for (const r of plan.learningToApply || []) {
      const it = byRef.get(r.ref);
      const m = L.mergeLearning(out, r.learning.noteId, { caseId: r.learning.caseId, visitDate: r.learning.visitDate, items: it.learning.items });
      if (m.error) throw new Error(m.error);
      out = m.doc;
      results.push({ ref: r.ref, noteId: r.learning.noteId, added: m.added, same: m.same, conflicts: m.conflicts, gaps: arr(r.learning.gaps) });
    }
    return { doc: out, results };
  }

  // 回傳新的病例陣列(不改原陣列)。只處理 plan 裡 include 的列。
  function applyHandoff(cases, items, plan, now, newPatientId) {
    now = now || new Date().toISOString();
    const taken = new Set(cases.flatMap((c) => [str(c.patientCode).trim(), ...arr(c.formerPatientCodes).map((f) => str(f).trim())]).filter(Boolean));
    const mintId = (ref) => {
      for (let i = 0; i < 50; i++) {
        const id = newPatientId ? newPatientId(ref, i) : "";
        if (id && !taken.has(id)) { taken.add(id); return id; }
      }
      throw new Error("無法產生不重複的病人編號");
    };
    const byRef = new Map(items.map((it) => [it.ref, it]));
    let out = cases.map((c) => c);
    const newCases = [];
    for (const r of plan.toApply) {
      const it = byRef.get(r.ref);
      if (r.status === "labels") {
        const L = it.labels;
        out = out.map((c) => {
          if (str(c.patientCode).trim() !== r.code) return c;
          const isTarget = c.id === r.targetCaseId;
          const next = Object.assign({}, c);
          let changed = false;
          for (const k of r.fillFields) {
            if (k === "displayCode") { if (!filled(c.displayCode)) { next.displayCode = normalizeDisplay(L.displayCode); changed = true; } continue; }
            if (!isTarget) continue;
            next[k] = k === "birthYear" ? Number(L[k]) : L[k];
            if (k === "treatmentStage") next.status = legacyStatusFor(L[k]);
            changed = true;
          }
          if (changed) next.updatedAt = now;
          return changed ? next : c;
        });
        continue;
      }
      const note = Object.assign({}, it.note, { id: noteIdFor(r.ref), createdAt: now, updatedAt: now });
      if (r.status === "append") {
        out = out.map((c) => {
          if (c.id !== r.targetCaseId) return c;
          const next = Object.assign({}, c, { soapNotes: [...arr(c.soapNotes), note], updatedAt: now });
          if (r.newFlags.length) next.safetyFlags = [...arr(c.safetyFlags), ...r.newFlags];
          if (r.fillEmpty) for (const k of r.fillFields) {
            next[k] = it.newCase[k];
            if (k === "treatmentStage") next.status = legacyStatusFor(it.newCase[k]);
          }
          return next;
        });
      } else if (r.status === "new_patient") {
        let pc;
        if (r.outreach) {
          if (taken.has(r.code)) throw new Error(`編號 ${r.code} 已經有病人在用`);
          taken.add(r.code);
          pc = r.code;
        } else pc = mintId(r.ref);
        const nc = Object.assign({}, it.newCase, { id: caseIdFor(r.ref), patientCode: pc, displayCode: r.outreach ? "" : r.code, soapNotes: [note], createdAt: now, updatedAt: now });
        if (filled(nc.treatmentStage)) nc.status = legacyStatusFor(nc.treatmentStage);
        newCases.push(nc);
      }
    }
    return [...newCases, ...out];
  }

  // ── Import Receipt acuting-import-receipt-v1(2026-12-09 Workflow Update「一班只匯入一次」)──
  // 寫入成功、雲端確認之後才由呼叫端產生(app.js applyHandoffFromPanel)。純函式:不改 plan / before / after。
  // 只含代號與狀態,不含病歷內容;reason 是系統訊息(欄位名、日期、代號),不轉述病歷文字。
  // 新病人的永久編號只在這裡出現 —— 登入病例視窗依 ref 更新私人 Patient Identity Registry,收據是唯一的回填來源。
  const RECEIPT_SCHEMA = "acuting-import-receipt-v1";
  const RECEIPT_STATUSES = ["appended", "new_patient", "skipped_same_date", "already_imported", "not_selected", "error"];
  function importReceipt(input) {
    const o = input || {};
    const plan = o.plan || { rows: [] };
    const before = arr(o.before), after = arr(o.after);
    const count = (list) => ({ cases: list.length, soap: list.reduce((s, c) => s + arr(c && c.soapNotes).length, 0) });
    const index = (list) => {
      const byId = new Map(), noteCase = new Map(), codes = new Set();
      for (const c of list) {
        if (!c) continue;
        byId.set(c.id, c);
        const pc = str(c.patientCode).trim();
        if (pc) codes.add(pc);
        for (const n of arr(c.soapNotes)) if (n && n.id) noteCase.set(n.id, c);
      }
      return { byId, noteCase, codes };
    };
    const B = index(before), A = index(after);
    const pick = (c) => ({ patientCode: c ? str(c.patientCode).trim() : "", displayCode: c ? normalizeDisplay(c.displayCode) : "", caseId: c ? str(c.id) : "" });
    const rows = arr(plan.rows).map((r) => {
      const noteId = noteIdFor(r.ref);
      const base = { ref: str(r.ref), status: "", patientCode: "", displayCode: "", caseId: "", noteId: "", visitDate: str(r.visitDate), reason: "" };
      if (r.errors && r.errors.length) {
        // 有錯的列沒有寫入;代號只填「系統裡真的有」的(或新病人在預覽填的顯示代號),不把交接檔的候選代號當成身分
        const known = r.status === "append" || r.status === "labels" ? B.byId.get(r.targetCaseId)
          : r.status === "already_imported" ? B.noteCase.get(noteId) || B.byId.get(caseIdFor(r.ref)) : null;
        const id = known ? pick(known) : { patientCode: B.codes.has(r.code) ? r.code : "",
          displayCode: r.status === "new_patient" && !r.outreach && isDisplayCode(r.code) ? normalizeDisplay(r.code) : "" };
        return Object.assign(base, id, { status: "error", noteId: B.noteCase.has(noteId) ? noteId : "", reason: r.errors.join(" / ") });
      }
      if (r.status === "already_imported") {
        const c = B.noteCase.get(noteId) || B.byId.get(caseIdFor(r.ref)) || A.noteCase.get(noteId) || A.byId.get(caseIdFor(r.ref));
        const hasNote = !!(B.noteCase.get(noteId) || A.noteCase.get(noteId));
        return Object.assign(base, pick(c), { status: "already_imported", noteId: hasNote ? noteId : "", reason: "這一筆早就匯入過,這次沒有再寫" });
      }
      if (r.include) {
        if (r.status === "new_patient") {
          const c = A.byId.get(caseIdFor(r.ref));
          const ok = !!c && !B.byId.has(caseIdFor(r.ref)) && A.noteCase.get(noteId) === c;
          return ok ? Object.assign(base, pick(c), { status: "new_patient", noteId })
            : Object.assign(base, { status: "error", displayCode: str(r.code), reason: "寫入後在病例裡找不到這位新病人(請回報,不要重匯)" });
        }
        if (r.status === "labels") {
          const c = A.byId.get(r.targetCaseId);
          return Object.assign(base, pick(c), { status: c ? "appended" : "error",
            reason: c ? `只補標註 ${arr(r.fillFields).length} 欄(沒有新增 SOAP)` : "寫入後找不到要補標註的病例(請回報)" });
        }
        const c = A.noteCase.get(noteId);
        const ok = !!c && c.id === r.targetCaseId && !B.noteCase.has(noteId);
        return ok ? Object.assign(base, pick(c), { status: "appended", noteId })
          : Object.assign(base, pick(B.byId.get(r.targetCaseId)), { status: "error", reason: "寫入後在病例裡找不到這筆 SOAP(請回報,不要重匯)" });
      }
      if (r.status === "append") {
        const c = B.byId.get(r.targetCaseId);
        return Object.assign(base, pick(c), r.sameDate
          ? { status: "skipped_same_date", reason: `這個病例 ${r.visitDate} 已經有一筆 SOAP,預設不匯入` }
          : { status: "not_selected", reason: "預覽沒有勾選" });
      }
      if (r.status === "new_patient") return Object.assign(base, { status: "not_selected", displayCode: r.outreach ? "" : str(r.code), patientCode: r.outreach ? str(r.code) : "",
        reason: r.outreach ? "活動義診病人沒有勾選建立" : "沒有勾「建立新病人」" });
      if (r.status === "labels") return Object.assign(base, pick(B.byId.get(r.targetCaseId)), { status: "not_selected", reason: arr(r.fillFields).length ? "預覽沒有勾選" : "沒有空白的標註欄位可補" });
      if (r.status === "needs_code") return Object.assign(base, { status: "not_selected", reason: "沒有填代號" });
      return Object.assign(base, { status: "not_selected", reason: "沒有寫入" });
    });
    const file = str(o.file).split(/[\\/]/).pop();
    return { schema: RECEIPT_SCHEMA, importedAt: str(o.importedAt), file, before: count(before), after: count(after), rows };
  }

  /* 收據的學習層那一段(2026-12-16;回 Codex 12/11 問的「學習層寫入筆數與部分失敗」)。
   * 只有數字、學習項目 id、知識卡 id —— 不帶任何學習內容(收據可以下載,跟病例收據同一個「只含代號」原則)。
   *   none     這批沒有學習項目
   *   written  寫進去了:每列加了幾項、已經在的幾項、id 相同但內容不同而保留原本的是哪些、引用了但查不到的知識卡
   *   failed   病例已寫、學習層沒寫(學習層是整份一次寫,沒有「寫一半」);error = 原因第一行,重新匯入同一份會補上
   * 附在 importReceipt 的結果上(receipt.learning),不改 RECEIPT_STATUSES —— 那六種描述的是病例列。 */
  const LEARNING_RECEIPT_STATUSES = ["none", "written", "failed"];
  function learningReceipt(input) {
    const o = input || {};
    const planned = arr(o.plan && o.plan.learningToApply);
    const empty = (status, error) => ({ status, added: 0, same: 0, conflicts: 0, gaps: [], rows: [], error: error || "" });
    if (!planned.length) return empty("none");
    if (o.error) {
      const out = empty("failed", str(o.error).split("\n")[0]);
      out.rows = planned.map((r) => ({ ref: str(r.ref), noteId: str(r.learning && r.learning.noteId), status: "failed", added: 0, same: 0, conflicts: [], gaps: [] }));
      return out;
    }
    const rows = arr(o.results).map((x) => ({ ref: str(x.ref), noteId: str(x.noteId), status: "written",
      added: Number(x.added) || 0, same: Number(x.same) || 0, conflicts: arr(x.conflicts).map(str), gaps: arr(x.gaps).map(str) }));
    return { status: "written", added: rows.reduce((s, r) => s + r.added, 0), same: rows.reduce((s, r) => s + r.same, 0),
      conflicts: rows.reduce((s, r) => s + r.conflicts.length, 0), gaps: [...new Set(rows.flatMap((r) => r.gaps))], rows, error: "" };
  }

  const api = { SCHEMA, LABEL_KEYS, LABEL_NAMES, NOTE_KEYS_V1, FORBIDDEN_NOTE_KEYS, parseHandoff, planHandoff, applyHandoff, applyHandoffLearning,
    RECEIPT_SCHEMA, RECEIPT_STATUSES, importReceipt, LEARNING_RECEIPT_STATUSES, learningReceipt,
    isDisplayCode, isOutreachSerial, normalizeDisplay, noteIdFor, caseIdFor };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingVisitHandoff = api;
})(typeof window !== "undefined" ? window : globalThis);
