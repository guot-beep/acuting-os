#!/usr/bin/env node
/**
 * validate-name-history.js — 名稱是屬性、代碼是鍵(D38 第 8 點;設計 §13.2)。
 *
 * 病名與藥名會改(PCOS → PMOS:Lancet 2026-05-12;ICD 預計 2028 年才換)。id 永遠不動(D1),
 * 舊名必須留在 `name_history`,「先搬再改」—— 不然改完名,課本、考題、舊病歷裡的舊名就搜不到了。
 *
 * 範圍:cond.*(data/pathology/condition_canon_shortlist.json)與 drug.*(data/pharmacology/drugs.json)。
 *
 *   NH1 name_history 存在但不是非空陣列
 *   NH2 一列沒有 name_en,或 status 不在 {former, preferred}
 *   NH3 一列沒有來源(source 要是 http(s) 網址或 pmid:<數字>;corroborating_sources 每個也一樣)
 *   NH4 from / until 有寫但不是 YYYY-MM-DD,或 from > until
 *   NH5 preferred 超過一列
 *   NH6 卡上的顯示名稱(name_en)不在 name_history 裡(比對時去掉結尾的「(縮寫)」、不分大小寫)
 *   NH7 bundle 裡的病症卡 aliases_en 沒有帶到歷史名稱(兩個搜尋入口只讀 aliases_en —— 搜不到 PMOS)
 *   NH8 跟 git 基準比,顯示名稱(name_en)改了,但舊名不在新的 name_history 裡 ←「先搬再改」的閘門
 *       基準:NAME_HISTORY_BASE(CI 傳 github.event.before)→ 領先 origin/main 用 merge-base → 否則 HEAD~1。
 *       都問不到 = FAIL(看不見不准報綠,同 validate-ui-freeze)。只差大小寫/空白的改動不算改名。
 *   NH0 抽到 0 張病症卡或 0 張藥卡(解析失敗,不准空跑通過)
 *
 * 用法:node scripts/validate-name-history.js [--self-test]
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const FILES = [
  { prefix: "cond.", file: "data/pathology/condition_canon_shortlist.json" },
  { prefix: "drug.", file: "data/pharmacology/drugs.json" },
];
const STATUS = new Set(["former", "preferred"]);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const okSource = (s) => typeof s === "string" && (/^https?:\/\/\S+$/.test(s) || /^pmid:\d+$/.test(s));
const norm = (s) => String(s || "").replace(/\s*\([^()]*\)\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase();
const recordsOf = (json) => (Array.isArray(json) ? json : (json && json.records)) || [];

/** 純函式:head/base 是 {id → record};bundleAliases 是 {id → aliases_en[]}(null = 不檢查)。 */
function check({ head, base, bundleAliases }) {
  const defects = [];
  for (const [id, r] of Object.entries(head)) {
    if (r.name_history === undefined) continue;
    const h = r.name_history;
    if (!Array.isArray(h) || !h.length) { defects.push(`NH1 ${id}: name_history 不是非空陣列`); continue; }
    let preferred = 0;
    h.forEach((e, i) => {
      const at = `${id} name_history[${i}]`;
      if (!e || typeof e !== "object") { defects.push(`NH2 ${at}: 不是物件`); return; }
      if (!String(e.name_en || "").trim()) defects.push(`NH2 ${at}: 沒有 name_en`);
      if (!STATUS.has(e.status)) defects.push(`NH2 ${at}: status「${e.status}」不在 former/preferred`);
      if (e.status === "preferred") preferred++;
      if (!okSource(e.source)) defects.push(`NH3 ${at}: 沒有可解析的來源(${JSON.stringify(e.source)})`);
      for (const s of e.corroborating_sources || []) if (!okSource(s)) defects.push(`NH3 ${at}: corroborating_sources 有不能解析的「${s}」`);
      for (const f of ["from", "until"]) if (e[f] !== undefined && !DATE.test(String(e[f]))) defects.push(`NH4 ${at}: ${f}「${e[f]}」不是 YYYY-MM-DD`);
      if (DATE.test(String(e.from)) && DATE.test(String(e.until)) && e.from > e.until) defects.push(`NH4 ${at}: from ${e.from} 晚於 until ${e.until}`);
    });
    if (preferred > 1) defects.push(`NH5 ${id}: preferred 有 ${preferred} 列`);
    const names = new Set(h.map((e) => norm(e && e.name_en)));
    if (!names.has(norm(r.name_en))) defects.push(`NH6 ${id}: 顯示名稱「${r.name_en}」不在 name_history 裡`);
    if (bundleAliases && id.startsWith("cond.")) {
      const al = new Set((bundleAliases[id] || []).map((a) => String(a).toLowerCase()));
      for (const e of h) {
        const n = String((e && e.name_en) || "").trim();
        if (n && n.toLowerCase() !== String(r.name_en || "").toLowerCase() && !al.has(n.toLowerCase()))
          defects.push(`NH7 ${id}: bundle 的 aliases_en 沒有「${n}」—— 搜尋找不到這個名字(重跑 build-data.js)`);
      }
    }
  }
  if (base) {
    for (const [id, old] of Object.entries(base)) {
      const now = head[id];
      if (!now || !old.name_en) continue;
      if (String(old.name_en).replace(/\s+/g, " ").trim().toLowerCase() === String(now.name_en || "").replace(/\s+/g, " ").trim().toLowerCase()) continue;
      const hist = new Set((Array.isArray(now.name_history) ? now.name_history : []).map((e) => norm(e && e.name_en)));
      if (!hist.has(norm(old.name_en))) defects.push(`NH8 ${id}: 顯示名稱從「${old.name_en}」改成「${now.name_en}」,但舊名沒有先搬進 name_history`);
    }
  }
  return defects;
}

const byId = (list) => Object.fromEntries(list.filter((r) => r && r.id).map((r) => [r.id, r]));

function git(args) { return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 * 1024 * 1024 }).trim(); }
function rev(r) { try { return git(["rev-parse", "--verify", `${r}^{commit}`]); } catch { return null; } }
function pickBase() {
  const env = process.env.NAME_HISTORY_BASE;
  if (env && !/^0+$/.test(env) && rev(env)) return { base: rev(env), why: "NAME_HISTORY_BASE(此次 push 之前的 tip)" };
  if (rev("origin/main")) {
    let mb = null; try { mb = git(["merge-base", "origin/main", "HEAD"]); } catch { /* 下面退 HEAD~1 */ }
    if (mb && mb !== rev("HEAD")) return { base: mb, why: "merge-base(origin/main, HEAD)" };
  }
  if (rev("HEAD~1")) return { base: rev("HEAD~1"), why: "HEAD~1" };
  return { base: null, why: "FREEZE 同款:NAME_HISTORY_BASE / origin/main / HEAD~1 都問不到" };
}

function selfTest() {
  const src = "https://pubmed.ncbi.nlm.nih.gov/1/";
  const rec = (name, hist) => ({ id: "cond.x", name_en: name, ...(hist === undefined ? {} : { name_history: hist }) });
  const former = (n, extra) => ({ name_en: n, status: "former", until: "2026-05-12", source: src, ...extra });
  const pref = (n, extra) => ({ name_en: n, status: "preferred", from: "2026-05-12", source: src, ...extra });
  const OK_H = [former("Old Name (ON)"), pref("New Name (NN)")];
  const B = (al) => ({ "cond.x": al });
  const cases = [
    ["no name_history, no rename -> pass", rec("A"), rec("A"), null, false],
    ["history ok, aliases carried -> pass", rec("Old Name", OK_H), null, B(["Old Name (ON)", "New Name (NN)"]), false],
    ["rename after moving old name into history -> pass", rec("New Name", OK_H), rec("Old Name"), null, false],
    ["case-only display change is not a rename -> pass", rec("old name"), rec("Old Name"), null, false],
    ["rename without history -> NH8", rec("New Name"), rec("Old Name"), null, true],
    ["rename, history lacks the old name -> NH8", rec("New Name", [pref("New Name")]), rec("Old Name"), null, true],
    ["empty name_history -> NH1", rec("A", []), null, null, true],
    ["bad status -> NH2", rec("Old Name", [former("Old Name", { status: "current" })]), null, null, true],
    ["entry without source -> NH3", rec("Old Name", [former("Old Name", { source: "" })]), null, null, true],
    ["source is prose, not a link -> NH3", rec("Old Name", [former("Old Name", { source: "Lancet 2026" })]), null, null, true],
    ["bad corroborating source -> NH3", rec("Old Name", [former("Old Name", { corroborating_sources: ["同上"] })]), null, null, true],
    ["malformed date -> NH4", rec("Old Name", [former("Old Name", { until: "May 2026" })]), null, null, true],
    ["two preferred -> NH5", rec("Old Name", [former("Old Name"), pref("N1"), pref("N2")]), null, null, true],
    ["display name missing from history -> NH6", rec("Something Else", OK_H), null, null, true],
    ["bundle aliases missing the new name -> NH7", rec("Old Name", OK_H), null, B(["Old Name (ON)"]), true],
  ];
  let bad = 0;
  for (const [name, head, base, aliases, wantFail] of cases) {
    const d = check({ head: byId([head]), base: base ? byId([base]) : null, bundleAliases: aliases });
    const ok = (d.length > 0) === wantFail;
    if (!ok) bad++;
    console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `  (got ${d.length ? "fail: " + d.join(" | ") : "pass"})`}`);
  }
  const neg = cases.filter((c) => c[4]).length;
  console.log(bad ? `SELF-TEST FAILED — ${bad}/${cases.length} cases wrong` : `self-test PASS — ${cases.length}/${cases.length} cases (${neg} negative controls, ${cases.length - neg} positive)`);
  process.exit(bad ? 1 : 0);
}

if (require.main === module) {
  if (process.argv.includes("--self-test")) selfTest();
  const head = {}, base = {};
  const counts = {};
  const { base: baseRev, why } = pickBase();
  let baseError = baseRev ? null : why;
  for (const { prefix, file } of FILES) {
    const list = recordsOf(JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"))).filter((r) => r && String(r.id || "").startsWith(prefix));
    counts[prefix] = list.length;
    Object.assign(head, byId(list));
    if (baseRev) {
      try { Object.assign(base, byId(recordsOf(JSON.parse(git(["show", `${baseRev}:${file}`]))).filter((r) => r && String(r.id || "").startsWith(prefix)))); }
      catch (err) { if (!/does not exist|exists on disk, but not in/.test(String(err.stderr || err.message))) baseError = `讀不到基準版的 ${file}:${String(err.message).split("\n")[0]}`; }
    }
  }
  // bundle(index.html 真正載入的 knowledge 片)—— 量 bundle,不量來源檔
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const shards = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1].split("?")[0]).filter((s) => s.startsWith("data/generated/knowledge"));
  const ctx = { window: {} }; ctx.globalThis = ctx.window; vm.createContext(ctx);
  for (const s of shards) vm.runInContext(fs.readFileSync(path.join(ROOT, s), "utf8"), ctx);
  const canon = recordsOf(ctx.window.ACUTING_KNOWLEDGE && ctx.window.ACUTING_KNOWLEDGE.conditionCanon);
  const bundleAliases = Object.fromEntries(canon.map((r) => [r.id, r.aliases_en || []]));

  const withHistory = Object.values(head).filter((r) => r.name_history !== undefined).map((r) => r.id);
  console.log(`名稱歷史:病症卡 ${counts["cond."]} 張、藥卡 ${counts["drug."]} 張;有 name_history 的 ${withHistory.length} 張(${withHistory.join(", ") || "無"})`);
  console.log(`比對基準:${baseRev ? `${baseRev.slice(0, 8)}  ${why}` : "(無法決定)"}`);
  const defects = [];
  if (!counts["cond."] || !counts["drug."] || !canon.length) defects.push(`NH0 抽到 病症卡 ${counts["cond."]} / 藥卡 ${counts["drug."]} / bundle 病症卡 ${canon.length} —— 解析失敗,不是 0 缺陷`);
  if (baseError) defects.push(`NH8 算不出「這次改了哪些名字」(${baseError})—— 看不見不准報綠;CI 要 fetch-depth: 0 或傳 NAME_HISTORY_BASE`);
  defects.push(...check({ head, base: baseRev && !baseError ? base : null, bundleAliases }));
  if (defects.length) { for (const d of defects) console.log(`FAIL ${d}`); process.exit(1); }
  console.log(`PASS — ${withHistory.length} 張卡的名稱歷史形狀、來源、搜尋別名都對;相對基準沒有「改名沒先搬舊名」。`);
}

module.exports = { check };
