#!/usr/bin/env node
/**
 * build-board-tags.js — generate data/exams/board_tags.json (DECISIONS D40).
 *
 * The board axis: which canonical records an official NCBAHM 2026 outline lists.
 * Generated from the outline copies in curriculum/board/ and the canonical
 * records — never edited by hand. Each tag says how it was matched:
 *   basis "appendix_listed"  the record is an entry of an exhaustive outline list
 *   match "pinyin"           record pinyin (or one of its "/"-separated forms) equals the entry
 *   match "alias"            an explicit, reasoned alias below (no fuzzy matching, ever)
 * Outline entries with no record are listed in `unmatched` — those are content gaps.
 *
 * Phase 1: CH Appendix A (herbs, 304) and CH Appendix C (formulas, 181).
 * Phase 2 (2026-12-21): ACPL Appendix A (extra points, 28), BIO Appendix A (conditions, 118),
 * BIO Appendix C (supplements, 14). An entry's "(e.g., …)" examples are tagged separately with
 * example_of. BIO Appendix B is drug *categories*, so it is listed but never auto-tagged.
 * Domain-node mappings (basis "topic_mapped") come from data/exams/board_topic_map.json and are
 * emitted only for rows whose review_status is "approved" (none yet). Every id there is checked.
 *
 * usage: node scripts/build-board-tags.js           write the file
 *        node scripts/build-board-tags.js --check   exit 1 if the file is stale
 */
const fs = require("fs");
const path = require("path");
const { parseAppendix, key, EXPECTED, ALIASES: LIB_ALIASES } = require("./lib/ncbahm-ch-appendix-c.js");

const L = require("./lib/ncbahm-outline-lists.js");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "data/exams/board_tags.json");
const CH_MD = "curriculum/board/NCBAHM_CH_Exam_Content_Outline-w-Bibliography_Jan_2026.md";

// Aliases live in the shared lib so the builder, the flag fixer and the validator agree (D40 §3).
const ALIASES = { "CH Appendix A": LIB_ALIASES.A, "CH Appendix C": LIB_ALIASES.C };

const readRecords = (rel) => {
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
  return (j.records || j).filter((r) => r && r.id && r.review_status !== "deprecated");
};
const pinyinKeys = (r) => String(r.pinyin || "").split("/").map(key).filter(Boolean);

function tagAppendix({ letter, node, records }) {
  const entries = parseAppendix(letter, fs.readFileSync(path.join(ROOT, CH_MD), "utf8"));
  if (entries.length !== EXPECTED[letter]) throw new Error(`CH Appendix ${letter} 解析出 ${entries.length} 條,預期 ${EXPECTED[letter]},停手`);
  const byKey = new Map();
  for (const r of records) for (const k of pinyinKeys(r)) (byKey.get(k) || byKey.set(k, []).get(k)).push(r.id);
  const byId = new Set(records.map((r) => r.id));
  const tags = []; const unmatched = [];
  for (const e of entries) {
    const entry = e.name_en ? `${e.pinyin} (${e.name_en})` : e.pinyin;
    const alias = ALIASES[node][e.pinyin];
    let ids, match, basis;
    if (alias) {
      const missing = alias.ids.filter((id) => !byId.has(id));
      if (missing.length) throw new Error(`${node} 別名「${e.pinyin}」指向不存在或已退役的紀錄:${missing.join(", ")}`);
      ids = alias.ids; match = "alias"; basis = alias.basis;
    } else {
      ids = [...new Set(byKey.get(key(e.pinyin)) || [])]; match = "pinyin";
    }
    if (!ids.length) { unmatched.push({ exam: "CH", node, entry }); continue; }
    if (ids.length > 1 && match === "pinyin") throw new Error(`${node}「${e.pinyin}」同時對到 ${ids.join(", ")} —— 要寫成明確別名`);
    for (const id of ids) tags.push({ id, tag: { exam: "CH", node, entry, basis: "appendix_listed", match, ...(basis ? { alias_basis: basis } : {}) } });
  }
  return { tags, unmatched, count: entries.length };
}

/** 第二期清單:名稱完全相等或寫明別名才標;一名對到兩筆就停手。
 *  aliasRecords = 別的類別(例如症狀卡),只有寫明的別名指得到,不參加名稱比對。 */
function tagList({ exam, node, entries, records, namesOf, aliasRecords = [] }) {
  if (entries.length !== L.EXPECTED[node]) throw new Error(`${node} 解析出 ${entries.length} 條,預期 ${L.EXPECTED[node]},停手`);
  const idx = new Map(), byId = new Set([...records, ...aliasRecords].map((r) => r.id));
  for (const r of records) for (const n of namesOf(r)) { const k = L.nameKey(n); if (k) (idx.get(k) || idx.set(k, new Set()).get(k)).add(r.id); }
  const used = new Set(), tags = [], unmatched = [];
  const find = (name) => {
    const alias = (L.ALIASES[node] || {})[name];
    if (alias) {
      used.add(name);
      const missing = alias.ids.filter((id) => !byId.has(id));
      if (missing.length) throw new Error(`${node} 別名「${name}」指向不存在或已退役的紀錄:${missing.join(", ")}`);
      return { ids: alias.ids, match: "alias", alias_basis: alias.basis };
    }
    const ids = [...(idx.get(L.nameKey(name)) || [])];
    if (ids.length > 1) throw new Error(`${node}「${name}」同時對到 ${ids.join(", ")} —— 要寫成明確別名`);
    return ids.length ? { ids, match: exam === "ACPL" ? "pinyin" : "name" } : null;
  };
  let hit = 0, examples = 0, examplesHit = 0;
  for (const e of entries) {
    const base = { exam, node, entry: e.entry, basis: "appendix_listed" };
    const m = [...new Set([e.entry, ...(e.names || []), ...(exam === "ACPL" ? e.entry.split("/") : [])])].map(find).find(Boolean);
    if (m) { hit++; for (const id of m.ids) tags.push({ id, tag: { ...base, match: m.match, ...(m.alias_basis ? { alias_basis: m.alias_basis } : {}) } }); }
    const missed = [];
    for (const x of e.examples || []) {
      examples++;
      const h = find(x);
      if (!h) { missed.push(x); continue; }
      examplesHit++;
      for (const id of h.ids) if (!(m && m.ids.includes(id))) tags.push({ id, tag: { ...base, example_of: x, match: h.match, ...(h.alias_basis ? { alias_basis: h.alias_basis } : {}) } });
    }
    if (!m || missed.length) unmatched.push({ exam, node, entry: e.entry, ...(m ? {} : { heading_unmatched: true }), ...(missed.length ? { examples_unmatched: missed } : {}) });
  }
  const dead = Object.keys(L.ALIASES[node] || {}).filter((k) => !used.has(k));
  if (dead.length) throw new Error(`${node} 別名沒有對到任何考綱條目:${dead.join(", ")}`);
  return { tags, unmatched, count: entries.length, hit, examples, examplesHit };
}
const enNames = (r) => [r.name_en, ...[r.aliases_en || []].flat()].filter(Boolean).flatMap((n) => [n, String(n).replace(/\([^)]*\)/g, " "), ...[...String(n).matchAll(/\(([^)]+)\)/g)].map((m) => m[1])]);

/** 主題對照(人審)。每個 id 都要存在且未退役;只有 approved 的列會變成標記。 */
const TOPIC_MAP = "data/exams/board_topic_map.json";
function topicTags() {
  const map = JSON.parse(fs.readFileSync(path.join(ROOT, TOPIC_MAP), "utf8"));
  const C = require("./lib/knowledge-collections.js");
  const cache = {}, tags = [], bad = [];
  const alive = (id) => {
    const c = C.collectionForId(id); if (!c) return false;
    cache[c] = cache[c] || new Set(readRecords(C.COLLECTIONS[c].file).map((r) => r.id));
    return cache[c].has(id);
  };
  const status = { draft: 0, approved: 0, rejected: 0 };
  for (const r of map.records) {
    if (!(r.review_status in status)) bad.push(`${r.id} review_status=${r.review_status}`); else status[r.review_status]++;
    if (!alive(r.id)) bad.push(`${r.id} 不存在或已退役`);
    if (!r.nodes.length || r.nodes.some((n) => !/^(BIO|ACPL|CH|FOM) [IVX]+(\.[A-Za-z0-9]+)*$/.test(n))) bad.push(`${r.id} 節點格式不對:${r.nodes.join(", ")}`);
    if (r.review_status === "approved" && !r.approved_by) bad.push(`${r.id} approved 但沒寫 approved_by`);
    if (r.review_status === "approved") for (const n of r.nodes) tags.push({ id: r.id, tag: { exam: n.split(" ")[0], node: n, basis: "topic_mapped", match: "reviewed" } });
  }
  if (bad.length) throw new Error(`${TOPIC_MAP}:\n  ${bad.slice(0, 20).join("\n  ")}`);
  return { tags, status };
}

function build() {
  const a = tagAppendix({ letter: "A", node: "CH Appendix A", records: readRecords("data/herbs/herb_canon_shortlist.json") });
  const c = tagAppendix({ letter: "C", node: "CH Appendix C", records: readRecords("data/herbs/formulas.json") });
  const p = tagList({ exam: "ACPL", node: "ACPL Appendix A", entries: L.acplAppendixA(), records: readRecords("data/acupoints/extra_points.json"), namesOf: (r) => [r.pinyin] });
  const bioA = tagList({ exam: "BIO", node: "BIO Appendix A", entries: L.bioAppendixA(), records: readRecords("data/pathology/condition_canon_shortlist.json"), namesOf: enNames, aliasRecords: readRecords("data/symptoms/symptoms.json") });
  const bioC = tagList({ exam: "BIO", node: "BIO Appendix C", entries: L.bioAppendixC(), records: readRecords("data/supplements/supplements.json"), namesOf: enNames });
  const bioB = L.bioAppendixB();
  if (bioB.length !== L.EXPECTED["BIO Appendix B"]) throw new Error(`BIO Appendix B 解析出 ${bioB.length} 條,停手`);
  const topic = topicTags();
  const listCov = (x) => ({ entries: x.count, matched: x.hit, unmatched: x.count - x.hit, ...(x.examples ? { examples: x.examples, examples_matched: x.examplesHit } : {}) });
  const byId = new Map();
  for (const { id, tag } of [...a.tags, ...c.tags, ...p.tags, ...bioA.tags, ...bioC.tags, ...topic.tags]) (byId.get(id) || byId.set(id, []).get(id)).push(tag);
  const records = [...byId].sort(([x], [y]) => x.localeCompare(y)).map(([id, tags]) => ({ id, tags }));
  return {
    dataset: "board_tags",
    contract: "DECISIONS.md D40",
    generated_by: "scripts/build-board-tags.js",
    do_not_edit: "產生檔。改考綱副本或別名表後重跑 node scripts/build-board-tags.js;手改會被 CI 的 --check 擋下。",
    outline_version: "NCBAHM 2026 Content Outlines (effective 2026-09-01)",
    outlines: { CH: { file: CH_MD, appendix_counts: { A: a.count, C: c.count } }, ACPL: { file: L.FILES.ACPL, appendix_counts: { A: p.count } }, BIO: { file: L.FILES.BIO, appendix_counts: { A: bioA.count, B: bioB.length, C: bioC.count } } },
    exhaustive_note: "CH 兩份附錄是窮舉清單;ACPL 與 BIO 的附錄原文寫「not exclusively limited to」—— 沒標記不代表不考,畫面不得顯示「不在考綱」。",
    coverage: {
      "CH Appendix A": { entries: a.count, matched: a.count - a.unmatched.length, unmatched: a.unmatched.length },
      "CH Appendix C": { entries: c.count, matched: c.count - c.unmatched.length, unmatched: c.unmatched.length },
      "ACPL Appendix A": listCov(p), "BIO Appendix A": listCov(bioA), "BIO Appendix C": listCov(bioC),
    },
    topic_map: { file: TOPIC_MAP, rows: topic.status },
    category_only: { "BIO Appendix B": bioB.map((x) => x.entry) },
    not_covered_yet: ["BIO Appendix B 是藥物類別,要對到 drugclass.*(topic_mapped,等 P12 分類落庫後再審)", "domain 節點主題對照已整理成草稿,等人審(topic_map)"],
    unmatched: [...a.unmatched, ...c.unmatched, ...p.unmatched, ...bioA.unmatched, ...bioC.unmatched],
    records,
  };
}

const next = JSON.stringify(build(), null, 2) + "\n";
if (process.argv.includes("--check")) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (cur !== next) { console.log("build-board-tags --check — FAIL:data/exams/board_tags.json 過期或被手改,重跑 node scripts/build-board-tags.js"); process.exit(1); }
  // D40 §5: existing booleans are derived values; they may never claim more than board_tags says.
  const tagged = new Map(JSON.parse(next).records.map((r) => [r.id, new Set(r.tags.map((t) => t.node))]));
  const has = (id, node) => (tagged.get(id) || new Set()).has(node);
  const bad = [];
  for (const r of readRecords("data/herbs/formulas.json")) {
    if ((r.on_board_list === true) !== has(r.id, "CH Appendix C")) bad.push(`${r.id} on_board_list=${r.on_board_list} 與 board_tags 不一致`);
  }
  for (const r of readRecords("data/herbs/herb_canon_shortlist.json")) {
    if (r.ncbahm_2026_official === true && !has(r.id, "CH Appendix A")) bad.push(`${r.id} ncbahm_2026_official=true 但不在 CH Appendix A`);
  }
  if (bad.length) { console.log(`build-board-tags --check — FAIL:旗標與考綱不一致 ${bad.length} 筆`); bad.forEach((b) => console.log("  " + b)); process.exit(1); }
  console.log("build-board-tags --check — PASS(檔案為最新;方劑 on_board_list、中藥 ncbahm_2026_official 與 board_tags 一致)");
} else {
  fs.writeFileSync(OUT, next);
  const j = JSON.parse(next);
  console.log(`寫入 data/exams/board_tags.json:${j.records.length} 筆紀錄`);
  for (const [k, v] of Object.entries(j.coverage)) console.log(`  ${k}: ${v.matched}/${v.entries}(未對上 ${v.unmatched})`);
  for (const u of j.unmatched.filter((x) => !x.heading_unmatched || !/\(e\.g\./.test(x.entry))) console.log(`  沒有對應(缺卡或類別名):${u.node} ${u.entry}`);
}
