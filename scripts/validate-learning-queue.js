#!/usr/bin/env node
/* validate-learning-queue.js — Phase B1 學習佇列的真值表(js/learning-queue.js)+ 接線。
 *
 * 驗收標準(docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md §9 B):每題可回到來源病例;同一問題可合併;狀態一鍵;
 * 答案存雲端、在備份內;關閉佇列不影響病歷。外加:雲端只存狀態 / 答案 / 連結,不複製病歷文字。
 * 病例全部虛構;卡片連結用真的知識庫 + 361 穴索引(同 validate-auto-link 的載入方式)。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const L = require("../js/learning-queue.js");
const A = require("../js/auto-link.js");
const P = require("../js/preshift.js");
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 400) : ""}`); } };

const T1 = "2026-12-01T10:00:00.000Z", T2 = "2026-12-01T11:00:00.000Z", T3 = "2026-12-01T12:00:00.000Z";
const note = (id, extra) => Object.assign({ id, visitDate: "2026-11-20" }, extra);
const cases = [
  { id: "case.f1", displayCode: "XAA", patientCode: "PT-900001", caseTitle: "虛構:頸痛", soapNotes: [
    note("s1", { referralOrSupervisorQuestion: "Provider: Dr. Fictional\n為什麼選 GB21 不選 SI14?" }),
    note("s2", { visitDate: "2026-11-27", referralOrSupervisorQuestion: "為什麼選 GB21,不選 SI14 ?", outcomeVerdict: "no_change", pointsUsed: "GB20 GB21\nLI4", formulaHerbs: "葛根湯 6g" }),
    note("s3", { referralOrSupervisorQuestion: "Provider: Dr. Fictional", outcomeVerdict: "improved" }),
    note("s4", { referralOrSupervisorQuestion: "   ", outcomeVerdict: "worsened" }),
  ] },
  { id: "case.f2", displayCode: "XBB", caseTitle: "虛構:失眠", soapNotes: [note("s5", { referralOrSupervisorQuestion: "酸棗仁湯要煎多久?" })] },
  { id: "case.old", deprecated: true, soapNotes: [note("s9", { referralOrSupervisorQuestion: "退役病例的問題不該出現" })] },
];
const gaps = [{ fieldName: "symptomLinks", fieldLabel: "症狀 Symptom", query: "虛構缺口詞", count: 3, lastLoggedAt: T2 }];

/* ---------- collect ---------- */
const items = L.collect({ cases, gaps });
const byId = (id) => items.find((i) => i.id === id);
check("preceptor 問題收進來(去掉 Provider 那行)", byId("q:s1") && byId("q:s1").text === "為什麼選 GB21 不選 SI14?", byId("q:s1"));
check("只有 Provider 那行 = 不是問題,不收", !byId("q:s3"));
check("空白問題不收", !byId("q:s4"));
check("判定「無變化」收成回頭看的就診", byId("v:s2") && byId("v:s2").kind === "verdict" && /無變化/.test(byId("v:s2").text));
check("判定「加重」也收", byId("v:s4") && /加重/.test(byId("v:s4").text));
check("判定「改善」不收", !byId("v:s3"));
check("回頭看的題目不寫成「無效」的結論", !items.some((i) => /無效/.test(i.text)));
check("回頭看的題目帶當時的用穴 / 方藥第一行", byId("v:s2") && byId("v:s2").detail === "GB20 GB21 · 葛根湯 6g", byId("v:s2") && byId("v:s2").detail);
check("每題都帶得回來源病例與 SOAP", items.filter((i) => i.kind !== "gap").every((i) => i.caseId && i.soapId));
check("退役病例不收", !items.some((i) => i.caseId === "case.old"));
check("知識缺口收進來,鍵跟 app.js 的缺口鍵同一套", byId("g:symptomLinks␟虛構缺口詞") && /虛構缺口詞/.test(byId("g:symptomLinks␟虛構缺口詞").text));
check("collect 不改輸入", JSON.stringify(cases[0].soapNotes[0]) === JSON.stringify(note("s1", { referralOrSupervisorQuestion: "Provider: Dr. Fictional\n為什麼選 GB21 不選 SI14?" })));

/* 跟診前單同一條「Provider 不是問題」規則 */
for (const v of ["Provider: A\nQ1", "preceptor：B\nQ2\nQ3", "Q only", "Attending: C", "", "Supervisor : D\nwhy?"]) {
  check(`questionOf 與 preshift.splitSupervisorField 一致:${JSON.stringify(v)}`, L.questionOf(v) === P.splitSupervisorField(v).question, [L.questionOf(v), P.splitSupervisorField(v).question]);
}

/* ---------- view:合併、預設狀態 ---------- */
let groups = L.view(items, L.emptyState());
const qGroup = groups.find((g) => g.ids.includes("q:s1"));
check("標點 / 空白不同的同一題併成一題", qGroup && qGroup.ids.length === 2 && qGroup.ids.includes("q:s2"), qGroup && qGroup.ids);
check("不同的問題不併", groups.find((g) => g.ids.includes("q:s5")).ids.length === 1);
check("沒有紀錄 = 已記下(不用先分類)", groups.every((g) => g.status === "noted"));
check("合併後來源依日期新到舊", qGroup.sources[0].soapId === "s2");

/* ---------- applyPatch:一鍵、寫到每個來源、不改輸入 ---------- */
const s0 = L.emptyState();
let s1 = L.applyPatch(s0, qGroup.ids, { answer: "GB21 是膽經,這位病人肩頸外側緊;SI14 偏肩胛內上。" }, T1);
check("applyPatch 不改輸入", Object.keys(s0.items).length === 0);
check("答案寫進合併的每一個來源", s1.items["q:s1"].answer && s1.items["q:s2"].answer === s1.items["q:s1"].answer);
check("寫了答案、原本已記下 → 自動變已解答", s1.items["q:s1"].status === "answered");
let s2 = L.applyPatch(s1, ["q:s5"], { answer: "   " }, T1);
check("空白答案不自動變已解答", s2.items["q:s5"].status === "noted");
let s3 = L.applyPatch(s2, qGroup.ids, { status: "closed" }, T2);
check("一鍵結案,答案留著", s3.items["q:s1"].status === "closed" && /GB21/.test(s3.items["q:s1"].answer));
let s4 = L.applyPatch(s3, qGroup.ids, { answer: "補一句", status: "closed" }, T3);
check("明講狀態時不被自動改回已解答", s4.items["q:s1"].status === "closed");
let threw = false; try { L.applyPatch(s1, ["q:s1"], { status: "bogus" }, T1); } catch (_) { threw = true; }
check("不認得的狀態直接拒絕", threw);
groups = L.view(items, s3);
check("view 讀到合併題的狀態", groups.find((g) => g.ids.includes("q:s1")).status === "closed");
check("待處理排前面", groups[0].status === "noted");

/* 雲端只存狀態 / 答案 / 連結 —— 不複製病歷 */
const stored = JSON.stringify(s4);
check("雲端存的鍵只有 status/answer/links/updatedAt", Object.values(s4.items).every((v) => Object.keys(v).sort().join() === "answer,links,status,updatedAt"));
check("雲端不存病例標題、代號、問題原文、用穴", !/虛構:頸痛|XAA|PT-900001|為什麼選|GB20 GB21/.test(stored));

/* ---------- parseState ---------- */
check("parseState(null) = 空", Object.keys(L.parseState(null).items).length === 0);
for (const bad of ['{"items":[]}', '{"x":1}', "[]", "null"]) {
  let t = false; try { L.parseState(bad); } catch (_) { t = true; }
  check(`parseState 拒絕壞形狀 ${bad}`, t || bad === "null" && Object.keys(L.parseState(bad === "null" ? null : bad).items).length === 0);
}
let tb = false; try { L.parseState("{broken"); } catch (_) { tb = true; }
check("parseState 壞 JSON → throw(呼叫端唯讀、不覆蓋)", tb);

/* ---------- 卡片連結(真的知識庫 + 361 穴) ---------- */
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1].split("?")[0]);
const ctx = { window: {} }; ctx.globalThis = ctx.window; vm.createContext(ctx);
for (const s of srcs.filter((s) => s.startsWith("data/generated/knowledge") || s === "data/generated/points_361.js"))
  vm.runInContext(fs.readFileSync(path.join(ROOT, s), "utf8"), ctx);
const K = ctx.window.ACUTING_KNOWLEDGE;
const P361 = ctx.window.ACUTING_POINTS_361;
const p361 = Array.isArray(P361) ? P361 : (P361.records || Object.values(P361));
check("分母合理:361 穴、方劑 ≥ 200、中藥 ≥ 300", p361.length >= 361 && K.formulas.records.length >= 200 && K.herbs.records.length >= 300);
const pIdx = A.buildPointIndex(p361.map((p) => ({ code: p.code, nameZh: p.name_zh || p.chinese, pinyin: p.pinyin, review_status: p.review_status })));
const hIdx = A.buildHerbIndex(K.formulas.records, K.herbs.records);
const gegen = K.formulas.records.find((r) => r.name_zh === "葛根湯" && r.review_status !== "deprecated");
const l1 = L.linksFromText("GB21 是膽經,肩頸外側緊時用;另外可以考慮 葛根湯。", A, pIdx, hIdx);
check("答案裡的穴位代碼連到穴位卡", l1.includes("point:GB21"), l1);
check("答案裡單獨寫的方名連到方劑卡", gegen && l1.includes("formula:" + gegen.id), l1);
const l2 = L.linksFromText("這位病人睡不好,下次問問看飲食。", A, pIdx, hIdx);
check("一般敘述不亂連", l2.length === 0, l2);
check("沒有索引時不連、不拋錯", L.linksFromText("GB21", null, null, null).length === 0);

/* ---------- 卡片反查、摘要 ---------- */
let s5 = L.applyPatch(L.emptyState(), qGroup.ids, { answer: "GB21 肩井", links: ["point:GB21"] }, T1);
s5 = L.applyPatch(s5, ["q:s5"], { links: ["point:GB21"] }, T1);   // 有連結、沒答案
groups = L.view(items, s5);
const hits = L.questionsFor(groups, "point", "GB21");
check("知識卡反查:只回有答案的題目", hits.length === 1 && hits[0].ids.includes("q:s1"), hits.map((h) => h.ids));
check("知識卡反查:別張卡沒有", L.questionsFor(groups, "point", "ST36").length === 0);
const sum = L.summary(groups);
check("摘要:待處理 / 已解答數字對", sum.answered === 1 && sum.open === groups.length - 1 && sum.total === groups.length, sum);
check("摘要:待處理依來源分", sum.byKind.verdict === 2 && sum.byKind.gap === 1 && sum.byKind.preceptor === 1, sum.byKind);

/* ---------- 題目改寫過,舊答案不能掛到新題目底下(2026-12-02 修 bug) ---------- */
{
  const ask = (q) => L.collect({ cases: [{ id: "c", soapNotes: [{ id: "z1", visitDate: "2026-11-01", referralOrSupervisorQuestion: q }] }] });
  const Q = "虛構:進針多深?", s = L.applyPatch(L.emptyState(), ["q:z1"], { answer: "虛構答案", links: ["point:GB21"] }, T1, Q);
  const same = L.view(ask(Q + " "), s)[0], changed = L.view(ask("虛構:湯藥煎多久?"), s)[0];
  check("題目沒改(只差標點空白):答案照舊、上知識卡", same.status === "answered" && L.questionsFor([same], "point", "GB21").length === 1);
  check("題目改寫:退回已記下、答案留著、不上知識卡", changed.status === "noted" && changed.answer === "虛構答案" && L.questionsFor([changed], "point", "GB21").length === 0, changed);
  const again = L.view(ask("虛構:湯藥煎多久?"), L.applyPatch(s, ["q:z1"], { answer: "虛構新答案", status: "answered" }, T2, "虛構:湯藥煎多久?"))[0];
  check("確認後重存:恢復正常", again.status === "answered" && !again.textChanged);
  check("雲端只存指紋,不存題目原文", !JSON.stringify(s).includes("進針"));
}

/* ---------- 接線 ---------- */
const iLq = html.indexOf('src="js/learning-queue.js"'), iApp = html.indexOf('src="app.js"'), iUi = html.indexOf('src="js/learning-queue-ui.js"'), iCm = html.indexOf('src="js/cloud-mirror.js"');
check("index.html:learning-queue.js 在 app.js 前、UI 在 app.js 後、cloud-mirror 更前", iLq > 0 && iLq < iApp && iUi > iApp && iCm > 0 && iCm < iLq);
check("index.html:有 #learnApp 頁面段落", /data-workspace="learn"[\s\S]{0,400}id="learnApp"/.test(html));
check("index.html:導覽有學習佇列", /href="#ws\/learn"/.test(html));
const router = fs.readFileSync(path.join(ROOT, "js", "router.js"), "utf8");
check("router 認得 learn 工作區", /WORKSPACES = \[[^\]]*"learn"/.test(router));
check("雲端鍵不用 acuting-clinical- 前綴(409 備份會落到病例的格子)", !L.STORAGE_KEY.startsWith("acuting-clinical-"));
const handler = fs.readFileSync(path.join(ROOT, "src", "clinical-handler.mjs"), "utf8");
const prot = (handler.match(/PROTECTED_KEYS = new Set\(\[([\s\S]*?)\]\)/) || [])[1] || "";
check("PROTECTED_KEYS 含學習佇列(必帶 If-Match、不能 DELETE)", prot.includes(`"${L.STORAGE_KEY}"`));
const pull = fs.readFileSync(path.join(ROOT, "scripts", "pull-clinical-from-d1.js"), "utf8");
check("D1 備份腳本帶走學習佇列", pull.includes(`"${L.STORAGE_KEY}"`));
const ui = fs.readFileSync(path.join(ROOT, "js", "learning-queue-ui.js"), "utf8");
check("UI 走 cloud-mirror(同筆記的同步規則)", /AcuTingCloudMirror/.test(ui) && /makeMirror/.test(ui));
check("UI 不寫病例(沒有 persistClinicalCases / writeKey 病例鍵)", !/persistClinicalCases|acuting-clinical-cases-v1/.test(ui));
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
check("知識卡「我的病例」接上「我問過的問題與答案」", /cardQaHtml\(kind, id\)/.test(app));

console.log(`validate-learning-queue: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
