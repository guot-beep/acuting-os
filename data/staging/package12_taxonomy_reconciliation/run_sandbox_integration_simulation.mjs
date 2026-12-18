#!/usr/bin/env node
/**
 * Reproducible zero-mutation sandbox integration simulator for P12 Taxonomy Reconciliation:
 *   1. Verifies p12_b5_b6_taxonomy_reconciled.patch.json against clean repo root (70/70, 0 blocked)
 *   2. Copies canonical data/ into an isolated os.tmpdir() sandbox (NEVER mutates repo files)
 *   3. Applies all 70 reconciled taxonomy items in sandbox via scripts/knowledge-ingest.js --root
 *   4. Runs scripts/knowledge-ingest.js check --root <sandbox> on BOTH P12 B5 (28 drugs) & B6 (27 drugs)
 *   5. Asserts 28/28 B5 + 27/27 B6 = 55/55 drugs achieve 0 blocked (0 unknown_id_reference)
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const INGEST_SCRIPT = path.join(REPO_ROOT, 'scripts', 'knowledge-ingest.js');
const TAX_PATCH_PATH = path.join(__dirname, 'p12_b5_b6_taxonomy_reconciled.patch.json');

function runIngestJson(args) {
  const out = execFileSync(process.execPath, [INGEST_SCRIPT, ...args, '--json'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 25 * 1024 * 1024
  });
  return JSON.parse(out);
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'acuting-p12-recon-sim-'));
try {
  // Step 1: Clean main check of reconciled taxonomy patch
  const taxCheckClean = runIngestJson(['check', TAX_PATCH_PATH]);
  console.log('[Step 1] Clean main check of reconciled taxonomy:', taxCheckClean.summary);
  if (taxCheckClean.summary.blocked !== 0 || taxCheckClean.summary.total !== 70 || taxCheckClean.summary.needs_approval !== 70) {
    throw new Error(`Expected 70/70 needs_approval & 0 blocked, got: ${JSON.stringify(taxCheckClean.summary)}`);
  }

  // Step 2: Copy canonical data/ into isolated temp sandbox
  fs.cpSync(path.join(REPO_ROOT, 'data'), path.join(tmpRoot, 'data'), {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}staging`)
  });

  // Step 3: Ephemeral sandbox-only approval fixture (strictly in os.tmpdir(), NEVER in repo!)
  const taxDoc = JSON.parse(fs.readFileSync(TAX_PATCH_PATH, 'utf8'));
  const tmpApprovalPath = path.join(tmpRoot, 'sandbox_only_sim_approvals.json');
  fs.writeFileSync(tmpApprovalPath, JSON.stringify({
    contract: 'acuting-knowledge-approvals-v1',
    _simulation_only_ephemeral: true,
    package_id: taxDoc.package_id,
    batch: taxDoc.batch,
    approvals: { '*': { architecture: 'approved' } }
  }, null, 2));

  const applyRes = runIngestJson(['apply', TAX_PATCH_PATH, '--root', tmpRoot, '--approvals', tmpApprovalPath]);
  console.log('[Step 2] Sandbox apply summary:', applyRes.summary, '| written files:', applyRes.written);
  const postTax = runIngestJson(['check', TAX_PATCH_PATH, '--root', tmpRoot, '--approvals', tmpApprovalPath]);
  console.log('[Step 2b] Sandbox post-apply idempotency check:', postTax.summary);
  if (postTax.summary.already_applied !== 70 || postTax.summary.blocked !== 0) {
    throw new Error(`Expected 70 already_applied / 0 blocked in sandbox, got: ${JSON.stringify(postTax.summary)}`);
  }

  // Step 4: Extract P12 B5 (28 drugs) & B6 (27 drugs) patches from remote branches into tmpRoot and check!
  const b5Path = path.join(tmpRoot, 'p12_batch5_28_drugs.patch.json');
  const b6Path = path.join(tmpRoot, 'p12_batch6_27_drugs.patch.json');
  fs.writeFileSync(b5Path, execSync('git show origin/antigravity/p12-pharmacology-batch5-20261216:data/staging/package12_batch5/p12_batch5_28_drugs.patch.json', { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 }));
  fs.writeFileSync(b6Path, execSync('git show origin/antigravity/p12-pharmacology-batch6-20261216:data/staging/package12_batch6/p12_batch6_27_drugs.patch.json', { cwd: REPO_ROOT, encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 }));

  const b5Sim = runIngestJson(['check', b5Path, '--root', tmpRoot]);
  const b6Sim = runIngestJson(['check', b6Path, '--root', tmpRoot]);
  console.log('[Step 3] Sandbox check P12 Batch 5 (28 drugs):', b5Sim.summary);
  console.log('[Step 4] Sandbox check P12 Batch 6 (27 drugs):', b6Sim.summary);

  if (b5Sim.summary.blocked !== 0 || b5Sim.summary.needs_approval !== 28) {
    throw new Error(`B5 sandbox check failed: ${JSON.stringify(b5Sim.summary)}`);
  }
  if (b6Sim.summary.blocked !== 0 || b6Sim.summary.needs_approval !== 27) {
    throw new Error(`B6 sandbox check failed: ${JSON.stringify(b6Sim.summary)}`);
  }

  console.log('=== SANDBOX INTEGRATION SIMULATION PASS ===');
  console.log('Reconciled Taxonomy: 70/70 applied (0 blocked) -> P12 B5: 28/28 待核准 (0 blocked) + P12 B6: 27/27 待核准 (0 blocked) = 55/55 drugs 0 blocked!');
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
