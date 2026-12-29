/* 診後摘要(AVS)產生器 v2 — 命令列版(2026-12-23,SOL C8 Rev 2 RC)
 *
 * 跟網站結帳畫面走同一條路:AVS.buildDraftSnapshot 決定「哪些列、哪些勾」,AVS.renderPatientHtml 印。
 * 這支自己不判讀安全旗標、不挑用藥、不排版 —— v1 自己做這三件事,結果跟網站不一樣:
 *   - 「預設不勾」的段落(腫瘤治療中)照印,沒有經過醫師勾選;
 *   - 用藥帳狀態不明的藥照印,劑量沒填還印成「依醫囑」;
 *   - 追蹤題目照印(網站 2026-08-25 已依 Ting 拿掉)。
 *
 * 輸出 = 結帳畫面剛打開、醫師一個勾都還沒動的那份草稿。要改勾選請走結帳畫面。
 * 醫師要看的(安全確認、沒印的段落)只寫到 stderr,不進檔案,也不進 stdout。
 *
 * 用法:
 *   node scripts/generate-avs.js <cases.json> --case <caseId> [--visit <noteId|latest>]
 *        [--out avs.html] [--skip summary,herbs,...]
 *   區塊鍵:today summary herbs aftercare special lifestyle diet exercise safety followup
 *   (safety 只略過 note.avsSafety 那句;「什麼情況請盡快就醫」固定會印,跟網站相同)
 */
"use strict";
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const file = args[0];
const arg = (n, d) => { const i = args.indexOf(n); return i > -1 && args[i + 1] ? args[i + 1] : d; };
if (!file || !arg("--case")) { console.log("usage: node scripts/generate-avs.js <cases.json> --case <id> [--visit latest] [--out avs.html] [--skip a,b] [--lang zh|en]"); process.exit(2); }
const skip = new Set((arg("--skip", "") || "").split(",").map((s) => s.trim()).filter(Boolean));

let data = JSON.parse(fs.readFileSync(file, "utf8"));
if (data && !Array.isArray(data) && Array.isArray(data.cases)) data = data.cases;
const kase = data.find((c) => c.id === arg("--case"));
if (!kase) { console.error("case not found; available: " + data.map((c) => c.id).join(", ")); process.exit(1); }
const notes = [...(kase.soapNotes || [])].sort((a, b) => String(a.visitDate).localeCompare(String(b.visitDate)));
const visitSel = arg("--visit", "latest");
const note = visitSel === "latest" ? notes[notes.length - 1] : notes.find((n) => n.id === visitSel);
if (!note) { console.error("visit not found"); process.exit(1); }

const doctor = (line) => console.error("[醫師端] " + line);
const config = (name) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data/config", name), "utf8")); } catch { return null; } };
// 建議庫讀不到就停:少了它,該印的安全段落會整段消失,而文件看起來仍然完整。
const library = (config("avs_advice_library.json") || {}).records;
if (!Array.isArray(library) || !library.length) { console.error("ABORT: 讀不到建議庫 data/config/avs_advice_library.json,不產生文件。"); process.exit(1); }
const K = require("./lib/load-knowledge.js").loadKnowledge();
if (!K) doctor("知識庫沒有載入:只認得用藥帳上打的名稱,方劑與藥卡的名稱會缺。");

// 名稱對照跟 app.js 的 avsAgentNameOf 同一套順序(med.* 的名字在 generic_name_en)
const nameOfAgent = (id) => {
  for (const pool of K && id ? [K.formulas, K.supplementRecords, K.pharmDrugs, K.medications] : []) {
    const r = ((pool && pool.records) || []).find((x) => x.id === id);
    if (r) return r.name_zh || r.name_en || r.generic_name_en || null;
  }
  return null;
};

const nameOfAgentEn = (id) => {
  for (const pool of K && id ? [K.formulas, K.supplementRecords, K.pharmDrugs, K.medications] : []) {
    const r = ((pool && pool.records) || []).find((x) => x.id === id);
    if (r) return AVS.englishMedName(r);
  }
  return "";
};
const lang = arg("--lang");
if (lang && !/^(zh|en)$/.test(lang)) { console.error("--lang 只收 zh 或 en"); process.exit(2); }

require(path.join(__dirname, "..", "js", "avs.js"));
const AVS = globalThis.AcuTingAVS;
const drugs = (K && K.pharmDrugs && K.pharmDrugs.records) || [];
const draft = AVS.buildDraftSnapshot({
  kase, note, library, drugs, nameOfAgent, nameOfAgentEn, language: lang || AVS.defaultLanguage(kase),
  clinic: config("clinic_profile.json") || {},
  modalityVocabulary: (config("modality_vocabulary.json") || {}).records || [],
  outcomeMetricDefs: []
});

// note.avs* 是「寫給病人看的欄位」,等同醫師在結帳畫面自己加的句子。沒填就不印,不 fallback 回 SOAP 內部欄位
// (note.followUp 是醫師的盤算,DRY_CLINIC_LOG.md #12)。
const OWN = [["summary", "lifestyle", note.avsSummary], ["lifestyle", "lifestyle", note.avsLifestyle], ["diet", "diet", note.avsDiet], ["exercise", "exercise", note.avsExercise], ["safety", "special", note.avsSafety]];
draft.clinicianAddedAdvice = OWN.filter(([key, , text]) => !skip.has(key) && String(text || "").trim()).map(([, category, text]) => ({ category, text_zh: String(text).trim() }));
draft.followUpSnapshot = skip.has("followup") ? "" : String(note.avsFollowUp || "").trim();
if (skip.has("today")) draft.todayCare = [];
if (skip.has("herbs")) draft.medicationInstructionsSnapshot = [];
draft.renderedAdvice = draft.renderedAdvice.filter((a) => !skip.has(a.category === "herb_caution" ? "herbs" : a.category));

for (const l of AVS.describeSafety(AVS.assessSafety({ kase, note, drugs }))) if (l.tone !== "cleared") doctor(`${l.text}(來源:${l.sources.join("；")})`);
for (const w of AVS.draftWarnings(draft)) doctor(w.message_zh);
for (const a of draft.renderedAdvice) if (!a.selected) doctor(`沒有印,要在結帳畫面勾選才會印:${a.text_zh}`);
if (AVS.latestFinalized(note.avsSnapshots || [])) doctor("這一診已經有定稿。這份是重新產生的草稿,不是重印;要重印請走結帳畫面。");

const html = AVS.renderPatientHtml(draft, { visitDate: note.visitDate || "" });
const bannedHits = AVS.checkPatientOutputSafety(html, kase);
if (bannedHits.length) { console.error(`SAFETY ABORT: output contains banned token(s): ${bannedHits.join(", ")}`); process.exit(1); }

const out = arg("--out");
if (out) { fs.writeFileSync(out, html); console.log("AVS written:", out); }
else console.log(html);
