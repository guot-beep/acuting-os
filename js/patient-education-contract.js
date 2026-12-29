/**
 * 病人衛教(P08 / R4)的判定:臨床狀態、觸發、紅旗、語言、內容指紋、複審日。說明:docs/PATIENT_EDUCATION_CONTRACT.md
 * 結帳畫面與 scripts/patient-education-contract.js(模組檢查、核准檢查、外部 AI)共用這一份,不另抄。純函式,不讀寫病例。
 * 外部 AI 的函式刻意不在這裡,正式站載入的檔案裡沒有它們。
 */
(function (global) {
"use strict";

const CONTRACT = "acuting-patient-education-v1";
const TIERS = ["emergency", "same_day", "routine_follow_up"];
/** red_flag_registry.json 的 tier → 衛教 tier。沒有 tier 的 legacy 紅旗 = 未分級,不猜。 */
const REGISTRY_TIER = { emergency_referral: "emergency", urgent_referral: "same_day", routine_referral: "routine_follow_up" };
/** 臨床狀態帳認得的安全 key。疾病一律用既有 cond.*,不另造 safety.*。 */
const NEW_SAFETY_KEYS = ["safety.active_heavy_bleeding", "safety.post_exertional_malaise",
  "safety.hormone_sensitive_malignancy", "safety.potassium_restriction_ordered"];
const EXISTING_SAFETY_KEYS = ["safety.anticoagulant", "safety.antiplatelet", "safety.active_chemotherapy", "safety.active_radiation",
  "safety.immunosuppressed", "safety.pregnancy", "safety.bleeding_tendency", "safety.pacemaker", "safety.diabetes"];
/** blueprint 提過、但裁定不收的 token → 改用什麼。 */
const REJECTED_SAFETY_KEYS = {
  "safety.peripheral_neuropathy": "cond.peripheral_neuropathy / cond.diabetic_neuropathy / cond.cipn + functional.thermalSensation",
  "safety.peripheral_arterial_disease": "cond.peripheral_arterial_disease",
  "safety.eating_disorder_history": "cond.eating_disorder(state: history 也算)",
  "safety.fall_risk": "functional.fallRisk",
  "safety.ckd_potassium_restriction": "safety.potassium_restriction_ordered(有醫囑才算,不從 CKD 推)",
};
/** 「沒有」只在當次就診有效的 key:下次沒再問,就回到 unknown。 */
const PER_VISIT_KEYS = new Set(["safety.pregnancy", "safety.active_heavy_bleeding"]);
const STATES = ["known_present", "known_absent", "history", "not_applicable", "unknown"];

const isObj = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const text = (v) => (typeof v === "string" ? v.trim() : "");
function isDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text(v))) return false;
  const d = new Date(`${text(v)}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text(v);
}

// ---------------------------------------------------------------------------
// 臨床狀態(契約 §4)
/** 帳上有一列「不是明確沒有」、key 又不認得(safety.anticoagulant_use、抗凝血劑):它可能就是在講這個項目,
 *  所以任何 safety.* 都不能在這時候判成「沒有」。先請醫師把那一列改成標準 key。(C8 的收緊版) */
function hasUnreadableRisk(entries, key) {
  const norm = (v) => text(v).toLowerCase();
  if (!norm(key).startsWith("safety.")) return false;
  const known = new Set([...EXISTING_SAFETY_KEYS, ...NEW_SAFETY_KEYS, ...Object.keys(REJECTED_SAFETY_KEYS)]);
  return (Array.isArray(entries) ? entries : []).some((e) => isObj(e) && (e.source === "recorded" || !text(e.source))
    && !["known_absent", "not_applicable"].includes(norm(e.state)) && !known.has(norm(e.key)) && !/^(cond|functional)\./.test(norm(e.key)));
}
/**
 * 一個 key 在這次就診的有效狀態。
 * 不對稱是刻意的:過期只會削弱「沒有」,不會削弱「有」。
 */
function resolveClinicalState(entries, key, { visitId, evaluationDate } = {}) {
  const out = (state, reason) => (["known_absent", "not_applicable"].includes(state) && hasUnreadableRisk(entries, key)
    ? { key, state: "unknown", blocks: true, reason: "unrecognized_key_present" } : { key, state, blocks: state === "known_present" || state === "history" || state === "unknown", reason });
  if (!isDate(evaluationDate)) return out("unknown", "evaluation_date_invalid");
  const mine = (Array.isArray(entries) ? entries : []).filter((e) => isObj(e) && text(e.key).toLowerCase() === text(key).toLowerCase() && e.source === "recorded");
  if (!mine.length) return out("unknown", "never_recorded");
  const bad = mine.some((e) => !isDate(e.asOf) || !STATES.includes(e.state));
  const dated = mine.filter((e) => isDate(e.asOf) && STATES.includes(e.state) && e.asOf <= evaluationDate)
    .sort((a, b) => (a.asOf < b.asOf ? -1 : a.asOf > b.asOf ? 1 : 0));
  if (bad || !dated.length) return out(dated.some((e) => e.state === "known_present") ? "known_present" : "unknown", "malformed_entry");

  // 依日期重放。解除「有」一定要有確認人與理由,否則「有」繼續有效。
  let current = null;
  for (const asOf of [...new Set(dated.map((e) => e.asOf))]) {
    const day = dated.filter((e) => e.asOf === asOf);
    if (new Set(day.map((e) => e.state)).size > 1) {
      current = { state: day.some((e) => e.state === "known_present") ? "known_present" : "unknown", why: "same_day_conflict" };
      continue;
    }
    const e = day[day.length - 1];
    const releasing = current && current.state === "known_present" && e.state !== "known_present";
    if (releasing && !(text(e.confirmedBy) && text(e.reason))) { current = { ...current, why: "release_without_confirmation" }; continue; }
    current = { state: e.state, visitId: e.visitId, why: releasing ? "released" : "latest_recorded" };
  }
  if (current.state === "known_absent" && PER_VISIT_KEYS.has(key) && (!visitId || current.visitId !== visitId)) {
    return out("unknown", "absent_not_reconfirmed_this_visit");
  }
  return out(current.state, current.why);
}

/** 溫覺看「要敷的那個部位」;沒問過那個部位就是 unknown。 */
function resolveThermalSensation(profile, site) {
  const rows = isObj(profile) && Array.isArray(profile.thermalSensation) ? profile.thermalSensation.filter((r) => isObj(r) && r.site === site) : [];
  if (rows.some((r) => r.state === "impaired")) return "impaired";
  return rows.length && rows.every((r) => r.state === "intact") ? "intact" : "unknown";
}

/** 功能狀態只有「確認沒問題」才放行:沒問、問了不知道、有限制,都擋住需要它的那一條。 */
const FUNCTIONAL_CLEAR = { mobilitySupport: "independent", visionFormat: "standard", handDexterity: "intact", fallRisk: "absent" };
/**
 * action.requires 裡的一個 key 現在擋不擋。畫面只問這一支,不自己分辨 safety / cond / functional。
 * ctx = { clinicalStates, functionalStatus, visitId, evaluationDate, targetSite }
 */
function resolveRequirement(key, ctx = {}) {
  if (/^(safety|cond)\./.test(String(key))) return resolveClinicalState(ctx.clinicalStates, key, ctx);
  const field = String(key).replace(/^functional\./, "");
  if (key === "functional.thermalSensation") {
    const state = resolveThermalSensation(ctx.functionalStatus, ctx.targetSite);
    return { key, state, blocks: state !== "intact", reason: state === "unknown" ? "site_not_asked" : "recorded" };
  }
  if (!Object.prototype.hasOwnProperty.call(FUNCTIONAL_CLEAR, field)) return { key, state: "unknown", blocks: true, reason: "requirement_unknown" };
  const state = text(isObj(ctx.functionalStatus) ? ctx.functionalStatus[field] : "") || "unknown";
  return { key, state, blocks: state !== FUNCTIONAL_CLEAR[field], reason: state === "unknown" ? "never_recorded" : "recorded" };
}

// ---------------------------------------------------------------------------
// 觸發(契約 §5;D39)
const TRIGGER_FIELDS = ["tcmPatternSelections", "westernConditionLinks", "easternDiseaseLinks", "symptomLinks"];
const TRIGGER_ID = /^(cond|sym|pattern|tdis)\.[a-z0-9_]+$/;
/** 只讀 SOAP 的結構化連結欄。學習層、自由文字、帶非 recorded 來源的項目一律不看;候選永遠要醫師勾選。 */
function collectTriggers(note) {
  const ids = new Set();
  for (const f of TRIGGER_FIELDS) {
    for (const v of (isObj(note) && Array.isArray(note[f]) ? note[f] : [])) {
      if (isObj(v) && v.source && v.source !== "recorded") continue;
      const id = isObj(v) ? v.patternId || v.id : v;
      if (typeof id === "string" && TRIGGER_ID.test(id)) ids.add(id);
    }
  }
  return { candidateIds: [...ids], requiresClinicianConfirmation: true };
}

// ---------------------------------------------------------------------------
// 紅旗(契約 §3;DEC_05)
/** screen = { status: "done" | "not_done", flags: [...] }。「沒問」與「問了沒有」是兩件事。 */
function assessRedFlags(screen) {
  const r = { tier: "none", lifestyleAllowed: false, manualConfirmationRequired: false, faults: [] };
  const fault = (code) => { if (!r.faults.includes(code)) r.faults.push(code); r.manualConfirmationRequired = true; };
  if (!isObj(screen)) { fault("RED_FLAG_SCREEN_MISSING"); return r; }
  if (screen.status !== "done") fault("RED_FLAG_SCREEN_NOT_DONE");
  const flags = Array.isArray(screen.flags) ? screen.flags : null;
  if (!flags) fault("RED_FLAG_LIST_MALFORMED");
  // 單一物件誤傳成非陣列時,裡面的急症等級仍要讀到。
  const seen = new Map();
  for (const f of flags || (isObj(screen.flags) ? [screen.flags] : [])) {
    if (!isObj(f)) { fault("RED_FLAG_ENTRY_MALFORMED"); if (r.tier === "none") r.tier = "unclassified"; continue; }
    const level = text(f.escalation_level).toLowerCase();
    const id = text(f.red_flag_id);
    if (!id) fault("RED_FLAG_ID_MISSING");
    if (!TIERS.includes(level)) { fault("RED_FLAG_LEVEL_UNKNOWN"); if (r.tier === "none" || r.tier === "routine_follow_up") r.tier = "unclassified"; continue; }
    if (id && seen.has(id) && seen.get(id) !== level) fault("RED_FLAG_LEVEL_CONFLICT");
    if (id) seen.set(id, level);
    if (level === "emergency") r.tier = "emergency";
    else if (level === "same_day" && r.tier !== "emergency") r.tier = "same_day";
    else if (r.tier === "none") r.tier = "routine_follow_up";
  }
  r.lifestyleAllowed = !r.manualConfirmationRequired && (r.tier === "none" || r.tier === "routine_follow_up");
  return r;
}

// ---------------------------------------------------------------------------
// 給病人的文字(契約 §2)
const CJK = /[㐀-鿿]/;
/** 8 個語言。en、zh-Hant 是模組本文(_en / _zh);其餘 6 個放 translations,沒經合格譯者審過就不能給病人。 */
const BASE_LOCALES = { en: "en", "zh-Hant": "zh" };
const EXTRA_LOCALES = ["zh-Hans", "ko", "ru", "ja", "es", "vi"];
const INTERNAL_ID = /\b(pattern|cond|tdis|safety|modality|metric|avs|herb|formula|point|pair|note|case|sym|drug|rf|edu|functional|soap|exam|drugclass|drugtarget|handoff|exposure|expevt|adverse_event|supp|ear|tung)\.[a-z0-9_]|\bex\.[a-z]{1,3}\d/i;

/** 同步 SHA-256(契約的 sourceHash 是同步的,瀏覽器內建的是非同步)。測試跟 Node 的 crypto 比對。 */
function sha256Hex(input) {
  const bytes = [...new TextEncoder().encode(input)];
  const bitLength = bytes.length * 8;
  const primes = [];
  for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
  const frac = (x) => ((x - Math.floor(x)) * 0x100000000) >>> 0;
  const K = primes.map((p) => frac(Math.cbrt(p)));
  const H = primes.slice(0, 8).map((p) => frac(Math.sqrt(p)));
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(Math.floor(bitLength / 2 ** (i * 8)) & 255);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < bytes.length; off += 64) {
    const w = [];
    for (let i = 0; i < 16; i++) w[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      w[i] = (w[i - 16] + (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10))) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((x, i) => { H[i] = (H[i] + x) | 0; });
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}

/** 病人看得到的全部文字,攤平成 { key: text }。翻譯要逐 key 對齊,少一條就不能交付。 */
function patientStrings(m, lang) {
  const out = { title: m["title_" + lang], teach_back: m["teach_back_" + lang] };
  (Array.isArray(m.actions) ? m.actions : []).forEach((a) => { if (isObj(a)) out["action:" + a.action_id] = a["instruction_" + lang]; });
  for (const k of ["defined_red_flags", "contraindications", "stop_conditions"]) {
    (Array.isArray(m[k]) ? m[k] : []).forEach((c, i) => { if (isObj(c)) out[k + ":" + i] = c["text_" + lang]; });
  }
  return out;
}
/** 英文本文的指紋。英文改過,舊翻譯就自動失效。 */
function sourceHash(m) {
  return sha256Hex(JSON.stringify(patientStrings(m, "en"))).slice(0, 16);
}
/** 這個模組能不能用這個語言交給病人。不行就說原因,絕不默默改印英文。 */
function localeDeliverable(m, locale) {
  const no = (reason) => ({ ok: false, reason });
  if (!isObj(m) || m.review_status !== "approved") return no("MODULE_NOT_APPROVED");
  if (Object.prototype.hasOwnProperty.call(BASE_LOCALES, locale)) {
    return Object.values(patientStrings(m, BASE_LOCALES[locale])).every(text) ? { ok: true, strings: patientStrings(m, BASE_LOCALES[locale]) } : no("TEXT_MISSING");
  }
  if (!EXTRA_LOCALES.includes(locale)) return no("LOCALE_UNKNOWN");
  const t = isObj(m.translations) ? m.translations[locale] : null;
  if (!isObj(t)) return no("TRANSLATION_MISSING");
  if (t.status !== "clinically_reviewed" || !text(t.reviewed_by) || !isDate(t.reviewed_at)) return no("TRANSLATION_NOT_REVIEWED");
  if (t.source_hash !== sourceHash(m)) return no("TRANSLATION_OUTDATED");
  const strings = isObj(t.strings) ? t.strings : {};
  const want = Object.keys(patientStrings(m, "en"));
  if (!want.every((k) => text(strings[k]))) return no("TRANSLATION_INCOMPLETE");
  if (Object.keys(strings).some((k) => !want.includes(k))) return no("TRANSLATION_UNEXPECTED_KEY");   // 多出來的 key 沒有英文可以對,審的人看不到
  if (want.some((k) => INTERNAL_ID.test(strings[k]))) return no("TEXT_HAS_INTERNAL_ID");
  return { ok: true, strings };
}

/** 核准綁的是內容:除了審核狀態與翻譯,改一個字就要重新核准。欄位順序不算。 */
function contentHash(m) {
  const { review_status, review_due_at, translations, ...content } = m;
  const stable = (x) => (Array.isArray(x) ? x.map(stable) : isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, stable(x[k])])) : x);
  return sha256Hex(JSON.stringify(stable(content)));
}

/** 新發的講義要在複審日當天或之前。沒有日期、日期寫壞,一律當成過期。已定稿的重印看 contentHash,不看這裡。 */
function isCurrent(m, date) {
  return isObj(m) && m.review_status === "approved" && isDate(m.review_due_at) && isDate(date) && date <= m.review_due_at;
}

const api = { CONTRACT, TIERS, REGISTRY_TIER, NEW_SAFETY_KEYS, EXISTING_SAFETY_KEYS, REJECTED_SAFETY_KEYS, PER_VISIT_KEYS, STATES, TRIGGER_FIELDS, TRIGGER_ID, CJK, INTERNAL_ID, BASE_LOCALES, EXTRA_LOCALES, isObj, text, isDate, sha256Hex, resolveClinicalState, resolveThermalSensation, resolveRequirement, collectTriggers, assessRedFlags, patientStrings, sourceHash, contentHash, localeDeliverable, isCurrent };
global.AcuTingEducationContract = api;
if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
