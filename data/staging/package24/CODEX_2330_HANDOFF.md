# Codex 23:30 PST Handoff — Browser QA & UI Engineering Queue (2026-12-28)

- **Base `origin/main` SHA:** `5a0402604d14419d9199ca3d0f8a42a3ccdae6f5` (`5a040260`)
- **Verification Label:** `LOCAL_TEST_VERIFIED` (real headless Chromium executed on local build; zero `LIVE_VERIFIED` claims)
- **Ownership:** `UI implementation = CODEX_OWNED`. Antigravity made **0 edits** to UI / CSS / JS / scripts.
- **Hard Exclusions:** `AcuTing Play = OUT_OF_SCOPE` · `Mode B = DISABLED` · `Production Authorization = NOT_GRANTED`

## 1. Real Chromium Browser QA Results (Executed on `5a040260`)

### Official Repo Suites — ALL PASS
- **`node scripts/run-browser-checks.js`:** **6 / 6 PASS** (`RUN_BROWSER_CHECKS_EC=0`)
  - `validate-condition-preview.js`: PASS (18s; 375/390/768/1280/1440px × english & bilingual)
  - `validate-language-render.js`: PASS (117s; 37 checks)
  - `validate-preshift-return-ui.js`: PASS (21s; 375/390/1280px, `scrollDrift=0`)
  - `validate-reader-resilience.js`: PASS (6s; delayed/offline/touch/keyboard/restored/zoom=2)
  - `validate-study-preview.js`: PASS (78s; 390/1280px × bilingual & english, `exams: 50`)
  - `validate-workspace-display.js`: PASS (126s; 190 checks)
- **`node scripts/validate-education-roundtrip.js`:** **22 / 22 PASS** (`EDU_ROUNDTRIP_EC=0`, synthetic patient fixtures only; 1 optional `OLD_ROOT` check skipped)

### Custom 18-Cell Matrix (Desktop 1440 / Tablet 768 / Mobile 390 × Study Hub / Knowledge Explorer / Patient Education Prototype × Bilingual/ZH & English)
- **Result:** **16 / 18 PASS**
- **JS `pageerror` count:** **0**
- **Horizontal document overflow (>2px):** **0 / 18** cells
- **Detailed raw matrix JSON:** `data/staging/package24/browser_qa_readonly_report_20261228.json`

### Exact Copy-Paste Reproduction Commands (Windows PowerShell)
```powershell
$env:PLAYWRIGHT_DIR="C:\Users\guoti\AppData\Local\npm-cache\_npx\31e32ef8478fbf80\node_modules\playwright"
$env:CHROMIUM_EXE="C:\Users\guoti\AppData\Local\ms-playwright\chromium-1255\chrome-win64\chrome.exe"
node scripts/build-site.js
node scripts/run-browser-checks.js
node scripts/validate-education-roundtrip.js
```

## 2. Reproducible UI / Bilingual / Accessibility Issues Found

1. **`QA-UI-01` (MEDIUM — English Mode Dynamic Re-Render Bug & Hardcoded Chinese):**
   - **Files:** `app.js:2371` and `app.js:8886`
   - **Repro:** Open `http://127.0.0.1:<port>/#ws/study` and toggle to English mode (`#modeEnglishBtn`).
   - **Observed:** The `127.0.0.1` vs `localhost` origin-mismatch warning banner (`app.js:2371`) does NOT re-render to English when switching display mode after initial load (remains Chinese: `⚠️ 你正以 127.0.0.1 開啟本系統...`). Additionally, `app.js:8886` renders a hardcoded Chinese `<p>` notice without `modeText()`.
   - **Fix:** Re-invoke origin-banner text update inside the display-mode toggle handler, and wrap `app.js:8886` in `modeText(zh, en)`.

2. **`QA-UI-02` (LOW — Closed Off-Canvas Nav Drawer Keyboard/A11y Hygiene):**
   - **File:** `index.html:40` (`#navClose` & slide-out nav drawer container)
   - **Observed:** When closed on 390px / 768px / 1440px viewports, 24 focusable `a` / `button` controls inside the slide-out drawer remain geometrically laid out offscreen right (`left: 400..716`).
   - **Fix:** Toggle `inert` (and `aria-hidden="true"` / `visibility: hidden`) on the drawer container when closed so keyboard Tab navigation cannot focus offscreen links; add Playwright keyboard-tab assertion.

3. **`QA-UI-03` (LOW — English Mode CJK Check Across Study Hub & Knowledge Explorer):**
   - Verify any remaining Chinese substrings detected in English mode on `#ws/study` and `#ws/symptom` (listed in `browser_qa_readonly_report_20261228.json`) are intentional source-labeled TCM glosses rather than unlocalized chrome.

## 3. Study Hub Improvements (Coordinate with Claude D42)

1. **D42 Two-Tier UI Separation:** Once Claude lands `tier: "core_exam" | "clinical_extension"` in `clinical_exams.json`, update `js/study-cee.js` so:
   - Core Exam denominator and CEE exam question bank stay strictly locked at **50** (`exam.cervical_compression` kept; `exam.spurling_test` dropped per SOL).
   - Approved Clinical Extension cards (**9 net-new** in current SOL review packet) render in a clearly separated opt-in section with a distinct badge and **never** alter Core 50 completion counts.
2. **SWCS 1 & SWCS 3 Honest Gap Cards:** Keep clear gap callouts for `cee.swcs1_skills` (0 cards), `cee.swcs3_labs` (0 cards), thoracic spine (0 exams), and 6 honestly unlinked knee/ITB exams (see `data/staging/package22/swcs_123_knowledge_gap_audit_20261228.json`).
3. **Knowledge Explorer Unresolved Pairs (5) & Zero-Link Symptoms (2):** Render explicit safety-ban notice for deprecated `formula.zi_xue_dan -> herb.qing_mu_xiang` (aristolochic acid; never auto-substitute) and clean missing-card notices for the 4 Lin formulas + `sym.lumbar_soreness` / `sym.myalgia`.

## 4. Patient Education Improvements (Mode B Stays `DISABLED`)

1. **Checkout Patient Education UI (`964990cf`):** Verify EN/ZH toggle parity inside checkout modal & print preview at 375/390/768/1440px (remember `PROJECT_LOG.md` noted passcode & checkout modal still had Chinese labels in EN mode).
2. **Non-Fallback Locale Guard:** Keep strict `TRANSLATION_MISSING` refusal for unapproved non-EN/ZH locales (never silently fall back to English) and keep Mode B strictly `DISABLED`.
3. **Old-vs-New Tab Round-Trip Guard:** Run `validate-education-roundtrip.js` with `OLD_ROOT` set to verify the 1 currently-skipped simultaneous-tab 409 conflict guard.

## 5. Recommended 2–3 Hour Codex Execution Plan (Post-23:30)

1. **(30 min)** Fix `QA-UI-01` (`app.js:2371` dynamic re-render + `app.js:8886` `modeText()`) and `QA-UI-02` (closed nav drawer `inert` / `visibility: hidden` a11y fix); add regression assertions.
2. **(45 min)** Rebase/coordinate `codex/sol-ui-readiness-isolated` (`ed5cd4fe`) after Claude lands `46cadf01` (`js/knowledge.js`) & `eaf88150` (`app.js`); verify `test-drug-interaction-render.js` & `validate-sol-ui.js` pass cleanly.
3. **(45 min)** Implement D42 Clinical Extension opt-in UI section in `js/study-cee.js` (strictly isolated from Core 50 denominator) once Claude merges D42 schema; add Playwright test asserting `exams === 50` in CEE bank even when extension cards exist.
4. **(30 min)** Polish EN-mode labels in checkout/passcode modals & Knowledge Explorer deprecated-herb safety badge (`herb.qing_mu_xiang`), then re-run full `run-browser-checks.js` + `validate-education-roundtrip.js`.
