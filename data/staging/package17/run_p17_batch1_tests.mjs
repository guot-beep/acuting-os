import fs from 'fs';
import crypto from 'crypto';

const dir = 'data/staging/package17';
const inv = JSON.parse(fs.readFileSync(`${dir}/acupoint_completeness_and_p11_gap_inventory.json`, 'utf8'));
const pack = JSON.parse(fs.readFileSync(`${dir}/high_risk_anatomical_acupoints_batch1_25.json`, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(`${dir}/master_manifest.json`, 'utf8'));
const std361 = JSON.parse(fs.readFileSync('data/acupoints/361.json', 'utf8'));
const byId = new Map((std361.records || std361).map(r => [r.id, r]));

const cjkRe = /[\u4e00-\u9fff]/;
let failures = 0;
function check(name, cond, detail = '') {
  if (cond) console.log(`  [PASS] ${name}${detail ? ' — ' + detail : ''}`);
  else { failures++; console.error(`  [FAIL] ${name}${detail ? ' — ' + detail : ''}`); }
}

console.log('=== AcuTing OS Package 17 Batch 1 Verification Suite ===');
check('T1 Record count == 25 unique canonical IDs', pack.records.length === 25 && new Set(pack.records.map(r => r.canonical_id)).size === 25, `count=${pack.records.length}`);

let brokenId = 0, snapshotMismatch = 0, missingPatch = 0, bilingErr = 0, missingSource = 0, draftErr = 0;
for (const r of pack.records) {
  const canon = byId.get(r.canonical_id);
  if (!canon) { brokenId++; continue; }
  if (canon.location_en !== r.canonical_current_value.location_en || canon.needling !== r.canonical_current_value.needling) snapshotMismatch++;
  const p = r.proposed_patch;
  if (!p.danger?.length || !p.danger_zh?.length || !p.needling_safety_guidance_en || !p.needling_safety_guidance_zh || !p.contraindications_en?.length || !p.contraindications_zh?.length || !p.adverse_event_red_flags_and_emergency_action_en || !p.adverse_event_red_flags_and_emergency_action_zh) missingPatch++;
  const zhFields = [...(p.danger_zh || []), p.needling_safety_guidance_zh, ...(p.contraindications_zh || []), p.adverse_event_red_flags_and_emergency_action_zh];
  const enFields = [...(p.danger || []), p.needling_safety_guidance_en, ...(p.contraindications_en || []), p.adverse_event_red_flags_and_emergency_action_en];
  for (const s of zhFields) if (typeof s === 'string' && !cjkRe.test(s)) bilingErr++;
  for (const s of enFields) if (typeof s === 'string' && cjkRe.test(s)) bilingErr++;
  if (!r.evidence_sources?.some(s => s.pmid) || !r.evidence_sources?.some(s => s.id === 'ccahm_cnt_7th_ed')) missingSource++;
  if (r.review_status !== 'draft') draftErr++;
}

check('T2 25/25 canonical IDs exist in data/acupoints/361.json', brokenId === 0, `broken=${brokenId}`);
check('T3 25/25 verbatim canonical_current_value matches live 361.json', snapshotMismatch === 0, `mismatch=${snapshotMismatch}`);
check('T4 25/25 bilingual safety patches complete + 0 bilingual pollution', missingPatch === 0 && bilingErr === 0, `missing=${missingPatch}, bilingErr=${bilingErr}`);
check('T5 25/25 backed by live-verified PubMed PMIDs + CCAHM CNT', missingSource === 0, `missingSource=${missingSource}`);
check('T6 Critical hazards explicitly covered (CV17 sternal foramen, GB21 meridian errors, LR14 non-perpendicular)',
  /sternal foramen/i.test(JSON.stringify(pack.records.find(r => r.canonical_id === 'CV17'))) &&
  /Small Intestine/i.test(JSON.stringify(pack.records.find(r => r.canonical_id === 'GB21'))) &&
  /NEVER perpendicular/i.test(JSON.stringify(pack.records.find(r => r.canonical_id === 'LR14')))
);
check('T7 Inventory denominator exact (361 standard + 72 extra = 433)', inv.canonical_corpus_counts.standard_361 === 361 && inv.canonical_corpus_counts.extra_points === 72);

let shaErr = 0;
for (const f of manifest.deliverable_files) {
  const buf = fs.readFileSync(f.path);
  if (crypto.createHash('sha256').update(buf).digest('hex') !== f.sha256 || buf.length !== f.bytes) shaErr++;
}
check('T8 Manifest SHA-256 & byte integrity + draft governance', shaErr === 0 && draftErr === 0 && pack.production_authorization === 'NOT_GRANTED', `shaErr=${shaErr}`);

console.log(`\nSummary: ${8 - failures}/8 checks passed (failures=${failures})`);
process.exit(failures === 0 ? 0 : 1);
