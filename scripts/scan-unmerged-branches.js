#!/usr/bin/env node
/**
 * scan-unmerged-branches.js — 哪些分支還有東西沒進 main,各自是什麼狀況。
 *
 * 2026-08-12 起的例行檢查。這個 repo 同時有好幾條線,每條做完停在自己的遠端分支上等人撿;
 * 當天就有紅旗修正擱了 11 小時沒人發現。commit 不等於送達。
 *
 * 2026-12-29 擴充(架構整改 C):對照正式佇列 data/ingest/review_queue.json,把每個分支分成一類,Ting 不必自己追 SHA。
 *   queued             在佇列裡,SHA 一致
 *   queue_sha_behind   在佇列裡,但分支又往前走了 → 佇列要更新
 *   superseded         佇列已寫明被取代
 *   landed_elsewhere   每個 commit 的標題 main 都有(改基底重推後已上線的舊推送)→ 標題相同不是內容相同,清理前要再比
 *   contained          整條都在另一個還沒併的分支裡 → 看那一條就好
 *   stale              不在佇列,而且超過 --stale-days 天沒動
 *   unregistered       不在佇列,最近還在動 → 要有人認領
 * 另外列出「同一個程式檔被兩條以上的近期分支改到」,那是要先協調的地方。
 * 這裡只分類、不下結論:stale 不等於可以刪,SHA 在佇列裡也不等於核准。
 *
 * 用法: node scripts/scan-unmerged-branches.js [--base origin/main] [--stale-days 14] [--max-age-days N] [--json] [--self-test]
 * 只讀:不 fetch、不合併、不改任何東西;請先自行 `git fetch --prune`(不要加 --depth)。
 * exit 0 = 掃完了;exit 1 = 掃不到分支(抽 0 筆不當成「沒有東西」);exit 2 = self-test 失敗。
 */
"use strict";
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const git = (args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();

const same = (a, b) => !!a && !!b && (a.startsWith(b) || b.startsWith(a));
/** b = { name, sha, ageDays, contained };queue = review_queue.json。純函式。 */
function classify(b, queue, staleDays) {
  const mine = (queue.packages || []).filter((p) => p.branch === b.name);
  if (mine.length) {
    if (mine.every((p) => p.superseded_by)) return { kind: "superseded", note: "→ " + [...new Set(mine.map((p) => p.superseded_by))].join("、") };
    const note = mine.map((p) => p.package_id).join("、");
    return mine.some((p) => same(b.sha, p.head_sha)) ? { kind: "queued", note } : { kind: "queue_sha_behind", note: `${note}(佇列寫 ${mine.map((p) => p.head_sha || "沒有 SHA").join("、")})` };
  }
  if (b.landed) return { kind: "landed_elsewhere", note: "" };
  if (b.contained) return { kind: "contained", note: "" };
  return b.ageDays > staleDays ? { kind: "stale", note: "" } : { kind: "unregistered", note: "" };
}

if (process.argv.includes("--self-test")) {
  const q = { packages: [{ package_id: "p1", branch: "x/a", head_sha: "abc12345" }, { package_id: "p2", branch: "x/b", head_sha: "def", superseded_by: "p9" }] };
  const k = (over) => classify({ name: "x/z", sha: "ffff", ageDays: 1, contained: false, ...over }, q, 14).kind;
  const cases = [["queued", { name: "x/a", sha: "abc12345ff" }], ["queue_sha_behind", { name: "x/a", sha: "999" }], ["superseded", { name: "x/b" }], ["contained", { contained: true }], ["landed_elsewhere", { landed: true, ageDays: 90 }], ["queued", { name: "x/a", sha: "abc12345", landed: true }], ["stale", { ageDays: 15 }], ["unregistered", { ageDays: 14 }], ["queued", { name: "x/a", sha: "abc12345", ageDays: 90 }]];
  const bad = cases.filter(([want, over]) => k(over) !== want);
  bad.forEach(([want, over]) => console.error(`FAIL 應為 ${want},得到 ${k(over)}`, over));
  console.log(bad.length ? "FAIL" : `PASS — self-test ${cases.length} 條`);
  process.exit(bad.length ? 2 : 0);
}

const opt = (flag, dflt) => { const i = process.argv.indexOf(flag); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt; };
const BASE = opt("--base", "origin/main"), STALE = Number(opt("--stale-days", 14)), MAX_AGE = Number(opt("--max-age-days", 0));
const EXCLUDE = /^origin$|(^|\/)(HEAD|main)$|worktree-agent-/;   // 整合分支與 agent 的臨時分支不算
const CODE = /^(app\.js|index\.html|styles\.css|patient-education\.css|js\/|src\/)/;

const lines = git(["for-each-ref", `--format=%(refname:short)%09%(objectname)%09%(committerdate:unix)%09%(ahead-behind:${BASE})%09%(subject)`, "refs/remotes/origin"]).split("\n").filter(Boolean);
const all = lines.map((l) => { const [ref, sha, t, ab, ...subject] = l.split("\t"); const [ahead, behind] = ab.split(" ").map(Number); return { ref, name: ref.replace(/^origin\//, ""), sha, ageDays: (Date.now() / 1000 - t) / 86400, ahead, behind, subject: subject.join(" ") }; })
  .filter((b) => !EXCLUDE.test(b.ref) && b.ref !== BASE);
if (!all.length) { console.error("FAIL — 一個遠端分支都沒掃到(先 git fetch?)"); process.exit(1); }
let rows = all.filter((b) => b.ahead > 0);
if (rows.length) {
  const tips = new Set(git(["merge-base", "--independent", ...new Set(rows.map((b) => b.sha))]).split("\n"));   // 沒被別條包含的
  rows.forEach((b) => { b.contained = !tips.has(b.sha); });
}
const onBase = new Set(git(["log", "--format=%s", "--no-merges", "--since=60 days ago", BASE]).split("\n"));
for (const b of rows.filter((x) => x.ageDays <= 45)) {
  const mine = git(["log", "--format=%s", "--no-merges", `${BASE}..${b.ref}`]).split("\n").filter(Boolean);
  b.landed = mine.length > 0 && mine.every((x) => onBase.has(x));
}
const queue = JSON.parse(fs.readFileSync(path.join(ROOT, "data/ingest/review_queue.json"), "utf8"));
rows.forEach((b) => Object.assign(b, classify(b, queue, STALE)));
if (MAX_AGE) rows = rows.filter((b) => b.ageDays <= MAX_AGE);
rows.sort((a, b) => a.ageDays - b.ageDays);

const touched = new Map();
for (const b of rows.filter((x) => x.ageDays <= STALE && !["contained", "superseded", "landed_elsewhere"].includes(x.kind))) {
  for (const f of git(["diff", "--name-only", `${BASE}...${b.ref}`]).split("\n").filter((x) => CODE.test(x))) touched.set(f, [...(touched.get(f) || []), b.name]);
}
const overlaps = [...touched].filter(([, v]) => v.length > 1).sort((a, b) => b[1].length - a[1].length).map(([file, branches]) => ({ file, branches }));

if (process.argv.includes("--json")) console.log(JSON.stringify({ base: BASE, base_sha: git(["rev-parse", "--short=8", BASE]), scanned: all.length, rows: rows.map((b) => ({ branch: b.name, sha: b.sha.slice(0, 8), kind: b.kind, note: b.note, ahead: b.ahead, behind: b.behind, age_days: Math.floor(b.ageDays), subject: b.subject })), overlaps }, null, 2));
else {
  const LABEL = { queue_sha_behind: "佇列要更新(分支又往前走了)", unregistered: "不在佇列,最近還在動", queued: "在佇列裡", superseded: "已被取代", landed_elsewhere: "標題在 main 都有了(多半是改基底前的舊推送)", contained: "已包含在別的分支裡", stale: `不在佇列,超過 ${STALE} 天沒動` };
  console.log(`對照 ${BASE} @ ${git(["rev-parse", "--short=8", BASE])}:遠端 ${all.length} 條,${all.filter((b) => !b.ahead).length} 條已在裡面,${rows.length} 條還有沒併的 commit`);
  for (const [kind, label] of Object.entries(LABEL)) {
    const list = rows.filter((b) => b.kind === kind);
    console.log(`\n${label}:${list.length}`);
    if (!["contained", "stale", "landed_elsewhere"].includes(kind)) list.forEach((b) => console.log(`  ${b.name} @ ${b.sha.slice(0, 8)}  +${b.ahead}/-${b.behind}  ${b.note || b.subject.slice(0, 70)}`));
  }
  console.log(`\n同一個程式檔被兩條以上近期分支改到:${overlaps.length}`);
  overlaps.forEach((o) => console.log(`  ${o.file}:${o.branches.join("、")}`));
}
