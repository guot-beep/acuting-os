#!/usr/bin/env node
/* check-added-patient-codes.js — 推 main 之前在本機跑:這次新增的內容裡有沒有真病人的代號 / 編號 / 標題。
 *
 * 為什麼(2026-12-02):寫範例、提示文字、測試時很容易順手用到真的代號,而這個 repo 是公開的。
 * CI 的「no patient data in git」不可能認得真代號 —— 名單不能放進公開 repo(三個字母的代號,雜湊也一下就猜得出來)。
 * 所以名單只在執行時從 Ting 電腦上的病例匯出檔讀,這支程式本身不含任何真資料,CI 上沒有匯出檔就不跑。
 *
 * 只看「相對 origin/main 新增的行」與還沒推的 commit 訊息:不需要白名單(白名單本身就會洩漏哪些是真代號)。
 * 命中只印位置和遮罩過的值;一般縮寫剛好撞名(例如解剖縮寫)由人判斷,確認不是病人再用 --ok 放行。
 *
 * 用法:node scripts/check-added-patient-codes.js [--ok] [--dir <匯出檔資料夾>]   有命中 → exit 1 */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const argDir = process.argv.indexOf("--dir");
const DIR = argDir > 0 ? process.argv[argDir + 1] : path.join(os.homedir(), "Downloads");
const short = new Set(), long = new Set();
const put = (v) => { const t = String(v || "").trim(); if (/^[A-Z]{3,5}$/.test(t)) short.add(t); else if (t.length >= 5) long.add(t); };
const grab = (o) => {
  if (!o || typeof o !== "object") return;
  if (Array.isArray(o)) { o.forEach(grab); return; }
  for (const [k, v] of Object.entries(o)) {
    if (k === "displayCode" || k === "patientCode") put(v);
    else if (k === "formerPatientCodes" && Array.isArray(v)) v.forEach(put);
    else if (k === "caseTitle" && typeof v === "string") { if (v.trim().length >= 14) long.add(v.trim()); }
    else grab(v);
  }
};
let files = 0;
const read = (p) => { try { if (fs.statSync(p).size < 3e7) { grab(JSON.parse(fs.readFileSync(p, "utf8"))); files++; } } catch (_) { /* 不是 JSON 就略過 */ } };
let names = []; try { names = fs.readdirSync(DIR, { withFileTypes: true }); } catch (_) { /* 沒有這個資料夾 */ }
for (const e of names) {
  const p = path.join(DIR, e.name);
  if (e.isFile() && /^acuting.*\.json$/i.test(e.name)) read(p);
  else if (e.isDirectory() && /^acuting/i.test(e.name)) for (const f of fs.readdirSync(p)) if (/\.json$/i.test(f)) read(path.join(p, f));
}
if (!files || !(short.size + long.size)) { console.log(`SKIP — ${DIR} 裡沒有病例匯出檔,沒有名單可比(CI 上是正常的;在 Ting 的電腦上看到這行代表沒檢查到)。`); process.exit(0); }

const git = (...a) => cp.execFileSync("git", a, { encoding: "utf8", maxBuffer: 1e9 });
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (set) => (set.size ? new RegExp("(?<![A-Za-z0-9_])(" + [...set].map(esc).join("|") + ")(?![A-Za-z0-9_])", "g") : null);
const reS = word(short), reL = word(long);
const hits = [];
const scan = (where, line, allowShort) => {
  for (const re of [allowShort ? reS : null, reL]) if (re) for (const m of line.matchAll(re)) hits.push(`${where}  ${m[1][0]}${"*".repeat(Math.min(8, m[1].length - 1))}`);
};
let file = "", no = 0;
// 新檔案還沒 git add 也要看到:先把未追蹤的檔當成整份都是新增
for (const f of git("ls-files", "--others", "--exclude-standard").split("\n").filter(Boolean)) {
  try { fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => scan(`${f}:${i + 1}`, l, !/^(data|curriculum)\//.test(f))); } catch (_) { /* 二進位 */ }
}
for (const l of git("diff", "--unified=0", "origin/main", "--").split("\n")) {
  if (l.startsWith("+++ ")) { file = l.slice(6); continue; }
  const h = l.match(/^@@ -\S+ \+(\d+)/); if (h) { no = Number(h[1]); continue; }
  if (l.startsWith("+")) { scan(`${file}:${no}`, l.slice(1), !/^(data|curriculum)\//.test(file)); no++; }
}
git("log", "origin/main..HEAD", "--format=%h%n%B").split("\n").forEach((l) => scan("commit 訊息", l, true));
console.log(`比對了 ${files} 份本機匯出檔(代號 ${short.size}、編號與標題 ${long.size});新增內容命中 ${hits.length} 處`);
for (const h of hits.slice(0, 40)) console.log("  ⛔ " + h);
if (hits.length && !process.argv.includes("--ok")) { console.log("FAIL — 換成虛構代號再推。確定只是一般縮寫剛好撞名,才加 --ok。"); process.exit(1); }
console.log("PASS");
