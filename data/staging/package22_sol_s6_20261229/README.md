# package22_sol_s6_20261229（REVIEW_ONLY，不得入庫）

9 張臨床延伸檢查卡套 SOL S6 定稿：內容 B 9；臨床安全 A 1、B 8。33 欄（中英各一）逐字套用。Core 仍是 50/50。

- 唯一改字：中文「確診」換成「判定」（S6-2、S6-6），因為 `validate-exam-standard.js` 禁止檢查卡出現「確診」。
- 操作步驟的引句全部換過。Claude 開原文逐字對過 9/9：Stanford Medicine 25（5 張）、StatPearls NBK554415、AFP 2018、IWGDF 2023（2 張）。SOL 另外引的 PMC4935057 抓不到全文，沒核對。
- Stanford 的 Hawkins 寫法另含跨身內收，SOL 定稿沒有採用。
- 陽性、限制、注意欄的引句沿用 Antigravity 原稿，只有部分直接支持新句。
- 入庫時 `new_exam_sources` 的 16 個來源要一起寫進 `clinical_exams.json` 的 `sources`，引擎不會自己加。
- 副本加入 9 張後，`validate-exam-standard`、`--self-test`、`test-exam-tiers`、`validate-exam-render` 都過。
