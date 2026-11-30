#!/usr/bin/env node
/**
 * validate-red-flag-patterns.js — 紅旗組合 rfp.* 的資料閘門(D38 第 7 點,設計 §14.2)。
 *
 * 跟凍結的 Safety Layer Phase 1 並排:只讀 red_flag_registry.json(tier 詞彙、see_also_rf_ids 存在),不改它。
 *
 * 擋什麼:
 *   - 每筆至少一個能解析的來源;field_sources 的每條引句都對得到 sources 表
 *   - tier 必填、在登錄的詞彙內,而且 tier_basis 的引句本身寫了時效字眼(分級不准自己推)
 *   - requires_all 至少兩組;每組有 key / label_zh / confirm_zh,而且 sym 或文字至少一種
 *   - any_of_sym 指到存在、沒退役的 sym.*;suspect_condition_ids 指到存在、沒退役的 cond.*
 *   - 沒有病症卡時:suspect_text_zh + missing_condition_cards 必填(缺口要看得到)
 *   - _zh 欄位不准出現「確診/診斷為」
 *
 * 用法:node scripts/validate-red-flag-patterns.js [--json] [--self-test]
 */
"use strict";
const L = require("./lib/sourced-quote-checks.js");

function validate(file, ctx) {
  const errors = [];
  const fail = (m) => errors.push(m);
  const sources = file.sources || {};
  const vocab = ctx.registry.tier_vocabulary || {};
  const rfIds = new Set((ctx.registry.records || ctx.registry.red_flags || []).map((r) => r.id));
  L.checkSourcesTable(sources, "red_flag_patterns", fail);
  const seen = new Set();
  const stats = { patterns: 0, missing_condition_cards: 0, groups: 0 };
  for (const p of file.records || []) {
    stats.patterns++;
    const w = p.id || "(沒有 id)";
    if (!/^rfp\.[a-z0-9_]+$/.test(String(p.id || ""))) fail(`${w}: id 必須是 rfp.<小寫_底線>`);
    if (seen.has(p.id)) fail(`${w}: id 重複`);
    seen.add(p.id);
    if (!p.name_zh || !p.name_en) fail(`${w}: 缺 name_zh / name_en`);
    const groups = Array.isArray(p.requires_all) ? p.requires_all : [];
    if (groups.length < 2) fail(`${w}: requires_all 至少兩組(單一症狀的紅旗屬於 red_flag_registry,不是組合)`);
    const keys = new Set();
    for (const g of groups) {
      stats.groups++;
      const gw = `${w}.requires_all.${g.key || "?"}`;
      if (!g.key || keys.has(g.key)) fail(`${gw}: key 缺少或重複`);
      keys.add(g.key);
      if (!g.label_zh || !g.label_en) fail(`${gw}: 缺 label_zh / label_en`);
      if (!g.confirm_zh) fail(`${gw}: 缺 confirm_zh(只符合一半時要問的話)`);
      const syms = Array.isArray(g.any_of_sym) ? g.any_of_sym : [];
      const texts = Array.isArray(g.any_of_text) ? g.any_of_text.filter((t) => String(t).trim()) : [];
      if (!syms.length && !texts.length) fail(`${gw}: any_of_sym 與 any_of_text 都是空的,永遠不會命中`);
      for (const id of syms) {
        const s = ctx.syms.get(id);
        if (!s) fail(`${gw}: any_of_sym 指到不存在的 ${id}`);
        else if (L.isRetired(s)) fail(`${gw}: any_of_sym 指到已退役的 ${id}`);
      }
      if (typeof g.prompts_partial !== "boolean") fail(`${gw}: prompts_partial 要明確寫 true/false`);
    }
    const sc = Array.isArray(p.suspect_condition_ids) ? p.suspect_condition_ids : [];
    for (const id of sc) {
      const c = ctx.conds.get(id);
      if (!c) fail(`${w}: suspect_condition_ids 指到不存在的 ${id}`);
      else if (L.isRetired(c)) fail(`${w}: suspect_condition_ids 指到已退役的 ${id}`);
    }
    const missing = Array.isArray(p.missing_condition_cards) ? p.missing_condition_cards : [];
    if (!sc.length && (!p.suspect_text_zh || !missing.length)) fail(`${w}: 沒有病症卡時要寫 suspect_text_zh 與 missing_condition_cards(缺口要看得到)`);
    stats.missing_condition_cards += missing.length;
    if (!p.action_zh || !p.action_en) fail(`${w}: 缺 action_zh / action_en`);
    const srcs = Array.isArray(p.sources) ? p.sources : [];
    if (!srcs.length) fail(`${w}: 沒有來源`);
    for (const s of srcs) if (!sources[s]) fail(`${w}: sources 的 ${s} 不在 sources 表`);
    L.checkTier(p.tier, p.tier_basis, vocab, sources, w, fail, { required: true });
    for (const [k, refs] of Object.entries(p.field_sources || {})) {
      if (!Array.isArray(refs) || !refs.length) { fail(`${w}: field_sources.${k} 是空的`); continue; }
      refs.forEach((r, i) => L.checkQuoteRef(r, sources, `${w}.field_sources.${k}[${i}]`, fail));
    }
    for (const id of p.see_also_rf_ids || []) if (!rfIds.has(id)) fail(`${w}: see_also_rf_ids 指到不存在的 ${id}`);
    if (!["draft", "source_checked", "clinically_reviewed"].includes(p.review_status)) fail(`${w}: review_status 不在詞彙內`);
    L.scanZh(p, w, fail);
  }
  return { errors, stats };
}

function run() {
  const file = L.readJson("data/pathology/red_flag_patterns.json");
  const ctx = { registry: L.readJson("data/pathology/red_flag_registry.json"), conds: L.conditionIndex(), syms: L.symptomIndex() };
  if (process.argv.includes("--self-test")) return selfTest(file, ctx);
  const { errors, stats } = validate(file, ctx);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ ...stats, errors: errors.length }, null, 2));
    process.exit(errors.length ? 1 : 0);
  }
  for (const e of errors) console.log(`FAIL ${e}`);
  console.log(`rfp.* 組合 ${stats.patterns} 筆(條件組 ${stats.groups});還沒有病症卡的懷疑病名 ${stats.missing_condition_cards} 個`);
  console.log(errors.length ? `validate-red-flag-patterns: FAIL (${errors.length})` : "validate-red-flag-patterns: PASS");
  process.exit(errors.length ? 1 : 0);
}

function selfTest(file, ctx) {
  const clone = () => JSON.parse(JSON.stringify(file));
  const cases = [
    ["拿掉 tier", (f) => { f.records[0].tier = null; }],
    ["tier 依據引句沒有時效字眼", (f) => { f.records[0].tier_basis.quote_en = "Chest pain is common."; }],
    ["tier 不在登錄詞彙(monitor 不屬於紅旗)", (f) => { f.records[0].tier = "monitor"; }],
    ["沒有來源", (f) => { f.records[0].sources = []; }],
    ["sym 不存在", (f) => { f.records[0].requires_all[0].any_of_sym = ["sym.__nope__"]; }],
    ["cond 不存在", (f) => { f.records[0].suspect_condition_ids = ["cond.__nope__"]; }],
    ["只有一組條件", (f) => { f.records[0].requires_all = f.records[0].requires_all.slice(0, 1); }],
    ["沒有病症卡也沒寫缺口", (f) => { const r = f.records.find((x) => !x.suspect_condition_ids.length); r.missing_condition_cards = []; }],
    ["zh 寫確診", (f) => { f.records[0].action_zh = "符合即確診肺栓塞"; }],
    ["field_sources 引句來源不存在", (f) => { const r = f.records[0]; const k = Object.keys(r.field_sources)[0]; r.field_sources[k][0].source = "nope"; }],
    ["rf 引用不存在", (f) => { f.records[0].see_also_rf_ids = ["rf.__nope__"]; }],
  ];
  let bad = 0;
  if (validate(clone(), ctx).errors.length) { console.log("SELF-TEST FAIL: 原始資料本身有錯誤"); bad++; }
  for (const [name, mutate] of cases) {
    const f = clone();
    mutate(f);
    const n = validate(f, ctx).errors.length;
    console.log(`${n ? "PASS" : "FAIL"} 負控「${name}」→ ${n} 個錯誤`);
    if (!n) bad++;
  }
  console.log(bad ? `validate-red-flag-patterns --self-test: FAIL (${bad})` : `validate-red-flag-patterns --self-test: PASS (${cases.length} 種破壞全部抓到)`);
  process.exit(bad ? 1 : 0);
}

if (require.main === module) run();
module.exports = { validate };
