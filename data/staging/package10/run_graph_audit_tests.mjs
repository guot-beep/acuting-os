#!/usr/bin/env node
/**
 * AcuTing OS — Package 10 Knowledge Graph Audit Reproducible Verification Harness
 * Run directly via:
 *   node data/staging/package10/run_graph_audit_tests.mjs
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const audit = JSON.parse(fs.readFileSync(path.join(__dirname, 'knowledge_graph_audit.json'), 'utf8'));
const repairs = JSON.parse(fs.readFileSync(path.join(__dirname, 'relationship_repair_candidates.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'master_manifest.json'), 'utf8'));

const tests = [
  ['P10_AT_01_ALL_10_ENTITY_LAYERS_MEASURED', () => {
    const n = audit.node_denominators;
    return n.conditions_total === 511 && n.symptoms_total === 154 && n.physical_exams_total === 50 && n.drugs_total === 65 && n.acupoints_manifest_total === 925 && n.staged_p08_patient_education_topics === 15;
  }],
  ['P10_AT_02_P08_REV3_ZERO_BROKEN_OR_RETIRED_IDS', () => {
    const p08 = audit.p06_p07_p08_staging_cross_audit.find(x => x.label.startsWith('P08 Rev 3 Topics'));
    return p08 && p08.deprecated_retired.length === 0 && p08.missing_on_main.length === 0;
  }],
  ['P10_AT_03_P06_RETIRED_IDS_CAPTURED', () => {
    const p06 = audit.p06_p07_p08_staging_cross_audit.find(x => x.label.startsWith('P06 Track A'));
    return p06 && (p06.deprecated_retired.length + p06.missing_on_main.length) > 0 && repairs.track_1_p06_track_a_retired_id_remaps.candidates.length === (p06.deprecated_retired.length + p06.missing_on_main.length);
  }],
  ['P10_AT_03B_EXAM_REACHABILITY_NOT_ALL_50', () => {
    return audit.reachability_and_orphan_audit.physical_exams_unreachable_from_symptoms_count < 50 && audit.edge_denominators['exam->condition'] > 0;
  }],
  ['P10_AT_04_NO_GUESSED_EXAM_SYMPTOM_BRIDGES', () => {
    return repairs.track_2_unreachable_swcs2_physical_exams_bridge_queue.conditions_needing_sourced_sign_symptom_ids.every(x => x.proposed_sign_symptom_ids === 'SOURCE_PENDING_REQUIRES_CANONICAL_CLINICAL_SOURCE_BEFORE_LINKING');
  }],
  ['P10_AT_05_MANIFEST_SHA256_EXACT', () => {
    return manifest.deliverables.every(d => {
      const p = path.resolve(__dirname, '..', '..', '..', d.file);
      const buf = fs.readFileSync(p);
      const h = crypto.createHash('sha256').update(buf).digest('hex');
      return buf.length === d.bytes && h === d.sha256;
    });
  }]
];

let pass = 0; let fail = 0;
console.log('=== AcuTing OS Package 10 Knowledge Graph Audit Verification Harness ===');
for (const [name, fn] of tests) {
  const ok = !!fn();
  if (ok) pass++; else fail++;
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${name}`);
}
console.log(`Passed: ${pass}/${tests.length} | Failed: ${fail}`);
if (fail > 0) process.exit(1);
