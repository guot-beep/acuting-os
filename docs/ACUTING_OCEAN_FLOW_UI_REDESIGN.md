# AcuTing OS — Ocean Flow UI redesign

## Production release — 2026-12-03, Ting authorized “上吧”

- Rebased product `7a16e0eff6ff67376b57c63675bdc299d7621622` fast-forwarded main from `4eabe8b9`. Cloudflare automatic deployment observed on the production URL; no manual Wrangler deployment or D1 write.
- [Branch CI 47170869752](https://github.com/guot-beep/acuting-os/actions/runs/47170869752) succeeded. All 146 single-line Node commands in the green job ran locally. One freeze self-test initially failed because the batch runner incorrectly inherited FREEZE_BASE; rerunning that self-test in its normal isolated environment passed. No validator code or standard changed. Generated files stayed clean; patient-code scan found 0 matches.
- Production anonymous GET: index.html, app.js, styles.css, js/prepost-ui.js, js/knowledge.js and assets/ocean-flow-brand.png each HTTP 200 and SHA-256 identical to local dist. Anonymous /__clinical/ping remained 401 with auth_mode=passphrase. No real clinical records opened or modified.
- [Live Ocean Flow homepage](https://acuting-os.guotingru.workers.dev/?v=7a16e0ef#ws/home). The preview-only statements below describe pre-release stages. Later UI batches remain pending; this release is not a full-site acceptance claim.

## Latest integration — 2026-12-03

- **Latest fetch/rebase:** main advanced once more to `4eabe8b98a9f6ae3318190b83f3cf4e0c24d07da` (per-case/SOAP drafts and field-aware restore). Rebase applied without conflicts. Keep-typing now 33 PASS; pre/post UI 13, data 43, interactions and syntax still pass. Earlier `363c1aa0` and CI results below are historical evidence; the new head requires its own CI.
- Rebased onto `origin/main@363c1aa08d0e9394b62af8c6154354b932f203b9` per Ting and the handoff's pre-merge checklist. Earlier SHAs below describe the original preview; current UI history: `132490af`, `20b5fab9`, `35464bc9`, `77501031`, `6aea3472`, `e115d860`, `fa564850`.
- **B2 contract corrected:** the latest main permits the same metric at multiple sites, distinguished by `note`. The obsolete UI duplicate-metric rejection is removed. Note-only original text with a known metric stays editable; no score is fabricated. Label now reads “部位／補充”. This supersedes the first-batch duplicate-rejection test recorded below.
- Preserve `typing.after(el, keyOf)` in learning queue, monthly journal and outreach. Learning queue keeps main's `typing.base` + `guardStale` save path; monthly journal/outreach keep `typing.merge`. The latter two files and `keep-typing.js` are byte-identical to latest main.
- Fresh focused results: pre/post data 43 PASS; UI 13 PASS; keep-typing 25 PASS; learning queue 62 PASS; cloud mirror 59 PASS; pre-shift 143 PASS; interaction/boot/clinical contract checks PASS. Build 53 files / 31.9 MB. Patient-code diff scanner: 0 matches (local sources not committed).
- Rebased product head: `f010e114fd19d2ae41c0de1581443ae16f684255`. [CI run 47169510740](https://github.com/guot-beep/acuting-os/actions/runs/47169510740): all four jobs succeeded; green validators 155 successful steps, ratchet 17, privacy 5, change detection 5; no skipped or failed steps. First push `47066522413` had failed mergeability after main moved; this run supersedes it.
- Browser on the rebased head: saved two pain rows in the same fictional visit (neck 0→2, knee 6→4); both persisted after reload. Counts remained 8 cases / 25 SOAPs. Learning queue tab switching and monthly journal month switching retained unsaved test text; test text was then restored/cleared without saving. This is single-browser retention evidence; concurrent-save coverage comes from the existing tests, not a claimed two-device browser test.

### Knowledge reading batch

`e115d860`: acupoint / herb / formula detail headers now use the shared ocean tokens. Removed nested box backgrounds from reading sections; separated Chinese title, Pinyin/English and Latin typography. Existing medical text, tables, source links, private case links and question/answer blocks remain.

- Fixed chapter control is usable on phones; previously the herb/formula sidebar chapter list was hidden at mobile width. Acupoint chapters derive from rendered headings (LI4: 15 chapters); private sections enter the navigation only when already rendered by their existing gate.
- Jump moves keyboard focus to the section, opens an existing disclosure if needed, and retains the original point route/anchors. No extra navigation library or persistent observer.
- Browser measurements at 1440/1280/768/390/375: point page has equal document client/scroll widths at all five; herb and formula dialogs likewise (1103, 1103, 720, 361, 347 respectively). Safety jump heading remains below the sticky toolbar. Composition table intentionally retains its own horizontal scroll to preserve all column labels/values.
- LI4 private case/Q&A content verified after the change. Full English-only card content parity remains outside this visual claim.
- Screenshots: [point before](screenshots/ocean-flow/before-knowledge-point.jpg), [point mobile after](screenshots/ocean-flow/after-knowledge-point-375.jpg), [herb before](screenshots/ocean-flow/before-knowledge-herb.jpg), [herb safety mobile after](screenshots/ocean-flow/after-knowledge-herb-safety-375.jpg), [formula desktop after](screenshots/ocean-flow/after-knowledge-formula-desktop.jpg), [learning queue mobile](screenshots/ocean-flow/after-learning-375.jpg). Desktop captures are browser-surface crops, not full 1440px evidence.
- Remaining: disease/pattern cards, list/search hierarchy, outreach/journal/audit, and Phase C UI. The knowledge batch does not imply a full-site redesign.

## Baseline / status — 2026-12-03

- Branch: `codex/ocean-flow-ui`; isolated worktree `C:/Users/guoti/.codex/worktrees/ocean-flow-ui/acupuncture-point-app`.
- Initial inspected main: `a3f723eda67c605d432fcf753ad8c8cede1a24fa`. First-batch integration base was `9d56fa4a31025cbcc4aa1db72996619d1f9b996b`; latest rebased base is recorded above.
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
- `js/prepost-ui.js`: UI adapter over `AcuTingPrePost`; empty string differs from zero, repeated metrics for different sites allowed, unknown/out-of-range metrics rejected, score note preserved. No efficacy threshold or interpretation added.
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
- First-batch browser: saved before=0 / after blank, reloaded and confirmed “not measured”; after=11 blocked by validity; after=2 saved/read back. Edited draft after=3 and note restored after reload, then cancelled. The original duplicate-metric restriction was removed and re-tested as described above.
- Browser: marked fictional case important, saw six empty reflection fields and existing visits; edit opened existing form without generating reflection text.
- Browser: answered a queue question mentioning LI4, opened LI4 and verified the same question/answer backlink.
- Browser: home search SP6, backup download and workspace links exercised.

## Validation record

Focused runs on this branch: interactions PASS (16 hash links, 217 ids, 0 warnings/failures); pre/post data 41; pre/post UI 11; deep study 40; learning queue 58; pre-shift 143; home backup 22; cloud mirror 59; Phase C 83; auto-link 38; metric interpretation 27 metrics; clinical contract freeze 35 tables / 390 fields unchanged; boot order PASS. `node --check` for touched JavaScript, `build-data`, `build-site`, content-junk and `git diff --check` passed in this work session.

Ratchet reported no regression but `acupoint_page_anchors` remains UNMEASURED because `pdftotext` is unavailable. Content-junk retained pre-existing control-character/generic-dose warnings. These are not reported as new green coverage. Remote CI remains to be checked after push.

Browser geometry: home and case at 1440, 1280, 768, 390, 375; SOAP dialog at the same widths. Tablet case overflow was reproduced and corrected. Pre-shift at 375 now has client/scroll width 360/360, at 390 has 375/375, with the five-visit fixture selected. New controls were exercised in bilingual mode; existing mixed-language clinical copy remains and full English-only acceptance is outstanding. WCAG AA is a target, not a claimed complete accessibility audit.

## Remaining / coordination

1. Continue disease/pattern cards and list/search hierarchy; acupoint/herb/formula reading changes are recorded above. Preserve Phase A private use and Phase B Q&A blocks.
2. Outreach, monthly journal, Practice Audit and remaining responsive/English-only checks.
3. Phase C UI (case filters/comparison, SOAP context expansion, journal representative-case linking) remains separate from this Phase B presentation batch.
4. Shared-file conflict risks: `app.js`, `index.html`, `styles.css`, `js/learning-queue-ui.js`, `js/preshift-ui.js`. Rebase before merge and preserve Claude's keep-both guards and all Phase C modules. No validator standards were relaxed.
5. Production still displays its deployed version until Ting approves merge/deployment. Opening the production URL will not display this branch preview.
