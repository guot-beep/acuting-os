#!/usr/bin/env node
/* validate-phase-c.js — Phase C 資料層真值表(C1 病例篩選與並列比較、C2 依看診地點的 SOAP 預設區塊、C3 月誌代表病例)。
 * 驗收標準(docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md §9 C):篩選結果與 practice-audit 同一函式;比較檢視不補任何缺值。
 * 全部虛構病例。畫面歸 Codex,這支只守資料層與「表單區塊找得到」。 */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const PA = require("../js/practice-audit.js");
const CC = require("../js/case-compare.js");
const SM = require("../js/soap-site-modes.js");
const J = require("../js/monthly-journal.js");
const PP = require("../js/prepost.js");
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 400) : ""}`); } };

/* ---------- 虛構病例 ---------- */
const v = (id, date, extra) => Object.assign({ id, visitDate: date }, extra);
const cases = [
  { id: "case.a", displayCode: "XAA", caseTitle: "虛構:頸痛", clinicSite: "external", caseHighlight: "important", westernConditions: ["cond.fake_neck"], soapNotes: [
    v("a1", "2026-11-03", { acupointLinks: ["ST36", "SP6", "GB21"], formulaLinks: ["formula.fake_a"], herbLinks: ["herb.fake_x"], tcmPatternSelections: [{ patternId: "pattern.qi_stag" }], tcmPatternLinks: ["pattern.ignored_when_selections"], outcomeVerdict: "improved",
      outcomeMetrics: [{ metricId: "metric.pain_score", valueNumber: 7 }], prePostScores: [{ metricId: "metric.pain_score", scoreBefore: 7, scoreAfter: 4 }] }),
    v("a2", "2026-11-10", { acupointLinks: [" ST36 ", ""], tcmPatternLinks: ["pattern.qi_stag"], outcomeMetrics: [{ metricId: "metric.pain_score", valueNumber: 5 }] }),
    v("a3", "", { acupointLinks: ["SP6"], outcomeMetrics: [{ metricId: "metric.pain_score", valueNumber: 1 }] }),
  ] },
  { id: "case.b", displayCode: "XBB", caseTitle: "虛構:失眠", clinicSite: "bastyr", caseHighlight: "notable", soapNotes: [
    v("b1", "2026-11-05", { acupointLinks: ["HT7", "SP6"], formulaLinks: ["formula.fake_a"], westernConditionLinks: ["cond.fake_insomnia"], outcomeVerdict: "no_change" }),
    v("b2", "2026-12-01", { acupointLinks: ["HT7"] }),
  ] },
  { id: "case.c", displayCode: "XCC", caseTitle: "虛構:腰痛", clinicSite: "external", soapNotes: [
    v("c1", "2026-11-20", { acupointLinks: ["BL23", "ST36"] }),
  ] },
  { id: "case.d", displayCode: "XDD", caseTitle: "虛構:日期都沒填", soapNotes: [v("d1", "", { acupointLinks: ["LI4"] })] },
  { id: "case.old", deprecated: true, caseHighlight: "important", soapNotes: [v("o1", "2026-11-04", { acupointLinks: ["ST36", "SP6"] })] },
];
const before = JSON.stringify(cases);

/* ---------- C1:visitLinks(月審與篩選共用) ---------- */
const L1 = PA.visitLinks(cases[0].soapNotes[0]);
check("visitLinks:證型優先讀結構化選擇(有選擇就不看扁平 links)", JSON.stringify(L1.patterns) === JSON.stringify(["pattern.qi_stag"]));
check("visitLinks:沒有選擇才退回扁平 links", JSON.stringify(PA.visitLinks(cases[0].soapNotes[1]).patterns) === JSON.stringify(["pattern.qi_stag"]));
check("visitLinks:去空白、丟空字串", JSON.stringify(PA.visitLinks(cases[0].soapNotes[1]).points) === JSON.stringify(["ST36"]));
check("visitLinks:中藥只讀結構化 herbLinks", JSON.stringify(L1.herbs) === JSON.stringify(["herb.fake_x"]));
check("visitLinks:空的 / 壞的 note 不拋錯", PA.visitLinks(null).points.length === 0 && PA.visitLinks({}).patterns.length === 0);

/* ---------- C1:篩選 ---------- */
const f1 = CC.filterCases(cases, { points: ["ST36", "SP6"], mode: "all" }, PA);
check("all = 同一診同時有:只有 a1(a2 只有 ST36、a3 只有 SP6)", f1.length === 1 && f1[0].caseId === "case.a" && f1[0].matched.map((m) => m.soapId).join() === "a1", f1);
const f2 = CC.filterCases(cases, { points: ["ST36", "SP6"], mode: "any" }, PA);
check("any = 任一:a、b、c 三個病例", f2.map((r) => r.caseId).sort().join() === "case.a,case.b,case.c", f2.map((r) => r.caseId));
check("any:符合的就診多的病例排前面", f2[0].caseId === "case.a" && f2[0].matched.length === 3);
check("符合的就診依日期新到舊(沒日期的排最後)", f2[0].matched.map((m) => m.soapId).join() === "a2,a1,a3", f2[0].matched.map((m) => m.soapId));
check("大小寫不分(st36 = ST36):a、c", CC.filterCases(cases, { points: ["st36"] }, PA).map((r) => r.caseId).sort().join() === "case.a,case.c");
check("退役病例不列", !f2.some((r) => r.caseId === "case.old"));
check("沒有條件 → 空(不是全部病例)", CC.filterCases(cases, {}, PA).length === 0);
check("看診地點篩選", CC.filterCases(cases, { points: ["ST36"], clinicSite: "external" }, PA).map((r) => r.caseId).sort().join() === "case.a,case.c");
check("西醫病名也看病例層 westernConditions", CC.filterCases(cases, { conditions: ["cond.fake_neck"] }, PA).map((r) => r.caseId).join() === "case.a");
check("西醫病名看每診連結", CC.filterCases(cases, { conditions: ["cond.fake_insomnia"] }, PA).map((r) => r.caseId).join() === "case.b");
check("跨類別 all:方劑 + 穴位同一診", CC.filterCases(cases, { formulas: ["formula.fake_a"], points: ["HT7"] }, PA).map((r) => r.caseId).join() === "case.b");
check("命中明細標出是哪一類的哪一個", JSON.stringify(f1[0].matched[0].hits) === JSON.stringify({ points: ["st36", "sp6"] }), f1[0].matched[0].hits);
let threwNoPA = false; try { CC.filterCases(cases, { points: ["ST36"] }, null); } catch (_) { threwNoPA = true; }
check("沒有 practice-audit 就拒絕(不准自己另寫一套規則)", threwNoPA);
check("篩選不改輸入", JSON.stringify(cases) === before);

/* 與月審同一套:每個穴位,月審的「幾診 / 幾個病例」= 篩選結果 */
const audit = PA.computePracticeAudit({ cases: cases.filter((c) => !c.deprecated) });
const mismatches = [];
for (const u of audit.mostUsed.points) {
  const r = CC.filterCases(cases, { points: [u.id] }, PA);
  const visits = r.reduce((n, x) => n + x.matched.length, 0);
  if (visits !== u.visits || r.length !== u.cases) mismatches.push({ id: u.id, audit: [u.visits, u.cases], filter: [visits, r.length] });
}
check("每個穴位:月審的就診數 / 病例數 = 篩選結果(同一函式)", audit.mostUsed.points.length >= 4 && mismatches.length === 0, mismatches);
for (const u of audit.mostUsed.patterns) {
  const r = CC.filterCases(cases, { patterns: [u.id] }, PA);
  check(`證型 ${u.id}:月審 = 篩選`, r.reduce((n, x) => n + x.matched.length, 0) === u.visits && r.length === u.cases);
}

/* ---------- C1:並列比較(不補缺值) ---------- */
const metrics = JSON.parse(fs.readFileSync(path.join(ROOT, "data/clinical_cases/outcome_metrics.json"), "utf8"));
const defs = PP.metricDefs(metrics.records || metrics);
const cmp = CC.compareCases(cases, ["case.a", "case.b", "case.nope"], PA, { prePost: PP, metricDefs: defs });
check("找不到的病例列在 missing,不默默略過", JSON.stringify(cmp.missing) === JSON.stringify(["case.nope"]));
check("兩欄(a、b)", cmp.columns.map((c) => c.caseId).join() === "case.a,case.b");
const A = cmp.columns[0], B = cmp.columns[1];
check("共同穴位 = 兩個都有(SP6)", JSON.stringify(cmp.shared.points) === JSON.stringify(["SP6"]), cmp.shared.points);
check("各自獨有", JSON.stringify(cmp.unique.points["case.a"]) === JSON.stringify(["GB21", "ST36"]) && JSON.stringify(cmp.unique.points["case.b"]) === JSON.stringify(["HT7"]));
check("穴位依用過的診數排序(ST36 2 診、SP6 2 診在前)", A.points[0].visits === 2 && A.points.find((p) => p.id === "GB21").visits === 1);
check("首末值只用有日期的就診(沒日期的 a3 不進):7 → 5", A.metricFirstLast["metric.pain_score"].first === 7 && A.metricFirstLast["metric.pain_score"].last === 5 && A.metricFirstLast["metric.pain_score"].measurements === 2, A.metricFirstLast);
check("沒量過的指標不出現(不補 0)", !("metric.pain_score" in B.metricFirstLast) && Object.keys(B.metricFirstLast).length === 0);
check("沒日期的就診照實計數", A.undatedVisits === 1 && A.visits === 3);
check("判定只計數,空白另計(空白 ≠ 沒改善)", A.verdicts.improved === 1 && A.verdictBlank === 2 && B.verdicts.no_change === 1 && B.verdictBlank === 1);
check("沒有的東西是 null / 空,不是 0 或「無」", B.herbs.length === 0 && B.caseHighlight === "notable" && CC.compareCases(cases, ["case.c", "case.b"], PA).columns[0].caseHighlight === null);
check("同一診前後分數彙總帶進比較(有給模組時)", A.prePost && A.prePost[0].paired === 1 && A.prePost[0].better === 1);
check("沒給前後分數模組 → null(不假裝算過)", CC.compareCases(cases, ["case.a", "case.c"], PA).columns[0].prePost === null);
let t1 = false; try { CC.compareCases(cases, ["case.a"], PA); } catch (_) { t1 = true; }
let t5 = false; try { CC.compareCases(cases, ["case.a", "case.b", "case.c", "x", "y"], PA); } catch (_) { t5 = true; }
check("比較只收 2–4 個病例", t1 && t5);
{
  const D = CC.compareCases(cases, ["case.d", "case.c"], PA).columns[0];
  check("就診都沒日期:首次 / 末次是 null(不補 0、不拿建立日期頂)", D.firstVisit === null && D.lastVisit === null && D.undatedVisits === 1, D);
}
check("退役病例不能拿來比(列在 missing)", CC.compareCases(cases, ["case.a", "case.old"], PA).missing.join() === "case.old");
check("比較不改輸入", JSON.stringify(cases) === before);

/* ---------- C2:依看診地點的 SOAP 預設區塊 ---------- */
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const fStart = html.indexOf('id="soapForm"'), fEnd = html.indexOf("</form>", fStart);
const form = fStart > 0 && fEnd > fStart ? html.slice(fStart, fEnd) : "";
check("index.html 找得到 SOAP 表單", form.length > 1000);
// 一個位置在不在某個 <details> 裡:往前數 <details 與 </details> 的差
const insideDetails = (pos) => (form.slice(0, pos).match(/<details\b/g) || []).length - (form.slice(0, pos).match(/<\/details>/g) || []).length > 0;
for (const [key, s] of Object.entries(SM.SECTIONS)) {
  let pos = -1;
  if (s.id) pos = form.indexOf(`id="${s.id}"`);
  else if (s.field) pos = form.indexOf(`name="${s.field}"`);
  else if (s.navLabel) pos = form.indexOf(`data-nav-label="${s.navLabel}"`);
  check(`區塊 ${key}(${s.zh})在 SOAP 表單裡找得到`, pos >= 0, s);
  if (pos >= 0 && s.collapsible && !s.id) check(`區塊 ${key} 的欄位確實在一個可收合的 <details> 裡`, insideDetails(pos));
  if (pos >= 0 && s.id) check(`區塊 ${key} 的 id 是一個 <details>`, new RegExp(`<details[^>]*id="${s.id}"`).test(form));
  if (pos >= 0 && s.collapsible === false && s.field) check(`區塊 ${key} 一直顯示(不在 <details> 裡)`, !insideDetails(pos));
}
for (const [site, m] of Object.entries(SM.MODES)) {
  check(`模式 ${site}:open / focus / emphasize 引用的區塊都存在`, [...m.open, ...m.emphasize, ...(m.focus ? [m.focus] : [])].every((k) => SM.SECTIONS[k]));
  check(`模式 ${site}:只展開可收合的區塊`, m.open.every((k) => SM.SECTIONS[k].collapsible));
  check(`模式 ${site}:沒有任何「收合」指令(只會展開,不會藏)`, !Object.keys(m).some((k) => /close|collapse|hide/i.test(k)));
}
const mb = SM.modeFor({ clinicSite: "bastyr" });
check("Bastyr:預設展開西醫檢查與西醫病名 / 安全旗標", mb.open.join() === "exam,dxFlags" && mb.focus === "exam");
const me = SM.modeFor({ clinicSite: "external" });
check("外部診所:先跳到上次治療,強調轉介 / 督導問題", me.focus === "carry" && me.emphasize.includes("supervisorQuestion") && me.open.length === 0);
check("活動義診:交給自己的快速流", SM.modeFor({ clinicSite: "outreach" }).handledBy === "outreach-quick-flow");
const mx = SM.modeFor({ clinicSite: "mars" });
check("不認得 / 沒填地點 = 現在的預設(什麼都不多開)", mx.site === "" && mx.open.length === 0 && SM.modeFor({}).open.length === 0);
mb.open.push("needling");
check("回傳的是副本(呼叫端改它不影響表)", SM.modeFor({ clinicSite: "bastyr" }).open.join() === "exam,dxFlags");
const sites = Object.keys((require("../js/case-search.js").CLINIC_SITES) || {});
check("每個看診地點都有對應的模式", sites.length >= 4 && sites.every((s) => SM.MODES[s]), sites);

/* ---------- C3:月誌代表病例 ---------- */
const cand = J.representativeCandidates(cases, "2026-11");
check("候選:這個月有就診的病例(a、b、c;退役不列)", cand.map((x) => x.caseId).join() === "case.a,case.b,case.c", cand.map((x) => x.caseId));
check("★ 排第一、✨ 其次", cand[0].starred && cand[0].caseHighlight === "important" && cand[1].caseHighlight === "notable");
check("當月就診數(沒日期的不算這個月)", cand[0].visitsThisMonth === 2);
check("12 月只有 b", J.representativeCandidates(cases, "2026-12").map((x) => x.caseId).join() === "case.b");
check("月份格式不對 → 空", J.representativeCandidates(cases, "2026-13").length === 0 && J.representativeCandidates(cases, "").length === 0);
check("候選只帶病例原有資料,不產生文字", cand.every((x) => Object.keys(x).sort().join() === "caseHighlight,caseId,caseTitle,displayCode,starred,visitsThisMonth"));
const jd = { months: [
  { month: "2026-10", highlights: [{ caseId: "case.a", note: "她寫的:十月" }] },
  { month: "2026-11", highlights: [{ caseId: "case.b", note: "" }, { caseId: "case.a", note: "她寫的:十一月" }] },
  { month: "2026-12", highlights: [] },
] };
const mh = J.monthsHighlighting(jd, "case.a");
check("反查:被選為代表病例的月份(新到舊)、附原話", JSON.stringify(mh) === JSON.stringify([{ month: "2026-11", note: "她寫的:十一月" }, { month: "2026-10", note: "她寫的:十月" }]), mh);
check("反查:沒被選過 → 空", J.monthsHighlighting(jd, "case.c").length === 0 && J.monthsHighlighting(jd, "").length === 0);

/* ---------- 接線 ---------- */
const order = (s) => html.indexOf(`src="${s}"`);
check("index.html 載入 case-compare.js、soap-site-modes.js(資料層,在 app.js 前)", order("js/case-compare.js") > 0 && order("js/soap-site-modes.js") > 0 && order("js/case-compare.js") < order("app.js") && order("js/soap-site-modes.js") < order("app.js"));
check("practice-audit.js 在 case-compare.js 之前載入", order("js/practice-audit.js") > 0 && order("js/practice-audit.js") < order("js/case-compare.js"));

console.log(`validate-phase-c: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
