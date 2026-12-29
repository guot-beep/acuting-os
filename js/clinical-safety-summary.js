/* clinical-safety-summary.js — 安全摘要的共用資料契約(純函式,零 DOM、不寫任何東西)。規格:docs/CLINICAL_SAFETY_SUMMARY_CONTRACT.md
 *
 * 兩件事:① 交互檢查的結果屬於哪一種狀態 ② SOAP 每一格的字是這次寫的還是上次帶過來的。
 * 不判斷嚴重度、不判斷安不安全、不改動也不取代 js/interaction-check.js 的三層結果;只替畫面回答「可以怎麼說」。
 * 2026-12-29:有測試,還沒有接到任何畫面(index.html 沒有載入)。 */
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
  /** 每一格的來源。same_as_previous 只表示「跟上一診一字不差」,看不出醫師有沒有重新確認 —— 不准顯示成已確認。 */
  function fieldSources(note, previous, { fields, marker }) {
    const mark = String(marker || "").trim();
    if (!arr(fields).length || !mark) throw new Error("fieldSources 要給 fields 與 marker(app.js 的沿用欄位清單與標記)");
    const out = {};
    for (const key of fields) {
      const v = note ? note[key] : undefined;
      out[key] = isEmpty(v) ? "empty"
        : typeof v === "string" && v.includes(mark) ? "carried_unreviewed"
        : previous && JSON.stringify(v) === JSON.stringify(previous[key]) ? "same_as_previous"
        : "this_visit";
    }
    return out;
  }

  const api = { STATES, interactionState, fieldSources };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingClinicalSafetySummary = api;
})(typeof window !== "undefined" ? window : globalThis);
