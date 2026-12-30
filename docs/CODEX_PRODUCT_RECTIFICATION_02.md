# CODEX-PRODUCT-RECTIFICATION-02 checkpoint

Branch `codex/sol-ui-c517`. Main fetched at `6b68814e`. Integration checkpoint `6932b1d8` preserves both PROJECT_LOG entries. No production deployment.

## Evidence located

- Accessibility report `C:/Users/guoti/.gemini/antigravity/brain/ca2e3833-1ad5-40a8-b2a4-0ca76c3ac8b3/scratch/ag_qa_cycle_03_20261229/reports/ACCESSIBILITY_DEFECT_QUEUE.md`.
- Acceptance contract `C:/Users/guoti/.gemini/antigravity/brain/ca2e3833-1ad5-40a8-b2a4-0ca76c3ac8b3/scratch/ag_regression_contract_04_20261229/REGRESSION_ACCEPTANCE_CONTRACT.json` version 1.0.0, baseline fcf836bd. Current main differs. Do not reuse its verdicts for this branch.
- KNOWLEDGE_CARD_STANDARD_PROPOSAL.json and STUDY_CLINICAL_INTEGRATION_SPEC.md have not been located. Their contents are not inferred.

## Current boundaries

The worktree was clean before main integration. After integration, styles.css has 11 unstaged added lines for interaction presentation and dialog scroll margins. These were not authored by this task. Leave them untouched and exclude them from this task's commits until ownership is clarified.

Shared production files remain Claude-owned under AI_CONSTITUTION. The dispatch requires ownership clearance before edits. Changes below are proposals, not applied fixes. Mode B remains disabled. No canonical data changes, clinical writes, or new controller/search implementation are authorized.

During this session another writer committed and pushed `33c5c3f2` in this same worktree, including the previously unstaged styles. Stop concurrent product-file edits here. Keep that commit. This task's two new documentation files are independent of it. The zero-context proposal can be checked with `git apply --check --unidiff-zero docs/PRODUCT_RECTIFICATION_02_A11Y.patch`; it is not applied. A successful applicability check is not a browser or accessibility PASS.

The regression directory also contains CODEX_FIX_PACKET.md and verify-fix-commit.mjs. Use the supplied owner-specific acceptance entrypoint after approved changes. Its packet names Codex for UI corrections, but does not resolve concurrent writes in this worktree.

## Confirmed against current source

- A11Y-03 remains present. caseSaveError and soapSaveError have no live region semantics in index.html. wireSubmitFailureFeedback writes to these nodes. Separate SOAP validation adds role=alert dynamically. Use one notification mechanism and remove redundant role assignment if static role=alert is chosen. Repeated submit of identical text must not trigger an extra announcement. Validate with an accessibility tree and a screen reader, not just a DOM assertion.
- A11Y-04 remains present. .k-entity-chip small uses opacity .7. Proposed normal-text foreground #234C60 on opaque #F6FAFC, opacity 1. Verify computed colors against every actual chip background, hover and focus state. Do not claim 4.5:1 from a stylesheet token alone.
- Study progress already uses acuting-study-progress-v1, with learned/review and absence of a mark. Absence means unmarked, not evidence of lack of mastery. Preserve existing values and timestamps. A third explicit not-mastered state needs Claude's contract decision. Do not silently equate learned to assessed mastery.
- Current D42 handoff says Core 50, Extension 0 available and 9 pending. Old Extension 10 UI is stale. Use actual clinical_extension records only, hide the extension section when empty, keep Core denominator and quiz separate.

## Proposed clinical flow

Patient Context and Safety Review stay visible before treatment actions. Previous Visit shows the last eligible dated recorded visit, retaining every actual treatment Set. Current Visit contains follow-up prompts, symptom changes, examinations and today's entries. Original SOAP remains editable through the existing editor. AI learning analysis is a separately labelled area. Switching workspaces with an open dirty editor must preserve the draft and ask through the existing unsaved-work mechanism. Do not close/reset forms unconditionally.

## Five-layer card acceptance

Quick Reference, Clinical Detail, Study Mode, Safety Layer and Evidence Layer are views of the same canonical record. Safety remains visible outside collapsed detail sections. Empty fields do not create panels. Reviewed status, source type and evidence strength render independently and use only existing fields. Missing provenance is explicitly unknown. Card-specific mapping is HOLD until the actual proposal and field mappings are read. Representative pilots are acupoint, condition and medication.

## Interaction acceptance

Keep existing Tier A/B/C and every warning verbatim. Group by existing clinical meaning only. Each entry exposes its existing source, evidence and review status separately. Unreviewed candidates must not acquire an approved-treatment label. GV1 English safety is Claude-owned and remains pending coordination.

## Required focused validation

1440, 768 and 390 widths, bilingual and English, root text size 100% and 200%. Assert full-document overflow, all safety text retained, keyboard traversal and no focus in closed drawers. Check 24px target minimum with the applicable spacing and inline exceptions, and 44px primary clinical controls. Record retained drafts before and after workspace switching. Report PASS/FAIL/HOLD/NOT_TESTED using AG-REGRESSION-CONTRACT-04. No new browser results have been established for this checkpoint.

## Next actions

### A11Y-03 Chromium evidence on 97a4ce2f

Follow-up on c517: the shared save-error renderer keeps an already-visible alert unchanged when its message is identical. SOAP pre/post validation uses that renderer and the existing static alert role. In the in-memory practice site, repeated native validation changes fell from one text mutation to zero in both forms. Correcting the field clears the alert and a later invalid submit can show it again. Narrator speech remains NOT_TESTED because system audio capture is unavailable to the active model.

Run `node scripts/inspect-save-alert-accessibility.js` with local Playwright and Chromium. The script opens only the in-memory practice server and strips production education scripts from the test page. It records the two accessible alerts and the mutations after a repeated invalid submit in `tmp/a11y-save-alerts.json`.

Case and SOAP forms each expose one alert in the Chromium accessibility tree. Correcting the invalid field hides the alert, and the synthetic case-store revision stays unchanged. Repeating the same invalid submit creates one `childList` mutation per alert even though its text is identical. Screen reader speech remains NOT_TESTED. The SOAP check sets the synthetic Subjective field to required in the browser to exercise native validation.

Claude owns the active app.js changes. The integration follow-up is to suppress identical error text updates while the alert is already visible, then check both repeat-submit and correction with a screen reader. This checkpoint does not change the product code or Mode B.

### A11Y-03/04 implementation checkpoint

The Codex owner packet has now been read. Current implementation adds a single implicit assertive alert (`role=alert`, `aria-atomic=true`, no redundant aria-live) to each of the two existing save-error containers. It removes opacity from entity-chip small text and uses the existing `--ink` token. No form storage or event handlers changed. Screen-reader repeated-announcement acceptance is still NOT_TESTED.

`validate-interactions.js` returned failures 0 and `git diff --check` returned exit 0. The unchanged AG regression runner was attempted twice with `--ids A11Y-03,A11Y-04`, including after build-data/build-site. Both attempts timed out at line 296 waiting for the synthetic `clinicalCases.length > 0`, before the relevant assertions. This is a test-initialization blocker, not a PASS and not evidence that either clinical behavior is correct. A separate practice-site startup diagnostic reached the in-memory backend. The original runner has not been edited or weakened.

Resolve active styles.css ownership, obtain the two missing spec paths, then run the focused baseline on the integrated branch. Apply approved bug patches independently before larger prototypes. Antigravity owns independent acceptance and Claude owns formal integration.
