#!/usr/bin/env node
/**
 * test-drug-target-query.js — drugtarget 原子化契約(2026-12-21 甲方案)的測試。
 * 前半用假資料測查詢與轉換規則;後半拿真的對照表與正式庫檢查「同一個概念只有一個 id」。
 * 不讀 Antigravity 分支(CI 沒有),所以不需要網路,也不寫任何檔案。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const Q = require("../js/drug-target-query.js");
const G = require("./pharm-atomize-targets.js");
const ROOT = path.resolve(__dirname, "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("  ok  " + name); } catch (e) { fail++; console.log("  FAIL " + name + "\n       " + e.message); } };

const targets = [{ id: "drugtarget.sert" }, { id: "drugtarget.net", legacy_ids: ["drugtarget.old_own"] }, { id: "drugtarget.h1" }, { id: "drugtarget.dead", review_status: "deprecated" }];
const drugs = [
  { id: "drug.old_style", drugtarget_id: "drugtarget.sert" },
  { id: "drug.snri", drugtarget_id: "drugtarget.sert", drugtarget_ids: ["drugtarget.sert", "drugtarget.net"] },
  { id: "drug.nri", drugtarget_id: "drugtarget.net", drugtarget_ids: ["drugtarget.net"] },
  { id: "drug.osmotic", drugtarget_id: null, drugtarget_ids: [] },
  { id: "drug.retired", review_status: "deprecated", drugtarget_id: "drugtarget.sert" }];
const legacyMap = { "drugtarget.sert_net": { targets: ["drugtarget.sert", "drugtarget.net"] }, "drugtarget.h1_peripheral": { targets: ["drugtarget.h1"] }, "drugtarget.lumen": { targets: [] } };
const ix = Q.buildIndex({ drugs, targets, legacyMap });

t("單標的反查:舊卡(單數欄)與新卡(複數欄)一起找到,退役卡不算", () => assert.deepStrictEqual(ix.drugsFor("drugtarget.sert"), ["drug.old_style", "drug.snri"]));
t("第二個標的也查得到(複合 id 時代會漏)", () => assert.deepStrictEqual(ix.drugsFor("drugtarget.net"), ["drug.snri", "drug.nri"]));
t("舊複合 id = 同時打到每個拆出標的的藥", () => assert.deepStrictEqual(ix.drugsFor("drugtarget.sert_net"), ["drug.snri"]));
t("舊 id 也可以從標的自己的 legacy_ids 解析", () => assert.deepStrictEqual(ix.resolve("drugtarget.old_own").targets, ["drugtarget.net"]));
t("多標的 all / any", () => {
  assert.deepStrictEqual(ix.query({ all: ["drugtarget.sert", "drugtarget.net"] }).drugs, ["drug.snri"]);
  assert.deepStrictEqual(ix.query({ any: ["drugtarget.sert", "drugtarget.net"] }).drugs, ["drug.old_style", "drug.snri", "drug.nri"]);
});
t("打錯的 id 回報 unknown,不裝成「沒有藥」", () => {
  assert.deepStrictEqual(ix.query({ all: ["drugtarget.sert", "drugtarget.typo"] }), { drugs: [], unknown: ["drugtarget.typo"] });
  assert.deepStrictEqual(ix.query({ any: ["drugtarget.net", "drugtarget.typo"] }).unknown, ["drugtarget.typo"]);
  assert.strictEqual(ix.resolve("drugtarget.dead").found, false);
});
t("非分子標的的舊 id:認得,但沒有藥,也不算 unknown", () => { assert.deepStrictEqual(ix.drugsFor("drugtarget.lumen"), []); assert.deepStrictEqual(ix.query({ any: ["drugtarget.lumen"] }).unknown, []); });

const map = read(G.MAP_FILE);
const canonical = read("data/pharmacology/drug_targets.json").records;
const log = () => ({ drugs: [], boilerplate: 0, legacyRecords: new Map([["drugtarget.colonic_osmotic_lumen", { name_en: "Osmotic", name_zh: "滲透" }]]) });
t("轉換:複合標的拆開,主要標的保留在舊欄位", () => {
  const r = G.normalizeDrug({ id: "drug.x", drugtarget_id: "drugtarget.sert_net" }, map, log());
  assert.strictEqual(r.drugtarget_id, "drugtarget.serotonin_transporter");
  assert.deepStrictEqual(r.drugtarget_ids, ["drugtarget.serotonin_transporter", "drugtarget.norepinephrine_transporter"]);
});
t("轉換:非標的 → null + 雙語原因", () => {
  const r = G.normalizeDrug({ id: "drug.x", target_id: "drugtarget.colonic_osmotic_lumen" }, map, log());
  assert.strictEqual(r.drugtarget_id, null); assert.deepStrictEqual(r.drugtarget_ids, []); assert.ok(r.target_note_en && r.target_note_zh); assert.ok(!("target_id" in r));
});
t("轉換:黑框警告與中西藥交互作用搬到畫面會印的欄位,內容不少", () => {
  const r = G.normalizeDrug({ id: "drug.x", boxed_warnings_en: ["A"], boxed_warnings_zh: ["甲"], herb_drug_interactions_en: ["B", "C"], herb_drug_interactions_zh: ["乙", "丙"], field_sources: { herb_drug_interactions_en: ["pubmed:1"] } }, map, log());
  assert.deepStrictEqual(r.boxed_warning_en, ["A"]); assert.strictEqual(r.herb_drug_interaction_note_en, "B\nC"); assert.deepStrictEqual(r.field_sources, { herb_drug_interaction_note_en: ["pubmed:1"] });
});
t("轉換:標的修正沒有卡片自己的機轉文字撐腰就中止;兩種欄名並存也中止", () => {
  assert.throws(() => G.normalizeDrug({ id: "drug.baclofen", drugtarget_id: "drugtarget.gaba_a_benzodiazepine_site", mechanism_en: "unrelated" }, map, log()), /找不到/);
  assert.throws(() => G.normalizeDrug({ id: "drug.x", class_id: "a", drugclass_id: "b" }, map, log()), /同時存在/);
});

t("對照表:拆分目標都存在、不指向另一個舊 id、主要標的在清單裡", () => {
  const known = new Set([...canonical.map((x) => x.id), ...Object.keys(map.new_targets)]);
  const legacyOnly = Object.entries(map.legacy_map).filter(([id, m]) => !m.targets.includes(id)).map(([id]) => id);
  const staged = new Set(["drugtarget.dhfr", "drugtarget.dopamine_d2_receptor", "drugtarget.osteoclast_fpps", "drugtarget.norepinephrine_transporter", "drugtarget.penicillin_binding_proteins"]);
  for (const [id, m] of Object.entries(map.legacy_map)) {
    assert.ok(m.kind === "not_a_target" ? !m.targets.length && m.primary === null && m.reason : m.targets.includes(m.primary), id);
    for (const x of m.targets) { assert.ok(known.has(x) || staged.has(x), `${id} → ${x} 不存在`); assert.ok(!legacyOnly.includes(x), `${id} → ${x} 又是舊 id`); }
  }
  assert.ok(Object.values(map.legacy_map).filter((m) => m.kind === "split").length >= 20);
});
const nameKeys = (r) => { const n = r.name_en.toLowerCase(); return [...(n.match(/\(([^)]*)\)/g) || []).map((x) => x.slice(1, -1).trim()), n.replace(/\([^)]*\)/g, "").trim()].filter((x) => !/site$/.test(x)); };
function duplicates(records) { const by = {}; for (const r of records) for (const k of nameKeys(r)) (by[k] = by[k] || new Set()).add(r.id); return Object.entries(by).filter(([, s]) => s.size > 1).map(([k, s]) => `${k}: ${[...s].join(", ")}`); }
const merged = [...canonical, ...Object.entries(map.new_targets).filter(([id]) => !canonical.some((c) => c.id === id)).map(([id, n]) => ({ id, ...n })), ...Object.entries(map.renamed_in_place).filter(([id]) => /^drugtarget\./.test(id) && !canonical.some((c) => c.id === id)).map(([id, n]) => ({ id, ...n }))];
t("重複概念:正式庫 + 新標的裡,同一個名稱或縮寫只屬於一個 id", () => assert.deepStrictEqual(duplicates(merged), []));
t("重複概念檢查抓得到壞例子(FPPS 有兩個 id 時)", () => assert.strictEqual(duplicates([{ id: "a", name_en: "Farnesyl pyrophosphate synthase (FPPS)" }, { id: "b", name_en: "Osteoclast enzyme (FPPS)" }]).length, 1));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
