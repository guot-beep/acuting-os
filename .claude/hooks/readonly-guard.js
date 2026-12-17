#!/usr/bin/env node
/**
 * readonly-guard.js — AcuTing 唯讀子代理的 PreToolUse 守門
 *
 * 掛在 .claude/agents/acuting-*.md 的 frontmatter hooks 上。
 * 為什麼不能只靠 permissionMode:主 session 開 auto 模式時,子代理的
 * permissionMode 會被忽略(Claude Code 文件明寫),所以唯讀要靠這支。
 *
 * 擋三類:
 *   1. 改變 git 狀態或遠端的指令(push/commit/merge/rebase/reset/checkout…)
 *      例外:`git checkout --detach <ref>` / `git switch --detach <ref>` —— auditor 在
 *      自己的隔離 worktree 裡切到待審分支要用,不寫任何分支。
 *   2. 部署與對外寫入(wrangler、curl/Invoke-WebRequest 的 POST/PUT/PATCH/DELETE、gh 寫入)
 *   3. 病例與病人識別資料的路徑(.wrangler 本機 D1、Downloads 的名冊與匯出、私有病例層)
 *
 * 不擋:在自己 worktree 裡跑 node 驗證器(它們會寫 data/generated,那是隔離 worktree 的事)。
 * 這支不是沙箱,是「不小心」的護欄;真正的寫入權只在主 session。
 *
 * 協定:stdin 收 hook JSON,exit 2 + stderr = 擋下並把理由回給模型;exit 0 = 放行。
 */
"use strict";

const PHI_PATH = [
  /(^|[\\/])\.wrangler([\\/]|$)/i,
  /(^|[\\/])downloads([\\/]|$)/i,
  /patient[ _-]?identity/i,
  /acuting-(clinical|cases|preshift|import-receipt)[-\w]*\.json/i, // app 匯出檔的檔名
  /check-added-patient-codes/i, // 它會讀 Downloads 的病例匯出,只准主 session 在落地前跑
  /(^|[\\/])data[\\/]clinical_cases[\\/]private/i,
  /(^|[\\/])\.dev\.vars/i,
  /(^|[\\/])\.env(\.|$)/i,
];

const BASH_RULES = [
  { re: /\bgit\s+(-C\s+\S+\s+)?(push|commit|merge|rebase|reset|cherry-pick|revert|am|apply|stash|clean|tag|branch\s+-[dDmM]|update-ref|filter-branch|replace)(?![\w-])/i, why: "改變 git 歷史或遠端" },
  { re: /\bgit\s+(-C\s+\S+\s+)?worktree\s+(remove|prune|move)\b/i, why: "移除 worktree" },
  { re: /\bgit\s+(-C\s+\S+\s+)?config\b(?!\s+(--get|-l|--list))/i, why: "改 git 設定" },
  { re: /\bwrangler\b/i, why: "部署 / D1(子代理不准碰)" },
  { re: /\bcurl\b[^|;&]*\s(-X|--request)\s*(POST|PUT|PATCH|DELETE)\b/i, why: "對外寫入請求" },
  { re: /\bcurl\b[^|;&]*\s(-d|--data|--data-\w+|-F|--form)\b/i, why: "對外送資料" },
  { re: /Invoke-(WebRequest|RestMethod)[^|;]*-Method\s+(Post|Put|Patch|Delete)/i, why: "對外寫入請求" },
  { re: /\bgh\s+(pr\s+(merge|create|close|edit|comment|review)|issue\s+(create|close|edit|comment)|api\s+[^|;&]*(-X|--method)\s*(POST|PUT|PATCH|DELETE)|release|repo\s+(delete|edit))/i, why: "GitHub 寫入" },
  { re: /knowledge-ingest(\.js)?\s+(apply|rollback|lift)\b/i, why: "knowledge-ingest 寫入類指令(只准 check / preview / discover / queue)" },
  { re: /\b(rm|del|rmdir|Remove-Item)\b\s+[^|;&]*-(r|rf|fr|Recurse)\b/i, why: "遞迴刪除" },
];

function checkoutAllowed(cmd) {
  // 允許:git checkout --detach <ref> / git switch --detach <ref>(可帶 -q)
  return /\bgit\s+(-C\s+\S+\s+)?(checkout|switch)\s+(-q\s+)?--detach\s+(-q\s+)?[\w./@^~-]+\s*$/i.test(cmd.trim());
}

function judge(input) {
  const tool = input.tool_name || "";
  const ti = input.tool_input || {};
  if (tool === "Bash" || tool === "PowerShell") {
    const cmd = String(ti.command || "");
    // 逐段檢查(&& ; | 串起來的每一段都要過)
    const parts = cmd.split(/&&|\|\||;|\n/).map((s) => s.trim()).filter(Boolean);
    for (const p of parts) {
      if (/\bgit\s+(-C\s+\S+\s+)?(checkout|switch|restore)\b/i.test(p) && !checkoutAllowed(p)) {
        return "git checkout/switch/restore 只准用 `--detach <ref>`(在自己的隔離 worktree 裡看分支),不准切換或還原分支/檔案";
      }
      for (const r of BASH_RULES) if (r.re.test(p)) return `${r.why}:\`${p.slice(0, 120)}\``;
    }
    for (const re of PHI_PATH) if (re.test(cmd)) return "指令碰到病例 / 病人識別資料的路徑(子代理不准讀)";
    return null;
  }
  if (["Read", "Grep", "Glob", "NotebookRead"].includes(tool)) {
    const paths = [ti.file_path, ti.path, ti.pattern, ti.notebook_path].filter(Boolean).map(String);
    for (const p of paths) for (const re of PHI_PATH) if (re.test(p)) return `讀取病例 / 病人識別資料路徑:${p}`;
    return null;
  }
  if (["Edit", "Write", "NotebookEdit", "MultiEdit"].includes(tool)) {
    return "這是唯讀子代理,不准改檔;把要改的內容寫在回報裡交給主 session";
  }
  return null;
}

module.exports = { judge };

if (require.main === module) {
  let buf = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (c) => (buf += c));
  process.stdin.on("end", () => {
    let input;
    try { input = JSON.parse(buf || "{}"); } catch (e) {
      // 讀不懂就擋 —— fail closed
      process.stderr.write("readonly-guard: hook 輸入不是 JSON,保守擋下\n");
      process.exit(2);
    }
    const why = judge(input);
    if (why) {
      process.stderr.write(`[AcuTing 唯讀守門] 擋下:${why}\n`);
      process.exit(2);
    }
    process.exit(0);
  });
}
