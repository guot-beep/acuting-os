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
 * Covered now: CH Appendix A (herbs, 304) and CH Appendix C (formulas, 181).
 * Not yet: ACPL Appendix A (the PDF text merges two columns into one line, so it
 * cannot be parsed entry by entry), BIO appendices, and topic mappings of domain
 * nodes (basis "topic_mapped", hand-reviewed; see D40 §4).
 *
 * usage: node scripts/build-board-tags.js           write the file
 *        node scripts/build-board-tags.js --check   exit 1 if the file is stale
 */
const fs = require("fs");
const path = require("path");
const { parseAppendix, key, EXPECTED } = require("./lib/ncbahm-ch-appendix-c.js");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "data/exams/board_tags.json");
const CH_MD = "curriculum/board/NCBAHM_CH_Exam_Content_Outline-w-Bibliography_Jan_2026.md";

// Outline name → record id(s), where pinyin differs. Every entry gives its reason.
const ALIASES = {
  "CH Appendix A": {
    "Han Lian Cao": { ids: ["herb.mo_han_lian"], basis: "Ecliptae Herba;herb.han_lian_cao 已退役併入墨旱蓮(藥典正名)" },
    "Huai Niu Xi": { ids: ["herb.niu_xi"], basis: "Achyranthis bidentatae Radix = 牛膝(懷牛膝);考綱另列 Chuan Niu Xi (Cyathulae Radix) = herb.chuan_niu_xi" },
    "Sha Shen": { ids: ["herb.bei_sha_shen", "herb.nan_sha_shen"], basis: "考綱寫 Glehniae/Adenophorae Radix,同時涵蓋北沙參(Glehniae)與南沙參(Adenophorae);herb.sha_shen 已退役" },
    "Sha Yuan Ji Li": { ids: ["herb.sha_yuan_zi"], basis: "Astragali complanati Semen = 沙苑子(沙苑蒺藜)" },
    "Yin Chen": { ids: ["herb.yin_chen_hao"], basis: "Artemisiae scopariae Herba = 茵陳(茵陳蒿)" },
  },
  "CH Appendix C": {},
};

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

function build() {
  const a = tagAppendix({ letter: "A", node: "CH Appendix A", records: readRecords("data/herbs/herb_canon_shortlist.json") });
  const c = tagAppendix({ letter: "C", node: "CH Appendix C", records: readRecords("data/herbs/formulas.json") });
  const byId = new Map();
  for (const { id, tag } of [...a.tags, ...c.tags]) (byId.get(id) || byId.set(id, []).get(id)).push(tag);
  const records = [...byId].sort(([x], [y]) => x.localeCompare(y)).map(([id, tags]) => ({ id, tags }));
  return {
    dataset: "board_tags",
    contract: "DECISIONS.md D40",
    generated_by: "scripts/build-board-tags.js",
    do_not_edit: "產生檔。改考綱副本或別名表後重跑 node scripts/build-board-tags.js;手改會被 CI 的 --check 擋下。",
    outline_version: "NCBAHM 2026 Content Outlines (effective 2026-09-01)",
    outlines: { CH: { file: CH_MD, appendix_counts: { A: a.count, C: c.count } } },
    coverage: {
      "CH Appendix A": { entries: a.count, matched: a.count - a.unmatched.length, unmatched: a.unmatched.length },
      "CH Appendix C": { entries: c.count, matched: c.count - c.unmatched.length, unmatched: c.unmatched.length },
    },
    not_covered_yet: ["ACPL Appendix A(PDF 兩欄被抽成同一行,無法逐條解析)", "BIO Appendix A/B/C", "考綱 domain 節點的主題對照(basis topic_mapped,見 D40 §4)"],
    unmatched: [...a.unmatched, ...c.unmatched],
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
  for (const u of j.unmatched) console.log(`  缺卡:${u.node} ${u.entry}`);
}
