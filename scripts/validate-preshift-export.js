#!/usr/bin/env node
/* validate-preshift-export.js — 診前唯讀匯出 acuting-preshift-export-v1(js/preshift-export.js)真值表。
 * 2026-12-09 Ting Workflow Update「一班只匯入一次」:診前不正式匯入病例,只匯出一份私有檔貼進當天的 ChatGPT 對話。
 *
 *   X. 內容:身分(代號、F39、標題、時段)/ 診斷各標來源 / 安全 / 上次治療(逐組用穴原文、方藥開立狀態)/ 最近 3 次用穴 /
 *      歷史療效 / 本次要問 / 學習層只帶已審閱的。來源是 clinicalBriefView 同一個 build() 結果(逐項跟 build 直接算的比)。
 *      不帶:出生年月、聯絡方式、保險、計費碼、未審閱的 AI 推論;當天與之後的就診不進來(before 切面)。
 *   Y. 唯讀:輸入 deep-freeze 照樣跑、儲存 spy 寫入 0 次、同一個輸入兩次輸出逐字相同、輸入前後 JSON 不變。
 *   W. 接線:app.js preshiftExport 走 clinicalBriefView(item, date, true)(跟 js/preshift-ui.js 同一個呼叫)、index.html 載入、
 *      模組原始碼不碰儲存 / 時鐘 / 網路。
 * 全部虛構病例,不讀任何真實資料、不連任何雲端。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const X = require("../js/preshift-export.js");
const B = require("../js/clinical-brief-ui.js");
const P = require("../js/preshift.js");
const L = require("../js/case-learning.js");
const A = require("../js/auto-link.js");
const CS = require("../js/case-search.js");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) pass++;
  else { fail++; console.log("FAIL", name, detail !== undefined ? "→ " + JSON.stringify(detail).slice(0, 600) : ""); }
}
const clone = (v) => JSON.parse(JSON.stringify(v));
const deepFreeze = (o) => { if (o && typeof o === "object" && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(deepFreeze); } return o; };
const DATE = "2026-12-10", GEN = "2026-12-10T07:30:00.000Z";

// ── 虛構病例 ───────────────────────────────────────────────────────────
const CASE_A = {
  id: "case.fx-ex-a", patientCode: "PT-FX9201", displayCode: "ZQX", sex: "F", birthYearMonth: "1987-05", caseTitle: "Fictional neck pain",
  chiefComplaint: "Fictional neck stiffness", westernConditions: ["Fictional cervicalgia"], easternDiseases: ["項痹(虛構)"], tcmPatterns: ["Fictional liver qi stagnation"],
  safetyFlags: ["Fictional anticoagulant use"], allergyStatus: "has", allergies: "Fictional penicillin",
  currentMeds: "Fictional warfarin 5mg daily\nInsurance: Fictional Mutual member id FX12345",
  soapNotes: [
    { id: "soap.fx-ex-a1", visitDate: "2026-11-10", tcmPattern: "Fictional pattern A1", treatmentPrinciple: "Fictional principle A1",
      pointsUsed: "Set 1: 15 min\nGB-20 / 風池\nSet 2: 20 min\nLI-4 / 合谷", outcomes: "Fictional better after A1",
      prePostScores: [{ metricId: "metric.nrs_pain", scoreBefore: 6, scoreAfter: 3 }], formulaHerbs: "Fictional formula A 6g",
      referralOrSupervisorQuestion: "Provider: Dr. Fiction\nCPT 97810 x1\nFictional question about neck", plan: "Fictional plan A1\nCPT 97811" },
    { id: "soap.fx-ex-a2", visitDate: "2026-11-24", tcmPattern: "Fictional pattern A2", pointsUsed: "Set 1: GB-21 / 肩井", outcomes: "Fictional same after A2",
      formulaHerbs: "Fictional formula B\nnot confirmed as issued", referralOrSupervisorQuestion: "Provider: Dr. Second" },
    { id: "soap.fx-ex-a3", visitDate: "2026-12-01", treatmentPrinciple: "Fictional principle A3 — full text kept, not clipped at eighty characters by the export layer at all",
      pathomechanism: "Fictional recorded pathomechanism A3", pointsUsed: "Set 1: 10 min\nST-36 / 足三里 (B)\nSet 2: 耳穴神門(虛構)",
      modalities: "Fictional cupping", technique: "Fictional even method", outcomeMetrics: [{ metricId: "metric.nrs_pain", valueNumber: 4 }],
      referralOrSupervisorQuestion: "Provider: Dr. Fiction\nFictional ask about sleep\nPatient phone 206-555-0147\nEmail fx.patient@example.test" },
    { id: "soap.fx-ex-a4", visitDate: DATE, subjective: "SAME-DAY-SENTINEL", pointsUsed: "Set 1: SAME-DAY-SENTINEL" },
    { id: "soap.fx-ex-a5", visitDate: "2026-12-15", subjective: "FUTURE-SENTINEL", pointsUsed: "Set 1: FUTURE-SENTINEL" },
  ],
};
const CASE_B = { id: "case.fx-ex-b", patientCode: "PT-FX9202", displayCode: "ZQW", sex: "M", caseTitle: "Fictional first visit", chiefComplaint: "Fictional low back pain", soapNotes: [] };
const CASE_C = { id: "case.fx-ex-c", patientCode: "PT-FX9203", displayCode: "ZQV", caseTitle: "Fictional clean case", chiefComplaint: "Fictional headache",
  tcmPatterns: ["Fictional pattern C"], soapNotes: [
    { id: "soap.fx-ex-c1", visitDate: "2026-12-02", pointsUsed: "Set 1: LR-3 / 太衝", followUp: "Fictional recheck headache frequency",
      referralOrSupervisorQuestion: "Provider: Dr. Fiction\nFictional ask about triggers" }] };
const CASES = [CASE_A, CASE_B, CASE_C];
const LEARN = { version: 1, notes: {
  "soap.fx-ex-a3": { caseId: CASE_A.id, visitDate: "2026-12-01", items: [
    { id: "r1", section: "tcm.pathogenesis", source: "ai_learning", review: "reviewed", author: "ChatGPT", createdAt: GEN, en: "REVIEWED-LEARN fictional", zh: "已審閱(虛構)" },
    { id: "u1", section: "tcm.pathogenesis", source: "ai_learning", review: "unreviewed", en: "UNREVIEWED-AI-SENTINEL", zh: "未審閱(虛構)" },
    { id: "u2", section: "tcm.pathogenesis", source: "ai_learning", en: "NO-REVIEW-FIELD-SENTINEL", zh: "沒標審閱(虛構)" },
    { id: "t1", section: "teaching", source: "preceptor_teaching", review: "confirmed_by_preceptor", by: "Dr. Fiction", date: "2026-12-01", mode: "paraphrase",
      en: "CONFIRMED-TEACHING fictional", zh: "督導確認(虛構)" },
  ] },
  "soap.fx-ex-a4": { caseId: CASE_A.id, visitDate: DATE, items: [
    { id: "s1", section: "tcm.pathogenesis", source: "ai_learning", review: "reviewed", en: "SAME-DAY-LEARN-SENTINEL", zh: "當天(虛構)" }] },
} };
const metricLabel = (id) => (id === "metric.nrs_pain" ? "NRS 疼痛(虛構標籤)" : String(id));
// app.js clinicalBriefView 的同一組參數(虛構版):forNote / unconfirmedRx / summaryOptions
const viewFor = (cases, learnRaw) => {
  const reader = L.createReader({ read: () => learnRaw, cases: () => cases });
  return (item) => B.build(item, { date: DATE, before: true, forNote: (id) => reader.forNote(id), unconfirmedRx: A.unconfirmedRx,
    summaryOptions: { today: DATE, caseSearch: CS, metricLabel } }, P);
};
const PICKS = [{ caseId: CASE_A.id, time: "09:00" }, { caseId: CASE_B.id, time: "10:30" }, { caseId: CASE_C.id, time: "11:15" },
  { caseId: "case.fx-nope", time: "12:00" }, { caseId: CASE_A.id, time: "13:00" }];
const input = (over) => Object.assign({ date: DATE, generatedAt: GEN, picks: PICKS, cases: CASES, view: viewFor(CASES, JSON.stringify(LEARN)), metricLabel }, over || {});

const out = X.build(input());
const d = out.data, pa = d.patients[0], pb = d.patients[1], pc = d.patients[2];
const all = out.json + "\n" + out.markdown;

// ── X. 內容 ────────────────────────────────────────────────────────────
{
  check("X1 schema / 日期 / 產生時間", d.schema === "acuting-preshift-export-v1" && d.date === DATE && d.generatedAt === GEN);
  check("X2 勾了 5 個:匯出 3 位;找不到的、重複勾的列在 skipped", d.patients.length === 3 && d.skipped.length === 2
    && /找不到/.test(d.skipped[0].reason) && /兩次/.test(d.skipped[1].reason), d.skipped);
  check("X3 身分:編號、病例、顯示代號、性別年齡、標題、時段", pa.time === "09:00" && pa.identity.patientCode === "PT-FX9201" && pa.identity.caseId === CASE_A.id
    && pa.identity.displayCode === "ZQX" && pa.identity.sexAge === "F39" && pa.identity.caseTitle === "Fictional neck pain", pa.identity);
  check("X4 不帶出生年月(只有 F39)", !/1987/.test(all) && !/birthYear/.test(out.json));
  check("X5 診斷各標來源:西醫 / 中醫病名 / 證型都是 recorded + 欄位名", pa.diagnosis.western.items.join() === "Fictional cervicalgia" && pa.diagnosis.western.source === "recorded"
    && pa.diagnosis.western.field === "case.westernConditions" && pa.diagnosis.tcmDisease.items.join() === "項痹(虛構)" && pa.diagnosis.tcmPattern.field === "case.tcmPatterns");
  check("X6 最近一次原記證型:日期與 Provider(今天之前、有寫證型的那一診)", pa.diagnosis.lastRecordedPattern && pa.diagnosis.lastRecordedPattern.text === "Fictional pattern A2"
    && pa.diagnosis.lastRecordedPattern.visitDate === "2026-11-24" && pa.diagnosis.lastRecordedPattern.provider === "Provider: Dr. Second", pa.diagnosis.lastRecordedPattern);
  check("X7 安全:旗標、過敏、目前用藥(保險那一行拿掉)", pa.safety.flags.join() === "Fictional anticoagulant use" && pa.safety.allergies.text === "Fictional penicillin"
    && pa.safety.currentMeds === "Fictional warfarin 5mg daily", pa.safety);
  check("X8 交互檢查沒跑 → 明說沒跑(不假裝比對過)", pa.safety.interactionChecked === false && /沒有檢查：檢查未完成/.test(out.markdown) && pa.safety.interactionStatus === "not_checked");
  // 用真引擎 + 最小知識庫:沒有西藥 / 上次沒有處方可比 / 有缺口 / 全部比得到,四種狀態都要分得出來(2026-12-24)
  {
    const IC = require("../js/interaction-check.js");
    const K = { pharmDrugs: { records: [{ id: "drug.fx_flagged", name_zh: "虛構藥甲", integrative_clinical_flags: ["fx"], acupuncture_note_zh: "虛構注意" }, { id: "drug.fx_blank", name_zh: "虛構藥乙" }] },
      herbs: { records: [{ id: "herb.fx", name_zh: "虛構藥材", safety_flags: ["fx_herb"] }] }, formulas: { records: [] }, supplementRecords: { records: [] },
      integrativeFlagCrosswalk: { risk_classes: [{ id: "fx", name_zh: "虛構類", drug_flags: ["other"], herb_flags: ["fx_herb"] }, { id: "fx2", name_zh: "虛構類二", drug_flags: ["fx"], herb_flags: ["none"] }], drug_flag_labels: {} } };
    const run = (agentIds, herbLinks) => {
      const item = { id: "case.fx-ex-ic", patientCode: "PT-FX9209", displayCode: "ZQT", caseTitle: "Fictional interaction case", agentExposures: agentIds.map((agentId) => ({ id: "e." + agentId, agentId, status: "current" })),
        soapNotes: [{ id: "soap.fx-ic", visitDate: "2026-12-01", herbLinks }] };
      const interactionCheck = (it, last) => IC.check(K, { exposures: it.agentExposures, formulaLinks: [], herbLinks: (last && last.herbLinks) || [] });
      const view = (it) => B.build(it, { date: DATE, before: true, unconfirmedRx: A.unconfirmedRx, summaryOptions: { today: DATE, caseSearch: CS, metricLabel, interactionCheck } }, P);
      const o = X.build({ date: DATE, generatedAt: GEN, picks: [{ caseId: item.id, time: "09:00" }], cases: [item], view, metricLabel });
      return { s: o.data.patients[0].safety, md: o.markdown };
    };
    const none = run([], ["herb.fx"]), noRx = run(["drug.fx_flagged"], []), gap = run(["drug.fx_blank"], ["herb.fx"]), full = run(["drug.fx_flagged"], ["herb.fx"]);
    check("X8b 用藥清單沒有西藥 → 不說「已比對」", none.s.interactionChecked === false && /沒有檢查：用藥資料未填寫/.test(none.s.interactionNote) && !/已比對|已完成/.test(none.md) && none.md.includes(none.s.interactionNote), none.s.interactionNote);
    check("X8c 上次沒有處方可比 → 不說「已比對」", noRx.s.interactionChecked === false && /沒有檢查：目前沒有可供比對的藥物組合/.test(noRx.s.interactionNote) && !/已比對|已完成/.test(noRx.md), noRx.s.interactionNote);
    check("X8d 藥卡什麼都沒標、一項都沒比 → 沒有檢查,而且點名", gap.s.interactionChecked === false && /沒有檢查：缺少必要的風險比對資料/.test(gap.md) && /虛構藥乙\(藥卡沒有標風險類別\)/.test(gap.md), gap.s);
    check("X8e 只比到風險類別、藥卡沒有配對資料 → 資料不足,而且點名", full.s.interactionStatus === "insufficient_data" && /資料不足，僅完成部分比對/.test(full.s.interactionNote) && /虛構藥甲\(藥卡沒有記載/.test(full.md), full.s);
  }
  const direct = viewFor(CASES, JSON.stringify(LEARN))(CASE_A);
  check("X9 上次治療 = build 的 last(2026-12-01):天數、Provider", pa.lastTreatment.visitDate === "2026-12-01" && pa.lastTreatment.daysSince === 9
    && pa.lastTreatment.provider === direct.summary.last.provider && direct.last.id === "soap.fx-ex-a3", pa.lastTreatment);
  check("X10 治則 / 病機原文不截斷", pa.lastTreatment.treatmentPrinciple === CASE_A.soapNotes[2].treatmentPrinciple && pa.lastTreatment.pathomechanism === "Fictional recorded pathomechanism A3");
  check("X11 逐組用穴 = summarizeCase 的 quick.treatment.sets(原文一字不改)", JSON.stringify(pa.lastTreatment.sets) === JSON.stringify(direct.summary.quick.treatment.sets)
    && pa.lastTreatment.sets.length === 2 && /耳穴神門/.test(pa.lastTreatment.sets[1].items), pa.lastTreatment.sets);
  check("X12 方藥開立狀態:已開立 = 11/10、not confirmed as issued = 11/24(照實標)", pa.lastTreatment.herbs.issued && pa.lastTreatment.herbs.issued.visitDate === "2026-11-10"
    && pa.lastTreatment.herbs.notConfirmed && pa.lastTreatment.herbs.notConfirmed.visitDate === "2026-11-24" && pa.lastTreatment.herbs.notConfirmed.status === "not confirmed as issued", pa.lastTreatment.herbs);
  check("X13 最近 3 次用穴:由新到舊,不含今天與之後", pa.recentPoints.map((r) => r.visitDate).join() === "2026-12-01,2026-11-24,2026-11-10"
    && JSON.stringify(pa.recentPoints[2].sets) === JSON.stringify(P.pointSets(CASE_A.soapNotes[0].pointsUsed)), pa.recentPoints.map((r) => r.visitDate));
  check("X14 療效:outcomes、前後分數、指標(指標名稱用 metricLabel)", pa.outcomes.length === 3 && pa.outcomes[2].prePost[0].metric === "NRS 疼痛(虛構標籤)"
    && pa.outcomes[2].prePost[0].before === "6" && pa.outcomes[2].prePost[0].after === "3" && pa.outcomes[0].metrics[0].value === "4", pa.outcomes);
  const directC = viewFor(CASES, JSON.stringify(LEARN))(CASE_C);
  check("X15 本次要問 = summarizeCase 已算出的 quick.ask(逐條相同)", JSON.stringify(pc.ask) === JSON.stringify(directC.summary.quick.ask.map((a) => ({ text: a.text, source: a.source })))
    && pc.ask.some((a) => /triggers/.test(a.text)) && pc.ask.some((a) => /recheck/.test(a.text)), pc.ask);
  check("X16 注意事項 / 可能遇到的問題 = summarizeCase 的 attention / drafts.problems", pc.safety.attention.length === directC.summary.attention.length
    && pc.safety.problems.length === directC.summary.drafts.problems.length);
  check("X17 學習層只帶已審閱的(reviewed / confirmed_by_preceptor)", /REVIEWED-LEARN/.test(all) && /CONFIRMED-TEACHING/.test(all)
    && !/UNREVIEWED-AI-SENTINEL/.test(all) && !/NO-REVIEW-FIELD-SENTINEL/.test(all), pa.learning);
  const rawItems = L.createReader({ read: () => JSON.stringify(LEARN), cases: () => CASES }).forNote("soap.fx-ex-a3");
  check("X17b 虛構學習項目 4 項都是合格形狀(上一條的「沒帶」不是因為形狀不合格被濾掉)", rawItems && rawItems.learning.items.length === 4, rawItems);
  check("X18 學習項目掛回就診日、不帶 author / createdAt", pa.learning.length === 2 && pa.learning.every((x) => x.visitDate === "2026-12-01" && !("author" in x) && !("createdAt" in x)));
  check("X19 今天與之後的就診(含當天的學習項目)都不進來", !/SAME-DAY/.test(all) && !/FUTURE-SENTINEL/.test(all));
  check("X20 計費碼、電話、email、保險字樣整行拿掉", !/CPT|9781[01]|206-555-0147|example\.test|Insurance|member id/i.test(all));
  check("X21 拿掉的行數有記(每位與總數),內容不轉述:保險 1 + 電話 1 + email 1", pa.redactedLines === 3 && d.redactedLines === pa.redactedLines + pb.redactedLines + pc.redactedLines
    && /整行拿掉/.test(out.markdown), [pa.redactedLines, d.redactedLines]);
  check("X22 同一行沒有敏感字樣的部分照留(問題的其他行還在)", pa.ask.some((a) => /sleep/.test(a.text)));
  check("X23 初診(今天之前沒有就診)→ lastTreatment null,Markdown 寫初診", pb.lastTreatment === null && pb.recentPoints.length === 0 && /初診/.test(out.markdown));
  check("X24 Markdown 每位一段:時段 · 顯示代號 · 編號 · F39 · 標題", out.markdown.includes("## 1. 09:00 · ZQX · PT-FX9201 · F39 · Fictional neck pain")
    && out.markdown.includes("## 2. 10:30 · ZQW · PT-FX9202") && out.markdown.includes("## 3. 11:15 · ZQV · PT-FX9203"));
  check("X25 Markdown 帶逐組用穴原文與 not confirmed as issued", out.markdown.includes("ST-36 / 足三里 (B)") && /not confirmed as issued/.test(out.markdown));
  check("X26 JSON 字串 = data 的 JSON", out.json === JSON.stringify(d, null, 2));
  const throwsWith = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };
  check("X27 沒日期 / 壞日期 → 丟錯", throwsWith(() => X.build(input({ date: "" })), /日期/) && throwsWith(() => X.build(input({ date: "2026-02-30" })), /日期/));
  check("X28 沒給 view → 丟錯", throwsWith(() => X.build(input({ view: undefined })), /view/));
  check("X29 view 用錯切面(before = false 或別的日期)→ 丟錯,不匯出", throwsWith(() => X.build(input({ view: (item) => B.build(item, { date: DATE, before: false, summaryOptions: { today: DATE } }, P) })), /before/)
    && throwsWith(() => X.build(input({ view: (item) => B.build(item, { date: "2026-12-11", before: true, summaryOptions: { today: "2026-12-11" } }, P) })), /before/));
  check("X30 沒有學習層(舊資料)照樣匯出,學習層空", X.build(input({ view: viewFor(CASES, null) })).data.patients[0].learning.length === 0);
}

// ── Y. 唯讀 ────────────────────────────────────────────────────────────
{
  const writes = [];
  const spy = (name) => (...a) => { writes.push(name); };
  const saved = { localStorage: globalThis.localStorage, AcuTingClinicalBackend: globalThis.AcuTingClinicalBackend, AcuTingCaseLearning: globalThis.AcuTingCaseLearning };
  globalThis.localStorage = { getItem: () => null, setItem: spy("localStorage.setItem"), removeItem: spy("localStorage.removeItem"), clear: spy("localStorage.clear") };
  globalThis.AcuTingClinicalBackend = { readKey: () => null, writeKey: spy("backend.writeKey"), deleteKey: spy("backend.deleteKey") };
  globalThis.AcuTingCaseLearning = Object.assign({}, L, { writeDoc: spy("learning.writeDoc") });
  let reads = 0;
  const learnRaw = JSON.stringify(LEARN);
  const frozenCases = deepFreeze(clone(CASES));
  const frozenPicks = deepFreeze(clone(PICKS));
  const reader = L.createReader({ read: () => { reads++; return learnRaw; }, cases: () => frozenCases });
  const frozenView = (item) => B.build(item, { date: DATE, before: true, forNote: (id) => reader.forNote(id), unconfirmedRx: A.unconfirmedRx,
    summaryOptions: { today: DATE, caseSearch: CS, metricLabel } }, P);
  const before = JSON.stringify(frozenCases) + JSON.stringify(frozenPicks);
  let r1, r2, err = null;
  try {
    r1 = X.build({ date: DATE, generatedAt: GEN, picks: frozenPicks, cases: frozenCases, view: frozenView, metricLabel });
    r2 = X.build({ date: DATE, generatedAt: GEN, picks: frozenPicks, cases: frozenCases, view: frozenView, metricLabel });
  } catch (e) { err = e.message; }
  Object.assign(globalThis, saved);
  check("Y1 輸入 deep-freeze 照樣跑(有任何寫入輸入的動作就會丟錯)", err === null, err);
  check("Y2 儲存 spy 寫入 0 次(localStorage / 雲端 writeKey / 學習層 writeDoc)", writes.length === 0, writes);
  check("Y3 學習層只有讀", reads >= 1);
  check("Y4 同一個輸入兩次:JSON 與 Markdown 逐字相同", r1 && r2 && r1.json === r2.json && r1.markdown === r2.markdown);
  check("Y5 凍結的輸入跟一般輸入結果逐字相同", r1 && r1.json === out.json && r1.markdown === out.markdown);
  check("Y6 輸入前後 JSON 不變", JSON.stringify(frozenCases) + JSON.stringify(frozenPicks) === before);
  const noGen = X.build(input({ generatedAt: undefined }));
  check("Y7 沒給產生時間 → null(不自己讀時鐘);兩次逐字相同", noGen.data.generatedAt === null && noGen.json === X.build(input({ generatedAt: undefined })).json);
  check("Y8 原病例陣列沒被改", JSON.stringify(CASES) === JSON.stringify(clone(CASES)) && CASE_A.soapNotes.length === 5);
}

// ── W. 接線 ───────────────────────────────────────────────────────────
{
  const app = read("app.js");
  const fn = (name) => { const i = app.indexOf(`function ${name}(`); return i < 0 ? "" : app.slice(i, app.indexOf("\n}\n", i) + 3); };
  const ex = fn("preshiftExport");
  check("W1 app.js preshiftExport 走 clinicalBriefView(item, date, true)(跟診前單同一個呼叫)", /view: \(item\) => clinicalBriefView\(item, date, true\)/.test(ex)
    && /clinicalBriefView\(c, date, true\)/.test(read("js/preshift-ui.js")) && /AcuTingPreshiftExport\.build|X\.build/.test(ex), ex.slice(0, 200));
  check("W2 preshiftExport 用目前的病例清單、不寫任何東西", /cases: clinicalCases/.test(ex) && !/persist|writeDoc|setItem|writeKey/.test(ex));
  const html = read("index.html");
  check("W3 index.html 載入 js/preshift-export.js", html.indexOf('src="js/preshift-export.js"') > 0);
  const src = read("js/preshift-export.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  check("W4 模組不碰儲存 / 網路 / 時鐘", !/localStorage|writeKey|writeDoc|fetch\(|XMLHttpRequest|Date\.now|new Date\(\)/.test(src));
  check("W5 app.js 仍只有 clinicalBriefView 一處呼叫 AcuTingClinicalBriefUI.build", (app.match(/AcuTingClinicalBriefUI\.build\(/g) || []).length === 1);
  check("W6 validate.yml 跑這支", /node scripts\/validate-preshift-export\.js/.test(read(".github/workflows/validate.yml")));
}

console.log(`validate-preshift-export: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
