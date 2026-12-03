# AcuTing OS — Ocean Flow UI redesign

## Baseline / status — 2026-12-03

- Branch: `codex/ocean-flow-ui`; isolated worktree `C:/Users/guoti/.codex/worktrees/ocean-flow-ui/acupuncture-point-app`.
- Initial inspected main: `a3f723eda67c605d432fcf753ad8c8cede1a24fa`. Current integration base after fetch/rebase: `9d56fa4a31025cbcc4aa1db72996619d1f9b996b`.
- UI commits: `eb12db5b` (home/navigation), `57623039` (Phase B presentation), `2ecc9b8f` (tablet case overflow), `3e5a7942` (mobile pre-shift sizing). Later commits can be found with `git log --oneline -- docs/ACUTING_OCEAN_FLOW_UI_REDESIGN.md styles.css`.
- Old `C:/Projects/acupuncture-point-app` checkout on `codex/pattern-v2` and unrelated dirty work were preserved. Its older clinical shell is not the development baseline. Latest main includes Phase A private backlinks/cloud notes, B1/B2/B3 and Phase C data modules, plus the A5 keep-both fix; all retained.
- Local preview: `http://localhost:8799/`. Build: `node scripts/build-site.js`; run `npx wrangler dev --config wrangler.local.jsonc --local --ip 127.0.0.1 --port 8799 --persist-to C:/Projects/.ocean-flow-d1-20261202`. Restart Wrangler after a full build on Windows because replacing `dist` can invalidate its watcher. Claude uses 8811.
- This branch is a review preview, not a production deployment. No production D1 mutations, schema changes or medical-content edits. The existing Cloudflare build/deployment route is unchanged; local tests use the separate local D1 binding and loopback development authentication.

## First-batch information architecture

| Page / purpose | Three priorities | Primary / secondary action | Collapsible / consolidated |
|---|---|---|---|
| Home: begin today's clinical work | Today, last case, backup status | Pre-shift / continue, search | Seven library totals become quieter rows; brand and work area have distinct weight |
| Navigation: move between workspaces | Current workspace, clinical access, knowledge access | Five workspace links / full menu | Keep detailed destinations in existing menu; compact quick-action dock |
| Case: understand before treating | Patient summary, safety, previous actual visit | New SOAP / edit case | Visit brief moved out of advanced analysis; important cases get one deep-study panel instead of duplicate reflection views |
| SOAP: record this visit | S/O/A/P, carry-forward notice, actual scores | Save / cancel, previous visit | Previous visit reference collapses; carry-forward warning stays visible; scores do not inherit into new visits |
| Pre-shift: prepare today's visits | Schedule, safety, last assessment | Write SOAP / open case | Draft suggestions remain collapsible; same-day before/after link opens the existing visit |
| Learning queue: resolve real questions | Question, answer/status, source visit | Save own answer / visit or card link | Latest source visible; other sources grouped under disclosure |

Knowledge, outreach, journal and audit are the next batches. The full twelve-page audit is still in progress; this report does not claim all pages have been redesigned or accepted.

## Design system

- Reuse existing CSS variables: canvas `#F6FAFC`, white reading surface, pale water `#DFEDF2`, accent `#286B7E`, deep ocean `#234C60`, ink `#183B4B`, secondary text `#4F6875`. Clinical warning colors retain their meaning.
- Serif display typography for brand/major headings; existing sans-serif stack for controls, data and long text. Comfortable line height, fewer equally weighted outlines, restrained shadows.
- Home: generous two-column introduction and a single water-drop brand image derived from Ting's supplied artwork. Clinical forms: plain readable surfaces; no decorative background behind clinical data.
- Touch targets use at least 44px for the new controls and quick-action dock. Responsive grids use `minmax(0, 1fr)` and explicit wrapping for long bilingual strings.
- No new framework, font dependency, animation loop or parallel theme architecture. Existing theme variables carry the palette into other pages.
- Brand wording: “點滴經驗，匯成智慧之海。” / “Every drop of experience. An ocean of wisdom.”

## Changes and preserved behavior

- `app.js`: Today-first home rendering; correct last-case selection; previous visit brief visible in case detail; important-case deep-study presentation; pre/post score form, save validation, draft serialization and note readback.
- `index.html`: workspace header, home composition, compact SOAP sections and pre/post fieldset; existing Phase C scripts preserved.
- `styles.css`: shared tokens, homepage hierarchy, navigation, Phase B controls, responsive case/pre-shift fixes.
- `js/prepost-ui.js`: UI adapter over `AcuTingPrePost`; empty string differs from zero, duplicate/unknown/out-of-range metrics rejected, score note preserved. No efficacy threshold or interpretation added.
- `js/preshift-ui.js`: same-visit score readback and edit shortcut. Existing chart/draft adjacency retained.
- `js/learning-queue-ui.js`: source disclosure and home summary refresh; original collect/view/applyPatch/cloud-mirror path retained.
- `assets/ocean-flow-brand.png`: one homepage image, 1,726,221 bytes. Previous homepage video is no longer loaded. Build output measured 52 files / 31.9 MB (earlier baseline 34.7 MB).
- `scripts/test-prepost-ui.js`: focused regression cases for UI value handling, escaping and unavailable-host fallback.
- `js/cloud-mirror.js`, `js/notes.js`, data modules and `src/**` have no changes against integration base. Private case links and learning Q&A backlinks remain inside their existing privacy boundary.

## Before / after evidence

Screenshots use a local fictional dataset only. Images are in `docs/screenshots/ocean-flow/`; early “1440” before images were captured in a narrower browser surface, so they are not evidence of full-width pixel parity.

| Surface | Before | After |
|---|---|---|
| Home | [Before](screenshots/ocean-flow/before-home-1440.jpg) | [Desktop initial Ocean Flow](screenshots/ocean-flow/after-home-1440.jpg), [current mobile 375](screenshots/ocean-flow/after-home-375.jpg) |
| Case | [Before](screenshots/ocean-flow/before-detail-1440.jpg) | [Desktop 928](screenshots/ocean-flow/after-detail-desktop.jpg), [mobile](screenshots/ocean-flow/after-detail-375.jpg) |
| SOAP | [Before](screenshots/ocean-flow/before-soap-1440.jpg) | [Scores on mobile](screenshots/ocean-flow/after-soap-prepost-375.jpg) |
| Pre-shift | [Before](screenshots/ocean-flow/before-preshift-1440.jpg) | [Mobile 375](screenshots/ocean-flow/after-preshift-375.jpg) |
| Deep study | No dedicated panel | [Desktop 928](screenshots/ocean-flow/after-study-desktop.jpg), [mobile](screenshots/ocean-flow/after-study-375.jpg) |

The desktop home screenshot records the initial visual batch; subsequent Phase B integration adds the learning-queue row and changes Learning navigation. Current mobile captures include Phase B.

## Interaction evidence / efficiency

- Learning question with 24 source visits: 24 source rows → 1 visible latest source plus 23 disclosed sources; original links remain available.
- Pre-shift → existing same-day score editor: one explicit edit button; no second SOAP is created by that shortcut.
- Case visit brief: moved from a collapsed advanced section into the initial clinical summary; one expansion removed.
- Home Continue: opens the actual last case even when another case had been selected previously.
- Fake local dataset started at 8 cases / 24 SOAPs; browser save test added one explicitly fictional SOAP, yielding 8 / 25. Production counts were not used or changed.
- Browser: saved before=0 / after blank, reloaded and confirmed “not measured”; after=11 blocked by validity; after=2 saved/read back; duplicate metric rejected. Edited draft after=3 and note restored after reload, then cancelled (saved visit remained 0 → 2).
- Browser: marked fictional case important, saw six empty reflection fields and existing visits; edit opened existing form without generating reflection text.
- Browser: answered a queue question mentioning LI4, opened LI4 and verified the same question/answer backlink.
- Browser: home search SP6, backup download and workspace links exercised.

## Validation record

Focused runs on this branch: interactions PASS (16 hash links, 217 ids, 0 warnings/failures); pre/post data 41; pre/post UI 11; deep study 40; learning queue 58; pre-shift 143; home backup 22; cloud mirror 59; Phase C 83; auto-link 38; metric interpretation 27 metrics; clinical contract freeze 35 tables / 390 fields unchanged; boot order PASS. `node --check` for touched JavaScript, `build-data`, `build-site`, content-junk and `git diff --check` passed in this work session.

Ratchet reported no regression but `acupoint_page_anchors` remains UNMEASURED because `pdftotext` is unavailable. Content-junk retained pre-existing control-character/generic-dose warnings. These are not reported as new green coverage. Remote CI remains to be checked after push.

Browser geometry: home and case at 1440, 1280, 768, 390, 375; SOAP dialog at the same widths. Tablet case overflow was reproduced and corrected. Pre-shift at 375 now has client/scroll width 360/360, at 390 has 375/375, with the five-visit fixture selected. New controls were exercised in bilingual mode; existing mixed-language clinical copy remains and full English-only acceptance is outstanding. WCAG AA is a target, not a claimed complete accessibility audit.

## Remaining / coordination

1. Continue knowledge-card chapters, reading hierarchy and search; preserve Phase A private use and Phase B Q&A blocks.
2. Outreach, monthly journal, Practice Audit and remaining responsive/English-only checks.
3. Phase C UI (case filters/comparison, SOAP context expansion, journal representative-case linking) remains separate from this Phase B presentation batch.
4. Shared-file conflict risks: `app.js`, `index.html`, `styles.css`, `js/learning-queue-ui.js`, `js/preshift-ui.js`. Rebase before merge and preserve Claude's keep-both guards and all Phase C modules. No validator standards were relaxed.
5. Production still displays its deployed version until Ting approves merge/deployment. Opening the production URL will not display this branch preview.
