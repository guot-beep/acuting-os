#!/usr/bin/env node
// 不連線:用兩份假標籤驗 auditRecord 會抓、也不會亂抓。
const assert = require("assert");
const { auditRecord } = require("./audit-drug-label-sections.js");
const RX = '<code code="34066-1"/><code code="34070-3"/> Lactation: not recommended. ( 8.2 ) <title>8.1 Pregnancy</title>';
const OLD = '<code code="34070-3"/><title>Pregnancy</title> use only if clearly needed';
const base = { contraindications_en: ["a"], warnings_en: ["w"] };
const cases = [
  ["新格式標籤,全對", { ...base, boxed_warning_en: "b", pregnancy_lactation_en: "§8.1 x (§8.2)" }, RX, 0],
  ["舊格式標籤寫 §8.1", { ...base, pregnancy_lactation_en: "FDA SPL §8.1: safe" }, OLD, 1],
  ["沒黑框卻在警語寫黑框", { ...base, warnings_zh: ["高血鉀（黑框！）"] }, OLD, 1],
  ["註記說沒有黑框不算", { ...base, gap_note_zh: "該標籤無黑框（黑框節不存在）" }, OLD, 0],
  ["標籤有黑框卡片空白", { ...base }, RX, 1],
  ["警語整欄空", { contraindications_en: ["a"], warnings_en: [] }, OLD, 1],
  ["非處方標籤寫禁忌", { ...base }, "<title>Warnings</title> Do not use", 1],
];
for (const [name, record, xml, want] of cases) assert.strictEqual(auditRecord(record, xml).length, want, name + ":" + auditRecord(record, xml).join(" / "));
console.log(`PASS audit-drug-label-sections:${cases.length} 例`);
