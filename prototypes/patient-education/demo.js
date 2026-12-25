/** 原型頁的啟動檔。「模擬已核准」只在這裡、只在記憶體裡做;js/patient-education-ui.js 沒有核准的能力。 */
(async function () {
  "use strict";
  const get = async (url, kind) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r[kind](); };
  const app = document.getElementById("app"), box = document.getElementById("simulate");
  try {
    const [contractSource, collectionsSource, mods, demo] = await Promise.all([
      get("../../scripts/patient-education-contract.js", "text"), get("../../scripts/lib/knowledge-collections.js", "text"),
      get("modules.json", "json"), get("cases.json", "json")]);
    const contract = window.PatientEducationContractLoader.build(contractSource, collectionsSource);
    const simulated = (list) => list.map((m) => ({ ...m, review_status: "approved", review_due_at: "2099-12-31" }));
    const pick = () => (box.checked ? simulated(mods.modules) : mods.modules);
    const ui = window.AcuTingPatientEducation.mount(app, { contract, modules: pick(), cases: demo.cases, keyNames: demo.keyNames,
      notice: ["原型示範:虛構病人,內容未核准,不可交給病人", "Prototype: fictional patients, unapproved content, not for patients"] });
    box.addEventListener("change", () => { ui.model.setModules(pick()); ui.repaint(); });
  } catch (e) { app.textContent = "原型載入失敗 Prototype failed to load: " + e.message; }
})();
