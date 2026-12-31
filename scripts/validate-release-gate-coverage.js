#!/usr/bin/env node
/**
 * validate-release-gate-coverage.js — 上正式站的資料檔,每一個都要在 lib/medical-release-scope.js 分過類。
 *
 * 做法:真的執行 build-data.js(寫檔全部攔下,不動工作樹),記下它讀了哪些 data/ 檔;
 * 再看 index.html 直接載入的 data/*.js 是不是都由它產生(不是的話,那個檔就沒人守)。
 * 讀到 0 個或漏掉已知檔 = 追蹤壞了,一律 FAIL。
 *
 * 看不到的:寫在 js/*.js、app.js 裡的醫學文字。那些不是資料檔,放行守門不管。
 *
 * 用法:node scripts/validate-release-gate-coverage.js [--self-test]
 */
"use strict";
const { spawnSync } = require("child_process");
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const slash = (p) => path.resolve(p).replace(/\\/g, "/");

if (process.argv[2] === "--trace") {
  const reads = new Set(), writes = new Set(), root = slash(ROOT) + "/";
  const rel = (p) => typeof p === "string" && slash(p).startsWith(root) ? slash(p).slice(root.length) : null;
  const read = fs.readFileSync, write = fs.writeSync;
  fs.readFileSync = function (p, ...a) { const r = rel(p); if (r) reads.add(r); return read.call(this, p, ...a); };
  fs.writeFileSync = (p) => { const r = rel(p); if (r) writes.add(r); };
  console.log = console.warn = console.error = () => {};
  process.on("exit", () => write(1, JSON.stringify({ reads: [...reads], writes: [...writes] })));
  process.argv.splice(2);
  require("./build-data.js");
  return;
}

const { PROTECTED, NOT_MEDICAL, classify } = require("./lib/medical-release-scope.js");

function judge({ reads, writes, loaded }, cls = classify) {
  const errors = [], data = reads.filter((f) => /^data\/.*\.json$/.test(f));
  if (data.length < 50 || !data.includes("data/acupoints/361.json")) errors.push(`ERR_TRACE_EMPTY 只追蹤到 ${data.length} 個資料檔,追蹤壞了`);
  for (const f of data) if (!cls(f)) errors.push(`ERR_UNCLASSIFIED ${f}:會上正式站,但沒分類。含醫學內容就加進 PROTECTED,不含就寫理由放 NOT_MEDICAL`);
  if (!loaded.length) errors.push("ERR_INDEX_EMPTY index.html 找不到任何 data/*.js");
  for (const f of loaded) if (!writes.includes(f)) errors.push(`ERR_UNTRACED_BUNDLE ${f}:index.html 直接載入,但不是 build-data.js 產生的`);
  return errors;
}

const r = spawnSync(process.execPath, [__filename, "--trace"], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 });
let t; try { t = JSON.parse(r.stdout); } catch { t = null; }
if (r.status !== 0 || !t) { console.log(`FAIL ERR_TRACE_FAILED build-data.js 跑不起來(exit ${r.status})\n${r.stderr}`); process.exit(1); }
t.loaded = [...fs.readFileSync(path.join(ROOT, "index.html"), "utf8").matchAll(/<script[^>]+src="(?:\.?\/)?(data\/[^"?]+)/g)].map((m) => m[1]);

if (process.argv.includes("--self-test")) {
  const cases = [
    ["原樣要過", judge(t), null],
    ["新檔沒分類", judge({ ...t, reads: [...t.reads, "data/new/unlisted.json"] }), "ERR_UNCLASSIFIED data/new/unlisted.json"],
    ["經絡檔被拿掉分類", judge(t, (f) => f === "data/channels/channels_and_charts.json" ? null : classify(f)), "ERR_UNCLASSIFIED data/channels"],
    ["追蹤到 0 個", judge({ ...t, reads: [] }), "ERR_TRACE_EMPTY"],
    ["index 載入手寫的 data js", judge({ ...t, loaded: [...t.loaded, "data/hand.js"] }), "ERR_UNTRACED_BUNDLE data/hand.js"],
    ["index 抽 0 筆", judge({ ...t, loaded: [] }), "ERR_INDEX_EMPTY"],
  ];
  let bad = 0;
  for (const [n, e, want] of cases) if (want ? !e.some((x) => x.startsWith(want)) : e.length) { bad++; console.log(`FAIL ${n}`, e.slice(0, 3)); }
  console.log(`self-test: ${cases.length - bad}/${cases.length}`);
  process.exit(bad ? 1 : 0);
}

const errors = judge(t), missing = [...PROTECTED, ...Object.keys(NOT_MEDICAL)].filter((f) => !fs.existsSync(path.join(ROOT, f)));
for (const f of missing) errors.push(`ERR_STALE_SCOPE ${f}:清單有、檔案不在(改名了?)`);
const data = t.reads.filter((f) => /^data\/.*\.json$/.test(f));
console.log(`上正式站的資料檔 ${data.length} 個:要核准紀錄 ${data.filter((f) => classify(f) === "protected").length}、不含臨床主張 ${data.filter((f) => classify(f) === "not_medical").length}、沒分類 ${data.filter((f) => !classify(f)).length}`);
for (const e of errors) console.log(`  ${e}`);
console.log(errors.length ? "FAIL" : "PASS");
process.exit(errors.length ? 1 : 0);
