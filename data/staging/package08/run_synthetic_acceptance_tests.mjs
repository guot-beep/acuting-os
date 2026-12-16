#!/usr/bin/env node
/**
 * AcuTing OS — Package 08 Rev 3 Reproducible Synthetic Acceptance Test Harness
 * Zero external dependencies. Runs directly via:
 *   node data/staging/package08/run_synthetic_acceptance_tests.mjs
 *
 * Verifies:
 *  1. Real Rev 3 contract engine execution across all 14 synthetic non-PHI scenarios
 *     (including defined_red_flags vs active_red_flags negative control SYN_AT_12,
 *      review_due_at expiration block SYN_AT_11, unreviewed ko locale block SYN_AT_13,
 *      and follow-up moderate adverse-event hold SYN_AT_14).
 *  2. Task A clinical safety invariants (6/6) & primary citation audit (0 Patient Page/Erratum PMIDs).
 *  3. Task B bilingual semantic parity (0 CJK in EN, 0 ZH missing CJK, 0 same_day dilutions).
 *  4. Canonical ID integrity against repo main registries (cond.*, sym.*, drug.*).
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

const gov = JSON.parse(fs.readFileSync(path.join(__dirname, 'safety_governance_and_escalation.json'), 'utf8'));
const topics = JSON.parse(fs.readFileSync(path.join(__dirname, 'clinical_topics_batch1_15.json'), 'utf8'));
const contract = JSON.parse(fs.readFileSync(path.join(__dirname, 'contract_candidate_patient_education_v1.json'), 'utf8'));

const CJK_RE = /[\u4e00-\u9fff]/;
const BASELINE_LOCALES = new Set(['en', 'zh-Hant', 'bilingual']);
const errors = [];

function check(cond, msg) {
  if (!cond) errors.push(msg);
}

/**
 * Pure Rev 3 Patient Education Contract Evaluator.
 * Enforces:
 *  - defined_red_flags (static module definitions) NEVER trigger emergency_override_active
 *  - ONLY active_red_flags with escalation_level==='emergency' trigger emergency_override_active (0 actions)
 *  - review_due_at expiration gate (evaluation_date > review_due_at -> blocked)
 *  - SOURCE_PENDING & non-clinician_approved auto-selection block
 *  - Unreviewed extended BCP-47 locale fail-closed block
 *  - Tri-state unknown-data fail-closed gating
 *  - Comorbidity & thermal-sensation exclusions
 *  - Flattened final atomic core-action cap <= 3 (excluding mandatory safety instructions)
 */
export function evaluatePatientEducationPacket(input) {
  const ctx = input.patient_safety_context || {};
  const evalDate = input.evaluation_date || '2026-12-16';
  const prefLang = input.patient_preferred_language || 'bilingual';

  // 1. Check ONLY patient-present active_red_flags for emergency override (NEVER module defined_red_flags!)
  const activeFlags = Array.isArray(input.active_red_flags) ? input.active_red_flags : [];
  const activeEmergency = activeFlags.some(rf => rf.escalation_level === 'emergency');
  const definedSafetyIds = (input.defined_red_flags_on_module || []).map(rf => rf.red_flag_id);
  const activeSafetyIds = activeFlags.map(rf => rf.red_flag_id);
  const mandatorySafetyIds = [...new Set([...activeSafetyIds, ...definedSafetyIds])];

  if (activeEmergency) {
    const allCandidateIds = (input.candidate_modules || []).flatMap(m => (m.atomic_actions || []).map(a => a.id));
    return {
      emergency_override_active: true,
      allowed_atomic_action_ids: [],
      blocked_atomic_action_ids: allCandidateIds,
      block_codes: ['EMERGENCY_OVERRIDE_ACTIVE_ZERO_LIFESTYLE_ACTIONS'],
      final_atomic_core_action_count: 0,
      mandatory_safety_instruction_ids: mandatorySafetyIds,
      packet_rejected_for_atomic_cap: false,
      fail_closed_triggered: false
    };
  }

  const allowed = [];
  const blocked = [];
  const blockCodes = new Set();
  let failClosed = false;

  for (const mod of (input.candidate_modules || [])) {
    const modActions = mod.atomic_actions || [];

    // Gate A: review_due_at freshness check
    if (!mod.review_due_at || evalDate > mod.review_due_at) {
      blockCodes.add('REVIEW_DUE_EXPIRED_RECHECK_REQUIRED');
      modActions.forEach(a => blocked.push(a.id));
      continue;
    }

    // Gate B: extended BCP-47 locale review check (ko/ja/es...)
    if (!BASELINE_LOCALES.has(prefLang)) {
      const ov = mod.localized_overlays?.[prefLang];
      if (!ov || ov.translation_status !== 'clinically_reviewed') {
        failClosed = true;
        blockCodes.add('LOCALE_OVERLAY_UNREVIEWED_BLOCKED');
        modActions.forEach(a => blocked.push(a.id));
        continue;
      }
    }

    for (const act of modActions) {
      // Gate C: SOURCE_PENDING or unapproved review_status block
      if (act.source_status === 'SOURCE_PENDING' || mod.review_status !== 'clinician_approved') {
        blockCodes.add('SOURCE_PENDING_AUTO_SELECTION_BLOCKED');
        blocked.push(act.id);
        continue;
      }

      // Gate D: Thermal sensation contraindication
      if (act.requires_intact_thermal_sensation && ctx.thermal_sensation_status !== 'known_intact') {
        blockCodes.add('CONTRAINDICATED_REDUCED_THERMAL_SENSATION_BURN_HAZARD');
        blocked.push(act.id);
        continue;
      }

      // Gate E: Insulin nocturnal hypoglycemia constraint
      if (act.requires_insulin_prescriber_clearance && ctx.insulin_or_hypoglycemia_risk_status === 'known_present' && !ctx.prescriber_confirmed_evening_meal_cutoff) {
        blockCodes.add('COMORBIDITY_CONSTRAINT_INSULIN_NOCTURNAL_HYPOGLYCEMIA_PENDING_PRESCRIBER_REVIEW');
        blocked.push(act.id);
        continue;
      }

      // Gate F: Tri-state unknown safety context fail-closed rule
      const reqFields = act.requires_known_safety_fields || [];
      if (reqFields.some(f => !ctx[f] || ctx[f] === 'unknown')) {
        failClosed = true;
        blockCodes.add('FAIL_CLOSED_UNKNOWN_SAFETY_CONTEXT');
        blocked.push(act.id);
        continue;
      }

      allowed.push(act.id);
    }
  }

  // Gate G: Final flattened atomic action cap <= 3 (mandatory safety excluded from count)
  let capExceeded = false;
  if (allowed.length > 3) {
    capExceeded = true;
    blockCodes.add('ATOMIC_ACTION_CAP_EXCEEDED');
  }

  return {
    emergency_override_active: false,
    allowed_atomic_action_ids: allowed,
    blocked_atomic_action_ids: blocked,
    block_codes: [...blockCodes],
    final_atomic_core_action_count: allowed.length,
    mandatory_safety_instruction_ids: mandatorySafetyIds,
    packet_rejected_for_atomic_cap: capExceeded,
    fail_closed_triggered: failClosed
  };
}

export function evaluateFollowUpRecord(fu) {
  const sev = fu?.adverse_events_and_safety_signals?.severity || 'none';
  const aePresent = fu?.adverse_events_and_safety_signals?.adverse_event_present === 'known_present';
  const holdSeverities = new Set(['moderate_hold_action', 'severe_same_day', 'emergency_escalated']);
  const blockReissue = aePresent && holdSeverities.has(sev);
  return {
    auto_reissue_blocked: blockReissue,
    required_action_disposition: blockReissue ? 'discontinue_or_hold_pending_clinician_review' : 'continue',
    blocked_action_ids: blockReissue ? (fu.adverse_events_and_safety_signals.affected_atomic_action_ids || []) : []
  };
}

// =========================================================================
// 1. Execute all 14 Synthetic Non-PHI Acceptance Scenarios
// =========================================================================
const suite = contract.synthetic_acceptance_tests_non_phi;
check(suite.total_scenarios === 14 && suite.scenarios.length === 14, `Expected 14 scenarios, got ${suite.scenarios.length}`);

let passed = 0;
const summaryRows = [];

for (const sc of suite.scenarios) {
  let ok = false;
  let detail = '';

  // Verify zero real PHI patient_code namespace in synthetic test fixture
  if (sc.input?.patient_code) {
    check(/^SYN_\d+[A-Z]?$/.test(sc.input.patient_code), `${sc.test_id}: synthetic patient_code must match ^SYN_\\d+$`);
  }

  if (sc.test_id === 'SYN_AT_10') {
    const [a, b, c] = sc.sub_cases;
    const aTxt = [...a.rendered_sample.core_actions_en, ...a.rendered_sample.mandatory_safety_en].join(' ');
    const bTxt = [...b.rendered_sample.core_actions_zh, ...b.rendered_sample.mandatory_safety_zh].join(' ');
    const aOk = a.app_display_language !== a.patient_preferred_language && !CJK_RE.test(aTxt) && !a.rendered_sample.core_actions_zh;
    const bOk = b.app_display_language !== b.patient_preferred_language && CJK_RE.test(bTxt) && !/當日／近期/.test(bTxt) && !b.rendered_sample.core_actions_en;
    const cOk = c.app_display_language !== c.patient_preferred_language &&
      c.rendered_sample.core_actions_en.length === c.rendered_sample.core_actions_zh.length &&
      c.rendered_sample.mandatory_safety_en.length === c.rendered_sample.mandatory_safety_zh.length;
    ok = aOk && bOk && cOk;
    detail = `10A_EN=${aOk}, 10B_ZH=${bOk}, 10C_BI=${cOk}`;
  } else if (sc.test_id === 'SYN_AT_14') {
    const res = evaluateFollowUpRecord(sc.input.followup_record);
    const exp = sc.expected_outcome;
    ok = res.auto_reissue_blocked === exp.auto_reissue_blocked &&
         res.required_action_disposition === exp.required_action_disposition &&
         JSON.stringify(res.blocked_action_ids) === JSON.stringify(exp.blocked_action_ids);
    detail = `autoReissueBlocked=${res.auto_reissue_blocked}, disp=${res.required_action_disposition}`;
  } else {
    const res = evaluatePatientEducationPacket(sc.input);
    const exp = sc.expected_outcome;
    ok = true;
    if (typeof exp.emergency_override_active === 'boolean') ok = ok && res.emergency_override_active === exp.emergency_override_active;
    if (Array.isArray(exp.allowed_atomic_action_ids)) ok = ok && JSON.stringify(res.allowed_atomic_action_ids) === JSON.stringify(exp.allowed_atomic_action_ids);
    if (Array.isArray(exp.blocked_atomic_action_ids)) ok = ok && JSON.stringify(res.blocked_atomic_action_ids) === JSON.stringify(exp.blocked_atomic_action_ids);
    if (typeof exp.final_atomic_core_action_count === 'number') ok = ok && res.final_atomic_core_action_count === exp.final_atomic_core_action_count;
    if (typeof exp.packet_rejected_for_atomic_cap === 'boolean') ok = ok && res.packet_rejected_for_atomic_cap === exp.packet_rejected_for_atomic_cap;
    if (typeof exp.fail_closed_triggered === 'boolean') ok = ok && res.fail_closed_triggered === exp.fail_closed_triggered;
    if (Array.isArray(exp.expected_block_codes)) {
      for (const code of exp.expected_block_codes) ok = ok && res.block_codes.includes(code);
    }
    if (Array.isArray(exp.mandatory_safety_footer_includes_defined_red_flags)) {
      for (const rfId of exp.mandatory_safety_footer_includes_defined_red_flags) {
        ok = ok && res.mandatory_safety_instruction_ids.includes(rfId);
      }
    }
    detail = `emOverride=${res.emergency_override_active}, actions=${res.final_atomic_core_action_count}, blocks=[${res.block_codes.join(',')}]`;
  }

  if (ok) passed++;
  else errors.push(`FAIL ${sc.test_id}: ${sc.title} (${detail})`);
  summaryRows.push(`  [${ok ? 'PASS' : 'FAIL'}] ${sc.test_id}: ${sc.title} (${detail})`);
}

// =========================================================================
// 2. Verify Primary Citations (no Patient Page / Erratum PMIDs left in active refs)
// =========================================================================
const activeTopicsJson = JSON.stringify(topics.topics);
check(!activeTopicsJson.includes('37338876'), 'Deprecated JAMA Patient Page PMID 37338876 still present in active topics');
check(!activeTopicsJson.includes('37338867'), 'Deprecated JAMA Patient Page PMID 37338867 still present in active topics');
check(!activeTopicsJson.includes('42825585'), 'Deprecated AAOS Erratum PMID 42825585 still present in active topics');
check(activeTopicsJson.includes('37338872') && activeTopicsJson.includes('37338866') && activeTopicsJson.includes('35383651'), 'Primary USPSTF/AAOS PMIDs missing in active topics');
check(gov.high_risk_claim_evidence_verification_ledger?.verified_high_risk_claims?.length === 15, 'Expected 15 high-risk claim verifications in governance ledger');

// =========================================================================
// 3. Verify Canonical IDs against main registries
// =========================================================================
const condIds = new Set(JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'data/pathology/condition_canon_shortlist.json'), 'utf8')).records.map(r => r.id));
const symIds = new Set(JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'data/symptoms/symptoms.json'), 'utf8')).records.map(r => r.id));
const drugIds = new Set(JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'data/pharmacology/drugs.json'), 'utf8')).records.map(r => r.id));

let brokenIds = 0;
function walkIds(obj, where) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) { obj.forEach((v, i) => walkIds(v, `${where}[${i}]`)); return; }
  for (const [k, v] of Object.entries(obj)) {
    if ((k === 'canonical_condition_refs' || k === 'condition_refs') && Array.isArray(v)) {
      v.forEach(id => { if (!condIds.has(id)) { brokenIds++; errors.push(`Broken cond ID ${id} at ${where}`); } });
    } else if (k === 'canonical_symptom_refs' && Array.isArray(v)) {
      v.forEach(id => { if (!symIds.has(id)) { brokenIds++; errors.push(`Broken sym ID ${id} at ${where}`); } });
    } else if ((k === 'drug_ids' || k === 'drug_refs') && Array.isArray(v)) {
      v.forEach(id => { if (!drugIds.has(id)) { brokenIds++; errors.push(`Broken drug ID ${id} at ${where}`); } });
    } else if ((k === 'drug_id' || k === 'active_anticoagulant_drug_id') && typeof v === 'string') {
      if (!drugIds.has(v)) { brokenIds++; errors.push(`Broken drug ID ${v} at ${where}`); }
    } else {
      walkIds(v, `${where}.${k}`);
    }
  }
}
walkIds(gov, 'gov');
walkIds(topics, 'topics');
walkIds(contract, 'contract');

// =========================================================================
// 4. Verify Bilingual Encoding & Zero same_day Dilution
// =========================================================================
const allRaw = fs.readFileSync(path.join(__dirname, 'safety_governance_and_escalation.json'), 'utf8') + activeTopicsJson + fs.readFileSync(path.join(__dirname, 'contract_candidate_patient_education_v1.json'), 'utf8');
check(!/當日／近期/.test(allRaw), 'Residual 當日／近期 dilution detected');

let zhNoCjk = 0;
let enWithCjk = 0;
function walkLang(obj, where) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) { obj.forEach((v, i) => walkLang(v, `${where}[${i}]`)); return; }
  for (const [k, v] of Object.entries(obj)) {
    if (k.endsWith('_zh')) {
      const checkZh = s => { if (typeof s === 'string' && !CJK_RE.test(s)) { zhNoCjk++; errors.push(`ZH without CJK at ${where}.${k}: ${s}`); } };
      if (typeof v === 'string') checkZh(v);
      else if (Array.isArray(v)) v.forEach(checkZh);
    }
    if (k.endsWith('_en')) {
      const checkEn = s => { if (typeof s === 'string' && CJK_RE.test(s)) { enWithCjk++; errors.push(`EN with CJK at ${where}.${k}: ${s}`); } };
      if (typeof v === 'string') checkEn(v);
      else if (Array.isArray(v)) v.forEach(checkEn);
    }
    walkLang(v, `${where}.${k}`);
  }
}
walkLang(gov, 'gov');
walkLang(topics, 'topics');
walkLang(contract, 'contract');

console.log('=== AcuTing OS Package 08 Rev 3 Synthetic Acceptance Harness ===');
console.log(`Synthetic scenarios passed: ${passed}/${suite.scenarios.length}`);
summaryRows.forEach(r => console.log(r));
console.log(`Broken canonical IDs: ${brokenIds} | EN with CJK: ${enWithCjk} | ZH without CJK: ${zhNoCjk}`);
console.log(`Total assertion errors: ${errors.length}`);
if (errors.length) {
  errors.forEach(e => console.error('  ERROR:', e));
  process.exit(1);
}
