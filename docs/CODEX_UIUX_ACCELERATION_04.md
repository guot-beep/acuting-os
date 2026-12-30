# AcuTing UI/UX acceleration 04

This delivery continues Rectification 03 in isolated `codex/rectification03-candidate`. The original c517 worktree remains untouched. Main was fetched as `73a2549f` initially and `b76fc937` later. Main changes were merged into this candidate, never the reverse. No deployment was performed.

| Item | Delivery | Evidence and remaining limits |
|---|---|---|
| A11Y-03/04 | BRANCH_ONLY | Minimum retained commit `0b27b3df`, ported from AG-verified `24204de5`. Both pass unchanged AG-B v2. Contrast 2.93 → 10.79 across 80 samples. Screen-reader speech output is not tested. |
| A11Y-01 | BRANCH_ONLY | Cases targets under 24px 12 → 0, pharmacology 1 → 0 in original suite. The suite reports medication action height null, so populated medication-ledger acceptance remains NOT_TESTED. |
| A11Y-02/05 | BRANCH_ONLY | Text reflows instead of clipping. Original AG-B v2 returns PASS. Supplementary four widths × two languages × four workspaces at 200% and after bottom scrolling yields 32 cells with 0px document overflow. This does not certify every possible case or card. |
| UX-01 | BRANCH_ONLY | `2d4dfa2e` fixes the pattern overlay lifecycle, Escape and workspace departure, and existing legal formula/condition links. Four widths × two languages give 8/8 navigation cells, no page errors, clinical writes 0. Before replay gives 0/8 successful tested navigation cells. Full keyboard focus-trap and screen-reader acceptance remain NOT_TESTED. |
| STAB-P2-02 | BLOCKED | Minimal app.js patch expands target diagnosis groups before scrolling. Syntax and patch applicability checked. Not applied or browser-verified while app.js ownership is shared with Claude. |
| STATE-01 | BLOCKED | Still FAIL in main baseline. Old flushDraft is no longer present after encrypted-vault integration. Claude must supply the settle/error boundary before closing an edited clinical modal. No unconditional close or storage change was added. |
| English drug buttons | BLOCKED | Same app.js patch covers DailyMed, reconciliation buttons and timeline/contraindication headings. Medical warning text is untouched. Dialog old-casebook/draft-signout updates remain Claude-owned. |
| Clinical workspace | PROTOTYPE_ONLY | Reads existing synthetic seed, retains raw previous treatment fields, keeps today's textarea separate. 1440/768/390 browser checks preserve trial input across tabs with no page errors. Does not evaluate safety or save records. |
| Study Hub design | PROTOTYPE_ONLY | Existing design tokens and canonical coursework. No new question bank, timer or storage. Tested at 1440/390 for language and study-phase interactions. AG-C's named artifacts were not found in searched local paths, so no claims about their design are made. |

## Visible candidates

Start the memory practice server with `node prototypes/clinic-flow/server.mjs 18504`.

- Clinical design at `http://localhost:18504/prototypes/clinical-workspace-design04/index.html`.
- Study design at `http://localhost:18504/prototypes/study-hub-design04/index.html`.
- Product candidate at `http://localhost:18504/#ws/condition`.

Screenshots and the two raw navigation summaries are under `tmp/UIUX_BEFORE_AFTER/`. Files prefixed before replay UI assets from `73a2549f`; after uses this candidate. These captures use synthetic practice cases only. The original and final safety/AG reports are summarized in `UIUX_REGRESSION_04.json`.

## Measured operations

The valid pattern-to-formula path takes one click and opens the exact referenced card. The baseline one click only opens the formula list, so a further search was needed; the remaining baseline search clicks were not measured. No improvement percentage is claimed. Clinical-context and Study Hub prototypes do not establish faster production workflows. Performance distributions were not measured and no speed improvement is claimed.

## Branch convergence

The 12 c517-only commits include merge-history commits and documentation checkpoints. `24204de5` is the minimum already accepted accessibility fix and is retained as a two-file delta. `33c5c3f2` supplies interaction separators and form scroll spacing, useful separately but not required for this candidate. `ee3df2c2` supplies prior navigation tests. D42 changes in `93b1bd91`/`89fabed7` require comparison with main's current tier contract, not wholesale branch merging. `73635d61`, `e33fd035`, `f168f5d5` are historical handoffs. `6932b1d8`, `2a89809f`, `ea4767ae`, `6d597af2` are integration history, not independent product features. Main's encrypted drafts, privacy cleanup, search core, diagnosis lazy rendering and clinical safety corrections are preserved.

Next priority is STATE-01 through Claude's existing draft API, populated-ledger touch/English coverage, then applying the shared app.js patch. Continue with detailed examination navigation and AG-C review after their actual handoff paths are available. Frozen feature ideas remain isolated prototypes. Mode B remains disabled and AcuTing Play is excluded.
