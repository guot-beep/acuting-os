/* clinical-safety-summary.js — 安全摘要的共用資料契約(純函式,零 DOM、不寫任何東西)。規格:docs/CLINICAL_SAFETY_SUMMARY_CONTRACT.md
 *
 * 兩件事:① 交互檢查的結果屬於哪一種狀態 ② SOAP 每一格的字是這次寫的還是上次帶過來的。
 * 不判斷嚴重度、不判斷安不安全、不改動也不取代 js/interaction-check.js 的三層結果;只替畫面回答「可以怎麼說」。
 * 2026-12-29:carryReview 接在 SOAP 存檔前的提醒(app.js reviewCarriedSoap);interactionState 2026-12-30 接到病例頁、SOAP 表單、診前單、診前匯出(SOL S9)。 */
(function (global) {
  "use strict";
  const arr = (v) => (Array.isArray(v) ? v : []);

  // 四種狀態不准合併。沒有「安全」這一種。
  // 用語是 SOL 2026-12-30 S9 定稿(docs/research_packs/sol_batches_20261229/SOL_VERDICT_S9.md),要改先送審。
  const STATES = {
    not_checked: ["沒有檢查，請確認原因。", "Not checked. Review the reason."],
    insufficient_data: ["資料不足，僅完成部分比對。", "Insufficient data: only part of the check was completed."],
    checked_no_match: ["已完成預定範圍的比對，未發現符合的記載；不代表安全。", "Check completed within the defined scope. No documented matches found; this does not establish safety."],
    match_found: ["發現符合系統風險比對規則的記載，請查閱內容。", "Documented matches to the system's risk-checking rules were found. Review the details."],
  };
  const MATCH_INCOMPLETE = ["有符合的記載，但仍有部分項目未完成比對。請查閱結果並確認未比對項目。", "Documented matches were found, but some items remain unchecked. Review the results and verify the unchecked items."];
  const NO_PAIR = ["沒有檢查：目前沒有可供比對的藥物組合。", "Not checked: No medication pairs are available for comparison."];
  // 沒有檢查的原因 → 整句
  const REASONS = {
    module_unavailable: ["沒有檢查：檢查未完成，請確認原因（檢查程式或知識庫沒有載入）。", "Not checked: Check incomplete; review the reason (the checker or the library did not load)."],
    medication_status_unknown: ["沒有檢查：有用藥紀錄，但目前用藥狀態不明，請先確認。", "Not checked: Medication records exist, but current use is unclear. Please verify first."],
    medication_not_linked: ["沒有檢查：用藥紀錄尚未連結可供比對的藥物資料。", "Not checked: Medication records are not linked to data available for comparison."],
    medication_missing: ["沒有檢查：用藥資料未填寫，請確認。", "Not checked: Medication information is missing; please verify."],
    medication_past_only: ["沒有檢查：請確認目前用藥狀態及最後一次使用時間。", "Not checked: Verify current medication status and the time of the last dose."],
    no_card_data_to_compare: ["沒有檢查：缺少必要的風險比對資料。", "Not checked: Required risk-checking data are missing."],
    no_medication_recorded: NO_PAIR, nothing_to_compare_with: NO_PAIR,
  };

  /** r = AcuTingInteractionCheck.check() 的結果。complete=false 時,不論哪一種狀態都要一起列出 notCompared。 */
  function interactionState(r) {
    const out = (state, reason, notCompared = []) => ({ state, reason, complete: state !== "not_checked" && !notCompared.length, notCompared });
    if (!r || !Array.isArray(r.tierA) || !Array.isArray(r.tierB)) return out("not_checked", "module_unavailable");
    const missing = [...arr(r.notCompared), ...arr(r.gaps && r.gaps.A)];
    if (r.tierA.length || r.tierB.length) return out("match_found", "documented", missing);
    if (!r.hasMedicine) return out("not_checked", arr(r.unsure).length ? "medication_status_unknown" : arr(r.medText).length ? "medication_not_linked"
      : r.noRecord ? "medication_missing" : r.pastOnly ? "medication_past_only" : "no_medication_recorded", missing);
    // 有西藥、但沒有一個連到藥卡 → 不管有沒有處方,一項都沒比
    if (r.hasDrugCard === false) return out("not_checked", "medication_not_linked", missing);
    if (!r.hasOtherSide) return out("not_checked", "nothing_to_compare_with", missing);
    if (!r.comparedA && !arr(r.scopeB).length) return out("not_checked", "no_card_data_to_compare", missing);
    return missing.length ? out("insufficient_data", "some_items_not_compared", missing) : out("checked_no_match", "compared");
  }

  /** 畫面與匯出共用的一句話 [中文, 英文]。s = interactionState() 的回傳值。 */
  const describeState = (s) => (s.state === "not_checked" ? REASONS[s.reason] || STATES.not_checked : s.state === "match_found" && !s.complete ? MATCH_INCOMPLETE : STATES[s.state]);

  /** 沒比對到的項目,依原因併成一組。「沒有檢查」時只列檢查引擎點名的(本來就沒東西可比,不必再列每張卡缺什麼)。 */
  function missingText(s, r) {
    const by = new Map();
    for (const g of s.state === "not_checked" ? arr(r && r.notCompared) : s.notCompared) by.set(g.why, [...new Set([...(by.get(g.why) || []), g.name])]);
    return [...by].map(([why, names]) => `${names.join("、")}(${why})`).join(";");
  }

  const isEmpty = (v) => v === null || v === undefined || (typeof v === "string" ? !v.trim() : Array.isArray(v) && !v.length);
  // 比對用的樣子:頭尾空白、證型的信心與備註不算「不同」(新的一診表單本來就不帶那兩格)。
  const plain = (v) => Array.isArray(v) ? v.map((x) => (x && typeof x === "object" && x.patternId ? [x.patternId, !!x.isPrimary] : x)) : String(v ?? "").trim();
  /** 每一格的來源。same_as_previous 只表示「跟上一診一字不差」,看不出醫師有沒有重新確認 —— 不准顯示成已確認。 */
  function fieldSources(note, previous, { fields, marker }) {
    const mark = String(marker || "").trim();
    if (!arr(fields).length || !mark) throw new Error("fieldSources 要給 fields 與 marker(app.js 的沿用欄位清單與標記)");
    const out = {};
    for (const key of fields) {
      const v = note ? note[key] : undefined;
      out[key] = isEmpty(v) ? "empty"
        : typeof v === "string" && v.includes(mark) ? "carried_unreviewed"
        : previous && JSON.stringify(plain(v)) === JSON.stringify(plain(previous[key])) ? "same_as_previous"
        : "this_visit";
    }
    return out;
  }

  // 存檔前提醒的分組:畫面一行 = 她心裡的一件事(用穴的文字和連結是同一件)。
  // 每一個會自動沿用的欄位都要在某一組裡,漏一個就是少提醒一個(test-clinical-safety-summary.js 逐一對)。
  const CARRY_GROUPS = [
    { id: "subjective", zh: "S 主觀", en: "Subjective", fields: ["subjective"] },
    { id: "objective", zh: "O 客觀", en: "Objective", fields: ["objective"] },
    { id: "assessment", zh: "A 評估", en: "Assessment", fields: ["assessment"] },
    { id: "pattern", zh: "證型", en: "TCM pattern", fields: ["tcmPattern", "tcmPatternSelections", "tcmPatternLinks"] },
    { id: "pathomechanism", zh: "病機", en: "Pathomechanism", fields: ["pathomechanism"] },
    { id: "western", zh: "西醫病名", en: "Western conditions", fields: ["westernConditionLinks"] },
    { id: "eastern", zh: "中醫病名", en: "TCM diseases", fields: ["easternDiseaseLinks"] },
    { id: "safety", zh: "安全旗標", en: "Safety flags", fields: ["safetyFlagLinks"] },
    { id: "plan", zh: "P 計畫", en: "Plan", fields: ["plan"] },
    { id: "principle", zh: "治法", en: "Treatment principle", fields: ["treatmentPrinciple"] },
    { id: "points", zh: "用穴", en: "Points", fields: ["pointsUsed", "acupointLinks"] },
    { id: "technique", zh: "手法", en: "Technique", fields: ["technique"] },
    { id: "retention", zh: "留針(分)", en: "Retention (min)", fields: ["retentionMinutes"] },
    { id: "modalities", zh: "其他處置", en: "Other modalities", fields: ["modalitiesPerformed", "modalities"] },
    { id: "herbs", zh: "方藥", en: "Formula & herbs", fields: ["formulaHerbs", "formulaLinks", "herbLinks"] },
    { id: "western_meds", zh: "西藥", en: "Western meds", fields: ["westernMeds", "medicationLinks"] },
    { id: "followUp", zh: "下次計畫", en: "Next follow-up", fields: ["followUp"] },
  ];
  const FORM_FIELD = { tcmPatternSelections: "tcmPatternPrimary", tcmPatternLinks: "tcmPatternPrimary" };   // 表單上的欄名不同的
  /** 新的一診要存之前,哪幾件事還跟上一診一樣。jump = 點了跳去哪一格(還沒改的那一格)。沒有上一診 → []。
   *  changed = 同一組裡已經改過的欄位(例:用穴文字改了、連結還是上次的)。 */
  function carryReview(note, previous, opts) {
    if (!previous) return [];
    const src = fieldSources(note, previous, opts);
    return CARRY_GROUPS.map((g) => {
      const same = g.fields.filter((f) => src[f] === "same_as_previous" || src[f] === "carried_unreviewed");
      return { id: g.id, zh: g.zh, en: g.en, jump: FORM_FIELD[same[0]] || same[0], same, marked: g.fields.some((f) => src[f] === "carried_unreviewed"),
        changed: same.length ? g.fields.filter((f) => src[f] === "this_visit") : [], key: g.id + ":" + JSON.stringify(same.map((f) => plain(note[f]))) };
    }).filter((g) => g.same.length);
  }

  const api = { STATES, REASONS, MATCH_INCOMPLETE, describeState, missingText, CARRY_GROUPS, interactionState, fieldSources, carryReview, FORM_FIELD };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingClinicalSafetySummary = api;
})(typeof window !== "undefined" ? window : globalThis);
