# AG-B verification packet 04

Use the unchanged Cycle 05 tests/run-defect-regressions-v2.mjs, contract version 2.0.0. Pass an absolute --root path. The earlier relative-root timeout was caused by the practice server's absolute containment check, not by an assertion or medical fixture failure. No external AG script or threshold was modified.

Latest full candidate run selects A11Y-01 through A11Y-05 with --with-safety-scripts. Source and results are summarized in UIUX_REGRESSION_04.json. Retest on the delivered branch SHA in your own isolated export.

Supplementary `scripts/test-uiux-navigation04.cjs` uses existing in-memory seed cases, external requests blocked, service workers blocked and clinical revision unchanged. It captures 1440×900, 1280×900, 390×844 and 360×800 in bilingual and English modes. Layout measurements include 200% root font size and bottom scrolling. Original assets can be replayed by setting UIUX_BASE_SHA to the full baseline SHA in the delivery report.

Please independently cover populated agentExposures medication actions because the supplied AG suite currently records med_action_min_h as null. Also cover mid-scroll lazy condition cards, modal focus restoration from actual keyboard triggers, negative cases with invalid relation IDs and full screen-reader output. Existing supplemental navigation evidence checks Escape/hash/back/exact formula detail, not a complete focus trap.

STATE-01 remains FAIL/BLOCKED. Safety anatomy wording remains outside Codex scope. All shared-app proposals remain un-applied and their behavior is NOT_TESTED. Preserve those verdicts rather than treating proposal syntax checks as product acceptance.
