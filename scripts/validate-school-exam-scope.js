#!/usr/bin/env node
/* 校內考試範圍(data/exams/school_exam_scope.json):每個選取條件都要真的選得到東西,而且不准冒充官方範圍或國考。 */
"use strict";
const fs = require("fs"), path = require("path");
const K = require("./lib/knowledge-collections.js");
const ROOT = path.resolve(__dirname, "..");
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const rows = (name) => { const c = K.COLLECTIONS[name]; if (!c) return null; const j = J(c.file); const l = c.key ? j[c.key] : (Array.isArray(j) ? j : Object.values(j)); return l.filter((r) => r && r.review_status !== "deprecated"); };
const scope = J("data/exams/school_exam_scope.json"), bad = [], out = [];
const points = rows("acupoints"), exams = rows("exams"), channels = Object.values(J("data/channels/channels_and_charts.json")).map((c) => c.code);
const nodes = new Set(); for (const r of J("data/exams/board_topic_map.json").records) for (const n of r.nodes) nodes.add(n);
const SETS = J("data/exams/study_point_sets.json").sets;
if (scope.official_blueprint !== false) bad.push("official_blueprint 只有拿到學校官方範圍檔、並加上 blueprint_file 才能改") ;
const KEYS = new Set(["point_categories", "channels", "collections", "exam_refs", "point_sets"]), ids = new Set();
for (const d of scope.domains) {
  if (!/^cee\.[a-z0-9_]+$/.test(d.id) || ids.has(d.id)) bad.push(`${d.id}: id 格式不對或重複`); ids.add(d.id);
  if (!d.title_zh || !d.title_en) bad.push(`${d.id}: 缺中文或英文標題`);
  for (const s of d.course_sources) if (!fs.existsSync(path.join(ROOT, s))) bad.push(`${d.id}: 課件不存在 ${s}`);
  for (const n of d.related_board_nodes) if (!/^(ACPL|BIO|FOM|CH) [IVX]+(\.[A-Z0-9a-z]+)*$/.test(n)) bad.push(`${d.id}: 考綱節點格式不對 ${n}`);
  if (!d.members) { if (!d.gap_zh) bad.push(`${d.id}: 沒有成員又沒寫缺口`); out.push(`${d.id} 缺口`); continue; }
  let n = 0;
  for (const k of Object.keys(d.members)) if (!KEYS.has(k)) bad.push(`${d.id}: 不認得的選取條件 ${k}`);
  for (const c of d.members.point_categories || []) { const m = points.filter((p) => (p.point_categories || []).includes(c)).length; if (!m) bad.push(`${d.id}: 穴位分類 ${c} 選到 0 穴`); n += m; }
  for (const c of d.members.channels || []) { if (!channels.includes(c)) bad.push(`${d.id}: 經絡 ${c} 不存在`); else n++; }
  for (const c of d.members.collections || []) { const r = rows(c); if (!r || !r.length) bad.push(`${d.id}: 集合 ${c} 不存在或是空的`); else n += r.length; }
  if (d.members.exam_refs) { const m = exams.filter((e) => (e.curriculum_refs || []).some((x) => x.startsWith(d.members.exam_refs))).length; if (!m) bad.push(`${d.id}: 課程編號 ${d.members.exam_refs} 選到 0 筆`); n += m; }
  for (const id of d.members.point_sets || []) { const s = SETS.find((x) => x.id === id); if (!s || !s.members.length) bad.push(`${d.id}: 穴位組 ${id} 不存在或是空的`); else n += s.members.length; }
  if (!n) bad.push(`${d.id}: 選到 0 筆`); out.push(`${d.id} ${n}`);
}
if (scope.domains.length < 13) bad.push(`只讀到 ${scope.domains.length} 類`);
console.log(out.join("\n")); for (const b of bad) console.log("FAIL " + b);
console.log(bad.length ? `FAIL school-exam-scope: ${bad.length}` : `PASS school-exam-scope: ${scope.domains.length} 類,${scope.domains.filter((d) => d.members).length} 類有資料、${scope.domains.filter((d) => !d.members).length} 類標明缺口`);
process.exit(bad.length ? 1 : 0);
