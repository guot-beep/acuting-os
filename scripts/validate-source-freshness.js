#!/usr/bin/env node
/**
 * validate-source-freshness.js — 離線的「過期」閘門(D38 第 9 點;設計 §13.3A)。
 *
 * 為什麼:用藥清單最常見的錯是「過期」,不是「打錯」;來源也一樣。標籤換版、黑框改字,庫裡的卡不會自己知道。
 * 這支不連網:只看庫裡已經記的取得日期 × data/config/source_watch_policy.json 的查核週期,超過週期 = 缺陷。
 *
 * 2026-11-29 上線時 52/52 份 DailyMed 標籤都超過 90 天(取得日 2026-08-09 ×32、2026-08-11 ×20)。
 * 照 XW5/XW7 的前例做成顯式佇列:過期的標籤必須列在 data/quality/source_recheck_queue.json,
 * CI 才是綠的;過期數本身進棘輪(source_freshness_overdue),只准變少。
 * 掛在 validate.yml 既有的每週排程上 —— 沒人推 commit,新過期的標籤也會在週一讓 main 變紅。
 *
 * 直接 FAIL(exit 1):
 *   FR0 政策檔/清單讀不到、或抽到 0 份標籤(不准空跑通過)
 *   FR1 過期的標籤不在佇列裡           → 加進佇列,或去重查
 *   FR2 佇列指到清單裡沒有的 setid
 *   FR3 佇列裡的標籤已經不過期          → 重查過了就把它從佇列拿掉
 *   FR4 佇列狀態不是 pending、或同一份標籤排了兩次、或 drug_id 跟清單對不上、或 queued_on 不是日期/在未來
 *   FR5 標籤沒有取得日期                → 當作過期(不知道多舊 ≠ 新)
 *
 * 用法:
 *   node scripts/validate-source-freshness.js                 # 今天(UTC)
 *   node scripts/validate-source-freshness.js --today 2026-11-29   # 或 REPORT_TODAY=2026-11-29
 *   node scripts/validate-source-freshness.js --json          # 給棘輪:{defects: 過期數, by_code, failures}
 *   node scripts/validate-source-freshness.js --self-test     # 負控先跑(CI)
 */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const POLICY = "data/config/source_watch_policy.json";
const QUEUE = "data/quality/source_recheck_queue.json";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const RUNWAY_DAYS = 14;

const validDate = (s) => typeof s === "string" && DATE.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
const daysBetween = (from, to) => Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 864e5);

/** 純函式:不讀檔,self-test 直接餵物件。 */
function check({ policy, manifests, queue }, today) {
  const failures = [];
  const overdue = [], dueSoon = [];
  let labels = 0;
  const sources = (policy && Array.isArray(policy.sources)) ? policy.sources : [];
  if (!sources.length) failures.push("FR0 政策檔沒有任何 sources");
  const entries = (queue && Array.isArray(queue.entries)) ? queue.entries : null;
  if (!entries) failures.push("FR0 佇列檔沒有 entries 陣列");

  const known = new Map(); // kind|key → {item, overdue}
  for (const src of sources) {
    const cycle = src.cycle_days;
    if (!Number.isInteger(cycle) || cycle <= 0) { failures.push(`FR0 ${src.kind}: cycle_days 不是正整數(${cycle})`); continue; }
    const list = manifests[src.kind];
    if (!Array.isArray(list) || !list.length) { failures.push(`FR0 ${src.kind}: 清單抽到 0 筆 —— 解析失敗,不是 0 過期`); continue; }
    for (const item of list) {
      labels++;
      const key = item[src.key_field];
      const date = item[src.date_field];
      if (!key) { failures.push(`FR0 ${src.kind}: 有一筆沒有 ${src.key_field}`); continue; }
      let isOverdue, age = null;
      if (!validDate(date)) { failures.push(`FR5 ${src.kind} ${key}: 沒有 ${src.date_field}(當作過期)`); isOverdue = true; }
      else { age = daysBetween(date, today); isOverdue = age > cycle; if (!isOverdue && age > cycle - RUNWAY_DAYS) dueSoon.push({ kind: src.kind, key, age, cycle }); }
      if (isOverdue) overdue.push({ kind: src.kind, key, drug_id: item.drug_id, date, age, cycle });
      known.set(`${src.kind}|${key}`, { item, isOverdue });
    }
  }

  const queued = new Set();
  for (const e of entries || []) {
    const k = `${e.kind}|${e.setid}`;
    const hit = known.get(k);
    if (queued.has(k)) failures.push(`FR4 ${e.kind} ${e.setid}: 佇列裡排了兩次`);
    queued.add(k);
    if (!hit) { failures.push(`FR2 ${e.kind} ${e.setid}: 佇列指到清單裡沒有的標籤`); continue; }
    if (e.status !== "pending") failures.push(`FR4 ${e.kind} ${e.setid}: 狀態「${e.status}」—— 佇列只放還沒重查的(pending);重查完就拿掉`);
    if (e.drug_id !== hit.item.drug_id) failures.push(`FR4 ${e.kind} ${e.setid}: drug_id ${e.drug_id} ≠ 清單的 ${hit.item.drug_id}`);
    if (!validDate(e.queued_on) || e.queued_on > today) failures.push(`FR4 ${e.kind} ${e.setid}: queued_on「${e.queued_on}」不是日期或在未來`);
    if (!hit.isOverdue) failures.push(`FR3 ${e.kind} ${e.setid}: 已經不過期了 —— 從佇列拿掉`);
  }
  for (const o of overdue) {
    if (!queued.has(`${o.kind}|${o.key}`)) failures.push(`FR1 ${o.kind} ${o.key}(${o.drug_id}): 取得日 ${o.date || "沒有"}${o.age !== null ? `,已 ${o.age} 天` : ""} > ${o.cycle} 天,不在重查佇列`);
  }
  return { failures, overdue, dueSoon, labels };
}

function load(today) {
  const rd = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
  const policy = rd(POLICY);
  const manifests = {};
  for (const src of policy.sources || []) {
    const m = rd(src.manifest);
    manifests[src.kind] = Array.isArray(m) ? m : m.labels;
  }
  return check({ policy, manifests, queue: rd(QUEUE) }, today);
}

function selfTest() {
  const T = "2026-11-29";
  const pol = (cycle = 90) => ({ sources: [{ kind: "dailymed_label", key_field: "setid", date_field: "retrieved_date", cycle_days: cycle }] });
  const lab = (setid, date, drug = "drug.x_" + setid) => ({ setid, drug_id: drug, retrieved_date: date });
  const q = (setid, extra) => ({ kind: "dailymed_label", setid, drug_id: "drug.x_" + setid, queued_on: "2026-11-29", status: "pending", ...extra });
  const OLD = "2026-08-09", NEW = "2026-11-20";
  const cases = [
    ["all overdue, all queued -> pass", pol(), [lab("a", OLD), lab("b", OLD)], [q("a"), q("b")], false],
    ["fresh label, empty queue -> pass", pol(), [lab("a", NEW)], [], false],
    ["exactly on the cycle day is not overdue -> pass", pol(), [lab("a", "2026-08-31")], [], false],
    ["overdue but not queued -> FR1", pol(), [lab("a", OLD), lab("b", OLD)], [q("a")], true],
    ["one day past the cycle, not queued -> FR1", pol(), [lab("a", "2026-08-30")], [], true],
    ["queue points to unknown setid -> FR2", pol(), [lab("a", OLD)], [q("a"), q("zzz")], true],
    ["queued label was rechecked (fresh) -> FR3", pol(), [lab("a", NEW)], [q("a")], true],
    ["queue status not pending -> FR4", pol(), [lab("a", OLD)], [q("a", { status: "accepted" })], true],
    ["queued twice -> FR4", pol(), [lab("a", OLD)], [q("a"), q("a")], true],
    ["drug_id mismatch -> FR4", pol(), [lab("a", OLD)], [q("a", { drug_id: "drug.other" })], true],
    ["queued_on in the future -> FR4", pol(), [lab("a", OLD)], [q("a", { queued_on: "2027-01-01" })], true],
    ["label without a date, queued -> FR5 still fails", pol(), [lab("a", undefined)], [q("a")], true],
    ["manifest extracts 0 labels -> FR0", pol(), [], [], true],
    ["cycle_days not a positive integer -> FR0", pol(0), [lab("a", OLD)], [q("a")], true],
    ["shortening the cycle makes a fresh label overdue -> FR1", pol(5), [lab("a", NEW)], [], true],
  ];
  let bad = 0;
  for (const [name, policy, labels, entries, wantFail] of cases) {
    const r = check({ policy, manifests: { dailymed_label: labels }, queue: { entries } }, T);
    const failed = r.failures.length > 0;
    const ok = failed === wantFail;
    if (!ok) bad++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `  (got ${failed ? "fail" : "pass"}: ${r.failures.join(" | ") || "no failures"})`}`);
  }
  const neg = cases.filter((c) => c[4]).length;
  console.log(bad ? `SELF-TEST FAILED — ${bad}/${cases.length} cases wrong` : `self-test PASS — ${cases.length}/${cases.length} cases (${neg} negative controls, ${cases.length - neg} positive)`);
  process.exit(bad ? 1 : 0);
}

if (require.main === module) {
  if (process.argv.includes("--self-test")) selfTest();
  const ti = process.argv.indexOf("--today");
  const today = (ti > 0 && process.argv[ti + 1]) || process.env.REPORT_TODAY || new Date().toISOString().slice(0, 10);
  if (!validDate(today)) { console.error(`FAIL: --today/REPORT_TODAY「${today}」不是 YYYY-MM-DD`); process.exit(2); }
  let r;
  try { r = load(today); } catch (err) { console.error(`FAIL FR0: ${err.message}`); process.exit(2); }
  const byCode = {};
  for (const o of r.overdue) byCode[`${o.kind}_overdue`] = (byCode[`${o.kind}_overdue`] || 0) + 1;
  if (process.argv.includes("--json")) {
    if (r.failures.some((f) => f.startsWith("FR0"))) { console.error(r.failures.join("\n")); process.exit(2); }
    console.log(JSON.stringify({ today, defects: r.overdue.length, labels: r.labels, by_code: byCode, failures: r.failures }));
    process.exit(0);
  }
  console.log(`今天 ${today}:來源 ${r.labels} 份,超過查核週期 ${r.overdue.length} 份(都必須在重查佇列 ${QUEUE})。`);
  if (r.dueSoon.length) {
    const msg = `${r.dueSoon.length} 份標籤 ${RUNWAY_DAYS} 天內會過期`;
    console.log(process.env.GITHUB_ACTIONS ? `::warning::${msg}` : `⚠ ${msg}`);
  }
  if (r.failures.length) {
    for (const f of r.failures.slice(0, 20)) console.log(`FAIL ${f}`);
    if (r.failures.length > 20) console.log(`FAIL …還有 ${r.failures.length - 20} 條`);
    console.log("處理方式:重查該標籤並更新清單的取得日期;還沒空重查就加進佇列(status: pending)。週期本身在 " + POLICY + "。");
    process.exit(1);
  }
  console.log(`PASS — ${r.overdue.length}/${r.labels} 過期且都在佇列裡;過期數由棘輪 source_freshness_overdue 鎖住只准變少。`);
}

module.exports = { check };
