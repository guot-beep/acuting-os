/**
 * study-scope-query.js — 入學考 / SWCS / 國考 學習資料的唯讀查詢(純函式,瀏覽器與 Node 共用)。
 *
 * 只讀既有資料,不建卡、不抄內容:schoolExamScope(校內範圍)、studyPointSets(四總穴、四海…)、
 * boardTags(國考考綱標記)、穴位分類、理學檢查、病症、紅旗。畫面(Codex 的 Study Hub)接這支,不要各自再算一次。
 *
 * 三條規則寫在程式裡,不靠畫面記得:
 *   1. 校內範圍與國考範圍永遠分開回(school / board),official 一律是 false,直到有官方範圍檔。
 *   2. 沒有資料回 gap 與原因,不回空陣列讓人以為「沒有要考的」;課件互相矛盾的成員放 disputed,出題不會抽到。
 *   3. 針刺深度不在這裡回。要顯示就用 app.js 的守門(needlingDepthConflict);沒傳守門進來,深度狀態就是 "unverified"。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AcuTingStudyScope = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const list = (x) => (Array.isArray(x) ? x : x && Array.isArray(x.records) ? x.records : x && typeof x === "object" ? Object.values(x) : []);
  const live = (r) => r && r.review_status !== "deprecated";
  const uniq = (a) => [...new Set(a.filter(Boolean))];
  const SCHOOL_LABEL = { zh: "依課件整理,非學校官方範圍", en: "Compiled from course materials, not an official school blueprint" };

  function build(K, points, opts) {
    K = K || {}; opts = opts || {};
    const pts = list(points).filter(live), byCode = new Map(pts.map((p) => [p.code, p]));
    const scope = K.schoolExamScope || { domains: [] }, sets = new Map(((K.studyPointSets || {}).sets || []).map((s) => [s.id, s]));
    const col = { conditions: list(K.conditionCanon).filter(live), symptoms: list(K.symptoms).filter(live), patterns: list(K.patterns).filter(live), comparisons: list(K.comparisons).filter(live), exams: list(K.clinicalExams).filter(live), red_flags: list(K.redFlagRegistry).filter(live), acupoints: pts, extra_points: list(opts.extraPoints).filter(live) };
    const idOf = (r) => r.id && !/^\d/.test(r.id) && r.code === undefined ? r.id : r.code || r.id;
    const official = scope.official_blueprint === true && Boolean(scope.blueprint_file);

    function resolve(d) {
      const m = d.members, members = [], disputed = [], gaps = [];
      if (!m) return { members, disputed, gaps: [d.gap_zh || "沒有結構化資料"] };
      const add = (kind, id, role) => members.push(role ? { kind, id, role } : { kind, id });
      for (const c of m.point_categories || []) { const hit = pts.filter((p) => (p.point_categories || []).includes(c)); if (!hit.length) gaps.push(`穴位分類 ${c} 選到 0 穴`); hit.forEach((p) => add("point", p.code, c)); }
      for (const c of m.channels || []) add("channel", c);
      for (const id of m.point_sets || []) {
        const s = sets.get(id); if (!s) { gaps.push(`穴位組 ${id} 不存在`); continue; }
        for (const x of s.members) byCode.has(x.code) ? add("point", x.code, x.role || id) : gaps.push(`${id} 的 ${x.code} 不在穴位檔`);
        for (const x of s.disputed || []) disputed.push({ kind: "point", id: x.code, set: id, claim_zh: x.claim_zh });
      }
      for (const c of m.collections || []) { const r = col[c]; if (!r || !r.length) gaps.push(`集合 ${c} 沒有載入`); else r.forEach((x) => add(c, idOf(x))); }
      if (m.exam_refs) { const hit = col.exams.filter((e) => (e.curriculum_refs || []).some((r) => r.startsWith(m.exam_refs))); if (!hit.length) gaps.push(`課程編號 ${m.exam_refs} 選到 0 筆`); hit.forEach((e) => add("exams", e.id)); }
      const seen = new Set();
      return { members: members.filter((x) => { const k = `${x.kind}:${x.id}:${x.role || ""}`; return !seen.has(k) && seen.add(k); }), disputed, gaps };
    }
    const domains = scope.domains.map((d) => ({ id: d.id, title_zh: d.title_zh, title_en: d.title_en, scope: "school", official, label: official ? null : SCHOOL_LABEL, course_sources: d.course_sources || [], related_board_nodes: d.related_board_nodes || [], ...resolve(d) }));
    const byDomain = new Map(domains.map((d) => [d.id, d])), back = new Map();
    for (const d of domains) for (const m of d.members) back.set(m.id, uniq([...(back.get(m.id) || []), d.id]));
    const boardOf = new Map(list(K.boardTags).map((r) => [r.id, r.tags || []]));

    /** 一張卡屬於哪些範圍。學校與國考分開,不互相宣稱。 */
    function scopesOf(id) {
      return { school: (back.get(id) || []).map((x) => ({ id: x, title_zh: byDomain.get(x).title_zh, official })),
        board: (boardOf.get(id) || []).map((t) => ({ exam: t.exam, node: t.node, basis: t.basis, example_only: Boolean(t.example_of) })) };
    }
    /** 出題用:只給課件一致、又有資料的成員。查不到的範圍回 found:false,不回空清單。 */
    function studyItems(domainId) {
      const d = byDomain.get(domainId);
      if (!d) return { found: false, items: [], gaps: [`沒有這個範圍 ${domainId}`], disputed: [] };
      const bad = new Set(d.disputed.map((x) => x.id + "|" + x.set));
      return { found: true, items: d.members.filter((m) => !bad.has(m.id + "|" + m.role)), gaps: d.gaps, disputed: d.disputed };
    }
    /** 一個穴位在考試上要記的身分。 */
    function pointFacts(code) {
      const p = byCode.get(code);
      if (!p) return null;
      const inSets = [], disputed = [];
      for (const s of sets.values()) { const m = s.members.find((x) => x.code === code); if (m) inSets.push({ set: s.id, title_zh: s.title_zh, title_en: s.title_en, ...(m.role ? { role: m.role } : {}) }); const x = (s.disputed || []).find((y) => y.code === code); if (x) disputed.push({ set: s.id, title_zh: s.title_zh, claim_zh: x.claim_zh }); }
      const guard = opts.depthConflict ? opts.depthConflict(p) : undefined;
      return { code, name_zh: p.name_zh || p.chinese || "", name_en: p.name_en || p.pinyin || "", categories: p.point_categories || [], five_shu_element: p.five_shu_element || null, sets: inSets, disputed,
        depth_status: opts.depthConflict ? (guard ? "conflict" : "no_conflict_detected") : "unverified" };
    }
    function pointsBy(q) {
      q = q || {};
      if (!q.category && !q.element && !q.channel && !q.set) return [];
      const set = q.set ? sets.get(q.set) : null; if (q.set && !set) return [];
      return pts.filter((p) => (!q.category || (p.point_categories || []).includes(q.category)) && (!q.element || p.five_shu_element === q.element)
        && (!q.channel || p.code.replace(/\d+$/, "") === q.channel) && (!set || set.members.some((m) => m.code === p.code))).map((p) => p.code);
    }
    /** SWCS 1–3:病症 → 症狀、理學檢查、紅旗。沒有連結寫進 missing,不代表「沒有紅旗」。 */
    const condById = new Map(col.conditions.map((c) => [c.id, c])), symIds = new Set(col.symptoms.map((s) => s.id)), rfById = new Map(col.red_flags.map((r) => [r.id, r]));
    function clinicalChain(conditionId) {
      const c = condById.get(conditionId);
      if (!c) return { found: false, missing: ["condition"], unresolved: [] };
      const symptoms = c.sign_symptom_ids || [], flags = c.red_flag_refs || [], exams = col.exams.filter((e) => (e.supports_condition_ids || []).includes(conditionId)).map((e) => e.id), inline = (c.red_flags_zh || []).length + (c.red_flags_en || []).length > 0, refId = (r) => (typeof r === "string" ? r : r && (r.id || r.red_flag_id));
      const rf = flags.map(refId).filter(Boolean);
      return { found: true, condition: conditionId, symptoms: symptoms.filter((x) => symIds.has(x)), exams, red_flags: rf.filter((x) => rfById.has(x)), red_flag_text_on_card: inline,
        missing: [!symptoms.length && "symptoms", !exams.length && "exams", !rf.length && !inline && "red_flags"].filter(Boolean), unresolved: [...symptoms.filter((x) => !symIds.has(x)), ...rf.filter((x) => !rfById.has(x))] };
    }
    const examIndex = new Map(col.exams.map((e) => [e.id, e]));
    function examLinks(examId) {
      const e = examIndex.get(examId); if (!e) return null;
      return { id: examId, conditions: (e.supports_condition_ids || []).filter((x) => condById.has(x)), refer: e.if_positive ? e.if_positive.action_tier || "unclassified" : "not_stated", curriculum_refs: e.curriculum_refs || [] };
    }
    function coverage() { return domains.map((d) => ({ id: d.id, title_zh: d.title_zh, items: d.members.length, disputed: d.disputed.length, gaps: d.gaps })); }
    return { official, domains, domain: (id) => byDomain.get(id) || null, scopesOf, studyItems, pointFacts, pointsBy, clinicalChain, examLinks, coverage };
  }
  return { build, SCHOOL_LABEL };
});
