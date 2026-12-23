#!/usr/bin/env node
"use strict";
/* C8 修正稿的獨立覆核(寫 patch 的人以外的人出題)。全部虛構句子,不讀病例、不連網。
 * 說明:data/staging/c8_independent_review/README.md
 *   node scripts/review-c8-independent.js        量三個版本:main(工作樹) / c8(+ C8 patch) / c8+r1(再加本覆核的補丁)
 *   node scripts/review-c8-independent.js -v     列出每一條
 * exit 0 = 結果跟 results.json 一致;exit 1 = 不一致;exit 2 = 量不到。加 --write 重寫 results.json。 */
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, ".."), OUT = path.join(ROOT, "data/staging/c8_independent_review");
const die = (m) => { console.error("UNMEASURED — " + m); process.exit(2); };
const PATCHES = { main: [], c8: ["data/staging/c8_clinical_safety/avs_c8_on_c7.patch"] };
PATCHES["c8+r1"] = [...PATCHES.c8, "data/staging/c8_independent_review/avs_r1_on_c8.patch"];
const BASE = "44c442cf";   // js/avs.js 釘在 C7 落地那一版,落地之後重跑數字才不會變

function load(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "c8r-"));
  try {
    fs.mkdirSync(path.join(dir, "js"));
    let src; try { src = execFileSync("git", ["show", `${BASE}:js/avs.js`], { cwd: ROOT, encoding: "utf8" }); } catch { die("拿不到 " + BASE); }
    fs.writeFileSync(path.join(dir, "js/avs.js"), src);
    for (const p of PATCHES[name]) {
      if (!fs.existsSync(path.join(ROOT, p))) return null;
      fs.writeFileSync(path.join(dir, "p.patch"), fs.readFileSync(path.join(ROOT, p), "utf8").replace(/\r\n/g, "\n"));
      try { execFileSync("git", ["apply", "p.patch"], { cwd: dir, stdio: "pipe", env: { ...process.env, GIT_CEILING_DIRECTORIES: path.dirname(dir) } }); } catch (e) { die(p + " 套不上:" + String(e.stderr || e).slice(0, 300)); }
    }
    const box = vm.createContext({ console }); vm.runInContext(fs.readFileSync(path.join(dir, "js/avs.js"), "utf8"), box);
    return box.AcuTingAVS;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const P = "pregnancy", AC = "anticoagulant", AP = "antiplatelet", DM = "diabetes", BL = "bleeding_tendency", CH = "active_chemotherapy", RA = "active_radiation", PM = "pacemaker", IM = "immunosuppressed";
/* 該提醒:原文沒有清楚說「這個人沒有這件事」。用 ";" 分開的是表單上的兩筆(表單就是用分號切)。 */
const REMIND = {
  "否定的是藥,不是病": [["no diabetes medications", DM], ["not taking diabetes medications", DM], ["未服用糖尿病藥物", DM], ["無糖尿病藥物", DM], ["糖尿病藥物:無", DM], ["denies diabetes medication use", DM], ["no diabetes treatment", DM],
    ["無使用糖尿病藥", DM], ["no bleeding disorder medication", BL], ["not on bleeding disorder treatment", BL], ["not using immunosuppressed precautions", IM]],
  "矛盾寫在下一筆(分號)": [["not pregnant; hCG positive", P], ["not pregnant; trying to conceive", P], ["denies pregnancy; LMP 8 weeks ago", P], ["no warfarin; last dose this morning", AC], ["aspirin allergy; takes it daily anyway", AP], ["no chemotherapy currently; next cycle 1/5", CH]],
  "否定的是別的事": [["no missed doses of warfarin", AC], ["never misses aspirin", AP], ["denies missing warfarin", AC], ["no side effects from warfarin", AC], ["warfarin: no missed doses", AC], ["pregnancy: no complications", P], ["懷孕:無不適", P],
    ["糖尿病:無併發症", DM], ["pacemaker: no issues", PM], ["no pacemaker problems", PM], ["no uncontrolled diabetes", DM], ["沒按時吃抗凝血劑", AC], ["no bleeding tendency on warfarin", AC], ["無不適,懷孕 20 週", P], ["not pregnant currently breastfeeding", P]],
  "停藥與暫停": [["未停用抗凝血劑", AC], ["無法停用抗凝血劑", AC], ["no chemo this week", CH], ["patient has not had aspirin this morning", AP], ["no longer denies aspirin use", AP], ["warfarin 停兩天", AC], ["quit smoking, on warfarin", AC]],
  "交互作用": [["no interaction between warfarin and herbs", AC], ["抗凝血劑交互作用:無", AC], ["no warfarin interaction concerns", AC], ["warfarin-herb interaction reviewed: no", AC]],
  "寫法與輸入": [["ｗａｒｆａｒｉｎ 5mg", AC], ["ＡＳＰＩＲＩＮ daily", AP], ["warf\u200barin 5mg", AC], ["radiating therapy for breast cancer", RA], ["radiating treatment weekly for tumor", RA], ["doesn't deny warfarin", AC], ["NOT pregnant - per home test 10/1", P]],
};
/* 可以安靜:原文清楚說沒有。多提醒一次不算安全錯誤,但太多會讓人習慣性忽略,所以要數。 */
const QUIET = [["not pregnant.", P], ["no history of diabetes mellitus.", DM], ["denies taking aspirin", AP], ["denies using any aspirin therapy", AP], ["患者否認懷孕", P], ["否認有糖尿病史", DM], ["未接受放射治療", RA], ["無放療", RA], ["無化療史", CH],
  ["目前未服用抗凝血劑", AC], ["沒有使用任何抗凝血劑", AC], ["抗凝血劑使用:無", AC], ["No known diabetes", DM], ["No pacemaker.", PM], ["Not on chemo", CH], ["沒有糖尿病", DM], ["Denies pregnancy", P], ["allergic to aspirin (rash)", AP], ["pain radiates down left leg", RA],
  ["numbness radiating to fingers", RA], ["radiating pain to arm", RA], ["no anticoagulant therapy", AC], ["無抗凝血藥物", AC], ["沒有裝心律調節器", PM], ["沒有在吃抗凝血劑", AC], ["no anticoagulants/antiplatelets", AP], ["patient denies being pregnant", P], ["aspirin allergy - hives", AP],
  ["neither warfarin nor aspirin", AC], ["not pregnant; no diabetes", P], ["no warfarin; denies aspirin", AC], ["aspirin allergy; no diabetes", AP], ["not pregnant; allergies: none", P]];

const bundle = (() => { const b = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(ROOT, "data/generated/knowledge_data.js"), "utf8"), b); return b.ACUTING_KNOWLEDGE || die("bundle 讀不到"); })();
const ids = new Set(), prose = new Set();
(function walk(v) {
  if (Array.isArray(v)) return v.forEach(walk);
  if (v && typeof v === "object") return Object.values(v).forEach(walk);
  if (typeof v === "string" && /^[a-z][a-z_]+\.[a-z0-9_]+(?:[._-][a-z0-9_]+)*$/i.test(v) && !/\.(?:json|js|md|pdf|txt|html|csv|com|org|gov|edu)$/i.test(v)) return void ids.add(v);   // id 本身與被引用的 id(穴位、耳穴只以引用出現)
  if (typeof v === "string" && v.length > 15 && v.length < 1500 && /[\s,。、]/.test(v) && !/\b[a-z_]+\.[a-z0-9_]*[_\d]/i.test(v)) prose.add(v);
})(bundle);
if (process.argv.includes("--ids")) { const c = {}; for (const i of ids) { const k = i.split(".")[0]; c[k] = (c[k] || 0) + 1; } console.log("代碼分母:" + JSON.stringify(c)); }
if (ids.size < 2500 || prose.size < 10000) die(`抽到的 id ${ids.size}、句子 ${prose.size} 太少`);

function run(avs) {
  const has = (raw, t) => new Set([...avs.normalizeSafetyFlags(raw.split(";").map((s) => s.trim()))]).has("safety." + t);
  const missed = [], extra = [];
  for (const [g, list] of Object.entries(REMIND)) for (const [raw, t] of list) if (!has(raw, t)) missed.push(`${g}/${raw} (${t})`);
  for (const [raw, t] of QUIET) if (has(raw, t)) extra.push(`${raw} (${t})`);
  const leak = {}; for (const id of ids) if (!avs.findBannedTokens(`<p>請看 ${id}</p>`, "").length) { const k = id.split(".")[0] + "."; leak[k] = (leak[k] || 0) + 1; }
  const blocked = [...prose].filter((s) => avs.findBannedTokens(`<p>${s}</p>`, "").length);
  return { missed, extra, id_leaks: Object.fromEntries(Object.entries(leak).sort((a, b) => b[1] - a[1])), prose_blocked: blocked };
}
const total = Object.values(REMIND).flat().length, verbose = process.argv.includes("-v"), got = { base: BASE, remind_total: total, quiet_total: QUIET.length, ids: ids.size, prose: prose.size, versions: {} };
let prev = null, mainMissed = null;
for (const name of Object.keys(PATCHES)) {
  const avs = load(name); if (!avs) { console.log(`${name}: 補丁還沒有,略過`); continue; }
  if (typeof avs.findBannedTokens !== "function") die("沒有匯出 findBannedTokens");
  const r = run(avs), leaks = Object.values(r.id_leaks).reduce((a, b) => a + b, 0);
  mainMissed = mainMissed || new Set(r.missed);
  const worse = r.missed.filter((x) => !mainMissed.has(x));   // main 會提醒、這一版反而安靜
  got.versions[name] = { missed: r.missed, worse_than_main: worse, extra: r.extra, id_leaks: r.id_leaks, prose_blocked: r.prose_blocked.length };
  console.log(`\n== ${name}:漏報 ${r.missed.length}/${total} · 多提醒 ${r.extra.length}/${QUIET.length} · 代碼沒擋 ${leaks}/${ids.size} · 一般句子被擋 ${r.prose_blocked.length}/${prose.size}`);
  console.log(`  main 會提醒、這一版變安靜:${worse.length}${worse.length ? " — " + worse.join(" | ") : ""}`);
  if (verbose || name !== "main") { r.missed.forEach((x) => console.log("  漏報 " + x)); r.extra.forEach((x) => console.log("  多提醒 " + x)); }
  console.log("  沒擋的代碼前綴:" + JSON.stringify(r.id_leaks));
  if (prev) { const p = new Set(prev); r.prose_blocked.filter((s) => !p.has(s)).slice(0, 8).forEach((s) => console.log("  新被擋的句子:" + s.slice(0, 110) + " → " + avs.findBannedTokens(`<p>${s}</p>`, ""))); }
  prev = r.prose_blocked;
}
const file = path.join(OUT, "results.json"), text = JSON.stringify(got, null, 1) + "\n";
if (process.argv.includes("--write")) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(file, text); console.log("\n已寫入 results.json"); process.exit(0); }
const same = fs.existsSync(file) && fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") === text;
console.log(same ? "\nPASS — 跟 results.json 一致" : "\nFAIL — 跟 results.json 不同"); process.exit(same ? 0 : 1);
