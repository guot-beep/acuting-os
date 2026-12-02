/* soap-site-modes.js — 依看診地點決定 SOAP 表單預設展開哪幾區(Phase C2,Ting 2026-12-02「核准 Phase C」)。
 * 設計:docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md §2–3「1.1 三種模式」:不做三套表單,同一資料結構,只改預設開合。
 *   外部診所:上次治療、Provider、要問的 —— 這幾區本來就一直顯示,所以這裡給的是「先跳到哪裡」;
 *   Bastyr:檢查、紅旗、轉診 —— 預設展開西醫檢查、西醫病名 / 安全旗標兩區;
 *   活動義診:已有自己的快速流(js/outreach-ui.js),不套這張表。
 * 畫面歸 Codex(Ting:「他會大改介面所以你不碰ui」):Codex 在開 SOAP 編輯框時呼叫 modeFor(case),照回傳的 open / focus 做。
 * 真值表 scripts/validate-phase-c.js(含「每個區塊在 index.html 的 SOAP 表單裡找得到」)。
 *
 * 規則:
 *   1. **只會展開,不會收合。** 有內容的區塊由 data-open-if-filled 自己展開,這張表永遠不回「收起來」。
 *   2. 區塊用**欄位名稱**定位(例如裡面有 name="safetyFlagLinks" 的那個 <details>),不用 class —— 版面改了還找得到;
 *      找不到時驗證器會紅,不會默默失效。
 *   3. 不認得的地點 / 沒填地點 = 現在的預設(什麼都不多開)。 */
(function (global) {
  "use strict";
  const str = (v) => (v == null ? "" : String(v));

  /** 區塊定位:id(details 本身的 id)、或 field(區塊裡某個欄位的 name)、或 navLabel(fieldset 的 data-nav-label)。 */
  const SECTIONS = {
    exam: { zh: "西醫檢查", id: "soapExamDetails", collapsible: true },
    dxFlags: { zh: "西醫病名、中醫病名、安全旗標", field: "safetyFlagLinks", collapsible: true },
    patternDetail: { zh: "辨證細節、病機", field: "pathomechanism", collapsible: true },
    needling: { zh: "針刺參數", field: "retentionMinutes", collapsible: true },
    westernMeds: { zh: "西藥(本次變動)", field: "westernMeds", collapsible: true },
    reasoning: { zh: "臨床推理 / 按語", field: "differentialConsidered", collapsible: true },
    cycle: { zh: "週期 / 生殖", id: "soapCycleSection", collapsible: true },
    carry: { zh: "上次治療", navLabel: "上次", collapsible: false },
    supervisorQuestion: { zh: "轉介 / 督導問題(Provider、要問的)", field: "referralOrSupervisorQuestion", collapsible: false },
  };

  const MODES = {
    external: { zh: "外部診所(跟 preceptor)", open: [], focus: "carry", emphasize: ["carry", "supervisorQuestion"] },
    bastyr: { zh: "Bastyr", open: ["exam", "dxFlags"], focus: "exam", emphasize: ["exam", "dxFlags"] },
    home: { zh: "自家", open: [], focus: "", emphasize: [] },
    outreach: { zh: "活動義診", open: [], focus: "", emphasize: [], handledBy: "outreach-quick-flow" },
  };
  const DEFAULT_MODE = { zh: "預設", open: [], focus: "", emphasize: [] };

  /** 病例 → 這個地點的 SOAP 模式。回傳新物件(呼叫端改它不影響表)。 */
  function modeFor(caseItem) {
    const site = str(caseItem && caseItem.clinicSite);
    const m = MODES[site] || DEFAULT_MODE;
    return { site: MODES[site] ? site : "", zh: m.zh, open: m.open.slice(), focus: m.focus, emphasize: m.emphasize.slice(), handledBy: m.handledBy || "" };
  }

  const api = { SECTIONS, MODES, modeFor };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.AcuTingSoapSiteModes = api;
})(typeof window !== "undefined" ? window : globalThis);
