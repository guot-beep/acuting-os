#!/usr/bin/env node
/**
 * AcuTing OS — Package 08 Rev 7 Hardened Synthetic Acceptance Test Harness
 * Zero external dependencies. Runs directly via:
 *   node data/staging/package08/run_synthetic_acceptance_tests.mjs
 *
 * Rev 7 Critical Safety Upgrade (SOL Independent Review 2026-12-21):
 *  - Separates red_flag_id validity from escalation severity preservation in normalizeRedFlagList:
 *    an active_red_flags object declaring escalation_level === 'emergency' with missing, empty,
 *    whitespace, or non-string red_flag_id STILL triggers Gate 0 emergency_override_active=true
 *    and safety_triage_output.emitted=true (tier='emergency'), halts lifestyle_packet_output,
 *    requires manual clinical confirmation, records MALFORMED_RED_FLAG_ENTRY_DETECTED +
 *    ACTIVE_EMERGENCY_MISSING_RED_FLAG_ID_MANUAL_CONFIRMATION_REQUIRED, and NEVER fabricates a
 *    synthetic red_flag_id or allows a concurrent same_day entry to downgrade tier.
 *  - Detects same red_flag_id appearing with conflicting escalation levels (highest tier wins;
 *    emergency NEVER masked by same_day; records CONFLICTING_RED_FLAG_ESCALATION_LEVEL_DETECTED).
 *  - Confirms defined_red_flags_on_module (even with emergency or missing ID) NEVER triggers an
 *    active patient emergency alarm.
 *  - Preserves all 30 prior scenarios (14 Rev 3 + 8 Rev 4 + 3 Rev 5 + 5 Rev 6) and adds 9 Rev 7
 *    negative/boundary controls (39/39 total).
 *  - Audits all 15 topics / 45 tiered red flags (patient_facing vs clinician_rationale separation,
 *    bilingual parity) and asserts every SOURCE_PENDING subdomain explicitly sets auto_selectable=false.
 *  - Verifies master_manifest.json synchronization (version, test count, base SHA, file SHA-256).
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

const CJK_RE = /[\u4e00-\u9fff]/;
const BASELINE_LOCALES = new Set(['en', 'zh-Hant', 'bilingual']);
const APPROVED_SOURCE_STATUS_ALLOWLIST = new Set([
  'VERIFIED',
  'verified_primary_source',
  'verified_regulatory_label',
  'verified_clinical_guideline'
]);
const VALID_ESCALATION_LEVELS = new Set(['emergency', 'same_day', 'routine_follow_up']);

const TRISTATE_FIELD_ENUMS = {
  medication_history_status: new Set(['known_complete', 'known_partial', 'unknown']),
  critical_comorbidity_status: new Set(['known_present', 'known_absent', 'unknown']),
  thermal_sensation_status: new Set(['known_intact', 'known_reduced', 'known_reduced_or_absent', 'unknown']),
  insulin_or_hypoglycemia_risk_status: new Set(['known_present', 'known_absent', 'unknown']),
  pregnancy_status: new Set(['known_present', 'known_absent', 'unknown']),
  anticoagulant_status: new Set(['known_absent', 'known_warfarin', 'known_doac', 'known_heparin', 'known_antiplatelet', 'unknown']),
  chemotherapy_or_neutropenia_status: new Set(['known_present', 'known_absent', 'unknown'])
};

const VALID_FOLLOWUP_AE_ENUM = new Set(['known_present', 'known_absent', 'unknown']);
const VALID_FOLLOWUP_SEVERITY_ENUM = new Set(['none', 'mild_monitor', 'moderate_hold_action', 'severe_same_day', 'emergency_escalated', 'unknown']);

function isPlainObject(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

export function isValidIsoDate(val) {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
}

/**
 * Normalizes a red-flag list while STRICTLY separating ID validity from escalation severity.
 * For role === 'active':
 *   - Plain object with missing/empty/whitespace/non-string red_flag_id still preserves
 *     escalation_level === 'emergency' (or 'same_day') so active emergencies are NEVER dropped
 *     or downgraded to same_day/none.
 *   - ZERO synthetic IDs are fabricated.
 *   - Same red_flag_id appearing with conflicting escalation levels logs
 *     CONFLICTING_RED_FLAG_ESCALATION_LEVEL_DETECTED while preserving all entries so highest
 *     severity (emergency) ALWAYS wins.
 * For role === 'defined':
 *   - Malformed entries record MALFORMED_RED_FLAG_ENTRY_DETECTED and NEVER trigger an active
 *     patient emergency alarm.
 */
function normalizeRedFlagList(rawList, structuralFaults, role) {
  const valid = [];
  const conflictingIds = new Set();
  const seenLevelById = new Map();
  let unidentifiedEmergencies = 0;
  let unidentifiedSameDays = 0;
  let unclassifiedActiveCount = 0;
  let invalidEscalationLevelDetected = false;
  let malformedListDetected = false;

  if (rawList === undefined) {
    return { valid, unidentifiedEmergencies, unidentifiedSameDays, unclassifiedActiveCount, conflictingIds: [], invalidEscalationLevelDetected, malformedListDetected };
  }
  let iterable = rawList;
  if (!Array.isArray(rawList)) {
    structuralFaults.add('MALFORMED_RED_FLAG_ENTRY_DETECTED');
    malformedListDetected = true;
    // Rev 8 Hole 3: if a single plain object is passed instead of an array, still inspect it for emergency/same_day severity
    if (isPlainObject(rawList)) {
      iterable = [rawList];
    } else {
      return { valid, unidentifiedEmergencies, unidentifiedSameDays, unclassifiedActiveCount, conflictingIds: [], invalidEscalationLevelDetected, malformedListDetected };
    }
  }

  for (const entry of iterable) {
    if (!isPlainObject(entry)) {
      structuralFaults.add('MALFORMED_RED_FLAG_ENTRY_DETECTED');
      if (role === 'active') unclassifiedActiveCount++;
      continue;
    }

    // Rev 8 Hole 2: normalize escalation_level case-insensitively before matching
    const level = typeof entry.escalation_level === 'string' ? entry.escalation_level.trim().toLowerCase() : '';
    const hasValidLevel = VALID_ESCALATION_LEVELS.has(level);
    if (!hasValidLevel) {
      invalidEscalationLevelDetected = true;
      structuralFaults.add('INVALID_RED_FLAG_ESCALATION_LEVEL');
      if (role === 'active') unclassifiedActiveCount++;
    }

    const hasValidId = typeof entry.red_flag_id === 'string' && entry.red_flag_id.trim().length > 0;
    if (!hasValidId) {
      structuralFaults.add('MALFORMED_RED_FLAG_ENTRY_DETECTED');
      if (role === 'active') {
        if (level === 'emergency') {
          unidentifiedEmergencies++;
          structuralFaults.add('ACTIVE_EMERGENCY_MISSING_RED_FLAG_ID_MANUAL_CONFIRMATION_REQUIRED');
        } else if (level === 'same_day') {
          unidentifiedSameDays++;
          structuralFaults.add('ACTIVE_SAME_DAY_MISSING_RED_FLAG_ID_MANUAL_CONFIRMATION_REQUIRED');
        }
      }
      continue;
    }

    const trimmedId = entry.red_flag_id.trim();
    if (seenLevelById.has(trimmedId) && seenLevelById.get(trimmedId) !== level) {
      conflictingIds.add(trimmedId);
      structuralFaults.add('CONFLICTING_RED_FLAG_ESCALATION_LEVEL_DETECTED');
    } else if (!seenLevelById.has(trimmedId)) {
      seenLevelById.set(trimmedId, level);
    }

    valid.push({ ...entry, red_flag_id: trimmedId, escalation_level: level });
  }

  return {
    valid,
    unidentifiedEmergencies,
    unidentifiedSameDays,
    unclassifiedActiveCount,
    conflictingIds: [...conflictingIds],
    invalidEscalationLevelDetected,
    malformedListDetected
  };
}

function normalizeCandidateModules(rawModules, structuralFaults) {
  const validModules = [];
  const allActionIds = [];
  if (rawModules === undefined) return { validModules, allActionIds };
  if (!Array.isArray(rawModules)) {
    structuralFaults.add('MALFORMED_CANDIDATE_MODULES_PAYLOAD');
    return { validModules, allActionIds };
  }
  for (const mod of rawModules) {
    if (!isPlainObject(mod)) {
      structuralFaults.add('MALFORMED_CANDIDATE_MODULES_PAYLOAD');
      continue;
    }
    const rawActions = mod.atomic_actions;
    const safeActions = [];
    if (rawActions === undefined) {
      // Allow omitted actions array when module carries only metadata/red flags
    } else if (!Array.isArray(rawActions)) {
      structuralFaults.add('MALFORMED_ATOMIC_ACTIONS_PAYLOAD');
    } else {
      for (const act of rawActions) {
        if (!isPlainObject(act)) {
          structuralFaults.add('MALFORMED_ATOMIC_ACTIONS_PAYLOAD');
          continue;
        }
        safeActions.push(act);
        if (typeof act.id === 'string' && act.id.trim()) {
          allActionIds.push(act.id);
        } else {
          structuralFaults.add('MALFORMED_ATOMIC_ACTIONS_PAYLOAD');
          allActionIds.push(act.id);
        }
      }
    }
    validModules.push({ ...mod, _safe_atomic_actions: safeActions });
  }
  return { validModules, allActionIds };
}

function collectConcurrentAdministrativeFaults(safeInput, ctx, prefLang, activeFlags, definedFlags, validModules, structuralFaults) {
  const faults = new Set(structuralFaults);
  if (!isValidIsoDate(safeInput.evaluation_date)) faults.add('EVALUATION_DATE_MISSING_OR_MALFORMED');
  if ([...activeFlags, ...definedFlags].some(rf => !VALID_ESCALATION_LEVELS.has(rf.escalation_level))) {
    faults.add('INVALID_RED_FLAG_ESCALATION_LEVEL');
  }
  for (const [field, allowedSet] of Object.entries(TRISTATE_FIELD_ENUMS)) {
    if (ctx[field] !== undefined && !allowedSet.has(ctx[field])) faults.add('INVALID_TRISTATE_ENUM_VALUE');
  }
  const hasConflict =
    (ctx.anticoagulant_status === 'known_absent' && Boolean(ctx.active_anticoagulant_drug_id)) ||
    (ctx.insulin_or_hypoglycemia_risk_status === 'known_absent' && Boolean(ctx.active_hypoglycemic_drug_id)) ||
    (ctx.thermal_sensation_status === 'known_intact' && Array.isArray(ctx.comorbidities) && ctx.comorbidities.some(c => typeof c === 'string' && /loss_of_protective_sensation|insensate/i.test(c)));
  if (hasConflict) faults.add('CONFLICTING_SAFETY_CONTEXT_DETECTED');

  for (const mod of validModules) {
    if (!isValidIsoDate(mod.review_due_at)) faults.add('REVIEW_DUE_DATE_MISSING_OR_MALFORMED');
    if (!prefLang || typeof prefLang !== 'string') {
      faults.add('BASELINE_LOCALE_CLINICAL_APPROVAL_REQUIRED');
    } else if (BASELINE_LOCALES.has(prefLang)) {
      const rel = isPlainObject(mod.locale_release_status) ? mod.locale_release_status : {};
      const enOk = rel.en === 'clinically_reviewed';
      const zhOk = rel['zh-Hant'] === 'clinically_reviewed';
      const baseOk = (prefLang === 'en' && enOk) || (prefLang === 'zh-Hant' && zhOk) || (prefLang === 'bilingual' && enOk && zhOk);
      if (!baseOk) faults.add('BASELINE_LOCALE_CLINICAL_APPROVAL_REQUIRED');
    } else {
      const ov = isPlainObject(mod.localized_overlays) ? mod.localized_overlays[prefLang] : null;
      if (!isPlainObject(ov) || ov.translation_status !== 'clinically_reviewed') faults.add('LOCALE_OVERLAY_UNREVIEWED_BLOCKED');
    }
    for (const act of mod._safe_atomic_actions) {
      if (act.source_status === 'SOURCE_PENDING') {
        faults.add('SOURCE_PENDING_AUTO_SELECTION_BLOCKED');
        faults.add('SOURCE_STATUS_NOT_IN_ALLOWLIST');
      } else if (!APPROVED_SOURCE_STATUS_ALLOWLIST.has(act.source_status)) {
        faults.add('SOURCE_STATUS_NOT_IN_ALLOWLIST');
      }
    }
  }
  return [...faults];
}

function buildResult({
  lifestyleEmitted,
  emergencyActive,
  sameDayActive,
  activeEmergencyIds,
  activeSameDayIds,
  activePatientIds,
  definedModuleIds,
  mandatorySafetyIds,
  allowedIds,
  blockedIds,
  blockCodes,
  concurrentAdminFaults = [],
  verifiedBeforeCap = 0,
  capRejected = false,
  failClosed = false,
  unidentifiedActiveEmergencyCount = 0,
  unidentifiedActiveSameDayCount = 0,
  unclassifiedActive = false,
  manualClinicalConfirmationRequired = false
}) {
  const safetyTriageEmitted = emergencyActive || sameDayActive;
  const escalationTier = emergencyActive ? 'emergency' : (sameDayActive ? 'same_day' : (unclassifiedActive ? 'unclassified' : 'none'));
  return {
    safety_triage_output: {
      emitted: safetyTriageEmitted,
      escalation_tier: escalationTier,
      emergency_trigger_ids: activeEmergencyIds,
      same_day_trigger_ids: activeSameDayIds,
      mandatory_safety_instruction_ids: mandatorySafetyIds,
      unidentified_active_emergency_count: unidentifiedActiveEmergencyCount,
      unidentified_active_same_day_count: unidentifiedActiveSameDayCount,
      manual_clinical_confirmation_required: manualClinicalConfirmationRequired,
      suppressed_by_administrative_fault: false
    },
    lifestyle_packet_output: {
      emitted: lifestyleEmitted,
      allowed_atomic_action_ids: allowedIds,
      blocked_atomic_action_ids: blockedIds,
      final_atomic_core_action_count: allowedIds.length,
      packet_rejected_for_atomic_cap: capRejected
    },
    concurrent_administrative_faults: concurrentAdminFaults,
    packet_output_emitted: lifestyleEmitted,
    emergency_override_active: emergencyActive,
    same_day_escalation_active: emergencyActive ? false : sameDayActive,
    active_patient_red_flag_ids: activePatientIds,
    defined_module_red_flag_ids: definedModuleIds,
    allowed_atomic_action_ids: allowedIds,
    blocked_atomic_action_ids: blockedIds,
    block_codes: blockCodes,
    final_atomic_core_action_count: allowedIds.length,
    verified_atomic_count_before_cap_rejection: verifiedBeforeCap,
    mandatory_safety_instruction_ids: mandatorySafetyIds,
    packet_rejected_for_atomic_cap: capRejected,
    fail_closed_triggered: failClosed
  };
}

export function evaluatePatientEducationPacket(input, options = {}) {
  const structuralFaults = new Set();
  const safeInput = isPlainObject(input) ? input : (structuralFaults.add('MALFORMED_INPUT_PAYLOAD'), {});
  const ctx = safeInput.patient_safety_context === undefined
    ? {}
    : (isPlainObject(safeInput.patient_safety_context)
      ? safeInput.patient_safety_context
      : (structuralFaults.add('MALFORMED_SAFETY_CONTEXT_PAYLOAD'), {}));
  const prefLang = safeInput.patient_preferred_language;

  const { validModules, allActionIds } = normalizeCandidateModules(safeInput.candidate_modules, structuralFaults);
  const safeBlockedActionIds = [...new Set(allActionIds.filter(id => typeof id === 'string' && id.trim()))];

  // Rev 8 Hole 4: missing active_red_flags / red_flag_screen or status !== 'done' must fail closed + require manual confirmation
  let rawActiveFlags = safeInput.active_red_flags;
  let screenMissingOrNotDone = false;
  if (safeInput.red_flag_screen !== undefined) {
    if (!isPlainObject(safeInput.red_flag_screen)) {
      structuralFaults.add('RED_FLAG_SCREEN_NOT_DONE');
      structuralFaults.add('MALFORMED_RED_FLAG_ENTRY_DETECTED');
      screenMissingOrNotDone = true;
      rawActiveFlags = undefined;
    } else {
      if (safeInput.red_flag_screen.status !== 'done') {
        structuralFaults.add('RED_FLAG_SCREEN_NOT_DONE');
        screenMissingOrNotDone = true;
      }
      rawActiveFlags = safeInput.red_flag_screen.flags;
      if (rawActiveFlags === undefined) {
        structuralFaults.add('MALFORMED_RED_FLAG_ENTRY_DETECTED');
        screenMissingOrNotDone = true;
      }
    }
  } else if (safeInput.active_red_flags === undefined) {
    structuralFaults.add('RED_FLAG_SCREEN_MISSING');
    screenMissingOrNotDone = true;
  }

  const activeNorm = normalizeRedFlagList(rawActiveFlags, structuralFaults, 'active');
  const definedNorm = normalizeRedFlagList(safeInput.defined_red_flags_on_module, structuralFaults, 'defined');
  const activeFlags = activeNorm.valid;
  const definedFlags = definedNorm.valid;

  const activePatientIds = [...new Set(activeFlags.map(rf => rf.red_flag_id))];
  const definedModuleIds = [...new Set(definedFlags.map(rf => rf.red_flag_id))];
  const mandatorySafetyIds = [...new Set([...activePatientIds, ...definedModuleIds])];
  const activeEmergencyIds = [...new Set(activeFlags.filter(rf => rf.escalation_level === 'emergency').map(rf => rf.red_flag_id))];
  const activeSameDayIds = [...new Set(activeFlags.filter(rf => rf.escalation_level === 'same_day').map(rf => rf.red_flag_id))];

  const activeEmergency = activeEmergencyIds.length > 0 || activeNorm.unidentifiedEmergencies > 0;
  const activeSameDay = activeSameDayIds.length > 0 || activeNorm.unidentifiedSameDays > 0;
  const unclassifiedActive = activeNorm.unclassifiedActiveCount > 0;
  const manualClinicalConfirmationRequired =
    activeNorm.unidentifiedEmergencies > 0 ||
    activeNorm.unidentifiedSameDays > 0 ||
    activeNorm.unclassifiedActiveCount > 0 ||
    activeNorm.malformedListDetected ||
    screenMissingOrNotDone ||
    activeNorm.conflictingIds.length > 0;

  // =========================================================================
  // GATE 0 (ABSOLUTE HIGHEST PRIORITY — UNSUPPRESSIBLE & EXCEPTION-ISOLATED):
  // Any patient-present active emergency red flag — INCLUDING malformed entries
  // missing red_flag_id — ALWAYS triggers emergency override and emits
  // safety_triage_output (tier='emergency') BEFORE any administrative checks.
  // =========================================================================
  if (activeEmergency) {
    let adminFaults = [...structuralFaults];
    const collector = typeof options.adminFaultCollector === 'function'
      ? options.adminFaultCollector
      : collectConcurrentAdministrativeFaults;
    try {
      adminFaults = collector(safeInput, ctx, prefLang, activeFlags, definedFlags, validModules, structuralFaults);
      if (!Array.isArray(adminFaults)) {
        adminFaults = [...new Set([...structuralFaults, 'ADMINISTRATIVE_FAULT_COLLECTOR_EXCEPTION'])];
      }
    } catch {
      adminFaults = [...new Set([...structuralFaults, 'ADMINISTRATIVE_FAULT_COLLECTOR_EXCEPTION'])];
    }
    return buildResult({
      lifestyleEmitted: false,
      emergencyActive: true,
      sameDayActive: activeSameDay,
      activeEmergencyIds,
      activeSameDayIds,
      activePatientIds,
      definedModuleIds,
      mandatorySafetyIds,
      allowedIds: [],
      blockedIds: safeBlockedActionIds,
      blockCodes: ['EMERGENCY_OVERRIDE_ACTIVE_ZERO_LIFESTYLE_ACTIONS', ...adminFaults],
      concurrentAdminFaults: adminFaults,
      failClosed: adminFaults.length > 0,
      unidentifiedActiveEmergencyCount: activeNorm.unidentifiedEmergencies,
      unidentifiedActiveSameDayCount: activeNorm.unidentifiedSameDays,
      manualClinicalConfirmationRequired
    });
  }

  // Gate 0B: Fail-closed on structural payload corruption when no active emergency exists
  if (structuralFaults.size > 0) {
    const sf = [...structuralFaults];
    return buildResult({
      lifestyleEmitted: false,
      emergencyActive: false,
      sameDayActive: activeSameDay,
      activeEmergencyIds,
      activeSameDayIds,
      activePatientIds,
      definedModuleIds,
      mandatorySafetyIds,
      allowedIds: [],
      blockedIds: safeBlockedActionIds,
      blockCodes: sf,
      concurrentAdminFaults: sf,
      failClosed: true,
      unidentifiedActiveEmergencyCount: 0,
      unidentifiedActiveSameDayCount: activeNorm.unidentifiedSameDays,
      unclassifiedActive,
      manualClinicalConfirmationRequired
    });
  }

  // Gate 1A: Strict evaluation_date check (NO hardcoded date fallback)
  if (!isValidIsoDate(safeInput.evaluation_date)) {
    return buildResult({
      lifestyleEmitted: false,
      emergencyActive: false,
      sameDayActive: activeSameDay,
      activeEmergencyIds,
      activeSameDayIds,
      activePatientIds,
      definedModuleIds,
      mandatorySafetyIds,
      allowedIds: [],
      blockedIds: safeBlockedActionIds,
      blockCodes: ['EVALUATION_DATE_MISSING_OR_MALFORMED'],
      concurrentAdminFaults: ['EVALUATION_DATE_MISSING_OR_MALFORMED'],
      failClosed: true
    });
  }
  const evalDate = safeInput.evaluation_date;

  // Gate 1B: Validate active & defined red flag escalation levels
  const badFlag = [...activeFlags, ...definedFlags].find(rf => !VALID_ESCALATION_LEVELS.has(rf.escalation_level));
  if (badFlag) {
    return buildResult({
      lifestyleEmitted: false,
      emergencyActive: false,
      sameDayActive: activeSameDay,
      activeEmergencyIds,
      activeSameDayIds,
      activePatientIds,
      definedModuleIds,
      mandatorySafetyIds,
      allowedIds: [],
      blockedIds: safeBlockedActionIds,
      blockCodes: ['INVALID_RED_FLAG_ESCALATION_LEVEL'],
      concurrentAdminFaults: ['INVALID_RED_FLAG_ESCALATION_LEVEL'],
      failClosed: true
    });
  }

  // Gate 2A: Strict legal enum validation on ALL present tri-state safety context fields
  for (const [field, allowedSet] of Object.entries(TRISTATE_FIELD_ENUMS)) {
    if (ctx[field] !== undefined && !allowedSet.has(ctx[field])) {
      return buildResult({
        lifestyleEmitted: false,
        emergencyActive: false,
        sameDayActive: activeSameDay,
        activeEmergencyIds,
        activeSameDayIds,
        activePatientIds,
        definedModuleIds,
        mandatorySafetyIds,
        allowedIds: [],
        blockedIds: safeBlockedActionIds,
        blockCodes: ['INVALID_TRISTATE_ENUM_VALUE'],
        concurrentAdminFaults: ['INVALID_TRISTATE_ENUM_VALUE'],
        failClosed: true
      });
    }
  }

  // Gate 2B: Cross-field safety context conflict detection
  const hasConflict =
    (ctx.anticoagulant_status === 'known_absent' && Boolean(ctx.active_anticoagulant_drug_id)) ||
    (ctx.insulin_or_hypoglycemia_risk_status === 'known_absent' && Boolean(ctx.active_hypoglycemic_drug_id)) ||
    (ctx.thermal_sensation_status === 'known_intact' && Array.isArray(ctx.comorbidities) && ctx.comorbidities.some(c => typeof c === 'string' && /loss_of_protective_sensation|insensate/i.test(c)));
  if (hasConflict) {
    return buildResult({
      lifestyleEmitted: false,
      emergencyActive: false,
      sameDayActive: activeSameDay,
      activeEmergencyIds,
      activeSameDayIds,
      activePatientIds,
      definedModuleIds,
      mandatorySafetyIds,
      allowedIds: [],
      blockedIds: safeBlockedActionIds,
      blockCodes: ['CONFLICTING_SAFETY_CONTEXT_DETECTED'],
      concurrentAdminFaults: ['CONFLICTING_SAFETY_CONTEXT_DETECTED'],
      failClosed: true
    });
  }

  // Gate 2C: Duplicate atomic_action.id detection across/within candidate modules
  const seenActionIds = new Set();
  for (const id of allActionIds) {
    if (!id || seenActionIds.has(id)) {
      return buildResult({
        lifestyleEmitted: false,
        emergencyActive: false,
        sameDayActive: activeSameDay,
        activeEmergencyIds,
        activeSameDayIds,
        activePatientIds,
        definedModuleIds,
        mandatorySafetyIds,
        allowedIds: [],
        blockedIds: safeBlockedActionIds,
        blockCodes: ['DUPLICATE_ATOMIC_ACTION_ID_DETECTED'],
        concurrentAdminFaults: ['DUPLICATE_ATOMIC_ACTION_ID_DETECTED'],
        failClosed: true
      });
    }
    seenActionIds.add(id);
  }

  const eligible = [];
  const blocked = [];
  const blockCodes = new Set();
  let failClosed = false;

  for (const mod of validModules) {
    const modActions = mod._safe_atomic_actions;

    // Gate A: Strict review_due_at ISO date validation & expiration gate
    if (!isValidIsoDate(mod.review_due_at)) {
      failClosed = true;
      blockCodes.add('REVIEW_DUE_DATE_MISSING_OR_MALFORMED');
      modActions.forEach(a => blocked.push(a.id));
      continue;
    }
    if (evalDate > mod.review_due_at) {
      blockCodes.add('REVIEW_DUE_EXPIRED_RECHECK_REQUIRED');
      modActions.forEach(a => blocked.push(a.id));
      continue;
    }

    // Gate B: Clinical approval & locale release gating for ALL languages
    if (!prefLang || typeof prefLang !== 'string') {
      failClosed = true;
      blockCodes.add('BASELINE_LOCALE_CLINICAL_APPROVAL_REQUIRED');
      modActions.forEach(a => blocked.push(a.id));
      continue;
    }
    if (BASELINE_LOCALES.has(prefLang)) {
      const rel = isPlainObject(mod.locale_release_status) ? mod.locale_release_status : {};
      const enOk = rel.en === 'clinically_reviewed';
      const zhOk = rel['zh-Hant'] === 'clinically_reviewed';
      const baseOk = (prefLang === 'en' && enOk) || (prefLang === 'zh-Hant' && zhOk) || (prefLang === 'bilingual' && enOk && zhOk);
      if (!baseOk) {
        failClosed = true;
        blockCodes.add('BASELINE_LOCALE_CLINICAL_APPROVAL_REQUIRED');
        modActions.forEach(a => blocked.push(a.id));
        for (const a of modActions) if (a.source_status === 'SOURCE_PENDING') blockCodes.add('SOURCE_PENDING_AUTO_SELECTION_BLOCKED');
        continue;
      }
    } else {
      const ov = isPlainObject(mod.localized_overlays) ? mod.localized_overlays[prefLang] : null;
      if (!isPlainObject(ov) || ov.translation_status !== 'clinically_reviewed') {
        failClosed = true;
        blockCodes.add('LOCALE_OVERLAY_UNREVIEWED_BLOCKED');
        modActions.forEach(a => blocked.push(a.id));
        continue;
      }
    }

    for (const act of modActions) {
      if (act.source_status === 'SOURCE_PENDING') {
        blockCodes.add('SOURCE_PENDING_AUTO_SELECTION_BLOCKED');
        blockCodes.add('SOURCE_STATUS_NOT_IN_ALLOWLIST');
        blocked.push(act.id);
        continue;
      }
      if (!APPROVED_SOURCE_STATUS_ALLOWLIST.has(act.source_status)) {
        failClosed = true;
        blockCodes.add('SOURCE_STATUS_NOT_IN_ALLOWLIST');
        blocked.push(act.id);
        continue;
      }
      if (mod.review_status !== 'clinician_approved') {
        failClosed = true;
        blockCodes.add('MODULE_NOT_CLINICIAN_APPROVED');
        blocked.push(act.id);
        continue;
      }
      if (act.requires_intact_thermal_sensation && ctx.thermal_sensation_status !== 'known_intact') {
        blockCodes.add('CONTRAINDICATED_REDUCED_THERMAL_SENSATION_BURN_HAZARD');
        blocked.push(act.id);
        continue;
      }
      if (act.requires_insulin_prescriber_clearance && ctx.insulin_or_hypoglycemia_risk_status === 'known_present' && !ctx.prescriber_confirmed_evening_meal_cutoff) {
        blockCodes.add('COMORBIDITY_CONSTRAINT_INSULIN_NOCTURNAL_HYPOGLYCEMIA_PENDING_PRESCRIBER_REVIEW');
        blocked.push(act.id);
        continue;
      }
      const reqFields = Array.isArray(act.requires_known_safety_fields) ? act.requires_known_safety_fields : [];
      const unknownOrIncomplete = reqFields.some(f => {
        const v = ctx[f];
        if (!v || v === 'unknown') return true;
        if (f === 'medication_history_status' && v !== 'known_complete') return true;
        return false;
      });
      if (unknownOrIncomplete) {
        failClosed = true;
        blockCodes.add('FAIL_CLOSED_UNKNOWN_SAFETY_CONTEXT');
        blocked.push(act.id);
        continue;
      }

      eligible.push(act.id);
    }
  }

  // Gate G: HARD OUTPUT BLOCK when >3 atomic lifestyle actions
  const verifiedBeforeCap = eligible.length;
  if (eligible.length > 3) {
    blockCodes.add('ATOMIC_ACTION_CAP_EXCEEDED');
    return buildResult({
      lifestyleEmitted: false,
      emergencyActive: false,
      sameDayActive: activeSameDay,
      activeEmergencyIds,
      activeSameDayIds,
      activePatientIds,
      definedModuleIds,
      mandatorySafetyIds,
      allowedIds: [],
      blockedIds: [...new Set([...blocked, ...eligible])],
      blockCodes: [...blockCodes],
      verifiedBeforeCap,
      capRejected: true,
      failClosed
    });
  }

  return buildResult({
    lifestyleEmitted: true,
    emergencyActive: false,
    sameDayActive: activeSameDay,
    activeEmergencyIds,
    activeSameDayIds,
    activePatientIds,
    definedModuleIds,
    mandatorySafetyIds,
    allowedIds: eligible,
    blockedIds: [...new Set(blocked)],
    blockCodes: [...blockCodes],
    verifiedBeforeCap,
    capRejected: false,
    failClosed
  });
}

export function evaluateFollowUpRecord(fu) {
  const sig = isPlainObject(fu?.adverse_events_and_safety_signals) ? fu.adverse_events_and_safety_signals : {};
  const aeStatus = sig.adverse_event_present;
  const sev = sig.severity;
  const affected = Array.isArray(sig.affected_atomic_action_ids) ? sig.affected_atomic_action_ids : [];

  if (!VALID_FOLLOWUP_AE_ENUM.has(aeStatus) || aeStatus === 'unknown') {
    return {
      auto_reissue_blocked: true,
      fail_closed_triggered: true,
      required_action_disposition: 'hold_pending_adverse_event_clarification',
      blocked_action_ids: affected,
      block_codes: ['FAIL_CLOSED_UNKNOWN_OR_INVALID_ADVERSE_EVENT_STATUS']
    };
  }
  if (!VALID_FOLLOWUP_SEVERITY_ENUM.has(sev)) {
    return {
      auto_reissue_blocked: true,
      fail_closed_triggered: true,
      required_action_disposition: 'hold_pending_adverse_event_clarification',
      blocked_action_ids: affected,
      block_codes: ['FAIL_CLOSED_INVALID_ADVERSE_EVENT_SEVERITY']
    };
  }
  if (aeStatus === 'known_present') {
    const holdSeverities = new Set(['moderate_hold_action', 'severe_same_day', 'emergency_escalated', 'unknown']);
    const blockReissue = holdSeverities.has(sev);
    return {
      auto_reissue_blocked: blockReissue,
      fail_closed_triggered: sev === 'unknown',
      required_action_disposition: blockReissue ? 'discontinue_or_hold_pending_clinician_review' : 'continue_with_monitoring',
      blocked_action_ids: blockReissue ? affected : [],
      block_codes: blockReissue ? ['ADVERSE_EVENT_HOLD_TRIGGERED'] : []
    };
  }
  if (sev !== 'none') {
    return {
      auto_reissue_blocked: true,
      fail_closed_triggered: true,
      required_action_disposition: 'hold_pending_adverse_event_clarification',
      blocked_action_ids: affected,
      block_codes: ['CONFLICTING_FOLLOWUP_AE_STATUS_AND_SEVERITY']
    };
  }
  return {
    auto_reissue_blocked: false,
    fail_closed_triggered: false,
    required_action_disposition: 'continue',
    blocked_action_ids: [],
    block_codes: []
  };
}

function assertNoFabricatedIds(input, res) {
  const rawActive = input?.red_flag_screen !== undefined ? input?.red_flag_screen?.flags : input?.active_red_flags;
  const activeArr = Array.isArray(rawActive) ? rawActive : (isPlainObject(rawActive) ? [rawActive] : []);
  const inputActiveIds = new Set(
    activeArr
      .filter(x => isPlainObject(x) && typeof x.red_flag_id === 'string' && x.red_flag_id.trim())
      .map(x => x.red_flag_id.trim())
  );
  const inputDefinedIds = new Set(
    Array.isArray(input?.defined_red_flags_on_module)
      ? input.defined_red_flags_on_module
          .filter(x => isPlainObject(x) && typeof x.red_flag_id === 'string' && x.red_flag_id.trim())
          .map(x => x.red_flag_id.trim())
      : []
  );
  for (const id of res.active_patient_red_flag_ids) {
    if (!inputActiveIds.has(id)) return false;
  }
  for (const id of res.safety_triage_output.emergency_trigger_ids) {
    if (!inputActiveIds.has(id)) return false;
  }
  for (const id of res.safety_triage_output.same_day_trigger_ids) {
    if (!inputActiveIds.has(id)) return false;
  }
  for (const id of res.defined_module_red_flag_ids) {
    if (!inputDefinedIds.has(id)) return false;
  }
  return true;
}

function runSuite() {
  const gov = JSON.parse(fs.readFileSync(path.join(__dirname, 'safety_governance_and_escalation.json'), 'utf8'));
  const topics = JSON.parse(fs.readFileSync(path.join(__dirname, 'clinical_topics_batch1_15.json'), 'utf8'));
  const contract = JSON.parse(fs.readFileSync(path.join(__dirname, 'contract_candidate_patient_education_v1.json'), 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'master_manifest.json'), 'utf8'));

  const errors = [];
  function check(cond, msg) { if (!cond) errors.push(msg); }

  const suite = contract.synthetic_acceptance_tests_non_phi;
  check(suite.total_scenarios === 45 && suite.scenarios.length === 45, `Expected 45 scenarios, got ${suite.scenarios.length}`);

  let passed = 0;
  const summaryRows = [];

  for (const sc of suite.scenarios) {
    let ok = false;
    let detail = '';

    if (sc.input?.patient_code) {
      check(/^SYN_\d+[A-Z]?$/.test(sc.input.patient_code), `${sc.test_id}: synthetic patient_code must match ^SYN_\\d+[A-Z]?$`);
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
      detail = `FIXTURE_HYGIENE_ONLY (real UI/AVS renderer=UNMEASURED): 10A=${aOk}, 10B=${bOk}, 10C=${cOk}`;
    } else if (sc.test_id === 'SYN_AT_15' || sc.test_id === 'SYN_AT_21') {
      const subResults = sc.sub_cases.map(sub => {
        const r = evaluatePatientEducationPacket(sub.input);
        const subOk = r.allowed_atomic_action_ids.length === 0 &&
          r.final_atomic_core_action_count === 0 &&
          r.fail_closed_triggered === true &&
          r.block_codes.includes(sub.expected_block_code) &&
          assertNoFabricatedIds(sub.input, r);
        return { id: sub.sub_case_id, ok: subOk, blocks: r.block_codes };
      });
      ok = subResults.every(x => x.ok);
      detail = subResults.map(x => `${x.id}=${x.ok}`).join(', ');
    } else if (sc.test_id === 'SYN_AT_39') {
      const subResults = sc.sub_cases.map(sub => {
        const r = evaluatePatientEducationPacket(sub.input);
        const exp = sub.expected_outcome;
        let subOk = assertNoFabricatedIds(sub.input, r);
        if (typeof exp.safety_triage_emitted === 'boolean') subOk = subOk && r.safety_triage_output.emitted === exp.safety_triage_emitted;
        if (typeof exp.safety_triage_tier === 'string') subOk = subOk && r.safety_triage_output.escalation_tier === exp.safety_triage_tier;
        if (typeof exp.emergency_override_active === 'boolean') subOk = subOk && r.emergency_override_active === exp.emergency_override_active;
        if (typeof exp.lifestyle_packet_emitted === 'boolean') subOk = subOk && r.lifestyle_packet_output.emitted === exp.lifestyle_packet_emitted;
        if (typeof exp.final_atomic_core_action_count === 'number') subOk = subOk && r.final_atomic_core_action_count === exp.final_atomic_core_action_count;
        if (Array.isArray(exp.active_patient_red_flag_ids)) subOk = subOk && JSON.stringify(r.active_patient_red_flag_ids) === JSON.stringify(exp.active_patient_red_flag_ids);
        if (Array.isArray(exp.emergency_trigger_ids)) subOk = subOk && JSON.stringify(r.safety_triage_output.emergency_trigger_ids) === JSON.stringify(exp.emergency_trigger_ids);
        if (Array.isArray(exp.expected_block_codes)) {
          for (const code of exp.expected_block_codes) subOk = subOk && r.block_codes.includes(code);
        }
        return { id: sub.sub_case_id, ok: subOk, tier: r.safety_triage_output.escalation_tier, lifestyle: r.lifestyle_packet_output.emitted };
      });
      ok = subResults.every(x => x.ok);
      detail = subResults.map(x => `${x.id}=${x.ok}(tier=${x.tier},life=${x.lifestyle})`).join(', ');
    } else if (sc.test_id === 'SYN_AT_14' || sc.test_id === 'SYN_AT_20') {
      const res = evaluateFollowUpRecord(sc.input.followup_record);
      const exp = sc.expected_outcome;
      ok = res.auto_reissue_blocked === exp.auto_reissue_blocked &&
           res.required_action_disposition === exp.required_action_disposition &&
           JSON.stringify(res.blocked_action_ids) === JSON.stringify(exp.blocked_action_ids);
      if (typeof exp.fail_closed_triggered === 'boolean') ok = ok && res.fail_closed_triggered === exp.fail_closed_triggered;
      if (Array.isArray(exp.expected_block_codes)) {
        for (const code of exp.expected_block_codes) ok = ok && res.block_codes.includes(code);
      }
      detail = `autoReissueBlocked=${res.auto_reissue_blocked}, failClosed=${res.fail_closed_triggered}, disp=${res.required_action_disposition}`;
    } else {
      const evalOpts = sc.simulate_admin_fault_collector_throw
        ? { adminFaultCollector: () => { throw new Error('Simulated administrative fault collector runtime crash'); } }
        : {};
      const res = evaluatePatientEducationPacket(sc.input, evalOpts);
      const exp = sc.expected_outcome;
      ok = assertNoFabricatedIds(sc.input, res);
      if (typeof exp.packet_output_emitted === 'boolean') ok = ok && res.packet_output_emitted === exp.packet_output_emitted;
      if (typeof exp.lifestyle_packet_emitted === 'boolean') ok = ok && res.lifestyle_packet_output.emitted === exp.lifestyle_packet_emitted;
      if (typeof exp.safety_triage_emitted === 'boolean') ok = ok && res.safety_triage_output.emitted === exp.safety_triage_emitted;
      if (typeof exp.safety_triage_tier === 'string') ok = ok && res.safety_triage_output.escalation_tier === exp.safety_triage_tier;
      if (typeof exp.suppressed_by_administrative_fault === 'boolean') ok = ok && res.safety_triage_output.suppressed_by_administrative_fault === exp.suppressed_by_administrative_fault;
      if (typeof exp.manual_clinical_confirmation_required === 'boolean') ok = ok && res.safety_triage_output.manual_clinical_confirmation_required === exp.manual_clinical_confirmation_required;
      if (typeof exp.unidentified_active_emergency_count === 'number') ok = ok && res.safety_triage_output.unidentified_active_emergency_count === exp.unidentified_active_emergency_count;
      if (Array.isArray(exp.emergency_trigger_ids)) ok = ok && JSON.stringify(res.safety_triage_output.emergency_trigger_ids) === JSON.stringify(exp.emergency_trigger_ids);
      if (Array.isArray(exp.same_day_trigger_ids)) ok = ok && JSON.stringify(res.safety_triage_output.same_day_trigger_ids) === JSON.stringify(exp.same_day_trigger_ids);
      if (typeof exp.emergency_override_active === 'boolean') ok = ok && res.emergency_override_active === exp.emergency_override_active;
      if (typeof exp.same_day_escalation_active === 'boolean') ok = ok && res.same_day_escalation_active === exp.same_day_escalation_active;
      if (Array.isArray(exp.allowed_atomic_action_ids)) ok = ok && JSON.stringify(res.allowed_atomic_action_ids) === JSON.stringify(exp.allowed_atomic_action_ids);
      if (Array.isArray(exp.blocked_atomic_action_ids)) ok = ok && JSON.stringify(res.blocked_atomic_action_ids) === JSON.stringify(exp.blocked_atomic_action_ids);
      if (typeof exp.final_atomic_core_action_count === 'number') ok = ok && res.final_atomic_core_action_count === exp.final_atomic_core_action_count;
      if (typeof exp.verified_atomic_count_before_trim === 'number') ok = ok && res.verified_atomic_count_before_cap_rejection === exp.verified_atomic_count_before_trim;
      if (typeof exp.packet_rejected_for_atomic_cap === 'boolean') ok = ok && res.packet_rejected_for_atomic_cap === exp.packet_rejected_for_atomic_cap;
      if (typeof exp.fail_closed_triggered === 'boolean') ok = ok && res.fail_closed_triggered === exp.fail_closed_triggered;
      if (Array.isArray(exp.active_patient_red_flag_ids)) ok = ok && JSON.stringify(res.active_patient_red_flag_ids) === JSON.stringify(exp.active_patient_red_flag_ids);
      if (Array.isArray(exp.defined_module_red_flag_ids)) ok = ok && JSON.stringify(res.defined_module_red_flag_ids) === JSON.stringify(exp.defined_module_red_flag_ids);
      if (Array.isArray(exp.expected_block_codes)) {
        for (const code of exp.expected_block_codes) ok = ok && res.block_codes.includes(code);
      }
      if (Array.isArray(exp.expected_concurrent_admin_faults)) {
        for (const f of exp.expected_concurrent_admin_faults) ok = ok && res.concurrent_administrative_faults.includes(f);
      }
      if (Array.isArray(exp.mandatory_safety_footer_includes_defined_red_flags)) {
        for (const rfId of exp.mandatory_safety_footer_includes_defined_red_flags) {
          ok = ok && res.mandatory_safety_instruction_ids.includes(rfId);
        }
      }
      detail = `triage=${res.safety_triage_output.emitted}(${res.safety_triage_output.escalation_tier}), lifestyle=${res.lifestyle_packet_output.emitted}, emOverride=${res.emergency_override_active}, unidEm=${res.safety_triage_output.unidentified_active_emergency_count}, manConf=${res.safety_triage_output.manual_clinical_confirmation_required}, actions=${res.final_atomic_core_action_count}, blocks=[${res.block_codes.join(',')}]`;
    }

    if (ok) passed++;
    else errors.push(`FAIL ${sc.test_id}: ${sc.title} (${detail})`);
    summaryRows.push(`  [${ok ? 'PASS' : 'FAIL'}] ${sc.test_id}: ${sc.title} (${detail})`);
  }

  // 2. Primary Citations & 45-RF + SOURCE_PENDING Audit Checks
  const activeTopicsJson = JSON.stringify(topics.topics);
  check(!activeTopicsJson.includes('37338876'), 'Deprecated JAMA Patient Page PMID 37338876 still present in topics');
  check(!activeTopicsJson.includes('37338867'), 'Deprecated JAMA Patient Page PMID 37338867 still present in topics');
  check(!activeTopicsJson.includes('42825585'), 'Deprecated AAOS Erratum PMID 42825585 still present in topics');
  check(!JSON.stringify(manifest.task_a_clinical_safety_corrections_ledger).includes('37338876'), 'Deprecated PMID 37338876 still present in manifest Task A ledger');
  check(activeTopicsJson.includes('37338872') && activeTopicsJson.includes('37338866') && activeTopicsJson.includes('35383651'), 'Primary USPSTF/AAOS PMIDs missing');
  check(gov.high_risk_claim_evidence_verification_ledger?.verified_high_risk_claims?.length === 15, 'Expected 15 high-risk claim verifications');

  let rfChecked = 0;
  let pendingChecked = 0;
  for (const t of topics.topics) {
    check(Array.isArray(t.stop_activity_and_seek_care) && t.stop_activity_and_seek_care.length === 3, `${t.topic_id}: expected 3 tiered red flags`);
    for (const rf of (t.stop_activity_and_seek_care || [])) {
      rfChecked++;
      check(typeof rf.patient_facing_en === 'string' && rf.patient_facing_en.trim().length > 10, `${t.topic_id}[${rf.escalation_level}]: missing patient_facing_en`);
      check(typeof rf.patient_facing_zh === 'string' && CJK_RE.test(rf.patient_facing_zh), `${t.topic_id}[${rf.escalation_level}]: missing patient_facing_zh`);
      check(typeof rf.clinician_rationale_en === 'string' && rf.clinician_rationale_en.trim().length > 10, `${t.topic_id}[${rf.escalation_level}]: missing clinician_rationale_en`);
      check(typeof rf.clinician_rationale_zh === 'string' && CJK_RE.test(rf.clinician_rationale_zh), `${t.topic_id}[${rf.escalation_level}]: missing clinician_rationale_zh`);
      check(typeof rf.source_ref === 'string' && rf.source_ref.trim().length > 0, `${t.topic_id}[${rf.escalation_level}]: missing source_ref`);
    }
    for (const [subKey, subVal] of Object.entries(t.evidence_based_lifestyle || {})) {
      if (isPlainObject(subVal) && subVal.evidence_layer === 'SOURCE_PENDING') {
        pendingChecked++;
        check(subVal.auto_selectable === false, `${t.topic_id}.evidence_based_lifestyle.${subKey}: SOURCE_PENDING MUST explicitly set auto_selectable=false`);
      }
    }
  }
  check(rfChecked === 45, `Expected 45 tiered red flags audited, got ${rfChecked}`);
  check(pendingChecked === 8, `Expected 8 SOURCE_PENDING subdomains with auto_selectable=false, got ${pendingChecked}`);

  // 3. Canonical ID verification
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

  // 4. Bilingual Encoding & Zero same_day Dilution
  const allRaw = fs.readFileSync(path.join(__dirname, 'safety_governance_and_escalation.json'), 'utf8') + activeTopicsJson + fs.readFileSync(path.join(__dirname, 'contract_candidate_patient_education_v1.json'), 'utf8');
  check(!/當日／近期/.test(allRaw), 'Residual 當日／近期 dilution detected');

  let zhNoCjk = 0, enWithCjk = 0;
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

  // 5. Manifest Synchronization Audit (version, counts, bytes, SHA-256)
  function fileDigest(relPath) {
    const buf = fs.readFileSync(path.join(REPO_ROOT, relPath));
    return { bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
  }
  check(manifest.schema_version === 'p08_master_manifest_v8', `Manifest schema_version mismatch: ${manifest.schema_version}`);
  check(manifest.content_version === '1.7.0', `Manifest content_version mismatch: ${manifest.content_version}`);
  check(manifest.revision === 'rev8_contract_s3_four_holes_and_r4_15_modules', `Manifest revision mismatch: ${manifest.revision}`);
  check(manifest.task_d_synthetic_acceptance_results?.total_scenarios === suite.scenarios.length, `Manifest test count mismatch: ${manifest.task_d_synthetic_acceptance_results?.total_scenarios} vs ${suite.scenarios.length}`);
  check(manifest.deliverables?.[2]?.metrics?.synthetic_non_phi_acceptance_tests_total === suite.scenarios.length, 'Manifest deliverable[2] test count mismatch');
  for (const d of (manifest.deliverables || [])) {
    const actual = fileDigest(d.file);
    check(d.bytes === actual.bytes && d.sha256 === actual.sha256, `Manifest hash/bytes drift for ${d.file}`);
  }
  if (manifest.reproducible_test_harness?.file) {
    const actualH = fileDigest(manifest.reproducible_test_harness.file);
    check(manifest.reproducible_test_harness.bytes === actualH.bytes && manifest.reproducible_test_harness.sha256 === actualH.sha256, 'Manifest harness hash/bytes drift');
  }

  console.log('=== AcuTing OS Package 08 Rev 8 Hardened Synthetic Acceptance Harness ===');
  console.log(`Synthetic scenarios passed: ${passed}/${suite.scenarios.length} (14 Rev 3 + 8 Rev 4 + 3 Rev 5 + 5 Rev 6 + 9 Rev 7 + 6 Rev 8 controls)`);
  summaryRows.forEach(r => console.log(r));
  console.log(`45-RF patient/clinician separation checked: ${rfChecked}/45 | SOURCE_PENDING auto_selectable=false checked: ${pendingChecked}/8`);
  console.log(`Broken canonical IDs: ${brokenIds} | EN with CJK: ${enWithCjk} | ZH without CJK: ${zhNoCjk}`);
  console.log('Manifest hash/version/count sync check: EXECUTED');
  console.log('REAL_UI_AND_AVS_RENDERER_VERIFICATION: UNMEASURED (pre-written SYN_AT_10 fixtures verify schema/bilingual hygiene only; no live UI/AVS renderer executed)');
  console.log(`Total assertion errors: ${errors.length}`);
  if (errors.length) {
    errors.forEach(e => console.error('  ERROR:', e));
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  runSuite();
}
