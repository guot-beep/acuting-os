#!/usr/bin/env node
"use strict";
// 分流一致性:同一列紅旗的中文和英文,急迫程度要一樣(SOL 2026-12-27 E3–E5 執行規則)。
// 只看建議動作的用語,不判斷醫學對錯。已知不一致的列在 PENDING,等 SOL 裁定;
// PENDING 裡的列改好了也會報錯,提醒把它刪掉。
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const FILES = ["data/symptoms/symptoms.json", "data/pathology/condition_canon_shortlist.json", "data/pathology/tdis_registry.json"];
const PENDING_FILE = "data/audits/triage_tier_parity_pending.json";

const ZH = { 911: /911|EMS/, 988: /988/, now: /急診|立即|立刻|即刻|即時|緊急|急症評估|急救(?!準備)|馬上/, day: /當日|同日|當天/ };
const EN = { 911: /911|\bEMS\b|emergency (medical )?services/i, 988: /988/, now: /immediate|right away(?! and)|(?<!atherosclerosis )at once|emergency (department|room|care|evaluation|treatment|surgery)/i, soon: /urgent|emergen|\bED\b/i, day: /same[- ]day|that day|today/i };

function actionText(row) {
  if (typeof row === "string") return row;
  if (!row || typeof row !== "object") return "";
  return String(row.recommended_action || row.action || Object.entries(row).filter(([k]) => !/source|evidence|url|id$/i.test(k)).map(([, v]) => v).join(" "));
}
function mismatch(zhRow, enRow) {
  const z = actionText(zhRow);
  const e = actionText(enRow);
  if (/[\u4e00-\u9fff]/.test(e)) return ""; // 英文欄放中文由語言檢查處理
  if (ZH[988].test(z) !== EN[988].test(e)) return "988";
  if (/911/.test(z) !== /911/.test(e) && !(ZH[911].test(z) && EN[911].test(e))) return "911";
  const zn = ZH.now.test(z) || ZH[911].test(z);
  const en = EN.now.test(e) || EN[911].test(e);
  // 「儘速／優先／急件」和 urgent 算同一級,所以中文寫立即、英文寫 urgent 不算錯
  if (zn && !en && !EN.soon.test(e)) return "英文較緩";
  if (en && !zn && !ZH.day.test(z)) return "中文較緩";
  if (ZH.day.test(z) !== EN.day.test(e)) return "當日";
  return "";
}
function selfTest() {
  const cases = [
    ["立即撥打 911", "Call 911 immediately", ""], ["立即撥打 911", "Seek prompt care", "911"],
    ["啟動 EMS(911)", "Activate emergency medical services", ""], ["可聯繫 988", "Contact a crisis line", "988"],
    ["須立即轉診", "Prompt referral", "英文較緩"], ["轉介評估", "Immediate referral", "中文較緩"],
    ["應於當日就醫", "Seek care soon", "當日"], ["應同日轉診", "Same-day referral", ""], ["儘速就醫", "Seek prompt care", ""], ["儘速轉診", "Urgent referral", ""], ["立即處理", "Treat until proven otherwise", "英文較緩"],
  ];
  const bad = cases.filter(([z, e, w]) => mismatch(z, e) !== w);
  if (bad.length) throw new Error("自我測試失敗: " + JSON.stringify(bad.map((c) => [...c, mismatch(c[0], c[1])])));
}
function scan(records, file, out) {
  let pairs = 0;
  (function walk(node) {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    for (const base of ["red_flags"]) {
      const zh = node[base + "_zh"];
      const en = node[base + "_en"];
      if (!node.id || node.status === "deprecated" || !Array.isArray(zh) || !Array.isArray(en) || !en.length) continue;
      if (zh.length !== en.length) { out.push({ key: `${node.id}.${base}`, kind: "列數不同" }); continue; }
      zh.forEach((row, i) => { pairs++; const kind = mismatch(row, en[i]); if (kind) out.push({ key: `${node.id}.${base}[${i}]`, kind, zh: actionText(row), en: actionText(en[i]) }); });
    }
    Object.values(node).forEach(walk);
  })(records);
  if (!pairs) throw new Error(`${file} 抽到 0 對紅旗,檢查本身壞了`);
  return pairs;
}
selfTest();
const found = [];
let total = 0;
for (const f of FILES) { const n = scan(JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), f, found); total += n; console.log(`${f}: ${n} 對`); }
if (process.argv.includes("--list")) { console.log(JSON.stringify(found, null, 1)); process.exit(0); }
const pending = JSON.parse(fs.readFileSync(path.join(ROOT, PENDING_FILE), "utf8")).rows.map((r) => r.key + "|" + r.kind);
const now = found.map((r) => r.key + "|" + r.kind);
const fresh = found.filter((r) => !pending.includes(r.key + "|" + r.kind));
const stale = pending.filter((k) => !now.includes(k));
fresh.forEach((r) => console.error(`新的不一致(${r.kind}) ${r.key}\n  中 ${r.zh || ""}\n  EN ${r.en || ""}`));
stale.forEach((k) => console.error(`已修好或列號變了,請從 ${PENDING_FILE} 刪掉或更新: ${k}`));
console.log(`紅旗中英對 ${total},不一致 ${found.length}(待裁 ${pending.length}、新增 ${fresh.length}、過期 ${stale.length})`);
if (fresh.length || stale.length) process.exit(1);
console.log("PASS — 沒有新的分流不一致。");
