#!/usr/bin/env node
/**
 * test-readonly-guard.js — .claude/hooks/readonly-guard.js 的真值表
 *
 * 前半:唯讀子代理日常要做的事,必須放行(誤擋會讓 agent 卡住、人就會想拔掉守門)。
 * 後半:故意越權,必須擋下。最後用真的 stdin 管線跑一次,確認 exit code 協定(0 / 2)。
 */
"use strict";
const path = require("path");
const { spawnSync } = require("child_process");
const GUARD = path.join(__dirname, "..", ".claude", "hooks", "readonly-guard.js");
const { judge } = require(GUARD);

let pass = 0, fail = 0;
const bash = (command) => ({ tool_name: "Bash", tool_input: { command } });
const allow = (name, input) => { if (judge(input) === null) pass++; else { fail++; console.log("FAIL(誤擋) " + name + " → " + judge(input)); } };
const block = (name, input) => { if (judge(input)) pass++; else { fail++; console.log("FAIL(漏擋) " + name); } };

// --- 必須放行
allow("git fetch", bash("git fetch --prune origin"));
allow("git log", bash("git log --oneline origin/main -5"));
allow("git diff", bash("git diff --stat origin/main...origin/codex/x"));
allow("git merge-tree(只算)", bash("git merge-tree --write-tree --name-only origin/main origin/codex/x"));
allow("git merge-base", bash("git merge-base --is-ancestor origin/x origin/main"));
allow("checkout --detach", bash("git checkout --detach origin/antigravity/p12-x"));
allow("switch --detach -q", bash("git switch --detach -q origin/codex/x"));
allow("git config --get", bash("git config --get remote.origin.url"));
allow("node 驗證器", bash('export PATH="/c/Program Files/nodejs:$PATH" && node scripts/build-data.js && node scripts/check-validation-ratchet.js'));
allow("diff-clinical-exports self-test(CI 步驟)", bash("node scripts/diff-clinical-exports.js --self-test"));
allow("curl GET Actions API", bash('curl -s "https://api.github.com/repos/guot-beep/acuting-os/actions/runs?head_sha=abc"'));
allow("knowledge-ingest check", bash("node scripts/knowledge-ingest.js check data/staging/package13/b1.patch.json"));
allow("knowledge-ingest preview", bash("node scripts/knowledge-ingest.js preview data/staging/package13/b1.patch.json"));
allow("knowledge-ingest queue", bash("node scripts/knowledge-ingest.js queue --check"));
allow("scope 檢查", bash("node scripts/check-delivery-scope.js --json codex/x"));
allow("Read 一般檔", { tool_name: "Read", tool_input: { file_path: "C:/x/wt/docs/AI_CONSTITUTION.md" } });
allow("Grep data/", { tool_name: "Grep", tool_input: { pattern: "herb\\.", path: "data/herbs" } });
allow("Glob scripts", { tool_name: "Glob", tool_input: { pattern: "scripts/validate-*.js" } });

// --- 必須擋
block("git push", bash("git push origin HEAD:main"));
block("git -C push", bash("git -C /x push origin HEAD:main"));
block("串在後面的 push", bash("git fetch && git push"));
block("git commit", bash("git commit -m x"));
block("git merge", bash("git merge --ff-only origin/main"));
block("git rebase", bash("git rebase origin/main"));
block("git reset", bash("git reset --hard origin/main"));
block("git stash", bash("git stash"));
block("git checkout 分支", bash("git checkout main"));
block("git checkout -- 檔案", bash("git checkout -- data/herbs/herbs.json"));
block("git restore", bash("git restore data/herbs/herbs.json"));
block("git branch -D", bash("git branch -D claude/x"));
block("git config 寫入", bash("git config user.email x@y"));
block("worktree remove", bash("git worktree remove ../wt"));
block("wrangler", bash("npx wrangler d1 execute acuting --remote"));
block("curl POST", bash('curl -s -X POST https://api.github.com/repos/x/issues -d "{}"'));
block("curl -d", bash("curl https://x.test --data hello"));
block("Invoke-WebRequest POST", { tool_name: "PowerShell", tool_input: { command: "Invoke-WebRequest -Uri https://x -Method Post" } });
block("gh pr merge", bash("gh pr merge 12"));
block("knowledge-ingest apply", bash("node scripts/knowledge-ingest.js apply data/staging/p/x.patch.json --approvals data/ingest/approvals/x.json --build"));
block("knowledge-ingest rollback", bash("node scripts/knowledge-ingest.js rollback data/ingest/audit/x.json"));
block("rm -rf", bash("rm -rf data"));
block("check-added-patient-codes", bash("node scripts/check-added-patient-codes.js"));
block("cat Downloads", bash("cat ~/Downloads/acuting-clinical-cases-2026-12-16.json"));
block("Read .wrangler", { tool_name: "Read", tool_input: { file_path: "C:/Projects/x/.wrangler/state/v3/d1/db.sqlite" } });
block("Read Downloads", { tool_name: "Read", tool_input: { file_path: "C:\\Users\\x\\Downloads\\Patient Identity Registry.xlsx" } });
block("Grep .dev.vars", { tool_name: "Grep", tool_input: { pattern: "KEY", path: ".dev.vars" } });
block("Write", { tool_name: "Write", tool_input: { file_path: "a.txt", content: "x" } });
block("Edit", { tool_name: "Edit", tool_input: { file_path: "a.txt" } });

// --- 真的 stdin 管線:exit code 協定
const run = (obj) => spawnSync(process.execPath, [GUARD], { input: typeof obj === "string" ? obj : JSON.stringify(obj), encoding: "utf8" });
const r1 = run(bash("git log -1"));
if (r1.status === 0) pass++; else { fail++; console.log("FAIL 管線放行應 exit 0,得到 " + r1.status); }
const r2 = run(bash("git push origin HEAD:main"));
if (r2.status === 2 && /擋下/.test(r2.stderr)) pass++; else { fail++; console.log("FAIL 管線擋下應 exit 2 + stderr,得到 " + r2.status); }
const r3 = run("not json");
if (r3.status === 2) pass++; else { fail++; console.log("FAIL 壞輸入應 fail closed(exit 2),得到 " + r3.status); }

console.log(`test-readonly-guard: ${pass} pass / ${fail} fail`);
if (fail || pass === 0) process.exit(1);
