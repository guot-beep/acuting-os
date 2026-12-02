#!/usr/bin/env node
/* validate-deep-study.js — Phase B3 ★ 病例「深入研究」資料層的真值表(js/deep-study.js)。
 * 守:只看 ★、不產生任何反思文字、欄位清單跟 app.js / 表單同一套、預測對照配對正確、不改輸入。虛構病例。 */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const D = require("../js/deep-study.js");
const L = require("../js/learning-queue.js");
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 400) : ""}`); } };

/* ---------- 欄位清單跟 app.js / 表單同一套 ---------- */
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const block = (app.match(/const CASE_REFLECTION_QUESTIONS = \[([\s\S]*?)\];/) || [])[1] || "";
const appPairs = [...block.matchAll(/\["(\w+)",\s*"([^"]+)"\]/g)].map((m) => [m[1], m[2]]);
check("病程反思六問與 app.js CASE_REFLECTION_QUESTIONS 逐字一致(鍵、標題、順序)", JSON.stringify(appPairs) === JSON.stringify(D.CASE_REFLECTION), { app: appPairs });
for (const [key] of D.CASE_REFLECTION) check(`病程反思欄位 ${key} 在病例表單裡`, new RegExp(`name="${key}"`).test(html));
for (const [key] of D.VISIT_REASONING) {
  check(`單診欄位 ${key} 在 SOAP 正規化裡(存得下來)`, new RegExp(`${key}: String\\(value\\.${key} \\|\\| ""\\)`).test(app));
  check(`單診欄位 ${key} 在 SOAP 表單裡`, new RegExp(`name="${key}"`).test(html));
}

/* ---------- 虛構病例 ---------- */
const mkNote = (id, date, extra) => Object.assign({ id, visitDate: date }, extra);
const star = {
  id: "case.star", caseHighlight: "important", displayCode: "XAA", caseTitle: "虛構:★ 病例",
  reflectionWhatWorked: "她寫的:GB21 配 TE5 之後肩頸鬆了", reflectionWhatToStudy: "  ",
  soapNotes: [
    mkNote("n3", "2026-11-27", { outcomeVerdict: "improved", reflection: "她寫的按語" }),
    mkNote("n1", "2026-11-13", { differentialConsidered: "她寫的鑑別", ifIneffectivePlan: "若無效:加 SI3", outcomeMetrics: [{ metricId: "metric.pain_score", valueNumber: 6 }] }),
    mkNote("n2", "2026-11-20", { ifIneffectivePlan: "若無效:改用電針" }),
    mkNote("n4", "2026-12-04", { ifIneffectivePlan: "若無效:轉介 PT" }),
  ],
};
const notable = { id: "case.notable", caseHighlight: "notable", soapNotes: [mkNote("x1", "2026-11-01")] };
const dep = { id: "case.dep", caseHighlight: "important", deprecated: true, soapNotes: [] };
const empty = { id: "case.empty", caseHighlight: "important", soapNotes: [mkNote("e1", "2026-11-02")] };
const before = JSON.stringify(star);

check("只有 ★ 是深入研究病例", D.isDeepStudyCase(star) && !D.isDeepStudyCase(notable) && !D.isDeepStudyCase({ id: "x" }));
check("退役的 ★ 不算", !D.isDeepStudyCase(dep));
check("非 ★ 病例回 null(不出現框)", D.deepStudyOf(notable) === null);

const d = D.deepStudyOf(star);
check("不改輸入", JSON.stringify(star) === before);
check("反思六題都列出來,順序照表單", d.reflection.length === 6 && d.reflection.map((r) => r.key).join() === D.CASE_REFLECTION.map((p) => p[0]).join());
check("只有空白的反思不算填了", d.reflectionFilled === 1 && !d.reflection.find((r) => r.key === "reflectionWhatToStudy").filled);
check("填了的反思原文照搬", d.reflection[0].text === star.reflectionWhatWorked);
check("就診依日期排(舊到新)", d.visits.map((v) => v.soapId).join() === "n1,n2,n3,n4");
check("每診列出缺哪幾格", JSON.stringify(d.visits[0].missing) === JSON.stringify(["按語"]) && d.visits[2].missing.length === 2);
check("單診欄位填寫計數", d.visitFieldFilled.differentialConsidered === 1 && d.visitFieldFilled.reflection === 1 && d.visitFieldFilled.ifIneffectivePlan === 3, d.visitFieldFilled);

/* 預測對照 */
check("預測對照:三個「若無效」各配下一診", d.predictions.length === 3);
check("n1 的預測 ↔ n2(下一診沒判定)", d.predictions[0].fromSoapId === "n1" && d.predictions[0].nextSoapId === "n2" && d.predictions[0].status === "no_verdict");
check("n2 的預測 ↔ n3(下一診判定改善)", d.predictions[1].nextSoapId === "n3" && d.predictions[1].nextVerdictZh === "改善" && d.predictions[1].status === "has_verdict");
check("最後一診的預測 = 還等著", d.predictions[2].fromSoapId === "n4" && d.predictions[2].status === "waiting" && d.predictions[2].nextSoapId === "");
check("預測對照不判斷對錯(沒有 correct / 命中 之類的欄位)", d.predictions.every((p) => Object.keys(p).sort().join() === "fromDate,fromSoapId,nextDate,nextSoapId,nextVerdict,nextVerdictZh,plan,status"));

/* 數字只計數 */
check("事實:就診 4、有日期 4、有判定 1、有指標 1", d.facts.visits === 4 && d.facts.dated === 4 && d.facts.withVerdict === 1 && d.facts.withMetrics === 1, d.facts);
check("判定只計數(空白不算任何一類)", JSON.stringify(d.facts.verdicts) === JSON.stringify({ improved: 1 }));

/* 不產生內容:提示只能是欄位名稱 */
const labels = new Set([...D.CASE_REFLECTION, ...D.VISIT_REASONING].map((p) => p[1]));
const promptOk = (p) => { const m = p.match(/^(病程反思|單診):([^(]+)(\(\d+ 診都沒寫\))?$/); return !!m && labels.has(m[2]); };
check("提示只是欄位名稱(不是內容)", d.prompts.length > 0 && d.prompts.every(promptOk), d.prompts);
check("提示列出 5 題沒填的反思", d.prompts.filter((p) => p.startsWith("病程反思:")).length === 5);
const de = D.deepStudyOf(empty);
check("全空的 ★ 病例:三格單診欄位都提示", de.prompts.filter((p) => p.startsWith("單診:")).length === 3 && de.prompts.every(promptOk), de.prompts);
// 輸出裡每一段文字都來自輸入或固定標籤
const inputTexts = new Set(); (function walk(o) { if (typeof o === "string") inputTexts.add(o); else if (o && typeof o === "object") Object.values(o).forEach(walk); })(star);
const textFields = [...d.reflection.map((r) => r.text), ...d.visits.flatMap((v) => v.fields.map((f) => f.text)), ...d.predictions.map((p) => p.plan)].filter((t) => t);
check("輸出的每一段文字都是她寫的原文(一字不生成)", textFields.every((t) => inputTexts.has(t)), textFields.filter((t) => !inputTexts.has(t)));

/* 跟學習佇列接起來 */
const lqCases = [Object.assign({}, star, { soapNotes: star.soapNotes.concat([mkNote("n5", "2026-12-05", { referralOrSupervisorQuestion: "虛構:為什麼加 SI3?" })]) })];
const groups = L.view(L.collect({ cases: lqCases, gaps: [] }), L.emptyState());
const dq = D.deepStudyOf(lqCases[0], { learningGroups: groups });
check("列出這個病例在學習佇列裡的題目", dq.questions.some((q) => q.kind === "preceptor" && /SI3/.test(q.text) && q.status === "noted"), dq.questions);
check("別的病例的題目不混進來", D.deepStudyOf(empty, { learningGroups: groups }).questions.length === 0);

/* 一覽 */
const list = D.deepStudyList([star, notable, dep, empty]);
check("一覽只有沒退役的 ★", list.map((r) => r.caseId).sort().join() === "case.empty,case.star");
check("一覽最空的排前面", list[0].caseId === "case.empty");
check("一覽的格數:4 診 × 3 格", list.find((r) => r.caseId === "case.star").visitSlots === 12 && list.find((r) => r.caseId === "case.star").visitFilled === 5);

/* 接線(資料層:載入順序;畫面歸 Codex) */
const iD = html.indexOf('src="js/deep-study.js"'), iApp = html.indexOf('src="app.js"');
check("index.html 載入 js/deep-study.js(在 app.js 前,給畫面用)", iD > 0 && iD < iApp);

console.log(`validate-deep-study: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
