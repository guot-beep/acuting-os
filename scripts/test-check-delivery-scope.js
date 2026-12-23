#!/usr/bin/env node
/**
 * test-check-delivery-scope.js — check-delivery-scope 的判準真值表
 *
 * 每條都是「這樣的交付該被判成什麼」。前半是該放行的(不准誤報 ——
 * 誤報會讓人開始忽略紅燈),後半是故意弄壞的(必須抓到)。
 * 純函式測試,不碰 git,CI 上 shallow clone 也能跑。
 */
"use strict";
const { classify, overlaps, laneOf, matchAny } = require("./check-delivery-scope.js");

let pass = 0, fail = 0;
function t(name, cond) {
  if (cond) { pass++; } else { fail++; console.log("FAIL " + name); }
}
const M = (path, add = 10, del = 0, status = "M") => ({ path, status, add, del });
const levels = (r) => r.findings.map((f) => f.level + ":" + f.path).sort().join(" | ");
const hardOf = (r) => r.findings.filter((f) => f.level === "HARD").map((f) => f.path);
const softOf = (r) => r.findings.filter((f) => f.level === "SOFT").map((f) => f.path);

// --- glob 基本
t("glob ** 跨層", matchAny("data/herbs/a/b.json", ["data/herbs/**"]));
t("glob * 不跨層", !matchAny("js/a/b.js", ["js/*.js"]));
t("glob js/clinical-*.js", matchAny("js/clinical-brief-ui.js", ["js/clinical-*.js"]));
t("glob 字面點號不當萬用", !matchAny("appXjs", ["app.js"]));
t("laneOf 帶 origin/", laneOf("origin/codex/x") === "codex");
t("laneOf 未知", laneOf("feature/x") === null);

// --- 該放行(不准誤報)
t("antigravity 只寫藥理資料 + 生成檔 + handoff → 乾淨",
  classify("antigravity/pharm-b01", [M("data/pharmacology/drugs.json", 300, 2), M("data/generated/knowledge.js", 900, 800), M("docs/AI_TEAM_HANDOFF.md", 20, 0), M("PROJECT_LOG.md", 5, 0)]).findings.length === 0);
t("codex 改 UI → 乾淨",
  classify("codex/ocean", [M("app.js"), M("styles.css"), M("js/preshift-ui.js"), M("index.html")]).findings.length === 0);
t("codex 改 js/clinical-brief-ui.js → SOFT 不是 HARD",
  (() => { const r = classify("codex/brief", [M("js/clinical-brief-ui.js")]); return hardOf(r).length === 0 && softOf(r).length === 1; })());
t("codex 碰 data/pharmacology → SOFT(藥理接手不可誤報成 HARD)",
  hardOf(classify("codex/pharm-recall", [M("data/pharmacology/drugs.json")])).length === 0);
t("claude 改 app.js / scripts / docs → 乾淨",
  classify("claude/x", [M("app.js"), M("scripts/validate-x.js"), M("docs/FOO.md")]).findings.length === 0);
t("claude 改 src/** → SOFT",
  levels(classify("claude/x", [M("src/clinical-handler.mjs")])) === "SOFT:src/clinical-handler.mjs");
t("PROJECT_LOG 純前置 N 0 → 不報",
  classify("codex/x", [M("PROJECT_LOG.md", 7, 0)]).findings.length === 0);
t("data/generated 整檔刪 → 不報(生成檔)",
  classify("antigravity/x", [M("data/generated/old.js", 0, 500, "D")]).findings.length === 0);
t("data json 小幅刪改(刪 ≤ 20) → 不報",
  classify("antigravity/x", [M("data/herbs/herbs.json", 5, 15)]).findings.length === 0);

// --- 故意弄壞(必須抓到)
t("antigravity 改 app.js → HARD", hardOf(classify("antigravity/x", [M("app.js")])).includes("app.js"));
t("antigravity 改 js/** → HARD", hardOf(classify("antigravity/x", [M("js/knowledge.js")])).length === 1);
t("antigravity 改 scripts/** → HARD", hardOf(classify("antigravity/x", [M("scripts/build-data.js")])).length === 1);
t("antigravity 改 .github → HARD", hardOf(classify("antigravity/x", [M(".github/workflows/validate.yml")])).length === 1);
t("codex 改 src/** → HARD", hardOf(classify("codex/x", [M("src/clinical-handler.mjs")])).length === 1);
t("codex 改 js/cloud-mirror.js → HARD", hardOf(classify("codex/x", [M("js/cloud-mirror.js")])).length === 1);
t("codex 改 wrangler.jsonc → HARD", hardOf(classify("codex/x", [M("wrangler.jsonc")])).length === 1);
t("任何線改 curriculum → HARD", hardOf(classify("claude/x", [M("curriculum/week1.md")])).length === 1);
t("任何線加 .dev.vars → HARD", hardOf(classify("claude/x", [M(".dev.vars", 3, 0, "A")])).length === 1);
t("任何線加 .wrangler → HARD", hardOf(classify("codex/x", [M(".wrangler/state/v3/d1/x.sqlite", null, null, "A")])).length === 1);
t("PROJECT_LOG 刪 1 行 → HARD(切尾巴)", hardOf(classify("claude/x", [M("PROJECT_LOG.md", 40, 1)])).includes("PROJECT_LOG.md"));
t("data/** 整檔刪 → HARD(硬刪)", hardOf(classify("claude/x", [M("data/herbs/herbs.json", 0, 900, "D")])).length === 1);
t("data json 刪 > 加 且 > 20 → SOFT(可能變短)",
  softOf(classify("antigravity/x", [M("data/herbs/herbs.json", 10, 400)])).includes("data/herbs/herbs.json"));
t("codex 碰病例資料夾 → HARD", hardOf(classify("codex/x", [M("data/clinical_cases/a.json")])).length === 1);
t("未知前綴 → 每檔 SOFT", softOf(classify("feature/x", [M("app.js"), M("data/herbs/a.json")])).length === 2);
t("antigravity 寫 data/staging(研究包) → 乾淨", classify("antigravity/p12", [M("data/staging/package12/manifest.json", 50, 0, "A")]).findings.length === 0);
t("antigravity 寫到非內容路徑 → SOFT", softOf(classify("antigravity/x", [M("docs/NOTES.md")])).includes("docs/NOTES.md"));

// --- overlap
const ov = overlaps({
  "codex/a": [M("app.js"), M("data/generated/k.js")],
  "claude/b": [M("app.js"), M("docs/x.md")],
  "antigravity/c": [M("data/generated/k.js")],
});
t("overlap 抓到 app.js 被兩條碰", ov.length === 1 && ov[0].path === "app.js" && ov[0].branches.length === 2);
t("overlap 忽略 data/generated", !ov.some((o) => o.path.startsWith("data/generated/")));

console.log(`test-check-delivery-scope: ${pass} pass / ${fail} fail`);
if (fail || pass === 0) process.exit(1);
