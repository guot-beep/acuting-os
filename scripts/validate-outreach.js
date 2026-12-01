#!/usr/bin/env node
/**
 * validate-outreach.js — 活動義診系列(2026-11-30)的真值表。虛構病例,require 真正在跑的 js/outreach.js 與 js/visit-handoff.js。
 *
 * 守的事:
 *   1. 活動匯入 append-only:新 id 新增;既有 id 只補空白欄位,她寫過的字一個都不覆寫(不同就列出「保留你的」)。
 *   2. 未知欄位、壞 id、壞日期整份拒絕預覽;預覽本身不改資料。
 *   3. 兩台裝置:基準對不上就拒絕寫入,不蓋掉對方。
 *   4. 病人列只搬她寫的欄位(用穴、處置、變化、按語),不生成任何一句。
 *   5. 就診交接:活動病人的編號 = 活動流水號、沒有顯示代號、不需要 ❤️★🌙;流水號撞號或格式錯就擋。
 *   6. 接線:index.html 載入兩支、router 認得 #ws/outreach、normalizer 有 outreachEventId、表單存檔不會清掉它。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
global.window = undefined;
const O = require(path.join(ROOT, "js/outreach.js"));
global.AcuTingCaseSearch = require(path.join(ROOT, "js/case-search.js"));
const H = require(path.join(ROOT, "js/visit-handoff.js"));

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) pass++; else { fail++; console.log("  FAIL " + name); } }
function throws(fn, name) { try { fn(); ok(false, name + "(應該丟錯)"); } catch (_) { ok(true, name); } }

const NOW = "2026-11-30T12:00:00.000Z";
const ev = { id: "evt.2099-01-01-test-run", title: "虛構路跑義診", date: "2099-01-01", location: "某碼頭", summaryZh: "她寫的心得" };

// ── 1. 新增 / 編輯 / id ──
let d = O.addEvent(O.emptyData(), ev, NOW);
ok(d.events.length === 1 && d.events[0].summaryZh === "她寫的心得", "addEvent 新增一筆");
throws(() => O.addEvent(d, ev, NOW), "同 id 再新增要擋");
throws(() => O.addEvent(d, { id: "bad id", title: "x" }, NOW), "壞 id 要擋");
throws(() => O.addEvent(d, { id: "evt.x", title: "" }, NOW), "沒有名稱要擋");
throws(() => O.addEvent(d, { id: "evt.y", title: "y", date: "2099/1/1" }, NOW), "壞日期要擋");
ok(O.makeEventId(d, "2099-01-01", "Test Run") === "evt.2099-01-01-test-run-2", "makeEventId 撞號加 -2");
ok(O.makeEventId(O.emptyData(), "", "馬拉松") === "evt.event", "makeEventId 沒有英數時退回 evt.event");
const e2 = O.editEvent(d, ev.id, { summaryZh: "", nextPlan: "下次帶貼紮" }, NOW);
ok(e2.events[0].summaryZh === "" && e2.events[0].nextPlan === "下次帶貼紮" && e2.events[0].location === "某碼頭", "editEvent 以表單為準、沒給的欄位不動");
ok(d.events[0].summaryZh === "她寫的心得", "editEvent 不改原物件");
ok(O.normalize({ events: [ev, Object.assign({}, ev, { title: "第二筆同 id" })] }).events.length === 1, "normalize 重複 id 留第一筆");

// ── 2. 匯入預覽 / 套用 ──
const pNew = O.previewImport(O.emptyData(), JSON.stringify({ schema: O.IMPORT_SCHEMA, event: ev }));
ok(pNew.ok && pNew.mode === "new", "新活動預覽 = new");
const pBadSchema = O.previewImport(d, { schema: "x", event: ev });
ok(!pBadSchema.ok, "schema 不對要拒");
const pUnknown = O.previewImport(d, { schema: O.IMPORT_SCHEMA, event: Object.assign({}, ev, { patientNames: "x" }) });
ok(!pUnknown.ok && pUnknown.errors.some((e) => e.includes("patientNames")), "未知欄位整份拒絕並點名");
ok(!O.previewImport(d, "{not json").ok, "壞 JSON 要拒");
const incoming = Object.assign({}, ev, { summaryZh: "匯入檔的另一版心得", nextPlan: "匯入的下次計畫", location: "" });
const before = JSON.stringify(d);
const pFill = O.previewImport(d, { schema: O.IMPORT_SCHEMA, event: incoming });
ok(JSON.stringify(d) === before, "預覽不改資料");
ok(pFill.ok && pFill.mode === "fill" && pFill.fill.join() === "nextPlan", "既有活動只補空白欄位");
ok(pFill.kept.length === 1 && pFill.kept[0].key === "summaryZh", "內容不同的欄位列為保留");
const applied = O.applyImport(d, pFill, NOW);
ok(applied.events[0].summaryZh === "她寫的心得" && applied.events[0].nextPlan === "匯入的下次計畫" && applied.events[0].location === "某碼頭", "套用:她的字不被覆寫、空白被補、空值不清掉既有");
const pSame = O.previewImport(applied, { schema: O.IMPORT_SCHEMA, event: incoming });
ok(pSame.mode === "same" && O.applyImport(applied, pSame, NOW) .events[0].updatedAt === applied.events[0].updatedAt, "重匯同一份 = 不動");
throws(() => O.applyImport(d, pBadSchema, NOW), "沒通過的預覽不能套用");

// ── 3. 兩台裝置 ──
let cloud = JSON.stringify(d);
const sA = O.makeSession({ read: () => cloud, write: (s) => { cloud = s; } });
const sB = O.makeSession({ read: () => cloud, write: (s) => { cloud = s; } });
sA.load(); sB.load();
ok(sA.commit(O.editEvent(sA.data(), ev.id, { nextPlan: "A 寫的" }, NOW)).ok, "A 先寫成功");
const rB = sB.commit(O.editEvent(sB.data(), ev.id, { notes: "B 寫的" }, NOW));
ok(!rB.ok && rB.conflict && JSON.parse(cloud).events[0].nextPlan === "A 寫的", "B 基準過期:拒絕,不蓋掉 A");
ok(sB.data().events[0].nextPlan === "A 寫的", "B 拒絕後重讀到最新");

// ── 4. 病人列 / 跨活動索引 ──
const cases = [
  { id: "c1", patientCode: "TST-X99-01", outreachEventId: ev.id, caseTitle: "Right knee pain", categoryPrimary: "musculoskeletal",
    soapNotes: [{ visitDate: "2099-01-01", pointsUsed: "虛構穴 A", modalities: "按摩", outcomes: "7→3", reflection: "下次先起針", ifIneffectivePlan: "" }] },
  { id: "c2", patientCode: "TST-X99-02", outreachEventId: ev.id, caseTitle: "Calf pain", soapNotes: [{ acupointLinks: ["ST36"] }] },
  { id: "c3", patientCode: "PT-ZZZZZZ", caseTitle: "不是活動病人", soapNotes: [] },
  { id: "c4", patientCode: "TST-X99-03", outreachEventId: "evt.missing", soapNotes: [] },
];
const rows = O.caseRows(cases, ev.id);
ok(rows.length === 2 && rows[0].code === "TST-X99-01", "只列掛在這場活動的病例");
ok(rows[0].points === "虛構穴 A" && rows[0].reflection === "下次先起針" && rows[0].outcomes === "7→3", "原樣搬她寫的欄位");
ok(rows[1].points === "ST36" && rows[1].reflection === "", "沒寫用穴退回穴位卡;沒寫反省就是空,不生成");
const idx = O.complaintIndex(cases, d);
ok(idx.length === 2 && idx[0].category === "musculoskeletal" && idx[1].category === "", "索引依主類別分組,未分類排最後");
ok(O.orphanCases(cases, d).map((c) => c.id).join() === "c4", "指向不存在活動的病例要被點出來");

// ── 5. 就診交接:活動病人 ──
const note = { visitDate: "2099-01-01", subjective: "虛構", pointsUsed: "虛構穴" };
const items = [
  { ref: "o1", patientCode: "TST-X99-01", note, newCase: { caseTitle: "Right knee pain", clinicSite: "outreach", outreachEventId: ev.id } },
  { ref: "o2", patientCode: "AQZ", note, newCase: { caseTitle: "x", outreachEventId: ev.id } },
  { ref: "o3", patientCode: "TST-X99-03", note, newCase: { caseTitle: "x", outreachEventId: ev.id, displayCode: "AQZ" } },
];
const existing = [{ id: "cx", patientCode: "TST-X99-09", soapNotes: [] }];
const plan = H.planHandoff(existing, items, {});
const r = (ref) => plan.rows.find((x) => x.ref === ref);
ok(r("o1").status === "new_patient" && r("o1").outreach && r("o1").include && !r("o1").errors.length, "活動病人:流水號直接建立,預設勾選,不要顯示代號");
ok(r("o2").errors.length && !r("o2").include, "活動病人編號不是流水號格式要擋");
ok(r("o3").errors.some((e) => e.includes("顯示代號")), "活動病人帶顯示代號要擋");
const plan2 = H.planHandoff(existing, [{ ref: "o5", patientCode: "TST-X99-09", note, newCase: { caseTitle: "x", outreachEventId: ev.id } }], {});
ok(plan2.rows[0].status === "append", "流水號已存在 = 接到既有病人,不重複建立");
const off = H.planHandoff(existing, [items[0]], { o1: { createNew: false } });
ok(!off.rows[0].include, "她取消勾選就不建立");
const out = H.applyHandoff(existing, items, plan, NOW, () => "PT-NEW" + Math.random());
const made = out.find((c) => c.id === H.caseIdFor("o1"));
ok(made && made.patientCode === "TST-X99-01" && made.displayCode === "" && made.outreachEventId === ev.id && made.clinicSite === "outreach", "建立後編號 = 流水號、沒有顯示代號、掛活動");
ok(H.isOutreachSerial("MRT-S26-01") && !H.isOutreachSerial("AQZ") && !H.isOutreachSerial("MRT-S") && !H.isOutreachSerial("mrt-s26-01"), "流水號格式");
const regular = H.planHandoff([], [{ ref: "n1", patientCode: "AQZ", note, newCase: { caseTitle: "x" } }], { n1: { code: "AQZ", createNew: true } });
ok(regular.rows[0].include && !regular.rows[0].outreach, "一般新病人照舊(顯示代號 + 系統編號)");

// ── 5b. 現場紅旗分級(12/01)──
ok(O.normalizeTriage("yellow") === "yellow" && O.normalizeTriage("") === "" && O.normalizeTriage("orange") === "" && O.normalizeTriage(undefined) === "", "分級只收 red / yellow / green,其他 = 沒分級");
ok(O.TRIAGE_KEYS.join() === "red,yellow,green" && O.TRIAGE.every((t) => t.icon && t.zh && t.en), "分級詞彙三層齊全");
ok(O.RED_FLAGS.red.rows.length >= 10 && O.RED_FLAGS.yellow.items.length && O.RED_FLAGS.green.aftercare.length && O.RED_FLAGS.cautions.length && O.RED_FLAGS.intake.length === 3, "紅旗清單四段 + 問診三題都在");
ok(!/[A-Z]{2,}-[A-Z0-9]+-\d/.test(JSON.stringify(O.RED_FLAGS)), "紅旗清單不帶任何病人流水號(公開 repo)");
const triCases = [
  { id: "t1", patientCode: "TST-X99-11", outreachEventId: ev.id, outreachTriage: "yellow",
    soapNotes: [{ visitDate: "2099-01-01", advice: "保暖", referralDecision: { status: "referred", reasonText: "建議 72 小時內就醫" } }] },
  { id: "t2", patientCode: "TST-X99-12", outreachEventId: ev.id, outreachTriage: "bogus", soapNotes: [{ visitDate: "2099-01-01" }] },
];
const triRows = O.caseRows(triCases, ev.id);
ok(triRows[0].triage === "yellow" && triRows[0].advice === "保暖" && triRows[0].referral.status === "referred" && triRows[0].referral.reasonText === "建議 72 小時內就醫", "病人列帶分級、注意事項、轉診決定(原樣)");
ok(triRows[1].triage === "" && triRows[1].referral === null && triRows[1].advice === "", "沒分級 / 沒轉診就是空,不假定 green");
const triItems = [
  { ref: "t1", patientCode: "TST-X99-21", note: Object.assign({}, note, { referralDecision: { status: "referred", reasonText: "r" } }), newCase: { caseTitle: "x", outreachEventId: ev.id, outreachTriage: "red" } },
  { ref: "t2", patientCode: "TST-X99-22", note, newCase: { caseTitle: "x", outreachEventId: ev.id, outreachTriage: "orange" } },
];
const triPlan = H.planHandoff([], triItems, {});
ok(triPlan.rows[0].include && !triPlan.rows[0].errors.length, "交接檔帶合法分級可建立");
ok(triPlan.rows[1].errors.some((e) => e.includes("紅旗分級")) && !triPlan.rows[1].include, "交接檔分級值不合法要擋並說明");
const triMade = H.applyHandoff([], triItems, triPlan, NOW, () => "PT-T");
ok(!triMade.some((c) => c.id === H.caseIdFor("t2")), "分級不合法的那筆沒有建立");
const tm = triMade.find((c) => c.id === H.caseIdFor("t1"));
ok(tm && tm.outreachTriage === "red" && tm.soapNotes[0].referralDecision.status === "referred", "建立後分級在病例、轉診決定在 SOAP");

// ── 6. 接線 ──
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
const router = fs.readFileSync(path.join(ROOT, "js/router.js"), "utf8");
ok(/<script defer src="js\/outreach\.js"><\/script>\s*<script defer src="js\/outreach-ui\.js"><\/script>/.test(html), "index.html 依序載入 outreach.js → outreach-ui.js");
ok(html.includes('data-workspace="outreach"') && html.includes('id="outreachApp"') && html.includes('href="#ws/outreach"'), "活動頁區塊與導覽連結");
ok(html.includes('name="outreachEventId"'), "病例表單有活動下拉");
ok(/"outreach"/.test(router.match(/WORKSPACES = \[[^\]]*\]/)[0]), "router 認得 outreach 工作區");
ok(/outreachEventId: String\(value\.outreachEventId \|\| ""\)/.test(app), "normalizeClinicalCase 收 outreachEventId");
ok(/outreachEventId: caseForm\.elements\.outreachEventId && caseForm\.elements\.outreachEventId\.options\.length \? [^:]+: \(current\?\.outreachEventId \|\| ""\)/.test(app), "表單沒有活動選項時存檔保留原值");
ok(app.includes("AcuTingOutreachUI.fillCaseSelect(caseForm.elements.outreachEventId, data.outreachEventId)"), "開表單時長出活動選項並保留目前值");
ok(global.AcuTingCaseSearch.CLINIC_SITES.outreach && global.AcuTingCaseSearch.CLINIC_SITES.outreach.zh === "活動義診", "看診地點有「活動義診」");
ok(/clinic_site IN \('bastyr','external','home','outreach'\)/.test(fs.readFileSync(path.join(ROOT, "data/clinical_cases/schema.sql"), "utf8")), "schema.sql CHECK 收 outreach");

ok(/PROTECTED_KEYS[\s\S]{0,400}"acuting-outreach-events-v1"/.test(fs.readFileSync(path.join(ROOT, "src/clinical-handler.mjs"), "utf8")), "worker:活動記錄不可 DELETE");
ok(/OUTREACH_KEY = "acuting-outreach-events-v1"/.test(fs.readFileSync(path.join(ROOT, "scripts/pull-clinical-from-d1.js"), "utf8")), "站外備份會拉活動記錄");
ok(O.STORAGE_KEY === "acuting-outreach-events-v1", "STORAGE_KEY");
const ui = fs.readFileSync(path.join(ROOT, "js/outreach-ui.js"), "utf8");
ok(/<select name="outreachTriage"[^>]*>\s*<option value="">[\s\S]*?value="red"[\s\S]*?value="yellow"[\s\S]*?value="green"/.test(html), "病例表單有紅旗分級(空 = 沒分級)");
ok(/outreachTriage: \["red", "yellow", "green"\]\.includes\(String\(value\.outreachTriage \|\| ""\)\) \? String\(value\.outreachTriage\) : ""/.test(app), "normalizeClinicalCase 收 outreachTriage,其他值 = 空");
ok(/outreachTriage: caseForm\.elements\.outreachTriage \? [^:]+: \(current\?\.outreachTriage \|\| ""\)/.test(app), "表單沒有分級欄時存檔保留原值");
ok(/\$\{redFlagHtml\(\)\}/.test(ui) && /class="or-redflags"/.test(ui), "活動頁畫出現場紅旗區");
ok(/outreach_triage TEXT CHECK \(outreach_triage IS NULL OR outreach_triage IN \('red','yellow','green'\)\)/.test(fs.readFileSync(path.join(ROOT, "data/clinical_cases/schema.sql"), "utf8")), "schema.sql 有 outreach_triage");

console.log(`validate-outreach: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
