/* Ocean Flow / Phase B2: presentation only. Validation and interpretation stay in prepost.js. */
(function () {
  "use strict";
  const records = () => globalThis.ACUTING_KNOWLEDGE?.outcomeMetrics?.records || [];
  const defs = () => window.AcuTingPrePost.metricDefs(records());
  const en = () => typeof contentMode !== "undefined" && contentMode === "english";
  const t = (zh, english) => en() ? english : zh;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const host = () => document.getElementById("soapPrePostRows");
  let serial = 0;

  function add(entry = {}) {
    const root = host();
    if (!root) return;
    const key = `prepost_${++serial}`;
    const row = document.createElement("div");
    row.className = "prepost-row";
    const options = records().map((r) => `<option value="${esc(r.id)}">${esc(en() ? r.label_en || r.label_zh : r.label_zh || r.name)}</option>`).join("");
    const unknown = entry.metricId && !defs().has(entry.metricId);
    row.innerHTML = `<label class="prepost-metric">${t("指標", "Measure")}<select name="${key}_metric" data-pp="metricId"><option value="">${t("選擇指標", "Choose a measure")}</option>${unknown ? `<option value="${esc(entry.metricId)}">${esc(entry.metricId)}</option>` : ""}${options}</select><small data-pp-range></small></label>
      <label>${t("治療前", "Before")}<input name="${key}_before" data-pp="scoreBefore" type="number" step="any" placeholder="${t("沒量", "Not measured")}"></label>
      <label>${t("治療後", "After")}<input name="${key}_after" data-pp="scoreAfter" type="number" step="any" placeholder="${t("沒量", "Not measured")}"></label>
      <button type="button" class="ghost prepost-remove" aria-label="${t("移除此指標", "Remove measure")}">×</button>
      <label class="prepost-note">${t("部位／補充（選填）", "Site / note (optional)")}<input name="${key}_note" data-pp="note"></label>`;
    root.append(row);
    for (const field of row.querySelectorAll("[data-pp]")) field.value = entry[field.dataset.pp] ?? "";
    const updateRange = () => {
      const def = defs().get(row.querySelector("select").value);
      row.querySelector("[data-pp-range]").textContent = def ? `${def.min ?? "…"} – ${def.max ?? "…"}${def.unit ? " · " + def.unit : ""}` : "";
      for (const field of row.querySelectorAll('input[type="number"]')) {
        for (const bound of ["min", "max"]) {
          if (def?.[bound] != null) field.setAttribute(bound, def[bound]);
          else field.removeAttribute(bound);
        }
      }
    };
    row.querySelector("select").addEventListener("change", updateRange);
    row.querySelector("button").addEventListener("click", () => {
      row.remove();
      root.dispatchEvent(new Event("input", { bubbles: true }));
    });
    updateRange();
  }

  function render(entries = []) {
    if (!host()) return;
    host().replaceChildren();
    entries.forEach(add);
    const button = document.getElementById("addPrePostRow");
    if (button) button.onclick = () => { add(); host().lastElementChild?.querySelector("select").focus(); };
  }

  // Raw values also serve draft recovery; blank is deliberately not converted to zero.
  function collect() {
    if (!host()) return null;
    return [...host().querySelectorAll(".prepost-row")].map((row) => Object.fromEntries(
      [...row.querySelectorAll("[data-pp]")].map((el) => [el.dataset.pp, el.type === "number" && el.value !== "" ? el.valueAsNumber : el.value])
    ));
  }

  function validate(entries) {
    for (const [i, entry] of entries.entries()) {
      if (!entry.metricId && entry.scoreBefore === "" && entry.scoreAfter === "" && !entry.note) continue;
      // Main now preserves multiple sites and note-only observations. A valid
      // metric with an original-text note must remain editable without inventing a score.
      if (defs().has(entry.metricId) && entry.scoreBefore === "" && entry.scoreAfter === "" && String(entry.note || "").trim()) continue;
      const errors = window.AcuTingPrePost.checkEntry(entry, defs());
      if (errors.length) return `${t("前後分數", "Before / after")} #${i + 1}: ${errors.join("; ")}`;
    }
    return "";
  }

  function view(note) {
    if (!note?.prePostScores?.length) return "";
    const definitions = defs();
    const rows = window.AcuTingPrePost.rowsOf([{ soapNotes: [note] }], definitions);
    return `<section class="prepost-view"><strong>${t("同診治療前後", "Before / after this visit")}</strong>
      ${rows.map((r) => {
        const record = records().find((m) => m.id === r.metricId);
        const label = en() ? record?.label_en || r.metricId : definitions.get(r.metricId)?.label || r.metricId;
        return `<div class="prepost-result"><span>${esc(label)}</span><span>${t("前", "Before")} <b>${r.before === null ? t("沒量", "Not measured") : esc(r.before)}</b> → ${t("後", "After")} <b>${r.after === null ? t("沒量", "Not measured") : esc(r.after)}</b></span>${r.errors.length ? `<small class="prepost-error">${esc(r.errors.join("; "))}</small>` : ""}${r.note ? `<small>${esc(r.note)}</small>` : ""}</div>`;
      }).join("")}<small>${t("同診即時反應，不代表療效結論。", "Immediate response within this visit; not an efficacy conclusion.")}</small></section>`;
  }
  window.AcuTingPrePostUI = { render, collect, validate, view };
})();
