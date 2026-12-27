#!/usr/bin/env node
/* 病人衛教契約 §4 / §7 的存檔層:四個病例欄位 + avsSnapshots[].education。只用虛構資料。
 * 跑的是真的 normalizer(從 app.js 抽出來執行)、真的 store、真的 AVS 狀態機、真的 SQLite 投影。 */
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const { spawnSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");
const { loadNormalizers } = require("./lib/clinical-normalizer-shape");
require("../js/clinical-store.js"); require("../js/avs.js");
const store = globalThis.AcuTingClinicalStore, avs = globalThis.AcuTingAVS;
const E = require("./patient-education-contract"), handoff = require("../js/visit-handoff.js");
const app = read("app.js");
const clone = (v) => JSON.parse(JSON.stringify(v));
const norm = (src, c) => clone(loadNormalizers(src).run("normalizeClinicalCase", clone(c)));
const FIELDS = ["clinicalStates", "functionalStatus", "handoutPreference", "foodPreference"];
const results = [];
const t = (name, fn) => results.push([name, fn]);
const D = "2026-12-22", V = "soap.fake.v1";
const S = (key, state, more) => ({ key, state, asOf: D, visitId: V, source: "recorded", confirmedBy: "", reason: "", ...more });
const FAKE = { id: "case.fake", patientCode: "FAKE-1", caseTitle: "虛構", updatedAt: "2026-12-22T00:00:00Z", createdAt: "2026-12-01T00:00:00Z",
  clinicalStates: [S("safety.pregnancy", "known_absent"), S("safety.bleeding_tendency", "known_present")],
  functionalStatus: { mobilitySupport: "assisted", visionFormat: "large_print", handDexterity: "unknown", fallRisk: "present", thermalSensation: [{ site: "foot_left", state: "impaired", asOf: D }] },
  handoutPreference: { language: "zh-Hant", interpreterNeeded: "unknown" }, foodPreference: { rules: ["halal"], cuisines: ["taiwanese"] },
  soapNotes: [{ id: V, visitDate: D, avsSnapshots: [{ id: "avs.1", visitId: V, version: 1, status: "draft", renderedAdvice: [{ ruleId: "r", category: "lifestyle", text_zh: "虛構建議", selected: true }], clinicianAddedAdvice: [],
    education: { moduleId: "edu.fake", moduleHash: "h1", actionIds: ["edu.fake.a1"], locales: ["en", "zh-Hant"], overrides: [{ actionId: "edu.fake.a1", reason: "OVERRIDE_REASON_XYZ" }] } }] }] };

t("存檔→讀回→匯出→匯入,四個欄位與 education 一字不差", () => {
  const once = norm(app, FAKE), twice = norm(app, JSON.parse(JSON.stringify({ cases: [once] })).cases[0]);
  for (const f of FIELDS) { assert.deepStrictEqual(once[f], FAKE[f], f); assert.deepStrictEqual(twice[f], FAKE[f], `${f} 第二輪`); }
  assert.deepStrictEqual(twice.soapNotes[0].avsSnapshots[0].education, FAKE.soapNotes[0].avsSnapshots[0].education);
});
t("負控:normalizer 少一行,欄位就會消失(證明上一條測得到)", () => {
  for (const f of FIELDS) { const cut = app.replace(new RegExp(`\\n    ${f}: normalize[^\\n]*`), ""); assert.notStrictEqual(cut, app, f); assert.strictEqual(norm(cut, FAKE)[f], undefined, f); }
});
t("病例表單存檔會帶著表單上沒有的欄位(...current)", () => assert(/const nextCase = normalizeClinicalCase\(\{\n    \.\.\.\(current \|\| \{\}\),/.test(app)));
t("舊病例:沒問過就是空,不會變成任何答案", () => {
  const c = norm(app, { id: "case.old", patientCode: "FAKE-0", safetyFlags: ["虛構:無抗凝血劑使用"] });
  assert.deepStrictEqual(c.clinicalStates, []);
  assert.deepStrictEqual(c.functionalStatus, { mobilitySupport: "", visionFormat: "", handDexterity: "", fallRisk: "", thermalSensation: [] });
  const r = E.resolveClinicalState(c.clinicalStates, "safety.pregnancy", { visitId: V, evaluationDate: D });
  assert(r.state === "unknown" && r.blocks); assert.strictEqual(E.resolveThermalSensation(c.functionalStatus, "foot_left"), "unknown");
});
t("不知道、寫壞、缺來源、缺日期:經過存檔後沒有一個變成「沒有」", () => {
  const bad = [S("safety.pregnancy", "unknown"), S("safety.pregnancy", "Known_Absent"), S("safety.pregnancy", ""), S("safety.pregnancy", "known_absent", { source: "" }),
    S("safety.pregnancy", "known_absent", { source: "learning" }), S("safety.pregnancy", "known_absent", { asOf: "" }), { key: "safety.pregnancy" }];
  for (const e of bad) { const c = norm(app, { ...FAKE, clinicalStates: [e] }); assert.strictEqual(c.clinicalStates.length, 1);
    const r = E.resolveClinicalState(c.clinicalStates, "safety.pregnancy", { visitId: V, evaluationDate: D }); assert(r.blocks && r.state === "unknown", JSON.stringify(e)); }
  assert.strictEqual(norm(app, { functionalStatus: { fallRisk: "unknown" } }).functionalStatus.fallRisk, "unknown");
});
t("帳本只能往後加:截斷、改寫、調換順序都擋", () => {
  const b = FAKE.clinicalStates, ok = (a) => store.clinicalStatesExtend(b, a).ok;
  assert(ok(b) && ok([...b, S("safety.pregnancy", "unknown")]) && store.clinicalStatesExtend(undefined, []).ok);
  assert(!ok(b.slice(0, 1)) && !ok([]) && !ok([...b].reverse()) && !ok([b[0], { ...b[1], state: "known_absent" }]));
  assert(/clinicalStatesExtend\(cur\.clinicalStates, inc\.clinicalStates\)/.test(app), "合併匯入沒有接上");
});
t("合併匯入:備份裡的空白不會洗掉已回答的;有回答的照樣更新;溫覺有一列異常就留著", () => {
  const full = FAKE.functionalStatus, blank = norm(app, {}).functionalStatus;
  assert.deepStrictEqual(store.keepAnswered(full, blank), full); assert.deepStrictEqual(store.keepAnswered(undefined, full), full); assert.deepStrictEqual(store.keepAnswered(full, full), full);
  assert.deepStrictEqual(store.keepAnswered(FAKE.foodPreference, { rules: [], cuisines: ["korean"] }), { rules: ["halal"], cuisines: ["korean"] });
  assert.strictEqual(store.keepAnswered(full, { ...blank, fallRisk: "unknown" }).fallRisk, "unknown");
  const later = store.keepAnswered(full, { ...blank, thermalSensation: [{ site: "foot_left", state: "intact", asOf: D }] });
  assert.strictEqual(E.resolveThermalSensation(later, "foot_left"), "impaired");
  assert(/askedOnly \? AcuTingClinicalStore\.keepAnswered\(existing\[key\], inc\[key\]\) : inc\[key\]/.test(app), "合併匯入沒有接上");
});
t("同一人兩個病例:沒填過不出現新鍵;一樣不算衝突;不一樣要記下來", () => {
  const mk = (id, u, x) => norm(app, { id, patientCode: "FAKE-1", updatedAt: u, ...x });
  const legacy = store.derivePatientsFromCases([mk("a", "2026-01-01", {}), mk("b", "2026-01-02", {})])[0];
  for (const f of FIELDS) assert(!(f in legacy), f); assert.deepStrictEqual(legacy.conflicts, {});
  const same = store.derivePatientsFromCases([mk("a", "2026-01-01", { foodPreference: { rules: ["vegan", "halal"] } }), mk("b", "2026-01-02", { foodPreference: { rules: ["halal", "vegan"] } })])[0];
  assert.deepStrictEqual(same.conflicts, {}); assert.deepStrictEqual(same.foodPreference.rules, ["halal", "vegan"]);
  const diff = store.derivePatientsFromCases([mk("a", "2026-01-01", { functionalStatus: { fallRisk: "present" } }), mk("b", "2026-01-02", { functionalStatus: { fallRisk: "unknown" } })])[0];
  assert.strictEqual(diff.conflicts.functionalStatus.length, 2);
  const tie = store.derivePatientsFromCases([mk("a", "", { functionalStatus: { fallRisk: "present" } }), mk("b", "", { functionalStatus: { fallRisk: "absent" } })])[0];
  assert.strictEqual(tie.functionalStatus, ""); assert.deepStrictEqual(tie.needsReview, ["functionalStatus"]);
});
t("遷移計畫:舊病例的欄位清單不變,有填的才多出來", async () => {
  const sha = async (x) => crypto.createHash("sha256").update(x).digest("hex");
  const plan = async (c) => Object.keys((await store.buildMigrationPlan(JSON.stringify([c]), [], sha)).patients[0].fields);
  assert.strictEqual((await plan(norm(app, { id: "a", patientCode: "F" }))).length, 9);
  assert.deepStrictEqual((await plan(norm(app, FAKE))).slice(9), ["functionalStatus", "handoutPreference", "foodPreference"]);
});
t("定稿後 education 不可改;更正另開新版,舊版原樣", () => {
  const snaps = avs.finalizeSnapshot(clone(FAKE.soapNotes[0].avsSnapshots), "avs.1", "2026-12-22T01:00:00Z");
  assert.deepStrictEqual(snaps[0].education, FAKE.soapNotes[0].avsSnapshots[0].education);
  const before = { avsSnapshots: snaps };
  for (const f of [(e) => { e.overrides = []; }, (e) => { e.actionIds.push("x"); }, (e) => { e.moduleHash = "h2"; }]) { const x = clone(before); f(x.avsSnapshots[0].education); assert(!avs.avsHistoryExtends(before, x).ok); }
  const gone = clone(before); delete gone.avsSnapshots[0].education; assert(!avs.avsHistoryExtends(before, gone).ok);
  const fix = avs.createCorrectionDraft(snaps, "2026-12-22T02:00:00Z"); fix.education.moduleHash = "h2";
  assert.strictEqual(snaps[0].education.moduleHash, "h1");
  assert(avs.avsHistoryExtends(before, { avsSnapshots: avs.finalizeSnapshot(avs.upsertDraft(snaps, fix), fix.id, "2026-12-22T03:00:00Z") }).ok);
});
t("AI 交接檔不准寫臨床狀態與功能狀態;學習層不會觸發衛教", () => {
  const doc = (newCase) => ({ schema: "acuting-visit-handoff-v1", items: [{ ref: "r1", note: { visitDate: D }, newCase }] });
  handoff.parseHandoff(doc({ caseTitle: "虛構" }));
  for (const f of ["clinicalStates", "functionalStatus"]) assert.throws(() => handoff.parseHandoff(doc({ [f]: FAKE[f] })), new RegExp(f));
  assert.deepStrictEqual(E.collectTriggers({ learning: { patterns: ["pattern.liver_fire"] }, symptomLinks: [{ id: "sym.headache", source: "ai" }] }).candidateIds, []);
});
t("不外送:病人單、診前匯出、診後草稿都不帶這些欄位", () => {
  const html = avs.renderPatientHtml({ ...FAKE.soapNotes[0].avsSnapshots[0], status: "finalized" }, {});
  assert(html.includes("虛構建議") && !/OVERRIDE_REASON_XYZ|edu\.fake|moduleHash/.test(html));
  for (const f of ["js/preshift-export.js", "js/care-draft.js"]) for (const k of [...FIELDS, "avsSnapshots"]) assert(!read(f).includes(k), `${f} 讀了 ${k}`);
});
t("SQLite 投影:逐值讀回,「沒問過」是 NULL、「不知道」是 unknown", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "edu-layer-")), src = path.join(dir, "in.json"), out = path.join(dir, "out.db");
  try {
    fs.writeFileSync(src, JSON.stringify({ schema_version: 1, cases: [{ ...norm(app, FAKE), soapNotes: [{ id: V, visitDate: D }] }, norm(app, { id: "case.old", patientCode: "FAKE-0", caseTitle: "虛構舊" })] }));
    const r = spawnSync(process.execPath, [path.join(ROOT, "scripts/export-clinical-to-sqlite.js"), src, out], { encoding: "utf8" });
    assert.strictEqual(r.status, 0, (r.stdout + r.stderr).slice(-600));
    const { DatabaseSync } = require("node:sqlite"); const db = new DatabaseSync(out);
    const rows = db.prepare("SELECT state_key k, state s FROM case_clinical_states ORDER BY seq").all().map((x) => `${x.k}=${x.s}`);
    const c = db.prepare("SELECT hand_dexterity h, fall_risk f, interpreter_needed i FROM cases WHERE id='case.fake'").get(), o = db.prepare("SELECT fall_risk f, handout_language l FROM cases WHERE id='case.old'").get();
    const heat = db.prepare("SELECT site, state FROM case_thermal_sensation").all(), food = db.prepare("SELECT value v FROM case_food_preferences ORDER BY v").all().map((x) => x.v); db.close();
    assert.deepStrictEqual(rows, ["safety.pregnancy=known_absent", "safety.bleeding_tendency=known_present"]);
    assert.deepStrictEqual([c.h, c.f, c.i, o.f, o.l], ["unknown", "present", "unknown", null, null]);
    assert(heat.length === 1 && heat[0].state === "impaired"); assert.deepStrictEqual(food, ["halal", "taiwanese"]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
(async () => { let bad = 0;
  for (const [n, f] of results) { try { await f(); console.log(`ok   ${n}`); } catch (e) { bad++; console.log(`FAIL ${n}\n     ${String(e.message).slice(0, 500)}`); } }
  console.log(bad ? `FAIL education-data-layer: ${bad}/${results.length}` : `PASS education-data-layer: ${results.length}/${results.length}`); process.exit(bad ? 1 : 0); })();
