#!/usr/bin/env node
/**
 * build-integration-queue.js — 由 data/ingest/review_queue.json 產生 docs/INTEGRATION_QUEUE.md
 *
 * 正本只有 review_queue.json(審核狀態 + 每包的 integration 區塊)。這支只把它排成一張給人看的表,
 * 不存第二份狀態。Ting 2026-12-25 裁定要一份統一整合佇列。
 *
 * 用法: node scripts/build-integration-queue.js          寫檔
 *       node scripts/build-integration-queue.js --check  只檢查有沒有過期、相依順序有沒有顛倒
 */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "docs/INTEGRATION_QUEUE.md");
const q = JSON.parse(fs.readFileSync(path.join(ROOT, "data/ingest/review_queue.json"), "utf8"));

const errs = [];
const byId = new Map(q.packages.map((p) => [p.package_id, p]));
const state = (p) => p.integration_readiness === "integrated" ? "INTEGRATED" : p.superseded_by ? "SUPERSEDED" : p.integration.state;
for (const p of q.packages) {
  if (!p.integration) { errs.push(`${p.package_id}: 沒有 integration 區塊`); continue; }
  const s = state(p), i = p.integration;
  if (!["INTEGRATED", "SUPERSEDED", "QUEUED", "BLOCKED", "RESEARCH_ONLY", "AWAITING_DELIVERY"].includes(s)) errs.push(`${p.package_id}: state「${s}」不認得`);
  if (["QUEUED", "BLOCKED"].includes(s) && !Number.isInteger(i.order)) errs.push(`${p.package_id}: 要有 order`);
  for (const d of i.depends_on || []) {
    const dep = byId.get(d);
    if (!dep) errs.push(`${p.package_id}: 相依 ${d} 不在佇列`);
    else if (dep.integration && Number.isInteger(dep.integration.order) && Number.isInteger(i.order) && dep.integration.order >= i.order) errs.push(`${p.package_id}: 順序在相依的 ${d} 之前`);
  }
}
if (errs.length) { console.error("FAIL integration queue:\n  " + errs.join("\n  ")); process.exit(1); }

const cell = (v) => String(v || "—").replace(/\|/g, "/").replace(/\n/g, " ");
const row = (a) => `| ${a.map(cell).join(" | ")} |`;
const ref = (p) => (p.integration && p.integration.source) || `\`${p.branch || "—"}\` @ \`${p.head_sha || (p.integration_commits || [])[0] || "未推送"}\``;
const active = q.packages.filter((p) => ["QUEUED", "BLOCKED"].includes(state(p))).sort((a, b) => a.integration.order - b.integration.order);
const pick = (s) => q.packages.filter((p) => state(p) === s);
const L = [
  "# 統一整合佇列",
  "",
  "> 由 `node scripts/build-integration-queue.js` 產生,不要手改;正本是 `data/ingest/review_queue.json`。",
  `> 對照 main \`${q.main_sha}\`,更新 ${q.updated_at}。唯一正式整合負責人:Claude Code(Ting 2026-12-25 裁定)。`,
  "> **排進佇列不等於核准。** 每一條仍要逐條核准(`data/ingest/approvals/`)才入庫;治理授權不是臨床內容核准。",
  "",
  `共 ${q.packages.length} 包:待整合 ${active.length}、等交件 ${pick("AWAITING_DELIVERY").length}、已入庫 ${pick("INTEGRATED").length}、已取代 ${pick("SUPERSEDED").length}、研究文件 ${pick("RESEARCH_ONLY").length}。`
    + `待核准 ${q.totals.needs_approval} 條、閘門擋下 ${q.totals.blocked} 條、退件 ${q.totals.returned_by_review} 條、可直接入庫 ${q.totals.ready} 條。`,
  "",
  "## 合併順序",
  "",
  "| 順序 | package | 分支 @ SHA | SOL / 臨床安全 / 架構 | 相依 | 會寫的正式檔 | 待核准 | 現在卡在 |",
  "|---|---|---|---|---|---|---|---|",
  ...active.map((p) => row([p.integration.order, `\`${p.package_id}\``, ref(p), `${p.sol_review} / ${p.clinical_safety} / ${p.architecture_review}`,
    (p.integration.depends_on || []).map((d) => `\`${d}\``).join("、"), (p.integration.owns || []).map((f) => `\`${f}\``).join("、"),
    (p.gate && p.gate.needs_approval) || 0, p.integration.next])),
  "",
  "## 等交件",
  "",
  "| package | 分支 | 允許的檔案 | 說明 |",
  "|---|---|---|---|",
  ...pick("AWAITING_DELIVERY").map((p) => row([`\`${p.package_id}\``, `\`${p.branch}\``, (p.integration.owns || []).map((f) => `\`${f}\``).join("、"), p.integration.next])),
  "",
  "## 欄位衝突",
  "",
  ...q.integration_conflicts.map((c) => `- **${c.packages.join(" × ")}**:${c.finding} → ${c.resolution}`),
  "",
  "## SUPERSEDED(不要再套、不要再併)",
  "",
  "| 舊版 | 被誰取代 |",
  "|---|---|",
  ...pick("SUPERSEDED").map((p) => row([`\`${p.package_id}\` ${ref(p)}`, p.superseded_by])),
  ...q.superseded_candidates.map((c) => row([c.what, c.superseded_by])),
  "",
  "## 已入庫(不要重複合併)",
  "",
  ...pick("INTEGRATED").map((p) => `- \`${p.package_id}\`:${p.integration_commits.map((c) => `\`${c}\``).join("、")}`),
  ...q.already_integrated.map((c) => `- ${c}`),
  "",
  "## 不在佇列裡的分支",
  "",
  ...q.branches_outside_queue.map((c) => `- ${c}`),
  "",
  "## 研究文件(沒有可入庫的 patch)",
  "",
  pick("RESEARCH_ONLY").map((p) => `\`${p.package_id}\``).join("、"),
  "",
].join("\n");

if (process.argv.includes("--check")) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") : "";
  if (cur !== L) { console.error("FAIL docs/INTEGRATION_QUEUE.md 過期:跑 node scripts/build-integration-queue.js"); process.exit(1); }
  console.log(`PASS integration queue: ${q.packages.length} 包,待整合 ${active.length}`);
} else {
  fs.writeFileSync(OUT, L);
  console.log(`寫入 docs/INTEGRATION_QUEUE.md:${q.packages.length} 包,待整合 ${active.length}`);
}
