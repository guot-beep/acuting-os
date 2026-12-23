#!/usr/bin/env node
/**
 * report-graph-integrity.js — 知識圖譜完整性:指向退役、指不到、同名撞卡、孤立卡。
 *   node scripts/report-graph-integrity.js            印現況
 *   node scripts/report-graph-integrity.js --check    跟基準比:前三類多出一條就 FAIL;少了請重跑 --baseline 收緊
 *   node scripts/report-graph-integrity.js --baseline 寫 data/audits/graph_integrity_baseline.json
 * 孤立卡只報數,不擋(新卡本來就可能還沒連)。不改任何卡,也不建議該連到哪裡。
 */
"use strict";
const fs = require("fs"), path = require("path"), KI = require("./knowledge-ingest.js"), K = require("./lib/knowledge-collections.js");
const ROOT = path.resolve(__dirname, ".."), BASE = path.join(ROOT, "data/audits/graph_integrity_baseline.json");
/** 不是引用:來源字串、舊 id、正名對照(LV14→LR14 的左邊)、症狀分類詞彙(另一層)。 */
const SKIP = /^(id|code|legacy|deprecat|migrat|import|sources?$|source_|field_sources|review|acupoint_code_normalization|taxonomy_ids|.*history)/;
const each = (v, f) => { if (typeof v === "string") f(v); else if (Array.isArray(v)) v.forEach((x) => each(x, f)); else if (v && typeof v === "object") Object.values(v).forEach((x) => each(x, f)); };
const key = (s) => s.toLowerCase().replace(/[\s'’·・\-]/g, "");
function scan(root) {
  const st = new KI.Store(root || ROOT), idx = st.index(), retired = new Set(), dangling = new Set(), linked = new Set(), duplicates = new Set(), isolated = {}; let cards = 0, refs = 0;
  const live = (c) => (st.records(c) || []).filter((r) => r && r.review_status !== "deprecated"), idOf = (r) => r.id && !/^\d/.test(r.id) ? r.id : r.code;
  for (const c of Object.keys(K.COLLECTIONS)) for (const r of live(c)) { cards++; const id = r.code || r.id;
    for (const [k, v] of Object.entries(r)) if (!SKIP.test(k)) each(v, (s) => { if (!K.looksLikeId(s) || s === id) return; refs++; const h = idx.get(s), row = `${c}.${k}: ${id} → ${s}`; if (!h) dangling.add(row); else { if (h.deprecated) retired.add(row); linked.add(s); linked.add(id); } }); }
  for (const c of Object.keys(K.COLLECTIONS)) { const l = live(c), by = new Map(); if (!l.length) continue; isolated[c] = l.filter((r) => !linked.has(r.code || r.id)).length;
    for (const r of l) for (const n of new Set([r.name_zh, r.name_en, ...[].concat(r.aliases_zh || [], r.aliases_en || [], r.aliases || [])].filter((x) => typeof x === "string" && x.trim()).map(key))) by.set(n, [...(by.get(n) || []), idOf(r)]);
    for (const [n, ids] of by) if (new Set(ids).size > 1) duplicates.add(`${c}: ${n} = ${[...new Set(ids)].sort().join(" / ")}`); }
  if (cards < 1500 && !root) throw new Error(`只讀到 ${cards} 張卡`);
  return { cards, refs, retired: [...retired].sort(), dangling: [...dangling].sort(), duplicates: [...duplicates].sort(), isolated };
}
const extra = (now, base) => now.filter((x) => !new Set(base).has(x));
function compare(now, base) { return ["retired", "dangling", "duplicates"].flatMap((k) => extra(now[k], base[k]).map((x) => `${k}: ${x}`)); }
if (require.main === module) {
  const now = scan();
  if (process.argv.includes("--baseline")) { fs.writeFileSync(BASE, JSON.stringify({ note: "已知積欠;只准變少", retired: now.retired, dangling: now.dangling, duplicates: now.duplicates }, null, 1) + "\n"); }
  const head = `${now.cards} 張卡、${now.refs} 條引用;指向退役 ${now.retired.length}、指不到 ${now.dangling.length}、同名撞卡 ${now.duplicates.length};孤立 ${Object.entries(now.isolated).filter(([, n]) => n).map(([k, n]) => k + " " + n).join("、")}`;
  if (process.argv.includes("--check")) {
    const probe = compare({ retired: [...now.retired, "probe"], dangling: now.dangling, duplicates: now.duplicates }, now); if (probe.length !== 1) { console.log("FAIL 負控:多一條退役引用沒被抓到"); process.exit(1); }
    const worse = compare(now, JSON.parse(fs.readFileSync(BASE, "utf8"))); console.log(worse.length ? `FAIL graph-integrity 多出 ${worse.length} 條\n  ${worse.slice(0, 20).join("\n  ")}` : `PASS graph-integrity:${head}`); process.exit(worse.length ? 1 : 0);
  }
  console.log(head); for (const k of ["retired", "dangling", "duplicates"]) console.log(`\n${k}\n  ` + now[k].join("\n  "));
}
module.exports = { scan, compare };
