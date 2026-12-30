# 放行紀錄

不走 `knowledge-ingest.js apply` 的醫學資料改動(交互提醒旗標、對照表、手動補改),推 main 前在這裡放一份。

1. `node scripts/validate-medical-release-gate.js --draft-release <名稱>` 印出草稿,存成 `<名稱>.json`(去掉開頭標題行)。
2. 填 `basis.ting`:`quote` 照抄 Ting 原話、`at` 時間、`where` 哪個視窗。**沒有原話就不准填。**
3. 填 `basis.sol`:審過寫 `approved` 加 `ref`;沒審過寫 `not_reviewed`,並在 `ting_accepts_quote` 附 Ting 知道沒審、仍同意的原話。
4. `node scripts/validate-medical-release-gate.js --landing` 要 PASS 才推 main。

內容再改,`after_sha` 就對不上,要重新放行。
