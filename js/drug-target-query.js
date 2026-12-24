/**
 * drug-target-query.js — 西藥「作用標的」查詢(純函式,瀏覽器與 Node 共用)。
 *
 * 契約(Ting 2026-12-21 甲方案,data/ingest/drugtarget_atomization.json):
 *   drugtarget_ids = 全部原子標的;drugtarget_id = 主要標的(舊欄位)。
 *   舊卡只有 drugtarget_id,所以一律用 targetIdsOf() 讀,不要直接讀其中一個欄位 ——
 *   只讀單數欄位,多標的藥的第二個標的會靜靜消失。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AcuTingDrugTargets = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const uniq = (a) => [...new Set(a.filter(Boolean))];
  /** 一張藥卡的全部標的,主要標的排第一。 */
  function targetIdsOf(drug) {
    if (!drug) return [];
    return uniq([drug.drugtarget_id, ...(Array.isArray(drug.drugtarget_ids) ? drug.drugtarget_ids : [])]);
  }
  /** legacyMap 可省略;標的記錄自己的 legacy_ids 也會被讀進來。 */
  function buildIndex({ drugs = [], targets = [], legacyMap = {} } = {}) {
    const targetById = new Map(targets.filter((t) => t && t.id && t.review_status !== "deprecated").map((t) => [t.id, t]));
    const drugsByTarget = new Map();
    const unresolved = [];
    for (const d of drugs) {
      if (!d || !d.id || d.review_status === "deprecated") continue;
      for (const t of targetIdsOf(d)) {
        if (!targetById.has(t)) unresolved.push({ drug: d.id, target: t });
        if (!drugsByTarget.has(t)) drugsByTarget.set(t, []);
        drugsByTarget.get(t).push(d.id);
      }
    }
    const legacy = new Map();
    for (const t of targetById.values()) for (const old of t.legacy_ids || []) {
      if (!legacy.has(old)) legacy.set(old, []);
      legacy.get(old).push(t.id);
    }
    for (const [old, m] of Object.entries(legacyMap)) legacy.set(old, m.targets || []);

    /** 現行 id 優先;舊複合 id 解析成它拆出來的原子標的;查不到回 found:false(不猜)。 */
    function resolve(id) {
      if (targetById.has(id)) return { found: true, legacy: false, targets: [id] };
      if (legacy.has(id)) return { found: true, legacy: true, targets: legacy.get(id).filter((x) => targetById.has(x)) };
      return { found: false, legacy: false, targets: [] };
    }
    const direct = (t) => drugsByTarget.get(t) || [];
    /** 單標的反查。舊複合 id = 同時作用在它拆出的每個標的上的藥。 */
    function drugsFor(id) {
      const r = resolve(id);
      return r.targets.length ? allOf(r.targets) : [];
    }
    function allOf(ids) {
      if (!ids.length) return [];
      return uniq(ids.map(direct).reduce((acc, list) => acc.filter((d) => list.includes(d))));
    }
    /** 多標的查詢:all = 每個都要打到;any = 任一。查不到的 id 會回報,不會當成「沒有藥」。 */
    function query({ all = [], any = [] } = {}) {
      const unknown = [...all, ...any].filter((id) => !resolve(id).found);
      if (unknown.some((id) => all.includes(id))) return { drugs: [], unknown };
      let out = null;
      if (all.length) out = allOf(all.flatMap((id) => resolve(id).targets));
      if (any.length) {
        const pool = uniq(any.flatMap((id) => drugsFor(id)));
        out = out ? out.filter((d) => pool.includes(d)) : pool;
      }
      return { drugs: out || [], unknown };
    }
    return { targetById, resolve, drugsFor, query, unresolved };
  }
  return { targetIdsOf, buildIndex };
});
