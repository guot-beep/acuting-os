/** 原型頁的啟動檔。「把還沒核准的也當成已核准」只在這裡、只在記憶體裡做,標題會寫明;js/patient-education-ui.js 沒有核准的能力。 */
(async function () {
  "use strict";
  const get = async (url, kind) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r[kind](); };
  const app = document.getElementById("app"), box = document.getElementById("simulate");
  try {
    const [aiSource, mods, demo] = await Promise.all([
      get("../../scripts/patient-education-contract.js", "text"),
      get("modules.json", "json"), get("cases.json", "json")]);
    const contract = window.AcuTingEducationContract;
    // 插圖指令的函式只在 Node 那支裡(正式站不載入)。原型頁照原檔執行,一個字都不改。
    const parts = { "../js/patient-education-contract.js": contract, "./lib/knowledge-collections.js": { NAMED_SOURCE_TYPES: new Set() } }, mod = { exports: {} };
    // eslint-disable-next-line no-new-func
    new Function("module", "require", aiSource)(mod, Object.assign((name) => parts[name], { main: null }));
    // 排版測試沒有醫學內容,標題不加註(改英文標題會讓它的譯文失效)
    const mark = (m) => (m.id === "edu.layout_test" ? {} : { title_zh: m.title_zh + "(未核准)", title_en: m.title_en + " (not approved)" });
    const simulated = (list) => list.map((m) => (m.review_status === "approved" ? m : { ...m, ...mark(m), review_status: "approved", review_due_at: "2099-12-31" }));
    const pick = () => (box.checked ? simulated(mods.modules) : mods.modules);
    const ui = window.AcuTingPatientEducation.mount(app, { contract, illustrate: mod.exports.buildIllustrationPrompt, modules: pick(), cases: demo.cases, keyNames: demo.keyNames,
      notice: ["原型示範:虛構病人,不可交給病人", "Prototype: fictional patients, not for patients"] });
    box.addEventListener("change", () => { ui.model.setModules(pick()); ui.repaint(); });
  } catch (e) { app.textContent = "原型載入失敗 Prototype failed to load: " + e.message; }
})();
