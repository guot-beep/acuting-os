# 系統架構整改計畫(第一輪:2026-12-29)

> 依據:Ting 2026-12-29 正式採納 SOL 整改方案。執行:Claude。分支 `claude/arch-remediation-20261229`,基底 main `c5177fa5`。
> 範圍外:Mode B(停用)、AcuTing Play、臨床內容核准、正式部署、正式病例資料。Codex 的 UI 分支不動。

## 1. 責任盤點

| 檔案 | 行數 | 現在負責什麼 |
|---|---|---|
| `app.js` | 15,549(改前 15,676) | 穴位目錄與卡片、病例與 SOAP 表單、存檔與同步、首頁搜尋畫面、匯出 |
| `styles.css` | 10,247 | 全部畫面樣式 |
| `js/knowledge.js` | 4,720 | 中藥、方劑、藥理、病症、對照表畫面 |
| `index.html` | 1,465 | 骨架與 67 個檔案的載入順序 |
| `js/router.js` | 669 | 切換工作區;檔尾另有約 170 行英文模式的文字替換 |

有 66 支腳本直接讀 `app.js` 原始碼、51 支讀 `index.html`、7 支讀 `styles.css`:每拆一塊都要先查誰在讀。

重複的地方:
- `esc`、`str`、`arr` 這類小函式在十幾個檔案各寫一份。
- `learning-queue-ui`、`monthly-journal-ui`、`outreach-ui`、`preshift-ui`、`herb-inventory-ui` 各有一份 `openCase`、`cases`、`backend`;後四個另有一份存檔流程。
- 首頁搜尋按 Enter 開卡時,「跳至章節」選單會自己攤開(改前就這樣)。未改,交給 UI 線。
- `app.js` 有 6 份相同的 `formatCell`,而且正規式把 `\s+` 寫成 `s+`,對照表裡的穴位連結因此不會出現。未改,列第二輪。

## 2. 模組所有權與介面

| 模組 | 檔案 | 負責 | 介面 | 狀態 |
|---|---|---|---|---|
| Search | `js/search-core.js` | 比對、排名、索引 | `AcuTingSearch.search(字, {points, cases, records})` → `{groups, totals, best}` | **已拆** |
| Safety Summary | `js/clinical-safety-summary.js` | 檢查狀態、欄位來源 | `interactionState(結果)`、`fieldSources(本次, 上次, 設定)` | **已建,未接畫面** |
| Router | `js/router.js` | 切換工作區 | `location.hash` + `body[data-active-ws]` | 第二輪:把 `app.js` 的穴位網址處理搬進來 |
| Language | 現在分在 `app.js` 與 `router.js` 檔尾 | 語言模式 | 事件 `acuting:content-mode` | 第二輪:先把檔尾英文替換獨立成檔。Codex 有兩條分支改到 `router.js`,要先協調 |
| State | `app.js` 的 52 個頂層 `let`/`var` | 病例、選取、篩選 | 無 | 第三輪:先列讀寫者,再收成一個物件。跟存檔最近,風險最高 |

規則:
- 一次只搬一個模組,搬家和改行為分成不同 commit。
- 純邏輯放模組,DOM 留在呼叫端。模組不讀全域病例,資料由呼叫端傳入。病例不進任何索引。
- 每次搬完要有「真的把畫面畫出來」的測試。這一輪搬 Search 時多剪掉一個畫下拉用的函式,單元測試全綠,是量效能時開瀏覽器才發現;已還原並補測試。

## 3. 效能:改前與改後

工具 `scripts/bench-ui.js`:同一輪裡改前、改後輪流量,4 輪取中位數(ms)。資料是虛構病例(30 位 × 4 診),真的瀏覽器、真的知識庫。

| 項目 | 改前 | 改後 | 變化 |
|---|---:|---:|---:|
| 首頁載入(DOMContentLoaded) | 1675 | 1695 | 沒有改善(在誤差內) |
| 搜尋:第一個字 | 101 | 90 | 在誤差內 |
| 搜尋:之後每個字 | 37.3 | 3.8 | −90% |
| 切換工作區(11 頁平均) | 677 | 546 | −19% |
| 病例返回 | 353 | 224 | −37% |
| 學習進度 | 295 | 148 | −50% |
| 衛教渲染 | 162 | 156 | 在誤差內 |

做了兩件事:
- 搜尋先把知識庫整理成索引,第一次搜尋時建一次;病例永遠現查。700 個查詢新舊比對,結果 0 筆不同。
- 切到穴位以外的頁面時,不再順便重畫藏起來的穴位目錄。

還慢的地方(這一輪沒動):
- **病症頁 2.7 秒**:一次畫出約 4 萬個節點,在 `js/knowledge.js`,Codex 正在改這個檔案。
- **穴位頁約 1 秒**:第一次排版 361 張卡,改法在 `styles.css`。
- **首頁載入**:要讀 32.4 MB 資料(壓縮後約 8 MB)。要改成用到才載,會動到所有讀資料的地方,列第三輪。

重現(需要 Playwright,見腳本開頭):`node scripts/bench-ui.js <改前 dist> <改後 dist> --rounds 4`

## 4. 醫療資訊安全

見 [CLINICAL_SAFETY_SUMMARY_CONTRACT](CLINICAL_SAFETY_SUMMARY_CONTRACT.md)。既有安全閘門都沒有動。

## 5. AI 團隊協作:不建第二套

| 要登記什麼 | 正本 |
|---|---|
| 每包的狀態、相依、被誰取代 | `data/ingest/review_queue.json` → 產生 [INTEGRATION_QUEUE](INTEGRATION_QUEUE.md) |
| Antigravity 派工 | [ANTIGRAVITY_HANDOFF](ANTIGRAVITY_HANDOFF.md) |
| 模組所有權 | 本檔 §2 |
| 過期、重複、沒登記的分支 | `node scripts/scan-unmerged-branches.js`(對照佇列現算,不另存) |

2026-12-29 對 main `6e5ce453` 掃描:遠端 495 條分支,243 條已在 main,252 條還有沒併的 commit。

| 分類 | 條數 |
|---|---:|
| 在佇列裡,SHA 一致 | 27 |
| 在佇列裡,分支又往前走了(佇列要更新) | 6 |
| 佇列已寫明被取代 | 8 |
| 標題在 main 都有了,多半是改基底前的舊推送 | 15 |
| 已包含在別的分支裡 | 10 |
| 超過 14 天沒動、不在佇列 | 147 |
| 最近還在動、不在佇列 | 39 |

這只是分類。刪任何分支之前要先比內容。

## 6. 會擋住下一輪的事

1. `js/knowledge-explorer.js` 同時被 D42 的工作與 Codex 的 UI 分支修改;要先定誰先併。
2. Codex 的 `codex/visible-ux-1229` 有還沒 commit 的改動(12 檔,含 `app.js`、`index.html`、`styles.css`、`js/knowledge.js`)。它 commit 之前,不能動這些檔案的同一段。
3. 效能最大的兩塊(病症頁、穴位頁)都在 Codex 正在改的檔案裡。
4. 推 main 就等於部署,所以這條分支要 Ting 說可以上線才併。

## 7. 接下來的順序

1. 這條分支上線(等 Ting)。
2. 等 Codex 的改動 commit:病症頁改成分批畫、穴位頁延後排版。
3. Router 收回穴位網址處理;英文替換獨立成檔。
4. 五個工作區共用的存檔流程收成一份。
5. State 盤點;資料改成用到才載。

## 8. 第二輪盤點(2026-12-29,SOL 派工 CLAUDE-ARCH-NEXT-01 P1)

真的瀏覽器,12 個頁面各走兩遍,記下網路請求、監聽器與寫進隱藏區的節點。

| 查什麼 | 結果 |
|---|---|
| 重複下載 | 0(73 個檔案各一次) |
| 監聽器越積越多 | 0(第二遍沒有新增;只有經脈頁的搜尋框每次重畫會換新元素) |
| 換頁時重畫藏著的頁面 | **有**:經脈頁、資料品質頁每次換頁都重畫;去病例頁、回首頁還會重建 947 張穴位卡。已修,只畫目的地頁 |
| 重複的畫面函式 | 七份 `formatCell` 收成一份 `pointCell`,同時修好從來沒出現過的 210 條穴位連結 |
| 載入但沒有程式讀的資料 | 約 105 KB(`cloudtcmDiseaseEntries`、`relationRegistry` 等)。占 30 MB 的 0.4%,不值得先動 |

改前(main `7e28ca4e`)對改後,兩批交錯量、左右對調,每批 2 輪,單位 ms,列兩批的中位數:

| 項目 | 改前 | 改後 | 說明 |
|---|---:|---:|---|
| 切到病例頁 | 200 / 179 | 148 / 159 | 兩批都變快 |
| 切到學習頁 | 161 / 165 | 115 / 128 | 兩批都變快 |
| 學習進度 | 162 / 177 | 141 / 154 | 兩批都變快 |
| 病例返回 | 288 / 223 | 242 / 207 | 兩批都變快,幅度不穩 |
| 切換工作區(平均) | 620 / 615 | 597 / 589 | 約 −4%,被病症頁的 3 秒蓋過 |
| 首頁載入、搜尋、病症頁、穴位頁 | — | — | 在誤差內,沒有改善 |

這台電腦當時只剩 2.4 GB 記憶體,一次量 3 輪時瀏覽器分頁當掉一次;兩版分開各跑都正常。

**還沒做**:
- 病例列表每次換頁也會重畫(`renderClinicalCases`、`renderPatientsWorkspace`)。它們離存檔最近,要先列出誰在別頁改病例,再決定能不能省。
- `app.js` 有 60 行各自讀 `ACUTING_KNOWLEDGE`。收成一個讀取介面會碰到很多行,等 Codex 未提交的 `app.js` 改動先進來。

### 重複的安全判定(只列,不改規則)

| 判定 | 在哪裡 | 差在哪 |
|---|---|---|
| 交互檢查「有沒有比」 | `js/preshift-export.js` 與 `js/clinical-safety-summary.js` 的 `interactionState` | 匯出檔只有「有比/沒比」加一句說明;契約版分四種狀態,而且「部分沒比到」不算比完 |
| 過敏字眼 | `js/avs.js` 與 `js/preshift.js` 的 `ALLERGY_AFTER` | `avs.js` 容許中間有冒號或括號,`preshift.js` 不容許 |
| 舊經絡代碼換算 | `js/auto-link.js`、`js/preshift.js`(兩份)、`js/search-core.js` | 前綴清單長短不同;搜尋與自動連結已有測試互相對照 |

前兩項會影響安全提醒,要不要統一、以哪一份為準,屬臨床安全規則,不在這一輪改。
