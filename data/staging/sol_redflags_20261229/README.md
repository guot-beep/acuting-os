# sol_redflags_20261229（REVIEW_ONLY，Ting 還沒核准）

SOL S4、S5（2026-12-29）逐字套用：24 條紅旗，B 改字 24、HOLD 0。原文在 `docs/research_packs/sol_batches_20261229/`。

- `legacy24`：登記檔 48 條，加病症卡上同一句的 40 條。兩邊要一起入庫。
- `tdis_copies`：4 張病名卡的副本 8 條（肩凝、不孕、胎位不正、面痛）。引擎會擋，因為線上原本的來源字串含內部檔名，而渲染端要認它。短句「finding」與急迫欄由 Claude 依定稿改，SOL 沒看過。
- `landing_validators.diff`：入庫同一個 commit 要套。凍結匯出檔的兩支檢查只認這 24 條新句，一字不差。
- 分成兩條的題目（S5-3 等）先合在同一個 id；SOL 建議日後拆開，不是必改。
- `provenance_status` 不變，「查無官方出處」照標。SOL 標示已核對的網址，Claude 沒有逐頁打開。
- 跟主線 `sol_s1_live_20261229` 重疊：`cond.breech_presentation` 的中英紅旗 2 格。兩邊改的是不同句，後入庫的要換 `expect` 並保留對方的新句。
