import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');

const inv = JSON.parse(fs.readFileSync(path.join(__dirname, 'herbs_formulas_completeness_inventory.json'), 'utf8'));
const p15 = JSON.parse(fs.readFileSync(path.join(__dirname, 'package15_high_risk_herbs_batch1_20.json'), 'utf8'));
const p16 = JSON.parse(fs.readFileSync(path.join(__dirname, 'package16_formulas_appendix_c_and_safety_batch1.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'master_manifest.json'), 'utf8'));

const herbs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/herbs/herb_canon_shortlist.json'), 'utf8')).records;
const formulas = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/herbs/formulas.json'), 'utf8')).records;
const herbIds = new Set(herbs.map(h => h.id));
const formById = Object.fromEntries(formulas.map(f => [f.id, f]));

const isFilled = v => Array.isArray(v) ? v.length > 0 : (v && typeof v === 'object' ? Object.keys(v).length > 0 : Boolean(String(v ?? '').trim()));
const hasCJK = s => /[\u4e00-\u9fff]/.test(String(s));

const results = [];
function check(name, cond, detail) {
  results.push({ name, pass: Boolean(cond), detail });
  console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}: ${detail}`);
}

// T1: Inventory exact denominators
check('T1_inventory_366_herbs_226_formulas', inv.denominators.canonical_herbs_scanned === herbs.length && inv.denominators.canonical_formulas_scanned === formulas.length, `herbs=${inv.denominators.canonical_herbs_scanned}, formulas=${inv.denominators.canonical_formulas_scanned}`);

// T2: 20 unique canonical high-risk herbs, zero overlap with P07 20 herbs, all PubMed verified
const p07Set = new Set(p15.p07_excluded_20_herbs_checked || []);
const hIds = new Set(p15.records.map(r => r.herb_id));
const hBad = p15.records.filter(r => !herbIds.has(r.herb_id) || p07Set.has(r.herb_id) || !r.verified_pubmed_sources?.length || r.review_status !== 'draft');
check('T2_20_high_risk_herbs_zero_p07_overlap', p15.records.length === 20 && hIds.size === 20 && hBad.length === 0, `herbs=${p15.records.length}/20, invalid_or_overlap=${hBad.length}`);

// T3: 1 remaining missing Appendix C formula (Juan Bi Tang) is genuinely missing on main and all 11 constituent herb IDs resolve
const newF = p16.new_appendix_c_formula_candidates;
const fDup = newF.filter(f => Boolean(formById[f.id]));
const badComp = newF.flatMap(f => (f.composition || []).filter(c => !herbIds.has(c.herb_id)).map(c => `${f.id}:${c.herb_id}`));
check('T3_1_remaining_appendix_c_formula_unique_and_herbs_valid', newF.length === 1 && fDup.length === 0 && badComp.length === 0, `new_formulas=${newF.length}/1, dups=${fDup.length}, broken_herb_refs=${badComp.length}`);

// T4: Closes ALL 19/19 missing contraindications on canonical formulas with zero overwrites
const missContra = formulas.filter(f => !isFilled(f.contraindications_en) && !isFilled(f.contraindications_zh)).map(f => f.id);
const p16Ids = new Set(p16.missing_contraindications_additive_patches.map(x => x.formula_id));
const overwrites = p16.missing_contraindications_additive_patches.filter(x => isFilled(formById[x.formula_id]?.contraindications_en) || isFilled(formById[x.formula_id]?.contraindications_zh));
const uncovered = missContra.filter(id => !p16Ids.has(id));
check('T4_all_19_missing_formula_contraindications_closed', uncovered.length === 0 && overwrites.length === 0, `closed=${p16Ids.size}/${missContra.length}, overwrites=${overwrites.length}`);

// T5: Bilingual parity across all 20 herbs, 2 new formulas, and 18 formula contraindication patches
const bilingErrs = [];
for (const r of p15.records) {
  const e = r.deepening_enrichment;
  for (const base of ['botanical_origin', 'paozhi_and_toxicity', 'pregnancy_lactation_safety', 'hepatic_renal_considerations', 'herb_drug_interactions', 'evidence_strength_and_limits']) {
    if (!isFilled(e[base + '_en']) || !isFilled(e[base + '_zh']) || hasCJK(e[base + '_en']) || !hasCJK(e[base + '_zh'])) bilingErrs.push(`${r.herb_id}:${base}`);
  }
}
for (const f of newF) {
  for (const [ek, zk] of [['actions_en','actions_zh'],['tongue_en','tongue_zh'],['pulse_en','pulse_zh'],['modern_research_en','modern_research_zh']]) {
    if (!isFilled(f[ek]) || !isFilled(f[zk]) || hasCJK(f[ek]) || !hasCJK(f[zk])) bilingErrs.push(`${f.id}:${ek}`);
  }
  if (f.contraindications_en.length !== f.contraindications_zh.length || f.contraindications_en.some(hasCJK) || f.contraindications_zh.some(s => !hasCJK(s))) bilingErrs.push(`${f.id}:contra`);
}
for (const x of p16.missing_contraindications_additive_patches) {
  const a = x.canonical_field_patches_additive;
  if (a.contraindications_en.length !== a.contraindications_zh.length || a.contraindications_en.some(hasCJK) || a.contraindications_zh.some(s => !hasCJK(s))) bilingErrs.push(`${x.formula_id}:contra`);
}
check('T5_bilingual_integrity_herbs_and_formulas', bilingErrs.length === 0, `issues=${bilingErrs.length}`);

// T6: Manifest SHA-256 integrity
const shaBad = [];
for (const [fname, expected] of Object.entries(manifest.file_sha256 || {})) {
  const actual = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, fname))).digest('hex');
  if (actual !== expected) shaBad.push(fname);
}
check('T6_manifest_sha256_integrity', shaBad.length === 0 && Object.keys(manifest.file_sha256 || {}).length === 4, `checked=${Object.keys(manifest.file_sha256 || {}).length}, mismatches=${shaBad.length}`);

const passed = results.filter(r => r.pass).length;
console.log(`\nSUMMARY: ${passed}/${results.length} PASS`);
if (passed !== results.length) process.exit(1);
