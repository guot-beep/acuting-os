import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');

const inv = JSON.parse(fs.readFileSync(path.join(__dirname, 'condition_completeness_inventory_511.json'), 'utf8'));
const doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'condition_deepening_batch1_25_patches.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'master_manifest.json'), 'utf8'));

const canonConds = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pathology/condition_canon_shortlist.json'), 'utf8')).records;
const condById = Object.fromEntries(canonConds.map(c => [c.id, c]));
const symIds = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/symptoms/symptoms.json'), 'utf8')).records.map(s => s.id));
const patIds = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pathology/pattern_registry.json'), 'utf8')).records.map(p => p.id));

const isFilled = v => Array.isArray(v) ? v.length > 0 : (v && typeof v === 'object' ? Object.keys(v).length > 0 : Boolean(String(v ?? '').trim()));
const hasCJK = s => /[\u4e00-\u9fff]/.test(String(s));

const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: Boolean(cond), detail });
  console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}: ${detail}`);
}

// T1: 511-condition inventory exact match against canonical main
check('T1_inventory_covers_all_511_conditions', inv.conditions.length === canonConds.length && inv.total_canonical_conditions === 511, `inventory=${inv.conditions.length}/${canonConds.length}`);

// T2: Batch 1 closes ALL 17 missing red_flags and ALL 4 missing western_pathology
const p = doc.patches;
const ids = new Set(p.map(x => x.condition_id));
const missRF = canonConds.filter(c => !isFilled(c.red_flags_en) && !isFilled(c.red_flags_zh)).map(c => c.id);
const missWP = canonConds.filter(c => !isFilled(c.western_pathology_en) && !isFilled(c.western_pathology_zh)).map(c => c.id);
const rfCovered = missRF.filter(id => {
  const rec = p.find(x => x.condition_id === id);
  return rec && isFilled(rec.canonical_field_patches_additive.red_flags_en) && isFilled(rec.canonical_field_patches_additive.red_flags_zh);
});
const wpCovered = missWP.filter(id => {
  const rec = p.find(x => x.condition_id === id);
  return rec && isFilled(rec.canonical_field_patches_additive.western_pathology_en) && isFilled(rec.canonical_field_patches_additive.western_pathology_zh);
});
check('T2_all_p0_safety_and_pathology_gaps_covered', p.length === 25 && ids.size === 25 && rfCovered.length === missRF.length && wpCovered.length === missWP.length, `patches=${p.length}/25, red_flags_closed=${rfCovered.length}/${missRF.length}, western_pathology_closed=${wpCovered.length}/${missWP.length}`);

// T3: Zero overwrites of existing canonical fields
const overwrites = [];
for (const rec of p) {
  const c = condById[rec.condition_id];
  for (const k of Object.keys(rec.canonical_field_patches_additive)) {
    if (isFilled(c[k])) overwrites.push(`${rec.condition_id}.${k}`);
  }
}
check('T3_zero_canonical_overwrites', overwrites.length === 0, `overwrites=${overwrites.length}`);

// T4: All canonical graph references resolve (sign_symptom_ids, related_patterns)
const brokenRefs = [];
for (const rec of p) {
  for (const sid of (rec.canonical_field_patches_additive.sign_symptom_ids || [])) {
    if (!symIds.has(sid)) brokenRefs.push(`${rec.condition_id}:${sid}`);
  }
  for (const pid of (rec.canonical_field_patches_additive.related_patterns || [])) {
    if (!patIds.has(pid)) brokenRefs.push(`${rec.condition_id}:${pid}`);
  }
}
check('T4_canonical_graph_refs_valid', brokenRefs.length === 0, `broken_refs=${brokenRefs.length}`);

// T5: Bilingual parity across additive patches & all 10 extended research fields
const EXT_PAIRS = [
  ['diagnostic_criteria_en', 'diagnostic_criteria_zh'],
  ['differential_diagnosis_en', 'differential_diagnosis_zh'],
  ['physical_examination_en', 'physical_examination_zh'],
  ['laboratory_findings_en', 'laboratory_findings_zh'],
  ['imaging_findings_en', 'imaging_findings_zh'],
  ['conventional_treatment_en', 'conventional_treatment_zh'],
  ['prognosis_en', 'prognosis_zh'],
  ['complications_en', 'complications_zh'],
  ['acupuncture_evidence_en', 'acupuncture_evidence_zh'],
  ['patient_education_en', 'patient_education_zh']
];
const bilingErrs = [];
for (const rec of p) {
  const add = rec.canonical_field_patches_additive;
  for (const k of Object.keys(add)) {
    if (k.endsWith('_en')) {
      const zk = k.slice(0, -3) + '_zh';
      if (!isFilled(add[zk])) bilingErrs.push(`${rec.condition_id}:missing_${zk}`);
      const enVal = Array.isArray(add[k]) ? add[k] : [add[k]];
      const zhVal = Array.isArray(add[zk]) ? add[zk] : [add[zk]];
      if (enVal.length !== zhVal.length) bilingErrs.push(`${rec.condition_id}:${k}_len`);
      if (enVal.some(s => hasCJK(s))) bilingErrs.push(`${rec.condition_id}:${k}_has_cjk`);
      if (zhVal.some(s => !hasCJK(s))) bilingErrs.push(`${rec.condition_id}:${zk}_no_cjk`);
    }
  }
  const ext = rec.extended_research_enrichment;
  for (const [ek, zk] of EXT_PAIRS) {
    if (!isFilled(ext[ek]) || !isFilled(ext[zk])) bilingErrs.push(`${rec.condition_id}:ext_${ek}`);
    const ev = Array.isArray(ext[ek]) ? ext[ek] : [ext[ek]];
    const zv = Array.isArray(ext[zk]) ? ext[zk] : [ext[zk]];
    if (ev.length !== zv.length || ev.some(s => hasCJK(s)) || zv.some(s => !hasCJK(s))) bilingErrs.push(`${rec.condition_id}:ext_parity_${ek}`);
  }
}
check('T5_bilingual_parity_additive_and_extended', bilingErrs.length === 0, `issues=${bilingErrs.length}`);

// T6: PubMed verification metadata + draft status (never human_reviewed)
const srcErrs = p.filter(rec =>
  rec.review_status !== 'draft' ||
  rec.verification_status !== 'machine_metadata_verified' ||
  !rec.verified_pubmed_sources?.length ||
  !rec.verified_pubmed_sources.every(s => /^\d+$/.test(String(s.pmid)) && s.url.includes(s.pmid)) ||
  !Object.keys(rec.field_sources_additive || {}).length
);
check('T6_pubmed_sources_and_draft_governance', srcErrs.length === 0, `verified_cards=${p.length - srcErrs.length}/${p.length}`);

// T7: Manifest SHA-256 integrity
const shaBad = [];
for (const [fname, expected] of Object.entries(manifest.file_sha256 || {})) {
  const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, fname))).digest('hex');
  if (actual !== expected) shaBad.push(fname);
}
check('T7_manifest_sha256_integrity', shaBad.length === 0 && Object.keys(manifest.file_sha256 || {}).length === 3, `checked=${Object.keys(manifest.file_sha256 || {}).length}, mismatches=${shaBad.length}`);

const passed = results.filter(r => r.pass).length;
console.log(`\nSUMMARY: ${passed}/${results.length} PASS`);
if (passed !== results.length) process.exit(1);
