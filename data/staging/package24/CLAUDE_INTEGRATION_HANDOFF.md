# Claude Integration Handoff — Package 24 Rev 3 (2026-12-28)

- **Repository:** `guot-beep/acuting-os`
- **Base `origin/main` SHA:** `5a0402604d14419d9199ca3d0f8a42a3ccdae6f5` (`5a040260`)
- **Governance Registration Commit:** `9ff81b3fd055fa599056f649c12b46f33d1ce94b` (`9ff81b3f`, 2026-12-27)
- **Canonical Integration Queue (Sole Authority):** [`docs/INTEGRATION_QUEUE.md`](../../../docs/INTEGRATION_QUEUE.md) backed by `data/ingest/review_queue.json` (`1d2c103b`). Package 24 does **not** establish a competing queue.
- **Sole Official Integration Owner:** Claude Code (Ting 2026-12-25 ruling)
- **Production Authorization:** `NOT_GRANTED` · **Mode B:** `DISABLED` · **AcuTing Play:** `OUT_OF_SCOPE`
- **Verification Label:** `LOCAL_TEST_VERIFIED` (no `LIVE_VERIFIED` claim)

## 1. Delta vs Canonical `INTEGRATION_QUEUE.md` (`1d2c103b` → `5a040260`)

| Area | Canonical Queue (`1d2c103b`) | Observed State (2026-12-28 @ `5a040260`) | Integration Impact |
|---|---|---|---|
| `origin/main` | `1d2c103b` | `5a040260` (includes `964990cf` checkout education UI, `36a63977` PR #142 `codex/p11-course-review`, `ee721362`, `ff6e5076`) | Re-baseline queue checks on `5a040260` |
| `package20` | Awaiting Antigravity 31 cards / 80 edits from `4e20c086` | **CLAUDE_OWNED:** `origin/claude/p20-r4-edits-20261228` @ `613087a9` (Ting 2026-12-28「P20 你改」; 31/31 cards, 80/80 edits, `REVIEW_ONLY`) | Ready for SOL Round 3 review; do **not** merge legacy `b719c5b3` |
| `codex/p11-course-review` | Listed outside queue (`4f4b16d6`) | Merged via PR #142 (`36a63977`) | Remove from "outside queue" on next queue rebuild |
| Claude SOL Verdict Branches | Not yet in `review_queue.json` | `claude/sol-needling-verdict-20261227` @ `eaf88150` (N4 12 pts + HOLD 22 pts); `claude/sol-e1-e2-fix-20261228` @ `4928b74d` (E1-E2 94 sentences + `live_stroke_wording`) | Must precede or reconcile with overlapping P17 / P18 / P21 items |
| `package13_batch2` × `main` | Recorded 2 blocked `sources` items in handoff table | Resolved 2026-12-28 per `INTEGRATION_QUEUE.md` (0 blocked) | Unblocked for SOL/Ting queue |
| `package22` (D42) | 10 extension exams returned for repair before SOL | D42 approved Core 50 + Extension 10; Antigravity repairing 10 cards in Phase 3 of 2026-12-28 dispatch | Claude must add `tier` schema & lock Core-50 denominator before landing any Extension card |
| Patient Education UI | Previously `NOT_CONNECTED` | `index.html` loads `patient-education-{contract,ui,checkout}.js` (`964990cf`); `build-data.js` emits `data/generated/patient_education.js` (0/0 approved modules) | Keep Mode B `DISABLED`; R4 15 modules remain unapproved |

## 2. Active Conflict Guards (Zero Blind Merges)

1. **P13 × P22 (`sign_symptom_ids`, 6 cards):** Apply P13 before P22 (P13 uses `fill` and requires empty fields). For the 4 divergent cards (`cond.diabetic_neuropathy`, `cond.de_quervain`, `cond.ankle_sprain`, `cond.thoracic_outlet_syndrome`), adjudicate exact symptom lists explicitly — never blind-union.
2. **P13 (body) × P21 (red-flag `field_sources`, 14 cards):** Keep source-to-claim alignment verified after body updates.
3. **P12 Legacy & Main-65 Safety ZH:** Fully superseded by `c2_live_drug_monitoring_20261224` + `c3_live_drug_safety_20261224` (`608e6e20`) and `package12_atomic` (apply taxonomy before 152 drug cards so blocked drops 111 → 0).
4. **P21 Acupoints:** Exclude `ST28.cautions_en` (superseded by `pregnancy_en_20261223/course_10.patch.json`) and all 54 moxa items (online `03e1d73b` already authoritative).

## 3. Fresh Local Validation Snapshot (`5a040260`, `LOCAL_TEST_VERIFIED`)

- `validate-interactions.js`: PASS (225 ids, 0 warnings, 0 failures)
- `validate-language-render.js`: PASS (exit 0)
- `validate-study-cee.js`: PASS (2,906 items; exam bank = 50)
- `validate-school-study-ui.js`: PASS (17 domains, 5 gaps, 28 groups, 1,001 checks)
- `validate-knowledge-explorer.js`: PASS (155/155 symptoms, 6,379 direct pairs, 5 unresolved pairs, 2 zero-link symptoms: `sym.lumbar_soreness`, `sym.myalgia`)
- `test-unified-search.js`: PASS (20 seed queries + 12 assertions)
- `test-point-condition-links.js`: PASS (2,868 items)
- `test-patient-education-ui.js`: PASS (167 assertions)
- `test-patient-education-contract.js`: PASS (112 assertions)
- `test-education-data-layer.js`: PASS (13/13)
- `report-render-translation-gaps.js`: 880 rows (`cond:2, drug:33, ear:174, ex:1, formula:8, herb:610, pattern:2, sym:9, tdis:41`)
- Playwright browser suite: `NOT_TESTED` (Playwright absent in Windows host workspace)
