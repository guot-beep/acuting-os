# 讀知識庫的唯一入口

程式:`js/knowledge-read.js`(全域 `AcuTingKnowledge`)。測試:`node scripts/test-knowledge-read.js`(加 `--self-test` 逐一弄壞)。

| 用法 | 回什麼 |
|---|---|
| `AcuTingKnowledge.ready()` | 知識庫載入了沒 |
| `AcuTingKnowledge.records("herb")` | 那一類的記錄陣列;沒有就空陣列 |
| `AcuTingKnowledge.find("herb", id)` | 那一筆;查不到回 `null` |

- 種類:`formula`、`herb`、`symptom`、`drug`、`supplement`、`metric`;其他用集合名(例如 `modalityVocabulary`)。病症有好幾個集合,要自己寫明是哪一個。
- 唯讀。不排序、不濾退役卡、不補預設值。「沒載入」跟「沒有這筆」不准混講。
- 需要整份知識庫當參數的引擎(交互檢查、盤點)照舊由呼叫端傳入,不自己去拿全域。
- 新程式不准再直接讀 `ACUTING_KNOWLEDGE`;還沒改接的檔案有次數上限,寫在測試的 `LIMIT`,只准調低。

## 還沒改接(2026-12-30)

`app.js`、`js/knowledge.js`、`js/router.js`、`js/study-hub.js`、`js/patient-education-checkout.js`:Codex `codex/visible-ux-1229` 有未提交的改動,等它提交再改。
`js/reader-text.js`:本來就只讀一次並快取;`js/monthly-journal-ui.js`、`js/herb-inventory-ui.js`:把整份知識庫傳給引擎。這三支維持原樣。
