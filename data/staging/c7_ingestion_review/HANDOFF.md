# C7 入庫審核效率 — 交接

REVIEW_ONLY。Production Authorization = NOT_GRANTED。正式資料、核准檔、`review_queue.json`、引擎、CI、畫面 0 筆變動;沒併 main、沒部署。

**先看 [DECISION_SUMMARY.md](DECISION_SUMMARY.md)**,數字都在那裡,由程式產生。

## 跟 01:00 那個 C7 的分工

| 01:00 的 C7 已做(`claude/c7-ingest-safety-20261223`),這裡直接用 | 這裡補的 |
|---|---|
| 逐條帳本、退件單一原因與負責人、核准綁內容版本、SOL 四級排序、P18 安全句、模擬入庫 | 改前/改後對照、合併成審核單位、每批 ≤30 |
| 已取代的條目、欄位衝突、形狀與詞彙檢查 | 別條未併分支已改同一欄、基準漂移的獨立複算 |
| 沒來源、來源是 AI、編號格式錯 | 出處找不找得到那一句、同一組出處整批貼 |
| 欄名字串有沒有出現在程式裡 | 分卡片種類查;穴位安全欄跑 `app.js` 真函式,分中英文模式 |

## 指令

```bash
node scripts/audit-c7-build.js --batch SOL-004   # 印任何一批
node scripts/audit-c7-build.js --card LR14       # 印一張卡的全部待審單位
node scripts/audit-c7-point-probe.js             # 英文模式看不到的 danger
node scripts/audit-c7-build.js --check           # 重算並比對已提交的檔
node scripts/test-c7-review.js                   # 正反例
node scripts/audit-c7-build.js --refresh         # 各分支有新 commit 之後重抓、重算
```

要抓得到 `pins.json` 裡的 SHA(先 `git fetch origin`)。main 的正式資料變了,就先重算帳本分支再跑 `--refresh`;兩邊不同時工具會停下來,不會拿舊狀態排隊。

| 檔 | 內容 |
|---|---|
| `DECISION_SUMMARY.md` | 誰要做什麼 |
| `diagnostics.json` | 每條規則的數字與名單 |
| `review_units.json` | 一行一個審核單位;`items` = 條目編號、研究包、內容版本、狀態 |
| `batches.json`、`batches/*.md` | 全部批次的目錄;SOL、Ting 各先印 3 批,外加紅旗兩份稿並排 |
| `pins.json` | 這次用的每個 SHA |

## 已知限制

- 審核單位只看欄名併;內容相近但欄名不同的不會併。
- 沒有開瀏覽器。`danger` 的結論來自真函式與程式碼,只涵蓋穴位卡的安全段。
- 沒有接 CI(任務禁止改 CI)。接不接由主線決定。
- 所有訊號都不判斷醫學內容對錯。
