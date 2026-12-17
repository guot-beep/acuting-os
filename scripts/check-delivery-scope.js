#!/usr/bin/env node
/**
 * check-delivery-scope.js — 交付分支有沒有寫到不屬於它那條線的檔案
 *
 * 為什麼需要它(2026-12-16,Orchestrator v1):
 *   每條 AI 線做完會停在自己的 remote branch(claude/ codex/ antigravity/)。
 *   撿之前要回答三個問題:它有沒有越界寫檔?有沒有違反「只加深不刪除」?
 *   會不會跟別條待合分支或 main 撞?過去這三題都靠人眼看 diff,
 *   而 app.js 被內容線整份覆蓋、PROJECT_LOG 尾巴被切掉,都是「沒人看」時發生的。
 *
 * 判準來源:docs/AI_CONSTITUTION.md §一(檔案所有權)與 §二(紅線),
 *   加上 docs/AI_TEAM_HANDOFF.md §1 對 Codex 的分工。表在下面 LANES,
 *   憲法改了這裡要跟著改 —— 這支不是規則正本,只是把正本變成機器檢查。
 *
 * 等級:
 *   HARD = 紅線或明確禁止的路徑,不經 Ting 不能落地
 *   SOFT = 不是這條線平常的路徑,要在 handoff 看到理由才落地(不一定錯:
 *          例如 Codex 接手藥理資料、Codex 改 js/clinical-brief-ui.js 的畫面)
 *
 * 用法:
 *   node scripts/check-delivery-scope.js [--base origin/main] [--json] [--strict] <branch...>
 *   分支名稱可帶或不帶 "origin/"。--strict:有任何 HARD 時 exit 1。
 *   只讀:不 fetch、不合併、不改任何檔案(fetch 由呼叫者先做)。
 *   衝突檢查用 `git merge-tree --write-tree`,只算不寫工作樹。
 */
"use strict";

const { execFileSync } = require("child_process");

// ---------------------------------------------------------------------------
// 路徑比對:只支援本檔用到的 glob 子集(** / * / 字面)
function globToRegex(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      re += ".*";
      i++;
      if (glob[i + 1] === "/") i++;
    } else if (c === "*") {
      re += "[^/]*";
    } else if ("\\^$+?.()|{}[]".includes(c)) {
      re += "\\" + c;
    } else {
      re += c;
    }
  }
  return new RegExp("^" + re + "$");
}
function matchAny(path, globs) {
  return (globs || []).some((g) => globToRegex(g).test(path));
}

// ---------------------------------------------------------------------------
// 全線共通
const GLOBAL_HARD = [
  { globs: ["curriculum/**"], why: "curriculum/** 只有 Ting 能寫(憲法 §一)" },
  { globs: [".wrangler/**", "**/.wrangler/**"], why: "本機 wrangler 狀態(可能含病例 D1 副本)不准進 git" },
  { globs: ["**/.env", "**/.env.*", "**/.dev.vars", "**/.dev.vars.*"], why: "祕密檔不准進 git" },
];
// 所有線都可以寫的共用檔
const SHARED_OK = ["PROJECT_LOG.md", "docs/AI_TEAM_HANDOFF.md", "docs/CODEX_HANDOFF.md", "docs/ANTIGRAVITY_HANDOFF.md", "data/generated/**"];

const CONTENT_DATA = [
  "data/pathology/**",
  "data/config/pattern_alias_map.json",
  "data/acupoints/**",
  "data/herbs/**",
  "data/pharmacology/**",
  "data/sources/**",
];

const LANES = {
  claude: {
    // Claude 擁有程式與 docs;架構與儲存層要 Ting 核准 → SOFT 提醒
    allow: ["**"],
    hard: [],
    soft: [
      { globs: ["src/**", "wrangler*.jsonc", "wrangler*.json", "wrangler*.toml"], why: "儲存/認證/部署層:任務要寫明且 Ting 核准" },
      { globs: [".github/workflows/**"], why: "CI 定義:確認沒有降低任何閘門" },
      { globs: ["DECISIONS.md", "docs/BLUEPRINT.md", "docs/AI_CONSTITUTION.md"], why: "規則/架構正本:改它要 Ting" },
      { globs: ["data/clinical_cases/**"], why: "病例資料夾:確認沒有真病人資料" },
    ],
  },
  codex: {
    allow: ["app.js", "index.html", "styles.css", "js/**", "css/**", "assets/**", "img/**", "images/**", "fonts/**", "docs/**"],
    hard: [
      { globs: ["src/**"], why: "D1 / 儲存 / 認證邏輯不是 Codex 的範圍(HANDOFF §1)" },
      { globs: ["js/cloud-mirror.js"], why: "雲端同步與 PROTECTED_KEYS 保護不是 Codex 的範圍(HANDOFF §1)" },
      { globs: ["wrangler*.jsonc", "wrangler*.json", "wrangler*.toml"], why: "部署設定不是 Codex 的範圍" },
      { globs: ["data/clinical_cases/**"], why: "病例資料夾不是 Codex 的範圍" },
    ],
    soft: [
      { globs: ["js/clinical-*.js"], why: "臨床模組:只准改畫面,不准改資料結構/判準" },
      { globs: ["data/**"], why: "資料檔:要有接手紀錄(例:藥理線)" },
      { globs: ["scripts/**"], why: "腳本:新增測試可以,改既有驗證器的判準不行" },
      { globs: [".github/**"], why: "CI 定義:確認沒有降低任何閘門" },
    ],
  },
  antigravity: {
    allow: CONTENT_DATA.concat(["data/staging/**", "data/audits/**", "docs/research_packs/**"]),
    hard: [
      { globs: ["app.js", "index.html", "styles.css", "js/**", "css/**"], why: "內容任務永遠不改 UI(憲法 §一)" },
      { globs: ["scripts/**"], why: "內容任務永遠不改 scripts(憲法 §一)" },
      { globs: ["src/**", ".github/**", "wrangler*.jsonc", "wrangler*.json", "wrangler*.toml"], why: "程式/CI/部署不是內容線的範圍" },
      { globs: ["data/clinical_cases/**"], why: "病例資料夾不是內容線的範圍" },
    ],
    soft: [],
  },
};

function laneOf(branch) {
  const b = branch.replace(/^origin\//, "");
  const p = b.split("/")[0];
  return LANES[p] ? p : null;
}

/**
 * 純函式:給一條分支的變更清單,回傳 findings。
 * files: [{ path, status: 'A'|'M'|'D'|'R..', add: number|null, del: number|null }]
 */
function classify(branch, files) {
  const lane = laneOf(branch);
  const findings = [];
  const push = (level, path, why) => findings.push({ level, path, why });
  for (const f of files) {
    const p = f.path;
    const g = GLOBAL_HARD.find((r) => matchAny(p, r.globs));
    if (g) { push("HARD", p, g.why); continue; }

    // PROJECT_LOG 只准前置(numstat 必須 N 0)
    if (p === "PROJECT_LOG.md" && (f.del || 0) > 0) {
      push("HARD", p, `PROJECT_LOG 有 ${f.del} 行被刪 —— 只准在最上方新增(正確 numstat 是 N 0)`);
      continue;
    }
    // 不硬刪記錄
    if (/^D/.test(f.status) && p.startsWith("data/") && !p.startsWith("data/generated/")) {
      push("HARD", p, "data/** 整檔被刪 —— 退役用 review_status:\"deprecated\",不硬刪(紅線 2)");
      continue;
    }
    // 只加深不刪除:大量刪行
    if (p.startsWith("data/") && !p.startsWith("data/generated/") && p.endsWith(".json")
        && f.del != null && f.add != null && f.del > f.add && f.del > 20) {
      push("SOFT", p, `刪 ${f.del} 行 > 加 ${f.add} 行 —— 確認沒有欄位變短或被清空(紅線 3)`);
    }

    if (matchAny(p, SHARED_OK)) continue;
    if (!lane) { push("SOFT", p, `未知的線(分支前綴不是 ${Object.keys(LANES).join("/")}),每個檔都要人看`); continue; }
    const L = LANES[lane];
    const h = L.hard.find((r) => matchAny(p, r.globs));
    if (h) { push("HARD", p, h.why); continue; }
    const s = L.soft.find((r) => matchAny(p, r.globs));
    if (s) { push("SOFT", p, s.why); continue; }
    if (!matchAny(p, L.allow)) push("SOFT", p, `不在 ${lane} 線平常的路徑裡`);
  }
  return { branch, lane, findings };
}

/** 純函式:多條分支碰同一檔 */
function overlaps(perBranchFiles) {
  const byPath = new Map();
  for (const [branch, files] of Object.entries(perBranchFiles)) {
    for (const f of files) {
      if (f.path.startsWith("data/generated/")) continue; // 生成檔一定撞,重建即可
      if (!byPath.has(f.path)) byPath.set(f.path, []);
      byPath.get(f.path).push(branch);
    }
  }
  return [...byPath.entries()].filter(([, bs]) => bs.length > 1).map(([path, branches]) => ({ path, branches }));
}

// ---------------------------------------------------------------------------
// git 層(只讀)
function git(args, opts = {}) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], ...opts });
}
function resolveRef(b) {
  for (const cand of [b, "origin/" + b.replace(/^origin\//, "")]) {
    try { git(["rev-parse", "--verify", "--quiet", cand + "^{commit}"]); return cand; } catch (_) { /* next */ }
  }
  return null;
}
function changedFiles(base, ref) {
  const mb = git(["merge-base", base, ref]).trim();
  const status = git(["diff", "--name-status", "-M", mb, ref]).trim().split("\n").filter(Boolean);
  const num = git(["diff", "--numstat", "-M", mb, ref]).trim().split("\n").filter(Boolean);
  const nm = new Map();
  for (const line of num) {
    const [a, d, ...rest] = line.split("\t");
    let path = rest.join("\t");
    const arrow = path.match(/\{.*=> (.*)\}/) || path.match(/=> (.*)$/);
    if (arrow) path = path.replace(/\{[^}]*=> ([^}]*)\}/, "$1").replace(/^.* => /, "");
    nm.set(path, { add: a === "-" ? null : +a, del: d === "-" ? null : +d });
  }
  return {
    mergeBase: mb,
    files: status.map((line) => {
      const parts = line.split("\t");
      const st = parts[0];
      const path = parts[parts.length - 1];
      const n = nm.get(path) || { add: null, del: null };
      return { path, status: st, add: n.add, del: n.del };
    }),
  };
}
function conflictsWith(base, ref) {
  try {
    git(["merge-tree", "--write-tree", "--name-only", "--no-messages", base, ref]);
    return { conflict: false, files: [] };
  } catch (e) {
    if (e.status === 1) {
      const out = String(e.stdout || "").trim().split("\n");
      return { conflict: true, files: out.slice(1).filter(Boolean) };
    }
    return { conflict: null, error: String(e.stderr || e.message).split("\n")[0] };
  }
}

function main(argv) {
  const args = argv.slice(2);
  const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args.splice(i, 2)[1] : d; };
  const base = opt("--base", "origin/main");
  const asJson = args.includes("--json");
  const strict = args.includes("--strict");
  const branches = args.filter((a) => !a.startsWith("--"));
  if (!branches.length) {
    console.error("用法:node scripts/check-delivery-scope.js [--base origin/main] [--json] [--strict] <branch...>");
    process.exit(2);
  }
  if (!resolveRef(base)) { console.error(`找不到 base ${base}(先 git fetch)`); process.exit(2); }

  const results = [];
  const perBranchFiles = {};
  let extracted = 0;
  for (const b of branches) {
    const ref = resolveRef(b);
    if (!ref) { results.push({ branch: b, error: "找不到這條分支(先 git fetch --prune)" }); continue; }
    let merged = false;
    try { git(["merge-base", "--is-ancestor", ref, base]); merged = true; } catch (_) { /* 未併入 */ }
    if (merged) { results.push({ branch: b, merged: true, head: git(["rev-parse", "--short", ref]).trim() }); continue; }
    const { mergeBase, files } = changedFiles(base, ref);
    extracted += files.length;
    perBranchFiles[b] = files;
    const r = classify(b, files);
    r.head = git(["rev-parse", "--short", ref]).trim();
    r.mergeBase = mergeBase.slice(0, 8);
    r.fileCount = files.length;
    r.mergeWithBase = conflictsWith(base, ref);
    // HARD 的檔如果只被合併 commit 碰過,多半是交付者自己解衝突時帶進來的版本 —— 照樣擋,但講清楚來源
    for (const f of r.findings) {
      if (f.level !== "HARD") continue;
      const own = git(["log", "--no-merges", "--format=%h", base + ".." + ref, "--", f.path]).trim();
      if (!own) f.why += "(只出現在合併 commit 的衝突解法裡:落地會把 main 上這個檔換成它解出來的版本)";
    }
    results.push(r);
  }
  const ov = overlaps(perBranchFiles);
  const hard = results.reduce((n, r) => n + (r.findings || []).filter((f) => f.level === "HARD").length, 0);

  if (asJson) {
    console.log(JSON.stringify({ base, results, overlaps: ov, hard }, null, 2));
  } else {
    console.log(`base = ${base}`);
    for (const r of results) {
      if (r.error) { console.log(`\n✗ ${r.branch}: ${r.error}`); continue; }
      if (r.merged) { console.log(`\n= ${r.branch} @ ${r.head}  已併入 base,不用撿`); continue; }
      const h = r.findings.filter((f) => f.level === "HARD");
      const s = r.findings.filter((f) => f.level === "SOFT");
      const m = r.mergeWithBase;
      const mtxt = m.conflict === false ? "可乾淨合併" : m.conflict ? `與 base 衝突 ${m.files.length} 檔` : `無法判斷(${m.error})`;
      console.log(`\n${h.length ? "✗" : s.length ? "△" : "✓"} ${r.branch} @ ${r.head}  線=${r.lane || "未知"}  ${r.fileCount} 檔  HARD ${h.length} / SOFT ${s.length}  ${mtxt}`);
      for (const f of h) console.log(`    HARD ${f.path} — ${f.why}`);
      for (const f of s.slice(0, 15)) console.log(`    SOFT ${f.path} — ${f.why}`);
      if (s.length > 15) console.log(`    … 另 ${s.length - 15} 條 SOFT(--json 看全部)`);
      if (m.conflict) for (const p of m.files.slice(0, 10)) console.log(`    衝突 ${p}`);
    }
    if (ov.length) {
      console.log(`\n多條分支碰同一檔(一次只整合一條,整合完驗證再下一條):`);
      for (const o of ov) console.log(`    ${o.path} ← ${o.branches.join(", ")}`);
    }
  }
  // 反空跑:有分支卻一個變更檔都抽不到,而且不是每條都找不到 → 可疑,當成工具錯誤
  if (results.some((r) => !r.error && !r.merged) && extracted === 0) {
    console.error("所有分支相對 base 都抽到 0 個變更檔 —— 可能是 base 錯了或分支已合併;不當成通過。");
    process.exit(2);
  }
  if (strict && hard > 0) process.exit(1);
}

module.exports = { classify, overlaps, laneOf, globToRegex, matchAny, LANES };
if (require.main === module) main(process.argv);
