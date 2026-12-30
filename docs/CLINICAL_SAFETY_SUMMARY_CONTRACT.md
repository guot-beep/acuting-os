# 安全摘要的共用資料契約(Clinical Safety Summary)

> 2026-12-29 Claude 起草,依 Ting 採納的 SOL 整改方案 B。程式:`js/clinical-safety-summary.js`;測試:`node scripts/test-clinical-safety-summary.js`。
> **現況(2026-12-30):§1 已接到病例頁、SOAP 表單、診前單與診前匯出,用語是 SOL S9 定稿;§2–§3 的 SOAP 沿用提醒已接到存檔前。** 這份只規定「可以怎麼說」,不含臨床內容,也不取代現有的安全閘門。

## 1. 檢查結果只有四種,不准合併

| 狀態 | 意思 | 畫面可以說 |
|---|---|---|
| `not_checked` | 沒有檢查:沒記用藥、沒有處方可比、藥沒連到卡、程式沒載到 | 沒有檢查 + 原因 |
| `insufficient_data` | 比了一部分,有項目沒比到 | 資料不足 + 點名沒比到的項目 |
| `checked_no_match` | 該比的都比了,沒有符合的記載 | 「已完成預定範圍的比對，未發現符合的記載；不代表安全。」 |
| `match_found` | 有符合的記載 | 列出內容;`complete=false` 時同時點名沒比到的 |

- 用語正本在程式的 `STATES` / `REASONS`(中英各一句),依 [SOL S9 裁定](research_packs/sol_batches_20261229/SOL_VERDICT_S9.md);要改先送審。
- 一項都沒比到,一律是 `not_checked`。用藥文字欄裡沒連到藥卡的藥名也算「沒比到」,要點名。
- 過敏判讀只有 `js/avs.js` 一份(`explainSafetyFlags` / `assessSafety`),診前單不另寫。
- 沒有「安全」這一種。任何畫面都不准把前三種寫成「無風險」「沒有交互作用」。
- 判斷只讀 `AcuTingInteractionCheck.check()` 的結果,不另寫一套比對。

## 2. SOAP 每一格的字從哪裡來

| 來源 | 判準 |
|---|---|
| `empty` | 空的 |
| `carried_unreviewed` | 沿用標記還在 |
| `same_as_previous` | 沒有標記,但跟上一診一字不差 |
| `this_visit` | 跟上一診不同,或沒有上一診 |

`same_as_previous` **不等於已確認**:程式看不出醫師有沒有重看過,畫面不准寫成「已確認」。

AI 推論、督導教學、學生觀察(個人筆記)、知識卡、待確認的分類,正本是 [CLINICAL_RECORD_CONTRACT](CLINICAL_RECORD_CONTRACT.md) §2 的六類來源,這裡不重寫。

## 3. 沿用上次內容的現況

開新 SOAP 時會自動帶入 24 個欄位(`app.js` 的 `SOAP_CARRY_FORWARD_FIELDS`)。

| | 欄位 | 看得出是沿用的嗎 |
|---|---|---|
| 有標記 | S、O、A、P(4 個) | 看得出,但不刪標記也能存檔 |
| 沒有標記 | 證型、病機、治則、用穴、留針、手法、方藥、西藥、輔助療法、病名、安全旗標、追蹤(20 個) | 看不出 |

- 已修:標記沒刪就存檔,下一診會再疊一層標記。現在永遠只有一個。
- 存檔前提醒(Ting 2026-12-29「開始做」):新增一診按儲存時,列出還跟上次一樣的項目;按「看過了,儲存」就照存。只提醒,不改病歷內容,也不記錄她按過;編輯既有的一診不提醒。提醒自己出錯時照常存檔。
- 沿用欄位有增減時,`js/clinical-safety-summary.js` 的 `CARRY_GROUPS` 要一起改,漏了測試會紅。
- 已修:「沿用上次治療」按鈕的說明改成「這顆按鈕只帶…」,不再像在說整張表單。
