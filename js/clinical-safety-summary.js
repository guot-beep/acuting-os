/* clinical-safety-summary.js — 安全摘要的共用資料契約(純函式,零 DOM、不寫任何東西)。規格:docs/CLINICAL_SAFETY_SUMMARY_CONTRACT.md
 *
 * 兩件事:① 交互檢查的結果屬於哪一種狀態 ② SOAP 每一格的字是這次寫的還是上次帶過來的。
 * 不判斷嚴重度、不判斷安不安全、不改動也不取代 js/interaction-check.js 的三層結果;只替畫面回答「可以怎麼說」。
 * 2026-12-29:carryReview 接在 SOAP 存檔前的提醒(app.js reviewCarriedSoap);interactionState 還沒接畫面。 */
(function (global) {
  "use strict";
  const arr = (v) => (Array.isArray(v) ? v : []);

  // 四種狀態不准合併。沒有「安全」這一種。
  const STATES = {
    not_checked: ["沒有檢查", "Not checked"],
    insufficient_data: ["資料不足,只比對了一部分", "Insufficient data: only partly compared"],
    checked_no_match: ["已比對,沒有符合的記載;不代表安全", "Compared, no documented match; this does not mean safe"],
    match_found: ["有符合的記載,請看內容", "Documented match found; review it"],
  };

  /** r = AcuTingInteractionCheck.check() 的結果。complete=false 時,不論哪一種狀態都要一起列出 notCompared。 */
  function interactionState(r) {
    const out = (state, reason, notCompared = []) => ({ state, reason, complete: state !== "not_checked" && !notCompared.length, notCompared });
    if (!r || !Array.isArray(r.tierA) || !Array.isArray(r.tierB)) return out("not_checked", "module_unavailable");
    const missing = [...arr(r.notCompared), ...arr(r.gaps && r.gaps.A)];
    if (r.tierA.length || r.tierB.length) return out("match_found", "documented", missing);
    if (!r.hasMedicine) return out("not_checked", arr(r.unsure).length ? "medication_status_unknown" : "no_medication_recorded", missing);
    if (!r.hasOtherSide) return out("not_checked", "nothing_to_compare_with", missing);
    if (!r.comparedA && !arr(r.scopeB).length) return out("not_checked", "no_card_data_to_compare", missing);
    return missing.length ? out("insufficient_data", "some_items_not_compared", missing) : out("checked_no_match", "compared");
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

  const api = { STATES, CARRY_GROUPS, interactionState, fieldSources, carryReview, FORM_FIELD };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingClinicalSafetySummary = api;
})(typeof window !== "undefined" ? window : globalThis);
