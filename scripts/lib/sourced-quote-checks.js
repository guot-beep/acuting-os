"use strict";
// D38 第 1 期:檢查卡(exam.*)與紅旗組合(rfp.*)共用的來源檢查。
// 兩支閘門(validate-exam-standard.js / validate-red-flag-patterns.js)呼叫同一份規則,不各抄一份。

const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..", "..");

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

// 分級只能在 tier_basis 的原文引句本身寫了時效字眼時才准填 —— 不准由系統或作者自己推。
const TIER_WORDS = {
  emergency_referral: /\bimmediately\b|\bemergenc|\b911\b/i,
  urgent_referral: /\burgent|\bwithin \d+ (hours?|days?)\b|\bpromptly\b|\bright away\b/i,
  routine_referral: /\bMRI\b|\bimaging\b|\bultrasound\b|\bx-ray|\brefer|\bevaluat|\bconsult|\bsurgery\b|\bdoctor\b/i,
  monitor: /\bmonitor|\bfollow-up\b|\bobserv/i,
};

const FORBIDDEN_ZH = /確診|診斷為/;

function wordCount(s) { return String(s || "").trim().split(/\s+/).filter(Boolean).length; }

function checkSourcesTable(sources, where, fail) {
  for (const [id, s] of Object.entries(sources || {})) {
    if (!/^https:\/\//.test(String(s.url || ""))) fail(`${where} sources.${id}: url 必須是 https`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s.retrieved_at || ""))) fail(`${where} sources.${id}: retrieved_at 必須是 YYYY-MM-DD`);
    if (!s.org || !s.title) fail(`${where} sources.${id}: 缺 org 或 title`);
  }
}

function checkQuoteRef(ref, sources, where, fail) {
  if (!ref || typeof ref !== "object") return fail(`${where}: 來源條目不是物件`);
  if (!sources[ref.source]) fail(`${where}: 來源 ${ref.source} 不在 sources 表`);
  const q = String(ref.quote_en || "").trim();
  if (!q) fail(`${where}: quote_en 是空的(要逐字引句)`);
  else if (wordCount(q) > 60) fail(`${where}: quote_en ${wordCount(q)} 字,超過 60 字上限(短引句,不轉載)`);
}

function checkTier(tier, basis, vocab, sources, where, fail, { required = false } = {}) {
  if (tier === null || tier === undefined || tier === "") {
    if (required) fail(`${where}: 缺 tier`);
    if (basis) fail(`${where}: 沒有 tier 卻有 tier_basis —— 兩者要一起有或一起沒有`);
    return false;
  }
  if (!Object.prototype.hasOwnProperty.call(vocab, tier)) { fail(`${where}: tier「${tier}」不在詞彙內`); return false; }
  if (!basis) { fail(`${where}: tier ${tier} 沒有 tier_basis(分級一定要有來源原句)`); return false; }
  checkQuoteRef(basis, sources, `${where}.tier_basis`, fail);
  const re = TIER_WORDS[tier];
  if (re && !re.test(String(basis.quote_en || ""))) fail(`${where}: tier ${tier} 的依據引句裡沒有對應的時效字眼(${re}) —— 分級不准自己推`);
  return true;
}

function scanZh(obj, where, fail, trail = "") {
  if (Array.isArray(obj)) return obj.forEach((v, i) => scanZh(v, where, fail, `${trail}[${i}]`));
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      if (/_zh$/.test(k)) {
        const vals = Array.isArray(v) ? v : [v];
        for (const s of vals) if (typeof s === "string" && FORBIDDEN_ZH.test(s)) fail(`${where}${trail}.${k}: 出現「確診/診斷為」—— 陽性不是診斷`);
      }
      scanZh(v, where, fail, `${trail}.${k}`);
    }
  }
}

function conditionIndex() {
  const c = readJson("data/pathology/condition_canon_shortlist.json");
  const m = new Map();
  for (const r of c.records || []) m.set(r.id, r);
  return m;
}
function symptomIndex() {
  const s = readJson("data/symptoms/symptoms.json");
  const m = new Map();
  for (const r of s.records || []) m.set(r.id, r);
  return m;
}
const isRetired = (r) => !r || r.deprecated === true || r.status === "deprecated" || r.review_status === "deprecated" || !!r.replaced_by;

module.exports = { ROOT, readJson, TIER_WORDS, FORBIDDEN_ZH, wordCount, checkSourcesTable, checkQuoteRef, checkTier, scanZh, conditionIndex, symptomIndex, isRetired };
