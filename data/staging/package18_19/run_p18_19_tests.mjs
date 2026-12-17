import fs from 'fs';
import crypto from 'crypto';

const dir = 'data/staging/package18_19';
const labs = JSON.parse(fs.readFileSync(`${dir}/lab_medicine_panel_24_bilingual.json`, 'utf8'));
const img = JSON.parse(fs.readFileSync(`${dir}/imaging_modalities_and_report_terms_bilingual.json`, 'utf8'));
const exams = JSON.parse(fs.readFileSync(`${dir}/physical_exam_expansion_beyond_swcs2_50.json`, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(`${dir}/master_manifest.json`, 'utf8'));

const condsRaw = JSON.parse(fs.readFileSync('data/pathology/condition_canon_shortlist.json', 'utf8'));
const validCondIds = new Set((condsRaw.records || condsRaw).map(c => c.id));
const canonExams = JSON.parse(fs.readFileSync('data/exams/clinical_exams.json', 'utf8'));
const canonExamIds = new Set((canonExams.records || canonExams).map(e => e.id));

const cjkRe = /[\u4e00-\u9fff]/;
const forbiddenDxZh = /確診|診斷為/;
let failures = 0;
function check(name, cond, detail = '') {
  if (cond) console.log(`  [PASS] ${name}${detail ? ' — ' + detail : ''}`);
  else { failures++; console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

console.log('=== AcuTing OS Package 18/19/30/31 Diagnostics Verification Suite ===');
check('T1 Lab count == 24 unique IDs with exact MedlinePlus URLs',
  labs.records.length === 24 && new Set(labs.records.map(r => r.id)).size === 24 &&
  labs.records.every(r => r.medlineplus_url?.startsWith('https://medlineplus.gov/') && r.units_us && r.units_si && r.reference_vs_diagnostic_note_en && r.reference_vs_diagnostic_note_zh),
  `labs=${labs.records.length}`
);

check('T2 Imaging count == 4 modalities + 7 report terms (with Brinjikji 2015, Fardon 2014, BI-RADS)',
  img.modalities.length === 4 && img.report_terminology.length === 7 &&
  /25430861/.test(JSON.stringify(img)) && /24768732/.test(JSON.stringify(img)) && /28131457/.test(JSON.stringify(img)),
  `modalities=${img.modalities.length}, terms=${img.report_terminology.length}`
);

const dupExam = exams.records.filter(e => canonExamIds.has(e.id));
check('T3 Non-SWCS2 physical exams == 15 with 0 overlap against canonical 50/50',
  exams.records.length === 15 && dupExam.length === 0 && canonExamIds.size === 50,
  `new=${exams.records.length}, canon=${canonExamIds.size}, overlap=${dupExam.length}`
);

// Check all cond.* references across all 3 files
let brokenConds = [];
for (const r of labs.records) for (const cid of (r.related_condition_ids || [])) if (!validCondIds.has(cid)) brokenConds.push(cid);
for (const r of img.report_terminology) for (const cid of (r.related_condition_ids || [])) if (!validCondIds.has(cid)) brokenConds.push(cid);
for (const r of exams.records) for (const cid of (r.supports_condition_ids || [])) if (!validCondIds.has(cid)) brokenConds.push(cid);
check('T4 Zero broken canonical cond.* references across labs + imaging + exams', brokenConds.length === 0, `broken=${brokenConds.length}`);

// Check D38 non-diagnostic _zh rule + bilingual purity
let d38Violations = 0, bilingErr = 0;
function scanObj(obj) {
  if (!obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj)) {
    if (Array.isArray(v)) {
      for (const item of v) {
        if (typeof item === 'string') {
          if (k.endsWith('_zh')) {
            if (!cjkRe.test(item)) bilingErr++;
            if (forbiddenDxZh.test(item)) d38Violations++;
          } else if (k.endsWith('_en')) {
            if (cjkRe.test(item)) bilingErr++;
          }
        } else scanObj(item);
      }
    } else if (typeof v === 'string') {
      if (k.endsWith('_zh')) {
        if (v.trim() && !cjkRe.test(v)) bilingErr++;
        if (forbiddenDxZh.test(v)) d38Violations++;
      } else if (k.endsWith('_en')) {
        if (cjkRe.test(v)) bilingErr++;
      }
    } else scanObj(v);
  }
}
scanObj(labs); scanObj(img); scanObj(exams);
check('T5 D38 non-diagnostic _zh compliance (0 "確診"/"診斷為" in _zh)', d38Violations === 0, `violations=${d38Violations}`);
check('T6 Bilingual purity across all 3 files (0 EN with CJK, 0 ZH without CJK)', bilingErr === 0, `bilingErr=${bilingErr}`);

// Check study_population on all 15 exams & HINTS operator limitation
const allPop = exams.records.every(e => e.accuracy?.study_population && e.cautions_en && e.cautions_zh && e.sources?.length);
const hintsOk = /32167642/.test(JSON.stringify(exams.records.find(e => e.id === 'exam.hints_plus')));
check('T7 All 15 exams document study_population + cautions + sources (incl. HINTS Ohle 2020 limit)', allPop && hintsOk);

let shaErr = 0;
for (const f of manifest.deliverable_files) {
  const buf = fs.readFileSync(f.path);
  if (crypto.createHash('sha256').update(buf).digest('hex') !== f.sha256 || buf.length !== f.bytes) shaErr++;
}
check('T8 Manifest SHA-256 & byte integrity + draft/NOT_GRANTED governance',
  shaErr === 0 && labs.production_authorization === 'NOT_GRANTED' && img.production_authorization === 'NOT_GRANTED' && exams.production_authorization === 'NOT_GRANTED',
  `shaErr=${shaErr}`
);

console.log(`\nSummary: ${8 - failures}/8 checks passed (failures=${failures})`);
process.exit(failures === 0 ? 0 : 1);
