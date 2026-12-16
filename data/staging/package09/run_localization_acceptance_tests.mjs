#!/usr/bin/env node
/**
 * AcuTing OS — Package 09 Global Localization Integrity Acceptance Harness
 * Run directly via:
 *   node data/staging/package09/run_localization_acceptance_tests.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CJK_RE = /[\u4e00-\u9fff]/;

export function renderLocalizedField({ en, zh, mode, isSafetyCritical = false, extendedOverlays = {} }) {
  const hasEn = typeof en === 'string' && en.trim().length > 0;
  const hasZh = typeof zh === 'string' && zh.trim().length > 0 && CJK_RE.test(zh);

  if (mode === 'en') {
    if (!hasEn || CJK_RE.test(en)) return { ok: false, error: isSafetyCritical ? 'FAIL_CLOSED_MISSING_OR_CJK_EN_SAFETY' : 'MISSING_EN_NO_ZH_FALLBACK', output: null };
    return { ok: true, output: { en } };
  }
  if (mode === 'zh-Hant') {
    if (!hasZh) return { ok: false, error: isSafetyCritical ? 'FAIL_CLOSED_MISSING_ZH_SAFETY' : 'MISSING_ZH_NO_EN_FALLBACK', output: null };
    return { ok: true, output: { zh } };
  }
  if (mode === 'bilingual') {
    if (!hasEn || !hasZh || CJK_RE.test(en)) return { ok: false, error: isSafetyCritical ? 'FAIL_CLOSED_INCOMPLETE_BILINGUAL_SAFETY' : 'INCOMPLETE_BILINGUAL_PAIR', output: null };
    return { ok: true, output: { zh, en } };
  }
  const ov = extendedOverlays[mode];
  if (!ov || ov.translation_status !== 'clinically_reviewed' || !ov.text) {
    return { ok: false, error: 'FAIL_CLOSED_UNREVIEWED_EXTENDED_LOCALE', output: null };
  }
  return { ok: true, output: { [mode]: ov.text } };
}

export function resolvePatientOutputLanguage(appDisplayLanguage, patientPreferredLanguage) {
  if (!patientPreferredLanguage) return { ok: false, error: 'FAIL_CLOSED_PATIENT_LANGUAGE_NOT_ELICITED' };
  return { ok: true, effective_patient_language: patientPreferredLanguage, decoupled_from_app_lang: true, app_display_language: appDisplayLanguage };
}

const tests = [
  ['LOC_AT_01_EN_NO_ZH_FALLBACK', () => {
    const r = renderLocalizedField({ en: '', zh: '僅有中文說明段落', mode: 'en', isSafetyCritical: false });
    return !r.ok && r.error === 'MISSING_EN_NO_ZH_FALLBACK' && r.output === null;
  }],
  ['LOC_AT_02_EN_BLOCKS_CJK_LEAK', () => {
    const r = renderLocalizedField({ en: 'Take with 溫開水', zh: '以溫開水送服', mode: 'en', isSafetyCritical: true });
    return !r.ok && r.error === 'FAIL_CLOSED_MISSING_OR_CJK_EN_SAFETY';
  }],
  ['LOC_AT_03_ZH_COMPLETE_WITH_PRO_TERMS', () => {
    const r = renderLocalizedField({ en: 'Monitor INR for warfarin; do not use routine INR for DOACs.', zh: 'Warfarin 須監測 INR；DOAC 不以常規 INR 指導。', mode: 'zh-Hant', isSafetyCritical: true });
    return r.ok && CJK_RE.test(r.output.zh) && !r.output.en;
  }],
  ['LOC_AT_04_ZH_REJECTS_ASCII_ONLY_FALLBACK', () => {
    const r = renderLocalizedField({ en: 'SOAP Note', zh: 'SOAP Note', mode: 'zh-Hant', isSafetyCritical: false });
    return !r.ok && r.error === 'MISSING_ZH_NO_EN_FALLBACK';
  }],
  ['LOC_AT_05_BILINGUAL_REQUIRES_BOTH_NON_TITLE_ONLY', () => {
    const r1 = renderLocalizedField({ en: 'Call 911 immediately.', zh: '立即撥打 911。', mode: 'bilingual', isSafetyCritical: true });
    const r2 = renderLocalizedField({ en: 'Call 911 immediately.', zh: '', mode: 'bilingual', isSafetyCritical: true });
    return r1.ok && r1.output.en && r1.output.zh && !r2.ok && r2.error === 'FAIL_CLOSED_INCOMPLETE_BILINGUAL_SAFETY';
  }],
  ['LOC_AT_06_PATIENT_LANG_INDEPENDENT_OF_APP_LANG', () => {
    const r = resolvePatientOutputLanguage('zh-Hant', 'en');
    const r2 = resolvePatientOutputLanguage('zh-Hant', null);
    return r.ok && r.effective_patient_language === 'en' && r.app_display_language === 'zh-Hant' && !r2.ok;
  }],
  ['LOC_AT_07_EXTENDED_LOCALE_FAIL_CLOSED', () => {
    const r = renderLocalizedField({ en: 'Rest.', zh: '休息。', mode: 'es', isSafetyCritical: true, extendedOverlays: { es: { translation_status: 'draft_translation', text: 'Descanse.' } } });
    return !r.ok && r.error === 'FAIL_CLOSED_UNREVIEWED_EXTENDED_LOCALE';
  }],
  ['LOC_AT_08_INVENTORY_AND_REPAIR_INTEGRITY', () => {
    const inv = JSON.parse(fs.readFileSync(path.join(__dirname, 'global_localization_inventory.json'), 'utf8'));
    const rep = JSON.parse(fs.readFileSync(path.join(__dirname, 'localization_repair_candidates.json'), 'utf8'));
    return inv.summary.ui_files_scanned >= 40 && inv.summary.canonical_data_files_scanned >= 15 && rep.prioritized_work_packages_by_owner.p1_data_encoding_baseline_43_cleanup.baseline_count === 43;
  }]
];

let passed = 0;
let failed = 0;
console.log('=== AcuTing OS Package 09 Global Localization Acceptance Harness ===');
for (const [name, fn] of tests) {
  const ok = !!fn();
  if (ok) passed++; else failed++;
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${name}`);
}
console.log(`Passed: ${passed}/${tests.length} | Failed: ${failed}`);
if (failed > 0) process.exit(1);
