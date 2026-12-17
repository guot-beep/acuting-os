#!/usr/bin/env node
/**
 * validate-formula-board-list.js — 方劑卡「★ NCBAHM 應試方劑」橫幅對不對得上考綱正本。
 *
 * 方劑卡的考試橫幅只讀 `on_board_list`。2026-12-16 Package 06 驗收時量到:22 首不在
 * NCBAHM 2026 CH Appendix C 的方標著 true(畫面印「★ 考試重點」),10 首在表上的
 * 標著 false(畫面印「💡 學習提示」)。原因是舊解析器只抓到 181 條裡的 169 條,
 * 另有匯入腳本自己寫 true。
 *
 * 檢查(非 deprecated 紀錄):
 *   1. 拼音在 Appendix C → on_board_list 必須是 true
 *   2. 拼音不在 Appendix C → on_board_list 不准是 true
 *   3. 不在表上的方,exam_importance 不准以「Appendix C 官方/相關」開頭宣稱在表上
 * 正本缺檔或解析數 ≠ 181 → exit 2(量不到不准報綠)。
 */
const fs = require("fs");
const path = require("path");
const { parseAppendixC, listedEntryFor, OUTLINE_MD } = require("./lib/ncbahm-ch-appendix-c.js");

if (!fs.existsSync(OUTLINE_MD)) { console.log("validate-formula-board-list — FAIL(量不到):考綱正本缺檔"); process.exit(2); }
const listed = parseAppendixC();
if (listed.length !== 181) { console.log(`validate-formula-board-list — FAIL(量不到):Appendix C 解析出 ${listed.length} 方,預期 181`); process.exit(2); }
// pinyin or a reasoned alias (lib ALIASES, D40 §3)
const recs = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data/herbs/formulas.json"), "utf8")).records
  .filter((r) => r.review_status !== "deprecated");

const missing = [], falseOn = [], falseText = [];
for (const r of recs) {
  const listedHere = !!listedEntryFor("C", r, listed);
  if (listedHere && r.on_board_list !== true) missing.push(`${r.id} ${r.name_zh}`);
  if (!listedHere && r.on_board_list === true) falseOn.push(`${r.id} ${r.name_zh}`);
  if (!listedHere && /^★?\s*NCBAHM 2026 CH(?: 考綱)? Appendix C (官方|相關)/.test(String(r.exam_importance || ""))) falseText.push(`${r.id} ${r.name_zh}`);
}
console.log("validate-formula-board-list — 方劑考綱標記是否對得上 NCBAHM 2026 CH Appendix C");
console.log(`  Appendix C ${listed.length} 方 | 方劑紀錄 ${recs.length} 筆(不含 deprecated)`);
const report = (label, arr) => { console.log(`  ${arr.length ? "✗" : "✓"} ${label}: ${arr.length}`); for (const x of arr.slice(0, 15)) console.log(`      ${x}`); };
report("在表上卻沒標 on_board_list", missing);
report("不在表上卻標 on_board_list", falseOn);
report("不在表上卻在 exam_importance 宣稱 Appendix C", falseText);
const bad = missing.length + falseOn.length + falseText.length;
console.log(bad ? `FAIL — ${bad}` : "PASS");
process.exit(bad ? 1 : 0);
