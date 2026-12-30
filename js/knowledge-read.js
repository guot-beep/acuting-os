/* knowledge-read.js — 讀知識庫的唯一入口(唯讀)。契約:docs/KNOWLEDGE_READ_CONTRACT.md。
 * 只回答「這一類有哪些記錄」「這個 id 是哪一筆」。不改資料、不排序、不濾掉退役卡、不補預設值;
 * 查不到就回 null / 空陣列,由呼叫端說「沒有資料」。kind 用卡片種類(formula、herb…)或集合名(formulas…)都可以。 */
(function (global) {
  "use strict";
  const COLLECTION = { formula: "formulas", herb: "herbs", symptom: "symptoms", drug: "pharmDrugs", supplement: "supplementRecords", metric: "outcomeMetrics" };
  const indexes = new WeakMap();   // records 陣列 → { size, map };換了陣列或筆數變了就重建
  const base = () => global.ACUTING_KNOWLEDGE || null;

  /** 知識庫載入了沒。「沒載入」跟「沒有這筆」是兩件事,畫面不准混講。 */
  const ready = () => !!base();
  function records(kind) {
    const K = base(), c = K && K[Object.hasOwn(COLLECTION, kind) ? COLLECTION[kind] : kind];
    return c && Array.isArray(c.records) ? c.records : [];
  }
  /** 同 id 有兩筆時回第一筆,跟原本的 records.find 一致。 */
  function find(kind, id) {
    if (!id) return null;
    const list = records(kind);
    let ix = indexes.get(list);
    if (!ix || ix.size !== list.length) {
      ix = { size: list.length, map: new Map() };
      for (const r of list) if (r && r.id && !ix.map.has(r.id)) ix.map.set(r.id, r);
      indexes.set(list, ix);
    }
    return ix.map.get(id) || null;
  }
  const api = { ready, records, find, COLLECTION };
  global.AcuTingKnowledge = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
