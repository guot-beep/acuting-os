> 2026-12-29 已入庫(Ting「核准,推上 main」)。下面是入庫前的說明。

# sol_redflags_20261229（REVIEW_ONLY，Ting 還沒核准）

SOL S4、S5（2026-12-29）逐字套用：24 條紅旗，B 改字 24、HOLD 0。原文在 `docs/research_packs/sol_batches_20261229/`。

- `legacy24`：登記檔 48 條，加病症卡上同一句的 40 條。兩邊要一起入庫。
- `tdis_copies`：4 張病名卡的副本 8 條（肩凝、不孕、胎位不正、面痛）。引擎會擋，因為線上原本的來源字串含內部檔名，而渲染端要認它。短句「finding」與急迫欄由 Claude 依定稿改，SOL 沒看過。
- 入庫同一個 commit：把 24 條新句併進 `scripts/lib/approved-red-flag-rewords.js`（主線已建，有 4 筆，不要覆蓋）。兩支凍結檢查已經會讀它。
- 分成兩條的題目（S5-3 等）先合在同一個 id；SOL 建議日後拆開，不是必改。
- `provenance_status` 不變，「查無官方出處」照標。SOL 標示已核對的網址，Claude 沒有逐頁打開。
- 臀位紅旗跟主線 S1 同一格：S1 已進 main（`7266d96d`），這裡的 `expect` 已重取，S1 改的胎動句保留。
