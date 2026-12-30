#!/usr/bin/env node
/* validate-case-learning.js — D39 學習層 acuting-case-learning-v1(js/case-learning.js)與交接檔 learning 匯入
 * (js/visit-handoff.js)的真值表 + 往返測試 + 接線檢查。docs/CLINICAL_RECORD_CONTRACT.md §5、§6、§8、§9。
 *
 * 守的事:
 *   A. 唯讀介面 forNote(soapId, cases) → { learning: { caseId, visitDate, items } }:病例 / 就診日期跟系統那筆 SOAP 逐字相同才回;
 *      沒有學習層(舊資料)= null,而且整份摘要的 HTML 跟沒接學習層時逐字相同;讀不到 / 讀不懂 = null、不拋錯。
 *   B. 匯入擋下:note 的未知欄位、禁帶欄位、teaching 缺 by/date、數字信心度、setIndex 超過組數、病例與日期不符……
 *   C. 重複匯入:同一份重放零變化;多一項只加一項;同 id 內容不同保留原本(含 Ting 標過 reviewed 的);學習層沒寫到 → 重放補上。
 *   D. 未對應穴位:耳穴 / 阿是 / M-UE-48 照樣顯示原文,組別解析照樣掛在組上。
 *   E. 同日與歷史切面:診前(before)看不到當天的學習項目,當天看得到。
 *   F. 往返:匯入 → 重匯 → 回讀,學習項目逐項相同;SOAP 的醫師欄位逐字不變、tcmPatternSelections 沒被 AI 填。
 *   H. 編輯往返(2026-12-21):匯入後用表單編輯再存(真的執行 app.js 的白名單建構器)→ 學習項目不變;改日期 / 刪就診 → 不顯示但仍在、audit() 列得出來。
 *   G. 接線:app.js 三個工作區共用 clinicalBriefView 的 forNote;index.html 載入順序;v1 欄位清單 = normalizeSoapNote 白名單。
 * 全部虛構病例,不讀任何真實資料、不連任何雲端。 */
"use strict";
const fs = require("fs");
const path = require("path");
const L = require("../js/case-learning.js");
const H = require("../js/visit-handoff.js");
const B = require("../js/clinical-brief-ui.js");
const S = require("../js/acu-sets.js");
const A = require("../js/auto-link.js");
const P = require("../js/preshift.js");
const { readNormalizerShapes, loadNormalizers } = require("./lib/clinical-normalizer-shape.js");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) pass++;
  else { fail++; console.log("FAIL", name, detail !== undefined ? "→ " + JSON.stringify(detail).slice(0, 600) : ""); }
}
const clone = (v) => JSON.parse(JSON.stringify(v));
const hasErr = (row, re) => row.errors.some((e) => re.test(e));
const NOW = "2026-12-09T20:00:00.000Z";

// ── 虛構病例 ───────────────────────────────────────────────────────────
const POINTS = "Set 1: 15 mins\nLI-15 / 肩髃 (L)\nSI-11 / 天宗\nM-UE-48 / 肩前\nSet 2: 20 mins\nST-36 / 足三里 (B)\n耳穴神門（示意）\nAshi points / 阿是穴 (R upper trapezius)";
const CASE_A = {
  id: "case.fx-learning-a", patientCode: "PT-FX9001", caseTitle: "Fictional shoulder case", status: "active",
  chiefComplaint: "Fictional shoulder ache", historyPresent: "Fictional history of desk work", tcmPatterns: ["Fictional case-level pattern"],
  soapNotes: [
    { id: "soap.fx-a1", visitDate: "2026-11-20", subjective: "Fictional fatigue and shoulder ache", tongueBody: "Pale (fictional)",
      tcmPattern: "Qi stagnation (fictional original wording)", treatmentPrinciple: "Move qi (fictional)", pointsUsed: POINTS,
      referralOrSupervisorQuestion: "Provider: Dr. Fiction\nFictional question for preceptor" },
    { id: "soap.fx-a2", visitDate: "2026-12-03", subjective: "Fictional follow-up, ache eased", tcmPattern: "Same as before (fictional)",
      pointsUsed: "Set 1: 10 mins\nLI-4 / 合谷 (R)" },
    { id: "soap.fx-a0", visitDate: "", subjective: "Fictional undated note" },
  ],
};
const CASE_B = { id: "case.fx-learning-b", patientCode: "PT-FX9002", caseTitle: "Fictional second case", soapNotes: [
  { id: "soap.fx-b1", visitDate: "2026-11-20", subjective: "Fictional other patient" }] };
const CASES = [CASE_A, CASE_B];
const SNAP = JSON.stringify(CASES);

const LEARN_A1 = [
  { id: "a1", section: "tcm.candidate", source: "ai_learning", author: "ChatGPT", createdAt: NOW, review: "unreviewed",
    role: "possible_secondary", patternId: "pattern.spleen_qi_deficiency", en: "Possible Spleen qi deficiency (fictional)", zh: "可能兼脾氣虛(虛構)",
    for: [{ en: "Fatigue", zh: "疲勞", cite: "2026-11-20.subjective" }], against: [], missing: [{ en: "Appetite and stools", zh: "食慾、大便" }], support: "possible" },
  { id: "a2", section: "acu.set", setIndex: 2, source: "ai_learning", en: "Set two pairs distal and local points (fictional)", zh: "第二組遠近配穴(虛構)" },
  { id: "t1", section: "teaching", source: "preceptor_teaching", by: "Dr. Fiction", date: "2026-11-20", mode: "paraphrase", en: "Check the trapezius first (fictional)", zh: "先查斜方肌(虛構)" },
  { id: "q1", section: "ask.must", source: "ai_learning", en: "Does heat or ice help more? (fictional)", zh: "熱敷還是冰敷比較舒服?(虛構)", purpose: "寒熱" },
  { id: "v1", section: "verify", source: "verification_needed", field: "2026-11-20.tongueBody", en: "Coating not recorded (fictional)", zh: "舌苔未記(虛構)" },
];
const DOC = { version: 1, notes: { "soap.fx-a1": { caseId: CASE_A.id, visitDate: "2026-11-20", items: LEARN_A1 } } };
const RAW = JSON.stringify(DOC);
const readerOf = (raw, cases) => L.createReader({ read: () => raw, cases: () => cases || CASES });

// ── A. 唯讀介面 ─────────────────────────────────────────────────────────
{
  const r = readerOf(RAW);
  const got = r.forNote("soap.fx-a1");
  check("A1 回傳形狀 = { learning: { caseId, visitDate, items } }", got && Object.keys(got).join() === "learning" && Object.keys(got.learning).join() === "caseId,visitDate,items", got);
  check("A2 caseId、visitDate 是原 SOAP 的", got && got.learning.caseId === CASE_A.id && got.learning.visitDate === "2026-11-20");
  check("A3 學習項目逐項相同", got && L.canon(got.learning.items) === L.canon(LEARN_A1));
  got.learning.items[0].en = "mutated";
  check("A4 回傳的是副本:畫面改不到學習層", r.forNote("soap.fx-a1").learning.items[0].en === LEARN_A1[0].en);
  check("A5 沒有學習項目的 SOAP → null", r.forNote("soap.fx-a2") === null);
  check("A6 SOAP id 不在病例裡 → null", r.forNote("soap.fx-nope") === null);
  const wrongCase = clone(DOC); wrongCase.notes["soap.fx-a1"].caseId = CASE_B.id;
  check("A7 病例不符 → null", readerOf(JSON.stringify(wrongCase)).forNote("soap.fx-a1") === null);
  const wrongDate = clone(DOC); wrongDate.notes["soap.fx-a1"].visitDate = "2026-11-21";
  check("A8 就診日期不符 → null", readerOf(JSON.stringify(wrongDate)).forNote("soap.fx-a1") === null);
  // 重複的那筆放在前面:只取「最後一筆」的實作會拿到 CASE_A 那筆而放行 —— 這條就是要抓那種實作
  const dupCases = [{ ...CASE_B, soapNotes: [...CASE_B.soapNotes, { id: "soap.fx-a1", visitDate: "2026-11-20" }] }, CASE_A];
  check("A9 同一個 SOAP id 出現在兩個病例 → null(不猜)", readerOf(RAW, dupCases).forNote("soap.fx-a1") === null);
  const undated = clone(DOC); undated.notes["soap.fx-a0"] = { caseId: CASE_A.id, visitDate: "", items: [LEARN_A1[3]] };
  check("A10 沒日期的 SOAP → null", readerOf(JSON.stringify(undated)).forNote("soap.fx-a0") === null);
  // 舊資料相容
  for (const legacy of [null, undefined, ""]) {
    const lr = readerOf(legacy);
    check(`A11 沒有學習層(${JSON.stringify(legacy)})→ 每筆 null、status 正常`, lr.forNote("soap.fx-a1") === null && lr.status().ok && lr.status().notes === 0);
  }
  const broken = readerOf("{not json");
  check("A12 讀不懂 → null、不拋錯、status 說原因", broken.forNote("soap.fx-a1") === null && /讀不懂/.test(broken.status().error) && broken.readDoc().doc === null);
  const v2 = readerOf(JSON.stringify({ version: 2, notes: {} }));
  check("A13 版本不認得 → null(不拿舊程式解讀新格式)", v2.forNote("soap.fx-a1") === null && !v2.status().ok);
  const down = L.createReader({ read: () => { throw new Error("offline"); }, cases: () => CASES });
  check("A14 雲端讀不到 → null、不拋錯", down.forNote("soap.fx-a1") === null && /讀不到/.test(down.status().error));
  // 不合格的項目不上畫面,但整理畫面列得出來
  const withBad = clone(DOC); withBad.notes["soap.fx-a1"].items.push({ id: "bad1", section: "teaching", source: "preceptor_teaching", en: "No attribution (fictional)" });
  const wb = readerOf(JSON.stringify(withBad)).forNote("soap.fx-a1");
  const au = L.audit(withBad, CASES);
  check("A15 沒署名的督導教學不回傳,audit 列出", wb.learning.items.length === LEARN_A1.length && au.invalidItems.length === 1 && au.invalidItems[0].id === "bad1", au);
  const orphan = clone(DOC); orphan.notes["soap.fx-gone"] = { caseId: CASE_A.id, visitDate: "2026-10-01", items: [LEARN_A1[3]] };
  orphan.notes["soap.fx-a2"] = { caseId: CASE_A.id, visitDate: "2026-12-04", items: [LEARN_A1[3]] };
  const au2 = L.audit(orphan, CASES);
  check("A16 audit:孤兒(SOAP 不在)與日期對不上都列出,不刪", au2.orphans.map((o) => o.soapId).join() === "soap.fx-gone" && au2.mismatched.map((m) => m.soapId).join() === "soap.fx-a2" && Object.keys(orphan.notes).length === 3);
  check("A17 讀取不改病例", JSON.stringify(CASES) === SNAP);

  // 模組層 forNote(瀏覽器用的那支):走 AcuTingClinicalBackend;毒丸狀態(沒登入)不拋錯
  const store = new Map([[L.STORAGE_KEY, RAW]]);
  globalThis.AcuTingClinicalBackend = { readKey: (k) => (store.has(k) ? store.get(k) : null), writeKey: (k, v) => store.set(k, v) };
  check("A18 L.forNote(soapId, cases) 走雲端後端", L.canon(L.forNote("soap.fx-a1", CASES).learning.items) === L.canon(LEARN_A1));
  globalThis.AcuTingClinicalBackend = { readKey: () => { throw new Error("poison: not signed in"); }, writeKey: () => { throw new Error("poison"); } };
  let threw = false; let res;
  try { res = L.forNote("soap.fx-a1", CASES); } catch (_) { threw = true; }
  check("A19 後端毒丸 → null、不拋錯", !threw && res === null && /讀不到/.test(L.status().error));
  check("A20 毒丸時 readDoc 回 error(匯入因此不寫)", L.readDoc().doc === null && !!L.readDoc().error);
  globalThis.AcuTingClinicalBackend = { readKey: (k) => (store.has(k) ? store.get(k) : null), writeKey: (k, v) => store.set(k, v) };
  let wThrew = false; try { L.writeDoc({ version: 1, notes: [] }); } catch (_) { wThrew = true; }
  check("A21 writeDoc 形狀不對 → 拋錯、不寫", wThrew && store.get(L.STORAGE_KEY) === RAW);
  delete globalThis.AcuTingClinicalBackend;
}

// ── 摘要畫面(Codex 的 build/render)接上學習層 ─────────────────────────
const IDX = A.buildPointIndex([
  { code: "LI4", nameZh: "合谷", pinyin: "he gu" }, { code: "LI15", nameZh: "肩髃", pinyin: "jian yu" },
  { code: "SI11", nameZh: "天宗", pinyin: "tian zong" }, { code: "ST36", nameZh: "足三里", pinyin: "zu san li" },
]);
const RENDER_OPTS = { acuPointOptions: () => ({ index: IDX, autoLink: A }) };
const viewOf = (cases, item, date, before, reader) => B.build(item, { date, before, forNote: reader ? (id) => reader.forNote(id, cases) : undefined }, P);
{
  const r = readerOf(RAW);
  const html = B.render(viewOf(CASES, CASE_A, "2026-11-20", false, r), RENDER_OPTS);
  check("A22 摘要畫面拿到 AI 辨證、逐組解析、督導教學、必問、待確認", ["Possible Spleen qi deficiency (fictional)", "Set two pairs distal", "Check the trapezius first", "Does heat or ice help more", "Coating not recorded"].every((t) => html.includes(t)));
  check("A23 原始辨證在 AI 分析前,來源標籤分開", html.indexOf("Qi stagnation (fictional original wording)") < html.indexOf("Possible Spleen qi deficiency") && html.includes('data-source="recorded"') && html.includes('data-source="ai_learning"') && html.includes('data-source="preceptor_teaching"'));
  // 舊資料相容:沒有學習層 → 整份 HTML 跟沒接學習層時逐字相同
  const empty = readerOf(null);
  for (const [date, before] of [["2026-12-09", false], ["2026-12-03", true], ["2026-11-20", false]]) {
    const without = B.render(viewOf(CASES, CASE_A, date, before, null), RENDER_OPTS);
    const withEmpty = B.render(viewOf(CASES, CASE_A, date, before, empty), RENDER_OPTS);
    check(`A24 舊資料:${date}${before ? " 診前" : ""} 摘要 HTML 逐字相同`, without === withEmpty);
  }
}

// ── D. 未對應穴位 ───────────────────────────────────────────────────────
{
  const parsed = S.parse(POINTS, { index: IDX, autoLink: A });
  check("D1 解析:兩組、有對不到的項目", parsed.counts.sets === 2 && parsed.counts.unmapped >= 3, parsed.counts);
  const r = readerOf(RAW);
  const html = B.render(viewOf(CASES, CASE_A, "2026-11-20", false, r), RENDER_OPTS);
  const pointsHtml = html.split('class="cb-acupuncture-points"')[1].split("data-cb-original")[0];
  check("D2 對不到的耳穴 / 阿是 / M-UE-48 照樣顯示原文", ["耳穴神門（示意）", "Ashi points / 阿是穴 (R upper trapezius)", "M-UE-48 / 肩前"].every((t) => pointsHtml.includes(t)));
  const mappedChips = pointsHtml.match(/<li class="cb-point is-mapped">[\s\S]*?<\/li>/g) || [];
  const recordedSides = [
    ["LI15", "LI-15 / 肩髃 (L)"],
    ["ST36", "ST-36 / 足三里 (B)"],
  ];
  check("D3 穴位連結保留同一項原記的側別，不重複顯示", recordedSides.every(([code, raw]) =>
    mappedChips.some((chip) => chip.includes(`href="#point/${code}"`) && chip.includes(`>${raw}</a>`)
      && !/>(?:Left|Bilateral|左|雙側)</.test(chip))));
  check("D4 第 2 組的解析掛在第 2 組(那組含對不到的項目)", /Set 2[\s\S]*耳穴神門[\s\S]*Set two pairs distal/.test(pointsHtml) && !/Set two pairs distal[\s\S]*Set 2/.test(pointsHtml));
}

// ── E. 同日與歷史切面 ───────────────────────────────────────────────────
{
  const doc = clone(DOC);
  doc.notes["soap.fx-a2"] = { caseId: CASE_A.id, visitDate: "2026-12-03", items: [
    { id: "s1", section: "tcm.candidate", source: "ai_learning", role: "possible_primary", en: "Same-day hypothesis (fictional)", zh: "當日假設(虛構)",
      for: [{ en: "Ache eased", cite: "2026-12-03.subjective" }], support: "insufficient" },
    { id: "s2", section: "ask.must", source: "ai_learning", en: "Same-day question (fictional)" }] };
  const r = readerOf(JSON.stringify(doc));
  const pre = viewOf(CASES, CASE_A, "2026-12-03", true, r);
  const preHtml = B.render(pre, RENDER_OPTS);
  check("E1 診前切面(before)不含當天的 SOAP 與學習項目", !pre.history.some((n) => n.visitDate === "2026-12-03") && !preHtml.includes("Same-day hypothesis") && !preHtml.includes("Same-day question"));
  check("E2 診前切面仍看得到上一次的學習項目", preHtml.includes("Possible Spleen qi deficiency") && pre.learningByVisit.size === 1);
  check("E3 診前切面:當天那筆列在 dayVisits(可編輯),不在歷史", pre.dayVisits.length === 1 && pre.dayVisits[0].id === "soap.fx-a2");
  const day = viewOf(CASES, CASE_A, "2026-12-03", false, r);
  const dayHtml = B.render(day, RENDER_OPTS);
  check("E4 當天切面看得到當天的學習項目(AI 辨證取最近一次)", dayHtml.includes("Same-day hypothesis") && dayHtml.includes("Same-day question") && day.learningByVisit.size === 2);
  const old = viewOf(CASES, CASE_A, "2026-11-19", false, r);
  const oldHtml = B.render(old, RENDER_OPTS);
  check("E5 更早的切面:兩筆都還沒發生 → 沒有學習項目", old.history.length === 0 && old.learningByVisit.size === 0 && !oldHtml.includes("Possible Spleen") && !oldHtml.includes("Same-day"));
  check("E6 沒日期的 SOAP 不進切面、不掛學習項目", day.unknownDate.length === 1 && !day.learningByVisit.has(CASE_A.soapNotes[2]));
}

// ── B. 匯入擋下 ─────────────────────────────────────────────────────────
const NEW_NOTE = {
  visitDate: "2026-12-08", subjective: "Fictional new visit, shoulder better", tongueBody: "Pale red (fictional)",
  tcmPattern: "Qi stagnation, mild (fictional original wording)", treatmentPrinciple: "Move qi (fictional)",
  pointsUsed: "Set 1: 15 mins\nLI-15 / 肩髃 (L)\nSet 2: 20 mins\nST-36 / 足三里 (B)\n耳穴神門（示意）",
  referralOrSupervisorQuestion: "Provider: Dr. Fiction\nFictional question",
};
const NEW_LEARN = [
  { id: "n1", section: "tcm.candidate", source: "ai_learning", author: "ChatGPT", createdAt: NOW, role: "possible_primary",
    en: "Possible Liver qi stagnation (fictional)", zh: "可能肝氣鬱結(虛構)", support: "possible",
    for: [{ en: "Shoulder better", cite: "2026-12-08.subjective" }, { en: "Desk work history", cite: "case.historyPresent" }],
    missing: [{ en: "Emotional state", zh: "情緒" }] },
  { id: "n2", section: "acu.set", setIndex: 2, source: "ai_learning", en: "Set two adds an ear point (fictional)", zh: "第二組加耳穴(虛構)" },
  { id: "n3", section: "teaching", source: "preceptor_teaching", by: "Dr. Fiction", date: "2026-12-08", mode: "quote", en: "Keep the needles shallow here (fictional)" },
  { id: "n4", section: "ask.if_time", source: "student_observation", zh: "下次問睡眠(虛構)" },
  { id: "n5", section: "herb.formula", source: "knowledge_reference", refs: ["formula.xiao_yao_san"], en: "Card reference only (fictional)" },
  { id: "n6", section: "verify", source: "verification_needed", field: "2026-12-08.tongueCoating", en: "Coating missing (fictional)" },
];
const itemOf = (over) => ({ ref: "fx-ref-1", patientCode: "PT-FX9001", note: { ...NEW_NOTE }, learning: { items: clone(NEW_LEARN) }, ...over });
const planOne = (it, cases, opts) => H.planHandoff(cases || CASES, [it], {}, opts || {}).rows[0];
{
  const ok = planOne(itemOf());
  check("B1 合格:加就診 + 學習 6 項", ok.status === "append" && ok.include && !ok.errors.length && ok.learning.add === 6 && ok.learning.apply, ok);
  check("B2 plan.learningToApply 有這一列", H.planHandoff(CASES, [itemOf()], {}).learningToApply.length === 1);
  // note 欄位
  const unk = planOne(itemOf({ note: { ...NEW_NOTE, tounge: "typo field (fictional)" } }));
  check("B3 note 的未知欄位(有內容)→ 報錯、這列不匯", hasErr(unk, /v1 清單以外.*tounge/) && !unk.include && !unk.learning.apply);
  const unkEmpty = planOne(itemOf({ note: { ...NEW_NOTE, tounge: "" } }));
  check("B4 note 的未知欄位是空的 → 只提醒、照樣匯", !unkEmpty.errors.length && unkEmpty.include && unkEmpty.warnings.some((w) => /tounge/.test(w)));
  for (const k of H.FORBIDDEN_NOTE_KEYS) {
    const val = ["tcmPatternSelections", "patternDifferentials"].includes(k) ? [{ patternId: "pattern.fictional" }] : "AI wrote this (fictional)";
    const row = planOne(itemOf({ note: { ...NEW_NOTE, [k]: val } }));
    check(`B5 禁帶欄位 ${k} → 報錯`, hasErr(row, new RegExp(`不能帶 ${k}`)) && !row.include, row.errors);
  }
  const emptyBanned = planOne(itemOf({ note: { ...NEW_NOTE, reflection: "", tcmPatternSelections: [] } }));
  check("B6 禁帶欄位是空的 → 只提醒", !emptyBanned.errors.length && emptyBanned.warnings.some((w) => /reflection/.test(w)));
  const sys = planOne(itemOf({ note: { ...NEW_NOTE, id: "soap.from-file" } }));
  check("B7 note.id 由系統產生 → 提醒、不擋", !sys.errors.length && sys.warnings.some((w) => /由系統產生/.test(w)));
  // teaching
  const tNoBy = itemOf(); delete tNoBy.learning.items[2].by;
  check("B8 teaching 缺 by → 報錯", hasErr(planOne(tNoBy), /督導教學一定要有 by/));
  const tNoDate = itemOf(); delete tNoDate.learning.items[2].date;
  check("B9 teaching 缺 date → 報錯", hasErr(planOne(tNoDate), /督導教學一定要有 by、date/));
  const tNoMode = itemOf(); tNoMode.learning.items[2].mode = "summary";
  check("B10 teaching 的 mode 不是 quote / paraphrase → 報錯", hasErr(planOne(tNoMode), /mode 只能是/));
  const tWrongSrc = itemOf(); tWrongSrc.learning.items[2].source = "ai_learning";
  check("B11 teaching 的 source 不是 preceptor_teaching → 報錯", hasErr(planOne(tWrongSrc), /teaching 的 source/));
  // 數字信心度
  const conf = (mut) => { const it = itemOf(); mut(it.learning.items[0]); return planOne(it); };
  check("B12 confidence: 0.8 → 報錯", hasErr(conf((x) => { x.confidence = 0.8; }), /數字信心度/));
  check("B13 support: 0.8 → 報錯且點名數字信心度", hasErr(conf((x) => { x.support = 0.8; }), /數字信心度/));
  check("B14 support: \"80%\" → 報錯", hasErr(conf((x) => { x.support = "80%"; }), /support 只能是/));
  check("B15 zh「信心 80%」→ 報錯", hasErr(conf((x) => { x.zh = "可能肝氣鬱結,信心 80%"; }), /數字信心度/));
  check("B16 en \"70% likely\" → 報錯", hasErr(conf((x) => { x.en = "Liver qi stagnation, 70% likely"; }), /數字信心度/));
  check("B17 證據裡藏分數欄位 → 報錯", hasErr(conf((x) => { x.for[0].score = 3; }), /數字信心度|分數/));
  check("B18 原文數字(VAS 5/10、改善 50%)不算信心度", !planOne((() => { const it = itemOf(); it.learning.items[0].en = "Pain 5/10, improved 50% since last visit (fictional)"; return it; })()).errors.length);
  // setIndex
  const set3 = itemOf(); set3.learning.items[1].setIndex = 3;
  check("B19 setIndex 3 > 實際 2 組 → 報錯", hasErr(planOne(set3), /setIndex 3 超過.*2 組/));
  const set0 = itemOf(); set0.learning.items[1].setIndex = 0;
  check("B20 setIndex 0 → 報錯", hasErr(planOne(set0), /setIndex/));
  const flat = itemOf({ note: { ...NEW_NOTE, pointsUsed: "LI-15, ST-36" } });
  check("B21 用穴沒分組 + acu.set → 報錯(0 組)", hasErr(planOne(flat), /超過.*0 組/));
  const setStr = itemOf(); setStr.learning.items[1].setIndex = "2";
  check("B22 setIndex 是字串 → 報錯", hasErr(planOne(setStr), /setIndex/));
  // 病例與就診日期不符
  const dateMis = itemOf(); dateMis.learning.visitDate = "2026-12-07";
  check("B23 learning.visitDate 跟 SOAP 不符 → 報錯", hasErr(planOne(dateMis), /就診日期 2026-12-07 跟 SOAP 的 2026-12-08 不符/));
  const caseMis = itemOf(); caseMis.learning.caseId = CASE_B.id;
  check("B24 learning.caseId 跟目標病例不符 → 報錯", hasErr(planOne(caseMis), /caseId 跟要寫入的病例不符/));
  const caseOk = itemOf(); caseOk.learning.caseId = CASE_A.id; caseOk.learning.visitDate = "2026-12-08";
  check("B25 learning 帶相符的 caseId / visitDate → 放行", !planOne(caseOk).errors.length);
  const noDate = itemOf({ note: { ...NEW_NOTE, visitDate: "" } });
  check("B26 SOAP 沒有就診日期 + learning → 報錯", hasErr(planOne(noDate), /沒有有效的就診日期/));
  // 形狀
  const unkL = itemOf(); unkL.learning.notes = "extra";
  check("B27 learning 的未知欄位 → 報錯", hasErr(planOne(unkL), /learning 有不認得的欄位:notes/));
  const unkI = itemOf(); unkI.learning.items[3].priority = "high";
  check("B28 學習項目的未知欄位 → 報錯", hasErr(planOne(unkI), /不認得的欄位:priority/));
  const badSec = itemOf(); badSec.learning.items[3].section = "tcm.guess";
  check("B29 section 不在固定清單 → 報錯", hasErr(planOne(badSec), /section 不認得/));
  const rec = itemOf(); rec.learning.items[0].source = "recorded";
  check("B30 source: recorded → 報錯(原始紀錄只在病歷)", hasErr(planOne(rec), /不能是 recorded/));
  const dupId = itemOf(); dupId.learning.items[1].id = "n1";
  check("B31 item id 重複 → 報錯", hasErr(planOne(dupId), /id 重複/));
  const noId = itemOf(); delete noId.learning.items[3].id;
  check("B32 item 缺 id → 報錯", hasErr(planOne(noId), /缺 id/));
  const noRole = itemOf(); delete noRole.learning.items[0].role;
  check("B33 tcm.candidate 缺 role → 報錯", hasErr(planOne(noRole), /要有 role/));
  const badPat = itemOf(); badPat.learning.items[0].patternId = "pat.肝氣鬱結";
  check("B34 patternId 不是 pattern.<slug> → 報錯", hasErr(planOne(badPat), /patternId/));
  // 依據要指到真的病歷欄位(§9 資料少時不編造)
  const citeEmpty = itemOf(); citeEmpty.learning.items[0].for[0].cite = "2026-12-08.pulse";
  check("B35 for 的 cite 指到空欄位 → 報錯", hasErr(planOne(citeEmpty), /指不到有內容的病歷欄位/));
  // 這次就診排在 11-25,病例裡 12-03 那筆有內容 —— 指過去可以,指「這次之後」的就診不行
  const futureItem = itemOf({ note: { ...NEW_NOTE, visitDate: "2026-11-25" } });
  futureItem.learning.items = [{ ...clone(NEW_LEARN[0]), for: [{ en: "Later visit text", cite: "2026-12-03.subjective" }] }];
  check("B36 for 的 cite 指到這次之後的就診 → 報錯", hasErr(planOne(futureItem), /2026-12-03\.subjective 指不到.*不晚於 2026-11-25/), planOne(futureItem).errors);
  const pastItem = itemOf({ note: { ...NEW_NOTE, visitDate: "2026-11-25" } });
  pastItem.learning.items = [{ ...clone(NEW_LEARN[0]), for: [{ en: "Earlier visit text", cite: "2026-11-20.subjective" }] }];
  check("B36b 同一筆指到之前的就診 → 放行", !planOne(pastItem).errors.length, planOne(pastItem).errors);
  const evNum = itemOf(); evNum.learning.items[0].missing = [{ en: "Appetite", zh: 70 }];
  check("B36c 依據裡的數值(missing[0].zh = 70)→ 報錯", hasErr(planOne(evNum), /數字信心度|要是文字/));
  const citeOld = itemOf(); citeOld.learning.items[0].for[0].cite = "2026-11-20.tongueBody";
  check("B37 for 的 cite 指到同病例較早就診 → 放行", !planOne(citeOld).errors.length);
  const citeNone = itemOf(); delete citeNone.learning.items[0].for[0].cite;
  check("B38 tcm.candidate 的 for 沒有 cite → 報錯", hasErr(planOne(citeNone), /要有 cite/));
  const vNoField = itemOf(); delete vNoField.learning.items[5].field;
  check("B39 待確認沒有 field → 報錯", hasErr(planOne(vNoField), /待確認要有 field/));
  const krNoRefs = itemOf(); delete krNoRefs.learning.items[4].refs;
  check("B40 知識卡參照沒有 refs → 報錯", hasErr(planOne(krNoRefs), /refs/));
  // 其他情境
  const labelsOnly = { ref: "fx-ref-l", patientCode: "PT-FX9001", labels: { treatmentStage: "active" }, learning: { items: clone(NEW_LEARN) } };
  check("B41 只補標註的項目帶 learning → 報錯", hasErr(planOne(labelsOnly), /只補標註的項目不能帶 learning/));
  const unreadable = planOne(itemOf(), CASES, { learningError: "學習層讀不懂(fictional)" });
  check("B42 學習層讀不懂 → 這列報錯不匯(不拿空的蓋雲端)", hasErr(unreadable, /這次不能寫學習項目/) && !unreadable.include);
  const sameDay = planOne(itemOf({ note: { ...NEW_NOTE, visitDate: "2026-12-03" } }));
  check("B43 同日已有 SOAP(預設不匯)→ 學習項目也不寫", sameDay.sameDate && !sameDay.include && !sameDay.learning.apply);
  const newPt = H.planHandoff(CASES, [itemOf({ patientCode: "", ref: "fx-ref-np", newCase: { caseTitle: "Fictional new patient", historyPresent: "Fictional new history" } })], { "fx-ref-np": { code: "ZQX", createNew: true } }).rows[0];
  check("B44 新病人:學習項目掛在 case.handoff.<ref>", newPt.status === "new_patient" && newPt.include && newPt.learning.caseId === H.caseIdFor("fx-ref-np") && newPt.learning.apply, newPt.errors);
  const noLearn = planOne(itemOf({ learning: undefined }));
  check("B45 沒帶 learning 的列:行為跟以前一樣", noLearn.include && noLearn.learning === undefined && !noLearn.errors.length);
  check("B46 計畫不改病例", JSON.stringify(CASES) === SNAP);
}

// ── LS. lesson(值得學,2026-12-16):End Shift「這個病人哪裡值得學」的落點 ─────────────
{
  const LESSON = { id: "l1", section: "lesson", source: "ai_learning", author: "ChatGPT", en: "Distal points first for desk-work shoulders (fictional)",
    zh: "伏案肩痛先遠端取穴(虛構)", for: [{ zh: "伏案工作史(虛構)", cite: "case.historyPresent" }], purpose: "下次類似病人先問工作姿勢(虛構)" };
  check("LS1 合格的值得學:0 錯", L.itemErrors(LESSON, 0).length === 0, L.itemErrors(LESSON, 0));
  check("LS2 學生觀察也可以是值得學", L.itemErrors({ ...LESSON, source: "student_observation" }, 0).length === 0);
  check("LS3 沒有 for → 擋(說不出病歷哪條線索就不算)", L.itemErrors({ ...LESSON, for: undefined }, 0).some((e) => /lesson.*線索/.test(e)));
  check("LS4 for 沒有 cite → 擋", L.itemErrors({ ...LESSON, for: [{ zh: "伏案工作史(虛構)" }] }, 0).some((e) => /lesson.*cite/.test(e)));
  check("LS5 醫師說的不放值得學(要放 teaching)", L.itemErrors({ ...LESSON, source: "preceptor_teaching", by: "Dr. Fiction", date: "2026-12-08", mode: "quote" }, 0).some((e) => /lesson.*source/.test(e)));
  check("LS6 值得學也不收數字信心度", L.itemErrors({ ...LESSON, zh: "信心 80% 值得學(虛構)" }, 0).some((e) => /數字信心度/.test(e)));
  const bad = planOne(itemOf({ learning: { items: [{ ...LESSON, for: [{ zh: "舌苔(虛構)", cite: "2026-12-08.tongueCoating" }] }] } }));
  check("LS7 匯入:cite 指到沒內容的病歷欄位 → 擋(不編造依據)", hasErr(bad, /cite 2026-12-08\.tongueCoating 指不到/) && !bad.learning.apply, bad.errors);
  const good = planOne(itemOf({ learning: { items: [LESSON] } }));
  check("LS8 匯入:合格的值得學可以寫", !good.errors.length && good.learning.add === 1, good.errors);
  // 摘要保留三段內容、病歷引用與學習來源。
  const doc = clone(DOC);
  doc.notes["soap.fx-a1"].items.push({ ...LESSON, for: [{ zh: "伏案工作史(虛構)", cite: "case.historyPresent" }] });
  const html = B.render(viewOf(CASES, CASE_A, "2026-11-20", false, readerOf(JSON.stringify(doc))), RENDER_OPTS);
  check("LS9 摘要畫面印出值得學的三段(學什麼 / 病歷線索 / 下次怎麼用)", [LESSON.en, "伏案工作史(虛構)", LESSON.purpose].every((t) => html.includes(t)));
  const lesson = html.match(/<article class="cb-learning-entry">[\s\S]*?<\/article>/g).find(e => e.includes(LESSON.en));
  check("LS10 值得學三段雙語標題與引用", ["What to learn", "值得學", "Why it matters", "為什麼值得學", "Next time", "下次怎麼用", "case.historyPresent"].every(t => lesson?.includes(t)));
  check("LS11 學習線索與辨證依據分開", lesson?.includes('data-source="ai_learning"') && !lesson.includes("Pattern evidence") && html.includes("Pattern evidence"));
}

// ── RG. 學習層引用的知識卡查不到 → 匯入後進知識缺口(§5,2026-12-16)──────────
{
  const items = [
    { id: "g1", section: "herb.formula", source: "knowledge_reference", refs: ["formula.fx_missing", "formula.xiao_yao_san"], en: "Two refs (fictional)" },
    { id: "g2", section: "tcm.candidate", source: "ai_learning", role: "possible_primary", patternId: "pattern.fx_missing", en: "Pattern ref (fictional)",
      for: [{ en: "x", cite: "2026-11-20.subjective" }] },
    { id: "g3", section: "herb.formula", source: "knowledge_reference", refs: ["formula.fx_missing"], en: "Same missing ref again (fictional)" },
  ];
  const exists = (id) => id === "formula.xiao_yao_san";
  check("RG1 沒有查詢函式 → 不列(不猜全部不存在)", L.unresolvedRefs(items).length === 0);
  check("RG2 列出 refs 與 patternId 裡查不到的,去重、照出現順序", JSON.stringify(L.unresolvedRefs(items, exists)) === JSON.stringify(["formula.fx_missing", "pattern.fx_missing"]), L.unresolvedRefs(items, exists));
  const miss = planOne(itemOf(), CASES, { refExists: (id) => id !== "formula.xiao_yao_san" });
  check("RG3 匯入:查不到的卡只提醒、不擋,照樣可寫", !miss.errors.length && miss.include && miss.learning.add === 6
    && miss.warnings.some((w) => /查不到 formula\.xiao_yao_san/.test(w)) && JSON.stringify(miss.learning.gaps) === JSON.stringify(["formula.xiao_yao_san"]), miss);
  const all = planOne(itemOf(), CASES, { refExists: () => true });
  check("RG4 卡都在 → 沒有缺口提醒", !all.warnings.some((w) => /查不到/.test(w)) && all.learning.gaps.length === 0);
  const noFn = planOne(itemOf());
  check("RG5 沒給查詢函式(舊呼叫端)→ 行為跟以前一樣、gaps 空", !noFn.errors.length && noFn.learning.gaps.length === 0);
  const plan = H.planHandoff(CASES, [itemOf()], {}, { refExists: (id) => id !== "formula.xiao_yao_san" });
  const out = H.applyHandoffLearning(null, [itemOf()], plan);
  check("RG6 寫入結果帶 gaps(app.js 用它記知識缺口)", JSON.stringify(out.results[0].gaps) === JSON.stringify(["formula.xiao_yao_san"]), out.results);
  const replay = planOne(itemOf(), CASES, { learningDoc: out.doc, refExists: (id) => id !== "formula.xiao_yao_san" });
  check("RG7 重放同一份:學習層零變化 → 不再列缺口(不灌「遇到幾次」)", replay.learning.add === 0 && replay.learning.same === 6 && replay.learning.gaps.length === 0
    && !replay.warnings.some((w) => /查不到/.test(w)), replay.learning);
  const m = L.mergeLearning(null, "soap.y", { caseId: "case.y", visitDate: "2026-12-08", items: [NEW_LEARN[0], NEW_LEARN[1]] });
  check("RG8 mergeLearning 回報這次新加的 id", JSON.stringify(m.addedIds) === JSON.stringify(["n1", "n2"]), m.addedIds);
}

// ── C + F. 匯入 → 重匯 → 回讀(記憶體裡的雲端) ─────────────────────────
function importRound(state, items, choices, opts) {
  const o = opts || {};
  const reader = readerOf(state.raw, state.cases);
  const doc = reader.readDoc();
  const plan = H.planHandoff(state.cases, items, choices || {}, items.some((it) => it.learning !== undefined) ? { learningDoc: doc.doc, learningError: doc.error } : {});
  let cases = state.cases;
  if (plan.toApply.length) cases = H.applyHandoff(state.cases, items, plan, NOW, (ref, i) => `PT-FX${9100 + i}`);
  let raw = state.raw;
  if (plan.learningToApply.length && !o.skipLearningWrite) {
    const out = H.applyHandoffLearning(doc.doc, items, plan);
    raw = L.serialize(out.doc);
  }
  return { state: { cases, raw }, plan };
}
{
  const handoff = { schema: H.SCHEMA, items: [itemOf()] };
  const items = H.parseHandoff(JSON.stringify(handoff)).items;
  const s0 = { cases: clone(CASES), raw: null };
  const r1 = importRound(s0, items);
  const noteId = H.noteIdFor("fx-ref-1");
  const reader1 = readerOf(r1.state.raw, r1.state.cases);
  const back = reader1.forNote(noteId);
  check("F1 匯入後回讀:caseId = 目標病例、visitDate = SOAP 日期", back && back.learning.caseId === CASE_A.id && back.learning.visitDate === "2026-12-08");
  check("F2 匯入後回讀:學習項目逐項相同", back && L.canon(back.learning.items) === L.canon(NEW_LEARN));
  const imported = r1.state.cases.find((c) => c.id === CASE_A.id).soapNotes.find((n) => n.id === noteId);
  check("F3 SOAP 的醫師欄位逐字照交接檔", ["tcmPattern", "treatmentPrinciple", "subjective", "pointsUsed", "tongueBody"].every((k) => imported[k] === NEW_NOTE[k]));
  check("F4 AI 分析沒進病歷欄位:tcmPatternSelections / pathomechanism / reflection 沒被填", !imported.tcmPatternSelections && !imported.pathomechanism && !imported.reflection && !JSON.stringify(imported).includes("Liver qi stagnation"));
  check("F5 既有 SOAP 一個字都沒變", JSON.stringify(CASE_A.soapNotes) === JSON.stringify(r1.state.cases.find((c) => c.id === CASE_A.id).soapNotes.filter((n) => n.id !== noteId)) && JSON.stringify(r1.state.cases.find((c) => c.id === CASE_B.id)) === JSON.stringify(CASE_B));
  const stored = JSON.parse(r1.state.raw);
  check("F6 學習層形狀 = §5:{ version:1, notes:{ <SOAP id>:{ caseId, visitDate, items } } }", stored.version === 1 && Object.keys(stored).join() === "version,notes" && Object.keys(stored.notes).join() === noteId && Object.keys(stored.notes[noteId]).join() === "caseId,visitDate,items");
  const html = B.render(viewOf(r1.state.cases, r1.state.cases.find((c) => c.id === CASE_A.id), "2026-12-08", false, reader1), RENDER_OPTS);
  check("F7 回讀進摘要畫面:原始辨證在上、AI 在下,督導教學帶 by", html.indexOf("Qi stagnation, mild (fictional original wording)") < html.indexOf("Possible Liver qi stagnation") && html.includes("Keep the needles shallow here") && html.includes("Dr. Fiction"));

  // C. 重複匯入
  const r2 = importRound(r1.state, items);
  check("C1 同一份重放:SOAP 不重複(already_imported)", r2.plan.rows[0].status === "already_imported" && r2.plan.toApply.length === 0);
  check("C2 同一份重放:學習項目 0 新、6 已在,不寫", r2.plan.rows[0].learning.add === 0 && r2.plan.rows[0].learning.same === 6 && r2.plan.learningToApply.length === 0);
  check("C3 同一份重放:病例與學習層位元組不變", JSON.stringify(r2.state.cases) === JSON.stringify(r1.state.cases) && r2.state.raw === r1.state.raw);
  const plus = [{ ...itemOf(), learning: { items: [...clone(NEW_LEARN), { id: "n7", section: "bio.differential", source: "ai_learning", en: "Rule out cervical radiculopathy (fictional)" }] } }];
  const r3 = importRound(r2.state, plus);
  const back3 = readerOf(r3.state.raw, r3.state.cases).forNote(noteId);
  check("C4 重放多一項:只加那一項、SOAP 仍一筆", r3.plan.rows[0].learning.add === 1 && back3.learning.items.length === 7 && r3.state.cases.find((c) => c.id === CASE_A.id).soapNotes.filter((n) => n.id === noteId).length === 1);
  const changed = [{ ...itemOf(), learning: { items: [{ ...clone(NEW_LEARN[0]), en: "Rewritten by a later run (fictional)" }] } }];
  const r4 = importRound(r3.state, changed);
  check("C5 同 id 內容不同:保留原本、提醒衝突、不寫", r4.plan.rows[0].learning.conflicts.join() === "n1" && r4.plan.rows[0].warnings.some((w) => /保留原本那筆/.test(w)) && r4.state.raw === r3.state.raw);
  // Ting 標過 reviewed 之後重放:不會被打回 unreviewed
  const reviewed = JSON.parse(r4.state.raw); reviewed.notes[noteId].items[0].review = "reviewed";
  const r5 = importRound({ ...r4.state, raw: JSON.stringify(reviewed) }, items);
  check("C6 已審閱的項目:重放不覆蓋審閱狀態", JSON.parse(r5.state.raw).notes[noteId].items[0].review === "reviewed" && r5.plan.learningToApply.length === 0);
  // 學習層沒寫到(例:409)→ 重放補上、SOAP 不重複
  const f1 = importRound({ cases: clone(CASES), raw: null }, items, {}, { skipLearningWrite: true });
  check("C7 模擬學習層沒寫到:病例已寫、學習層空", f1.state.cases.find((c) => c.id === CASE_A.id).soapNotes.length === 4 && f1.state.raw === null);
  const f2 = importRound(f1.state, items);
  check("C8 重放補上學習項目,SOAP 仍 4 筆", f2.plan.rows[0].status === "already_imported" && f2.plan.rows[0].learning.add === 6 && readerOf(f2.state.raw, f2.state.cases).forNote(noteId).learning.items.length === 6 && f2.state.cases.find((c) => c.id === CASE_A.id).soapNotes.length === 4);
  // 匯入後她改了就診日期 → 重放不掛到錯的日期;回讀也不顯示(日期不符)
  const moved = clone(f2.state.cases); moved.find((c) => c.id === CASE_A.id).soapNotes.find((n) => n.id === noteId).visitDate = "2026-12-07";
  const m1 = importRound({ cases: moved, raw: f2.state.raw }, plus);
  check("C9 匯入後就診日期被改:重放報錯、學習層不動", hasErr(m1.plan.rows[0], /就診日期是 2026-12-07/) && m1.state.raw === f2.state.raw);
  check("C10 日期被改後回讀 → null,audit 列成對不上", readerOf(f2.state.raw, moved).forNote(noteId) === null && L.audit(JSON.parse(f2.state.raw), moved).mismatched.length === 1);
  // 學習層裡這個 SOAP id 已掛在別的病例 → 不合併
  const clash = JSON.parse(f2.state.raw); clash.notes[noteId].caseId = CASE_B.id;
  const c1 = importRound({ cases: f2.state.cases, raw: JSON.stringify(clash) }, plus);
  check("C11 學習層已掛在別的病例 → 報錯、不合併", hasErr(c1.plan.rows[0], /已經掛在 case\.fx-learning-b/) && c1.state.raw === JSON.stringify(clash));
  // 新病人 → 重放
  const npItems = [itemOf({ patientCode: "", ref: "fx-ref-np", newCase: { caseTitle: "Fictional new patient", historyPresent: "Fictional new history" } })];
  const n1 = importRound({ cases: clone(CASES), raw: null }, npItems, { "fx-ref-np": { code: "ZQX", createNew: true } });
  const n2 = importRound(n1.state, npItems, { "fx-ref-np": { code: "ZQX", createNew: true } });
  const npBack = readerOf(n2.state.raw, n2.state.cases).forNote(H.noteIdFor("fx-ref-np"));
  check("C12 新病人匯入 → 重放 → 回讀:病例一個、學習 6 項", n2.state.cases.filter((c) => c.id === H.caseIdFor("fx-ref-np")).length === 1 && npBack && npBack.learning.caseId === H.caseIdFor("fx-ref-np") && npBack.learning.items.length === 6 && n2.state.raw === n1.state.raw);
  // mergeLearning 純函式本身
  const base = L.emptyDoc(); const baseSnap = JSON.stringify(base);
  const m = L.mergeLearning(base, "soap.x", { caseId: "case.x", visitDate: "2026-12-08", items: [NEW_LEARN[3]] });
  check("C13 mergeLearning 不改原物件", JSON.stringify(base) === baseSnap && m.added === 1 && !!m.doc.notes["soap.x"]);
}

// ── H. 編輯往返:表單編輯再存,學習層不准跟著變 ─────────────────────────
{
  const N = loadNormalizers(read("app.js"));
  const saveNote = (cur, patch) => JSON.parse(JSON.stringify(N.run("normalizeSoapNote", { ...cur, ...patch, id: cur.id, createdAt: cur.createdAt || "", updatedAt: NOW })));
  const it = itemOf({ ref: "fx-ref-edit" });
  const plan = H.planHandoff(CASES, [it], {});
  const row = plan.rows[0], noteId = row.learning.noteId;
  const doc = H.applyHandoffLearning(L.emptyDoc(), [it], plan).doc;
  const saved = H.applyHandoff(CASES, [it], plan, NOW, () => "PT-FX9100").find((c) => c.id === CASE_A.id);
  const itemsNow = (d, cs) => { const r = readerOf(JSON.stringify(d)).forNote(noteId, cs); return r && L.canon(r.learning.items); };
  const before = itemsNow(doc, [saved]);
  check("H0 起點:匯入後讀得到 6 項", before === L.canon(NEW_LEARN));
  const swap = (c, n) => ({ ...c, soapNotes: c.soapNotes.map((x) => (x.id === n.id ? n : x)) });
  const cur = saved.soapNotes.find((n) => n.id === noteId);
  const e1 = saveNote(cur, { subjective: "Fictional edited text", pointsUsed: cur.pointsUsed + "\nLI-4 / 合谷 (R)", tcmPatternSelections: [{ patternId: "pattern.fictional", isPrimary: true, role: "primary" }] });
  check("H1 表單改文字、加穴、選證型後存檔 → 學習項目逐項不變", itemsNow(doc, [swap(saved, e1)]) === before);
  check("H1 編輯真的存進去了(不是空跑)", e1.subjective === "Fictional edited text" && e1.pointsUsed.includes("合谷") && e1.tcmPatternSelections.length === 1);
  const e3 = saveNote(saveNote(e1, {}), {});
  check("H2 沒改東西連存三次 → SOAP 不變、學習項目不變", L.canon(e3) === L.canon(e1) && itemsNow(doc, [swap(saved, e3)]) === before);
  const wholeCase = JSON.parse(JSON.stringify(N.run("normalizeClinicalCase", swap(saved, e1))));
  check("H3 整份病例重新載入(normalizeClinicalCase)→ 學習項目不變", itemsNow(doc, [wholeCase]) === before);
  check("H3 學習內容沒有漏進病歷", !NEW_LEARN.some((x) => (x.en && JSON.stringify(wholeCase).includes(x.en)) || (x.zh && JSON.stringify(wholeCase).includes(x.zh))));
  const moved = [swap(saved, saveNote(cur, { visitDate: "2026-12-09" }))];
  const au = L.audit(doc, moved);
  check("H4 改了就診日期 → 不顯示(不猜),audit() 列在 mismatched", itemsNow(doc, moved) === null && au.mismatched.length === 1 && au.mismatched[0].soapId === noteId && !au.orphans.length, au);
  check("H4 日期改回來 → 原樣回來(資料沒有被動過)", itemsNow(doc, [swap(moved[0], saveNote(moved[0].soapNotes.find((n) => n.id === noteId), { visitDate: "2026-12-08" }))]) === before);
  const gone = [{ ...saved, soapNotes: saved.soapNotes.filter((n) => n.id !== noteId) }];
  const ao = L.audit(doc, gone);
  check("H5 刪掉那筆就診 → 不顯示、不刪學習項目,audit() 列在 orphans", itemsNow(doc, gone) === null && ao.orphans.length === 1 && ao.orphans[0].items === 6, ao);
  const reviewed = clone(doc); reviewed.notes[noteId].items[0].review = "reviewed";
  const replay = L.mergeLearning(reviewed, noteId, { caseId: CASE_A.id, visitDate: "2026-12-08", items: clone(NEW_LEARN) });
  check("H6 編輯後重放同一份 → 加 0 項,標過 reviewed 的不被蓋回", !replay.error && replay.added === 0 && replay.doc.notes[noteId].items[0].review === "reviewed", replay);
  check("H7 白名單建構器全部用真的程式跑,沒有替身", N.stubbed.length === 0, N.stubbed);
}

// ── G. 接線與漂移 ───────────────────────────────────────────────────────
{
  const app = read("app.js");
  const html = read("index.html");
  const soapKeys = Object.keys(readNormalizerShapes(app).scopes.soap);
  check("G1 交接檔 v1 欄位清單 = normalizeSoapNote 白名單(不准漂移)", JSON.stringify([...H.NOTE_KEYS_V1].sort()) === JSON.stringify([...soapKeys].sort()),
    { onlyHandoff: H.NOTE_KEYS_V1.filter((k) => !soapKeys.includes(k)), onlyApp: soapKeys.filter((k) => !H.NOTE_KEYS_V1.includes(k)) });
  check("G2 禁帶欄位都在 v1 清單裡(擋的是內容,不是拼錯)", H.FORBIDDEN_NOTE_KEYS.every((k) => H.NOTE_KEYS_V1.includes(k)));
  const fn = (name) => (app.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n}\\n`)) || [""])[0];
  check("G3 clinicalBriefView 把 forNote 交給 build(PreShift / Cases / Patients 共用)", /forNote: clinicalLearningForNote/.test(fn("clinicalBriefView")));
  check("G4 clinicalLearningForNote 走 AcuTingCaseLearning.forNote(soapId, clinicalCases)", /AcuTingCaseLearning\.forNote\(soapId, clinicalCases\)/.test(fn("clinicalLearningForNote")));
  const briefCallers = (app.match(/AcuTingClinicalBriefUI\.build\(/g) || []).length;
  check("G5 app.js 只有 clinicalBriefView 一處呼叫 build(三個工作區同一個來源)", briefCallers === 1, briefCallers);
  check("G6 PreShift 經 clinicalBriefView", /clinicalBriefView\(c, date, true\)/.test(read("js/preshift-ui.js")));
  check("G7 Cases、Patients 經 clinicalBriefView", /clinicalBriefView\(item\)/.test(app) && /clinicalBriefHtml\(clinicalBriefView\(c\)/.test(app));
  const at = (s) => html.indexOf(`src="${s}"`);
  check("G8 index.html:case-learning.js 在 acu-sets.js 之後、app.js 之前", at("js/case-learning.js") > at("js/acu-sets.js") && at("js/case-learning.js") < at("app.js") && at("js/acu-sets.js") > 0);
  const apply = fn("applyHandoffFromPanel");
  check("G9 匯入:先寫病例、再讀學習層、合併、寫回", /applyHandoffCases\(H, plan\)[\s\S]*readDoc\(\)[\s\S]*applyHandoffLearning[\s\S]*writeDoc/.test(apply));
  check("G10 匯入面板與寫入用同一個計畫(handoffPlan)", /const plan = handoffPlan\(\)/.test(apply) && /const plan = handoffPlan\(\)/.test(fn("syncHandoffStatus")));
  check("G11 學習層讀不到 → 計畫帶 learningError(不拿空的寫回)", /learningError: read\.error/.test(fn("handoffPlan")));
  check("G12 備份腳本把學習層一起拉到站外", /"acuting-case-learning-v1"/.test(read("scripts/pull-clinical-from-d1.js")));
  check("G13 雲端鍵不用病例前綴(409 備份不會落在病例的衝突格)", !L.STORAGE_KEY.startsWith("acuting-clinical-"));
  check("G14 學習層沒有引用任何數字信心度欄位名", !/confidence/.test(L.ITEM_KEYS.join()));
  const prot = (read("src/clinical-handler.mjs").match(/PROTECTED_KEYS = new Set\(\[([\s\S]*?)\]\)/) || [])[1] || "";
  check("G15 PROTECTED_KEYS 含學習層(必帶 If-Match、不能 DELETE;開放交接檔寫入前就要在)", prot.includes(`"${L.STORAGE_KEY}"`));
  check("G16 預覽把知識卡查詢交給計畫(refExists: learningRefExists)", /refExists: learningRefExists/.test(fn("handoffPlan")));
  check("G17 寫進去之後才記缺口,而且記缺口失敗不會把學習層改報成沒寫入", /L\.writeDoc\(out\.doc\);[\s\S]*try \{ for \(const id of new Set\(out\.results\.flatMap\(\(x\) => x\.gaps\)\)\) logKnowledgeGap\("learningRefs", id\); \}\s*\n\s*catch \(gapErr\)/.test(apply));
  check("G18 知識缺口有「學習層引用的知識卡」這一類", /learningRefs: "學習層引用的知識卡/.test(app));
  check("G19 契約 §5 的 section 清單含 lesson", /`teaching`、`observation`、`verify`、`lesson`/.test(read("docs/CLINICAL_RECORD_CONTRACT.md")));
  // G20 行為真值表:把 app.js 的 learningRefExists 抽出來,配假的知識庫跑。
  // 2026-12-16 真瀏覽器抓到第一版把 cond.* 查在 conditions(那裡只有 western_condition.*),每一張病症卡都會被誤記成缺口 ——
  // 正則比對的接線檢查看不出「查錯集合」,所以這裡真的執行。
  const colls = (app.match(/const LEARNING_REF_COLLECTIONS = \{[\s\S]*?\};/) || [""])[0];
  const fnSrc = (app.match(/function learningRefExists\(id\) \{[\s\S]*?\n\}\n/) || [""])[0];
  let exists = null;
  try {
    const window = { ACUTING_KNOWLEDGE: {
      conditionCanon: { records: [{ id: "cond.fx_shoulder" }, { id: "cond.fx_old", review_status: "deprecated" }] },
      conditions: { records: [{ id: "western_condition.fx_pcos" }] }, tdisRegistry: { records: [{ id: "tdis.fx_bi" }] },
      symptoms: { records: [{ id: "sym.fx_headache" }] }, clinicalExams: { records: [{ id: "exam.fx_rom" }] }, medications: [{ id: "med.fx_clomiphene" }] } };
    const globalThis = { ACUTING_KNOWLEDGE_API: { hasRecord: (kind, id) => ({ formula: ["formula.fx_a"], herb: ["herb.fx_b"], pattern: ["pattern.fx_c"], pharm: ["drug.fx_d"] }[kind] || []).includes(id) } };
    const points = [{ code: "LI4" }, { code: "ex.hn3" }];
    exists = new Function("window", "globalThis", "points", "AcuTingKnowledge", `${colls}\n${fnSrc}\nreturn learningRefExists;`)(window, globalThis, points, require("./lib/attach-knowledge-read.js")(window).AcuTingKnowledge);
  } catch (e) { exists = null; }
  const table = [
    ["formula.fx_a", true], ["formula.fx_zz", false], ["herb.fx_b", true], ["pattern.fx_c", true], ["drug.fx_d", true], ["drug.fx_zz", false],
    ["cond.fx_shoulder", true], ["cond.fx_old", false], ["cond.fx_zz", false], ["western_condition.fx_pcos", true], ["tdis.fx_bi", true],
    ["sym.fx_headache", true], ["sym.pain", false], ["exam.fx_rom", true], ["med.fx_clomiphene", true], ["LI4", true], ["ex.hn3", true], ["ZZ99", false], ["", false],
  ];
  const wrong = exists ? table.filter(([id, want]) => exists(id) !== want) : table;
  check(`G20 learningRefExists 行為真值表 ${table.length} 條(病症卡查 conditionCanon、退役卡算查不到、分類節點不是卡)`, !!exists && wrong.length === 0, wrong);
}

console.log(`validate-case-learning: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
