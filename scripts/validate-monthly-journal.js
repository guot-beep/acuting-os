#!/usr/bin/env node
/**
 * validate-monthly-journal.js — 臨床月誌(2026-12-01)的真值表。虛構病例,require 真正在跑的 js/monthly-journal.js
 * 與 js/practice-audit.js。
 *
 * 守的事:
 *   1. 數字只從有日期的就診算;新病人 = 第一次有日期的就診落在這個月;沒日期的就診照實說幾筆,不猜月份。
 *   2. 數字只有計數:monthStats 的輸出裡沒有任何「改善 / 有效」這類判定字。
 *   3. 她寫的字:存檔以表單為準、沒給的欄位不動、其他月份不動;壞月份擋下;壞資料不讓整本消失。
 *   4. 提醒閉環:文字沒改的提醒保留勾選狀態;勾在原本的月份;沒做到的可以帶到這個月,不重複帶。
 *   5. 兩台裝置:基準對不上就拒絕寫入,不蓋掉對方。
 *   6. 上個月有看診沒寫 → 提示;跨月份搜尋只搜她寫的字。
 *   7. 接線:index.html 載入兩支、router 認得 #ws/journal、worker 不准 DELETE、站外備份會拉。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const J = require(path.join(ROOT, "js/monthly-journal.js"));
const A = require(path.join(ROOT, "js/practice-audit.js"));

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) pass++; else { fail++; console.log("  FAIL " + name); } }
function throws(fn, name) { try { fn(); ok(false, name + "(應該丟錯)"); } catch (_) { ok(true, name); } }

const NOW = "2099-03-05T12:00:00.000Z";
const cases = [
  // 舊病人:2 月第一次來,3 月回診兩次
  { id: "c1", patientCode: "TST-A", clinicSite: "external", categoryPrimary: "musculoskeletal", caseTitle: "虛構膝痛",
    soapNotes: [{ visitDate: "2099-02-10", acupointLinks: ["ST36"] },
      { visitDate: "2099-03-02", acupointLinks: ["ST36", "SP9"], outcomes: "7→4", outcomeMetrics: [{ metricId: "m.pain", valueNumber: 4 }], reflection: "下次先松筋" },
      { visitDate: "2099-03-20", acupointLinks: ["ST36"], advice: "冰敷" }] },
  // 新病人:3 月第一次來;用穴只有自由文字
  { id: "c2", patientCode: "TST-B", clinicSite: "outreach", outreachEventId: "evt.2099-03-15-run", categoryPrimary: "musculoskeletal", caseTitle: "虛構小腿",
    soapNotes: [{ visitDate: "2099-03-15", pointsUsed: "虛構穴 甲、乙" }] },
  // 同一位病人的第二個病例(不能被算成兩個人)
  { id: "c3", patientCode: "TST-A", clinicSite: "external", categoryPrimary: "mental_sleep", caseTitle: "虛構失眠",
    soapNotes: [{ visitDate: "2099-03-02" }] },
  // 沒有日期的就診:算不進任何月份
  { id: "c4", patientCode: "TST-C", clinicSite: "bastyr", soapNotes: [{ pointsUsed: "x" }, { visitDate: "" }] },
  // 別的月份
  { id: "c5", patientCode: "TST-D", clinicSite: "home", soapNotes: [{ visitDate: "2099-04-01" }] },
];
const outreach = { events: [{ id: "evt.2099-03-15-run", title: "虛構路跑", date: "2099-03-15" }, { id: "evt.other", title: "四月的", date: "2099-04-02" }] };

// ── 1. 數字 ──
const st = J.monthStats(cases, "2099-03", { audit: A, outreach });
ok(st.visits === 4, "3 月就診數 = 4(只算有日期且落在 3 月的)");
ok(st.patients === 2, "病人數以病人編號去重(同一位兩個病例算一位)");
ok(st.newPatients === 1 && st.returningPatients === 1, "新病人 = 第一次有日期的就診在這個月");
ok(st.bySite.external === 3 && st.bySite.outreach === 1 && !st.bySite.bastyr, "看診地點以就診數計");
ok(st.events.length === 1 && st.events[0].id === "evt.2099-03-15-run" && st.events[0].patients === 1, "只列這個月的活動,帶病人數");
ok(st.categories[0].key === "musculoskeletal" && st.categories[0].patients === 2 && st.categories.some((c) => c.key === "mental_sleep" && c.patients === 1), "❤️ 類別以病人數計");
ok(st.records.outcomesText === 1 && st.records.metric === 1 && st.records.reflection === 1 && st.records.advice === 1, "記錄數字:療效 / 分數 / 反省 / 衛教各 1");
ok(st.records.structuredPoints === 2 && st.records.freeTextPointsOnly === 1, "結構化用穴 2 診、只有自由文字 1 診(照實說沒算進排行)");
ok(st.mostUsed && st.mostUsed.points[0].id === "ST36" && st.mostUsed.points[0].visits === 2, "穴位排行沿用 practice-audit,只算這個月(2 月那診不算)");
ok(st.undatedAll === 2, "沒日期的就診照實回報數量");
ok(st.casesSeen.length === 3 && st.casesSeen.find((c) => c.caseId === "c2").isNew === true && st.casesSeen.find((c) => c.caseId === "c1").isNew === false, "這個月看過的病例清單,標出新病人");
ok(J.monthStats(cases, "2099-01", {}).visits === 0, "沒看診的月份 = 0,不報錯");
ok(J.monthStats(cases, "2099-03", {}).mostUsed === null, "沒給 audit 引擎就不算排行(不自己另寫一套)");
const statText = JSON.stringify(st);
ok(!/改善|有效|無效|進步|退步|顯著|improv|effective|significan/i.test(statText), "數字裡沒有任何療效判定字");
ok(JSON.stringify(cases[0].soapNotes.length) === "3", "monthStats 不改病例");

// ── 2. 她寫的字 ──
let d = J.saveEntry(J.emptyData(), "2099-03", { reflection: "她寫的心得", selfAssessment: "問診太快", remindersText: "每位都問 0–10 分\n\n  起針後再問一次  " }, NOW);
let e = J.getEntry(d, "2099-03");
ok(e.reflection === "她寫的心得" && e.selfAssessment === "問診太快" && e.createdAt === NOW, "存檔寫入她的字");
ok(e.reminders.length === 2 && e.reminders[1].text === "起針後再問一次" && e.reminders.every((r) => r.status === ""), "提醒一行一則、去空行與前後空白、還沒勾");
d = J.saveEntry(d, "2099-03", { wentWell: "配穴快" }, "2099-03-06T00:00:00.000Z");
e = J.getEntry(d, "2099-03");
ok(e.reflection === "她寫的心得" && e.wentWell === "配穴快" && e.reminders.length === 2 && e.createdAt === NOW, "沒給的欄位不動、createdAt 不變");
d = J.saveEntry(d, "2099-02", { reflection: "二月" }, NOW);
ok(J.getEntry(d, "2099-03").reflection === "她寫的心得" && d.months.length === 2, "存別的月份不動這個月");
throws(() => J.saveEntry(d, "2099-13", { reflection: "x" }, NOW), "壞月份要擋");
const norm = J.normalize({ months: [{ month: "bad" }, { month: "2099-05", reflection: "a" }, { month: "2099-05", reflection: "第二筆" }, null] });
ok(norm.months.length === 1 && norm.months[0].reflection === "a", "壞的那筆丟掉、同月重複留第一筆,其他照留");
ok(J.normalize(null).months.length === 0 && J.normalize("garbage").months.length === 0, "空 / 壞資料 = 空本,不丟錯");
ok(!J.hasWriting(J.normalizeEntry({ month: "2099-05" })) && J.hasWriting(J.getEntry(d, "2099-02")), "hasWriting:全空 = 沒寫");
const hl = J.saveEntry(d, "2099-03", { highlights: [{ caseId: "c1", note: "第一次用" }, { caseId: "c1", note: "重複" }, { caseId: "" }] }, NOW);
ok(J.getEntry(hl, "2099-03").highlights.length === 1 && J.getEntry(hl, "2099-03").highlights[0].note === "第一次用", "印象深的病例去重、空 id 丟掉");

// ── 3. 提醒閉環 ──
const r0 = J.getEntry(d, "2099-03").reminders;
let d2 = J.setReminderStatus(d, "2099-03", r0[0].id, "done", NOW);
ok(J.getEntry(d2, "2099-03").reminders[0].status === "done", "勾在提醒原本的月份");
throws(() => J.setReminderStatus(d2, "2099-03", r0[0].id, "maybe", NOW), "不合法的狀態要擋");
throws(() => J.setReminderStatus(d2, "2099-03", "r999", "done", NOW), "找不到的提醒要擋");
d2 = J.saveEntry(d2, "2099-03", { remindersText: "每位都問 0–10 分\n新的一則" }, NOW);
const r1 = J.getEntry(d2, "2099-03").reminders;
ok(r1.length === 2 && r1[0].status === "done" && r1[0].id === r0[0].id && r1[1].text === "新的一則" && r1[1].id !== r0[1].id, "改提醒文字:沒改的保留 id 與勾選,刪掉的行刪掉,新的一行新 id");
d2 = J.setReminderStatus(d2, "2099-03", r1[1].id, "not_done", NOW);
let d3 = J.carryReminder(d2, "2099-03", r1[1].id, "2099-04", NOW);
const apr = J.getEntry(d3, "2099-04");
ok(apr && apr.reminders.length === 1 && apr.reminders[0].text === "新的一則" && apr.reminders[0].carriedFrom === "2099-03" && apr.reminders[0].status === "", "沒做到的帶到下個月:複製文字、記來源、狀態重來");
ok(J.getEntry(d3, "2099-03").reminders[1].status === "not_done", "帶過去之後原本那則的勾選還在");
ok(J.getEntry(J.carryReminder(d3, "2099-03", r1[1].id, "2099-04", NOW), "2099-04").reminders.length === 1, "同一句不重複帶");
const d4 = J.carryReminder(J.setReminderStatus(d3, "2099-04", apr.reminders[0].id, "not_done", NOW), "2099-04", apr.reminders[0].id, "2099-05", NOW);
ok(J.getEntry(d4, "2099-05").reminders[0].carriedFrom === "2099-03", "連續帶的提醒記最早的來源月份");

// ── 4. 兩台裝置 ──
let cloud = JSON.stringify(d);
const sA = J.makeSession({ read: () => cloud, write: (s) => { cloud = s; } });
const sB = J.makeSession({ read: () => cloud, write: (s) => { cloud = s; } });
sA.load(); sB.load();
ok(sA.commit(J.saveEntry(sA.data(), "2099-03", { learned: "A 寫的" }, NOW)).ok, "A 先寫成功");
const rB = sB.commit(J.saveEntry(sB.data(), "2099-03", { notes: "B 寫的" }, NOW));
ok(!rB.ok && rB.conflict && J.getEntry(JSON.parse(cloud), "2099-03").learned === "A 寫的" && !J.getEntry(JSON.parse(cloud), "2099-03").notes, "B 基準過期:拒絕,不蓋掉 A");
ok(J.getEntry(sB.data(), "2099-03").learned === "A 寫的", "B 拒絕後重讀到最新");

// ── 5. 提示 / 月份 / 搜尋 ──
const today = new Date(2099, 3, 3);   // 2099-04-03
ok(J.pendingMonth(cases, J.emptyData(), today) === "2099-03", "上個月有看診、沒寫 → 提示那個月");
ok(J.pendingMonth(cases, d, today) === "", "上個月寫過 → 不提示");
ok(J.pendingMonth(cases, J.emptyData(), new Date(2099, 1, 3)) === "", "上個月沒看診 → 不提示");
ok(J.prevMonth("2099-01") === "2098-12" && J.prevMonth("2099-10") === "2099-09", "prevMonth 跨年");
const ml = J.monthList(cases, J.saveEntry(J.emptyData(), "2098-11", { reflection: "x" }, NOW), today);
ok(ml[0] === "2099-04" && ml.includes("2099-02") && ml.includes("2098-11") && !ml.includes(""), "月份清單 = 有就診 ∪ 寫過 ∪ 這個月,新的在前,沒日期的不算");
const sr = J.searchEntries(d2, "0–10");
ok(sr.length === 1 && sr[0].month === "2099-03" && sr[0].label === "提醒", "搜尋找得到提醒");
ok(J.searchEntries(d2, "問診 快").length === 1 && J.searchEntries(d2, "問診 不存在的詞").length === 0, "多個詞要全部出現");
ok(J.searchEntries(d2, "TST-A").length === 0, "搜尋只搜她寫的字,不搜病例");

// ── 6. 接線 ──
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const router = fs.readFileSync(path.join(ROOT, "js/router.js"), "utf8");
const ui = fs.readFileSync(path.join(ROOT, "js/monthly-journal-ui.js"), "utf8");
ok(/<script defer src="js\/practice-audit\.js"><\/script>[\s\S]*<script defer src="js\/monthly-journal\.js"><\/script>\s*<script defer src="js\/monthly-journal-ui\.js"><\/script>/.test(html), "index.html 依序載入 practice-audit → monthly-journal → monthly-journal-ui");
ok(html.includes('data-workspace="journal"') && html.includes('id="journalApp"') && html.includes('href="#ws/journal"'), "月誌區塊與導覽連結");
ok(/"journal"/.test(router.match(/WORKSPACES = \[[^\]]*\]/)[0]), "router 認得 journal 工作區");
ok(/PROTECTED_KEYS[\s\S]{0,600}"acuting-monthly-journal-v1"/.test(fs.readFileSync(path.join(ROOT, "src/clinical-handler.mjs"), "utf8")), "worker:月誌不可 DELETE");
ok(/JOURNAL_KEY = "acuting-monthly-journal-v1"/.test(fs.readFileSync(path.join(ROOT, "scripts/pull-clinical-from-d1.js"), "utf8")), "站外備份會拉月誌");
ok(J.STORAGE_KEY === "acuting-monthly-journal-v1", "STORAGE_KEY");
ok(ui.includes("audit: window.AcuTingPracticeAudit"), "畫面用 practice-audit 算排行(同一套規則)");
ok(!/\.(reflection|wentWell|selfAssessment|learned)\s*=\s*[`"']/.test(ui), "畫面從不自己寫入她的欄位");

console.log(`validate-monthly-journal: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
