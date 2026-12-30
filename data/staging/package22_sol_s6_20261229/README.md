# package22_sol_s6_20261229（2026-12-30 已入庫，Ting 核准）

9 張臨床延伸檢查卡套 SOL S6 定稿：內容 B 9；臨床安全 A 1、B 8。33 欄（中英各一）逐字套用。Core 仍是 50/50。

- 唯一改字：中文「確診」換成「判定」（S6-2、S6-6），因為 `validate-exam-standard.js` 禁止檢查卡出現「確診」。
- 操作步驟的引句全部換過。Claude 開原文逐字對過 9/9：Stanford Medicine 25（5 張）、StatPearls NBK554415、AFP 2018、IWGDF 2023（2 張）。SOL 另外引的 PMC4935057 抓不到全文，沒核對。
- Stanford 的 Hawkins 寫法另含跨身內收，SOL 定稿沒有採用。
- 陽性、限制、注意欄的引句多半沿用 Antigravity 原稿,只有部分直接支持新句。
- Antigravity 稽核(`47f22aea`)指出的錯配,已照原文改:音叉、單絲的陽性判讀改引 IWGDF;Lachman、Thessaly 的注意欄補 StatPearls 與 AFP 原句;單絲限制欄補刪節號;補回 PMID 41834844、34993555 與 Hawkins 的網址。
- 稽核說 Jobe「最高陽性似然比 1.5」沒有引句:PMID 37547080 摘要有原句,已補上,數字不用改。
- 2026-12-29 照 SOL S8-3 換掉 6 張的注意欄。Phalen、Neer、Hawkins、Jobe、Tinel 沒有專屬文獻,中英文都標「無專屬文獻，一般臨床安全原則」;Ting 同日核准檢查接受這個標示。單絲補上 IWGDF 熱敷原句,施灸與溫針是系統的安全推論。
- 入庫時 `new_exam_sources` 的 16 個來源要一起寫進 `clinical_exams.json` 的 `sources`，引擎不會自己加。
- 副本加入 9 張後,`validate-exam-standard` 通過,Core 50/50 不變。
