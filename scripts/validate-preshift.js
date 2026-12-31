#!/usr/bin/env node
/* validate-preshift.js — 今日診前單 Pre-shift 的真值表(js/preshift.js)+ 接線檢查。
 *
 * 守的事:
 *   1. 排程:時間格式、同日同病例不重複、照時間排(沒時間排最後)、勾完成帶時間、移出名單不碰心得。
 *   2. 心得:只加不改、帶時間、空白拒收、超長拒收;病例心得 / 當天心得分開。
 *   3. 病例只讀:summarizeCase 前後病例 JSON 一個字都沒變。
 *   4. 注意事項:旗標原文置頂;關鍵字「提到」一定附原句;否定句標成「可能」;已是旗標的不重複。
 *   5. 兩台裝置:另一台在中間寫過 → 這一步疊在最新那本上(對方的資料還在);寫入丟錯 → 重讀再做一次;兩次都失敗 → 回報沒存到。
 *   6. 接線:index.html 有 section + 兩支 script(順序在 app.js 前後正確)、router 白名單、app.js 病例頁掛心得、
 *      worker 把 acuting-preshift-v1 列為不可 DELETE 的正本鍵。
 * 全部用虛構資料;不讀任何真實病例。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const P = require("../js/preshift.js");

const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; } else { fail++; console.log("FAIL", name, detail !== undefined ? "→ " + JSON.stringify(detail) : ""); }
}
function throws(fn) { try { fn(); return false; } catch (_) { return true; } }
let seq = 0;
const newId = (p) => `${p}.t${++seq}`;
const NOW = "2026-01-05T09:00:00.000Z";
const D = "2026-01-05";

// ── 1. 排程 ──
let d = P.emptyData();
check("isTime 14:30", P.isTime("14:30"));
check("isTime 空白可", P.isTime(""));
check("isTime 24:00 拒", !P.isTime("24:00"));
check("isTime 9:5 拒", !P.isTime("9:5"));
check("addEntry 壞時間丟錯", throws(() => P.addEntry(d, D, "case.a", "2pm", NOW, newId)));
check("addEntry 壞日期丟錯", throws(() => P.addEntry(d, "1/5", "case.a", "", NOW, newId)));
check("addEntry 沒病例丟錯", throws(() => P.addEntry(d, D, "", "", NOW, newId)));
const before = JSON.stringify(d);
let d1 = P.addEntry(d, D, "case.b", "15:00", NOW, newId);
check("addEntry 不改輸入", JSON.stringify(d) === before);
d1 = P.addEntry(d1, D, "case.c", "", NOW, newId);
d1 = P.addEntry(d1, D, "case.a", "09:30", NOW, newId);
check("同日三位", P.dayEntries(d1, D).length === 3);
check("照時間排、沒時間最後", P.dayEntries(d1, D).map((e) => e.caseId).join() === "case.a,case.b,case.c", P.dayEntries(d1, D).map((e) => e.caseId));
const d2 = P.addEntry(d1, D, "case.b", "08:00", NOW, newId);
check("重複加同病例 = 更新時間,不多一列", P.dayEntries(d2, D).length === 3 && P.dayEntries(d2, D)[0].caseId === "case.b");
check("重複加且時間空白 → 保留原時間", P.dayEntries(P.addEntry(d1, D, "case.b", "", NOW, newId), D).find((e) => e.caseId === "case.b").time === "15:00");
check("別天是空的", P.dayEntries(d1, "2026-01-06").length === 0);
const eB = P.dayEntries(d1, D).find((e) => e.caseId === "case.b");
let d3 = P.setDone(d1, D, eB.id, true, "2026-01-05T15:40:00.000Z");
check("勾完成帶時間", P.dayEntries(d3, D).find((e) => e.id === eB.id).doneAt === "2026-01-05T15:40:00.000Z");
d3 = P.setDone(d3, D, eB.id, false, NOW);
check("取消完成清時間", P.dayEntries(d3, D).find((e) => e.id === eB.id).doneAt === "" && !P.dayEntries(d3, D).find((e) => e.id === eB.id).done);
check("setTime 不存在的列丟錯", throws(() => P.setTime(d1, D, "nope", "10:00")));
check("setTime 壞時間丟錯", throws(() => P.setTime(d1, D, eB.id, "25:00")));
check("setTime 改時間", P.dayEntries(P.setTime(d1, D, eB.id, "07:15"), D)[0].id === eB.id);
check("datesWithEntries", P.datesWithEntries(d1).join() === D);

// ── 2. 心得 ──
let n1 = P.addNote(d1, { caseId: "case.b", date: D, text: "  第一則  " }, "2026-01-05T10:00:00.000Z", newId);
n1 = P.addNote(n1, { caseId: "case.b", date: D, text: "第二則" }, "2026-01-05T11:00:00.000Z", newId);
n1 = P.addNote(n1, { caseId: "", date: D, text: "今天整體" }, "2026-01-05T18:00:00.000Z", newId);
check("病例心得兩則、照時間", P.caseNotes(n1, "case.b").map((n) => n.text).join("|") === "第一則|第二則");
check("心得帶建立時間", P.caseNotes(n1, "case.b")[0].createdAt === "2026-01-05T10:00:00.000Z");
check("當天心得分開", P.dayNotes(n1, D).length === 1 && P.caseNotes(n1, "").length === 0);
check("空白心得拒收", throws(() => P.addNote(d1, { caseId: "case.b", text: "   " }, NOW, newId)));
check("超長心得拒收", throws(() => P.addNote(d1, { caseId: "case.b", text: "字".repeat(P.MAX_NOTE_CHARS + 1) }, NOW, newId)));
const n2 = P.removeEntry(n1, D, eB.id);
check("移出名單不碰心得", P.caseNotes(n2, "case.b").length === 2 && P.dayEntries(n2, D).length === 2);
check("API 沒有改 / 刪心得的操作", !("editNote" in P) && !("deleteNote" in P) && !("removeNote" in P));

// normalize:壞列丟掉、心得字不丟
const norm = P.normalize({ days: { "2026-01-05": { entries: [{ id: "x", caseId: "c", time: "bad" }, { caseId: "noid" }] }, "bad-date": { entries: [{ id: "y", caseId: "c" }] } },
  notes: [{ id: "n", caseId: "c", text: "保留", createdAt: "t" }, { id: "m", text: "  " }] });
check("normalize 壞時間變空白", norm.days[D].entries.length === 1 && norm.days[D].entries[0].time === "");
check("normalize 壞日期丟掉", !norm.days["bad-date"]);
check("normalize 有字的心得留著、空的丟掉", norm.notes.length === 1 && norm.notes[0].text === "保留");
check("normalize null", JSON.stringify(P.normalize(null)) === JSON.stringify(P.emptyData()));

// ── 3 & 4. 病例只讀 + 注意事項(虛構病例) ──
const fakeCase = {
  id: "case.fake1", patientCode: "PT-000000", displayCode: "ZZZ", caseTitle: "虛構病名 肩頸痛", chiefComplaint: "虛構主訴",
  sex: "F", safetyFlags: ["虛構旗標 氣胸史"], allergies: "虛構過敏原", pastHistory: "無高血壓。曾用 warfarin。",
  currentMeds: "", historyPresent: "正在備孕", tcmPatterns: ["虛構證型"],
  soapNotes: [
    { id: "v1", visitDate: "2026-01-01", tcmPattern: "舊證型", pointsUsed: "LI4", plan: "舊計畫" },
    { id: "v2", visitDate: "2026-01-03", tcmPattern: "新證型", pointsUsed: "ST36 SP6", formulaHerbs: "虛構方", plan: "新計畫", followUp: "一週後",
      referralOrSupervisorQuestion: "要不要加灸", safetyFlagLinks: ["safety.fake"] },
  ],
};
const snap = JSON.stringify(fakeCase);
fakeCase.birthYearMonth = "1985-06";
const snap2 = JSON.stringify(fakeCase);
const CS = require("../js/case-search.js");
const s = P.summarizeCase(fakeCase, { today: D, caseSearch: CS });
check("summarizeCase 不改病例", JSON.stringify(fakeCase) === snap2);
check("顯示代號 / 病人 ID / 性別年齡", s.displayCode === "ZZZ" && s.patientId === "PT-000000" && s.sexAge === "F/40");
check("上次就診 = 日期最新那診", s.lastVisit === "2026-01-03" && s.last.pattern === "新證型" && s.last.points === "ST36 SP6", s.last);
check("距今天數", s.daysSince === 2);
check("命名標準:性別年齡寫成 F40(不帶斜線)", s.sexAgeStd === "F40", s.sexAgeStd);
const starred = P.summarizeCase(Object.assign({}, fakeCase, { caseHighlight: "important" }), { today: D, caseSearch: CS });
check("命名標準:★ 標記放在代號前", starred.marker === "★" && s.marker === "");
check("方藥 / 計畫 / 下次 / 問 preceptor", s.last.herbs === "虛構方" && s.last.plan === "新計畫" && s.last.followUp === "一週後" && s.last.askPreceptor === "要不要加灸");
const flags = s.attention.filter((a) => a.level === "flag").map((a) => a.label);
check("旗標原文", flags.includes("虛構旗標 氣胸史"));
check("上次 SOAP 安全警示", flags.includes("safety.fake"));
check("過敏", flags.some((f) => f.includes("虛構過敏原")));
check("旗標在最前面", s.attention[0].level === "flag");
check("已是旗標的氣胸不再重複成『提到』", !s.attention.some((a) => a.code === "pneumothorax"));
const preg = s.attention.find((a) => a.code === "pregnancy");
check("備孕被找到且附原句", preg && preg.level === "mention" && preg.snippet.includes("備孕") && preg.source === "現病史", preg);
const htn = s.attention.find((a) => a.code === "hypertension");
check("『無高血壓』標成可能(否定句)", htn && htn.level === "maybe" && htn.negated === true, htn);
const ac = s.attention.find((a) => a.code === "anticoagulant");
check("warfarin 被找到", ac && ac.level === "mention");
const plain = P.summarizeCase({ id: "c2", allergies: "NKDA", soapNotes: [] }, { today: D });
check("NKDA 不算過敏旗標、沒 SOAP = 初診", plain.attention.length === 0 && plain.last === null && plain.lastVisit === "");
check("summarizeCase(null)", P.summarizeCase(null) === null);

// ── 4b. 草稿 3–7(Ting 選「依病歷規則產生」):每行有出處;「可能遇到的問題」只引用知識庫穴位卡的原文 ──
global.window = global;
require("../data/generated/points_361.js");
const PTS = global.ACUTING_POINTS_361;
const PT_LIST = Array.isArray(PTS) ? PTS : (PTS.records || Object.values(PTS));
check("穴位資料載得到(分母合理)", PT_LIST.length >= 300, PT_LIST.length);
const flat = (v) => (Array.isArray(v) ? v.join("\n") : (v ? String(v) : ""));
const pointCautions = (code) => { const p = PT_LIST.find((r) => String(r.code || "").toUpperCase() === code); return p ? [flat(p.cautions), flat(p.cautions_zh), flat(p.cautions_en)].filter(Boolean).join("\n") : ""; };
check("GB21 穴位卡本身寫了孕婦與氣胸(前提)", /孕/.test(pointCautions("GB21")) && /氣胸|pneumothorax/i.test(pointCautions("GB21")));
const draftCase = {
  id: "case.fake2", patientCode: "PT-000002", caseTitle: "虛構 頸痛", safetyFlags: ["氣胸史(虛構)"], historyPresent: "虛構:備孕中",
  soapNotes: [{ id: "v9", visitDate: "2026-01-02", pointsUsed: "GB21 合谷LI4 LV3 STRESS3", formulaHerbs: "虛構湯", treatmentPrinciple: "疏肝", plan: "虛構計畫",
    advice: "虛構醫囑", ifIneffectivePlan: "虛構備案", referralOrSupervisorQuestion: "虛構問題", followUp: "一週後",
    adverseEvents: [{ nameText: "虛構瘀青", severity: "mild" }], outcomeMetrics: [{ metricId: "metric.pain_score", valueNumber: 6 }] }],
};
const ds = P.summarizeCase(draftCase, { today: D, pointCautions });
const DR = ds.drafts;
const allDrafts = [...DR.ask, ...DR.problems, ...DR.points, ...DR.suggestions, ...DR.herbs];
check("每一行草稿都有出處", allDrafts.length > 0 && allDrafts.every((x) => String(x.source || "").trim()), allDrafts.filter((x) => !x.source));
check("穴位解析:GB21、黏中文的 LI4、LV3 → LR3;STRESS3 不算", DR.points.map((p) => p.code).join() === "GB21,LI4,LR3", DR.points);
check("GB21 對到氣胸 + 備孕兩條高風險", DR.problems.filter((x) => x.text.startsWith("GB21") && x.level === "high").length === 2, DR.problems);
check("LI4 對到備孕", DR.problems.some((x) => x.text.startsWith("LI4") && /備孕/.test(x.text)));
check("有問題的穴位在第 5 項標 ⚠", DR.points.find((p) => p.code === "GB21").warn && DR.points.find((p) => p.code === "LI4").warn);
const quoteOk = DR.problems.filter((x) => /穴位卡/.test(x.source)).every((x) => {
  const m = /「([^」]+)」/.exec(x.text); const code = /穴位卡 (\S+) /.exec(x.source)[1];
  return m && pointCautions(code).replace(/\s+/g, " ").includes(m[1].replace(/…$/, "").replace(/\s+/g, " "));
});
check("「可能遇到的問題」引號裡的字逐字出自穴位卡(不是程式自己寫的)", quoteOk, DR.problems);
check("本次要問:preceptor 問題 / 確認備孕 / 不良反應 / 再量指標 / 追蹤",
  DR.ask.some((x) => x.text === "虛構問題") && DR.ask.some((x) => /確認:懷孕/.test(x.text)) && DR.ask.some((x) => /虛構瘀青/.test(x.text))
  && DR.ask.some((x) => /pain_score.*6/.test(x.text)) && DR.ask.some((x) => /追蹤:一週後/.test(x.text)), DR.ask);
check("建議 = 治則 / 計畫 / 醫囑 / 若沒效,原文", ["治則:疏肝", "虛構計畫", "醫囑:虛構醫囑", "若沒效:虛構備案"].every((t) => DR.suggestions.some((x) => x.text === t)), DR.suggestions);
check("中藥延續上次 + 備孕要 preceptor 確認", DR.herbs[0].text === "虛構湯" && DR.herbs.some((x) => x.level === "high" && /preceptor/.test(x.text)));
check("草稿不改病例", JSON.stringify(draftCase).includes("STRESS3") && draftCase.soapNotes.length === 1 && !("drafts" in draftCase));
const negCase = JSON.parse(JSON.stringify(draftCase)); negCase.historyPresent = "無懷孕"; negCase.safetyFlags = [];
const dn = P.summarizeCase(negCase, { today: D, pointCautions }).drafts;
check("否定句「無懷孕」不觸發備孕 × 穴位", !dn.problems.some((x) => /備孕/.test(x.text)) && !dn.herbs.some((x) => /preceptor/.test(x.text)), dn.problems);
check("沒有氣胸旗標時 GB21 只剩低風險的深度提醒", dn.problems.some((x) => x.text.startsWith("GB21") && x.level === "low") && !dn.problems.some((x) => x.level === "high" && x.text.startsWith("GB21")));
const none = P.summarizeCase({ id: "c3", soapNotes: [] }, { today: D, pointCautions }).drafts;
check("初診、病歷沒寫什麼 → 沒有草稿", Object.values(none).every((l) => l.length === 0));
const first = P.summarizeCase({ id: "c4", currentMeds: "虛構 warfarin", pastHistory: "無高血壓", soapNotes: [] }, { today: D, pointCautions }).drafts;
check("初診也會列「本次要問 確認」(文字提到的事)", first.ask.some((x) => /確認:抗凝/.test(x.text)) && first.problems.length === 0 && first.points.length === 0, first);
check("否定句的確認寫出原句、說可能是「沒有」", first.ask.some((x) => /確認:高血壓.*可能是「沒有」.*無高血壓/.test(x.text)), first.ask);
check("preceptor 問題排第一", DR.ask[0].text === "虛構問題", DR.ask);
check("病況(事實)跟草稿是分開的欄位", Array.isArray(ds.conditions) && !ds.conditions.some((c) => /虛構計畫|虛構湯/.test(c.text)));
const uiSrc = fs.readFileSync(path.join(ROOT, "js/preshift-ui.js"), "utf8");
const Brief = require("../js/clinical-brief-ui.js");
const fictional = {
  id:"case.synthetic-brief",
  chiefComplaint:"Fixture complaint", safetyFlags: ["Fixture safety flag"], westernConditions:["Fixture biomedical"], tcmPatterns:["Fixture TCM"],
  soapNotes:[
    {visitDate:"2026-01-06", subjective:"FUTURE must not appear"},
    {visitDate:D, subjective:"SAME DAY goes in actual visits"},
    {id:"soap.synthetic-brief", visitDate:"2026-01-03", tcmPattern:"Original provider wording", treatmentPrinciple:"Demo treatment principle", assessment:"A".repeat(250), outcomes:"Recorded fixture response", chiefComplaint:"Fixture complaint", outcomeMetrics:[{metricId:"pain",valueNumber:0,unit:"/10"}],
      pointsUsed:"Set 1: A\nSet 2: B\nSet 3: A\nSet 4: <unknown>", referralOrSupervisorQuestion:"Provider：Demo clinician\nSeparate learning question"},
    {visitDate:"2026-01-02", formulaHerbs:"not verified as issued"},
    {visitDate:"2026-01-01", formulaHerbs:"Fixture herb 12 (unit unspecified)"},
    {visitDate:"2026-02-30", subjective:"INVALID must not appear"},
    {visitDate:"", subjective:"Undated retained"},
  ]
};
const originalFictional = JSON.stringify(fictional);
const learning = {
  caseId:fictional.id, visitDate:"2026-01-03",
  items:[
    {source:"ai_learning", section:"tcm.candidate", en:"Fictional hypothesis", zh:"虛構假設", against:[{zh:"反證", cite:"2026-01-03.subjective"}]},
    {source:"ai_learning", section:"acu.set", setIndex:2, en:"Set two reasoning"},
    {source:"preceptor_teaching", section:"teaching", en:"Unattributed teaching must not appear"},
    {source:"preceptor_teaching", section:"teaching", en:"Attributed teaching", by:"Demo clinician", date:"2026-01-03",mode:"paraphrase"},
    {source:"verification_needed", section:"verify", en:"Disputed original note"},
  ],
};
const view = Brief.build(fictional,{date:D,before:true,unconfirmedRx:(v)=>v.includes("not verified"),forNote:()=>({learning})},P);
const brief = Brief.render(view,{fullSource:true});
check("歷史診前不包含當日、未來、無效日期；當日仍能編輯", view.last.visitDate === "2026-01-03" && view.dayVisits.length === 1 && view.unknownDate.length === 2 && !/FUTURE|SAME DAY/.test(brief) && !brief.split("<div data-cb-record>")[0].includes("INVALID") && brief.split("<div data-cb-record>")[1].includes("INVALID"));
check("病人頁最近就診只取有效且已到期的 SOAP 日期", Brief.latestRecordedDate([fictional], D) === D && Brief.latestRecordedDate([{updatedAt:D, soapNotes:[{visitDate:"2026-02-30"},{visitDate:"2026-01-06"}]}], D) === "");
check("針灸與方藥獨立日期，未核實方藥清楚註記", view.acupuncture.visitDate === "2026-01-03" && view.rx.visitDate === "2026-01-01" && /Issuance unverified/.test(brief) && brief.includes(fictional.soapNotes[4].formulaHerbs));
const sourceLine = "Provider: Dr. Example · Visit type: Acupuncture · Location: External clinic";
const mixedLine = "Provider: Dr. Example · Patient reports numbness after treatment";
const projectionInput = [sourceLine, "CPT: 97813 × 1, 97814 × 2", mixedLine, "Ask about current symptoms.", "Ask about current symptoms."].join("\n");
const projection = Brief.readingProjection(projectionInput);
check("閱讀層只折疊可辨識的來源、計費與逐字重複句", projection.metadata.map((part) => part.kind).join(",") === "provider,visit type,location,billing,provider" && projection.text === ["Patient reports numbness after treatment", "Ask about current symptoms."].join("\n") && projection.duplicateLines.length === 1);
check("同一來源欄內的臨床敘述及含臨床內容的計費行完整呈現", ["CPT 97813 · Ask about adverse effects.", "Provider: Dr. Example reassessed pain after treatment 7/10", "Preceptor: Dr. Example"].every((line) => Brief.readingProjection(line).text === line));
check("尾端 Provider 收起時，前面的臨床片段與間隔不變", Brief.readingProjection("Reassess mobility  ·  Confirm response · Provider: Dr. Example").text === "Reassess mobility  ·  Confirm response");
check("原始來源保留重複文字與臨床混合行", Brief.fullSource({referralOrSupervisorQuestion: projectionInput}).split("Ask about current symptoms.").length === 3 && Brief.fullSource({referralOrSupervisorQuestion: projectionInput}).includes(mixedLine));
check("警示保留在重點之前，依據收在可展開區，病例不被改寫", brief.indexOf("Fixture safety flag") > 0 && brief.indexOf("Fixture safety flag") < brief.indexOf("Clinical highlights") && /cb-evidence-sources[\s\S]*安全旗標/.test(brief) && JSON.stringify(fictional) === originalFictional);
check("辨證與實際配穴保留原始關係，原來源與 AI 分開", brief.indexOf("Fixture safety flag") < brief.indexOf("Original provider wording") && brief.indexOf("Original provider wording") < brief.indexOf("Fictional hypothesis") && brief.indexOf("Fictional hypothesis") < brief.indexOf('class="cb-acupuncture cb-section"') && brief.includes('data-source="recorded"') && brief.includes('data-source="ai_learning"'));
const atAGlance = brief.split('<div data-cb-record>')[0];
const prep = Brief.render(view, {safetyFirst:true, patientActions:'<button type="button">Prep actions</button>'});
check("診前先讀安全再看單筆操作與閱讀層級",
  prep.indexOf("Fixture safety flag") < prep.indexOf("Prep actions")
  && prep.indexOf("Prep actions") < prep.indexOf('data-cb-set="quick"')
  && !prep.includes("SAME DAY"));
// C11 T5(2026-12-24):英文模式的規則句 + 診前卡速查的目前用藥
check("每一條關鍵字規則都有英文(規則改字而英文沒跟上 → 這裡紅)", P.KEYWORD_RULES.every(([, label]) => Brief.cueEn("確認:" + label).startsWith("Confirm: ") && !/[\u4e00-\u9fff]/.test(Brief.cueEn("確認:" + label))), P.KEYWORD_RULES.filter(([, l]) => !Brief.cueEn("確認:" + l)).map((r) => r[0]));
check("她自己寫的旗標一個字都不切、不猜", ["懷孕 LMP unknown", "高血壓 stage two on meds", "MRI showed 高血壓", "確認:不在規則裡的事"].every((t) => Brief.cueEn(t) === "") && Brief.cueEn("過敏 penicillin") === "Allergy: penicillin");
const medCase = (more) => Brief.render(Brief.build({id:"case.synthetic-med", caseTitle:"Synthetic", chiefComplaint:"Synthetic complaint", soapNotes:[{id:"v",visitDate:"2025-12-20",subjective:"Synthetic"}], ...more}, {date:D,before:true}, P), {safetyFirst:true});
const quickPart = (html) => html.split("<div data-cb-extra>")[0];
check("診前卡速查直接看得到用藥原文,而且只印一次", /data-cb-medicines>[^]*?Warfarin 5 mg daily/.test(quickPart(medCase({currentMeds:"Warfarin 5 mg daily"}))) && !medCase({currentMeds:"Warfarin 5 mg daily"}).includes("用藥原文"));
check("沒記錄用藥 → 說沒有記錄、要問;不寫成沒有用藥", /Not recorded\. Ask today\./.test(medCase({})) && !/No (?:current )?medic|沒有用藥|無用藥/i.test(quickPart(medCase({}))));
const askMeds = (more) => { const v = Brief.build({id:"case.synthetic-ask", soapNotes:[{id:"v",visitDate:"2025-12-20"}], ...more}, {date:D,before:true}, P); v.summary.quick.ask = [{text:"目前用藥沒記錄,中藥 × 西藥交互檢查沒東西可比:問在吃什麼西藥,記進「目前用藥」。最近處方碰到 測試類(測試藥)", kind:"ask_meds", source:"測試"}]; return Brief.render(v, {safetyFirst:true}); };
check("有用藥文字 → 不說「沒記錄」;什麼都沒寫 → 照說", !askMeds({currentMeds:"Synthetic med"}).includes("目前用藥沒記錄") && askMeds({currentMeds:"Synthetic med"}).includes("沒有整理成清單") && askMeds({}).includes("目前用藥沒記錄") && /recorded as text only/.test(askMeds({currentMeds:"Synthetic med"})));
const ledger = medCase({agentExposures:[{agentId:"drug.a",nameText:"Synthetic current drug",doseText:"5 mg",status:"current"},{agentId:"drug.b",nameText:"Synthetic stopped drug",status:"stopped"},{agentId:"drug.c",nameText:"Synthetic unsure drug",status:"unknown"}]});
check("用藥帳:在用的列出、狀態不明的標出、停用的不冒充在用", quickPart(ledger).includes("Synthetic current drug · 5 mg") && !quickPart(ledger).includes("Synthetic stopped drug") && /Synthetic unsure drug[^]*?Status unknown/.test(ledger));
check("病例頁(非診前卡)照舊在詳情印用藥原文", Brief.render(Brief.build({id:"case.synthetic-med2",currentMeds:"Synthetic med text",soapNotes:[]}, {date:D}, P), {}).includes("目前用藥原文"));
const caseOverview = Brief.render(view, {caseOverview:true, includeHistory:false, includeLearning:false});
const caseLearning = Brief.deeperLearning(view, {caseOverview:true});
check("病例首屏保留安全、原記中西醫診斷、治則、實際用穴和施作日期",
  caseOverview.indexOf("Fixture safety flag") < caseOverview.indexOf("cb-case-core")
  && ["Original provider wording", "Fixture biomedical", "Demo treatment principle", "Set 4"].every((v) => caseOverview.includes(v))
  && /cb-acupuncture-visit[\s\S]*datetime="2026-01-03"[\s\S]*Demo clinician/.test(caseOverview));
check("病例的 AI 辨證及指定組解析移至學習區，原記分組仍直接呈現",
  ["Fictional hypothesis", "Set two reasoning"].every((v) => caseLearning.includes(v) && !caseOverview.includes(v))
  && caseLearning.includes("逐組配穴解析") && caseLearning.includes(" · 2") && JSON.stringify(fictional) === originalFictional);
check("同一次就診日期只在病例重點標一次，治療思路與西醫評估仍可讀",
  /Clinical highlights[^\n]*datetime="2026-01-03"/.test(atAGlance)
  && (atAGlance.match(/datetime="2026-01-03"/g) || []).length === 1
  && /Treatment reasoning[\s\S]*Demo treatment principle/.test(atAGlance)
  && /Biomedical diagnosis[\s\S]*Fixture biomedical[\s\S]*Original SOAP assessment/.test(atAGlance));
check("不同就診的方藥仍各有日期", ["2026-01-01", "2026-01-02"].every((date) =>
  (atAGlance.match(new RegExp(`datetime="${date}"`, "g")) || []).length === 1));
const treatmentFixture = {
  id: "case.synthetic-treatment-sources",
  soapNotes: [
    { visitDate: "2026-01-04", subjective: "Later fictional SOAP" },
    { visitDate: "2026-01-03", pointsUsed: "Set 1 (Duration not documented): LI4（L）", referralOrSupervisorQuestion: "Provider: Demo Needling" },
    { visitDate: "2026-01-02", formulaHerbs: "Fictional formula, issuance unverified", referralOrSupervisorQuestion: "Provider: Demo Review" },
    { visitDate: "2026-01-01", formulaLinks: ["formula.fictional"], referralOrSupervisorQuestion: "Provider: Demo Herbs" },
  ],
};
const treatmentsBefore = JSON.stringify(treatmentFixture);
const treatments = Brief.render(Brief.build(treatmentFixture, {unconfirmedRx: (s) => s.includes("unverified")}, P), {caseOverview:true});
check("最近針灸的施作日期與原記醫師取自同一筆，原始側別與未記時間不改",
  /cb-acupuncture-visit[^]*datetime="2026-01-03"[^]*Demo Needling[^]*Duration not recorded[^]*LI4（L）/.test(treatments)
  && !/LI4（L）[\s\S]{0,35}>Left</.test(treatments));
check("方藥未確認開立與僅有方藥連結各保留自己來源，不改病例",
  /data-rx-status="references"[^]*datetime="2026-01-01"[^]*Demo Herbs[^]*Herbal references only/.test(treatments)
  && /data-rx-status="unverified"[^]*datetime="2026-01-02"[^]*Demo Review[^]*Issuance unverified/.test(treatments)
  && JSON.stringify(treatmentFixture) === treatmentsBefore);
const herbalOriginal = "Herbs Rx (CPT 1000 Herbal Medicine billed):\nFixture herb 12 (unit unspecified)\nCPT: 1000\nFictional instructions\nCPT 1000 — treatment note follows.";
const herbalNote = Object.freeze({visitDate:"2026-01-03", formulaHerbs:herbalOriginal});
const herbalView = Brief.render(Brief.build({id:"case.synthetic-billing", soapNotes:[herbalNote]}, {}, P), {includeHistory:false});
check("方藥速查折疊計費，保留臨床括號、服法與不明確的混合句",
  Brief.herbalReading(herbalOriginal) === "Herbs Rx:\nFixture herb 12 (unit unspecified)\nFictional instructions\nCPT 1000 — treatment note follows."
  && /Fictional instructions[\s\S]*<details class="cb-full" data-cb-original>/.test(herbalView)
  && !herbalView.split('<details class="cb-full" data-cb-original>')[0].includes("Herbal Medicine billed"));
check("方藥與 SOAP 原文逐字保留", herbalView.includes(herbalOriginal)
  && Brief.fullSource(herbalNote).includes(herbalOriginal) && herbalNote.formulaHerbs === herbalOriginal);
const setsOnly = brief.split('class="cb-acupuncture-points"')[1].split('data-cb-original')[0];
check("配穴逐組按原順序、保留未對應項目與跨組重複；解析綁正確組", [1,2,3,4].every((n,i,a) => setsOnly.indexOf(`Set ${n}`) > (i ? setsOnly.indexOf(`Set ${a[i-1]}`) : -1)) && setsOnly.includes("&lt;unknown&gt;") && (setsOnly.match(/>A<\/span>/g) || []).length === 2 && /Set 2[\s\S]*Set two reasoning[\s\S]*Set 3/.test(setsOnly));
check("反證引用、翻譯待補、已署名督導與待核資料保留；無來源督導不呈現", ["2026-01-03.subjective", "Translation pending", "Attributed teaching", "Disputed original note"].every((part) => brief.includes(part)) && !brief.includes("Unattributed teaching"));
check("來源病例或日期不一致的學習項目不投到病歷上", ["caseId", "visitDate"].every((key) => {
  const mismatch = Brief.build(fictional, {date:D,before:true,forNote:()=>({learning:{...learning,[key]:"mismatch"}})},P);
  return !Brief.render(mismatch).includes("Fictional hypothesis");
}));
check("共用摘要提供三層閱讀，完整原文進階揭露", ["quick","clinical","full"].every((mode) => brief.includes(`data-cb-set="${mode}"`)) && /data-cb-record/.test(brief));
check("保留四組與重複穴位、分數零、完整評估並逸出原文", brief.includes("Set 1: A\nSet 2: B\nSet 3: A\nSet 4: &lt;unknown&gt;") && brief.includes("0 /10") && brief.includes("A".repeat(250)) && !brief.includes("<unknown>"));
check("列印展開原文並恢復畫面；兩種列印入口共用瀏覽器事件", /beforeprint/.test(uiSrc) && /afterprint/.test(uiSrc) && /window\.print\(\)/.test(uiSrc));
check("只有今天才標「下一位」(第一位還沒勾完成、也沒取消/沒來的)", /date === today\(\) \? \(\(active\.find\(\(e\) => !e\.done\)/.test(uiSrc));

// ── 4c. 貼上排程(Claude 給日期 + 時間 + 代號 → 她貼上 → 預覽 → 加入)。全部虛構代號 ──
const schedCases = [
  { id: "case.s1", displayCode: "QZZ", patientCode: "PT-000101", formerPatientCodes: ["OLD-9"], caseTitle: "虛構 A", soapNotes: [{ visitDate: "2026-01-01" }] },
  { id: "case.s2", displayCode: "QYY", patientCode: "PT-000102", caseTitle: "虛構 B 舊病例", soapNotes: [{ visitDate: "2025-06-01" }] },
  { id: "case.s3", displayCode: "QYY", patientCode: "PT-000102", caseTitle: "虛構 B 新病例", soapNotes: [{ visitDate: "2026-01-03" }] },
  { id: "case.s4", displayCode: "QXX", patientCode: "PT-000103", caseTitle: "虛構 C(已封存)", archived: true, soapNotes: [] },
];
const schedSnap = JSON.stringify(schedCases);
const txt = "2026/1/7\n09:30 QZZ · PT-000101 · F39 · Neck pain\nPT-000102 2:30 PM\nold-9\n--:-- QXX\n10:00 NOPE\n";
const ps = P.parseSchedule(txt, "2026-01-05");
check("日期 2026/1/7 → 2026-01-07", ps.date === "2026-01-07", ps);
check("五行病人", ps.rows.length === 5, ps.rows);
check("時間在前、在後、12h 都收", ps.rows[0].time === "09:30" && ps.rows[1].time === "14:30" && ps.rows[2].time === "" && ps.rows[3].time === "", ps.rows.map((r) => r.time));
const ms = P.matchSchedule(ps, schedCases);
check("顯示代號後面接標題照樣對到", ms[0].caseId === "case.s1" && ms[0].matchedBy === "QZZ", ms[0]);
check("系統 ID 對到;同一位病人兩個病例 → 預設最近就診、兩個都是候選", ms[1].caseId === "case.s3" && ms[1].candidates.join() === "case.s3,case.s2", ms[1]);
check("舊編號(formerPatientCodes)對到同一位 → 標重複、不算進加入", ms[2].caseId === "" && ms[2].dupOf === "case.s1" && ms[2].matchedBy === "old-9", ms[2]);
check("舊編號單獨出現時對得到、大小寫不拘", P.matchSchedule(P.parseSchedule("old-9", "2026-01-05"), schedCases)[0].caseId === "case.s1");
check("封存的病例不配", ms[3].caseId === "", ms[3]);
check("對不到的留著標出來,不猜", ms[4].caseId === "" && ms[4].candidates.length === 0);
check("配對不改病例", JSON.stringify(schedCases) === schedSnap);
let sd = P.addEntry(P.emptyData(), "2026-01-07", "case.s3", "08:00", NOW, newId);
const ap = P.applySchedule(sd, ps.date, ms, NOW, newId);
const apList = P.dayEntries(ap.data, "2026-01-07");
check("加入:新 1 位、已在名單的更新時間 1 位、略過 3 行(重複 QZZ / 封存 / 對不到)", ap.added === 1 && ap.updated === 1 && ap.skipped === 3, ap);
check("已在名單的時間被更新成 14:30,沒有多一列", apList.length === 2 && apList.find((e) => e.caseId === "case.s3").time === "14:30", apList);
check("applySchedule 不改輸入", P.dayEntries(sd, "2026-01-07").length === 1);
check("沒日期就用目前畫面的日期", P.parseSchedule("09:00 QZZ", "2026-01-05").date === "2026-01-05");
check("沒日期也沒預設 → 錯", P.parseSchedule("09:00 QZZ", "").errors.some((e) => /沒有日期/.test(e)));
check("兩個不同日期 → 錯(一次只排一天)", P.parseSchedule("2026-01-07\n09:00 QZZ\n2026-01-08\n", "").errors.some((e) => /第二個日期/.test(e)));
check("25:00 → 錯", P.parseSchedule("2026-01-07\n25:00 QZZ", "").errors.some((e) => /時間格式/.test(e)));
check("不存在的日期 2026-02-30 → 不當日期", P.parseSchedule("2026-02-30\n09:00 QZZ", "").date === "");
const pj = P.parseSchedule(JSON.stringify({ schema: P.SCHEDULE_SCHEMA, date: "2026-01-09", entries: [{ code: "QZZ", time: "11:00" }, { code: "QYY", time: "" }] }), "");
const idCases = [{ id: "case.handoff.h0101-p01-2026-01-02", displayCode: "", patientCode: "PTM-ZZZZZZ", soapNotes: [] }];
const pid = P.parseSchedule("2026-01-09\n10:00 case.handoff.h0101-p01-2026-01-02", "");
check("病例 id 裡的日期不當排程日期、不切斷 id", pid.date === "2026-01-09" && pid.errors.length === 0 && P.matchSchedule(pid, idCases)[0].caseId === "case.handoff.h0101-p01-2026-01-02", pid);
const pid2 = P.parseSchedule("10:00 case.handoff.h0101-p01-2026-01-02", "2026-01-05");
check("只有 id 一行時,日期用畫面上的,不從 id 裡撈", pid2.date === "2026-01-05" && P.matchSchedule(pid2, idCases)[0].caseId, pid2);
check("2026年1月9日 這種寫法照收", P.parseSchedule("2026年1月9日\n09:00 QZZ", "").date === "2026-01-09");
const provCase = { id: "c.prov", currentMeds: "Blood thinner (name unknown, fictional)", soapNotes: [{ visitDate: "2026-01-02", pointsUsed: "SP10",
  referralOrSupervisorQuestion: "Provider: Dr. Fictional · Location: external clinic\n虛構:要不要避開患側" }] };
const sp = P.summarizeCase(provCase, { today: D, pointCautions });
check("Provider 那一行不冒充成「本次要問」,剩下的問題照列", !sp.drafts.ask.some((x) => /Provider/.test(x.text)) && sp.drafts.ask[0].text === "虛構:要不要避開患側", sp.drafts.ask);
check("Provider 那一行改放病歷區(上次看診)", sp.last.provider === "Provider: Dr. Fictional · Location: external clinic" && sp.last.askPreceptor === "虛構:要不要避開患側");
const provOnly = P.summarizeCase({ id: "c.p2", soapNotes: [{ visitDate: "2026-01-02", referralOrSupervisorQuestion: "Provider: Dr. Fictional" }] }, { today: D });
check("只有 Provider 一行 → 沒有 preceptor 問題", !provOnly.drafts.ask.some((x) => x.kind === "preceptor") && provOnly.last.askPreceptor === "");
check("英文「blood thinner」算抗凝(文字提到)", sp.attention.some((a) => a.code === "anticoagulant" && a.level === "mention"), sp.attention);
const tung = P.pointCodesOf({ pointsUsed: "Set 1 (15 min): ST36, 77.17, 77.21, 77.19, LV3\nSet 2 (15 min): SP10" });
check("董氏奇穴編號也列進要扎的穴位,照出現順序;「15 min」「Set 1」不算", tung.map((p) => p.code).join() === "ST36,77.17,77.21,77.19,LR3,SP10", tung);
check("時間 09:30、日期 2026-01-02 不被當成董氏穴", P.pointCodesOf({ pointsUsed: "09:30 on 2026-01-02: 11.24" }).map((p) => p.code).join() === "11.24");
const messy = P.pointCodesOf({ pointsUsed: "Set 1: Du23, ST8\nSet 2: Ren 12, 6, ST 28\nSet 3: LI 4, P6, HT 7\nSet 4: 3 yellows, ST 36, SP 6, Liv 3, UB 40" });
check("雜寫法:Du23 → GV23 / Ren 12 → CV12 / P6 → PC6 / Liv 3 → LR3 / UB 40 → BL40;SP6 不被當成 P6", messy.map((p) => p.code).join() === "GV23,ST8,CV12,ST28,LI4,PC6,HT7,ST36,SP6,LR3,BL40", messy);
const rawCase = P.summarizeCase({ id: "c.raw", soapNotes: [{ visitDate: "2026-01-02", pointsUsed: "Set 1: Ren 12, 6\nSet 2: 3 yellows" }] }, { today: D });
check("要扎的穴位永遠附病歷原文(解析漏掉的「6」「3 yellows」看得到)", rawCase.drafts.pointsRaw === "Set 1: Ren 12, 6\nSet 2: 3 yellows");
check("完整來源保留尚未辨識的穴位", Brief.fullSource({pointsUsed:rawCase.drafts.pointsRaw}).includes(rawCase.drafts.pointsRaw));
// ── 速查(2026-12-09 Ting:「三分鐘看完 —— 能回答主治醫師、問病人狀況、幫忙下針」)──
{
  const dup = P.pointCodesOf({ pointsUsed: "LV-3, SJ5, Du 20, P6", acupointLinks: ["LR3", "TE5", "GV20", "PC6"] });
  check("修 bug:病歷寫 LV-3、連結寫 LR3 只列一次(SJ/TE、Du/GV、P/PC 同理)", dup.map((p) => p.code).join() === "LR3,TE5,GV20,PC6", dup);
  const sets = P.pointSets("Set 1 (15 min): ST36, 77.17 (B)\nSet 2: Shen Men, Point Zero (ear)\n頭皮針 運動區\n");
  check("用穴照 Set 分組,原文不改;Set 後面沒標題的行併進那一組", sets.length === 2 && sets[0].head === "Set 1 (15 min)" && sets[0].items === "ST36, 77.17 (B)" && sets[1].items === "Shen Men, Point Zero (ear)\n頭皮針 運動區", sets);
  check("沒有 Set 標題的行各自一列", P.pointSets("耳穴 神門\nLI4").map((x) => x.head + "|" + x.items).join("/") === "|耳穴 神門/|LI4");
  const Q = ds.quick;
  check("summarizeCase 有 quick", !!Q && Array.isArray(Q.watch) && Array.isArray(Q.keywords) && Array.isArray(Q.ask));
  const preg = Q.watch.find((w) => w.kind === "point_flag" && /備孕/.test(w.text));
  check("同一個風險的穴位併成一句(GB21、LI4 × 備孕),排在需要注意最前面", !!preg && /GB21/.test(preg.text) && /LI4/.test(preg.text) && Q.watch[0].kind === "point_flag", Q.watch);
  check("需要注意每一句都有出處", Q.watch.length > 0 && Q.watch.every((w) => String(w.source || "").trim()), Q.watch);
  check("關鍵字最多 3 個", Q.keywords.length > 0 && Q.keywords.length <= 3, Q.keywords);
  const pg = P.summarizeCase({ id: "c.pg", safetyFlags: ["懷孕 20 週(虛構)"], allergies: "虛構過敏", soapNotes: [{ visitDate: "2026-01-02", pointsUsed: "GB21, LI4" }] }, { today: D, pointCautions });
  check("關鍵字不重複講同一件事(有「GB21/LI4 × 懷孕」就不再單列「懷孕」)", pg.quick.keywords.join("|") === "GB21/LI4 × 懷孕|過敏 虛構過敏", pg.quick.keywords);
  check("「確認:…」列在需要注意,今天要問不重複", !Q.ask.some((x) => x.kind === "mention") && Q.watch.some((w) => w.kind === "mention" || w.kind === "point_flag"), Q.ask);
  check("耳穴 / 董氏原文留在上次治療(不只代號)", ds.quick.treatment.sets.map((x) => x.items).join() === "GB21 合谷LI4 LV3 STRESS3");
  check("主要症狀帶上次分數", Q.symptoms.scores.length === 1 && /6/.test(Q.symptoms.scores[0]), Q.symptoms);
  check("上次治療帶中藥原文與出處", Q.treatment.herbs === "虛構湯" && /2026-01-02/.test(Q.treatment.source));
  const many = P.summarizeCase({ id: "c.many", safetyFlags: ["虛構旗標甲", "虛構旗標乙", "虛構旗標丙", "虛構旗標丁"], allergies: "虛構過敏", historyPresent: "高血壓 糖尿病 癲癇", soapNotes: [{ visitDate: "2026-01-02", pointsUsed: "LI4" }] }, { today: D, pointCautions });
  check("旗標再多,一分鐘複習還是最多 3 個", many.quick.keywords.length === 3 && many.quick.watch.length > 3, many.quick);
  const old = P.summarizeCase({ id: "c.old", soapNotes: [{ visitDate: "2025-01-02", pointsUsed: "LI4" }] }, { today: D });
  check("超過半年沒來 → 需要注意寫重新問診", old.quick.watch.some((w) => w.kind === "gap" && /重新問/.test(w.text)) && old.quick.keywords.some((k) => /個月沒來/.test(k)), old.quick.watch);
  const recent = P.summarizeCase({ id: "c.rec", soapNotes: [{ visitDate: "2026-01-02", pointsUsed: "LI4" }] }, { today: D });
  check("最近來過的不寫重新問診;沒旗標 → 需要注意是空的(畫面講「不等於沒有」)", recent.quick.watch.length === 0 && recent.quick.keywords.length === 0, recent.quick);
  const cpt = P.summarizeCase({ id: "c.cpt", soapNotes: [{ visitDate: "2026-01-02", plan: "虛構:每週一次\nCPT 97810, 97811\nBilling: 99213" }] }, { today: D });
  check("帳單碼(CPT / billing)不當建議", cpt.drafts.suggestions.some((x) => /每週一次/.test(x.text)) && !cpt.drafts.suggestions.some((x) => /CPT|97810|Billing/i.test(x.text)), cpt.drafts.suggestions);
  check("上次看診只取醫師名字(Provider: … · Location: … → 名字)", sp.quick.provider === "Dr. Fictional", sp.quick.provider);
  const fresh = P.summarizeCase({ id: "c.new", chiefComplaint: "虛構腰痛", soapNotes: [] }, { today: D });
  check("初診:沒有上次治療、主要症狀用主訴", fresh.quick.treatment === null && fresh.quick.symptoms.cc === "虛構腰痛");
  check("診前卡由共用摘要呈現，保留速查、原文及當日既有就診", /clinicalBriefHtml\(view,/.test(uiSrc) && /const dayVisits = view\.dayVisits/.test(uiSrc) && /dayVisits\.map/.test(uiSrc) && brief.includes('data-cb-record'));
  check("列印使用速查並還原各病例原文的展開狀態", /\.ps-card details\[open\]/.test(uiSrc) && /d\.open = false/.test(uiSrc) && /d\.open=open/.test(uiSrc));
  check("畫面:班表上面有全班安全速查，點代號跳到那一位", /function reviewHtml/.test(uiSrc) &&
    /<div class="ps-prep-tools ps-noprint">[\s\S]*?\$\{reviewHtml\(entries, flagged\)\}[\s\S]*?<div class="ps-workspace">/.test(uiSrc) &&
    /ps-review-pick" data-ps-select=/.test(uiSrc));
  const preshiftBrief = Brief.render(view, {latestDateInHeader:true}).split('<div data-cb-record>')[0];
  check("診前單沿用頁首上次就診日期，摘要不重印並保留較早紀錄日期", uiSrc.includes("latestDateInHeader: s.lastVisit === view.last?.visitDate")
    && !preshiftBrief.includes('datetime="2026-01-03"') && preshiftBrief.includes('datetime="2026-01-01"')
    && preshiftBrief.includes("Prior acupuncture") && !preshiftBrief.includes("SAME DAY"));
}
// ── 病例頁空區塊收成一行(2026-12-01 Ting「Hide empty sections」)──
const ES = CS.emptyCaseSections;
const e0 = ES({ id: "c", agentExposures: [], environmentalExposures: [], currentMeds: "" }, { outcomeRows: 0, preshiftNotes: 0 });
check("全空 → 四區都收起", e0.outcome && e0.meds && e0.env && e0.notes, e0);
check("只有自由文字用藥(currentMeds)也算有用藥 —— 不收", ES({ currentMeds: "虛構 aspirin" }, {}).meds === false);
check("有結構化用藥 → 不收", ES({ agentExposures: [{ id: "x" }] }, {}).meds === false);
check("有暴露 → 不收", ES({ environmentalExposures: [{ id: "x" }] }, {}).env === false);
check("有成效列 / 心得 → 不收", ES({}, { outcomeRows: 2, preshiftNotes: 1 }).outcome === false && ES({}, { outcomeRows: 2, preshiftNotes: 1 }).notes === false);
check("沒傳 item / counts 不會爆", JSON.stringify(ES(null, null)) === JSON.stringify({ outcome: true, meds: true, env: true, notes: true }));
const appSrc = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
check("病例頁用 emptyCaseSections 決定收哪幾區", /AcuTingCaseSearch\.emptyCaseSections\(item,/.test(appSrc));
check("收起後「尚未記錄」那一行保留原本的新增按鈕 id(接線不變)", /emptySec\.meds \? `<button[^`]*id="addAgentExposureInline"/.test(appSrc) && /emptySec\.env \? `<button[^`]*id="addEnvironmentalExposureInline"/.test(appSrc));
check("那一行明寫「尚未記錄」(沒記錄 ≠ 記了沒有)", /<small>尚未記錄<\/small>/.test(appSrc));
check("病例四個主要區域皆有入口", ["caseSecKey","caseSecSoap","caseSecLearning","caseSecMyNotes"].every((id) => appSrc.includes(`data-case-jump="${id}"`) && appSrc.includes(`id="${id}"`)));
check("心得沒有時 caseNotesHtml 不畫空區塊,加入今天的按鈕改由 caseQuickAddHtml 提供", /if \(!list\.length\) return "";/.test(uiSrc) && /caseQuickAddHtml/.test(uiSrc) && /caseNoteCount/.test(uiSrc));
check("病例詳情保留完整資料入口", /id="caseSecInfo"/.test(appSrc) && /data-case-edit-missing/.test(appSrc));
check("病例總覽分開呈現西醫、中醫與原記成效", ["Biomedical diagnosis", "TCM diagnosis", "Treatment response", "Chief complaint"].every((label)=>brief.includes(label)));
check("JSON 排程檔", pj.date === "2026-01-09" && pj.rows.length === 2 && pj.errors.length === 0 && P.matchSchedule(pj, schedCases)[0].caseId === "case.s1", pj);
const ph = P.parseSchedule(JSON.stringify({ schema: "acuting-visit-handoff-v1", items: [], preshift: { date: "2026-01-10", entries: [{ code: "PT-000101", time: "09:00" }] } }), "");
check("週交接檔裡的 preshift 區塊也收", ph.date === "2026-01-10" && ph.rows.length === 1, ph);
check("不是排程的 JSON → 錯", P.parseSchedule('{"a":1}', "2026-01-05").errors.length === 1);
check("空白 → 錯", P.parseSchedule("  ", "2026-01-05").errors.length === 1);
const review = Brief.reviewSchedule(ps,schedCases,P);
check("預覽歧義病例需選；確定列和重複行分開", review[1].caseId === "" && review[1].candidates.length === 2 && Brief.resolveScheduleRows(review)[2].dupOf === "case.s1" && /P\.applySchedule\(/.test(uiSrc));

// ── 5. 兩台裝置 ──
function fakeIo(initial) {
  const io = { raw: initial, writes: 0, failNext: 0, read() { return this.raw; }, write(s) { if (this.failNext > 0) { this.failNext--; throw new Error("409 模擬"); } this.writes++; this.raw = s; }, refresh() {} };
  return io;
}
const io = fakeIo(null);
const st = P.makeStore(io);
st.load();
check("store 第一次寫", st.apply((x) => P.addEntry(x, D, "case.a", "09:00", NOW, newId)).ok);
// 另一台裝置在中間加了一位 + 一則心得
const other = P.addNote(P.addEntry(JSON.parse(io.raw), D, "case.z", "10:00", NOW, newId), { caseId: "case.z", text: "對方的心得" }, NOW, newId);
io.raw = JSON.stringify(other);
const r1 = st.apply((x) => P.addNote(x, { caseId: "case.a", text: "我的心得" }, NOW, newId));
const after1 = JSON.parse(io.raw);
check("疊在最新那本上:對方的病人還在", r1.ok && P.dayEntries(after1, D).some((e) => e.caseId === "case.z"));
check("疊在最新那本上:對方的心得還在、我的也在", P.caseNotes(after1, "case.z").length === 1 && P.caseNotes(after1, "case.a").length === 1);
io.failNext = 1;
const r2 = st.apply((x) => P.addEntry(x, D, "case.q", "", NOW, newId));
check("寫入失敗一次 → 重讀再做一次成功", r2.ok && r2.retried && P.dayEntries(JSON.parse(io.raw), D).some((e) => e.caseId === "case.q"));
io.failNext = 2;
const rawBefore = io.raw;
const r3 = st.apply((x) => P.addEntry(x, D, "case.w", "", NOW, newId));
check("兩次都失敗 → 回報沒存到、資料沒變", !r3.ok && /沒有存到/.test(r3.message) && io.raw === rawBefore);
const r4 = st.apply((x) => P.addNote(x, { caseId: "case.a", text: "" }, NOW, newId));
check("操作本身拒收 → 不寫", !r4.ok && io.raw === rawBefore);
const ioBad = fakeIo("{not json");
const stBad = P.makeStore(ioBad);
check("壞 JSON → 讀不到、不寫", stBad.load() === null && !stBad.apply((x) => x).ok && ioBad.writes === 0);

// ── 5b. 班表當天的變動(2026-12-11):取消 / 沒來 留著可恢復、改到別天、計數只算還在的人 ──
{
  let x = P.emptyData();
  x = P.addEntry(x, D, "case.s1", "09:00", NOW, newId);
  x = P.addEntry(x, D, "case.s2", "10:00", NOW, newId);
  x = P.addNote(x, { caseId: "case.s2", date: D, text: "心得一則" }, NOW, newId);
  const [s1, s2] = P.dayEntries(x, D);
  const c1 = P.setStatus(x, D, s1.id, "cancelled", "2026-01-05T08:00:00.000Z");
  const e1 = P.dayEntries(c1, D).find((e) => e.id === s1.id);
  check("取消:那一列還在、狀態與時間戳都記下", P.dayEntries(c1, D).length === 2 && e1.status === "cancelled" && e1.statusAt === "2026-01-05T08:00:00.000Z" && e1.time === "09:00");
  check("取消:activeEntries 不算它", P.activeEntries(P.dayEntries(c1, D)).map((e) => e.caseId).join() === "case.s2");
  check("取消:不改輸入那本", P.dayEntries(x, D)[0].status === "");
  const r1 = P.setStatus(c1, D, s1.id, "", NOW);
  check("恢復:狀態與時間戳清空,時間不動", P.dayEntries(r1, D)[0].status === "" && P.dayEntries(r1, D)[0].statusAt === "" && P.dayEntries(r1, D)[0].time === "09:00");
  const dn = P.setDone(x, D, s1.id, true, NOW);
  const ns = P.setStatus(dn, D, s1.id, "noshow", NOW);
  check("已勾完成再標沒來 → 完成被清掉(不會同時完成又沒來)", P.dayEntries(ns, D)[0].done === false && P.dayEntries(ns, D)[0].doneAt === "" && P.dayEntries(ns, D)[0].status === "noshow");
  check("標了取消的不能直接勾完成(要先恢復)", throws(() => P.setDone(c1, D, s1.id, true, NOW)));
  check("不認得的狀態 → 拒絕", throws(() => P.setStatus(x, D, s1.id, "deleted", NOW)));
  check("不在名單上的列 → 拒絕", throws(() => P.setStatus(x, D, "ps.nope", "cancelled", NOW)));
  check("normalize 保留合法狀態、丟掉不認得的狀態", P.normalize(JSON.parse(JSON.stringify(c1))).days[D].entries.find((e) => e.id === s1.id).status === "cancelled"
    && P.normalize({ days: { [D]: { entries: [{ id: "a", caseId: "b", status: "weird" }] } } }).days[D].entries[0].status === "");
  check("normalize:同時 done 又有狀態的壞資料 → 以完成為準、狀態清掉", P.normalize({ days: { [D]: { entries: [{ id: "a", caseId: "b", done: true, doneAt: NOW, status: "noshow" }] } } }).days[D].entries[0].status === "");
  check("舊資料沒有 status 欄 → 讀成空字串(還在名單上)", P.normalize({ days: { [D]: { entries: [{ id: "a", caseId: "b", time: "09:00" }] } } }).days[D].entries[0].status === "");
  const D2 = "2026-01-07";
  const mv = P.moveEntry(x, D, s2.id, D2, "", NOW, newId);
  check("改到別天:這天少一列、那天多一列、時間沒填就沿用原本的", P.dayEntries(mv, D).length === 1 && P.dayEntries(mv, D2).length === 1 && P.dayEntries(mv, D2)[0].caseId === "case.s2" && P.dayEntries(mv, D2)[0].time === "10:00");
  check("改到別天:心得跟著病例,一則都沒少", P.caseNotes(mv, "case.s2").length === 1);
  const mv2 = P.moveEntry(x, D, s2.id, D2, "15:30", NOW, newId);
  check("改到別天:有填時間就用新時間", P.dayEntries(mv2, D2)[0].time === "15:30");
  const pre = P.addEntry(x, D2, "case.s2", "08:00", NOW, newId);
  const mv3 = P.moveEntry(pre, D, s2.id, D2, "11:00", NOW, newId);
  check("改到別天:那天已經有這位 → 只更新時間,不多一列", P.dayEntries(mv3, D2).length === 1 && P.dayEntries(mv3, D2)[0].time === "11:00");
  check("改到別天:同一天 / 日期錯 / 時間錯 → 拒絕", throws(() => P.moveEntry(x, D, s2.id, D, "", NOW, newId)) && throws(() => P.moveEntry(x, D, s2.id, "2026/1/7", "", NOW, newId)) && throws(() => P.moveEntry(x, D, s2.id, D2, "25:00", NOW, newId)));
  check("STATUSES 只有取消與沒來", Object.keys(P.STATUSES).join() === "cancelled,noshow");
}

// ── 6. 接線 ──
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const html = read("index.html");
check("index.html 有 #preshiftApp 在 data-workspace=preshift 裡", /data-workspace="preshift"[\s\S]{0,1200}id="preshiftApp"/.test(html));
check("index.html 導覽有 #ws/preshift", html.includes('href="#ws/preshift"'));
const iCore = html.indexOf('src="js/preshift.js"'), iApp = html.indexOf('src="app.js"'), iUi = html.indexOf('src="js/preshift-ui.js"');
check("script 順序 preshift.js < app.js < preshift-ui.js", iCore > 0 && iApp > iCore && iUi > iApp, { iCore, iApp, iUi });
check("router 白名單有 preshift", /WORKSPACES\s*=\s*\[[^\]]*"preshift"/.test(read("js/router.js")));
const app = read("app.js");
check("病例頁畫心得", app.includes("AcuTingPreshiftUI.caseNotesHtml(item)"));
check("病例頁接線", app.includes("AcuTingPreshiftUI.wireCase(caseDetail)"));
{
  const ui = read("js/preshift-ui.js");
  check("診前單只經過 AcuTingCaseWrite 寫病例(畫面這支不直接指派 clinicalCases)", ui.includes("window.AcuTingCaseWrite") && !/clinicalCases\s*=[^=]/.test(ui));
  check("app.js 提供 AcuTingCaseWrite 的兩個函式,且都走 persist 失敗退回", /window\.AcuTingCaseWrite = \{[\s\S]*createNewPatient\(input\)[\s\S]*setPatientDisplayCode\(caseId, code\)/.test(app)
    && (app.match(/if \(!persistClinicalCases\(\)\) \{\s*clinicalCases = snapshot;\s*return \{ ok: false/g) || []).length === 2);
  check("新病人與改代號都用 case-search 的嚴格檢查(不是批次面板的只警告)", app.includes("S.planNewPatient(clinicalCases, input)") && app.includes("S.planPatientDisplayCode(clinicalCases, caseId, code)"));
  check("診前單計數 / 下一位只算還在的人", ui.includes("P.activeEntries(entries)") && /const nextId = [^\n]*active\.find/.test(ui));
}
check("worker:acuting-preshift-v1 不可 DELETE", /PROTECTED_KEYS[\s\S]{0,300}"acuting-preshift-v1"/.test(read("src/clinical-handler.mjs")));
check("STORAGE_KEY", P.STORAGE_KEY === "acuting-preshift-v1");
const ui = read("js/preshift-ui.js");
check("UI 不寫病例(沒有 saveClinicalCases / clinicalCases.push / 寫 acuting-clinical-)", !/saveClinicalCases|persistClinicalCases|clinicalCases\.(push|splice)|writeKey\(\s*["']acuting-clinical/.test(ui));
check("UI 只寫自己的 key", (ui.match(/writeKey\(/g) || []).length === 1 && /writeKey\(P\.STORAGE_KEY/.test(ui));
check("交接預覽走 app 共用的唯讀投影、使用 data.schema 與 Markdown", ui.includes("await preshiftExport(requestDate, picks)") && ui.includes("packet?.data?.schema") && ui.includes("preview.value = packet.markdown"));
check("交接下載直接使用 API 回傳的 JSON 字串", ui.includes("new Blob([result.json], { type: \"application/json\" })") && !ui.includes("JSON.stringify(result.json"));
check("診前交接的可選病例和預覽接線都用有效班表", ui.includes("exportHtml(active)") && ui.includes("wireExport(el, active)"));
check("切換診前病人時沿用該日匯出勾選，待匯出內容仍用最新唯讀投影",
  ui.includes("exportSelectionByDate.get(date)") && ui.includes("exportSelectionByDate.set(date, checkedCases())")
  && ui.includes("!panel.isConnected || date !== requestDate || requestVersion !== version"));

// ── 7. 在通行碼後面:沒有通行證讀不到、寫不進、不能 DELETE(用真的 clinical-handler,通行碼驗證換成樁) ──
// 2026-12-03:「ICD: Cervicalgia (M54.2)」是診斷碼,曾讓一半的病人在診前單掛「心律調節器」
{
  const pm = (t) => P.attentionItems({ soapNotes: [] }, { assessment: t }).some((a) => a.code === "pacemaker");
  check("診斷碼的 ICD 不是心律調節器", ["ICD: Cervicalgia (M54.2)", "ICD-10 M54.5", "相關 ICD 有 M54.2", "pain with an ICD-10 code"].every((t) => !pm(t)));
  check("真的植入裝置照樣標", ["s/p ICD 2019", "patient has an ICD", "AICD", "ICD placement 2020", "pacemaker", "裝有去顫器"].every(pm));
}

// 2026-12-03:用真實病例掃過一輪(只讀)找到的誤報與漏報,下面全是虛構句子
{
  const att = (item, code) => { const c = Object.assign({ soapNotes: [] }, item); return P.attentionItems(c, P.lastNoteOf(c)).find((a) => a.code === code); };
  const lv = (item, code) => (att(item, code) || {}).level || "none";
  check("家人的病只標「?」", lv({ pastHistory: "爸爸高血壓糖尿病" }, "hypertension") === "maybe" && lv({ pastHistory: "爸爸高血壓糖尿病" }, "diabetes") === "maybe" && lv({ pastHistory: "Family history: cancer" }, "cancer") === "maybe");
  check("家人的字樣寫在標籤上", /家人/.test((att({ pastHistory: "母親有糖尿病" }, "diabetes") || {}).label || ""));
  check("家人之後另外寫到病人自己 → 照樣提醒", lv({ pastHistory: "母親高血壓;病人高血壓服藥中" }, "hypertension") === "mention" && lv({ pastHistory: "Father had stroke. Hypertension on medication" }, "hypertension") === "mention");
  check("mother of two 是病人自己", lv({ historyPresent: "Mother of two, hypertension" }, "hypertension") === "mention");
  check("抗凝血不管是不是家人都提醒", lv({ pastHistory: "媽媽 warfarin" }, "anticoagulant") === "mention");
  check("全形冒號的否定", lv({ pastHistory: "否認：高血壓" }, "hypertension") === "maybe");
  check("前面一句否定、後面一句確有 → 提醒", lv({ pastHistory: "無高血壓家族史", historyPresent: "高血壓服藥中" }, "hypertension") === "mention");
  const two = (a, b) => ({ soapNotes: [Object.assign({ id: "o", visitDate: "2026-01-01" }, a), Object.assign({ id: "n", visitDate: "2026-02-01" }, b)] });
  check("較早就診寫過抗凝血、最近沒寫 → 照樣提醒,寫明哪一天", (att(two({ subjective: "on warfarin" }, { subjective: "better" }), "anticoagulant") || {}).source === "2026-01-01 S");
  check("較早就診的懷孕不沿用", lv(two({ subjective: "pregnant" }, { subjective: "better" }), "pregnancy") === "none");
  check("問 preceptor 那欄也看,但行政的 Red Flags 字樣不算", lv(two({}, { referralOrSupervisorQuestion: "需核實抗凝藥" }), "anticoagulant") === "mention" && lv(two({}, { referralOrSupervisorQuestion: "原表 Red Flags 欄:虛構保險" }), "redflag") === "none");
}

(async () => {
  const { pathToFileURL } = require("url");
  const H = await import(pathToFileURL(path.join(ROOT, "src", "clinical-handler.mjs")).href);
  const touched = [];
  const core = new Proxy({}, { get: (_, k) => async () => { touched.push(String(k)); return { revision: 1, value: "{}" }; } });
  const handle = H.createClinicalHandler({
    core, ensureSchema: async () => {}, authConfigured: false, devBypass: false,
    passphraseAuth: { async verifyToken(t) { return t === "good" ? { ok: true } : { ok: false, reason: t ? "bad" : "no_token" }; } },
    verify: async () => ({ ok: false, reason: "no_token" }), version: "t", dbName: "t", environment: "test", log: () => {},
  });
  const url = "https://example.invalid/__clinical/kv/" + P.STORAGE_KEY;
  const req = (method, headers, body) => handle(new Request(url, { method, headers: { [H.CLIENT_HEADER]: "t", ...(headers || {}) }, body }));
  check("沒通行證 GET 診前單 → 401", (await req("GET")).status === 401);
  check("錯的通行證 GET → 401", (await req("GET", { [H.AUTH_HEADER]: "nope" })).status === 401);
  check("沒通行證 PUT → 401", (await req("PUT", { "If-Match": "1" }, "{}")).status === 401);
  check("被拒的請求一次都沒碰到資料層", touched.length === 0, touched);
  { const r = await req("DELETE", { [H.AUTH_HEADER]: "good", "If-Match": "1" }); const j = await r.json().catch(() => ({})); check("有通行證也不能 DELETE 診前單(protected_key)", r.status === 405 && j.error === "protected_key", { status: r.status, j }); }
  check("PROTECTED_KEYS 有診前單", H.PROTECTED_KEYS.has(P.STORAGE_KEY));
  check("有通行證但沒 If-Match 的 PUT → 428(不准蓋掉沒讀過的那本)", (await req("PUT", { [H.AUTH_HEADER]: "good" }, "{}")).status === 428);
  console.log(`validate-preshift: ${pass} PASS / ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL 通行碼段丟錯", e && e.stack); process.exit(1); });
