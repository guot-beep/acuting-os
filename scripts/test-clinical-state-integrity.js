#!/usr/bin/env node
/* R4 資料層完整性(C7-3):風險不會因為後來沒提、寫壞、換病例、舊版往返而消失。只用虛構資料。
 * 跑真的 normalizer(app.js 抽出執行)、真的 store、真的合約判定。每一條「擋得住」都有對照的「該放行」。 */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
const { loadNormalizers } = require("./lib/clinical-normalizer-shape");
require("../js/clinical-store.js"); require("../js/avs.js");
const store = globalThis.AcuTingClinicalStore, avs = globalThis.AcuTingAVS, E = require("./patient-education-contract"), handoff = require("../js/visit-handoff.js");
const N = loadNormalizers(app), norm = (c) => JSON.parse(JSON.stringify(N.run("normalizeClinicalCase", JSON.parse(JSON.stringify(c)))));
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok   " + name); } catch (e) { fail++; console.log("FAIL " + name + "\n     " + String(e.message).slice(0, 400)); } };
const AC = "safety.anticoagulant", ED = "cond.eating_disorder", PREG = "safety.pregnancy", NOW = "2026-12-23";
const S = (key, state, asOf, x) => ({ key, state, asOf, visitId: "v1", source: "recorded", confirmedBy: "", reason: "", ...x });
const OKD = { confirmedBy: "clinician", reason: "停藥滿一年" };
const see = (list, key = AC, visitId = "v9") => E.resolveClinicalState(norm({ id: "case.f", patientCode: "FAKE-9", clinicalStates: list }).clinicalStates, key, { visitId, evaluationDate: NOW });

t("新舊往返:舊病例存三輪不長出答案;新病例存三輪一字不差", () => {
  const old = { id: "case.old", patientCode: "FAKE-0", safetyFlags: ["not pregnant"] };
  let a = norm(old); for (let i = 0; i < 3; i++) a = norm(JSON.parse(JSON.stringify({ cases: [a] })).cases[0]);
  assert.deepStrictEqual(a, norm(old)); assert.deepStrictEqual(a.clinicalStates, []); assert.deepStrictEqual(a.safetyFlags, ["not pregnant"]);
  const rich = { id: "case.new", patientCode: "FAKE-1", clinicalStates: [S(AC, "known_present", "2026-01-01")], functionalStatus: { fallRisk: "unknown", thermalSensation: [{ site: "foot", state: "impaired", asOf: "2026-01-01" }] }, handoutPreference: { language: "vi", interpreterNeeded: "yes" }, foodPreference: { rules: ["halal"], cuisines: [] } };
  let b = norm(rich); const first = JSON.stringify(b); for (let i = 0; i < 3; i++) b = norm(b); assert.strictEqual(JSON.stringify(b), first);
});
t("病史不能被一筆沒署名的「沒有」洗掉;有確認人與理由才行", () => {
  for (const s of ["known_absent", "not_applicable", "unknown"]) assert.strictEqual(see([S(ED, "history", "2020-01-01"), S(ED, s, "2026-01-01")], ED).blocks, true, s);
  assert.strictEqual(see([S(ED, "history", "2020-01-01"), S(ED, "known_absent", "2026-01-01", OKD)], ED).blocks, false);
  assert.strictEqual(see([S(ED, "known_absent", "2026-01-01")], ED).blocks, false, "從來沒有病史:照樣放行");
});
t("同日矛盾裡的病史,之後一筆沒署名的「沒有」也不能放行;有署名可以", () => {
  const day = [S(ED, "history", "2020-01-01"), S(ED, "known_absent", "2020-01-01")];
  assert.strictEqual(see([...day, S(ED, "known_absent", "2026-01-01")], ED).blocks, true);
  assert.strictEqual(see([...day, S(ED, "known_absent", "2026-01-01", OKD)], ED).blocks, false);
});
t("已經「有」,後來同一天兩筆矛盾(都沒確認)仍是「有」;有確認的那天才降為不知道", () => {
  assert.strictEqual(see([S(AC, "known_present", "2025-01-01"), S(AC, "known_absent", "2026-01-01"), S(AC, "unknown", "2026-01-01")]).state, "known_present");
  assert.strictEqual(see([S(AC, "known_present", "2025-01-01"), S(AC, "known_absent", "2026-01-01", OKD), S(AC, "unknown", "2026-01-01")]).state, "unknown");
});
t("之後的就診沒提到:「有」一直在,過期多久都在;懷孕的「沒有」下次就失效", () => {
  assert.strictEqual(see([S(AC, "known_present", "2010-01-01")]).state, "known_present");
  assert.strictEqual(see([S(PREG, "known_absent", "2026-12-01")], PREG).state, "unknown");
  assert.strictEqual(see([S(PREG, "known_absent", NOW, { visitId: "v9" })], PREG).blocks, false);
});
t("缺來源、key 大小寫或空白不同的「有」不會被舊的「沒有」蓋掉;AI 學習層的「有」不算臨床事實", () => {
  const absent = S(AC, "known_absent", "2025-01-01");
  assert.strictEqual(see([absent, S(AC, "known_present", "2026-01-01", { source: "" })]).blocks, true);
  assert.strictEqual(see([absent, S(" Safety.Anticoagulant ", "known_present", "2026-01-01")]).blocks, true);
  assert.strictEqual(see([absent, S(AC, "known_present", "2026-01-01", { source: "ai_learning" })]).blocks, false);
});
t("寫壞的列存檔後還在:缺 key、缺部位、單一物件沒包陣列;真的空列才丟", () => {
  const c = norm({ id: "x", clinicalStates: [{ state: "known_present", reason: "虛構" }, {}, null], functionalStatus: { thermalSensation: [{ state: "impaired" }, {}] } });
  assert.strictEqual(c.clinicalStates.length, 1); assert.strictEqual(c.clinicalStates[0].state, "known_present"); assert.strictEqual(c.functionalStatus.thermalSensation.length, 1);
  assert.strictEqual(norm({ id: "x", clinicalStates: S(AC, "known_present", "2026-01-01") }).clinicalStates.length, 1);
  assert.strictEqual(E.resolveThermalSensation(c.functionalStatus, "hand"), "impaired", "不知道是哪裡受損 → 每個部位都當受損");
});
t("局部溫覺:上下層互通、不相鄰部位不受影響、沒問過是不知道", () => {
  const p = (site, state) => ({ thermalSensation: [{ site, state }, { site: "shoulder", state: "intact" }] }), r = (x, s) => E.resolveThermalSensation(norm({ id: "x", functionalStatus: x }).functionalStatus, s);
  assert.strictEqual(r(p("foot", "impaired"), "foot_left"), "impaired"); assert.strictEqual(r(p("foot_left", "impaired"), "foot"), "impaired");
  assert.strictEqual(r({ thermalSensation: [{ site: "foot", state: "impaired" }, { site: "foot_left", state: "intact" }] }, "foot_left"), "impaired");
  assert.strictEqual(r(p("foot", "impaired"), "shoulder"), "intact"); assert.strictEqual(r(p("foot_left", "impaired"), "foot_right"), "unknown");
  assert.strictEqual(r(p("whole_body", "impaired"), "shoulder"), "impaired"); assert.strictEqual(r(p("foot", "intact"), "foot_left"), "unknown", "上層完整不代表每一側都問過");
});
t("同一位病人的另一個病例記了風險,這個病例看得到;別的病人、沒代號的病例看不到", () => {
  const cases = [{ id: "a", patientCode: "FAKE-1", clinicalStates: [S(AC, "known_absent", "2025-01-01")] }, { id: "b", patientCode: "fake-1 ", clinicalStates: [S(AC, "known_present", "2026-01-01")] },
    { id: "c", patientCode: "FAKE-2", clinicalStates: [S(AC, "known_absent", "2026-01-01")] }, { id: "d", patientCode: "", clinicalStates: [] }, { id: "e", patientCode: "", clinicalStates: [S(AC, "known_present", "2026-01-01")] }].map(norm);
  const at = (id) => E.resolveClinicalState(E.patientClinicalStates(cases, id), AC, { visitId: "v", evaluationDate: NOW });
  assert.strictEqual(at("a").state, "known_present"); assert.strictEqual(at("c").blocks, false); assert.strictEqual(at("d").reason, "never_recorded"); assert.strictEqual(E.patientClinicalStates(cases, "zz").length, 0);
});
t("合併匯入:舊版裝置匯出的病例(沒有這幾欄)不能蓋掉帳本;往後加可以", () => {
  const cur = norm({ id: "x", clinicalStates: [S(AC, "known_present", "2026-01-01")] }), older = norm({ id: "x" });
  assert.strictEqual(store.clinicalStatesExtend(cur.clinicalStates, older.clinicalStates).ok, false);
  assert.strictEqual(store.clinicalStatesExtend(cur.clinicalStates, [...cur.clinicalStates, S(AC, "known_absent", "2026-02-01", OKD)]).ok, true);
  for (const k of ["key", "state", "asOf", "visitId", "source", "confirmedBy", "reason"]) assert.strictEqual(store.clinicalStatesExtend(cur.clinicalStates, [{ ...cur.clinicalStates[0], [k]: "改" }]).ok, false, k);
});
t("語言偏好:8 種語言、雙語與沒列過的語言都原樣保存;沒問過是空", () => {
  for (const l of ["en", "zh-Hant", "zh-Hans", "ko", "ru", "ja", "es", "vi", "bilingual", "tl"]) assert.strictEqual(norm(norm({ id: "x", handoutPreference: { language: l, interpreterNeeded: "no" } })).handoutPreference.language, l);
  assert.deepStrictEqual(norm({ id: "x" }).handoutPreference, { language: "", interpreterNeeded: "" });
});
t("衛教快照定稿後:改語言、改內容、改狀態、搬走都擋;沒改放行", () => {
  const edu = { moduleId: "edu.fake", moduleHash: "h1", actionIds: ["edu.fake.a"], locales: ["en", "vi"], overrides: [] };
  const d = { id: "avs.1", visitId: "v1", version: 1, status: "draft", renderedAdvice: [{ ruleId: "r", category: "lifestyle", text_zh: "虛構建議", selected: true }], clinicianAddedAdvice: [], education: edu };
  const before = { avsSnapshots: avs.finalizeSnapshot([d], "avs.1", "2026-12-23T00:00:00Z") }, clone = () => JSON.parse(JSON.stringify(before));
  assert(avs.avsHistoryExtends(before, clone()).ok);
  for (const f of [(s) => { s.education.locales = ["en"]; }, (s) => { s.education.moduleId = "edu.x"; }, (s) => { s.status = "draft"; }, (s) => { s.education = null; }]) { const x = clone(); f(x.avsSnapshots[0]); assert(!avs.avsHistoryExtends(before, x).ok, f.toString()); }
  edu.moduleHash = "mutated"; assert.strictEqual(before.avsSnapshots[0].education.moduleHash, "h1", "定稿後改原物件,快照不能跟著變");
});
t("AI 學習層與臨床事實分離:學習內容不觸發衛教、交接檔不能寫臨床狀態", () => {
  assert.deepStrictEqual(E.collectTriggers({ caseLearning: { conditions: ["cond.migraine"] }, westernConditionLinks: [{ id: "cond.gerd", source: "ai_learning" }], assessment: "cond.insomnia" }).candidateIds, []);
  assert.deepStrictEqual(E.collectTriggers({ westernConditionLinks: ["cond.gerd"] }).candidateIds, ["cond.gerd"]);
  assert.throws(() => handoff.parseHandoff({ schema: "acuting-visit-handoff-v1", items: [{ ref: "r", note: { visitDate: NOW }, newCase: { clinicalStates: [S(AC, "known_absent", NOW)] } }] }), /clinicalStates/);
});
t("外部圖片 prompt 不收病例資料:多一個 key 就拒絕;場景夾帶病人字樣也拒絕", () => {
  const input = { module: { external_image: "allowed", review_status: "approved", review_due_at: "2027-12-31", illustration_scene_en: "An adult resting on a sofa with a warm drink.", food_objects_en: ["oranges"] }, preset: "a4_print", evaluationDate: NOW, redFlags: { lifestyleAllowed: true } };
  const ok = E.buildIllustrationPrompt(input); assert(ok.ok, JSON.stringify(ok.reasons));
  for (const k of ["case", "patientCode", "clinicalStates", "handoutPreference", "note", "age"]) assert(E.buildIllustrationPrompt({ ...input, [k]: "FAKE-1" }).reasons.some((r) => r === "UNEXPECTED_INPUT:" + k), k);
  const leaky = E.buildIllustrationPrompt({ ...input, module: { ...input.module, patientCode: "FAKE-1", clinicalStates: [S(AC, "known_present", NOW)] } }); assert(leaky.ok && !/FAKE-1|anticoagul/.test(leaky.prompt));
  assert(!E.buildIllustrationPrompt({ ...input, foodObjects: ["FAKE-1"] }).ok); assert(!E.buildIllustrationPrompt({ ...input, module: { ...input.module, illustration_scene_en: "The patient aged 40 years old" } }).ok);
});
console.log(`${fail ? "FAIL" : "PASS"} clinical-state-integrity: ${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
