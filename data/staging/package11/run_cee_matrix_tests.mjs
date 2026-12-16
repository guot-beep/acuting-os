#!/usr/bin/env node
/**
 * AcuTing OS — Package 11 Clinic Entry Exam Matrix Verification Harness
 * Run directly via:
 *   node data/staging/package11/run_cee_matrix_tests.mjs
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

const matrix = JSON.parse(fs.readFileSync(path.join(__dirname, 'clinic_entry_exam_coverage_matrix.json'), 'utf8'));
const gaps = JSON.parse(fs.readFileSync(path.join(__dirname, 'cee_gap_and_candidate_registry.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'master_manifest.json'), 'utf8'));
const pointIds = new Set(JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'data/acupoints/point_id_manifest.json'), 'utf8')).ids);

const tests = [
  ['P11_AT_01_ALL_13_REQUIRED_DOMAINS_PRESENT', () => matrix.domains_13.length === 13],
  ['P11_AT_02_THREE_AXIS_PROVENANCE_ON_EVERY_DOMAIN', () => matrix.domains_13.every(d => d.school_exam_axis && d.national_board_axis && d.supplementary_study_axis)],
  ['P11_AT_03_MISSING_BASTYR_CEE_BLUEPRINT_HONESTLY_SOURCE_PENDING', () => matrix.official_bastyr_acupuncture_cee_blueprint_status === 'SOURCE_PENDING' && matrix.domains_13.every(d => d.school_exam_axis.bastyr_official_cee_blueprint_status === 'SOURCE_PENDING')],
  ['P11_AT_04_PROPOSED_POINT_CATEGORIES_EXIST_IN_MANIFEST', () => {
    const c1 = gaps.source_backed_canonical_enrichment_candidates.find(c => c.candidate_id === 'CEE_CAND_01').proposed_addition;
    const allPts = [...c1.four_command, ...c1.six_command_additional, ...Object.values(c1.four_seas_candidates).flat()];
    return allPts.every(id => pointIds.has(id));
  }],
  ['P11_AT_05_MANIFEST_SHA256_EXACT', () => manifest.deliverables.every(d => {
    const buf = fs.readFileSync(path.resolve(REPO_ROOT, d.file));
    return buf.length === d.bytes && crypto.createHash('sha256').update(buf).digest('hex') === d.sha256;
  })]
];

let pass = 0; let fail = 0;
console.log('=== AcuTing OS Package 11 Clinic Entry Exam Matrix Verification Harness ===');
for (const [name, fn] of tests) {
  const ok = !!fn();
  if (ok) pass++; else fail++;
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${name}`);
}
console.log(`Passed: ${pass}/${tests.length} | Failed: ${fail}`);
if (fail > 0) process.exit(1);
