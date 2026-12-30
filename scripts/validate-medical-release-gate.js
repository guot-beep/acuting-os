#!/usr/bin/env node
/**
 * validate-medical-release-gate.js — ARCH-P1-11:正式醫學資料的變動,每一處都要對得到核准紀錄。
 *
 * 起因(2026-12-29):四筆交互提醒 commit(999ae0f8、56edaee3、5fa9610a、981779c2)標題寫「待 Ting 核准,
 * 未上 main」卻在 main 上。Ting 其實在對話裡放行了,但 repo 裡沒有任何紀錄,稽核的人只能判成未核准外流。
 * CI 當時沒有一支檢查會問「這個值是誰核准的」。
 *
 * 規則(範圍 = base..HEAD):
 *   R1 每個變動的 record.field,要由本範圍新增的下列其中一種紀錄涵蓋,而且值要一致:
 *      a. 入庫稽核 data/ingest/audit/*.json,對應核准檔 data/ingest/approvals/ 裡 ting = approved
 *         (安全欄位:核准檔有寫 sol / clinical_safety 的話也要 approved);
 *      b. 放行紀錄 data/ingest/releases/*.json(不走 knowledge-ingest 的改動用這個)。
 *   R2 標題帶草稿記號(待 Ting 核准、未上 main、SOL 未答、REVIEW_ONLY…)又動到正式醫學檔的 commit,
 *      要被某份放行紀錄的 commits 點名。只動 staging 的草稿不算。
 *   R3 放行紀錄本身要寫齊:Ting 原話、時間、地點;SOL 沒審過要明寫 not_reviewed 並附 Ting 接受的原話。
 *
 * 模式:落到 main 時(GITHUB_REF 是 main、PR 目標是 main、或 --landing)違規 exit 1;
 *       其他分支只報告 —— 草稿本來就該能推分支。推 main 前先在本機跑 --landing。
 * 看不到範圍一律 FAIL,不裝作沒事。
 *
 * 這支擋不住的:紀錄可以被寫假;push main 後才跑,正式站可能已經更新。要真的擋在前面,得由 Ting 在
 * GitHub 開 main 分支保護。
 *
 * 用法:
 *   node scripts/validate-medical-release-gate.js              報告(main 上自動變成阻擋)
 *   node scripts/validate-medical-release-gate.js --landing    推 main 前用
 *   node scripts/validate-medical-release-gate.js --draft-release <名稱>   印出放行紀錄草稿,核准欄留白
 *   GATE_BASE=<sha> 覆寫比對基準
 */
"use strict";
const { execFileSync } = require("child_process");
const crypto = require("crypto");
const path = require("path");
const { COLLECTIONS, SAFETY_FIELD_RE, SAFETY_COLLECTIONS } = require("./lib/knowledge-collections.js");

const ROOT = process.env.GATE_ROOT || path.resolve(__dirname, "..");
const ARGV = process.argv.slice(2);
const BLOCKING = ARGV.includes("--landing") || process.env.GITHUB_REF === "refs/heads/main" || process.env.GITHUB_BASE_REF === "main";
const DRAFT_NAME = ARGV.includes("--draft-release") ? ARGV[ARGV.indexOf("--draft-release") + 1] : null;

const EXTRA_FILES = [
  "data/config/integrative_flag_crosswalk.json",   // 決定交互提醒跳不跳
  "data/config/safety_flag_vocabulary.json",
  "data/config/avs_advice_library.json",           // 印給病人
  "data/pathology/red_flag_patterns.json",
];
const PROTECTED = new Set([...Object.values(COLLECTIONS).map((c) => c.file), ...EXTRA_FILES]);
const SAFETY_FILES = new Set([...EXTRA_FILES, ...[...SAFETY_COLLECTIONS].map((n) => COLLECTIONS[n].file)]);
const DRAFT_RE = /待\s*Ting\s*核准|等\s*Ting\s*核准|Ting\s*尚未核准|未上\s*main|SOL\s*(?:還沒|未)答|REVIEW_ONLY|未入庫|尚不可上線|未核准/i;
const EXTRA_SAFETY_RE = /clinical_flags|risk_classes/i;   // 藥卡旗標:欄名沒有 safety 字樣,但決定提醒跳不跳
const META_KEYS = new Set(["updated_at", "generated_at", "updated", "last_updated", "count", "total"]);

const git = (...a) => execFileSync("git", a, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 29, stdio: ["ignore", "pipe", "pipe"] });
const rev = (r) => { try { return git("rev-parse", "--verify", `${r}^{commit}`).trim(); } catch { return null; } };
const show = (r, f) => { try { return git("show", `${r}:${f}`); } catch { return null; } };
const canon = (v) => v === undefined ? "∅" : JSON.stringify(v, (k, x) =>
  x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((q) => [q, x[q]])) : x);
const sha = (v) => crypto.createHash("sha256").update(canon(v)).digest("hex").slice(0, 16);
const filled = (v) => typeof v === "string" && v.trim().length > 0;

function pickBase() {
  if (process.env.GATE_BASE && !/^0+$/.test(process.env.GATE_BASE)) return rev(process.env.GATE_BASE);
  const main = rev("origin/main"), head = rev("HEAD");
  if (main) {
    let mb = null; try { mb = git("merge-base", main, head).trim(); } catch { /* 沒有共同祖先 */ }
    if (mb && mb !== head) return mb;
  }
  return rev("HEAD~1");
}

/** 一份 JSON → Map(record_id → 物件)。沒有 id 的頂層內容各自當成一筆「#鍵名」,不會漏看。 */
function recordsOf(text) {
  const out = new Map();
  if (text === null) return out;
  const j = JSON.parse(text);
  const idOf = (r) => r && typeof r === "object" && (r.id || r.code || r.canonical_id);
  const put = (rows, label) => {
    rows.forEach((r, i) => {
      let id = idOf(r) || `#${label}[${i}]`;
      if (out.has(id)) id = `${id}@${label}[${i}]`;        // 重複 id 不准後蓋前
      out.set(id, r && typeof r === "object" ? r : { value: r });
    });
  };
  if (Array.isArray(j)) { put(j, "root"); return out; }
  for (const [k, v] of Object.entries(j)) {
    if (META_KEYS.has(k)) continue;
    if (Array.isArray(v) && v.some(idOf)) put(v, k);
    else out.set(`#${k}`, { value: v });
  }
  return out;
}

const steps = (p) => String(p).replace(/\[(\w+)\]/g, ".$1").split(".").filter(Boolean);
function setAt(rec, p, value) {
  const s = steps(p); let o = rec;
  for (let i = 0; i < s.length - 1; i++) {
    if (o[s[i]] === undefined || o[s[i]] === null) o[s[i]] = /^\d+$/.test(s[i + 1]) ? [] : {};
    o = o[s[i]];
  }
  if (value === undefined) delete o[s[s.length - 1]]; else o[s[s.length - 1]] = value;
}

function main() {
  const base = pickBase(), head = rev("HEAD");
  console.log("正式醫學資料放行守門(ARCH-P1-11)\n");
  if (!base || !head) {
    console.log("FAIL ERR_NO_RANGE:找不到比對基準,不知道這次改了什麼(淺 checkout?)。");
    return 1;
  }
  const changed = git("diff", "--name-only", `${base}..${head}`).split("\n").filter(Boolean);
  const files = changed.filter((f) => PROTECTED.has(f));
  const added = git("diff", "--name-only", "--diff-filter=A", `${base}..${head}`).split("\n").filter(Boolean);
  const errors = [];

  // ── 放行紀錄(R3) ──
  const releases = [];
  for (const f of added.filter((x) => /^data\/ingest\/releases\/[^/]+\.json$/.test(x))) {
    let r; try { r = JSON.parse(show(head, f)); } catch { errors.push(`ERR_RELEASE_INVALID ${f}:不是合法 JSON`); continue; }
    const t = (r.basis && r.basis.ting) || {}, s = (r.basis && r.basis.sol) || {}, bad = [];
    if (r.contract !== "acuting-medical-release-v1") bad.push("contract");
    for (const k of ["quote", "at", "where"]) if (!filled(t[k])) bad.push(`basis.ting.${k}`);
    if (s.state === "approved") { if (!filled(s.ref)) bad.push("basis.sol.ref"); }
    else if (s.state === "not_reviewed") { if (!filled(s.ting_accepts_quote)) bad.push("basis.sol.ting_accepts_quote"); }
    else bad.push("basis.sol.state(approved 或 not_reviewed)");
    if (!Array.isArray(r.items) || !r.items.length) bad.push("items");
    if (bad.length) { errors.push(`ERR_RELEASE_INCOMPLETE ${f}:缺 ${bad.join("、")}`); continue; }
    releases.push(r);
  }
  const relKey = (file, id, field, h) => `${file}\u0000${id}\u0000${field}\u0000${h}`;
  const released = new Set(releases.flatMap((r) => r.items.map((i) => relKey(i.file, i.record_id, i.field, i.after_sha))));

  // ── 入庫稽核 × 核准檔 ──
  const approvals = {};
  for (const f of git("ls-tree", "-r", "--name-only", head, "data/ingest/approvals/").split("\n").filter((x) => x.endsWith(".json")))
    if (added.includes(f) || changed.includes(f)) Object.assign(approvals, JSON.parse(show(head, f)).approvals || {});
  const audits = new Map();                               // file+record → entries(依時間)
  for (const f of added.filter((x) => /^data\/ingest\/audit\/[^/]+\.json$/.test(x)).sort()) {
    const a = JSON.parse(show(head, f));
    for (const e of a.entries || []) {
      const k = `${e.file}\u0000${e.record_id}`;
      if (!audits.has(k)) audits.set(k, []);
      audits.get(k).push({ ...e, at: a.applied_at || "" });
    }
  }
  const approvedFor = (e, safety) => {
    const a = approvals[e.item_id];
    if (!a || a.ting !== "approved") return false;
    return !safety || ["sol", "clinical_safety"].every((g) => a[g] === undefined || a[g] === "approved");
  };

  // ── R1 逐欄位 ──
  const uncovered = [];
  let nFields = 0;
  for (const file of files) {
    const before = recordsOf(show(base, file)), after = recordsOf(show(head, file));
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      const b = before.get(id), a = after.get(id);
      if (canon(b) === canon(a)) continue;
      const entries = (audits.get(`${file}\u0000${id}`) || []).sort((x, y) => (x.at < y.at ? -1 : 1));
      const whole = (e) => !e.path || e.op === "add_record";
      const fields = !b || !a ? ["*"] : [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => canon(b[k]) !== canon(a[k]));
      for (const field of fields) {
        nFields++;
        const safety = SAFETY_FILES.has(file) || field === "*" || SAFETY_FIELD_RE.test(field) || EXTRA_SAFETY_RE.test(field);
        const value = field === "*" ? a : a[field];
        if (released.has(relKey(file, id, field, sha(value)))) continue;
        // 把核准過的值依序套回 base,套完要跟 HEAD 一模一樣才算涵蓋
        let sim = field === "*" ? b && JSON.parse(JSON.stringify(b)) : JSON.parse(JSON.stringify({ [field]: b[field] }));
        for (const e of entries.filter((x) => approvedFor(x, safety))) {
          if (whole(e)) sim = field === "*" ? JSON.parse(JSON.stringify(e.after ?? null)) || undefined : { [field]: (e.after || {})[field] };
          else if (field === "*" || steps(e.path)[0] === field) setAt(sim = sim || {}, e.path, e.after === null && e.op === "remove" ? undefined : e.after);
        }
        if (canon(field === "*" ? sim : sim[field]) === canon(value)) continue;
        uncovered.push({ file, record_id: id, field, after_sha: sha(value), safety });
      }
    }
  }

  // ── R2 草稿標題 ──
  const named = releases.flatMap((r) => r.commits || []).filter((c) => /^[0-9a-f]{7,40}$/.test(c));
  const drafts = [];
  if (files.length) {
    for (const row of git("log", "--no-merges", "--format=%H%x09%s", `${base}..${head}`, "--", ...PROTECTED).split("\n").filter(Boolean)) {
      const [h, s] = row.split("\t");
      if (DRAFT_RE.test(s) && !named.some((c) => h.startsWith(c))) drafts.push({ h, s });
    }
  }

  if (DRAFT_NAME) {
    console.log(JSON.stringify({
      contract: "acuting-medical-release-v1", name: DRAFT_NAME,
      basis: { ting: { quote: "", at: "", where: "" }, sol: { state: "", ref: "", ting_accepts_quote: "" } },
      commits: drafts.map((d) => d.h.slice(0, 12)),
      items: uncovered.map(({ safety, ...i }) => i),
    }, null, 2));
    return 0;
  }

  for (const d of drafts) errors.push(`ERR_UNAPPROVED_MEDICAL_DRAFT_ON_MAIN ${d.h.slice(0, 8)}:${d.s.slice(0, 90)}`);
  const by = {};
  for (const u of uncovered) (by[u.file] = by[u.file] || []).push(u);
  for (const [f, us] of Object.entries(by)) {
    errors.push(`ERR_MISSING_APPROVAL_RECORD ${f}:${us.length} 處沒有核准紀錄(安全欄 ${us.filter((u) => u.safety).length})— `
      + us.slice(0, 6).map((u) => `${u.record_id}.${u.field}`).join("、") + (us.length > 6 ? "…" : ""));
  }
  console.log(`  範圍        ${base.slice(0, 8)}..${head.slice(0, 8)}`);
  console.log(`  正式醫學檔  ${files.length} 個,變動 ${nFields} 處,有核准紀錄 ${nFields - uncovered.length}/${nFields}`);
  console.log(`  草稿標題    ${drafts.length} 筆沒有放行紀錄`);
  console.log(`  模式        ${BLOCKING ? "阻擋(落 main)" : "報告(分支)"}\n`);
  if (!errors.length) { console.log("PASS"); return 0; }
  for (const e of errors) console.log(`  ${e}`);
  if (BLOCKING) { console.log("\nFAIL:補齊核准紀錄再推 main。紀錄只能照 Ting 的原話寫,不准代簽。"); return 1; }
  console.log("\n還不能推 main(分支上只提醒)。");
  return 0;
}
process.exit(main());
