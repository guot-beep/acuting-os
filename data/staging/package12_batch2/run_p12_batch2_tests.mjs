import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');

const batch = JSON.parse(fs.readFileSync(path.join(__dirname, 'pharmacology_expansion_batch2_25.json'), 'utf8'));
const tax = JSON.parse(fs.readFileSync(path.join(__dirname, 'new_taxonomy_candidates_batch2.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'master_manifest.json'), 'utf8'));

const canonicalDrugs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pharmacology/drugs.json'), 'utf8')).records;
const canonicalClasses = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pharmacology/drug_classes.json'), 'utf8')).records.map(r => r.id));
const canonicalTargets = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pharmacology/drug_targets.json'), 'utf8')).records.map(r => r.id));
const canonicalSystems = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pharmacology/drug_systems.json'), 'utf8')).records.map(r => r.id));

const ALLOWED_FLAGS = new Set([
  'bleeding_risk', 'bradycardia', 'tachycardia', 'orthostatic_hypotension',
  'sedation_dizziness', 'photosensitivity', 'immunosuppression', 'infection_risk',
  'bone_health', 'glucose_effects', 'masking_hypoglycemia',
  'electrolyte_hyperkalemia', 'electrolyte_hypokalemia', 'procedural_safety',
  'cough_side_effect', 'angioedema_risk'
]);

const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: Boolean(cond), detail });
  console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}: ${detail}`);
}

const recs = batch.records;
const cats = new Set(recs.map(r => r.priority_category));
check('T1_25_cards_and_all_15_priority_classes', recs.length === 25 && cats.size === 15, `cards=${recs.length}/25, priority_classes=${cats.size}/15`);

const canonIds = new Set(canonicalDrugs.map(d => d.id));
const canonRxcuis = new Set(canonicalDrugs.map(d => String(d.rxnorm_rxcui || '')));
const b1Ids = new Set(batch.batch1_excluded_ids_checked || []);
const seenIds = new Set(), seenRx = new Set();
const dups = [];
for (const r of recs) {
  if (canonIds.has(r.id) || b1Ids.has(r.id) || seenIds.has(r.id)) dups.push(`id:${r.id}`);
  if (canonRxcuis.has(String(r.rxnorm_rxcui)) || seenRx.has(String(r.rxnorm_rxcui))) dups.push(`rxcui:${r.id}:${r.rxnorm_rxcui}`);
  seenIds.add(r.id); seenRx.add(String(r.rxnorm_rxcui));
}
check('T2_zero_duplicates_vs_main_and_batch1', dups.length === 0, `checked_vs=${canonicalDrugs.length}_main+${b1Ids.size}_b1, duplicates=${dups.length}`);

const metaBad = recs.filter(r =>
  r.rxnorm_tty !== 'IN' || !/^\d+$/.test(String(r.rxnorm_rxcui)) ||
  r.dailymed_url_kind !== 'verified_exact' || !r.dailymed_setid ||
  r.medlineplus_url_kind !== 'verified_exact' || !/^https:\/\/medlineplus\.gov\/druginfo\/meds\/a\d+\.html$/.test(r.medlineplus_url)
);
check('T3_rxnorm_dailymed_medlineplus_metadata', metaBad.length === 0, `verified_complete=${recs.length - metaBad.length}/25`);

const boxBad = recs.filter(r => {
  const splHas = Boolean(r.evidence_sources?.dailymed_spl?.section_excerpts_verbatim?.boxed_warning);
  const fieldHas = Array.isArray(r.boxed_warning_en) && r.boxed_warning_en.length > 0 && Array.isArray(r.boxed_warning_zh) && r.boxed_warning_zh.length > 0;
  return r.has_boxed_warning !== splHas || fieldHas !== splHas || (splHas && !r.field_sources?.boxed_warning_en?.length);
});
check('T4_boxed_warning_spl_parity', boxBad.length === 0, `boxed_count=${recs.filter(r => r.has_boxed_warning).length}/25, mismatches=${boxBad.length}`);

const hasCJK = s => /[\u4e00-\u9fff]/.test(String(s));
const ARRAY_PAIRS = [
  ['indications_en', 'indications_zh'], ['contraindications_en', 'contraindications_zh'],
  ['warnings_en', 'warnings_zh'], ['adverse_effects_en', 'adverse_effects_zh'],
  ['serious_adverse_effects_en', 'serious_adverse_effects_zh'], ['drug_interactions_en', 'drug_interactions_zh'],
  ['herb_drug_interactions_en', 'herb_drug_interactions_zh'], ['monitoring_requirements_en', 'monitoring_requirements_zh'],
  ['patient_education_en', 'patient_education_zh']
];
const STR_PAIRS = [['name_en', 'name_zh'], ['mechanism_en', 'mechanism_zh'], ['acupuncture_note_en', 'acupuncture_note_zh']];
const bilingBad = [];
for (const r of recs) {
  for (const [ek, zk] of STR_PAIRS) if (!r[ek] || !r[zk] || hasCJK(r[ek]) || !hasCJK(r[zk])) bilingBad.push(`${r.id}:${ek}`);
  for (const [ek, zk] of ARRAY_PAIRS) {
    if (!Array.isArray(r[ek]) || !Array.isArray(r[zk]) || !r[ek].length || r[ek].length !== r[zk].length) bilingBad.push(`${r.id}:${ek}:len`);
    else for (let i = 0; i < r[ek].length; i++) if (hasCJK(r[ek][i]) || !hasCJK(r[zk][i])) bilingBad.push(`${r.id}:${ek}[${i}]`);
  }
}
check('T5_bilingual_13_field_integrity', bilingBad.length === 0, `issues=${bilingBad.length}`);

const govBad = [];
for (const r of recs) {
  if (r.review_status !== 'draft' || r.verification_status !== 'machine_metadata_verified') govBad.push(`${r.id}:status`);
  for (const f of (r.integrative_clinical_flags || [])) if (!ALLOWED_FLAGS.has(f)) govBad.push(`${r.id}:flag:${f}`);
  if (/1[–\-]2\s*(hour|hr|小時)/i.test([...r.herb_drug_interactions_en, ...r.herb_drug_interactions_zh].join(' '))) govBad.push(`${r.id}:banned_1_2h_herb_rule`);
}
check('T6_safety_governance_and_controlled_flags', govBad.length === 0, `issues=${govBad.length}`);

const propSys = new Set(tax.proposed_drug_systems.map(x => x.id));
const propTgt = new Set(tax.proposed_drug_targets.map(x => x.id));
const propCls = new Set(tax.proposed_drug_classes.map(x => x.id));
const taxBad = [];
for (const r of recs) {
  for (const s of r.drugsystem_ids) if (!canonicalSystems.has(s) && !propSys.has(s)) taxBad.push(`${r.id}:sys:${s}`);
  if (!canonicalTargets.has(r.drugtarget_id) && !propTgt.has(r.drugtarget_id)) taxBad.push(`${r.id}:tgt:${r.drugtarget_id}`);
  if (!canonicalClasses.has(r.drugclass_id) && !propCls.has(r.drugclass_id)) taxBad.push(`${r.id}:cls:${r.drugclass_id}`);
}
check('T7_taxonomy_closure', taxBad.length === 0, `unresolved=${taxBad.length}`);

const shaBad = [];
for (const [fname, expected] of Object.entries(manifest.file_sha256 || {})) {
  const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, fname))).digest('hex');
  if (actual !== expected) shaBad.push(fname);
}
check('T8_manifest_sha256_integrity', shaBad.length === 0 && Object.keys(manifest.file_sha256 || {}).length === 3, `checked=${Object.keys(manifest.file_sha256 || {}).length}, mismatches=${shaBad.length}`);

const passed = results.filter(r => r.pass).length;
console.log(`\nSUMMARY: ${passed}/${results.length} PASS`);
if (passed !== results.length) process.exit(1);
