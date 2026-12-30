#!/usr/bin/env node
/**
 * validate-exam-standard.js — 西醫檢查卡 exam.* 的資料閘門(D38 第 1 期,設計 §3.1 / §7)。
 *
 * 擋什麼(全部機器擋,不加規則文字):
 *   - 必填:id / 名稱 / 篩什麼 / 怎麼做 / 陽性長什麼樣,中英都要
 *   - procedure_en、positive_finding_en 一定要有 field_sources(逐字引句);limitations/cautions 有寫就要有
 *     唯一例外(Ting 2026-12-29「接受這個標示」):延伸卡的 cautions 沒有專屬文獻時,中英文都以 GENERAL_SAFETY 標示結尾就放行;
 *     只標一邊、標了又掛引句、用在 Core 卡或別的欄位,一律擋
 *   - accuracy 有數字 → 要有來源 + 引句,而且數字本身要出現在引句裡(不准抄錯或自己算)
 *   - if_positive:null 或「有來源」;action_tier 只有在 tier_basis 的引句寫了時效字眼時才准填
 *   - supports_condition_ids 指到存在、沒退役的 cond.*
 *   - tier 必填(D42):core_exam 固定 50 張、swcs2_lab#1–50 各一張;clinical_extension 的 curriculum_refs 一律空陣列
 *   - 名稱與別名不准跟別張卡撞名(同一項檢查不建第二張,例:Spurling 就是 exam.cervical_compression)
 *   - _zh 欄位不准出現「確診/診斷為」
 *
 * 用法:node scripts/validate-exam-standard.js [--json] [--self-test]
 *   --json 印計數給 check-validation-ratchet.js(exam_unsourced_referral 等)
 *   --self-test 對記憶體裡的壞副本跑一遍,每種破壞都必須被抓到(不寫任何檔)
 */
"use strict";
const L = require("./lib/sourced-quote-checks.js");

const REQUIRED = ["name_en", "name_zh", "screens_for_en", "screens_for_zh", "procedure_en", "procedure_zh", "positive_finding_en", "positive_finding_zh", "exam_type", "region"];
const PAIRS = ["name", "screens_for", "procedure", "positive_finding", "limitations", "cautions"];
const SOURCED = ["procedure_en", "positive_finding_en"];
const GENERAL_SAFETY = { zh: "（無專屬文獻，一般臨床安全原則）", en: "(General clinical safety principle; no test-specific literature.)" };
const TIERS = ["core_exam", "clinical_extension"];
const CORE_TOTAL = 50; // D42:Core 分母固定,延伸卡再多也不變
const STATUSES = ["draft", "source_checked", "clinically_reviewed"];

// 撞名比對:大小寫、彎引號、標點、空格不算差異
const nameKey = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

function validate(file, conds) {
  const errors = [];
  const fail = (m) => errors.push(m);
  const sources = file.sources || {};
  const vocab = file.action_tier_vocabulary || {};
  L.checkSourcesTable(sources, "clinical_exams", fail);
  const seen = new Set();
  const labs = new Map();
  const names = new Map();
  for (const t of TIERS) if (!((file.tier_vocabulary || {})[t] || {}).zh || !file.tier_vocabulary[t].en) fail(`tier_vocabulary 缺 ${t} 的中英名稱`);
  const stats = { cards: 0, core_exam: 0, clinical_extension: 0, if_positive_sourced: 0, if_positive_null: 0, tier_set: 0, accuracy_numeric: 0, supports_cond: 0, curriculum_refs: 0, exam_unsourced_referral: 0, cautions_general_safety: 0 };
  for (const e of file.records || []) {
    stats.cards++;
    const w = e.id || "(沒有 id)";
    if (!/^exam\.[a-z0-9_]+$/.test(String(e.id || ""))) fail(`${w}: id 必須是 exam.<小寫_底線>`);
    if (seen.has(e.id)) fail(`${w}: id 重複`);
    seen.add(e.id);
    for (const k of REQUIRED) if (!String(e[k] || "").trim()) fail(`${w}: 缺 ${k}`);
    for (const p of PAIRS) {
      const en = String(e[`${p}_en`] || "").trim(), zh = String(e[`${p}_zh`] || "").trim();
      if (!!en !== !!zh) fail(`${w}: ${p}_en 與 ${p}_zh 只有一邊有內容(雙語要成對)`);
    }
    if (!STATUSES.includes(e.review_status)) fail(`${w}: review_status 不在詞彙內`);
    const fs_ = e.field_sources || {};
    for (const [k, refs] of Object.entries(fs_)) {
      if (!Array.isArray(refs) || !refs.length) { fail(`${w}: field_sources.${k} 是空的`); continue; }
      refs.forEach((r, i) => L.checkQuoteRef(r, sources, `${w}.field_sources.${k}[${i}]`, fail));
    }
    for (const k of SOURCED) if (!(fs_[k] || []).length) fail(`${w}: ${k} 沒有 field_sources(怎麼做/陽性一定要有原文引句)`);
    const text = (k) => String(e[k] || "").trim();
    const labelled = ["zh", "en"].map((l) => text(`cautions_${l}`).endsWith(GENERAL_SAFETY[l]) && text(`cautions_${l}`) !== GENERAL_SAFETY[l]);
    const general = labelled[0] && labelled[1] && e.tier === "clinical_extension" && !fs_.cautions_en && !fs_.cautions_zh;
    const mentions = PAIRS.some((p) => ["zh", "en"].some((l) => text(`${p}_${l}`).includes(GENERAL_SAFETY[l])));
    if (mentions && !general) fail(`${w}:「無專屬文獻」標示只准用在延伸卡的注意欄,中英文都要在句尾,而且不能同時掛引句`);
    if (general) stats.cautions_general_safety++;
    for (const k of ["limitations_en", "cautions_en"]) if (!(k === "cautions_en" && general) && (text(k) && !(fs_[k] || []).length)) fail(`${w}: ${k} 有內容但沒有 field_sources`);
    // curriculum
    const cr = Array.isArray(e.curriculum_refs) ? e.curriculum_refs : [];
    if (!TIERS.includes(e.tier)) fail(`${w}: tier「${e.tier}」要是 ${TIERS.join(" / ")}`);
    else stats[e.tier]++;
    if (e.tier === "clinical_extension") {
      if (!Array.isArray(e.curriculum_refs) || cr.length) fail(`${w}: clinical_extension 的 curriculum_refs 要是空陣列 —— 寫了課程編號就會被算進 Core`);
    } else if (cr.length !== 1) fail(`${w}: core_exam 要剛好一個 curriculum_refs(D38 第 10 點:SWCS2 Lab 50 項)`);
    for (const key of new Set([e.name_en, e.name_zh, ...(Array.isArray(e.aliases) ? e.aliases : [])].map(nameKey).filter(Boolean))) {
      if (names.has(key)) fail(`${w}: 名稱或別名「${key}」跟 ${names.get(key)} 撞名(同一項檢查不建第二張)`);
      else names.set(key, w);
    }
    for (const r of cr) {
      const m = String(r).match(/^swcs2_lab#(\d+)$/);
      if (!m || +m[1] < 1 || +m[1] > 50) fail(`${w}: curriculum_refs「${r}」格式要是 swcs2_lab#1–50`);
      else if (labs.has(r)) fail(`${w}: ${r} 已被 ${labs.get(r)} 用掉`);
      else labs.set(r, e.id);
    }
    if (cr.length) stats.curriculum_refs++;
    // conditions
    const sc = Array.isArray(e.supports_condition_ids) ? e.supports_condition_ids : null;
    if (!sc) fail(`${w}: supports_condition_ids 要是陣列(可以是空的)`);
    for (const id of sc || []) {
      const c = conds.get(id);
      if (!c) fail(`${w}: supports_condition_ids 指到不存在的 ${id}`);
      else if (L.isRetired(c)) fail(`${w}: supports_condition_ids 指到已退役的 ${id}`);
    }
    if ((sc || []).length) stats.supports_cond++;
    // accuracy
    const a = e.accuracy || {};
    const nums = ["sensitivity", "specificity", "lr_positive"].filter((k) => a[k] !== null && a[k] !== undefined && a[k] !== "");
    if (nums.length) {
      stats.accuracy_numeric++;
      if (!a.source || !sources[a.source]) fail(`${w}: accuracy 有數字但來源 ${a.source} 不在 sources 表`);
      const q = String(a.quote_en || "");
      if (!q.trim()) fail(`${w}: accuracy 有數字但沒有引句`);
      if (!String(a.population_zh || "").trim()) fail(`${w}: accuracy 有數字但沒有 population_zh(畫面是中文,不准只有英文)`);
      for (const k of nums) {
        for (const n of String(a[k]).match(/\d+(\.\d+)?/g) || []) {
          if (!q.includes(n)) fail(`${w}: accuracy.${k}「${a[k]}」的 ${n} 不在引句裡 —— 數字必須照引句`);
        }
      }
    } else if (a.source || String(a.quote_en || "").trim()) {
      fail(`${w}: accuracy 沒有數字卻掛了來源/引句(要嘛都有、要嘛都 null)`);
    }
    // if_positive
    const ip = e.if_positive;
    if (ip === null || ip === undefined) {
      stats.if_positive_null++;
    } else {
      const srcs = Array.isArray(ip.sources) ? ip.sources : [];
      if (!srcs.length) { fail(`${w}: if_positive 沒有來源 —— 沒有來源就整個留 null`); stats.exam_unsourced_referral++; }
      for (const s of srcs) if (!sources[s]) fail(`${w}: if_positive.sources 的 ${s} 不在 sources 表`);
      if (!String(ip.text_zh || "").trim() || !String(ip.text_en || "").trim()) fail(`${w}: if_positive 缺 text_zh / text_en`);
      if (L.checkTier(ip.action_tier, ip.tier_basis, vocab, sources, `${w}.if_positive`, fail)) stats.tier_set++;
      if (ip.action_tier && !srcs.length) stats.exam_unsourced_referral++;
      if (srcs.length) stats.if_positive_sourced++;
    }
    L.scanZh(e, w, fail);
  }
  if (stats.core_exam !== CORE_TOTAL) fail(`core_exam 有 ${stats.core_exam} 張,D42 固定 ${CORE_TOTAL}`);
  if (labs.size !== CORE_TOTAL) fail(`swcs2_lab 只對到 ${labs.size}/${CORE_TOTAL} 項`);
  return { errors, stats };
}

function run() {
  const file = L.readJson("data/exams/clinical_exams.json");
  const conds = L.conditionIndex();
  if (process.argv.includes("--self-test")) return selfTest(file, conds);
  const { errors, stats } = validate(file, conds);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ ...stats, errors: errors.length }, null, 2));
    process.exit(errors.length ? 1 : 0);
  }
  for (const e of errors) console.log(`FAIL ${e}`);
  console.log(`exam.* 卡 ${stats.cards} 張(Core ${stats.core_exam}/${CORE_TOTAL}、Clinical Extension ${stats.clinical_extension});SWCS2 Lab 覆蓋 ${stats.curriculum_refs}/50;連到 cond ${stats.supports_cond}/${stats.cards};` +
    `if_positive 有來源 ${stats.if_positive_sourced}/${stats.cards}(null ${stats.if_positive_null});有分級 ${stats.tier_set}/${stats.cards};accuracy 有數字 ${stats.accuracy_numeric}/${stats.cards};注意欄標「無專屬文獻」${stats.cautions_general_safety} 張`);
  console.log(errors.length ? `validate-exam-standard: FAIL (${errors.length})` : "validate-exam-standard: PASS");
  process.exit(errors.length ? 1 : 0);
}

function selfTest(file, conds) {
  const clone = () => JSON.parse(JSON.stringify(file));
  const first = (f) => f.records.find((r) => r.if_positive && r.if_positive.action_tier);
  // 合成的延伸卡(只在記憶體):Core 照樣 50,這種正常情況必須是 0 錯誤
  const extension = (f, patch) => { f.records.push({ ...JSON.parse(JSON.stringify(f.records[0])), id: "exam.fixture_extension", name_en: "Fixture Extension", name_zh: "合成延伸", aliases: [], tier: "clinical_extension", curriculum_refs: [], ...patch }); };
  const G = GENERAL_SAFETY;
  const labelledCard = (f, patch, refs) => { extension(f, { cautions_zh: "劇痛時停止。" + G.zh, cautions_en: "Stop if severe pain occurs. " + G.en, ...patch }); const r = f.records[f.records.length - 1]; r.field_sources = { ...r.field_sources }; delete r.field_sources.cautions_en; delete r.field_sources.cautions_zh; if (refs) r.field_sources.cautions_en = refs; };
  const cases = [
    ["注意欄沒引句也沒標示", (f) => labelledCard(f, { cautions_zh: "劇痛時停止。", cautions_en: "Stop if severe pain occurs." })],
    ["標示只有中文", (f) => labelledCard(f, { cautions_en: "Stop if severe pain occurs." })],
    ["標示只有英文", (f) => labelledCard(f, { cautions_zh: "劇痛時停止。" })],
    ["只有標示、沒有內容", (f) => labelledCard(f, { cautions_zh: G.zh, cautions_en: G.en })],
    ["標了無專屬文獻又掛引句", (f) => labelledCard(f, {}, f.records[0].field_sources.procedure_en)],
    ["Core 卡用這個標示", (f) => { const r = f.records[0]; r.cautions_zh = "劇痛時停止。" + G.zh; r.cautions_en = "Stop if severe pain occurs. " + G.en; delete r.field_sources.cautions_en; }],
    ["標示拿去用在限制欄", (f) => { const r = f.records[0]; r.limitations_zh = "不能單獨診斷。" + G.zh; r.limitations_en = "Not diagnostic alone. " + G.en; }],
    ["延伸卡帶課程編號", (f) => extension(f, { curriculum_refs: ["swcs2_lab#1"] })],
    ["延伸卡沒有 curriculum_refs 陣列", (f) => extension(f, { curriculum_refs: undefined })],
    ["延伸卡冒充 core_exam", (f) => extension(f, { tier: "core_exam" })],
    ["core_exam 沒有課程編號", (f) => { f.records[0].curriculum_refs = []; }],
    ["core_exam 降級成延伸(Core 剩 49)", (f) => { f.records[0].tier = "clinical_extension"; f.records[0].curriculum_refs = []; }],
    ["tier 不在詞彙內", (f) => { f.records[0].tier = "bonus"; }],
    ["沒寫 tier", (f) => { delete f.records[0].tier; }],
    ["拿掉 tier_vocabulary", (f) => { delete f.tier_vocabulary; }],
    ["另建一張 Spurling(別名撞 exam.cervical_compression)", (f) => extension(f, { id: "exam.spurling_test", name_en: "Spurling’s Test" })],
    ["拿掉 procedure 的引句", (f) => { delete f.records[0].field_sources.procedure_en; }],
    ["引句來源不存在", (f) => { f.records[0].field_sources.positive_finding_en[0].source = "nope"; }],
    ["accuracy 數字跟引句不符", (f) => { const r = f.records.find((x) => x.accuracy.sensitivity); r.accuracy.sensitivity = "99%"; }],
    ["accuracy 有數字沒來源", (f) => { const r = f.records.find((x) => x.accuracy.sensitivity); r.accuracy.source = null; }],
    ["if_positive 沒有來源", (f) => { first(f).if_positive.sources = []; }],
    ["分級沒有 tier_basis", (f) => { first(f).if_positive.tier_basis = null; }],
    ["分級引句沒有時效字眼", (f) => { const r = f.records.find((x) => x.if_positive && x.if_positive.action_tier === "emergency_referral"); r.if_positive.tier_basis.quote_en = "This sign may suggest meningitis."; }],
    ["分級不在詞彙內", (f) => { first(f).if_positive.action_tier = "very_urgent"; }],
    ["zh 寫確診", (f) => { f.records[0].positive_finding_zh = "陽性即確診腦膜炎"; }],
    ["cond 不存在", (f) => { f.records[0].supports_condition_ids = ["cond.__nope__"]; }],
    ["雙語只有一邊", (f) => { f.records[0].limitations_zh = ""; }],
    ["課程編號超出範圍", (f) => { f.records[0].curriculum_refs = ["swcs2_lab#51"]; }],
    ["課程編號重複", (f) => { f.records[1].curriculum_refs = f.records[0].curriculum_refs.slice(); }],
    ["引句超過 60 字", (f) => { f.records[0].field_sources.procedure_en[0].quote_en = Array(70).fill("word").join(" "); }],
  ];
  const base = validate(clone(), conds);
  let bad = 0;
  if (base.errors.length) { console.log(`SELF-TEST FAIL: 原始資料本身有 ${base.errors.length} 個錯誤`); bad++; }
  const ok = clone(); extension(ok, {});
  const okRun = validate(ok, conds);
  const okPass = !okRun.errors.length && okRun.stats.core_exam === CORE_TOTAL && okRun.stats.clinical_extension === file.records.filter((r) => r.tier === "clinical_extension").length + 1;
  console.log(`${okPass ? "PASS" : "FAIL"} 正控「加一張延伸卡,Core 仍是 50」${okPass ? "" : " → " + okRun.errors.join(";")}`);
  if (!okPass) bad++;
  const gen = clone(); labelledCard(gen, {});
  const genErr = validate(gen, conds).errors;
  console.log(`${genErr.length ? "FAIL" : "PASS"} 正控「延伸卡注意欄中英都標無專屬文獻」${genErr.length ? " → " + genErr.join(";") : ""}`);
  if (genErr.length) bad++;
  for (const [name, mutate] of cases) {
    const f = clone();
    mutate(f);
    const n = validate(f, conds).errors.length;
    console.log(`${n ? "PASS" : "FAIL"} 負控「${name}」→ ${n} 個錯誤`);
    if (!n) bad++;
  }
  console.log(bad ? `validate-exam-standard --self-test: FAIL (${bad})` : `validate-exam-standard --self-test: PASS (${cases.length} 種破壞全部抓到,正控 2)`);
  process.exit(bad ? 1 : 0);
}

if (require.main === module) run();
module.exports = { validate, CORE_TOTAL, GENERAL_SAFETY };
