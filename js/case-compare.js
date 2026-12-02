/* case-compare.js — 病例篩選與並列比較的資料層(Phase C1,Ting 2026-12-02「核准 Phase C」)。
 * 設計:docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md §7 C1、§9 C 欄:「篩選結果與 practice-audit 同一函式;比較檢視不補任何缺值」。
 * 畫面歸 Codex(Ting:「他會大改介面所以你不碰ui」);真值表 scripts/validate-phase-c.js。
 *
 * 規則:
 *   1. 「這一診用了什麼」只問 AcuTingPracticeAudit.visitLinks —— 月審與篩選同一套,不會一邊說用過、一邊說沒有。
 *   2. 篩選單位是「一診」:mode "all" = 同一診同時有全部條件(例如 ST36 + SP6 同一次扎);"any" = 任一。
 *      一個病例只要有一診符合就列出,並列出是哪幾診。
 *   3. 西醫病名除了每診的連結,也看病例層的 westernConditions(病名常只寫在病例上)。
 *   4. 並列比較**不補任何缺值**:沒有紀錄就是 null / 空陣列,不填 0、不填「無」、不拿別的病例的值推。
 *      共同點 = 每個比較的病例都有;各自獨有的另列。
 *   5. 只計數,不判讀療效(同 practice-audit 檔頭的紅線)。退役病例不列。 */
(function (global) {
  "use strict";
  const str = (v) => (v == null ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const KINDS = ["points", "formulas", "herbs", "patterns", "conditions", "modalities"];

  function links(n, PA) {
    const L = PA && typeof PA.visitLinks === "function" ? PA.visitLinks(n) : null;
    if (!L) throw new Error("需要 AcuTingPracticeAudit.visitLinks(篩選與月審必須同一套規則)");
    return L;
  }

  const norm = (s) => str(s).trim().toLowerCase();

  /** criteria: { points:[], formulas:[], herbs:[], patterns:[], conditions:[], modalities:[], mode:"all"|"any", clinicSite? }
   *  回傳 [{ caseId, displayCode, patientCode, caseTitle, clinicSite, visits, matched: [{soapId, visitDate, hits:{kind:[...]}}] }],
   *  符合的就診數多的排前面。沒有任何條件 → 空陣列(不是「全部病例」—— 沒問就不答)。 */
  function filterCases(cases, criteria, PA) {
    const c0 = criteria || {};
    const wanted = {};
    let total = 0;
    for (const k of KINDS) { wanted[k] = [...new Set(arr(c0[k]).map(norm).filter(Boolean))]; total += wanted[k].length; }
    if (!total) return [];
    const mode = c0.mode === "any" ? "any" : "all";
    const out = [];
    for (const c of arr(cases)) {
      if (!c || c.deprecated) continue;
      if (c0.clinicSite && str(c.clinicSite) !== str(c0.clinicSite)) continue;
      const caseConds = new Set(arr(c.westernConditions).map((x) => norm(x && typeof x === "object" ? x.id || x.conditionId : x)).filter(Boolean));
      const matched = [];
      for (const n of arr(c.soapNotes)) {
        if (!n) continue;
        const L = links(n, PA);
        const have = {};
        for (const k of KINDS) have[k] = new Set(L[k].map(norm));
        for (const x of caseConds) have.conditions.add(x);
        const hits = {};
        let hitCount = 0, need = 0;
        for (const k of KINDS) {
          const h = wanted[k].filter((w) => have[k].has(w));
          if (h.length) hits[k] = h;
          hitCount += h.length; need += wanted[k].length;
        }
        const ok = mode === "all" ? hitCount === need : hitCount > 0;
        if (ok) matched.push({ soapId: str(n.id), visitDate: str(n.visitDate || n.date), hits });
      }
      if (!matched.length) continue;
      matched.sort((a, b) => str(b.visitDate).localeCompare(str(a.visitDate)));
      out.push({ caseId: str(c.id), displayCode: str(c.displayCode), patientCode: str(c.patientCode), caseTitle: str(c.caseTitle),
        clinicSite: str(c.clinicSite), visits: arr(c.soapNotes).length, matched });
    }
    return out.sort((a, b) => b.matched.length - a.matched.length || a.caseId.localeCompare(b.caseId));
  }

  /** 一個病例的摘要欄(並列比較的一欄)。沒有就是 null / 空,不補。 */
  function caseColumn(c, PA, opts) {
    const notes = arr(c.soapNotes).filter(Boolean);
    const dated = notes.map((n) => str(n.visitDate)).filter(Boolean).sort();
    const use = {};
    for (const k of KINDS) use[k] = new Map();
    const verdicts = {};
    for (const n of notes) {
      const L = links(n, PA);
      for (const k of KINDS) for (const id of new Set(L[k])) use[k].set(id, (use[k].get(id) || 0) + 1);
      if (n.outcomeVerdict) verdicts[n.outcomeVerdict] = (verdicts[n.outcomeVerdict] || 0) + 1;
    }
    // 每個指標的首值與末值(依就診日;沒日期的不進,不猜順序)—— 同 practice-audit 的取法,只是不跨病例彙總
    const metricFirstLast = {};
    for (const n of notes.filter((x) => x.visitDate).sort((a, b) => str(a.visitDate).localeCompare(str(b.visitDate)))) {
      for (const m of arr(n.outcomeMetrics)) {
        const v = Number(m && m.valueNumber);
        if (!m || !m.metricId || !Number.isFinite(v)) continue;
        const cur = metricFirstLast[m.metricId] || { first: v, firstDate: str(n.visitDate), last: v, lastDate: str(n.visitDate), measurements: 0 };
        cur.last = v; cur.lastDate = str(n.visitDate); cur.measurements++;
        metricFirstLast[m.metricId] = cur;
      }
    }
    const PP = opts && opts.prePost;
    const prePost = PP && opts.metricDefs ? PP.summarize(PP.rowsOf([c], opts.metricDefs), opts.metricDefs) : null;
    const sorted = (k) => [...use[k].entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id, visits]) => ({ id, visits }));
    return {
      caseId: str(c.id), displayCode: str(c.displayCode), patientCode: str(c.patientCode), caseTitle: str(c.caseTitle),
      clinicSite: str(c.clinicSite) || null, caseHighlight: str(c.caseHighlight) || null,
      visits: notes.length, undatedVisits: notes.length - dated.length,
      firstVisit: dated[0] || null, lastVisit: dated[dated.length - 1] || null,
      points: sorted("points"), formulas: sorted("formulas"), herbs: sorted("herbs"), patterns: sorted("patterns"),
      conditions: sorted("conditions"), modalities: sorted("modalities"),
      verdicts,                                   // 只計數;空白 ≠ 沒改善
      verdictBlank: notes.filter((n) => !n.outcomeVerdict).length,
      metricFirstLast,                            // 沒量過的指標就不出現(不補 0)
      prePost,                                    // js/prepost.js 的彙總;沒給模組就是 null
    };
  }

  /** 並列比較 2–4 個病例。回傳 { columns, shared, unique, missing },不補任何缺值。 */
  function compareCases(cases, caseIds, PA, opts) {
    const ids = [...new Set(arr(caseIds).map(str))];
    if (ids.length < 2 || ids.length > 4) throw new Error("並列比較要 2 到 4 個病例");
    const byId = new Map(arr(cases).filter((c) => c && !c.deprecated).map((c) => [str(c.id), c]));
    const missing = ids.filter((id) => !byId.has(id));
    const columns = ids.filter((id) => byId.has(id)).map((id) => caseColumn(byId.get(id), PA, opts));
    const shared = {}, unique = {};
    for (const k of KINDS) {
      const sets = columns.map((col) => new Set(col[k].map((x) => x.id)));
      shared[k] = sets.length ? [...sets[0]].filter((id) => sets.every((s) => s.has(id))).sort() : [];
      unique[k] = {};
      columns.forEach((col, i) => { unique[k][col.caseId] = [...sets[i]].filter((id) => !sets.some((s, j) => j !== i && s.has(id))).sort(); });
    }
    return { columns, shared, unique, missing };
  }

  const api = { KINDS, filterCases, caseColumn, compareCases };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.AcuTingCaseCompare = api;
})(typeof window !== "undefined" ? window : globalThis);
