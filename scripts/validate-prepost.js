#!/usr/bin/env node
/* validate-prepost.js — Phase B2 同一診治療前 / 後分數(SOAP prePostScores)的真值表。
 *
 * 設計報告 §9 B 的驗收:「沒量保持空白(測『0 分』與『沒量』分得開);存檔往返零差異」。
 * 守四層:
 *   1. app.js 真的 normalizeSoapNote(在 vm 裡跑,相依函式自動補抓):0 ≠ 沒量、前後都沒量不存、同指標一診一筆、
 *      表單存檔(先展開原本那筆再正規化)不會清掉、正規化兩次不變。
 *   2. 就診交接匯入:交接檔的 note 帶 prePostScores → 接到病例上、正規化後原樣。
 *   3. js/prepost.js:方向只看 outcome_metrics.json 的 direction_good;不判讀門檻;超出量表範圍列錯不進統計。
 *   4. 接線:對照表、schema 投影表、契約基準、index.html 載入順序。
 * 全部虛構資料。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const PP = require("../js/prepost.js");
const H = require("../js/visit-handoff.js");
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 400) : ""}`); } };

/* ---------- 1. app.js 真的 normalizeSoapNote ---------- */
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
function grabFunction(name) {
  const start = app.indexOf("\nfunction " + name + "(");
  if (start < 0) return null;
  let depth = 0;
  for (let j = app.indexOf("{", start); j < app.length; j++) {
    if (app[j] === "{") depth++;
    else if (app[j] === "}") { depth--; if (depth === 0) return app.slice(start + 1, j + 1); }
  }
  return null;
}
function grabConst(name) {
  const m = app.match(new RegExp(`\\n(const|let) ${name} = [^\\n]*;`));
  if (m && !/[{[]\s*;?$/.test(m[0].trim())) return m[0].slice(1);
  // 多行物件 / 陣列常數(例如 OUTCOME_VERDICTS = { ... };):從開括號配對到收括號
  const start = app.search(new RegExp(`\\n(const|let) ${name} = [{\\[]`));
  if (start < 0) return m ? m[0].slice(1) : null;
  const open = app.slice(start).search(/[{[]/) + start;
  const close = app[open] === "{" ? "}" : "]";
  let depth = 0;
  for (let j = open; j < app.length; j++) {
    if (app[j] === app[open]) depth++;
    else if (app[j] === close) { depth--; if (depth === 0) return app.slice(start + 1, app.indexOf(";", j) + 1); }
  }
  return null;
}
const src = grabFunction("normalizeSoapNote");
const helper = grabFunction("normalizePrePostScores");
check("app.js 有 normalizeSoapNote 與 normalizePrePostScores(function 宣告,開機期叫得到)", !!src && !!helper);
const sandbox = { console, JSON, Array, Object, Number, String, Boolean, Date, Math, Error, RegExp, Set, Map, isFinite, parseInt, parseFloat };
vm.createContext(sandbox);
vm.runInContext(src + "\n" + helper, sandbox);
const stubbed = [];
function norm(note) {
  for (let i = 0; i < 40; i++) {
    try { return sandbox.normalizeSoapNote(note); }
    catch (e) {
      const m = /^(\w+) is not defined$/.exec(e.message || "");
      if (!m) throw e;
      const s = grabFunction(m[1]) || grabConst(m[1]);
      if (s) vm.runInContext(s, sandbox); else { sandbox[m[1]] = function () { return []; }; stubbed.push(m[1]); }
    }
  }
  throw new Error("normalizeSoapNote 相依解析不收斂");
}
const base = { id: "soap.fake1", visitDate: "2026-12-01" };
let n = norm(Object.assign({}, base, { prePostScores: [
  { metricId: "metric.pain_score", scoreBefore: 7, scoreAfter: 3, note: "虛構" },
  { metricId: "metric.stress_level", scoreBefore: 0, scoreAfter: "" },
  { metricId: "metric.sleep_quality", scoreBefore: "", scoreAfter: "  " },
  { metricId: "metric.pain_score", scoreBefore: 1, scoreAfter: 1 },
  { metricId: "", scoreBefore: 5, scoreAfter: 4 },
  { metricId: "metric.mood", scoreBefore: "6", scoreAfter: "abc" },
] }));
const pps = n.prePostScores;
check("正規化:有前後分數的保留", pps[0] && pps[0].metricId === "metric.pain_score" && pps[0].scoreBefore === 7 && pps[0].scoreAfter === 3 && pps[0].note === "虛構", pps);
check("正規化:量了 0 分是 0,沒量是 \"\"(D4 不合併)", pps.find((p) => p.metricId === "metric.stress_level") && pps.find((p) => p.metricId === "metric.stress_level").scoreBefore === 0 && pps.find((p) => p.metricId === "metric.stress_level").scoreAfter === "");
check("正規化:前後都沒量(含空白字串)的整筆不存", !pps.some((p) => p.metricId === "metric.sleep_quality"));
check("正規化:同一指標兩個部位都留(頸痛、膝痛)", pps.filter((p) => p.metricId === "metric.pain_score").length === 2);
check("正規化:一模一樣的重複只留一筆", norm(Object.assign({}, base, { prePostScores: [{ metricId: "metric.pain_score", scoreBefore: 7, scoreAfter: 3, note: "頸" }, { metricId: "metric.pain_score", scoreBefore: 7, scoreAfter: 3, note: "頸" }] })).prePostScores.length === 1);
{
  const t = norm(norm(Object.assign({}, base, { prePostScores: [{ metricId: "metric.pain_score", scoreBefore: "7/10", scoreAfter: "3/10", note: "頸" }] }))).prePostScores;
  check("正規化:不是數字的原文留在備註,正規化兩次也還在", t.length === 1 && t[0].scoreBefore === "" && t[0].note === "頸;治療前原文:7/10;治療後原文:3/10", t);
}
check("正規化:沒有指標的不存", !pps.some((p) => !p.metricId));
check("正規化:字串數字轉數字、非數字當沒量", (() => { const m = pps.find((p) => p.metricId === "metric.mood"); return m && m.scoreBefore === 6 && m.scoreAfter === ""; })());
check("正規化:不是陣列 → 空陣列", Array.isArray(norm(Object.assign({}, base, { prePostScores: "pain 7->3" })).prePostScores) && norm(Object.assign({}, base, { prePostScores: "pain 7->3" })).prePostScores.length === 0);
check("正規化:舊資料沒有這欄 → 空陣列(不是 undefined)", Array.isArray(norm(base).prePostScores) && norm(base).prePostScores.length === 0);
const twice = norm(n);
check("正規化兩次不變(冪等)", JSON.stringify(twice.prePostScores) === JSON.stringify(n.prePostScores));
// 表單存檔路徑:saveSoapFromForm 先展開原本那筆(...current)再蓋上表單欄位,最後正規化
const afterForm = norm(Object.assign({}, n, { visitDate: "2026-12-02", pulse: "虛構脈象", tcmPattern: "虛構" }));
check("表單存檔(表單上沒有這欄)不會清掉前後分數", JSON.stringify(afterForm.prePostScores) === JSON.stringify(n.prePostScores));
check("saveSoapFromForm 確實先展開原本那筆", /const nextNote = normalizeSoapNote\(\{\s*\.\.\.\(current \|\| \{\}\)/.test(app));
check("outcomeMetrics 語意沒被動到(一診一值的欄位照舊)", Array.isArray(n.outcomeMetrics) && n.outcomeMetrics.length === 0);

/* ---------- 2. 就診交接匯入帶得進來 ---------- */
const existing = [{ id: "case.fake", patientCode: "PT-FAKE-1", displayCode: "XAA", caseTitle: "虛構", status: "active", soapNotes: [{ id: "soap.old", visitDate: "2026-11-20" }] }];
const doc = H.parseHandoff({ schema: H.SCHEMA, items: [{ ref: "ref-fake-1", patientCode: "PT-FAKE-1", note: { visitDate: "2026-12-03", pointsUsed: "LI4", prePostScores: [{ metricId: "metric.pain_score", scoreBefore: 6, scoreAfter: 2, note: "" }] } }] });
const plan = H.planHandoff(existing, doc.items, {});
const applied = H.applyHandoff(existing, doc.items, plan, "2026-12-03T10:00:00.000Z");
const appliedCases = Array.isArray(applied) ? applied : (applied && (applied.cases || applied.next)) || [];
const newNote = (appliedCases.find((c) => c.id === "case.fake") || { soapNotes: [] }).soapNotes.find((x) => x.id === H.noteIdFor("ref-fake-1"));
check("交接匯入:接到既有病人的病例上", !!newNote, { plan: plan.rows || plan, keys: applied && Object.keys(applied) });
check("交接匯入:前後分數原樣帶進來、正規化後不變", newNote && JSON.stringify(norm(newNote).prePostScores) === JSON.stringify([{ metricId: "metric.pain_score", scoreBefore: 6, scoreAfter: 2, note: "" }]));

/* ---------- 3. js/prepost.js ---------- */
const metrics = JSON.parse(fs.readFileSync(path.join(ROOT, "data/clinical_cases/outcome_metrics.json"), "utf8"));
const defs = PP.metricDefs(metrics.records || metrics);
check("指標定義載得到(疼痛 0–10、降低為好)", defs.get("metric.pain_score") && defs.get("metric.pain_score").direction === "decrease" && defs.get("metric.pain_score").min === 0 && defs.get("metric.pain_score").max === 10);
const individualized = [...defs.entries()].find(([, d]) => d.direction === "");
const increasing = [...defs.entries()].find(([, d]) => d.direction === "increase");
check("有「升高為好」的指標可測", !!increasing);
{
  const inc = PP.rowsOf([{ id: "case.inc", soapNotes: [{ id: "si", prePostScores: [{ metricId: increasing[0], scoreBefore: 3, scoreAfter: 5 }] }] }], defs)[0];
  check(`升高為好的指標(${increasing[0]})3 → 5 是往好的方向(方向看指標,不是一律越低越好)`, inc && inc.direction === "better", inc);
}
check("有不判方向的指標可測(individualized / 沒寫)", !!individualized);
check("檢查:不認得的指標", PP.checkEntry({ metricId: "metric.nope", scoreBefore: 1, scoreAfter: 2 }, defs).some((e) => /不認得/.test(e)));
check("檢查:超出量表上限", PP.checkEntry({ metricId: "metric.pain_score", scoreBefore: 11, scoreAfter: 2 }, defs).some((e) => /上限/.test(e)));
check("檢查:合法的沒有錯", PP.checkEntry({ metricId: "metric.pain_score", scoreBefore: 0, scoreAfter: "" }, defs).length === 0);
const mk = (id, notes, extra) => Object.assign({ id, soapNotes: notes }, extra);
const cases = [
  mk("case.a", [
    { id: "s1", visitDate: "2026-11-01", prePostScores: [{ metricId: "metric.pain_score", scoreBefore: 8, scoreAfter: 5 }] },
    { id: "s2", visitDate: "2026-11-08", prePostScores: [{ metricId: "metric.pain_score", scoreBefore: 5, scoreAfter: 7 }] },
    { id: "s3", visitDate: "2026-11-15", prePostScores: [{ metricId: "metric.pain_score", scoreBefore: 0, scoreAfter: 0 }] },
  ]),
  mk("case.b", [
    { id: "s4", visitDate: "2026-11-02", prePostScores: [{ metricId: "metric.pain_score", scoreBefore: 6, scoreAfter: "" }, { metricId: individualized[0], scoreBefore: 3, scoreAfter: 5 }] },
    { id: "s5", visitDate: "2026-11-09", prePostScores: [{ metricId: "metric.pain_score", scoreBefore: "", scoreAfter: 4 }, { metricId: "metric.pain_score_bad", scoreBefore: 1, scoreAfter: 2 }] },
    { id: "s6", visitDate: "2026-11-10", prePostScores: [{ metricId: "metric.pain_score", scoreBefore: 12, scoreAfter: 3 }] },
  ]),
  mk("case.dep", [{ id: "s9", prePostScores: [{ metricId: "metric.pain_score", scoreBefore: 9, scoreAfter: 1 }] }], { deprecated: true }),
];
const rows = PP.rowsOf(cases, defs);
const r = (soap, metric) => rows.find((x) => x.soapId === soap && x.metricId === (metric || "metric.pain_score"));
check("疼痛 8 → 5:往好的方向(降低為好)", r("s1").paired && r("s1").change === -3 && r("s1").direction === "better");
check("疼痛 5 → 7:往不好的方向", r("s2").direction === "worse" && r("s2").change === 2);
check("0 → 0 是一組配對、沒變(0 是量了)", r("s3").paired && r("s3").direction === "same");
check("只有治療前:不算配對、沒有差值", !r("s4").paired && r("s4").change === null && r("s4").before === 6 && r("s4").after === null);
check("只有治療後:不算配對", !r("s5").paired && r("s5").after === 4);
check("不判方向的指標:有差值、沒有方向", r("s4", individualized[0]).paired && r("s4", individualized[0]).change === 2 && r("s4", individualized[0]).direction === "");
check("超出量表範圍:列錯、不算配對", !r("s6").paired && r("s6").errors.length > 0);
check("不認得的指標:列錯、不算配對", r("s5", "metric.pain_score_bad") && !r("s5", "metric.pain_score_bad").paired);
check("退役病例不算", !rows.some((x) => x.caseId === "case.dep"));
const sum = PP.summarize(rows, defs);
const pain = sum.find((s) => s.metricId === "metric.pain_score");
check("彙總:疼痛 配對 3、只有前 1、只有後 1、錯誤 1", pain.paired === 3 && pain.onlyBefore === 1 && pain.onlyAfter === 1 && pain.invalid === 1, pain);
check("彙總:好 1 / 沒變 1 / 不好 1", pain.better === 1 && pain.same === 1 && pain.worse === 1);
check("彙總:差值中位數(-3, 2, 0 → 0)", pain.medianChange === 0, pain.medianChange);
check("彙總:病例數 2(退役不算)", pain.cases === 2);
check("彙總不帶任何「臨床有意義」判讀欄位", sum.every((s) => !Object.keys(s).some((k) => /mcid|meaning|significant|threshold|clinical/i.test(k))));
const ppSrc = fs.readFileSync(path.join(ROOT, "js", "prepost.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
check("prepost.js 程式碼沒有寫死的門檻數字(例如 2 分 / 30%)", !/\b(30|0\.3)\s*%|\bmcid\b|>=?\s*2\b/i.test(ppSrc));

/* ---------- 4. 接線 ---------- */
const mapping = JSON.parse(fs.readFileSync(path.join(ROOT, "data/clinical_cases/localstorage_sqlite_mapping.json"), "utf8"));
check("對照表有 soap.prePostScores → visit_prepost_scores", mapping.mappings.some((m) => m.source_scope === "soap" && m.source_field === "prePostScores" && /visit_prepost_scores/.test(m.destination) && m.status === "mapped"));
const schema = fs.readFileSync(path.join(ROOT, "data/clinical_cases/schema.sql"), "utf8");
check("schema.sql 有 visit_prepost_scores(score_before / score_after 可為 NULL)", /CREATE TABLE IF NOT EXISTS visit_prepost_scores \([\s\S]*?score_before REAL,[\s\S]*?score_after REAL,/.test(schema));
const baseline = fs.readFileSync(path.join(ROOT, "data/audits/clinical_contract_baseline.json"), "utf8");
check("契約基準已收進 prePostScores 與新表", /prePostScores/.test(baseline) && /visit_prepost_scores/.test(baseline));
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const iP = html.indexOf('src="js/prepost.js"'), iApp = html.indexOf('src="app.js"');
check("index.html 載入 js/prepost.js(在 app.js 前,給畫面用)", iP > 0 && iP < iApp);
if (stubbed.length) console.log("(normalizeSoapNote 有抓不到、以空函式代替的相依:" + stubbed.join(", ") + ")");

console.log(`validate-prepost: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
