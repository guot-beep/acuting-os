# Repository Guidelines — AcuTing OS

## 規則地圖（正本只有這幾份，其他 docs/ 檔案都是歷史紀錄）

| 檔案 | 內容 | 誰要讀 |
|---|---|---|
| `docs/AI_CONSTITUTION.md` | **共同規則全文**（所有權、紅線、工作法、回報）。派工時整段貼進 prompt | 每個 AI，每次 |
| `docs/BLUEPRINT.md` | 架構定案。**不要重新發明**；架構變更走 Claude，方向變更只來自 Ting | 動架構前 |
| `DECISIONS.md` | 一次性決策（id 不可變、schema、儲存分層、never-hard-delete） | 動 id/schema 前 |
| `docs/CLINICAL_RECORD_CONTRACT.md` | **病例資料契約(D39)**:六類來源、每類內容存哪個欄位、針灸分組格式、學習層。AI 推論不准寫進醫師紀錄欄位 | 碰病例輸入、交接檔、病例整理、病例畫面前 |
| `docs/*_CARD_TEMPLATE.md` | 各卡片的格式正本（herb / formula / acupoint / condition / pattern / comparison / symptom / tdis / pharm） | 做該卡片前 |
| `skills/` | 各線工作流程（extra-point / condition-fill / dispatch） | 被派到該線時 |
| `docs/KNOWLEDGE_PATCH_CONTRACT.md` | 研究包進正式庫的交件格式（`scripts/knowledge-ingest.js` 檢查與落庫） | 交研究包、整合研究包前 |
| `docs/PATIENT_EDUCATION_CONTRACT.md` | **病人衛教介面契約(P08 / R4)**:模組格式、紅旗、臨床狀態、外部插圖資料最小化。REVIEW_ONLY | 做衛教內容、衛教畫面、外部 AI 插圖前 |

模板與 skill 衝突時，**以模板為準**。

## 這個專案是什麼

AcuTing OS：Ting 的私人 TCM 學習與臨床工作站（查資料、寫 SOAP、考試準備）。
**私人內部使用，不公開**，不是行銷網站。優先序：準確、可查、雙語、資料安全。

## 內容政策（2026-07-22，Ting 原話：「直接填上，然後標註來源」）

- **填，然後標來源。** 留空加「待補」不是安全選項，是失敗案例。逐筆內容，絕不套類別樣板。
- 新內容以 `review_status:"draft"` 直接上線，Ting 在 app 內審（RV1）——**不需要 staging gate**。
- Gate 只留給三件事：**覆蓋既有 canonical 內容、刪除／退役、範圍變更**——這些先問 Ting。
- 安全欄位（劑量、毒性、刺深、孕期、藥物交互）照常填，但**數字必須具名來源**；查不到就停下來回報。

## 資料安全

`data/` 是知識庫本體。未經 Ting 同意不得：刪記錄、改欄位名、改 id/anchor/code、
重組檔案、移除雙語欄位、覆蓋病例內容。大型遷移先提：改什麼／為何／備份／驗證／回滾。
不得 commit 任何可識別病人資訊；只用去識別化 `patient_code`。

## 工作流程（所有 agent）

1. 開工：`git pull` → 讀 `PROJECT_LOG.md` 最上方 → 確認你的路徑沒有別人未合併的變更 → 開自己的 branch。
2. 進行：小批次（20–30 筆）、小 commit；照憲法 §三 跑驗證。
3. 收工：工作樹留乾淨、push（commit 不等於安全）、在 `PROJECT_LOG.md` **最上方**留 5 行
   handoff（做了什麼／數字 before→after／驗證結果／已知未解／下一步）。
   現況寫進 `docs/AI_TEAM_HANDOFF.md` 自己那一段(Antigravity 的派工與驗收在 `docs/ANTIGRAVITY_HANDOFF.md`)。
   `docs/CODEX_HANDOFF.md`、`docs/CODEX_TASK_QUEUE.md` 是歷史,2026-12-16 起不再更新。
4. 回報格式照憲法 §四：逐欄位數字，禁用「完成」「100%」。

## 安全 gate 的驗證分工（2026-08-12 定；預設不要「叫 Codex」）

> **2026-08-12 起至 8/18:Codex 額度用盡,不可用。** 不要在任何 handoff 裡
> 「等 Codex 覆測」—— 那會讓 gate 無限期停住。這段期間執行層改由
> **隔離的 Opus subagent** 擔任(見下表「執行對抗測試」),攻擊清單仍由 SOL 出。
> 8/18 之後 Codex 恢復,優先用在**當下擋住 landing 的那一個 gate**。

安全 gate（PHI／病人輸出／不可變歷史／傳輸／持久層）改完，**自測綠不算數** ——
2026-08-12 的 AVS 與 P1 兩輪都是「自寫測試全綠之後」才被抓到二階 bug。
分工按「誰抓得到哪一層」，不是按誰有空：

| 階段 | 誰 | 為什麼 |
|---|---|---|
| 攻擊面清單 | **SOL** | 讀契約與程式碼推理出攻擊面（它的 P1 pack 就是這個）。它產出的是 leads，不是判決 |
| **執行對抗測試** | Codex，或隔離的 Opus subagent | 只有真的跑 harness 才抓得到 Map last-wins、解碼上限、app/CLI 分歧這類二階 bug |
| 修復 | 實作線 | reviewer 不改產品碼；找到缺陷回報，修完再一次 focused retest |
| 例行迴歸 | **CI** | 每個被抓到的 bug 都要變成永久 fixture，驗證成本才會遞減 |

- Codex token 有限：只花在**當下擋住 landing 的那一個 gate**，不重跑已綠的輪次。
- 用自家 subagent 執行時要知道它的弱點：**與實作者同源，共用盲點的風險較高** ——
  所以 SOL 出清單那一步不能省，那是外部視角的來源。
- reviewer 一律**不採信派工單裡的數字**，自己重跑；報告出現舊數字 = 沒有重跑。

### 什麼時候停（2026-08-12 Ting 裁定）

P1 / AVS 的對抗覆測**到此為止，不再開新輪**。收斂的證據:嚴重度一輪比一輪低，
而最後兩輪有一半是在修前一輪修壞的東西 —— 那是返工，不是進度。

**之後的規則:只有 HIGH 擋進度。** MED 以下記進待辦，不擋 landing、不開新輪。
HIGH 的定義不變:可洩 PHI、可靜默改臨床值、可繞過已宣告的硬規則。

**2026-08-12 再收緊 —— VALIDATION FRONTIER FROZEN:** 一個 milestone 只允許
一次 independent audit;修完只跑針對該 blocker 的 regression,沒有新的 hard-gate
blocker 就 CLOSE,任何 agent 不得自行對同一 milestone 再開一輪。到 9/5 的配比是
產品 75–80% / QA 20–25%。擋與不擋的完整對照表見
`docs/SPRINT_2026-08-12_BRIEF.md` §Validation Convergence;新的優先序
(Core Loop → Visit Brief → Timeline → Audit → Previsit → CHM-CARE,Previsit
降級 freeze)見 `docs/OPTIMIZATION_PLAN_2026-08.md` 頂端那張表。

**真正擋住「用在真實病人身上」的是醫療內容判斷**（醫囑措辭、來源強度），
不是技術審核 —— 那是 Ting 與 SOL 的職權，工程線不能代答，也不該用更多技術輪
去替代它。

## 技術約定

- 純 HTML/CSS/vanilla JS，無 build step。本機預覽：`node scripts/dev-server.js`。
- JS 用 camelCase，CSS 用 kebab-case，hash 導航依賴穩定的 id anchor。
- 資料檔保持既有欄位名（`code` `name_zh` `name_en` …）；改了 `data/**.json` 必跑
  `node scripts/build-data.js`；UI/導航改動跑 `node scripts/validate-interactions.js`。
- 重構：漸進、小步、不引框架、不一次重寫；中高風險先問 Ting。
