#!/usr/bin/env node
/**
 * fix-formula-board-list-2026.js — make `on_board_list` agree with the NCBAHM 2026
 * CH outline Appendix C (181 entries), touching only the board claim.
 *
 * Found in the Package 06 review (2026-12-16): 22 formulas carried
 * `on_board_list: true` (several citing "Appendix C 官方應試方劑表") without
 * appearing in Appendix C, and 10 Appendix C formulas carried false/absent. The
 * formula card's exam banner reads only this flag, so the screen said
 * "★ 考試重點 · NCBAHM 應試方劑" on 22 off-list formulas and "💡 學習提示" on 10
 * examinable ones.
 *
 * Why not re-run mark-formula-board-status.js --apply: it overwrites
 * `exam_importance` wholesale, which would erase hand-written exam guidance.
 * Here, exam_importance is changed only where it makes the board claim:
 *   - off-list formula whose text starts by claiming Appendix C → that leading
 *     claim is replaced with a plain "not on the list" clause; the guidance after
 *     it is kept word for word.
 *   - on-list formula whose text says "not on the list" (or is empty) → set to the
 *     shared on-list sentence.
 * Deprecated records are skipped. Dry-run by default; --apply writes.
 */
const fs = require("fs");
const path = require("path");
const { parseAppendixC, listedEntryFor, key, OUTLINE_CITE } = require("./lib/ncbahm-ch-appendix-c.js");

const FILE = path.join(__dirname, "..", "data/herbs/formulas.json");
const APPLY = process.argv.includes("--apply");
const IMPORTANCE = "★ NCBAHM 2026 CH 考綱 Appendix C 官方應試方劑 —— Domain I.B（方劑，11%：組成／君臣佐使／功效主治／配伍／八法／替代）、Domain II（安全，24%：禁忌與毒性）、Domain III.A（開方，22%）";
const OFF_LIST_PREFIX = "非 NCBAHM 2026 CH 考綱 Appendix C 列表方劑";
const OFF_CLAUSE = "臨床與課程重點（本方不在 NCBAHM 2026 CH 考綱 Appendix C 列表）";
// Leading clauses that assert the formula is on Appendix C.
const ON_CLAIM = /^★?\s*NCBAHM 2026 CH(?: 考綱)? Appendix C[^；;。]*[；;。]\s*/;

const listed = parseAppendixC();
if (listed.length !== 181) { console.error(`Appendix C 解析出 ${listed.length} 方，預期 181，停手`); process.exit(1); }

const raw = fs.readFileSync(FILE, "utf8");
const data = JSON.parse(raw);
const turnedOn = [], turnedOff = [], textKept = [];
for (const r of data.records) {
  if (r.review_status === "deprecated") continue;
  const hit = listedEntryFor("C", r, listed); // pinyin or a reasoned alias (lib ALIASES)
  if (hit && r.on_board_list !== true) {
    r.on_board_list = true;
    r.board_name_en = hit.name_en;
    r.exam_star = 1;
    const imp = String(r.exam_importance || "");
    if (!imp.trim() || imp.startsWith(OFF_LIST_PREFIX)) r.exam_importance = IMPORTANCE;
    else textKept.push(`${r.id}: ${imp.slice(0, 60)}`);
    r.field_sources = r.field_sources || {};
    r.field_sources.on_board_list = [OUTLINE_CITE];
    r.field_sources.exam_importance = [OUTLINE_CITE];
    turnedOn.push(`${r.name_zh} ${r.pinyin}`);
  } else if (!hit && r.on_board_list === true) {
    r.on_board_list = false;
    r.exam_star = 0;
    const imp = String(r.exam_importance || "");
    if (ON_CLAIM.test(imp)) r.exam_importance = `${OFF_CLAUSE}；${imp.replace(ON_CLAIM, "")}`;
    r.field_sources = r.field_sources || {};
    r.field_sources.on_board_list = [OUTLINE_CITE];
    turnedOff.push(`${r.name_zh} ${r.pinyin}${imp ? " (exam_importance " + (ON_CLAIM.test(imp) ? "claim rewritten" : "unchanged") + ")" : ""}`);
  }
}
console.log(`Appendix C: ${listed.length} 方`);
console.log(`\n改為在考綱上 (${turnedOn.length}):\n  ` + turnedOn.join("\n  "));
if (textKept.length) console.log(`  └ 保留既有 exam_importance:\n    ` + textKept.join("\n    "));
console.log(`\n改為不在考綱上 (${turnedOff.length}):\n  ` + turnedOff.join("\n  "));
if (APPLY) {
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + (raw.endsWith("\n") ? "\n" : ""));
  console.log("\n已寫入 data/herbs/formulas.json");
} else console.log("\n(dry run — pass --apply)");
