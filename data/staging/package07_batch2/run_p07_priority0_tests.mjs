import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');

const task1 = JSON.parse(fs.readFileSync(path.join(__dirname, 'task1_p07_consistency_reconciliation.json'), 'utf8'));
const p0 = JSON.parse(fs.readFileSync(path.join(__dirname, 'p07_priority0_corrections_and_8_safety_patches.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'master_manifest.json'), 'utf8'));

const herbs = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/herbs/herb_canon_shortlist.json'), 'utf8')).records.map(h => [h.id, h]));
const forms = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/herbs/formulas.json'), 'utf8')).records.map(f => [f.id, f]));

const results = [];
const check = (name, cond, detail) => { results.push({ name, pass: Boolean(cond), detail }); console.log(`[${cond ? 'PASS' : 'FAIL'}] ${name}: ${detail}`); };

// T1: Zero wrong P06 Track E file path anywhere in package07_batch2/
const b2Files = fs.readdirSync(__dirname).filter(f => f.endsWith('.json'));
const wrongHits = b2Files.filter(f => {
  const txt = fs.readFileSync(path.join(__dirname, f), 'utf8');
  // Allow only inside explicit previous_wrong_locator audit documentation field
  const stripped = txt.replace(/"previous_wrong_locator"\s*:\s*"[^"]*"/g, '');
  return /track_e_swcs1_swcs3_labs\.json/.test(stripped);
});
check('T1_zero_wrong_p06_track_e_path', wrongHits.length === 0 && task1.p06_track_e_actual_file_verified?.corrected_exact_path === 'data/staging/package06/track_e_swcs1_lab_and_swcs3_diagnostics.json', `wrong_file_hits=${wrongHits.length}`);

// T2: Manifest 0->4 correction recorded and Batch 1 SHA logged
check('T2_manifest_0_to_4_reconciled', task1.p07_batch1_manifest_correction_status?.new_value === 4 && /^7b840d69/.test(task1.p07_batch1_manifest_correction_status?.fixed_commit_sha || ''), `new_value=${task1.p07_batch1_manifest_correction_status?.new_value}, b1_sha=${task1.p07_batch1_manifest_correction_status?.fixed_commit_sha?.slice(0,8)}`);

// T3: Main 74ac3603 re-dedup confirms Gui Zhi Jia Long Gu Mu Li Tang landed on main
check('T3_main_74ac3603_rededup_accurate', Boolean(forms['formula.gui_zhi_jia_long_gu_mu_li_tang']) && p0.main_74ac3603_re_deduplication.canonical_counts_on_main.formulas === Object.keys(forms).length, `formulas_on_main=${Object.keys(forms).length}, gui_zhi_landed=${Boolean(forms['formula.gui_zhi_jia_long_gu_mu_li_tang'])}`);

// T4: All 8 priority safety patches present with verbatim canonical_current_value matching live main
const patches = p0.priority_8_safety_patches;
const verbatimBad = [];
if (patches[0].canonical_current_value.cautions_zh_index_2 !== herbs['herb.gan_cao'].cautions_zh[2]) verbatimBad.push('gan_cao');
if (patches[1].canonical_current_value.cautions_zh_index_4 !== herbs['herb.dan_shen'].cautions_zh[4]) verbatimBad.push('dan_shen');
if (patches[2].canonical_current_value.functions_zh_index_9 !== herbs['herb.he_shou_wu'].functions_zh[9]) verbatimBad.push('he_shou_wu');
if (patches[3].canonical_current_value.chuan_wu_modern_functions_zh_index_2 !== herbs['herb.chuan_wu'].modern_functions_zh[2]) verbatimBad.push('chuan_wu');
if (patches[4].canonical_current_value.cautions_zh !== (herbs['herb.tao_ren'].cautions_zh ?? null)) verbatimBad.push('tao_ren');
if (JSON.stringify(patches[5].canonical_current_value.contraindications_zh) !== JSON.stringify(herbs['herb.xi_xin'].contraindications_zh)) verbatimBad.push('xi_xin');
if (JSON.stringify(patches[6].canonical_current_value.functions_zh) !== JSON.stringify(herbs['herb.chai_hu'].functions_zh)) verbatimBad.push('chai_hu');
if (JSON.stringify(patches[7].canonical_current_value.contraindications_zh) !== JSON.stringify(forms['formula.xiao_chai_hu_tang'].contraindications_zh)) verbatimBad.push('xiao_chai_hu_tang');
check('T4_8_patches_verbatim_match_canonical_main', patches.length === 8 && verbatimBad.length === 0, `patches=${patches.length}/8, verbatim_mismatches=${verbatimBad.length}`);

// T5: Required fields & 4-layer evidence separation on all 8 patches
const structBad = patches.filter(x =>
  !x.applicable_herb_or_product ||
  !x.proposed_value || !Object.keys(x.proposed_value).length ||
  !x.exact_source_locators?.length ||
  !x.evidence_separation_matrix?.single_herb_human_evidence ||
  !x.evidence_separation_matrix?.compound_formula_human_evidence ||
  !x.evidence_separation_matrix?.animal_or_in_vitro_only_do_not_extrapolate ||
  !x.evidence_separation_matrix?.evidence_limitations ||
  x.review_status !== 'draft'
);
check('T5_required_fields_and_evidence_separation', structBad.length === 0, `complete=${patches.length - structBad.length}/8`);

// T6: Manifest SHA-256 integrity
const shaBad = [];
for (const d of (manifest.deliverables || [])) {
  const full = path.join(ROOT, d.file);
  const actual = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
  if (actual !== d.sha256) shaBad.push(d.file);
}
check('T6_manifest_sha256_integrity', shaBad.length === 0 && (manifest.deliverables || []).length >= 6, `checked=${(manifest.deliverables||[]).length}, mismatches=${shaBad.length}`);

const passed = results.filter(r => r.pass).length;
console.log(`\nSUMMARY: ${passed}/${results.length} PASS`);
if (passed !== results.length) process.exit(1);
