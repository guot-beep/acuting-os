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
  const labels = {points:"Acupoints · 穴位",formulas:"Formulas · 方劑",herbs:"Herbs · 中藥",patterns:"Patterns · 證型",conditions:"Conditions · 病症",modalities:"Modalities · 處置"};
  const cases = () => clinicalCases.filter((c) => !c.deleted && !c.archived && !c.deprecated);
  const split = (value) => String(value || "").split(/[,，、;；\n]+/).map((v) => v.trim()).filter(Boolean);
  const criteria = () => {
    const data = new FormData(form);
    return { mode: data.get("mode"), clinicSite: data.get("clinicSite"), ...Object.fromEntries(Comparison.KINDS.map((k) => [k,split(data.get(k))])) };
  };
  const title = (row) => [row.displayCode || row.patientCode,row.caseTitle].filter(Boolean).join(" · ");
  const noRecord = "Not documented · 未記載";
  let searched = false;
  let lastCaseSnapshot = null;
  fields.innerHTML = Comparison.KINDS.map((key) => `<label>${labels[key]}<input name="${key}" list="cc-list-${key}" autocomplete="off"><datalist id="cc-list-${key}"></datalist></label>`).join("");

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
    results.innerHTML = `<p role="status">${hasTerms ? `${rows.length} matched cases · 符合病例` : "Enter at least one recorded term · 至少輸入一項原記條件"}</p>
      ${rows.length ? `<ul class="cc-matches">${rows.map((row)=>`<li><label><input type="checkbox" value="${escapeAttribute(row.caseId)}" data-cc-pick>${escapeHtml(title(row))}</label>
        <details><summary>${row.matched.length} matching visits · 符合就診</summary><ul>${row.matched.map((visit)=>`<li>${escapeHtml(visit.visitDate || "Undated · 無日期")} · ${escapeHtml(Object.values(visit.hits).flat().join(", "))}</li>`).join("")}</ul></details></li>`).join("")}</ul>
        <button type="button" data-cc-compare disabled>Compare selected · 並列比較（選 2–4 個病例）</button>` : ""}`;
  }
  function showComparison(ids) {
    const outcome = Comparison.compareCases(cases(),ids,Audit);
    const columns = outcome.columns;
    if (outcome.missing.length || columns.length < 2) { paintResults(); return; }
    const display = (value) => escapeHtml(value ?? noRecord);
    const counts = (arr) => arr.length ? `<ul>${arr.map(({id,visits}) => `<li>${display(id)} <small>· ${visits} 診</small></li>`).join("")}</ul>` : display(null);
    const row = (name, cell) => `<tr><th scope="row">${name}</th>${columns.map((c)=>`<td>${cell(c)}</td>`).join("")}</tr>`;
    report.innerHTML = `<p class="cb-source">Recorded counts · 原記比較。未填判定另列，日期未記載的就診獨立計數。</p>
      <div class="cc-table-wrap" tabindex="0" role="region" aria-label="Case comparison 病例並列比較"><table class="cc-table"><thead><tr><th scope="col">Record · 紀錄</th>${columns.map((c)=>`<th scope="col"><button type="button" class="ghost" data-cc-open="${escapeAttribute(c.caseId)}">${display(title(c))}</button></th>`).join("")}</tr></thead><tbody>
      ${row("Setting · 場域", (c)=>display(c.clinicSite))}
      ${row("Visits · 就診數", (c)=>`${c.visits} · ${c.undatedVisits} undated／無日期`)}
      ${row("Outcome recorded · 原記判定", (c)=>`${Object.keys(c.verdicts).length ? display(Object.entries(c.verdicts).map(([key,count])=>`${key} ${count}`).join(" · ")) : display(null)}<br>${c.verdictBlank} unrecorded／未填`)}
      ${Comparison.KINDS.map((key)=>row(labels[key], (c)=>counts(c[key]))).join("")}
      </tbody></table></div>`;
  }
  form.addEventListener("submit", (event) => { event.preventDefault(); searched = true; paintResults(); });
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
  results.addEventListener("change", (event) => {
    if (!event.target.matches("[data-cc-pick]")) return;
    const count = results.querySelectorAll("[data-cc-pick]:checked").length;
    results.querySelectorAll("[data-cc-pick]:not(:checked)").forEach((box)=>{ box.disabled = count >= 4; });
    results.querySelector("[data-cc-compare]").disabled = count < 2 || count > 4;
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
