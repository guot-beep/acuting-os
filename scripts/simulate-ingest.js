#!/usr/bin/env node
/**
 * simulate-ingest.js — 「引擎 0 擋下」之後的第二關:在拋棄式 worktree 假裝全部核准、真的寫入、
 * 重建產生檔,再跑 CI 用的正式驗證器,只列**比寫入前更糟**的項目。
 *
 *   node scripts/simulate-ingest.js <patch.json>... [--evidence <file>]... [--only-low] [--jobs 5] [--json <out>] [--keep]
 *
 * 寫入前的基準結果依「HEAD + 驗證器清單」快取在系統暫存目錄,同一個 HEAD 第二次起只跑寫入後那一半。
 * patch 依參數順序套用(有相依的前置包放前面)。--only-low 只假核准低風險條目。
 * 主工作目錄一個字都不會動:兩棵樹(before / after)都是本工具自己建的 detached worktree,跑完移除。
 * 這是資料品質檢查,不是核准:過了只代表「寫進去不會弄壞東西」,不代表醫學內容正確。
 */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const { execFileSync, spawn } = require("child_process");
const REPO = path.resolve(__dirname, "..");
const git = (a, cwd = REPO) => execFileSync("git", a, { cwd, encoding: "utf8", maxBuffer: 1 << 28 }).trim();

/** 只跑唯讀驗證器:test-*-negative 會改寫資料檔,兩棵樹各自獨立仍不需要。 */
function validatorsFrom(yml) {
  const cmds = [...yml.matchAll(/^\s*(?:- )?run:\s*(node scripts\/(?:validate-|check-validation-ratchet|test-safety-direction|test-withheld-depth|check-canon-no-loss)[^\n]*)$/gm)].map((m) => m[1].trim());
  const out = [...new Set(cmds)].filter((c) => !/ui-freeze|--self-test|[|&><$]/.test(c)); // --self-test 不讀資料,前後一定一樣
  if (!out.length) throw new Error("從 validate.yml 抽到 0 支驗證器 —— 解析壞了,不能當成全過");
  return out;
}
/** 從輸出抽出缺陷行(FAIL / BLOCK / ERROR 開頭或帶 ✗),比較「哪幾行是新的」。 */
function defectLines(text) {
  return new Set(text.split(/\r?\n/).map((s) => s.trim()).filter((s) => /^(?:FAIL|BLOCK\w*|ERROR|✗|×|❌|\[?(?:HARD|BLOCKING)\]?)\b|^\S*[✗×❌]/.test(s)));
}
function run(cmd, cwd) {
  return new Promise((res) => {
    const p = spawn(process.execPath, cmd.replace(/^node /, "").split(/\s+/), { cwd, windowsHide: true });
    let out = ""; const t = setTimeout(() => p.kill(), 180000);
    p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
    p.on("close", (code) => { clearTimeout(t); res({ code: code === null ? "timeout" : code, out }); });
  });
}
async function pool(jobs, n) { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; }

function compare(cmds, before, after) {
  const rows = [];
  cmds.forEach((c, i) => {
    const b = before[i], a = after[i], old = defectLines(b.out), seen = new Set(b.out.split(/\r?\n/).map((s) => s.trim()));
    const detail = a.out.split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !seen.has(s));
    const fresh = [...defectLines(a.out)].filter((l) => !old.has(l));
    if (a.code !== b.code && a.code !== 0) rows.push({ cmd: c, kind: "newly_failing", code: `${b.code}→${a.code}`, fresh, tail: a.out.trim().split("\n").slice(-6), detail });
    else if (a.code !== 0 && fresh.length) rows.push({ cmd: c, kind: "more_defects", code: String(a.code), fresh, tail: [], detail });
  });
  return rows;
}

async function main(argv) {
  const val = (f, d) => { const i = argv.indexOf(f); return i < 0 ? d : argv[i + 1]; };
  const takes = new Set(["--jobs", "--json", "--evidence"]);
  const evidence = argv.flatMap((a, i) => (a === "--evidence" ? [JSON.parse(fs.readFileSync(argv[i + 1], "utf8"))] : []));
  const patches = argv.filter((a, i) => !a.startsWith("--") && !takes.has(argv[i - 1])).map((p) => path.resolve(p));
  if (!patches.length) { console.error("usage: simulate-ingest.js <patch.json>... [--only-low] [--jobs 5] [--json <out>] [--keep]"); return 2; }
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "sim-ingest-")), trees = ["before", "after"].map((n) => path.join(base, n));
  const summary = { head: git(["rev-parse", "HEAD"]), patches: [], regressions: [] };
  try {
    for (const t of trees) git(["worktree", "add", "-q", "--detach", t, "HEAD"]);
    const KI = require("./knowledge-ingest.js");
    for (const f of patches) {
      const patch = JSON.parse(fs.readFileSync(f, "utf8")), store = new KI.Store(trees[1]);
      for (const e of evidence) store.addEvidence(e.ledger, e.rows);
      const pre = KI.evaluate(store, patch, { byItem: {} });
      if (pre.fatal.length) { summary.patches.push({ file: path.basename(f), fatal: pre.fatal }); continue; }
      const byItem = {};
      patch.items.forEach((it, i) => {
        if (argv.includes("--only-low") && pre.results[i].risk !== "low") return;
        byItem[it.item_id] = { architecture: "approved", ting: "approved", sol: "approved", clinical_safety: "approved", content_sha: KI.contentSha(it) };
      });
      const res = KI.applyPatch(store, patch, { byItem });
      const reasons = {}; for (const r of res.results) if (r.status !== "ready") for (const x of r.reasons) { const k = x.split(":")[0]; reasons[k] = (reasons[k] || 0) + 1; }
      summary.patches.push({ file: path.basename(f), items: patch.items.length, written: res.entries.filter((e) => e.op !== "evidence_row").length, not_written: reasons });
    }
    for (const t of trees) execFileSync(process.execPath, ["scripts/build-data.js"], { cwd: t, stdio: "ignore" });
    const cmds = validatorsFrom(fs.readFileSync(path.join(REPO, ".github/workflows/validate.yml"), "utf8"));
    const key = require("crypto").createHash("sha256").update(summary.head + JSON.stringify(cmds)).digest("hex").slice(0, 16);
    const cache = path.join(os.tmpdir(), `sim-ingest-baseline-${key}.json`);
    let before = null;
    try { before = JSON.parse(fs.readFileSync(cache, "utf8")); } catch { /* 第一次 */ }
    const todo = before ? [trees[1]] : [...trees].reverse();
    const all = await pool(todo.flatMap((t) => cmds.map((c) => () => run(c, t))), Number(val("--jobs", 5)));
    const after = all.slice(0, cmds.length);
    if (!before) { before = all.slice(cmds.length); if (!before.some((x) => x.code === "timeout")) fs.writeFileSync(cache, JSON.stringify(before)); }
    summary.validators = cmds.length; summary.red_before = before.filter((x) => x.code !== 0).length; summary.red_after = after.filter((x) => x.code !== 0).length;
    summary.regressions = compare(cmds, before, after);
  } finally {
    if (!argv.includes("--keep")) { for (const t of trees) try { git(["worktree", "remove", "--force", t]); } catch { /* 沒建成 */ } fs.rmSync(base, { recursive: true, force: true }); } else console.log("保留:" + base);
  }
  for (const p of summary.patches) console.log(p.fatal ? `${p.file}:格式錯誤 ${p.fatal[0]}` : `${p.file}:寫入 ${p.written}/${p.items}  ${JSON.stringify(p.not_written)}`);
  console.log(`驗證器 ${summary.validators} 支;紅燈 前 ${summary.red_before} → 後 ${summary.red_after};變糟 ${summary.regressions.length}`);
  for (const r of summary.regressions) { console.log(`\n[${r.kind} ${r.code}] ${r.cmd} — 新缺陷行 ${r.fresh.length}`); for (const l of (r.fresh.length ? r.fresh : r.tail).slice(0, 8)) console.log("   " + l.slice(0, 220)); }
  if (val("--json")) fs.writeFileSync(val("--json"), JSON.stringify(summary, null, 2) + "\n");
  return summary.regressions.length || summary.patches.some((p) => p.fatal) ? 1 : 0;
}
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e); process.exit(2); });
module.exports = { validatorsFrom, defectLines, compare };
