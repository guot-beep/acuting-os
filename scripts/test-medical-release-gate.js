#!/usr/bin/env node
/**
 * test-medical-release-gate.js — 證明 ARCH-P1-11 守門該紅時會紅。在暫存目錄自建拋棄式 repo,不碰真實工作樹。
 * 用法:node scripts/test-medical-release-gate.js
 */
"use strict";
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const GATE = path.join(__dirname, "validate-medical-release-gate.js");
const HERBS = "data/herbs/herb_canon_shortlist.json", XWALK = "data/config/integrative_flag_crosswalk.json";
const T = fs.mkdtempSync(path.join(os.tmpdir(), "mrg-"));
let pass = 0, fail = 0, n = 0;

const DRAFT = "黃耆提醒草稿(SOL 未答;待 Ting 核准,未上 main)";
const herbs = (o = {}) => ({ records: [{ id: "herb.test", name_zh: "測試藥", safety_flags: ["a"], cautions_zh: ["一"], ...o }] });
function repo() {
  const d = path.join(T, `r${n++}`); fs.mkdirSync(d, { recursive: true });
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.test", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", "-c", "core.hooksPath=/dev/null", ...a], { cwd: d, encoding: "utf8" }).trim();
  const write = (f, v) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), typeof v === "string" ? v : JSON.stringify(v, null, 2)); };
  const commit = (m) => { git("add", "-A"); git("commit", "-q", "-m", m); return git("rev-parse", "HEAD"); };
  git("init", "-q");
  write(HERBS, herbs()); write(XWALK, { drug_flags: { x: { name_zh: "舊" } }, risk_classes: [{ id: "c1", herb_flags: [] }] });
  const base = commit("base");
  const run = (args = ["--landing"], env = {}) => {
    const e = { ...process.env, GATE_ROOT: d, GATE_BASE: base, GITHUB_REF: "", GITHUB_BASE_REF: "", ...env };
    const r = spawnSync(process.execPath, [GATE, ...args], { env: e, encoding: "utf8" });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  return { git, write, commit, run, base };
}
function check(name, r, code, re) {
  const ok = r.code === code && (!re || re.test(r.out));
  if (ok) pass++; else { fail++; console.log(`FAIL ${name}:exit ${r.code}\n${r.out}`); }
}
const release = (r, patch = {}) => {
  const j = JSON.parse(r.run(["--draft-release", "t"]).out.replace(/^[^{]*/, ""));
  j.basis = { ting: { quote: "核准", at: "2026-01-01T00:00Z", where: "測試" }, sol: { state: "approved", ref: "verdict.md" } };
  return Object.assign(j, patch);
};
const ingest = (value, ap) => ({
  audit: { applied_at: "2026-01-01T00:00:00Z", entries: [{ item_id: "p.1", op: "correct", file: HERBS, record_id: "herb.test", path: "safety_flags", before: ["a"], after: value }] },
  approval: { approvals: { "p.1": ap } },
});
const OK = { ting: "approved", sol: "approved", clinical_safety: "approved" };
const withIngest = (dataValue, auditValue, ap) => {
  const r = repo(), g = ingest(auditValue, ap);
  r.write(HERBS, herbs({ safety_flags: dataValue })); r.write("data/ingest/audit/p.json", g.audit); r.write("data/ingest/approvals/p.json", g.approval);
  r.commit("入庫"); return r.run();
};

// 1 重演 999ae0f8:草稿標題 + 沒有紀錄
let r = repo(); r.write(HERBS, herbs({ safety_flags: ["a", "b"] })); r.commit(DRAFT);
check("草稿沒有紀錄 → 擋", r.run(), 1, /ERR_UNAPPROVED_MEDICAL_DRAFT_ON_MAIN[\s\S]*ERR_MISSING_APPROVAL_RECORD/);
check("同一份在分支上只報告", r.run([]), 0, /還不能推 main/);
check("GITHUB_REF=main 自動阻擋", r.run([], { GITHUB_REF: "refs/heads/main" }), 1);
check("PR 目標是 main 自動阻擋", r.run([], { GITHUB_BASE_REF: "main" }), 1);
// 2 經合併 commit 進來也抓得到
r = repo(); const trunk = r.git("rev-parse", "--abbrev-ref", "HEAD"); r.git("checkout", "-q", "-b", "f"); r.write(HERBS, herbs({ safety_flags: ["b"] })); r.commit(DRAFT);
r.git("checkout", "-q", trunk); r.write("x.txt", "x"); r.commit("別的"); r.git("merge", "-q", "--no-ff", "-m", "合併", "f");
check("草稿經合併進來 → 擋", r.run(), 1, /ERR_UNAPPROVED_MEDICAL_DRAFT_ON_MAIN/);
// 3 標題無害但內容沒核准
r = repo(); r.write(HERBS, herbs({ safety_flags: ["b"] })); r.commit("chore: update flags");
check("無害標題、沒有紀錄 → 擋", r.run(), 1, /herb\.test\.safety_flags/);
r = repo(); r.write(XWALK, { drug_flags: { x: { name_zh: "舊" } }, risk_classes: [{ id: "c1", herb_flags: ["q"] }] }); r.commit("chore");
check("只改對照表 → 擋", r.run(), 1, /c1\.herb_flags/);
r = repo(); r.write(HERBS, { records: [] }); r.commit("chore");
check("整筆刪除 → 擋", r.run(), 1, /herb\.test\.\*/);
r = repo(); const two = herbs(); two.records.push({ id: "herb.new", name_zh: "新" }); r.write(HERBS, two); r.commit("chore");
check("整筆新增 → 擋", r.run(), 1, /herb\.new\.\*/);
// 3b 2026-12-31 補的範圍:以前改這些檔不用紀錄就能上線
for (const [f, v, w, re] of [
  ["data/channels/channels_and_charts.json", [{ code: "LU", needling: "直刺" }], [{ code: "LU", needling: "深刺" }], /LU\.needling/],
  ["data/acupoints/embedded/meridian_lu.json", [{ code: "LU1", cautions: ["一"] }], [{ code: "LU1", cautions: [] }], /LU1\.cautions/],
  ["data/auricular/embedded/auricular_points.json", [{ code: "HX1", functions: ["a"] }], [{ code: "HX1", functions: ["b"] }], /HX1\.functions/],
  ["data/scalp/scalp_points_full.json", [{ code: "MS1", location: "a" }], [{ code: "MS1", location: "b" }], /MS1\.location/],
  ["data/herbs/herb_pairs.json", { pairs: [{ id: "pair.x", caution_zh: "a" }] }, { pairs: [{ id: "pair.x", caution_zh: "" }] }, /pair\.x\.caution_zh/],
  ["data/quality/formula_hdi_review.json", { entries: { a: { render_eligible: false } } }, { entries: { a: { render_eligible: true } } }, /#entries\.value/],
]) {
  const q = repo(); q.write(f, v); const from = q.commit("舊值"); q.write(f, w); q.commit("chore");
  check(`只改 ${f} → 擋`, q.run(["--landing"], { GATE_BASE: from }), 1, re);
}
r = repo(); r.git("mv", HERBS, "data/herbs/renamed.json"); r.commit("chore: rename");
check("正式檔改名躲開 → 擋", r.run(), 1, /herb\.test\.\*/);
// 4 入庫稽核 + 核准檔
check("入庫且核准、值一致 → 過", withIngest(["a", "b"], ["a", "b"], OK), 0, /PASS/);
check("核准後又改值 → 擋", withIngest(["a", "b", "c"], ["a", "b"], OK), 1);
check("Ting 未核准 → 擋", withIngest(["b"], ["b"], { ...OK, ting: "pending" }), 1);
check("SOL 未核准的安全欄 → 擋", withIngest(["b"], ["b"], { ...OK, sol: "pending" }), 1);
// 5 放行紀錄
r = repo(); r.write(HERBS, herbs({ safety_flags: ["b"] })); r.commit(DRAFT);
const good = release(r); r.write("data/ingest/releases/t.json", good); r.commit("放行紀錄");
check("放行紀錄齊全、點名草稿 → 過", r.run(), 0, /PASS/);
r.write(HERBS, herbs({ safety_flags: ["b", "偷加"] })); r.commit("再改");
check("放行後又改值 → 擋", r.run(), 1, /safety_flags/);
for (const [name, mut] of [
  ["Ting 原話留白", (j) => { j.basis.ting.quote = ""; }],
  ["SOL 狀態留白", (j) => { j.basis.sol = { state: "" }; }],
  ["SOL 沒審又沒附 Ting 接受的原話", (j) => { j.basis.sol = { state: "not_reviewed" }; }],
  ["沒點名草稿 commit", (j) => { j.commits = []; }],
]) {
  const q = repo(); q.write(HERBS, herbs({ safety_flags: ["b"] })); q.commit(DRAFT);
  const j = release(q); mut(j); q.write("data/ingest/releases/t.json", j); q.commit("放行紀錄");
  check(`${name} → 擋`, q.run(), 1);
}
// 6 不該擋的
r = repo(); r.write("data/staging/x/y.patch.json", {}); r.write("README.md", "x"); r.commit("研究稿(REVIEW_ONLY)");
check("只動 staging 的草稿 → 過", r.run(), 0, /PASS/);
// 7 看不到範圍不准放行
r = repo(); check("基準不存在 → FAIL", r.run(["--landing"], { GATE_BASE: "deadbeef" }), 1, /ERR_NO_RANGE/);
check("單一 commit、沒有基準 → FAIL", r.run(["--landing"], { GATE_BASE: "" }), 1, /ERR_NO_RANGE/);

try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* 暫存檔,留著無妨 */ }
console.log(`test-medical-release-gate: ${pass} PASS / ${fail} FAIL`);
process.exit(fail || pass < 20 ? 1 : 0);
