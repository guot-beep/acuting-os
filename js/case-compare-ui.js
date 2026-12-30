/* Phase C1 presentation. Uses canonical visit-link matching and comparison counts. */
(function () {
  "use strict";
  const panel = document.querySelector("#caseComparePanel");
  const Comparison = window.AcuTingCaseCompare;
  const Audit = window.AcuTingPracticeAudit;
  if (!panel || !Comparison || !Audit) return;
  const fields = panel.querySelector("[data-cc-fields]");
  const form = panel.querySelector("form");
  const results = panel.querySelector("[data-cc-results]");
  const report = panel.querySelector("[data-cc-report]");
  const isEn = () => document.body && document.body.dataset && document.body.dataset.contentMode === "english";
  const bi = (en, zh) => (isEn() ? en : `${en} · ${zh}`);
  const labelOf = (key) => ({
    points: bi("Acupoints", "穴位"),
    formulas: bi("Formulas", "方劑"),
    herbs: bi("Herbs", "中藥"),
    patterns: bi("Patterns", "證型"),
    conditions: bi("Conditions", "病症"),
    modalities: bi("Modalities", "處置"),
  }[key] || key);
  const cases = () => clinicalCases.filter((c) => !c.deleted && !c.archived && !c.deprecated);
  const split = (value) => String(value || "").split(/[,，、;；\n]+/).map((v) => v.trim()).filter(Boolean);
  const criteria = () => {
    const data = new FormData(form);
    return { mode: data.get("mode"), clinicSite: data.get("clinicSite"), ...Object.fromEntries(Comparison.KINDS.map((k) => [k,split(data.get(k))])) };
  };
  const title = (row) => [row.displayCode || row.patientCode,row.caseTitle].filter(Boolean).join(" · ");
  const noRecord = () => bi("Not documented", "未記載");
  let searched = false;
  let lastCaseSnapshot = null;
  let lastComparedIds = [];
  function renderFieldInputs() {
    const saved = {};
    for (const key of Comparison.KINDS) {
      const inp = fields.querySelector(`input[name="${key}"]`);
      if (inp) saved[key] = inp.value;
    }
    fields.innerHTML = Comparison.KINDS.map((key) => `<label>${labelOf(key)}<input name="${key}" list="cc-list-${key}" autocomplete="off"><datalist id="cc-list-${key}"></datalist></label>`).join("");
    for (const key of Comparison.KINDS) {
      const inp = fields.querySelector(`input[name="${key}"]`);
      if (inp && saved[key]) inp.value = saved[key];
    }
  }
  renderFieldInputs();

  function loadChoices() {
    const choices = Object.fromEntries(Comparison.KINDS.map((key) => [key,new Set()]));
    for (const c of cases()) {
      for (const note of c.soapNotes || []) {
        const links = Audit.visitLinks(note);
        for (const key of Comparison.KINDS) links[key].forEach((value) => choices[key].add(value));
      }
      for (const value of c.westernConditions || []) if (typeof value === "string") choices.conditions.add(value);
    }
    for (const key of Comparison.KINDS) {
      panel.querySelector(`#cc-list-${key}`).innerHTML = [...choices[key]].sort().map((value) => `<option value="${escapeAttribute(value)}"></option>`).join("");
    }
  }
  function paintResults() {
    report.replaceChildren();
    results.replaceChildren();
    if (!searched || !panel.open) return;
    const query = criteria();
    const hasTerms = Comparison.KINDS.some((key) => query[key].length);
    const rows = hasTerms ? Comparison.filterCases(cases(),query,Audit) : [];
    const statusMsg = hasTerms
      ? `${rows.length} ${bi("matched cases", "符合病例")}`
      : bi("Enter at least one recorded term", "至少輸入一項原記條件");
    const undatedText = bi("Undated", "無日期");
    const matchVisitsText = bi("matching visits", "符合就診");
    const compareBtnText = isEn() ? "Compare selected (choose 2–4 cases)" : "Compare selected · 並列比較（選 2–4 個病例）";
    results.innerHTML = `<p role="status">${statusMsg}</p>
      ${rows.length ? `<ul class="cc-matches">${rows.map((row)=>`<li><label><input type="checkbox" value="${escapeAttribute(row.caseId)}" data-cc-pick>${escapeHtml(title(row))}</label>
        <details><summary>${row.matched.length} ${matchVisitsText}</summary><ul>${row.matched.map((visit)=>`<li>${escapeHtml(visit.visitDate || undatedText)} · ${escapeHtml(Object.values(visit.hits).flat().join(", "))}</li>`).join("")}</ul></details></li>`).join("")}</ul>
        <button type="button" data-cc-compare disabled>${compareBtnText}</button>` : ""}`;
  }
  function showComparison(ids) {
    lastComparedIds = [...ids];
    const outcome = Comparison.compareCases(cases(),ids,Audit);
    const columns = outcome.columns;
    if (outcome.missing.length || columns.length < 2) { paintResults(); return; }
    const display = (value) => escapeHtml(value ?? noRecord());
    const visitUnit = (n) => (isEn() ? `${n} ${n === 1 ? "visit" : "visits"}` : `${n} 診`);
    const counts = (arr) => arr.length ? `<ul>${arr.map(({id,visits}) => `<li>${display(id)} <small>· ${visitUnit(visits)}</small></li>`).join("")}</ul>` : display(null);
    const row = (name, cell) => `<tr><th scope="row">${name}</th>${columns.map((c)=>`<td>${cell(c)}</td>`).join("")}</tr>`;
    const caption = isEn()
      ? "Recorded counts. Unrecorded outcomes and undated visits are counted separately."
      : "Recorded counts · 原記比較。未填判定另列，日期未記載的就診獨立計數。";
    const ariaLabel = isEn() ? "Case comparison" : "Case comparison 病例並列比較";
    const undatedSuffix = isEn() ? "undated" : "undated／無日期";
    const unrecordedSuffix = isEn() ? "unrecorded" : "unrecorded／未填";
    report.innerHTML = `<p class="cb-source">${caption}</p>
      <div class="cc-table-wrap" tabindex="0" role="region" aria-label="${ariaLabel}"><table class="cc-table"><thead><tr><th scope="col">${bi("Record", "紀錄")}</th>${columns.map((c)=>`<th scope="col"><button type="button" class="ghost" data-cc-open="${escapeAttribute(c.caseId)}">${display(title(c))}</button></th>`).join("")}</tr></thead><tbody>
      ${row(bi("Setting", "場域"), (c)=>display(c.clinicSite))}
      ${row(bi("Visits", "就診數"), (c)=>`${c.visits} · ${c.undatedVisits} ${undatedSuffix}`)}
      ${row(bi("Outcome recorded", "原記判定"), (c)=>`${Object.keys(c.verdicts).length ? display(Object.entries(c.verdicts).map(([key,count])=>`${key} ${count}`).join(" · ")) : display(null)}<br>${c.verdictBlank} ${unrecordedSuffix}`)}
      ${Comparison.KINDS.map((key)=>row(labelOf(key), (c)=>counts(c[key]))).join("")}
      </tbody></table></div>`;
  }
  document.addEventListener("acuting:content-mode", () => {
    renderFieldInputs();
    if (panel.open) {
      loadChoices();
      const compared = [...lastComparedIds];
      const picked = [...results.querySelectorAll("[data-cc-pick]:checked")].map((box) => box.value);
      if (searched) paintResults();
      // 重畫會把勾選清掉:勾回原本勾的(有比較表時就是比較的那幾個),按鈕狀態一起還原。
      const keep = compared.length >= 2 ? compared : picked;
      for (const box of results.querySelectorAll("[data-cc-pick]")) if (keep.includes(box.value)) box.checked = true;
      syncPicks();
      if (compared.length >= 2) showComparison(compared);
    }
  });
  form.addEventListener("submit", (event) => { event.preventDefault(); searched = true; lastComparedIds = []; paintResults(); });
  const opener = document.querySelector("#caseOpenCompare");
  const menu = opener?.closest("details");
  const heading = panel.querySelector("summary");
  opener?.addEventListener("click", () => {
    menu.open = false;
    panel.hidden = false;
    panel.open = true;
    heading.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "start" });
  });
  panel.addEventListener("toggle", () => {
    if (panel.open) {
      loadChoices();
      paintResults();
    } else if (opener) {
      if (panel.contains(document.activeElement)) menu.querySelector("summary").focus();
      panel.hidden = true;
    }
  });
  function syncPicks() {
    const count = results.querySelectorAll("[data-cc-pick]:checked").length;
    results.querySelectorAll("[data-cc-pick]:not(:checked)").forEach((box)=>{ box.disabled = count >= 4; });
    const button = results.querySelector("[data-cc-compare]");
    if (button) button.disabled = count < 2 || count > 4;
  }
  results.addEventListener("change", (event) => {
    if (!event.target.matches("[data-cc-pick]")) return;
    syncPicks();
    lastComparedIds = [];   // 比較表已清掉;切語言時不可把舊的比較叫回來
    report.replaceChildren();
  });
  results.addEventListener("click", (event) => {
    if (!event.target.closest("[data-cc-compare]")) return;
    const ids = [...results.querySelectorAll("[data-cc-pick]:checked")].map((box)=>box.value);
    if (ids.length >= 2 && ids.length <= 4) showComparison(ids);
  });
  report.addEventListener("click", (event) => {
    const button = event.target.closest("[data-cc-open]");
    if (!button || !cases().some((c)=>c.id===button.dataset.ccOpen)) return;
    selectedCaseId = button.dataset.ccOpen;
    renderClinicalCases();
    document.querySelector("#caseDetail")?.scrollIntoView({block:"start"});
  });
  window.AcuTingCaseCompareUI = { refresh() {
    if (!cases().length) { searched = false; form.reset(); results.replaceChildren(); report.replaceChildren(); }
    if (panel.open && (lastCaseSnapshot !== clinicalCases || !cases().length)) { loadChoices(); paintResults(); }
    lastCaseSnapshot = clinicalCases;
  } };
})();
