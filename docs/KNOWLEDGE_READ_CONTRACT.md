# 讀知識庫的唯一入口

程式:`js/knowledge-read.js`(全域 `AcuTingKnowledge`)。測試:`node scripts/test-knowledge-read.js`(加 `--self-test` 逐一弄壞)。

| 用法 | 回什麼 |
|---|---|
| `AcuTingKnowledge.ready()` | 知識庫載入了沒 |
| `AcuTingKnowledge.records("herb")` | 那一類的記錄陣列;集合本身是陣列就回它;沒有就空陣列 |
| `AcuTingKnowledge.collection("safetyFlags")` | 整個集合,給不是 `records` 形狀的用;沒有回 `null` |
| `AcuTingKnowledge.find("herb", id)` | 那一筆;查不到回 `null` |

- 種類:`formula`、`herb`、`symptom`、`drug`、`supplement`、`metric`;其他用集合名(例如 `modalityVocabulary`)。病症有好幾個集合,要自己寫明是哪一個。
- 唯讀。不排序、不濾退役卡、不補預設值。「沒載入」跟「沒有這筆」不准混講。
- 需要整份知識庫當參數的引擎(交互檢查、盤點)照舊由呼叫端傳入,不自己去拿全域。
- 新程式不准再直接讀 `ACUTING_KNOWLEDGE`;還沒改接的檔案有次數上限,寫在測試的 `LIMIT`,只准調低。

## 刻意保留的直接讀取(2026-12-30)

- `app.js` 9 處:把整份知識庫交給引擎(交互檢查、檢查卡、盤點、草稿、自動連結)。
- `js/knowledge.js`、`js/study-hub.js`、`js/reader-text.js`:各只在開頭讀一次。
- `js/monthly-journal-ui.js`、`js/herb-inventory-ui.js`:把整份知識庫交給引擎。

測試的假環境要用 `scripts/lib/attach-knowledge-read.js` 接上真的模組,不要另寫替身。
