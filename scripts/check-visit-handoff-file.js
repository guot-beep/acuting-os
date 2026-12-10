// Format gate for visit handoff files before they reach the importer (spec: docs/VISIT_HANDOFF_FILE_FORMAT.md, D39 contract).
// Usage: node scripts/check-visit-handoff-file.js <file.json|file.md>   (md: last ```json block)
// Exit 1 on any error. Prints only refs + field names, never field content: the files hold real charts and never enter git.
// Truth table: node scripts/test-check-visit-handoff-file.js
"use strict";
const fs = require("fs");

const NOTE_KEYS = ["visitDate", "visitNumber", "subjective", "objective", "vitals", "tongueBody", "tongueCoating", "pulse",
  "tcmPattern", "treatmentPrinciple", "assessment", "pointsUsed", "technique", "modalities", "formulaHerbs", "advice",
  "outcomes", "plan", "referralOrSupervisorQuestion"];
const CASE_KEYS = ["clinicSite", "sex", "birthYear", "caseTitle", "chiefComplaint", "historyPresent", "pastHistory", "currentMeds",
  "allergyStatus", "allergies", "menstrualObHistory", "lifestyle", "westernConditions", "easternDiseases", "tcmPatterns",
  "onsetApprox", "chronicity", "safetyFlags"];
const ITEM_KEYS = ["ref", "patientCode", "display", "note", "newCase", "safetyFlags"];
const ONE_LINE = new Set(["visitDate", "vitals", "tongueBody", "tongueCoating", "pulse", "treatmentPrinciple", "technique", "modalities",
  "caseTitle", "currentMeds", "allergies", "onsetApprox"]);
const LISTS = ["westernConditions", "easternDiseases", "tcmPatterns"];
const ONSET_RE = /^(\d{4}(-\d{2}(-\d{2})?)?|unknown|congenital|P[1-9]\d{0,2}[YMWD]\+?)$/i;
// D39: clinical fields carry the chart and its translation only. Admin text, billing codes and translator remarks go to the review file.
const BILLING = /\bCPT\b|\b9[79]\d{3}\b/;
const ADMIN_LINE = /^\s*(Provider|Visit type|Source)\s*[:：]/im;
const REMARK = /【[^】]*】|待核|待確認|原文|照錄|原記|語意待|不改猜|原樣保留|not reconstructed|source text ends/i;
const DATED_RX = /^\s*(\d{1,2}\/\d{1,2}\/\d{2,4}|for\b|repeat\b)/im;
const PHI = [
  [/\(?\b\d{3}\)?[-. ]?\d{3}[-. ]\d{4}\b/, "phone-like number"],
  [/\b\d{10}\b/, "10-digit number"],
  [/[\w.+-]+@[\w-]+\.[\w.]+/, "email"],
  // Clinical dates (onset 09/17/2026, visit 4/25/2026) are allowed; a full date before 2020 or one labeled DOB/born is treated as a birth date.
  [/\b\d{1,2}\/\d{1,2}\/(19\d{2}|200\d|201\d)\b|\b(DOB|D\.O\.B|born|birth ?date)\b[^\n]{0,12}\d{1,2}\/\d{1,2}\/\d{2,4}/i, "full date of birth"],
  [/Patient Avatar|No file chosen/, "EHR interface text"],
  [/Red Flags:/, "EHR billing 'Red Flags:' header"],
];

const file = process.argv[2];
let raw = fs.readFileSync(file, "utf8");
if (!file) { console.log("usage: node scripts/check-visit-handoff-file.js <file.json|file.md>"); process.exit(2); }
if (/\.md$/i.test(file)) { const m = [...raw.matchAll(/```json\n([\s\S]*?)\n```/g)].pop(); if (!m) { console.log("FAIL: no ```json block"); process.exit(1); } raw = m[1]; }
const errors = [], warns = [];
const err = (ref, msg) => errors.push(`${ref}: ${msg}`);
let doc;
try { doc = JSON.parse(raw); } catch (e) { console.log("FAIL: not valid JSON — " + e.message); process.exit(1); }
if (doc.schema !== "acuting-visit-handoff-v1") err("(file)", "schema must be exactly acuting-visit-handoff-v1");
if (!Array.isArray(doc.items) || !doc.items.length) err("(file)", "items must be a non-empty array");
const isISO = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().slice(0, 10) === s;
const refs = new Set();
const visitKeys = new Map();   // patientCode|visitDate → first ref (one visit = one item; merge multi-segment recordings first)
const scanPHI = (ref, where, v) => { const s = typeof v === "string" ? v : JSON.stringify(v); for (const [re, what] of PHI) if (re.test(s)) err(ref, `${where} contains ${what}`); };

for (const [i, it] of (doc.items || []).entries()) {
  const ref = it && typeof it.ref === "string" && it.ref ? it.ref : `#${i + 1}`;
  if (!it || typeof it !== "object") { err(ref, "item is not an object"); continue; }
  for (const k of Object.keys(it)) if (k === "learning") err(ref, "item key 'learning' not accepted yet: keep AI / preceptor / student content in Clinical_Master.md REVIEW_ONLY until the learning layer's import round-trip is verified (D39)");
    else if (!ITEM_KEYS.includes(k)) err(ref, `unknown item key '${k}' (would be ignored)`);
  if (refs.has(ref)) err(ref, "duplicate ref"); refs.add(ref);
  const mRef = /^(\d{4}-\d{2}-\d{2})_(PTM-[A-Z0-9]{6}|NEW-\d+)$/.exec(ref);
  if (!mRef) err(ref, "ref must be <YYYY-MM-DD>_<PTM-XXXXXX> or <YYYY-MM-DD>_NEW-<n>");
  const pc = it.patientCode;
  const isNew = pc === "";
  if (!(isNew || /^PTM-[A-Z0-9]{6}$/.test(String(pc)))) err(ref, "patientCode must be PTM-XXXXXX or \"\" (new patient)");
  if (mRef && isNew !== mRef[2].startsWith("NEW-")) err(ref, "ref kind (PTM/NEW) does not match patientCode");
  if (mRef && !isNew && mRef[2] !== pc) err(ref, "ref PTM does not match patientCode");
  if (isNew && !(it.newCase && typeof it.newCase === "object")) err(ref, "new patient needs newCase");
  const d = it.display || {};
  if (!d.label) warns.push(`${ref}: display.label empty (preview will show the ref)`);
  scanPHI(ref, "display", d);
  const n = it.note;
  if (!n || typeof n !== "object") { err(ref, "note missing"); continue; }
  for (const k of Object.keys(n)) if (!NOTE_KEYS.includes(k)) err(ref, `unknown note key '${k}' (would be dropped)`);
  for (const k of Object.keys(n)) if (typeof n[k] !== "string") err(ref, `note.${k} must be a string`);
  if (!isISO(n.visitDate || "")) err(ref, "note.visitDate must be a real YYYY-MM-DD");
  if (mRef && n.visitDate !== mRef[1]) err(ref, "ref date differs from note.visitDate");
  if (!isNew && n.visitDate) { const vk = pc + "|" + n.visitDate; if (visitKeys.has(vk)) err(ref, `same patient and visitDate as ${visitKeys.get(vk)}: one visit = one item (merge recordings first)`); else visitKeys.set(vk, ref); }
  if (n.visitNumber !== undefined && n.visitNumber !== "") err(ref, "note.visitNumber must be \"\"");
  for (const k of Object.keys(n)) if (ONE_LINE.has(k) && /[\r\n]/.test(n[k] || "")) err(ref, `note.${k} is a one-line field but has a line break`);
  const q = String(n.referralOrSupervisorQuestion || "").split(/\r?\n/)[0].trim();
  if (!/^Provider\s*[:：]\s*\S/.test(q)) err(ref, "referralOrSupervisorQuestion first line must start with 'Provider:'");
  for (const k of Object.keys(n)) {
    const v = String(n[k] || "");
    if (BILLING.test(v)) err(ref, `note.${k} contains a billing code (CPT): billing stays out of clinical fields`);
    if (REMARK.test(v)) err(ref, `note.${k} contains a translator / review remark: move it to Import_Review.md`);
    if (k !== "referralOrSupervisorQuestion" && ADMIN_LINE.test(v)) err(ref, `note.${k} has a Provider / Visit type / Source line: Provider goes on the first line of referralOrSupervisorQuestion, Source is admin text`);
  }
  if (DATED_RX.test(String(n.formulaHerbs || "")) && !/not confirmed as issued/i.test(String(n.formulaHerbs || ""))) warns.push(`${ref}: note.formulaHerbs lists dated / For / Repeat lines: if this visit's issuance is unclear, add the 'not confirmed as issued' line`);
  if (!String(n.subjective || "").trim()) warns.push(`${ref}: note.subjective empty`);
  if (!String(n.pointsUsed || "").trim()) warns.push(`${ref}: note.pointsUsed empty`);
  scanPHI(ref, "note", n);
  const flags = it.safetyFlags === undefined ? [] : it.safetyFlags;
  if (!Array.isArray(flags)) err(ref, "safetyFlags must be an array");
  else for (const f of flags) if (typeof f !== "string" || !f.trim() || /[;；\r\n]/.test(f)) err(ref, "each safety flag must be one non-empty line without ; or ；");
  const c = it.newCase;
  if (c && typeof c === "object") {
    for (const k of Object.keys(c)) if (!CASE_KEYS.includes(k)) err(ref, `unknown newCase key '${k}' (would be ${isNew ? "stored but unread" : "ignored"})`);
    for (const k of Object.keys(c)) if (ONE_LINE.has(k) && typeof c[k] === "string" && /[\r\n]/.test(c[k])) err(ref, `newCase.${k} is a one-line field but has a line break`);
    if (isNew && c.clinicSite !== "external") err(ref, "newCase.clinicSite must be \"external\"");
    if (!isNew && c.clinicSite !== undefined && c.clinicSite !== "external") err(ref, "newCase.clinicSite must be \"external\"");
    if (c.sex !== undefined && !["", "F", "M", "Other"].includes(c.sex)) err(ref, "newCase.sex must be F / M / Other");
    if (c.allergyStatus !== undefined && !["", "none", "has", "unknown"].includes(c.allergyStatus)) err(ref, "newCase.allergyStatus must be none / has / unknown / \"\"");
    if (c.chronicity !== undefined && !["", "acute", "subacute", "chronic", "unknown"].includes(c.chronicity)) err(ref, "newCase.chronicity must be acute / subacute / chronic / unknown / \"\"");
    if (c.onsetApprox !== undefined && c.onsetApprox !== "" && !ONSET_RE.test(c.onsetApprox)) err(ref, "newCase.onsetApprox format (2026, 2026-09, 2026-09-15, unknown, congenital, P3M)");
    if (c.birthYear !== undefined && c.birthYear !== "" && !(Number.isInteger(c.birthYear) && c.birthYear >= 1900 && c.birthYear <= new Date().getFullYear())) err(ref, "newCase.birthYear must be a 4-digit number");
    if (c.caseTitle !== undefined && /[㐀-鿿]/.test(c.caseTitle)) err(ref, "newCase.caseTitle must be English only");
    for (const k of LISTS) if (c[k] !== undefined) {
      if (!Array.isArray(c[k])) err(ref, `newCase.${k} must be an array`);
      else for (const x of c[k]) if (typeof x !== "string" || !x.trim() || /[、,，\r\n]/.test(x)) err(ref, `newCase.${k}: each item one line, no 、 , ，`);
    }
    if (isNew) {
      if (!c.caseTitle) err(ref, "new patient needs newCase.caseTitle");
      if (JSON.stringify(c.safetyFlags || []) !== JSON.stringify(flags)) err(ref, "new patient: newCase.safetyFlags must equal item safetyFlags");
    }
    for (const k of Object.keys(c)) { const v = typeof c[k] === "string" ? c[k] : JSON.stringify(c[k]); if (BILLING.test(v)) err(ref, `newCase.${k} contains a billing code (CPT)`); if (REMARK.test(v)) err(ref, `newCase.${k} contains a translator / review remark: move it to Import_Review.md`); }
    scanPHI(ref, "newCase", c);
  }
}
for (const w of warns) console.log("warn  " + w);
for (const e of errors) console.log("ERROR " + e);
const n = (doc.items || []).length, nNew = (doc.items || []).filter((x) => x && x.patientCode === "").length;
console.log(`${errors.length ? "FAIL" : "PASS"}: ${n} items (${n - nNew} existing, ${nNew} new), ${errors.length} errors, ${warns.length} warnings`);
process.exit(errors.length ? 1 : 0);
