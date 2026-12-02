/* prepost.js — 同一診治療前 / 後分數的計算(Phase B2,Ting 2026-12-02「核准 Phase B」「SOAP 加前後欄位」)。
 * 資料在 SOAP 的 prePostScores(app.js normalizeSoapNote,投影 visit_prepost_scores);畫面歸 Codex。
 * 真值表 scripts/validate-prepost.js。
 *
 * 規則:
 *   1. **沒量 ≠ 0。** 只有前、後兩個都是數字才算一組配對;只有一邊的照實列成「只有治療前」/「只有治療後」。
 *   2. **方向只看指標自己的 direction_good**(data/clinical_cases/outcome_metrics.json):decrease → 後 < 前 是往好的方向。
 *      individualized / 沒寫 / 不認得的指標 → 不判方向(只給數字差)。
 *   3. **不用任何門檻判「有意義的改善」。** outcome_metrics.json 裡有出處的門檻是另一回事(validate-metric-interpretation 守);
 *      這裡只數「往好的方向 / 沒變 / 往不好的方向」幾組,與差值的中位數。同一診前後的變化是即時反應,不是療效結論。
 *   4. 分數超出指標量表範圍 → 列為錯誤、不進統計(不是夾到範圍內)。
 *   5. 退役病例不算。 */
(function (global) {
  "use strict";
  const str = (v) => (v == null ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const isNum = (v) => typeof v === "number" && Number.isFinite(v);

  /** outcome_metrics.json 的 records → Map(id → {direction, min, max, label}) */
  function metricDefs(records) {
    const m = new Map();
    for (const r of arr(records)) {
      if (!r || !r.id) continue;
      const sc = r.scale && typeof r.scale === "object" ? r.scale : {};
      m.set(str(r.id), {
        direction: ["decrease", "increase"].includes(str(r.direction_good)) ? str(r.direction_good) : "",
        min: isNum(sc.min) ? sc.min : null, max: isNum(sc.max) ? sc.max : null,
        label: str(r.label_zh || r.name || r.id), unit: str(r.unit),
      });
    }
    return m;
  }

  /** 一筆 prePostScores 的檢查:回錯誤訊息陣列(空 = 可以用)。給交接匯入 / 表單存檔前用。 */
  function checkEntry(entry, defs) {
    const errs = [];
    const id = str(entry && entry.metricId);
    const def = defs && defs.get(id);
    if (!id) errs.push("缺指標(metricId)");
    else if (!def) errs.push(`不認得的指標:${id}(要用 outcome_metrics.json 裡的 id)`);
    for (const [k, zh] of [["scoreBefore", "治療前"], ["scoreAfter", "治療後"]]) {
      const v = entry ? entry[k] : "";
      if (v === "" || v == null) continue;
      if (!isNum(v)) { errs.push(`${zh}分數不是數字:${JSON.stringify(v)}`); continue; }
      if (def && def.min !== null && v < def.min) errs.push(`${zh}分數 ${v} 低於量表下限 ${def.min}`);
      if (def && def.max !== null && v > def.max) errs.push(`${zh}分數 ${v} 高於量表上限 ${def.max}`);
    }
    if (entry && (entry.scoreBefore === "" || entry.scoreBefore == null) && (entry.scoreAfter === "" || entry.scoreAfter == null)) errs.push("治療前、後都沒有分數");
    return errs;
  }

  /** 每一筆前後分數 → 一列。paired = 前後都是數字;change = 後 − 前;direction = better / same / worse / ""(不判)。 */
  function rowsOf(cases, defs) {
    const out = [];
    for (const c of arr(cases)) {
      if (!c || c.deprecated) continue;
      for (const n of arr(c.soapNotes)) {
        for (const e of arr(n && n.prePostScores)) {
          const metricId = str(e && e.metricId);
          if (!metricId) continue;
          const def = defs && defs.get(metricId);
          const errors = checkEntry(e, defs);
          const before = isNum(e.scoreBefore) ? e.scoreBefore : null;
          const after = isNum(e.scoreAfter) ? e.scoreAfter : null;
          const paired = before !== null && after !== null && !errors.length;
          const change = paired ? after - before : null;
          let direction = "";
          if (paired && def && def.direction) {
            if (change === 0) direction = "same";
            else direction = (def.direction === "decrease") === (change < 0) ? "better" : "worse";
          }
          out.push({ caseId: str(c.id), soapId: str(n.id), visitDate: str(n.visitDate || n.date), metricId,
            before, after, paired, change, direction, errors, note: str(e.note) });
        }
      }
    }
    return out;
  }

  const median = (xs) => {
    if (!xs.length) return null;
    const s = xs.slice().sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  };

  /** 依指標彙總。只數,不判讀。 */
  function summarize(rows, defs) {
    const by = new Map();
    for (const r of arr(rows)) {
      const s = by.get(r.metricId) || { metricId: r.metricId, label: (defs && defs.get(r.metricId) || {}).label || r.metricId,
        entries: 0, paired: 0, onlyBefore: 0, onlyAfter: 0, invalid: 0, better: 0, same: 0, worse: 0, undirected: 0, changes: [], cases: new Set() };
      s.entries++;
      s.cases.add(r.caseId);
      if (r.errors.length && !(r.before === null && r.after === null)) s.invalid++;
      else if (r.paired) {
        s.paired++; s.changes.push(r.change);
        if (r.direction === "better") s.better++; else if (r.direction === "same") s.same++; else if (r.direction === "worse") s.worse++; else s.undirected++;
      } else if (r.before !== null) s.onlyBefore++;
      else if (r.after !== null) s.onlyAfter++;
      by.set(r.metricId, s);
    }
    return [...by.values()].map((s) => ({ metricId: s.metricId, label: s.label, entries: s.entries, cases: s.cases.size,
      paired: s.paired, onlyBefore: s.onlyBefore, onlyAfter: s.onlyAfter, invalid: s.invalid,
      better: s.better, same: s.same, worse: s.worse, undirected: s.undirected, medianChange: median(s.changes) }))
      .sort((a, b) => b.paired - a.paired || a.metricId.localeCompare(b.metricId));
  }

  const api = { metricDefs, checkEntry, rowsOf, summarize };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.AcuTingPrePost = api;
})(typeof window !== "undefined" ? window : globalThis);
