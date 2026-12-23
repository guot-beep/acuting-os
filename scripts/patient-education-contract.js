"use strict";
/**
 * patient-education-contract.js — 病人衛教(P08 / R4)介面契約的可執行版。說明:docs/PATIENT_EDUCATION_CONTRACT.md
 *
 * REVIEW_ONLY:沒有任何畫面或正式流程載入這支。Antigravity 交件前用 CLI 自檢;
 * Codex 之後接畫面時照抄這裡的判定,不另寫一套。純函式,不讀寫病例。
 *
 *   node scripts/patient-education-contract.js check <modules.json>
 *   (接受 { modules: [...] }、[...] 或 knowledge-patch 信封 { items: [{ record }] })
 */

const CONTRACT = "acuting-patient-education-v1";

const DOMAINS = ["diet", "exercise_and_mobility", "sleep", "posture_and_ergonomics", "home_self_care",
  "self_acupressure", "thermal_therapy_hot_cold", "practical_daily_tips"];
const EVIDENCE_LAYERS = ["modern_clinical_guideline", "evidence_informed", "traditional_tcm_lifestyle", "general_wellness", "clinical_safety"];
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
const FUNCTIONAL_KEYS = ["functional.mobilitySupport", "functional.visionFormat", "functional.handDexterity",
  "functional.fallRisk", "functional.thermalSensation"];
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
/**
 * 一個 key 在這次就診的有效狀態。
 * 不對稱是刻意的:過期只會削弱「沒有」,不會削弱「有」。
 */
function resolveClinicalState(entries, key, { visitId, evaluationDate } = {}) {
  const out = (state, reason) => ({ key, state, blocks: state === "known_present" || state === "history" || state === "unknown", reason });
  if (!isDate(evaluationDate)) return out("unknown", "evaluation_date_invalid");
  const mine = (Array.isArray(entries) ? entries : []).filter((e) => isObj(e) && e.key === key && e.source === "recorded");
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
// 模組檢查(契約 §2)
const CJK = /[㐀-鿿]/;
const INTERNAL_ID = /\b(pattern|cond|tdis|safety|modality|metric|avs|herb|formula|point|pair|note|case|sym|drug|rf|edu|functional)\.[a-z0-9_]/i;
const NAMED_SOURCES = require("./lib/knowledge-collections.js").NAMED_SOURCE_TYPES;

function checkPair(errs, at, en, zh) {
  if (!text(en) || !text(zh)) { errs.push(`${at}: 中英要成對`); return; }
  if (CJK.test(en)) errs.push(`${at}: 英文欄有中文`);
  if (!CJK.test(zh)) errs.push(`${at}: 中文欄沒有中文`);
  for (const s of [en, zh]) if (INTERNAL_ID.test(s)) errs.push(`${at}: 病人看得到的文字有內部代碼`);
}

/** known = 正典 id 的 Set;不給就不驗存在。 */
function checkModule(m, { known } = {}) {
  const errs = [];
  if (!isObj(m)) return ["模組不是物件"];
  if (!/^edu\.[a-z0-9_]+$/.test(text(m.id))) errs.push("id 要是 edu.<topic>");
  checkPair(errs, "title", m.title_en, m.title_zh);
  if (m.review_status !== "draft") errs.push('review_status 交件時只能是 "draft"');
  if (m.auto_selectable !== false) errs.push("auto_selectable 必須是 false");
  if (!["never", "allowed"].includes(m.external_image)) errs.push('external_image 要寫 "never" 或 "allowed"');

  const refs = m.trigger_refs;
  if (!Array.isArray(refs) || !refs.length) errs.push("trigger_refs 要有至少一個正典 id");
  else for (const id of refs) {
    if (typeof id !== "string" || !TRIGGER_ID.test(id)) errs.push(`trigger_refs: 不是正典 id:${String(id).slice(0, 40)}`);
    else if (known && !known.has(id)) errs.push(`trigger_refs: 正典查無 ${id}`);
  }

  const actionIds = new Set();
  if (!Array.isArray(m.actions) || !m.actions.length) errs.push("actions 要有至少一條");
  else m.actions.forEach((a, i) => {
    const at = `actions[${i}]`;
    if (!isObj(a)) { errs.push(`${at}: 不是物件`); return; }
    if (!text(a.action_id).startsWith(`${text(m.id)}.`)) errs.push(`${at}: action_id 要以模組 id 開頭`);
    if (actionIds.has(a.action_id)) errs.push(`${at}: action_id 重複`);
    actionIds.add(a.action_id);
    if (!DOMAINS.includes(a.domain)) errs.push(`${at}: domain 不認得`);
    if (!EVIDENCE_LAYERS.includes(a.evidence_layer)) errs.push(`${at}: evidence_layer 不認得`);
    checkPair(errs, `${at}.instruction`, a.instruction_en, a.instruction_zh);
    if (!Array.isArray(a.requires)) errs.push(`${at}: requires 要是陣列(沒有條件就 [])`);
    else for (const k of a.requires) {
      if (REJECTED_SAFETY_KEYS[k]) errs.push(`${at}: ${k} 不收,改用 ${REJECTED_SAFETY_KEYS[k]}`);
      else if (/^cond\./.test(k)) { if (known && !known.has(k)) errs.push(`${at}: requires 查無 ${k}`); }
      else if (![...NEW_SAFETY_KEYS, ...EXISTING_SAFETY_KEYS, ...FUNCTIONAL_KEYS].includes(k)) errs.push(`${at}: requires 不認得 ${String(k).slice(0, 40)}`);
    }
    if (a.domain === "thermal_therapy_hot_cold") {
      if (!text(a.target_site)) errs.push(`${at}: 冷熱敷要寫 target_site`);
      if (!(a.requires || []).includes("functional.thermalSensation")) errs.push(`${at}: 冷熱敷 requires 要有 functional.thermalSensation`);
    }
    if (a.domain === "self_acupressure" && !(a.requires || []).includes("safety.pregnancy")) errs.push(`${at}: 自我按壓 requires 要有 safety.pregnancy`);
  });

  if (!Array.isArray(m.defined_red_flags) || !m.defined_red_flags.length) errs.push("defined_red_flags 要有至少一條");
  else {
    m.defined_red_flags.forEach((f, i) => {
      if (!TIERS.includes(isObj(f) ? f.tier : "")) errs.push(`defined_red_flags[${i}]: tier 不認得`);
      checkPair(errs, `defined_red_flags[${i}]`, isObj(f) ? f.text_en : "", isObj(f) ? f.text_zh : "");
    });
    if (!m.defined_red_flags.some((f) => isObj(f) && f.tier === "emergency")) errs.push("defined_red_flags 至少一條 emergency");
  }
  for (const k of ["contraindications", "stop_conditions"]) {
    if (!Array.isArray(m[k]) || !m[k].length) errs.push(`${k} 要是非空陣列 [{text_en,text_zh}]`);
    else m[k].forEach((c, i) => checkPair(errs, `${k}[${i}]`, isObj(c) ? c.text_en : "", isObj(c) ? c.text_zh : ""));
  }
  checkPair(errs, "teach_back", m.teach_back_en, m.teach_back_zh);
  if (!Array.isArray(m.sources) || !m.sources.length) errs.push("sources 必填");
  else m.sources.forEach((s, i) => { if (!isObj(s) || !NAMED_SOURCES.has(s.type) || !text(s.id) || !text(s.locator)) errs.push(`sources[${i}]: type/id/locator 不齊或不是具名來源`); });
  return errs;
}

// ---------------------------------------------------------------------------
// 外部 AI 插圖(契約 §6)
const PROMPT_INPUT_KEYS = ["module", "preset", "foodObjects", "evaluationDate", "redFlags"];
const PRESETS = { mobile_9x16: "9:16", a4_print: "A4 portrait", senior_large_print: "A4 portrait", pocket_card_4x6: "4:6" };
/**
 * 回傳 { ok, prompt } 或 { ok:false, reasons }。結構上收不到病例:多一個 key 就拒絕。
 * prompt 只由模組裡審過的場景句與食物清單組成 —— 沒有任何自由輸入。
 */
function buildIllustrationPrompt(input) {
  const reasons = [];
  if (!isObj(input)) return { ok: false, reasons: ["INPUT_MISSING"] };
  for (const k of Object.keys(input)) if (!PROMPT_INPUT_KEYS.includes(k)) reasons.push(`UNEXPECTED_INPUT:${k}`);
  const m = isObj(input.module) ? input.module : {};
  if (!Object.prototype.hasOwnProperty.call(PRESETS, String(input.preset))) reasons.push("PRESET_UNKNOWN");
  if (m.external_image !== "allowed") reasons.push("MODULE_EXTERNAL_IMAGE_NOT_ALLOWED");
  if (m.review_status !== "approved") reasons.push("MODULE_NOT_APPROVED");
  if (!isDate(input.evaluationDate) || !isDate(m.review_due_at) || input.evaluationDate > m.review_due_at) reasons.push("MODULE_REVIEW_EXPIRED_OR_UNDATED");
  if (!isObj(input.redFlags) || input.redFlags.lifestyleAllowed !== true) reasons.push("RED_FLAG_GATE_CLOSED");
  const scene = text(m.illustration_scene_en);
  if (!scene || scene.length > 400) reasons.push("SCENE_MISSING_OR_TOO_LONG");
  const allowedFoods = Array.isArray(m.food_objects_en) ? m.food_objects_en : [];
  const foods = input.foodObjects === undefined ? [] : input.foodObjects;
  if (!Array.isArray(foods) || foods.length > 3 || foods.some((f) => !allowedFoods.includes(f))) reasons.push("FOOD_NOT_IN_REVIEWED_LIST");
  const body = [scene, ...(Array.isArray(foods) ? foods.map(String) : [])].join(" ");
  if (CJK.test(body) || INTERNAL_ID.test(body) || /\d/.test(body) || /\b(patient|diagnos|SOAP|ICD|CPT|years? old)/i.test(body)) reasons.push("SCENE_HAS_DISALLOWED_CONTENT");
  if (reasons.length) return { ok: false, reasons };
  return { ok: true, prompt: `Flat health-education illustration, ${PRESETS[input.preset]}, plain off-white background. ${scene}`
    + `${foods.length ? ` Show: ${foods.join(", ")}.` : ""} No text, letters, numbers, logos, needles or medicine containers.` };
}

module.exports = { CONTRACT, DOMAINS, EVIDENCE_LAYERS, TIERS, REGISTRY_TIER, NEW_SAFETY_KEYS, EXISTING_SAFETY_KEYS, REJECTED_SAFETY_KEYS,
  FUNCTIONAL_KEYS, PER_VISIT_KEYS, STATES, TRIGGER_FIELDS, resolveClinicalState, resolveThermalSensation, collectTriggers, assessRedFlags,
  checkModule, buildIllustrationPrompt };

// ---------------------------------------------------------------------------
if (require.main === module) {
  const fs = require("fs");
  const path = require("path");
  const [cmd, file] = process.argv.slice(2);
  if (cmd !== "check" || !file) { console.error("用法: node scripts/patient-education-contract.js check <modules.json>"); process.exit(2); }
  const { COLLECTIONS } = require("./lib/knowledge-collections.js");
  const known = new Set();
  for (const c of ["conditions", "symptoms", "patterns", "tcm_diseases"]) {
    const j = JSON.parse(fs.readFileSync(path.join(__dirname, "..", COLLECTIONS[c].file), "utf8"));
    for (const r of j[COLLECTIONS[c].key]) if (r.review_status !== "deprecated") known.add(r.id);
  }
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  const mods = Array.isArray(j) ? j : j.modules || (j.items || []).map((i) => i.record);
  if (!mods.length) { console.error("FAIL — 讀到 0 個模組"); process.exit(1); }
  const ids = new Set();
  let bad = 0;
  for (const m of mods) {
    const errs = checkModule(m, { known });
    const id = (m && (m.id || m.record_id)) || "(沒有 id)";
    if (ids.has(id)) errs.push("id 重複");
    ids.add(id);
    if (errs.length) { bad++; console.log(`FAIL ${id}\n  - ${errs.join("\n  - ")}`); }
  }
  console.log(`${bad ? "FAIL" : "PASS"} — ${mods.length - bad}/${mods.length} 個模組符合 ${CONTRACT}(格式符合不等於醫學內容核准)`);
  process.exit(bad ? 1 : 0);
}
