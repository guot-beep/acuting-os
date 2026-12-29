# D42 SWCS Two-Tier Implementation Spec for Claude Code (Read-Only Recommendation)

- **Owner:** Claude Code (`D42 implementation = CLAUDE_OWNED`). Antigravity made **0 edits** to canonical data, validators, or UI scripts.
- **Governance Basis:** Ting D42 approval (2026-12-25, registered in `9ff81b3f`) + SOL Spurling deduplication approval (2026-12-28).
- **Invariants:** `Core Exam = 50` (strictly fixed; retains `exam.cervical_compression`), `Clinical Extension = 9` net-new (`exam.spurling_test` dropped). Both tiers are independent and **never** mixed in progress or CEE denominators.

## 1. Schema Changes (`data/exams/clinical_exams.json`)

1. Add top-level `tier_vocabulary`:
   ```json
   "tier_vocabulary": {
     "core_exam": "SWCS2 Lab Core Exam (fixed denominator N=50; requires swcs2_lab#1-50)",
     "clinical_extension": "Clinical Extension Exam (independent tier; curriculum_refs must be empty [])"
   }
   ```
2. Backfill `"tier": "core_exam"` on all 50 existing records (or treat missing `tier` as `"core_exam"` during transition).
3. Register the **13** verified PubMed sources used by the 9 net-new extension cards in top-level `sources` (exact metadata ready in `data/staging/package22/master_manifest.json -> d42_two_tier_repair_20261228.proposed_new_sources_registry`).

## 2. Validator Updates (`scripts/validate-exam-standard.js`)

- Accept `e.tier` in `["core_exam", "clinical_extension"]` (fail if unknown value).
- Split `curriculum_refs` enforcement by `tier`:
  - If `tier === "core_exam"`: require `curriculum_refs` matching `/^swcs2_lab#([1-9]|[1-4]\d|50)$/`, unique across core records, and assert `stats.core_cards === 50` and `stats.core_curriculum_refs === 50`.
  - If `tier === "clinical_extension"`: **forbid** any `swcs2_lab#*` entry (require `curriculum_refs.length === 0`) so extension cards can never leak into Core 50 counts.
- Retain all existing clinical/evidence checks uniformly across BOTH tiers:
  - `field_sources` verbatim ≤60-word quotes for `procedure_en`, `positive_finding_en`, plus `limitations_en` and `cautions_en` whenever non-empty;
  - `accuracy` numeric figures must literally appear in `accuracy.quote_en` + non-empty `population_zh`;
  - `if_positive` must be `null` or fully sourced;
  - `L.scanZh` forbids `確診` / `診斷為`.
- Add 3 new negative-control cases to `--self-test`:
  1. `clinical_extension` card containing `swcs2_lab#1` → must FAIL.
  2. `core_exam` card missing `curriculum_refs` → must FAIL.
  3. Unknown `tier: "bonus"` → must FAIL.

## 3. Knowledge Ingest Registration (`scripts/knowledge-ingest.js`)

- Register `tier` in the allowed/displayed field list for the `clinical_exams` collection so `node scripts/knowledge-ingest.js check` runs with 0 unregistered-field warnings on `batch2_new_swcs_exams.patch.json`.

## 4. Study Hub / CEE Isolation (`js/study-cee.js` & `scripts/validate-study-cee.js`)

- In `js/study-cee.js`:
  - Filter SWCS2 Core Exam list and CEE question bank strictly with `const coreExams = allExams.filter(e => (e.tier || "core_exam") === "core_exam");`.
  - Keep CEE exam question bank fixed at **50** (`{"exam": 50}`).
  - Expose `clinical_extension` exams in a clearly labeled separate section ("臨床擴充檢查 / Clinical Extension (選修, 不計入 Core 50)") only after SOL + Ting approve cards.
- In `scripts/validate-study-cee.js`:
  - Assert `bank.exam === 50` regardless of how many `clinical_extension` records are landed.
