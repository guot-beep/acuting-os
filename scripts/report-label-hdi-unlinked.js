#!/usr/bin/env node
/**
 * report-label-hdi-unlinked.js — 藥卡標籤交互列裡「點名了植物、但沒連到任何卡」的列數(D38 §7 棘輪 label_hdi_rows_unlinked)。
 *
 * 一列 = drugs.json 某張藥卡 herb_drug_interactions_graded[] 的一個元素。`with` 空的列進不了交互索引
 * (js/interaction-check.js buildIndex 只收有 id 的列),所以病例頁的交互檢查永遠不會因它命中 ——
 * 這些列只在藥卡上看得到。數字只准變少:補上對應的 herb./supp. 卡、再把 `with` 填上。
 * 2026-11-25 apply-label-hdi-supp-links.js 連上 10 列後剩 2(goldenseal;clopidogrel 的 "Botanicals")。
 *
 * 用法:node scripts/report-label-hdi-unlinked.js [--json]
 * 抽 0 張藥卡或 0 列交互列 = FAIL(exit 2),不准空跑報 0。
 */
"use strict";
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "..", "data", "pharmacology", "drugs.json");
const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const records = Array.isArray(data) ? data : data.records;
let rows = 0;
const unlinked = [];
for (const d of Array.isArray(records) ? records : []) {
  for (const row of Array.isArray(d.herb_drug_interactions_graded) ? d.herb_drug_interactions_graded : []) {
    rows++;
    if (!String(row.with || "").trim()) unlinked.push({ drug: d.id, label: String(row.with_label_en || "").trim() || "(沒有標籤名)" });
  }
}
if (!Array.isArray(records) || !records.length || !rows) {
  console.error(`FAIL: 抽到 ${Array.isArray(records) ? records.length : 0} 張藥卡、${rows} 列交互列 —— 解析失敗,不是 0 缺陷`);
  process.exit(2);
}
const by_code = { label_hdi_row_unlinked: unlinked.length };
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ defects: unlinked.length, rows, by_code, unlinked }));
} else {
  console.log(`標籤交互列 ${rows} 列,沒連到卡片 ${unlinked.length} 列:`);
  for (const u of unlinked) console.log(`  ${u.drug} × ${u.label}`);
}
