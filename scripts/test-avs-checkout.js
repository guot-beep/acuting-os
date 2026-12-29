/* AVS v3 — Checkout E2E 演練(§13,全虛構個案,零 PHI)
 *
 * 走的是真引擎(js/avs.js)+ 真建議庫(data/config/avs_advice_library.json)
 * + 真 modality 詞彙 —— 只有病人/病例是 synthetic fixture。
 *
 * Scenario A  routine acupuncture:針灸 aftercare 出現,無腫瘤/抗凝警示
 * Scenario B  cupping + 抗凝:兩候選都出現;可勾掉/改寫;病人輸出零內部 id
 * Scenario C  遠期癌症病史(無 active 治療):不得出現治療期建議
 * Scenario D  active chemotherapy:腫瘤治療期建議出現,且 preselect=false
 * Scenario E  定稿後改建議庫:歷史 AVS 渲染文字不變
 * Scenario F  更正流程:v1 superseded、v2 finalized、v1 仍可讀
 * Scenario G  legacy 自由文字推斷:draft 標記 inferred、定稿存確認後結果
 * 附加:惡意/誤植的**內部 id 代碼**進自訂指示 → checkPatientOutputSafety 必攔
 *   (2026-09-02 更正原句「誤植診斷詞…必攔」:本檔注入的一直是 id 代碼
 *    pattern.liver_qi_stagnation 與病歷代碼 P&1,從來沒有注入過中文診斷詞。
 *    實測「肝鬱氣滯」「胃食道逆流」該閘門直接放行 —— 這一層目前靠醫師自律,
 *    沒有測試覆蓋,也沒有機器把關。別把本檔的 118 綠燈讀成「中文診斷詞擋得住」。)
 *
 * 用法:node scripts/test-avs-checkout.js
 */
"use strict";
const path = require("path");
const fs = require("fs");
const os = require("os");
const { execFileSync } = require("child_process");

const root = path.join(__dirname, "..");
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
require(path.join(root, "js", "avs.js"));
const AVS = globalThis.AcuTingAVS;

const LIBRARY = readJson("data/config/avs_advice_library.json").records;
const MODALITY_VOCAB = readJson("data/config/modality_vocabulary.json").records;
const CLINIC = { clinic_name_zh: "測試中醫診所(虛構)", practitioner_zh: "測試醫師(虛構)", phone: "00-0000-0000", website: "example.invalid" };

let pass = 0, fail = 0;
const assert = (cond, msg) => {
  if (cond) { pass++; console.log(`  ✓ ${msg}`); }
  else { fail++; console.error(`  ✗ FAIL: ${msg}`); }
};

// ---- synthetic fixtures(全虛構;patientCode 也是假的)---------------------
function makeCase(over = {}) {
  return {
    id: "case.test.fixture",
    patientCode: "P-TEST-999",
    westernConditions: [],
    easternDiseases: [],
    safetyFlags: [],
    agentExposures: [],
    soapNotes: [],
    ...over
  };
}
function makeNote(over = {}) {
  return {
    id: "soap.test.1",
    visitDate: "2026-01-15",
    tcmPatternSelections: [],
    modalitiesPerformed: [],
    acupointLinks: [],
    outcomeMetrics: [],
    followUp: "兩週後回診",
    avsSnapshots: [],
    ...over
  };
}
function draftFor(kase, note, version) {
  return AVS.buildDraftSnapshot({
    kase, note, library: LIBRARY, clinic: CLINIC,
    modalityVocabulary: MODALITY_VOCAB, outcomeMetricDefs: [], version
  });
}
const ruleIds = (d) => d.renderedAdvice.map((a) => a.ruleId);

// ---- Scenario A — routine acupuncture --------------------------------------
console.log("Scenario A — routine acupuncture, no flags");
{
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"] });
  const d = draftFor(kase, note);
  assert(d.modalitySource === "structured", "modality source is structured");
  assert(ruleIds(d).includes("avs.acupuncture_aftercare"), "acupuncture aftercare candidate present");
  assert(!ruleIds(d).includes("avs.active_oncology_tx_precautions"), "no oncology candidate");
  assert(!ruleIds(d).includes("avs.anticoagulant_precautions"), "no anticoagulant candidate");
  assert(!ruleIds(d).includes("avs.cancer_tx_precautions"), "deprecated cancer rule never matches (active:false)");
  assert(d.todayCare.includes("針刺"), "todayCare carries plain-zh modality name");
  // 2026-08-25(DRY_CLINIC_LOG.md #12 迴歸鎖定):note.followUp 是醫師寫給自己
  // 看的臨床規劃欄(這個 fixture 故意帶了值,見 makeNote() 的 followUp:
  // "兩週後回診"),draft 建立時絕不可自動帶進病人文件草稿 —— 空白逼醫師自己
  // 打一句病人看得懂的話,不會有「忘記把內部判斷刪掉」的漏改風險。
  assert(d.followUpSnapshot === "", "followUpSnapshot starts empty even when note.followUp has clinician-internal text (no silent carryover)");
}

// ---- 附加 — 只在 SOAP 表單勾方藥/西藥,沒開獨立「用藥與補充劑」帳(2026-08-25
// dry run 現場發現:「我有開中藥 我的診後照顧指示裡面沒有中藥的指示」)-------
console.log("Extra — formula/medication linked only via the SOAP form's own picker (no separate ledger entry)");
{
  const kase = makeCase();   // agentExposures: [] —— 沒有另外開「用藥與補充劑」對話框
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"], formulaLinks: ["formula.gui_zhi_tang"] });
  const nameOfAgent = (id) => (id === "formula.gui_zhi_tang" ? "桂枝湯" : null);
  const d = AVS.buildDraftSnapshot({ kase, note, library: LIBRARY, clinic: CLINIC, modalityVocabulary: MODALITY_VOCAB, outcomeMetricDefs: [], nameOfAgent });
  assert(d.medicationInstructionsSnapshot.length === 1, "formula picked in the SOAP form's own picker shows up in the med table even with an empty agentExposures ledger");
  assert(d.medicationInstructionsSnapshot[0].name === "桂枝湯", "resolved via nameOfAgent since the ledger has no nameText for it");
  assert(d.medicationInstructionsSnapshot[0].dose === "", "no doseText captured at the visit level — stays empty exactly like the ledger path (劑量留空就是留空,不生出「依醫囑」), not a new divergent path");
  assert(ruleIds(d).includes("avs.herb_general"), "hasActiveHerbs correctly true — the herb safety-caution rule fires too, not just the med table");

  // 只有西藥的病人:中藥注意事項照樣列出,但預設不勾(Ting 2026-12-25)。看不懂是不是西藥的,維持預設勾。
  {
    const herbTick = (exposures, noteX) => {
      const dd = AVS.buildDraftSnapshot({ kase: makeCase({ agentExposures: exposures }), note: makeNote({ modalitiesPerformed: ["modality.acupuncture"], ...noteX }), library: LIBRARY, clinic: CLINIC, modalityVocabulary: MODALITY_VOCAB, outcomeMetricDefs: [], nameOfAgent });
      const a = dd.renderedAdvice.find((x) => x.ruleId === "avs.herb_general");
      return a ? a.selected : null;
    };
    const e = (x) => ({ status: "current", agentId: "", nameText: "", ...x });
    for (const [label, want, ex, n] of [
      ["ledger drug card", false, [e({ agentId: "drug.warfarin", agentType: "drug" })]],
      ["legacy med.* card", false, [e({ agentId: "med.fake" })]],
      ["drug typed by name only", false, [e({ agentType: "drug", nameText: "Lisinopril" })]],
      ["drug picked in the SOAP form", false, [], { medicationLinks: ["drug.warfarin"] }],
      ["supplement card", true, [e({ agentId: "supp.fake", agentType: "supplement" })]],
      ["supplement typed by name", true, [e({ agentType: "supplement", nameText: "魚油" })]],
      ["drug plus supplement", true, [e({ agentId: "drug.warfarin", agentType: "drug" }), e({ agentType: "supplement", nameText: "魚油" })]],
      ["drug plus formula in the SOAP form", true, [e({ agentId: "drug.warfarin", agentType: "drug" })], { formulaLinks: ["formula.gui_zhi_tang"] }],
      ["drug plus herbs written in the SOAP form", true, [e({ agentId: "drug.warfarin", agentType: "drug" })], { modalitiesPerformed: [], formulaHerbs: "虛構藥材" }],
      ["drug plus herbal medicine given today", true, [e({ agentId: "drug.warfarin", agentType: "drug" })], { modalitiesPerformed: ["modality.herbal_medicine"] }],
      ["formula filed under type drug", true, [e({ agentType: "drug", nameText: "加味逍遙散" })]],
      ["type missing, name only", true, [e({ nameText: "不明" })]],
      ["no medicine at all: rule not listed", null, []]
    ]) assert(herbTick(ex, n) === want, `herb caution default tick — ${label}: ${want}`);
  }

  // 用藥帳(agentExposures)裡已經有這個 id 的話,用藥帳的真實 doseText 優先,
  // 不被 SOAP 表單這邊的空白覆蓋,也不會重複出現兩列。
  const kaseWithLedger = makeCase({ agentExposures: [{ agentId: "formula.gui_zhi_tang", nameText: "桂枝湯（帳上）", doseText: "6克", frequencyText: "一天三次", status: "current" }] });
  const dLedger = AVS.buildDraftSnapshot({ kase: kaseWithLedger, note, library: LIBRARY, clinic: CLINIC, modalityVocabulary: MODALITY_VOCAB, outcomeMetricDefs: [], nameOfAgent });
  assert(dLedger.medicationInstructionsSnapshot.length === 1, "same agentId in both the ledger and the SOAP form's formulaLinks is not duplicated");
  assert(dLedger.medicationInstructionsSnapshot[0].dose === "6克", "ledger's real doseText wins over the visit-only fallback");
}

// ---- Scenario B — cupping + anticoagulant ----------------------------------
console.log("Scenario B — cupping + anticoagulant flag");
{
  const kase = makeCase({ safetyFlags: ["anticoagulant use (warfarin)"] });
  const note = makeNote({ modalitiesPerformed: ["modality.cupping"] });
  const d = draftFor(kase, note);
  assert(ruleIds(d).includes("avs.cupping_guasha_aftercare"), "cupping aftercare candidate present");
  assert(ruleIds(d).includes("avs.anticoagulant_precautions"), "anticoagulant candidate present (alias-normalized exact match)");
  // 醫師端判斷輔助:draft 階段要帶得出證據等級與來源,不然「為什麼建議?」
  // 面板沒東西可顯示。anticoagulant_precautions 是 2026-08-13 SOL 落庫的
  // 5 筆之一,library 裡確實有 evidence_type 與 source_refs。
  {
    const acDraft = d.renderedAdvice.find((a) => a.ruleId === "avs.anticoagulant_precautions");
    assert(!!acDraft.evidenceType, "draft carries evidenceType for a rule that has one");
    assert(Array.isArray(acDraft.sourceRefs) && acDraft.sourceRefs.length > 0, "draft carries sourceRefs for a rule that has them");
  }
  // 醫師可勾掉 + 改寫(§2.3)
  const cupIdx = d.renderedAdvice.findIndex((a) => a.ruleId === "avs.cupping_guasha_aftercare");
  d.renderedAdvice[cupIdx].text_zh = "今天有拔罐,今晚早點休息,有問題聯絡診所。";
  const acIdx = d.renderedAdvice.findIndex((a) => a.ruleId === "avs.anticoagulant_precautions");
  d.renderedAdvice[acIdx].selected = false;
  d.clinicianAddedAdvice.push({ category: "lifestyle", text_zh: "睡前熱敷肩頸十分鐘。" });
  const snaps = AVS.finalizeSnapshot(AVS.upsertDraft(note.avsSnapshots, d), d.id, "2026-01-15T18:00:00Z");
  const fin = AVS.latestFinalized(snaps);
  assert(fin.renderedAdvice.every((a) => a.ruleId !== "avs.anticoagulant_precautions"), "deselected candidate dropped at finalize");
  assert(fin.renderedAdvice.some((a) => a.text_zh.includes("今晚早點休息")), "clinician edit preserved in finalized text");
  assert(fin.renderedAdvice.every((a) => a.matchedTriggers === undefined), "matchedTriggers stripped at finalize");
  // 跟 matchedTriggers 同一個命運:醫師端判斷輔助不該活到定稿文件裡 ——
  // finalizeSnapshot 是白名單重建,這裡確認新加的兩個欄位真的被剝了,
  // 不是只有沒寫斷言、沒被注意到而已。
  assert(fin.renderedAdvice.every((a) => a.evidenceType === undefined), "evidenceType stripped at finalize");
  assert(fin.renderedAdvice.every((a) => a.sourceRefs === undefined), "sourceRefs stripped at finalize");
  const html = AVS.renderPatientHtml(fin, { visitDate: note.visitDate });
  const banned = AVS.checkPatientOutputSafety(html, kase);
  assert(banned.length === 0, `patient output has zero internal ids/banned tokens (found: ${banned.join(",") || "none"})`);
  assert(!html.includes("P-TEST-999"), "patientCode absent from patient output");
}

// ---- Scenario C — remote cancer history, no active treatment ----------------
console.log("Scenario C — remote cancer history, NO active treatment");
{
  const kase = makeCase({ westernConditions: ["cond.breast_cancer"], safetyFlags: ["cancer history 2018, resolved"] });
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"] });
  const d = draftFor(kase, note);
  assert(!ruleIds(d).includes("avs.active_oncology_tx_precautions"), "no active-treatment instruction from diagnosis/history alone (§6.2)");
  const html = AVS.renderPatientHtml(d, { visitDate: note.visitDate });
  assert(!html.includes("治療期間請特別留意"), "rendered output has no active-treatment wording");
}

// ---- Scenario D — active chemotherapy --------------------------------------
console.log("Scenario D — active chemotherapy");
{
  const kase = makeCase({ westernConditions: ["cond.breast_cancer"], safetyFlags: ["active chemotherapy (cycle 3)"] });
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"] });
  const d = draftFor(kase, note);
  const onc = d.renderedAdvice.find((a) => a.ruleId === "avs.active_oncology_tx_precautions");
  assert(!!onc, "oncology safety candidate appears with active treatment flag");
  assert(onc && onc.selected === false, "oncology candidate is preselect:false — requires explicit clinician opt-in");
}

// ---- Scenario E — finalized history survives library edits ------------------
console.log("Scenario E — finalized text immune to library edits");
{
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: ["modality.cupping"] });
  const d = draftFor(kase, note);
  const snaps = AVS.finalizeSnapshot(AVS.upsertDraft([], d), d.id, "2026-01-15T18:00:00Z");
  const fin = AVS.latestFinalized(snaps);
  const originalText = fin.renderedAdvice.map((a) => a.text_zh).join("|");
  // 事後改庫(模擬 avs_advice_library.json 被編輯)
  const mutatedLibrary = JSON.parse(JSON.stringify(LIBRARY));
  for (const r of mutatedLibrary) r.advice_zh = "【庫已改版】" + r.advice_zh;
  const htmlAfter = AVS.renderPatientHtml(fin, { visitDate: note.visitDate });
  assert(fin.renderedAdvice.map((a) => a.text_zh).join("|") === originalText, "finalized renderedAdvice text unchanged after library edit");
  assert(!htmlAfter.includes("【庫已改版】"), "historical render reads snapshot only, never the live library");
}

// ---- Scenario F — correction / supersede ------------------------------------
console.log("Scenario F — correction creates v2, v1 superseded and readable");
{
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"] });
  const d1 = draftFor(kase, note, 1);
  let snaps = AVS.finalizeSnapshot(AVS.upsertDraft([], d1), d1.id, "2026-01-15T18:00:00Z");
  const v1 = AVS.latestFinalized(snaps);
  const d2 = AVS.createCorrectionDraft(snaps, "2026-01-16T09:00:00Z");
  assert(d2.version === 2, "correction draft is version 2");
  d2.clinicianAddedAdvice.push({ category: "special", text_zh: "更正:回診改為一週後。" });
  snaps = AVS.finalizeSnapshot(AVS.upsertDraft(snaps, d2), d2.id, "2026-01-16T09:05:00Z");
  const v1After = snaps.find((s) => s.id === v1.id);
  const v2 = AVS.latestFinalized(snaps);
  assert(v1After.status === "superseded", "v1 becomes superseded (not deleted)");
  assert(v2.version === 2 && v2.status === "finalized", "v2 is the finalized version");
  assert(snaps.length === 2, "both versions retained");
  assert(v1After.renderedAdvice.length === v1.renderedAdvice.length, "superseded v1 content intact and readable");
  const inv = AVS.checkAvsInvariants([{ id: "case.test.fixture", soapNotes: [{ ...note, avsSnapshots: snaps }] }]);
  assert(inv.ok, `AVS invariants pass after supersede (${inv.failures.join("; ") || "clean"})`);
}

// ---- Scenario G — legacy free-text inference --------------------------------
console.log("Scenario G — legacy free-text modality inference");
{
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: [], pointsUsed: "LI4, LR3 bilateral", technique: "平補平瀉,加電針與拔罐" });
  const d = draftFor(kase, note);
  assert(d.modalitySource === "inferred", "draft flags inferred modality source (clinician must confirm before finalize)");
  const ids = [...AVS.resolveModalities(note).modalityIds];
  assert(ids.includes("modality.acupuncture") && ids.includes("modality.electroacupuncture") && ids.includes("modality.cupping"), "inference finds acupuncture + electro + cupping from legacy text");
  const snaps = AVS.finalizeSnapshot(AVS.upsertDraft([], d), d.id, "2026-01-15T18:00:00Z");
  const fin = AVS.latestFinalized(snaps);
  assert(fin.todayCare.length >= 2, "finalized AVS stores confirmed rendered todayCare");
  assert(fin.modalitySource === "inferred", "finalized snapshot records that fallback inference was used (§7 provenance)");
}

// ---- 附加 — 零診斷自檢攔截 ---------------------------------------------------
console.log("Extra — banned-token interception on patient output");
{
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"] });
  const d = draftFor(kase, note);
  d.clinicianAddedAdvice.push({ category: "lifestyle", text_zh: "此建議誤植內部代碼 pattern.liver_qi_stagnation 於病人文字。" });
  const html = AVS.renderPatientHtml(d, { visitDate: note.visitDate });
  const banned = AVS.checkPatientOutputSafety(html, kase);
  assert(banned.includes("pattern."), "diagnosis id in patient text is caught by safety check");
  // 空白定稿拒絕
  const empty = draftFor(kase, makeNote({ id: "soap.test.2", modalitiesPerformed: [] }));
  empty.renderedAdvice = [];
  empty.todayCare = [];
  let threw = false;
  try { AVS.finalizeSnapshot(AVS.upsertDraft([], empty), empty.id); } catch (e) { threw = true; }
  assert(threw, "finalizing an empty AVS is refused");
  // finalized 不可再 finalize(不可變面)
  const d2 = draftFor(kase, note);
  const snaps = AVS.finalizeSnapshot(AVS.upsertDraft([], d2), d2.id);
  let threw2 = false;
  try { AVS.finalizeSnapshot(snaps, d2.id); } catch (e) { threw2 = true; }
  assert(threw2, "finalize on an already-finalized snapshot throws (immutability)");
}

// ---- 附加 — renderPatientText(2026-08-25,Ting 要求 email 可直接貼上)-------
console.log("Extra — renderPatientText copy-for-email output");
{
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: ["modality.cupping", "modality.acupuncture"] });
  const d = draftFor(kase, note);
  d.clinicianAddedAdvice.push({ category: "lifestyle", text_zh: "睡前熱敷肩頸十分鐘。" });
  d.followUpSnapshot = "兩週後回診";
  const snaps = AVS.finalizeSnapshot(AVS.upsertDraft(note.avsSnapshots, d), d.id, "2026-01-15T18:00:00Z");
  const fin = AVS.latestFinalized(snaps);
  const text = AVS.renderPatientText(fin, { visitDate: note.visitDate });
  assert(typeof text === "string" && text.length > 0, "renderPatientText returns non-empty string");
  assert(!/<[a-z][\s\S]*>/i.test(text), "output has no HTML tags (plain text, paste-ready)");
  assert(text.includes("睡前熱敷肩頸十分鐘"), "clinician-added advice text present");
  assert(text.includes("兩週後回診"), "follow-up snapshot present");
  assert(text.includes(note.visitDate), "visit date present");
  const banned = AVS.checkPatientOutputSafety(text, kase);
  assert(banned.length === 0, `plain-text output has zero internal ids/banned tokens (found: ${banned.join(",") || "none"})`);
  assert(!text.includes("P-TEST-999"), "patientCode absent from plain-text patient output");

  // 同一份 findBannedTokens 掃描器對純文字一樣有效(沒有 tag 可剝,不影響命中)。
  const dirty = draftFor(kase, note);
  dirty.clinicianAddedAdvice.push({ category: "lifestyle", text_zh: "此建議誤植內部代碼 pattern.liver_qi_stagnation 於病人文字。" });
  const dirtyText = AVS.renderPatientText(dirty, { visitDate: note.visitDate });
  assert(AVS.checkPatientOutputSafety(dirtyText, kase).includes("pattern."), "diagnosis id in plain-text draft output is caught by safety check");
}

// ---- 附加 — 自我觀察提示不進緊急就醫清單(2026-08-25,dry run 現場發現)-----
// Ting 原話:「這個不用填入,因為那個有洩漏病人太多細節」——睡眠時數/壓力/
// 情緒/精神體力這類自我追蹤問題,以前會被接進「什麼情況請盡快與我們聯絡或
// 就醫」清單,讀起來像紅旗、也把追蹤細節印給病人帶走。兩個渲染器都要鎖住。
console.log("Extra — self-observation prompts never appear in the urgent-care watch list");
{
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"] });
  const d = draftFor(kase, note);
  d.patientObservationPromptsSnapshot = ["睡眠時數:平均一晚睡幾小時?", "壓力:最近感覺壓力有多大?"];
  const snaps = AVS.finalizeSnapshot(AVS.upsertDraft(note.avsSnapshots, d), d.id, "2026-01-15T18:00:00Z");
  const fin = AVS.latestFinalized(snaps);
  const html = AVS.renderPatientHtml(fin, { visitDate: note.visitDate });
  const text = AVS.renderPatientText(fin, { visitDate: note.visitDate });
  assert(!html.includes("睡眠時數"), "renderPatientHtml never prints self-observation prompts");
  assert(!text.includes("睡眠時數"), "renderPatientText never prints self-observation prompts");
  assert(html.includes("服用調理品後噁心"), "renderPatientHtml still prints the fixed urgent-care red flags");
  assert(text.includes("服用調理品後噁心"), "renderPatientText still prints the fixed urgent-care red flags");
}

// ---- Codex NO-GO 迴歸(2026-08-12 audit HIGH-1/HIGH-3/MED-1 的反例)---------
console.log("Codex regression — HIGH-3 canonical scanner probes");
{
  const kase = makeCase();   // patientCode P-TEST-999
  const probes = [
    ["PATTERN.liver_qi", "pattern."],
    ["Pattern.blood_stasis", "pattern."],
    ["依 icd-10 編碼", "icd"],
    ["P-test-999 的資料", "P-TEST-999"],                       // case-folded patientCode
    ["pat<b>tern.split", "pattern."],                          // 跨 tag 拆字
    ["&amp;#112;attern.double_encoded", "pattern."],           // 雙層 entity
    ["Metric.pain_score from clinic field", "metric."],
    ["Safety.anticoagulant from prompt", "safety."]
  ];
  for (const [payload, expected] of probes) {
    const hits = AVS.findBannedTokens(payload, kase.patientCode);
    assert(hits.includes(expected), `probe "${payload.slice(0, 30)}" caught as "${expected}"`);
  }
  // HTML-escaped patientCode:含 & 的 code 經 esc() 後仍要被抓
  const ampCase = makeCase({ patientCode: "P&1" });
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"] });
  const d = draftFor(ampCase, note);
  d.clinicianAddedAdvice.push({ category: "lifestyle", text_zh: "文件裡誤植 P&1 病歷代碼。" });
  const html = AVS.renderPatientHtml(d, { visitDate: "2026-01-15" });
  assert(html.includes("P&amp;1"), "renderer escapes the & in patient text (sanity)");
  assert(AVS.checkPatientOutputSafety(html, ampCase).includes("P&1"), "HTML-escaped patientCode still caught after entity decode");
  // 乾淨輸出零誤報(新尺不能把合法文件掃紅)
  const clean = draftFor(makeCase(), note);
  assert(AVS.checkPatientOutputSafety(AVS.renderPatientHtml(clean, { visitDate: "2026-01-15" }), makeCase()).length === 0, "clean patient output has zero false positives under canonical scanner");

  // Codex retest#2 — 深層巢狀 entity 繞過:patientCode 是含多層 & 的合法
  // 自由字串,render 的 esc() 再加一層,舊版 4-pass 上限讓 HTML 側停在
  // 半解碼、對不上 → hits=[]。修復後解碼到真定點,仍須抓到。
  for (const code of ["P&&&&&1", "P&amp;&amp;X", "A&&B&&C&&D&&9"]) {
    const deepCase = makeCase({ patientCode: code });
    const dd = draftFor(deepCase, note);
    dd.clinicianAddedAdvice.push({ category: "lifestyle", text_zh: `文件誤植病歷代碼 ${code}。` });
    const h = AVS.renderPatientHtml(dd, { visitDate: "2026-01-15" });
    assert(AVS.checkPatientOutputSafety(h, deepCase).includes(code), `deep-nested-entity patientCode "${code}" caught after fixpoint decode`);
  }
  // 定點解碼終止性(DoS backstop):超長 &amp; 鏈不掛、可回傳
  const bomb = "&amp;".repeat(2000) + "P-BOMB";
  assert(typeof AVS.canonicalizeForScan(bomb) === "string", "canonicalizeForScan terminates on a long entity chain");
}

console.log("Codex regression — HIGH-1 avsHistoryExtends (merge comparator)");
{
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: ["modality.cupping"] });
  const d = draftFor(kase, note, 1);
  const snaps = AVS.finalizeSnapshot(AVS.upsertDraft([], d), d.id, "2026-01-15T18:00:00Z");
  const before = { ...note, avsSnapshots: snaps };
  // 改寫 finalized 文字 → 拒
  const rewritten = JSON.parse(JSON.stringify(before));
  rewritten.avsSnapshots[0].renderedAdvice[0].text_zh = "被改寫的歷史";
  assert(AVS.avsHistoryExtends(before, rewritten).ok === false, "rewritten finalized text refused");
  // 截短(avsSnapshots: []) → 拒
  assert(AVS.avsHistoryExtends(before, { ...note, avsSnapshots: [] }).ok === false, "truncated avsSnapshots refused");
  // 合法更正:v1 finalized→superseded + v2 finalized → 放行
  const d2 = AVS.createCorrectionDraft(snaps, "2026-01-16T09:00:00Z");
  const snaps2 = AVS.finalizeSnapshot(AVS.upsertDraft(snaps, d2), d2.id, "2026-01-16T09:05:00Z");
  assert(AVS.avsHistoryExtends(before, { ...note, avsSnapshots: snaps2 }).ok === true, "legal supersede correction passes");
  // superseded 逆轉回 finalized → 拒
  const resurrect = JSON.parse(JSON.stringify(snaps2));
  resurrect.find((s) => s.status === "superseded").status = "finalized";
  assert(AVS.avsHistoryExtends({ ...note, avsSnapshots: snaps2 }, { ...note, avsSnapshots: resurrect }).ok === false, "superseded→finalized resurrection refused");
  // draft 自由替換 → 放行
  const withDraft = AVS.upsertDraft(snaps2, { ...draftFor(kase, note, 3), version: 3 });
  assert(AVS.avsHistoryExtends({ ...note, avsSnapshots: snaps2 }, { ...note, avsSnapshots: withDraft }).ok === true, "draft replacement is free");
  // Codex retest 新發現 — merge shadow bypass:同 id 兩筆,[改寫版, 原版]。
  // 舊版 Map 索引只看最後一筆(原版)而放行,但消費者 find() 讀到第一筆
  // (改寫版)。修復後:after 出現任何重複 id 一律拒。
  const shadow = JSON.parse(JSON.stringify(before));
  const rewrittenCopy = JSON.parse(JSON.stringify(shadow.avsSnapshots[0]));
  rewrittenCopy.renderedAdvice[0].text_zh = "影子改寫版";
  shadow.avsSnapshots = [rewrittenCopy, shadow.avsSnapshots[0]];
  const shadowCheck = AVS.avsHistoryExtends(before, shadow);
  assert(shadowCheck.ok === false && /duplicate/.test(shadowCheck.reason), "shadow-copy duplicate-id merge refused (Codex retest bypass)");
  // 消費者視角 sanity:find() 確實會拿到第一筆 —— 證明這個洞是真的可利用,
  // 而不是理論性的(拿舊版邏輯對照用)。
  assert(shadow.avsSnapshots.find((s) => s.id === rewrittenCopy.id).renderedAdvice[0].text_zh === "影子改寫版", "consumer find() would have read the rewritten shadow copy (exploit sanity)");
}

console.log("Codex regression — MED-1 invariant hardening");
{
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"] });
  const wrap = (snaps) => AVS.checkAvsInvariants([{ id: "case.test.fixture", soapNotes: [{ ...note, avsSnapshots: snaps }] }]);
  const d = draftFor(kase, note, 1);
  const fin = AVS.finalizeSnapshot(AVS.upsertDraft([], d), d.id, "2026-01-15T18:00:00Z")[0];
  // duplicate id
  assert(wrap([fin, { ...fin, status: "superseded", version: 2 }]).ok === false, "duplicate snapshot id caught");
  // version -1 / 1.5
  assert(wrap([{ ...fin, id: "avs.x1", version: -1 }]).ok === false, "version -1 caught");
  assert(wrap([{ ...fin, id: "avs.x2", version: 1.5 }]).ok === false, "version 1.5 caught");
  // superseded v2 蓋 finalized v1 → 拒
  assert(wrap([{ ...fin, id: "avs.x3", version: 1 }, { ...fin, id: "avs.x4", version: 2, status: "superseded" }]).ok === false, "finalized must be strictly newer than superseded");
  // 合法序列:superseded v1 + finalized v2 → ok
  assert(wrap([{ ...fin, id: "avs.x5", version: 1, status: "superseded" }, { ...fin, id: "avs.x6", version: 2 }]).ok === true, "legal v1-superseded/v2-finalized sequence passes");
}

// ---- 回歸鎖 — SOAP 內部下次計畫不得自動流進病人文件 ------------------------
// 起因(dry clinic #12):buildDraftSnapshot 曾寫 followUpSnapshot = note.followUp,
// 於是 SOAP 裡的內部盤算(「若入睡仍 >60 分鐘,考慮加梔子豉湯思路」)預設就會
// 印在病人拿走的那張紙上,只靠醫師記得在 checkout 手動刪掉。與 preselect:false
// 同一條規矩:病人文件裡的每一句都必須是醫師明確放進去的。
// 這裡用「一眼認得出是內部推理」的 fixture,而不是無害的「兩週後回診」——
// 後者就算漏出去也看不出問題,測了等於沒測。
console.log("回歸鎖 #12 — SOAP followUp 不自動進病人文件");
{
  const INTERNAL = "若入睡仍 >60 分鐘,考慮加梔子豉湯思路;下次評估是否轉溫膽湯";
  const kase = makeCase();
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"], followUp: INTERNAL });
  const d = draftFor(kase, note);

  assert(d.followUpSnapshot === "", "draft 的 followUpSnapshot 預設為空(不預填 note.followUp)");
  assert(!JSON.stringify(d).includes("梔子豉湯"), "內部推理完全不在 draft snapshot 任何欄位裡");

  // 病人 HTML:未經醫師填寫 → 整段「下次回診」不該出現內部文字
  const htmlBlank = AVS.renderPatientHtml(d, { visitDate: note.visitDate });
  assert(!htmlBlank.includes("梔子豉湯"), "病人文件不含內部推理");
  assert(!htmlBlank.includes("回診安排:"), "回診欄空白時不印這一段(不留半句殘影)");

  // 醫師明確填寫 → 才會出現,且出現的是醫師寫的那句,不是 SOAP 原文
  const chosen = { ...d, followUpSnapshot: "兩週後回診" };
  const htmlChosen = AVS.renderPatientHtml(chosen, { visitDate: note.visitDate });
  assert(htmlChosen.includes("回診安排:兩週後回診"), "醫師填了才印,且印的是醫師寫的那句");
  assert(!htmlChosen.includes("梔子豉湯"), "醫師填寫後仍不會夾帶 SOAP 原文");

  // 定稿 → 歷史文件同樣不得夾帶
  const fin = AVS.finalizeSnapshot(AVS.upsertDraft([], chosen), chosen.id, "2026-01-15T18:00:00Z")[0];
  assert(!JSON.stringify(fin).includes("梔子豉湯"), "定稿歷史不含內部推理");

  // 更正版本從 finalized 深拷貝 —— 也不該把內部文字「補」回來
  const corr = AVS.createCorrectionDraft([fin], "2026-01-16T09:00:00Z");
  assert(!JSON.stringify(corr).includes("梔子豉湯"), "更正草稿不會把 SOAP 原文補回來");
  assert(corr.followUpSnapshot === "兩週後回診", "更正草稿保留醫師定稿過的回診文字");
}

// ---- 回歸鎖 — 病人文件不得多說資料沒說的話 --------------------------------
// 四筆同一天掃出來的缺陷,共通點都是「渲染層比資料多說了一句」或「兩種不同
// 的狀態被印成同一種」,而且既有的 72 條斷言一條都沒擋住。
console.log("回歸鎖 — 病人文件的四條界線");
{
  const METRIC_PROMPT = "月經週期:上次月經到這次月經開始,間隔大約幾天?";
  const metricDefs = [{ id: "metric.cycle_len", patient_prompt_zh: METRIC_PROMPT }];

  const kase = makeCase({
    agentExposures: [
      { agentId: "", nameText: "當歸芍藥散", status: "current", doseText: "", frequencyText: "每日兩次" },
      { agentId: "", nameText: "魚油", status: "unknown", doseText: "1000mg", frequencyText: "每日一次" },
      { agentId: "", nameText: "維生素D", status: "", doseText: "2000IU", frequencyText: "每日一次" },
      { agentId: "drug.does_not_exist_anywhere", nameText: "", status: "current", doseText: "5mg", frequencyText: "每日一次" },
      { agentId: "", nameText: "已停的藥", status: "stopped", doseText: "10mg", frequencyText: "每日一次" }
    ]
  });
  const note = makeNote({ modalitiesPerformed: ["modality.acupuncture"], outcomeMetrics: [{ metricId: "metric.cycle_len" }] });
  kase.soapNotes = [note];
  const d = AVS.buildDraftSnapshot({
    kase, note, library: LIBRARY, clinic: CLINIC,
    modalityVocabulary: MODALITY_VOCAB, outcomeMetricDefs: metricDefs
  });
  const html = AVS.renderPatientHtml(d, { visitDate: note.visitDate });

  // (1) 劑量留空就留空 —— 不得補「依醫囑」
  assert(!html.includes("依醫囑"), "沒填劑量時病人文件不生出「依醫囑」");
  const dangGui = d.medicationInstructionsSnapshot.find((r) => r.name === "當歸芍藥散");
  assert(dangGui && dangGui.dose === "", "snapshot 的空劑量保持空字串,不被渲染層以外的地方填掉");

  // (2) 使用中的判準是肯定式,與 clinical-store.getCurrentExposures 同一把尺
  assert(html.includes("當歸芍藥散"), "status=current 會印給病人");
  assert(!html.includes("魚油"), "status=unknown 不印給病人(不確定使用中的不印)");
  assert(!html.includes("維生素D"), "status 空白(legacy)不印給病人");
  assert(!html.includes("已停的藥"), "status=stopped 不印給病人");

  // (3) 認不出名字的不印內部代碼,也不假裝沒有這筆
  assert(!html.includes("does_not_exist_anywhere"), "解析不到名稱時不把 agent id 印給病人");
  assert(d.medicationInstructionsSnapshot.length === 1, "只有名稱解析得出、且確定使用中的那一筆進表格");

  // (4) 追蹤題面完全不進病人文件(2026-08-25 Ting 裁示:「不用填入,洩漏病人
  // 太多細節」「拿掉,不搬去別的段落」)。題面只留在結帳畫面給醫師參考。
  const urgentIdx = html.indexOf("什麼情況請盡快與我們聯絡或就醫");
  assert(urgentIdx > -1, "紅旗(緊急就醫)段仍在");
  assert(html.indexOf(METRIC_PROMPT) === -1, "追蹤題面不出現在病人文件的任何段落");
  assert(!html.includes("這段期間請幫我留意這幾件事"), "『自我觀察』段整段拿掉,不是搬去別的段落");
}

// ---- 回歸鎖 — 推斷只讀「已發生」的欄位,不讀計畫 --------------------------
console.log("回歸鎖 — 不從『計畫』推斷出『今天做了什麼』");
{
  const kase = makeCase();
  // 沒有結構化勾選 → 走 legacy 推斷。P 欄寫的是還沒做的事。
  const planOnly = makeNote({
    modalitiesPerformed: [],
    acupointLinks: ["ST36"],
    plan: "居家可自行艾灸關元;下次考慮加拔罐",
    technique: "", objective: "", modalities: ""
  });
  const d = draftFor(kase, planOnly);
  assert(d.modalitySource === "inferred", "沒有結構化勾選時走推斷(前提成立,不是空跑)");
  assert(d.todayCare.includes("針刺"), "有用穴 → 針刺仍推斷得出來");
  assert(!d.todayCare.some((x) => /灸/.test(x)), "P 欄的『居家可自行艾灸』不算今天做過");
  assert(!d.todayCare.some((x) => /罐/.test(x)), "P 欄的『下次考慮加拔罐』不算今天做過");
  const html = AVS.renderPatientHtml(d, { visitDate: planOnly.visitDate });
  assert(!/艾灸|拔罐/.test(html.slice(html.indexOf("今天做了什麼"), html.indexOf("今天做了什麼") + 200)),
    "病人文件的〈今天做了什麼〉不含只出現在計畫裡的療法");

  // 對照:真的做過(寫在手法/處置欄)仍要推斷得出來,不能因為收緊而漏掉
  const reallyDid = makeNote({ modalitiesPerformed: [], acupointLinks: ["ST36"], modalities: "針刺加艾灸" });
  const d2 = draftFor(kase, reallyDid);
  assert(d2.todayCare.some((x) => /灸/.test(x)), "寫在『處置』欄的艾灸仍然推斷得出來");
}

// ---- 回歸鎖 — CLI v1(scripts/generate-avs.js)同一個洩漏的第二處 -----------
// 940b3c83(codex/pattern-v2)修過 js/avs.js 的 checkout 路徑後才發現這支獨立
// CLI 腳本讀的是同一個 note.followUp,是同一個洩漏的第二個出口;main 自己的
// d9018547 只補了 checkout UI 那一條,這支 CLI 當時漏修。用子行程真的跑一次
// generate-avs.js,而不是只測 js/avs.js 的匯出函式 —— 這支腳本自己組 HTML
// 字串,不經過 AVS.renderPatientHtml,兩邊測過的路徑實際上是分開的程式碼。
console.log("回歸鎖 — CLI v1(generate-avs.js)followUp 不自動進病人文件");
{
  const INTERNAL = "若入睡仍超過六十分鐘,考慮加梔子豉湯思路";
  const tmpFile = path.join(os.tmpdir(), `avs-cli-fixture-${Date.now()}.json`);
  const fixtureCase = {
    id: "case.test.cli-fixture",
    patientCode: "P-TEST-CLI-999",
    westernConditions: [],
    easternDiseases: [],
    safetyFlags: [],
    agentExposures: [],
    soapNotes: [
      {
        id: "soap.test.cli-blank",
        visitDate: "2026-01-15",
        modalitiesPerformed: ["modality.acupuncture"],
        followUp: INTERNAL,
        outcomeMetrics: []
      }
    ]
  };
  fs.writeFileSync(tmpFile, JSON.stringify([fixtureCase]));
  try {
    const genScript = path.join(root, "scripts", "generate-avs.js");

    // note.avsFollowUp 未填 → 回診段留白,不帶內部推理
    const htmlBlank = execFileSync("node", [genScript, tmpFile, "--case", "case.test.cli-fixture"], { encoding: "utf8" });
    assert(!htmlBlank.includes("梔子豉湯"), "CLI v1 病人文件不含 SOAP 內部推理");
    assert(!htmlBlank.includes("回診安排:"), "CLI v1 回診欄空白時不印這一段");

    // 醫師明確填了 avsFollowUp → 才印,且印的是那句,不是 SOAP 原文
    fixtureCase.soapNotes[0].avsFollowUp = "兩週後回診";
    fs.writeFileSync(tmpFile, JSON.stringify([fixtureCase]));
    const htmlChosen = execFileSync("node", [genScript, tmpFile, "--case", "case.test.cli-fixture"], { encoding: "utf8" });
    assert(htmlChosen.includes("回診安排:兩週後回診"), "CLI v1 醫師填了 avsFollowUp 才印,印的是醫師那句");
    assert(!htmlChosen.includes("梔子豉湯"), "CLI v1 填了 avsFollowUp 後仍不夾帶 SOAP 原文");
  } finally {
    try { fs.unlinkSync(tmpFile); } catch {}
  }
}

// ---- DRY_CLINIC_LOG #13 正式關閉(2026-08-27)-------------------------------
// 當初的 repro:case 開了加味逍遙散(formulaHerbs 自由文字 + formulaLinks
// 俱在),AVS v3 半成品沒有渲染服藥指示段(Ting 現場原話:「我有開中藥
// 我的診後照顧指示裡面沒有中藥的指示」)。此塊用同款 repro 打到「端產物」
// 層(renderPatientHtml + renderPatientText),不是只驗 snapshot 欄位 ——
// 段落標題「調理品怎麼吃」與方名都必須真的出現在病人拿到的文件裡。
console.log("DRY_CLINIC_LOG #13 — 加味逍遙散 repro 打到端產物(HTML+Text)");
{
  const kase = makeCase();
  const note = makeNote({
    modalitiesPerformed: ["modality.acupuncture"],
    formulaLinks: ["formula.jia_wei_xiao_yao_san"],
    formulaHerbs: "加味逍遙散 每日兩次,飯後溫水送服",
  });
  const nameOfAgent = (id) => (id === "formula.jia_wei_xiao_yao_san" ? "加味逍遙散" : null);
  const d = AVS.buildDraftSnapshot({ kase, note, library: LIBRARY, clinic: CLINIC, modalityVocabulary: MODALITY_VOCAB, outcomeMetricDefs: [], nameOfAgent });
  assert(d.medicationInstructionsSnapshot.some((r) => r.name === "加味逍遙散"), "#13 snapshot 層:加味逍遙散進了服藥表");

  const html = AVS.renderPatientHtml(d, { visitDate: note.visitDate });
  assert(html.includes("調理品怎麼吃"), "#13 HTML:病人文件有「調理品怎麼吃」段");
  assert(html.includes("加味逍遙散"), "#13 HTML:段裡有方名");

  const text = AVS.renderPatientText(d, { visitDate: note.visitDate });
  assert(text.includes("【調理品怎麼吃】"), "#13 Text:email 版同樣有服藥段");
  assert(text.includes("加味逍遙散"), "#13 Text:段裡有方名");

  // 反向鎖:沒開任何中藥時,這一段不得無中生有
  const noteNoHerb = makeNote({ modalitiesPerformed: ["modality.acupuncture"] });
  const dNo = AVS.buildDraftSnapshot({ kase: makeCase(), note: noteNoHerb, library: LIBRARY, clinic: CLINIC, modalityVocabulary: MODALITY_VOCAB, outcomeMetricDefs: [], nameOfAgent });
  const htmlNo = AVS.renderPatientHtml(dNo, { visitDate: noteNoHerb.visitDate });
  assert(!htmlNo.includes("調理品怎麼吃"), "#13 反向:沒開中藥就沒有這一段(不憑空生指示)");
}

/* #14 同一份 snapshot 的兩個出口對「沒有劑量」要說同一句話。
 * HTML 版一直是 `esc(r.dose) || "—"`,純文字版原本直接內插空字串,印出來是
 * 「・名稱　　頻率」—— 兩個全形空白,病人分不出是沒交代還是字被吃掉。
 * 這條守的是一致性,不是有沒有值。 */
{
  const kase = makeCase();
  const note = makeNote({
    modalitiesPerformed: ["modality.acupuncture"],
    formulaLinks: ["formula.jia_wei_xiao_yao_san"],
    formulaHerbs: "加味逍遙散",           // 只有方名,沒有劑量也沒有頻率
  });
  const nameOfAgent = (id) => (id === "formula.jia_wei_xiao_yao_san" ? "加味逍遙散" : null);
  const d = AVS.buildDraftSnapshot({ kase, note, library: LIBRARY, clinic: CLINIC, modalityVocabulary: MODALITY_VOCAB, outcomeMetricDefs: [], nameOfAgent });
  const row = (d.medicationInstructionsSnapshot || []).find((r) => r.name === "加味逍遙散");
  if (row && !String(row.dose || "").trim()) {
    const text = AVS.renderPatientText(d, { visitDate: note.visitDate });
    const line = text.split("\n").find((l) => l.includes("加味逍遙散") && l.startsWith("・"));
    assert(!!line, "#14 Text:找得到那一行服藥指示");
    assert(line.includes("—"), "#14 Text:沒有劑量時要印「—」,不能留兩個全形空白(要與 HTML 版一致)");
    assert(!/　　/.test(line), "#14 Text:那一行不得出現連續兩個全形空白(=被吃掉的欄位)");
  } else {
    // 引擎哪天改成一定給劑量,這條就沒有守備對象了 —— 講出來,不要靜靜地變成空跑的測試
    assert(true, "#14 略過:這個情境下引擎已保證劑量非空(斷言無對象,不是通過)");
  }
}

console.log("C7 — 安全旗標:否定、不確定、過敏、表單提示寫法");
{
  const has = (raw, tok) => AVS.normalizeSafetyFlags([].concat(raw)).has("safety." + tok);
  for (const [raw, tok] of [["not pregnant", "pregnancy"], ["無糖尿病", "diabetes"], ["沒有懷孕", "pregnancy"], ["denies anticoagulant use", "anticoagulant"], ["no history of bleeding", "bleeding_tendency"],
    ["未服用抗凝血劑", "anticoagulant"], ["non-diabetic", "diabetes"], ["aspirin allergy", "antiplatelet"], ["對 aspirin 過敏", "antiplatelet"], ["否認出血傾向", "bleeding_tendency"], ["not on warfarin", "anticoagulant"]])
    assert(!has(raw, tok), `「${raw}」不算有 ${tok}`);
  // 看起來像否定、其實不能當成沒有:漏掉的代價比多一條提醒大
  for (const [raw, tok] of [["warfarin stopped 2024", "anticoagulant"], ["無法排除懷孕", "pregnancy"], ["not pregnant?", "pregnancy"], ["not sure if pregnant", "pregnancy"], ["possible pregnancy", "pregnancy"],
    ["no pregnancy test done", "pregnancy"], ["未做懷孕檢查", "pregnancy"], ["no aspirin today", "antiplatelet"], ["無高血壓、糖尿病", "diabetes"], ["糖尿病,無併發症", "diabetes"], ["沒有停 warfarin", "anticoagulant"],
    ["no complications, on warfarin", "anticoagulant"], ["aspirin allergy, takes clopidogrel", "antiplatelet"], ["無懷孕檢查", "pregnancy"], ["not controlled diabetes", "diabetes"], ["no longer on chemo", "active_chemotherapy"], ["no warfarin since Monday", "anticoagulant"]])
  {
    // SOL 2026-12-23 改了語意的舊預期,逐條登記在版本化契約。舊寫法留在上面的清單;登記過的改驗新語意,沒登記的照舊。
    const id = `「${raw}」仍要提醒 ${tok}`, ruled = readJson("data/staging/c8_clinical_safety/rev2_contract.json").superseded.find((x) => x.suite === "test-avs-checkout.js" && x.id === id);
    if (!ruled) assert(has(raw, tok), id);
    else assert(!has(raw, tok) && AVS.explainSafetyFlags([raw]).some((r) => r.token === "safety." + tok && r.level === "L2"), `${id} → 契約改為:${ruled.now}(${ruled.sol_clause})`);
  }
  assert(has(["not pregnant", "pregnant"], "pregnancy"), "同一人兩筆矛盾:有的那筆算數");
  assert(has("safety.anticoagulant_use", "anticoagulant") && has("safety.possible_pregnancy", "pregnancy"), "表單提示字的寫法對得上建議規則");
  assert(has("safety.pregnancy", "pregnancy") && AVS.normalizeSafetyFlags(["safety.custom_x"]).has("safety.custom_x"), "標準 token 原樣保留");
  const d = draftFor(makeCase({ safetyFlags: [] }), makeNote({ modalitiesPerformed: ["modality.acupuncture"], safetyFlagLinks: ["safety.anticoagulant_use"] }));
  assert(ruleIds(d).includes("avs.anticoagulant_precautions"), "照表單提示填,抗凝血提醒會出現(修正前不會)");
}
console.log("C7 — 病人輸出:一般英文字當前綴的內部 id 也擋");
{
  for (const x of ["see herb.huang_qi", "FORMULA.gui_zhi_tang", "point.st36", "note.mxyz12", "case.abc", "herb.<b>huang_qi</b>", "herb&#46;huang_qi", "sym.headache", "drug.warfarin"]) assert(AVS.findBannedTokens(x).length > 0, `擋下:${x}`);
  for (const x of ["Press the point. Then rest.", "<p>Press the point.</p><p>Then rest</p>", "In any case.<br>2 days later", "Take the herb.</li><li>Drink water", "請按壓穴位。", "special note.\nCall us"]) assert(AVS.findBannedTokens(x).length === 0, `不誤擋:${x}`);
}

{
  const d = draftFor(makeCase({ agentExposures: [{ agentId: "x", nameText: "虛構藥", doseText: "1", status: "current" }] }), makeNote({ modalitiesPerformed: ["modality.acupuncture"] }));
  const fin = AVS.finalizeSnapshot([d], d.id, "2026-12-23T00:00:00Z")[0], before = JSON.stringify(fin);
  d.medicationInstructionsSnapshot[0].name = "改掉"; assert(JSON.stringify(fin) === before, "定稿後改草稿物件,定稿的用藥表不跟著變");
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
