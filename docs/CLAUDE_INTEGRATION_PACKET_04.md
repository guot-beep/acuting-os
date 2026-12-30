# Claude integration packet 04

Review isolated `codex/rectification03-candidate`. Do not merge the old c517 branch wholesale. Product scope is styles.css, js/knowledge.js, retained alert semantics in index.html, and a synthetic browser script. There are no authored canonical data or storage changes.

The minimum accepted A11Y-03/04 delta is `0b27b3df`. The tested touch/reflow and pattern lifecycle delta starts at `2d4dfa2e`, followed by the documented 360px summary correction and evidence checkpoint. Preserve main's `content-visibility` and safety rendering. Final branch SHA is available through git log.

`proposals/UIUX04-shared-app.patch` is un-applied. It adds a diagnosis-group expansion before existing scroll/highlight and translates only specific UI labels. It passes git apply --check and JavaScript syntax verification. It needs owner review and browser tests after integration. No old-casebook, draft-signout, Controller, clinical save or medical safety logic is modified.

For STATE-01, provide an existing encrypted-vault operation that confirms pending edits are safely retained before closing case/ SOAP dialogs on workspace departure. If persistence fails, keep the current form available and surface the existing failure state. Do not interpret hidden/closed as safely saved. The old synchronous flushDraft proposed by the earlier AG packet is absent on current main.

Clinical and Study Hub previews are presentation candidates. They are not production features and have no write integration. Their limitations and evidence are centralized in CODEX_UIUX_ACCELERATION_04.md. Claude retains formal integration and release ownership.
