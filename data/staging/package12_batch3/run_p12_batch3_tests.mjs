import fs from 'fs';
import crypto from 'crypto';
import { execSync } from 'child_process';

const dir = 'data/staging/package12_batch3';
const pack = JSON.parse(fs.readFileSync(`${dir}/pharmacology_expansion_batch3_28.json`, 'utf8'));
const dedup = JSON.parse(fs.readFileSync(`${dir}/sol_216_pharmacology_dedup_ledger.json`, 'utf8'));
const tax = JSON.parse(fs.readFileSync(`${dir}/new_taxonomy_candidates_batch3.json`, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(`${dir}/master_manifest.json`, 'utf8'));

const mainDrugs = JSON.parse(fs.readFileSync('data/pharmacology/drugs.json', 'utf8'));
const mainIds = new Set((mainDrugs.records || mainDrugs).map(d => d.id));
const mainRxcuis = new Set((mainDrugs.records || mainDrugs).map(d => String(d.rxnorm_rxcui || '')));

const b1 = JSON.parse(execSync('git show antigravity/p12-pharmacology-batch1-20261216:data/staging/package12/pharmacology_expansion_batch1_25.json', { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }));
const b2 = JSON.parse(execSync('git show antigravity/p12-pharmacology-batch2-20261216:data/staging/package12_batch2/pharmacology_expansion_batch2_25.json', { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }));
const b1Ids = new Set(b1.records.map(r => r.id));
const b2Ids = new Set(b2.records.map(r => r.id));
const b1Rxcuis = new Set(b1.records.map(r => String(r.rxnorm_rxcui)));
const b2Rxcuis = new Set(b2.records.map(r => String(r.rxnorm_rxcui)));

const cjkRe = /[\u4e00-\u9fff]/;
let failures = 0;
function check(name, cond, detail = '') {
  if (cond) console.log(`  [PASS] ${name}${detail ? ' — ' + detail : ''}`);
  else { failures++; console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

console.log('=== AcuTing OS Package 12 Batch 3 Verification Suite ===');
check('T1 Record count == 28', pack.records.length === 28, `found=${pack.records.length}`);

const seenIds = new Set();
const seenRxcuis = new Set();
let dupIds = 0, dupRxcuis = 0, missingMeta = 0, boxedMismatch = 0, pregMissing = 0, bilingErr = 0, excerptEmpty = 0, draftErr = 0;

for (const r of pack.records) {
  if (seenIds.has(r.id) || mainIds.has(r.id) || b1Ids.has(r.id) || b2Ids.has(r.id)) dupIds++;
  seenIds.add(r.id);
  const rx = String(r.rxnorm_rxcui || '');
  if (!rx || seenRxcuis.has(rx) || mainRxcuis.has(rx) || b1Rxcuis.has(rx) || b2Rxcuis.has(rx)) dupRxcuis++;
  seenRxcuis.add(rx);

  if (!['IN', 'MIN'].includes(r.rxnorm_tty) || !r.dailymed_setid || !r.medlineplus_url?.startsWith('https://medlineplus.gov/druginfo/meds/')) missingMeta++;
  if (r.has_boxed_warning && (!r.boxed_warning_en?.length || !r.boxed_warning_zh?.length || !r.evidence_sources?.dailymed_spl?.section_excerpts_verbatim?.boxed_warning)) boxedMismatch++;
  if (!r.has_boxed_warning && (r.boxed_warning_en?.length || r.boxed_warning_zh?.length)) boxedMismatch++;
  if (!r.pregnancy_lactation_en || !r.pregnancy_lactation_zh || !r.dosage_forms_and_routes_en || !r.dosage_forms_and_routes_zh) pregMissing++;

  // Bilingual hygiene: all _zh fields have CJK, all _en fields have zero CJK
  for (const [k, v] of Object.entries(r)) {
    const vals = Array.isArray(v) ? v : (typeof v === 'string' ? [v] : []);
    if (k.endsWith('_zh')) {
      for (const s of vals) if (typeof s === 'string' && s.trim() && !cjkRe.test(s)) bilingErr++;
    } else if (k.endsWith('_en')) {
      for (const s of vals) if (typeof s === 'string' && cjkRe.test(s)) bilingErr++;
    }
  }
  const ex = r.evidence_sources?.dailymed_spl?.section_excerpts_verbatim || {};
  if (Object.keys(ex).length < 4) excerptEmpty++;
  if (r.review_status !== 'draft') draftErr++;
}

check('T2 Zero duplicate IDs vs main + B1 + B2 + self', dupIds === 0, `dups=${dupIds}`);
check('T3 Zero duplicate or empty RxCUIs vs main + B1 + B2 + self', dupRxcuis === 0, `dupOrEmpty=${dupRxcuis}`);
check('T4 28/28 RxNorm IN/MIN + DailyMed setid + exact MedlinePlus URL', missingMeta === 0, `missing=${missingMeta}`);
check('T5 Boxed warning parity + LOINC 34066-1 excerpt consistency', boxedMismatch === 0, `mismatch=${boxedMismatch}`);
check('T6 28/28 dosage forms/routes + §8 pregnancy/lactation bilingual present', pregMissing === 0, `missing=${pregMissing}`);
check('T7 Bilingual purity (0 EN with CJK, 0 ZH without CJK) + >=4 clean SPL excerpts', bilingErr === 0 && excerptEmpty === 0, `bilingErr=${bilingErr}, sparseExcerpt=${excerptEmpty}`);
check('T8 SOL 216 dedup arithmetic exact',
  dedup.counts.already_on_main_within_sol_216 + dedup.counts.staged_in_batch1_within_sol_216 + dedup.counts.staged_in_batch2_within_sol_216 + dedup.counts.staged_in_batch3_within_sol_216 + dedup.counts.remaining_truly_missing_from_sol_216 === dedup.counts.sol_216_total,
  `58+25+22+28+83=${dedup.counts.sol_216_total}`
);

let shaMismatch = 0;
for (const f of manifest.deliverable_files) {
  const buf = fs.readFileSync(f.path);
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (sha !== f.sha256 || buf.length !== f.bytes) shaMismatch++;
}
check('T9 Manifest SHA-256 & byte integrity + draft governance', shaMismatch === 0 && draftErr === 0 && pack.production_authorization === 'NOT_GRANTED', `shaMismatch=${shaMismatch}, draftErr=${draftErr}`);

console.log(`\nSummary: ${9 - failures}/9 checks passed (failures=${failures})`);
process.exit(failures === 0 ? 0 : 1);
