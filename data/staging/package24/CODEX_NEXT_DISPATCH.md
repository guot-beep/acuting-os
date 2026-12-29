# Codex Next UI/UX Dispatch — Concrete Executable Tasks (Package 24 Rev 3, 2026-12-28)

- **Base `origin/main` SHA:** `5a0402604d14419d9199ca3d0f8a42a3ccdae6f5` (`5a040260`)
- **Governance Commit:** `9ff81b3fd055fa599056f649c12b46f33d1ce94b` (D42 SWCS Two-Tier approved; Mode B `DISABLED`)
- **Production Authorization:** `NOT_GRANTED` (zero UI/code mutations by Antigravity)
- **AcuTing Play:** Strictly `OUT_OF_SCOPE`
- **Verification Label:** `LOCAL_TEST_VERIFIED` (browser Playwright checks remain `NOT_TESTED`)

## Priority 1 — SWCS Two-Tier UI Isolation (D42 Approved Architecture)
- **Rule (D42):** `Core Exam = 50` and `Clinical Extension = 10` are strictly independent and must never be mixed in progress denominators or CEE scorecards.
- **Task:** Coordinate with Claude's `tier` field schema addition so `js/study-cee.js` and `#ws/study` keep Core Exam denominator fixed at `50` and display Clinical Extension cards in a separate opt-in section once SOL approves them.
- **Baseline (`5a040260`):** `validate-study-cee.js` PASS (2,906 items; `exam: 50`); `validate-school-study-ui.js` PASS (1,001 checks).

## Priority 2 — Knowledge Explorer Unresolved Pairs (5) & Zero-Link Symptoms (2)
- **Evidence (`validate-knowledge-explorer.js` on `5a040260`, `LOCAL_TEST_VERIFIED`):**
  - 5 unresolved direct pairs:
    - `pattern.stone_lin -> formula.shi_wei_san`
    - `pattern.qi_lin_excess -> formula.chen_xiang_san`
    - `pattern.cloudy_lin -> formula.bi_xie_fen_qing_yin`
    - `pattern.fatigue_lin -> formula.wu_bi_shan_yao_wan`
    - `formula.zi_xue_dan -> herb.qing_mu_xiang` (deprecated aristolochic-acid toxic herb — render explicit safety-ban notice, **never** auto-substitute `herb.mu_xiang`)
  - 2 zero-link symptoms: `sym.lumbar_soreness`, `sym.myalgia`.
- **Task:** Ensure `js/knowledge-explorer.js` displays clean honest notices for missing/deprecated cards rather than dead clicks.

## Priority 3 — Playwright Responsive & Round-Trip Browser Verification (`NOT_TESTED` Locally)
- **Evidence:** Static/Node checks pass on `5a040260`, while `scripts/run-browser-checks.js` and `scripts/validate-education-roundtrip.js` are `NOT_TESTED` in non-Playwright host shells.
- **Task:** Run Chromium matrix (`375 / 390 / 768 / 1280 / 1440 px`, EN + ZH) across checkout patient education (`964990cf`), `#ws/study` (post-PR #142 `36a63977`), and Knowledge Explorer. Verify zero horizontal overflow and zero unlabeled Chinese strings in EN mode.

## Priority 4 — Render Translation Gaps (880 Live Rows at `5a040260`)
- **Evidence (`report-render-translation-gaps.js` on `5a040260`):** 880 rows (`cond:2, drug:33, ear:174, ex:1, formula:8, herb:610, pattern:2, sym:9, tdis:41`), down from 881.
- **Task:** Verify fallback badges ("原文中文" / "English source") render cleanly on all 880 rows with zero blank cards or raw internal IDs, prioritizing `herb.fu_xiao_mai.contraindications` (EN missing) and 33 drug `gap_note` EN entries.

## Priority 5 — Patient Education Checkout Guardrails (Mode B `DISABLED`)
- **Evidence:** `index.html` loads `js/patient-education-{contract,ui,checkout}.js` (`964990cf`); `test-patient-education-ui.js` PASS 167; `test-patient-education-contract.js` PASS 112; `test-education-data-layer.js` PASS 13/13; `modules.json` holds 0/0 approved modules.
- **Task:** Confirm checkout UI never exposes unapproved R4 modules, never falls back to English for missing non-EN/ZH locales (`TRANSLATION_MISSING`), and keeps Mode B strictly `DISABLED`.
