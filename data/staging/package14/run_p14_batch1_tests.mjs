import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');

const inv = JSON.parse(fs.readFileSync(path.join(__dirname, 'pattern_completeness_inventory_154.json'), 'utf8'));
const doc = JSON.parse(fs.readFileSync(path.join(__dirname, 'pattern_deepening_batch1_25_patches.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'master_manifest.json'), 'utf8'));

const lib = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pathology/pattern_library.json'), 'utf8')).records;
const reg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pathology/pattern_registry.json'), 'utf8')).records;
const formulas = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/herbs/formulas.json'), 'utf8')).records.map(f => f.id));
const pointIds = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/acupoints/point_id_manifest.json'), 'utf8')).ids);
const libById = Object.fromEntries(lib.map(r => [r.id, r]));
const regIds = new Set(reg.map(r => r.id));

const isFilled = v => Array.isArray(v) ? v.length > 0 : (v && typeof v === 'object' ? Object.keys(v).length > 0 : Boolean(String(v ?? '').trim()));
const hasCJK = s => /[\u4e00-\u9fff]/.test(String(s));

const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: Boolean(cond), detail });
  console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}: ${detail}`);
}

// T1: Complete 154-record inventory separating 151 active vs 3 deprecated
check('T1_inventory_151_active_3_deprecated', inv.denominators.total_library_records === lib.length && inv.active_patterns.length === 151 && inv.deprecated_records.length === 3, `total=${lib.length}, active=${inv.active_patterns.length}, deprecated=${inv.deprecated_records.length}`);

// T2: Exactly 25 unique active registered patterns deepened, zero deprecated touched
const p = doc.patches;
const ids = new Set(p.map(x => x.pattern_id));
const badReg = p.filter(x => !regIds.has(x.pattern_id) || libById[x.pattern_id]?.review_status === 'deprecated');
check('T2_25_active_canonical_patterns_zero_deprecated', p.length === 25 && ids.size === 25 && badReg.length === 0, `patches=${p.length}/25, deprecated_touched=${badReg.length}`);

// T3: Zero overwrites of existing canonical fields and zero P8/related_conditions violations
const overwrites = [];
for (const rec of p) {
  const c = libById[rec.pattern_id];
  for (const k of Object.keys(rec.canonical_field_patches_additive)) {
    if (k === 'related_conditions') overwrites.push(`${rec.pattern_id}:retired_related_conditions`);
    if (isFilled(c[k])) overwrites.push(`${rec.pattern_id}.${k}`);
  }
}
check('T3_zero_canonical_overwrites_and_zero_retired_keys', overwrites.length === 0, `violations=${overwrites.length}`);

// T4: All formula IDs and acupoint codes resolve in canonical registries
const badRefs = [];
for (const rec of p) {
  for (const fid of (rec.canonical_field_patches_additive.typical_formulas || [])) if (!formulas.has(fid)) badRefs.push(`${rec.pattern_id}:${fid}`);
  for (const pid of (rec.canonical_field_patches_additive.typical_points || [])) if (!pointIds.has(pid)) badRefs.push(`${rec.pattern_id}:${pid}`);
}
check('T4_canonical_formula_and_point_refs_valid', badRefs.length === 0, `broken_refs=${badRefs.length}`);

// T5: 25/25 safety triplets + root_or_branch + 3-layer evidence separation + bilingual parity
const bilingBad = [];
const safetyBad = [];
for (const rec of p) {
  const add = rec.canonical_field_patches_additive;
  if (!add.contraindications_zh || !add.contraindications_en || !add.cautions_zh || !add.cautions_en || !add.mistreatment_consequence_zh || !add.mistreatment_consequence_en || !add.root_or_branch) {
    safetyBad.push(rec.pattern_id);
  }
  for (const k of Object.keys(add)) {
    if (k.endsWith('_zh')) {
      const ek = k.slice(0, -3) + '_en';
      if (!isFilled(add[ek])) bilingBad.push(`${rec.pattern_id}:missing_${ek}`);
      const zv = Array.isArray(add[k]) ? add[k] : [add[k]];
      const ev = Array.isArray(add[ek]) ? add[ek] : [add[ek]];
      if (zv.length !== ev.length || zv.some(s => !hasCJK(s)) || ev.some(s => hasCJK(s))) bilingBad.push(`${rec.pattern_id}:pair_${k}`);
    }
  }
  const evl = rec.evidence_layer_separation;
  for (const [zk, ek] of [['classical_theory_zh','classical_theory_en'],['modern_textbook_zh','modern_textbook_en'],['clinical_evidence_and_biomedical_safety_zh','clinical_evidence_and_biomedical_safety_en']]) {
    if (!isFilled(evl[zk]) || !isFilled(evl[ek]) || !hasCJK(evl[zk]) || hasCJK(evl[ek])) bilingBad.push(`${rec.pattern_id}:ev_${zk}`);
  }
}
check('T5_safety_triplets_and_root_branch_complete', safetyBad.length === 0, `complete=${p.length - safetyBad.length}/25`);
check('T6_bilingual_and_3_layer_evidence_separation', bilingBad.length === 0, `issues=${bilingBad.length}`);

// T7: Draft governance & Manifest SHA-256
const govBad = p.filter(r => r.review_status !== 'draft' || r.verification_status !== 'machine_metadata_verified');
const shaBad = [];
for (const [fname, expected] of Object.entries(manifest.file_sha256 || {})) {
  const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, fname))).digest('hex');
  if (actual !== expected) shaBad.push(fname);
}
check('T7_governance_and_manifest_sha256', govBad.length === 0 && shaBad.length === 0 && Object.keys(manifest.file_sha256 || {}).length === 3, `gov_issues=${govBad.length}, sha_mismatches=${shaBad.length}`);

const passed = results.filter(r => r.pass).length;
console.log(`\nSUMMARY: ${passed}/${results.length} PASS`);
if (passed !== results.length) process.exit(1);
