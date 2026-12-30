# AI TEAM HANDOFF — Claude · Codex · SOL · Antigravity 共同工作依據

> **這份是「現況表」,不是歷史紀錄。** 每個 AI 開工前讀、收工時改自己那一段,改完跟著自己的 commit 一起推。
> **四份文件各管一件事(2026-12-16 Ting 裁定,正本在憲法 §一):**
>
> | 檔案 | 管什麼 |
> |---|---|
> | `docs/AI_CONSTITUTION.md` | 規則,最高 |
> | 本檔 | 團隊現況、跨 AI 交接 |
> | `docs/ANTIGRAVITY_HANDOFF.md` | Antigravity 的派工單與驗收狀態(最上方有索引表) |
> | `PROJECT_LOG.md` | 歷史 |
>
> 一件任務的完整內容只寫一處,其他地方放一行連結。`AI_WORK_HANDOFF.md`、`CODEX_HANDOFF.md`、`CODEX_TASK_QUEUE.md` 是歷史,不再更新。本檔不新增規則。
>
> 建立:2026-12-02(Ting「TEAM UPDATE — Codex Rejoins AcuTing OS」)。**repo 是公開的:本檔不寫病人姓名、代號、主訴或任何可識別資訊。**

---

## 0. 基準

| 項 | 值 | 怎麼重現 |
|---|---|---|
| 正式主線 | GitHub `main`(唯一) | — |
| 本檔建立時的 main | `9aeed0b2`(Phase A 第二批),本檔自己的 commit 在它之上 | `git log origin/main --oneline -3` |
| 最近一次更新 | 2026-12-09，D39 正式 UI `ef2183fd`。治療思路、中醫與西醫診斷、實際針灸逐組呈現。Claude 的 D39 資料契約與解析器在 `618009ed`，前期速查與處方修正見 `PROJECT_LOG.md`。 | 同上 |
| 線上 | https://acuting-os.guotingru.workers.dev(Cloudflare Workers,推 main 自動部署) | `curl -s <站>/js/cloud-mirror.js \| grep -c makeMirror` |
| 病例正本 | Cloudflare D1(通行碼保護,只鎖 `/__clinical/*`;知識庫公開) | — |
| CI | GitHub Actions `validate`(push main 觸發) | `curl -s "https://api.github.com/repos/guot-beep/acuting-os/actions/runs?head_sha=<sha>"` |

## 2026-12-27 Claude:Ting 12/25 治理裁定已登記 → [INTEGRATION_QUEUE](INTEGRATION_QUEUE.md)

- **唯一正式整合負責人是 Claude Code。** 其他線交分支與 SHA,不自己併 main。
- P24 已開派工單(只限 staging);理學檢查分 Core 50 與 Extension 9(D42;2026-12-29 Spurling 併回 Core);衛教 Mode B 維持關閉(D41)。
- 治理授權不是臨床核准。AcuTing Play 不在範圍。

## ▶ 給 Codex:Study Hub「臨床延伸」區塊(D42,2026-12-29,Claude 交接)

資料層已做好:`K.clinicalExams.records[].tier` 是 `core_exam` 或 `clinical_extension`。現在 Core 50、延伸 0;9 張延伸卡還沒過臨床審核,**不要自己放資料**。

| 要做 | 邊界 |
|---|---|
| `js/study-hub.js` 加一塊獨立的「臨床延伸」 | 只列 `tier === "clinical_extension"`。0 張時整塊不顯示。文字寫明「不在 SWCS2 Lab 50 項內」 |
| Core 的分母、進度、題庫 | 維持現在的 `exams`(第 33 行靠 `curriculum_refs` 過濾,延伸卡天然進不來)。不要改成 `records.length` |
| 延伸卡的進度 | 自己計數,不加進 Core,也不混進同一個百分比 |
| `js/study-cee.js` 題庫 | 不收延伸卡 |
| 首頁全站搜尋 | `app.js` 的 `unifiedSearch` 沒有檢查卡這一組,搜「Spurling」找不到。要加一組,比對名稱與 `aliases`;檢查卡頁自己的搜尋已修好。`claude/arch-remediation-20261229` 併入 main 之後,比對與分組改在 `js/search-core.js`,`app.js` 只補開卡那段;動手前先看那條分支併了沒 |
| P24 找到的 QA-UI-01、QA-UI-02 | 見分支 `antigravity/p24-*` @ `3a2f850c` 的 `data/staging/package24/CODEX_2330_HANDOFF.md` |

- 不要動:`needlingDepthConflict`、`withholdDepth`、`clinical_exams.json`、`validate-exam-standard.js`。
- 驗收:`node scripts/test-exam-tiers.js`(用 9 張合成延伸卡測 Core 仍是 50)、`node scripts/validate-study-cee.js`,再加一條「延伸區塊只列延伸卡」的測試。交分支與 SHA,不推 main。

## ▶ 給 Codex:12/22 22:45 起的工程優先序(唯一清單,做完一條再開下一條)

**步驟 0 已完成:學習中心 2026-12-23 上線(main `bcbc98e0`)。**
- **Codex 接下來**:從最新 main 開新分支,不要再從 `learning-hub`、`c5` 往下做。P09 兩條怎麼併見 `PROJECT_LOG.md` 同日「學習中心整線」。
- `js/knowledge.js` 的 `noFlagBadge` 現在是函式,要寫 `noFlagBadge()`;少了括號會把程式碼印到卡上。
- 考綱標記的畫面由 Claude 負責(Ting 12/23「你掌控見面」,更正:「介面」)。P11 入診考範圍的畫面還沒做。

**先整線,再加功能。** 實測(2026-12-22,main `37e0cfcd`):`c1`→`c5` 是一條疊起來的線,`codex/c5-ui-verification` @ `287144a6` 已包含 `learning-receipt-ui`、`c1`–`c4`。`codex/learning-hub` @ `1f61ca03`(已含 ACPL、BIO 串接)是另一條。

| 步驟 0:整線 | 內容 |
|---|---|
| 併法 | 以 `c5` 併最新 main(只有 `PROJECT_LOG.md` 衝突,兩邊都留),再併 `learning-hub`(衝突:`index.html`、`js/knowledge-explorer.js`) |
| 重複 | 兩條都做了學習入口。**留 `js/study-hub.js`(`#ws/study`)**;`js/study-preview.js` 的關聯路徑與部位篩選搬進去後,拿掉 `?preview=study` |
| 舊分支 | `c1`–`c4`、`learning-receipt-ui` 之後不再各自更新 |
| 不要動 | `app.js` 的 `needlingDepthConflict`、`withholdDepth`、`shortTechnique`(安全守門,CI 有測試) |

| 順序 | Track | 現有檔案 | 相依 | 可改 | 禁止 | 驗收 | 要 Ting? |
|---|---|---|---|---|---|---|---|
| 1 | **P09 語言** | `scripts/validate-language-render.js`、`scripts/report-render-translation-gaps.js`(c5,608 筆候選);P09 盤點 `data/staging/package09/`(只當線索) | 步驟 0 | `js/**` 顯示層、`styles.css`、上述兩支 | 不補譯文、不改 `data/**`;原文缺英譯要標「原文中文」,不准默默印中文 | 18 個工作區英文模式:介面文字中文 0;資料缺譯全列進清單(id、欄位、語言);中文模式仍中英並列 | 否。Public EN 是否顯示病例數字要問 |
| 2 | **P11 入診考** | `js/study-hub.js`、`ACUTING_KNOWLEDGE.boardTags`、理學檢查 50 張、穴位 `point_identity_*`、`ACUTING_KNOWLEDGE.schoolExamScope`(17 類,12 類有資料;成員用選取條件現算) | 步驟 0;官方範圍檔缺;5 類照 `gap_zh` 顯示缺口 | `js/study-hub.js`、樣式、測試 | 不建新知識卡;不讀 staging;不把校內範圍寫成國考範圍 | 樹狀:十二正經/奇經八脈/特定穴/CNT/理學檢查/SWCS 1–3;每題能回原卡;標明「依課件整理,非學校官方範圍」 | **要**:學校 CEE 範圍檔 |
| 3 | **P08/R4 衛教原型** | `docs/PATIENT_EDUCATION_CONTRACT.md` §7、`scripts/patient-education-contract.js`、`js/avs.js` | 契約已定;存檔層已於 2026-12-24 併入 main(`c4c5df61`),往返測試 `scripts/validate-education-roundtrip.js` | 新檔 `js/patient-education-ui.js`,自己的分支 | 不併 main、不接真實病例、不改 `js/avs.js`、不另寫判定;Mode B 不出現 | 8 語言選單(未審語言顯示原因)、單語/雙語、手機/A4/大字;急症時整塊不出現;「不知道」顯示「還沒問」 | D41 已核准;內容 3 個主題由 Ting 直接核准(SOL 沒審),其餘與正式開放還沒有 |
| 4 | **P10 圖譜** | `js/knowledge-explorer.js`(6,367 對關係) | 步驟 0;13 個 id 對照在 `docs/ANTIGRAVITY_HANDOFF.md`「P09 / P10 / P11 架構審查」 | 顯示層 | 不手填反向關聯;沒來源的邊不畫;退役 id 不顯示 | 症狀/疾病/證型/穴位/方劑/理學檢查六類可逐層展開;一次只開一層;未解析引用維持 5 以下 | 否 |
| 5 | **臨床流程** | `js/preshift-ui.js`、`js/clinical-brief-ui.js`、`js/prepost-ui.js`、AVS checkout、`AcuTingCaseLearning.audit()` | Track 3 的衛教步驟 | 顯示與版面 | 不加新表單欄位;不合併 D39 的六類來源;不動寫入閘門 | 用虛構病例走完 診前→上次治療→診斷→SOAP→結帳→追蹤,**點擊數比現在少**,前後都要量 | 改流程順序前先給她看 |

**Board App 與本系統共用知識的方式:** 知識只有一份,在本系統的 bundle。`https://boardprep.acuting.com/` 不在這個 repo,先用連結互通;要顯示卡片內容就讀同一份 `data/generated/`,不另抄。校內考試讀 `schoolExamScope`、國考讀 `boardTags`,兩個標記分開顯示。

共用規則:每條一個分支;commit 寫「修 bug」或「凍結例外」;本機跑 `validate.yml` 同樣的指令;只用虛構病例。

## 2026-12-24 Claude｜C11 工程接管(Ting 核准,T1、T2、T4、T5 已上線)

- main `a29837b0`。沒上線:衛教原型(D41 已於 2026-12-24 核准架構;下背痛、頭痛、經痛 3 個主題由 Ting 直接核准,SOL 沒審;尚未接進結帳)。精簡門診流程同日由 Ting 核准上線,程式在 `js/preshift-ui.js`(`openCheckout`、`wireCheckout`);C8 落地改到結帳按鈕列時,要保留 `#avsFinalizeBtn`。

- 疊起來的順序:`claude/c11-p09-language-20261224` → `claude/c11-p11-exam-20261224` → `claude/c11-p10-graph-20261224` → `claude/c11-flow-20261224`。最後一條已含前三條。衛教原型與存檔層(`claude/c11-r4-prototype-20261224`)已於同日併入 main;index.html 沒有載入衛教畫面,也沒有畫面會寫那四欄。
- 要測病例畫面不用開 wrangler:`node prototypes/clinic-flow/server.mjs`(四位虛構病人,記憶體病例庫)。頁面就是正式的 `index.html`。
- C8 Rev 2 已進 main(2026-12-24),結帳視窗英文化與衛教接進結帳可以開始;新增的 `#avsSafetyReview`、`#avsDraftWarnings` 也要一起英文化。
- 給 Antigravity:缺譯口徑見下面 P09 那段;紅旗分流表(`js/outreach.js` 的 `RED_FLAGS`)沒有英譯,畫面已標「原文是中文」。

## 2026-12-30 Claude 整合視窗 → Codex｜ee3df2c2 整合驗收,兩處過時已改好

- 整合在 `claude/c517-integration-20261230`,只有 `PROJECT_LOG.md` 衝突,兩邊段落都留。本機 192 支檢查 0 失敗。
- **已改(Ting「直接改好」):延伸檢查的字樣過時。** 現在張數從卡片現算,寫「可從搜尋開啟、本頁暫無教材或測驗」。原因: `js/study-cee.js` 寫死「臨床延伸 — 10、未開放、尚待核准」。九張已由 Ting 2026-12-30 核准上線(main `73a2549f`)。要不要在學習中心開放瀏覽,留給 Codex 設計。Core 50 與測驗維持不變。
- **已改:測試過時。** 原因: `scripts/validate-sol-ui.js` 第 113–114 行找浮小麥「表尖無汗者忌服」與缺英文提示。那句已由 SOL S1(`95ce21b7`)換掉,新句中英都有,畫面沒有漏印。換成現行句子;「缺英文」改成在測試頁臨時遮欄位,要有警示且中文原句逐字都在。五種寬度(375/390/768/1280/1440)全過。請從這個分支接續,不要再從 `ee3df2c2` 開工。
- 檔案分工:`study-hub.js`、`study-cee.js`、`knowledge.js`、`knowledge-explorer.js` 歸 Codex;`app.js`、`index.html`、`styles.css` 一次一個視窗;日誌衝突與推 main 歸 Claude 整合視窗。

<a id="sol-c517"></a>
## 2026-12-29 Codex｜SOL UI/UX Integration Readiness

- 只取 `codex/sol-ui-c517`，由 Claude 統一整合。舊版 sol-ui-readiness 和 sol-ui-readiness-isolated 不重複取用。已將功能移至 5ef76f1e，保留主線安全記載 shadowedBlock 及 C8 改動。未修改 canonical、正式衛教接線或 AcuTing Play。
- 五組引用缺卡保留原 ID，有 herb_id 不再改用拼音猜藥。腰痠和 sym.myalgia 已有卡、無直接關聯。路徑檢查 72,052。P24 缺譯標示與原文並列，浮小麥禁忌英文仍缺，Losartan 四條警告已有中英，耳穴定位只顯示欄位自帶的英文區名。
- Core 限 1–50，排除 clinical_extension。已學沿用裝置進度，本次答題計數重載清除。延伸 10 未開放，不載入課程或考題。Mode B 關閉。
- 設定 PLAYWRIGHT_DIR、CHROMIUM_EXE 後執行 node scripts/validate-sol-ui.js。SOL_BASE_SHA 設為目前分支的產品修改前 SHA 可產生前測。只在測試回應移除正式衛教腳本，既有原型以合成資料獨立驗收。請勿將此測試解讀為正式衛教已停用。另跑 validate-study-preview.js、validate-education-roundtrip.js。藥卡隔離測試增載 translationStatus，保留既有判準與負控。

## 2026-12-24 Codex｜P11 入診考學習預覽

- `codex/p11-school-study` 延續 68e42c8a，基於 P09，產品 ab4ff559。直接開 `#ws/study` → Clinic Entry Exam coursework。與 P09 的差異限 js/study-hub.js、styles.css、scripts/validate-school-study-ui.js、scripts/validate-study-preview.js 及兩份交接。正式導覽與 NCBAHM 標記不動。未合併至 main 或部署。
- 校內課件 17 類中 12 類有卡。總穴等分類、交會穴、CNT、SWCS 1 技能及 SWCS 3 檢驗判讀缺卡。缺官方 CEE 考綱。SWCS 1–3 沿用原 Board Prep 連結，只驗入口。站內 SWCS 2 有 50 張，按部位 → 症狀 → 疾病 → 檢查方式縮小範圍，可跳層。依 supports_condition_ids 與 sign_symptom_ids 取現有連結，38 張有疾病連結，其中 30 張可從症狀到達。12 張缺疾病、另 8 張缺症狀路徑，仍可依部位或名稱查找。自測、錯題只存本頁記憶體。
- `node scripts/validate-school-study-ui.js` 17 類、5 缺、28 組、1,000 次卡片歸屬（跨組重複）。`scripts/validate-study-preview.js` Chromium 375/390/768/1280/1440 × 兩模式通過。390/1440 腰椎 → 無力 → 腰椎椎間盤突出 → 理學測試 2 張，切語言與回原卡保留篩選。ST36、督脈返回、紅旗提示、5 題、強制答錯與原卡重練通過。互動檢查 0 警告、0 失敗。無病例、D1 或知識資料寫入。

## 2026-12-24 Codex｜P09 英文與雙語顯示

- `codex/p09-global-integration-20261224` 原驗收 0941e0cb，已同步主線 53bd0a20 並保留 Claude 的 reader-text、nausea 與安全修正。6e8527e9 與起點 17bb79b7 相撞 2 檔（日誌、knowledge 的紅旗來源），再取 cfcd6fdc 獨有變更時 knowledge 5 處、learning-queue-ui 3 處。保留主線來源、警告、noFlagBadge()、歸經轉義、臨床偏好與未載入狀態。無 data/、D1 或規則變更。未合併至 main，未部署。
- Playwright Chromium 隔離本機檔案、阻擋外站與臨床服務。各列 PASS 指 1440 與 390 px × 英文與雙語的初始工作區可載入、無頁面溢出、英文未標來源中文 0。計可見含漢字文字節點、選項與控制屬性，含共用導覽，非唯一字串。基線取 main 53bd0a20，修後數量均為已明示來源的原文。每次冷啟動有 2 筆攔截錯誤（字型、臨床連線），其餘 console error 與 pageerror 0。
- 缺英是 --rendered 的 missing 欄位，與畫面節點不同單位。— 表示無獨立雙語欄位盤點，跨卡頁按原卡計。資料交給 Antigravity 判讀，混合文字和長度差不等同缺譯。未逐句認證醫學等義。

| 工作區 | 狀態 | 前 桌/手 | 修後中文 | 減少 桌/手 | 缺英 | Antigravity 核對 | Console 桌/手 |
|---|---|---:|---:|---:|---:|---|---:|
| Home | PASS | 13/14 | 0 | 13/14 | — | — | 2/2 |
| Quality | PASS | 26/27 | 0 | 26/27 | — | — | 0/0 |
| Acupuncture Points | PASS | 184/185 | 175 | 9/10 | 0 | 混寫 175，董氏陣列差 360 | 0/0 |
| Channels | PASS | 41/42 | 32 | 9/10 | — | 經脈原文 | 0/0 |
| Formulas | PASS | 463/464 | 48 | 415/416 | 0 | 加減缺中 3，混寫 4，長度 1 | 0/0 |
| Herbs | PASS | 1102/1103 | 6 | 1096/1097 | 1 | 禁忌，藥用部位缺中 174，混寫 7，長度 18 | 0/0 |
| Pharmacology | PASS | 42/43 | 33 | 9/10 | 33 | gap_note，警告缺中 1 | 0/0 |
| Symptoms / Knowledge Explorer | PASS | 9/10 | 0 | 9/10 | 0 | 症狀混寫 9 | 0/0 |
| Comparison | PASS | 12/13 | 2 | 10/11 | — | 比較原文 | 0/0 |
| Conditions / Patterns / TDIS | PASS | 1865/1866 | 720 | 1145/1146 | 192 | 取穴證據 133，轉介 31，疾病注意 26，感覺缺損 2，混寫 45 | 0/0 |
| Sources | PASS | 29/30 | 20 | 9/10 | — | 保留原書名 | 0/0 |
| Cases / Clinical Brief | PASS | 9/10 | 0 | 9/10 | — | 僅虛構資料 | 0/0 |
| Pre-shift | PASS | 11/12 | 0 | 11/12 | — | — | 0/0 |
| Learning Hub / Physical Examination | PASS | 9/10 | 0 | 9/10 | 0 | 50 張檢查所查欄位 | 0/0 |
| Learning Queue | PASS | 10/11 | 0 | 10/11 | — | — | 0/0 |
| Outreach | PASS | 10/11 | 0 | 10/11 | — | — | 0/0 |
| Monthly Journal | PASS | 10/11 | 0 | 10/11 | — | — | 0/0 |
| Herb Inventory | PASS | 12/13 | 0 | 12/13 | — | — | 0/0 |
| Patients | PASS | 10/11 | 0 | 10/11 | — | 僅虛構資料 | 0/0 |

- 2026-12-24 由 Claude 接手（C11 T1，分支 `claude/c11-p09-language-20261224`）；復核用 `scripts/validate-language-render.js`（76 格與 34 項），`node scripts/report-render-translation-gaps.js --rendered --reasons`（逐 id/欄/語言）。原 main 腳本 608（英 361、中 247），擴欄直接對照 881，按顯示取值含取穴證據 1,023（缺英 226、缺中 178、混寫 240、長度差 379）。三種口徑不相減。症狀樹 154 → 26 → Headache → 證型 → 方劑，兩層返回與診前回程偏移 0 px。另驗臨床服務離線、空清單、虛構病例與展開摘要。實機、真實服務及全庫逐句審譯不在測試內。

## 2026-12-23 Claude｜C9 治理

- P21–P23、夜間 Track A–F 派工已補登,P20、P12 中文、R4 的退件清單在 [`ANTIGRAVITY_HANDOFF.md`](ANTIGRAVITY_HANDOFF.md)「C9 退件」。C8 由另一個 Claude 視窗負責,本次沒動。

## 2026-12-23 Codex｜C5 整線

- `codex/c5-ui-verification` 承接 C0–C4 與 learning-hub 1f61ca03，基準 cc267d8e，產品 197ee7e6。只審整合差異。舊入口說明由本段取代。學習中心直接預覽 `#ws/study`，正式導覽保留 `#ws/learn`，病症單卡 `?preview=condition#ws/condition`。未合入 main 或部署。
- 路徑以 `git diff --name-only cc267d8e...197ee7e6` 為準。app.js、index.html、styles.css、js/ 顯示層和 router、scripts/ 顯示測試與清單、兩份交接。與本輪主線比無 data/、src/ 差異。日誌保留兩邊。主線新增的安全攔截未修改。
- 24ba3b43 本機 Chromium 1280×900，同版正常頁與預覽各五次，毫秒中位/最慢。首次 2320.8/2579.8 → 502.1/557.1，再入 498.1/527.4 → 115.4/148.1，DOM 37478 → 2020。headache 28 筆，64.1/69.4 → 66.1/74。選第二張 33.7/114.5 → 34.1/50.2（原版展開定位，預覽替換單卡）。跨頁回程 85/131.1 → 82.4/94.3。搜尋與選卡中位未改善。未量正式網站速度。
- **執行方式(12/24)**:`node scripts/build-site.js` 後跑 `PLAYWRIGHT_DIR=<playwright-core 目錄> node scripts/run-browser-checks.js [檔名片段]`,6 支一次跑,任一支失敗就 exit 1。**直接 `node scripts/validate-xxx.js` 跑這 6 支會 exit 0 但什麼都沒測**;它們不在 CI。
- Playwright CLI run-code 於 127.0.0.1:18441，scripts/validate-{workspace-display,condition-preview,reader-resilience,language-render,study-preview,preshift-return-ui}.js。前 3 支於同步前驗證 19 路由 × 5 寬 × 2 語言、切卡、離線已載入內容、延遲 800 ms、長字、合成警示缺譯、觸控模擬、Tab、列印事件與 CSS 2 倍。後 3 支於同步後驗證 17 組語言與讀取狀態、CH A 304/304 對 305 卡、C 181/181 含蠲痹湯、理學檢查 50 張、自測、兩條關聯路徑、合成新複診。正式登入、實機與實體列印未測。
- 診前從已選病人按最近用穴或追問各一次，無手動捲動。390/1280 原追問底端距卡頂 1593/1392 px，新增原方藥連結後 1792/1450 px。查穴一次加返回一次，原版退回速查，現於五尺寸詳情與展開狀態保留，偏移 0 px。關聯方藥只限已解析結構化 ID，Esc 返回。Public EN 已載入合成資料仍顯示計數與最近病例，是否改權限請 Ting / Claude 裁定。未載入改顯示未知，未改存取規則。
- `git diff --check`、`node scripts/check-delivery-scope.js --strict codex/c5-ui-verification` HARD 0 / SOFT 10（病例顯示、測試腳本），`node scripts/validate-<name>.js` 的 ui-freeze、knowledge-explorer、symptom-standard、comparison-standard、interactions、content-junk、case-learning、import-receipt、preshift、preshift-export、learning-queue、school-exam-scope、knowledge-parts，以及 test-safety-direction-regressions、build-data、build-site 均 exit 0。160/62/222/45，學習佇列 61+1 失敗 → 62 通過，安全 26。症狀 154、鑑別 43、關係 6379（主線 +12），5 未解析、1 無直接關聯保留。CI 逐 SHA 查 GitHub。P09 接資料混語、警告原文，P11 接 17 類校內範圍。
## Codex｜Priority 0 單一審核版

- `codex/p09-mobile-review`（同步 410eb27e）沿用 C11 的語言與原文標示，手機四個操作移至頁首，資料狀態改為頁內顯示。 validate-language-render passed，34 → 37 checks，writes 0。 待審，未部署。

- [#140](https://github.com/guot-beep/acuting-os/pull/140) 沿用 `codex/learning-hub` 作交付分支，整合提交 `ed130a56` 的第一父為 C5 `e48dad30`（已包含 Hub `1f61ca03`），第二父為 main `5682e12d`。不再分別合併 C1–C5 或舊預覽。直達 `#ws/study`，正式導覽仍為 `#ws/learn`。待審，未部署。
- 範圍 HARD 0、SOFT 9。臨床摘要只動顯示，八支腳本是唯讀報表或 UI 回歸。附錄 C 改驗 181 張，診前返回須等穴位頁真正掛載，原時間上限、狀態及位移檢查保留。P09、P11 另排。

## 2026-12-22 Codex｜學習中心與 D40 第二期

- `codex/p11-course-review`（同步 410eb27e）課件標題 0 → 4，17 類保留 5 缺口，沿用原有進度與原卡。 validate-school-study-ui { domains: 17, gaps: 5, groups: 28, checked: 1000 }， [study-cee] PASS 2906 項。 待審，未部署。

- `codex/learning-hub` 基準 `37e0cfcd`。介面 `744679a6`、`1a9e9c82`、`62d90292`。已單獨沿用 `952421a6` 的方藥篩選，請勿重複合併 `codex/ch-board-filter`。D39 回執已由 C5 納入。
- 整合版直達 `#ws/study`;頂部學習 → `#ws/study`(Ting 12/23 裁定「改指學習中心」),臨床選單與原卡保留 `#ws/learn`。SWCS 2 可用部位、別名、#編號查 50 張卡，沿用 V3 原卡的注意、限制與來源。五題練習對照卡內陽性發現，選項取現有卡名，錯題與已練題數只在分頁記憶體，重載清除。校內、入診考與國考沿用 Board Prep，SWCS 三個入口對照該專案 main `c27d5a92`，登入後進度未測。
- 只讀 `boardTags`。CH A 304 條對應 305 卡，CH C 181/181 條。ACPL A 有 27/28 條可直達，BIO A 保留 118 條，B 只列 41 類，C 保留 14 條。舉例、未配對項、分類皆分開。補充劑只有配對名稱，沒有獨立讀卡頁。未讀草稿、staging 或舊高頻旗標。
- Claude 請保留目前未配對標記與寫入閘門，補充劑若有正式閱讀入口請留 API。SOL 可從 ACPL 的 Dingchuan 和 BIO A 的 acne 核對原卡與舉例區別。Antigravity 仍按原派工審核，無需重製。下方穴位慎用、證型病名連結、藥卡待登記欄位與學習層孤項整理留待分批處理。


## 2026-12-24 Claude:考綱缺卡清單(D40)

量法:`data/exams/board_tags.json` 沒對上的 26 列例子,逐詞查正典名稱與別名,再對近期研究分支。考綱連結(已有卡、只差別名)由 C6 那條在做,這裡不列。

- **已有稿,等審**:P20 共 35 張(病症 17、補充品 17、肩前穴 1),`antigravity/p20-board-gap-cards-20261223`,C9 治理那條在審。全部落地後,附錄 C 的補充品例子全有卡,ACPL 28/28。
- **還沒有人做的病症(4 張)**:皮膚癌(含黑色素瘤)、骨癌與骨轉移、癌症疼痛、大腸桿菌感染(食物中毒那型;泌尿型已有膀胱炎與腎盂腎炎)。鏈球菌已有急性咽喉炎、扁桃腺炎、猩紅熱,心搏過速已有心悸與 SVT,只差連結。
- **西藥(附錄 B,41 類)**:P12 落地後仍一個藥都沒有的 4 類:止咳(dextromethorphan、benzonatate)、皮膚外用(hydrocortisone、tretinoin)、戒菸(varenicline、尼古丁)、大麻素。
- **不用做卡的字**:trauma、degenerative disorders、blood／organs、normal and with complications,是分類說法。

## 2026-12-24 Claude:知識圖譜全庫連結(補 C6、C7 沒量的部分)

C6 量了 15 個主題的「症狀→病症→檢查」,C7 量了斷鏈與同名(`report-graph-integrity.js`,還在 `claude/c7-learning-contract-20261223`)。這裡只補全庫的其他段。沒有改任何卡。

| 段 | 有連結 | 正反都沒有 |
|---|---|---|
| 證型→穴位 | 145/151 | 5 |
| 證型→方劑 | 133/151 | 15 |
| 病名→證型 | 158/160 | 2(破傷風、月經不調) |
| 病症→證型 | 393/511 | 108 |
| 病症→症狀 | 152/511 | 359 |
| 檢查→病症 | 38/50 | 12 |

- **從症狀走不到任何病症:66/154 張症狀卡**。待審稿已補 30 張,還有 36 張沒人補。有急症意義的先做:吐血、流鼻血、弛緩性癱瘓、顏面痛、牙痛、耳痛、乳房脹痛;髖痛與放射性腿痛 C6 已派。五心煩熱、嘆氣這類中醫症狀可以不連。
- **證型沒有方劑的 15 張**:痰熱壅肺、痰蒙心竅、腎氣不固、血熱、風濕痹、熱痹、衝任不調、氣淋、膏淋、氣秘、熱擾胸膈,以及奇經 4 張。奇經那 4 張可能本來就只用穴位,先問來源再補。
- **斷鏈 27 條裡只有 1 條是寫錯 id**:`drug.phenelzine` 的 `drugclass.ssri` 應為 `drugclass.ssris`(12/24 已改)。畫面印的是文字,警告沒少,只是點不開。其餘是卡還沒建,或像 `cond.stroke` 要先選急性中風或中風復健。
- **兩邊名單不一致**:78 條只有穴位卡寫了證型、55 條只有方劑卡寫了證型。畫面會自己推反向,先不補。

## 2026-12-24 Claude:33 張病症卡的「發現缺陷」標記重對;匯入清單不再從別處印出來

分支 `claude/hidden-import-leaks-20261224`(從 main `53bd0a20` 開)。醫學資料 0 筆變動。Ting 12/24:「推進 main，5 張標記也拿掉」。

**標記重對**(標記來自 8/12 審讀;這次拿卡片現在的畫面與資料逐張比對):

| 現況 | 張數 | 卡 |
|---|---|---|
| 當時的缺陷已不在,整張讀過沒看到別的 | 5 | 焦慮症、流感、黃體功能不足、梅尼爾、周邊神經病變 |
| 當時的缺陷已不在,但同卡兩段說法打架:針灸範圍寫「查證結論:證據有限」並附來源,穴位欄寫「沒有人逐穴查證過」 | 5 | 跟腱病變、急性腰扭傷、腕隧道、網球肘、落枕 |
| 當時的缺陷已不在,但卡上寫「4 穴已移回顯示」而欄位是空的 | 7 | 繼發性閉經、橋本氏、髖關節炎、高爾夫球肘、半月板、骨鬆、雷諾 |
| 畫面上還看得到缺陷 | 7 | 慢性胃炎、類風濕(西醫病理仍是部落格文);緊張型頭痛(寫「部分系統性回顧」,沒具名);不寧腿(研究方案含三陰交,孕期只有泛稱提醒);卵巢儲備下降、更年期、月經過多(紅旗或風險因子混入不是該類的條目) |
| 畫面已不列,只剩資料裡的整頁匯入 | 9 | 氣喘、頸椎病、子宮內膜異位、五十肩、膝關節炎、腰椎間盤、偏頭痛、原發性痛經、坐骨神經痛 |

第一列 5 張已拿掉標記(33 → 28);其他先留著,第二、三列改說明後才能拿。拿掉的做法:在 `docs/research_packs/COND_FULLDETAIL_EYESON_03.md` 最後的「重審」表加一列,再跑 `scripts/build-content-quality-overlay.js`;要整張重讀加 Ting 核准,安全暫扣的卡會被擋下。全庫「兩段說法打架」共 11 張,「4 穴移回但空白」共 29 張。

**修掉的顯示錯誤**(`app.js`):
- **穴位卡的關聯病症**:1,692 條裡,1,082 條來自病症卡自己寫明「不是處方、不列出」的整頁匯入,270 條來自已撤下的共用四穴樣板;合谷、三陰交因此還掛著妊娠劇吐、胎位不正、試管嬰兒輔助。現在只列病症卡自己還列著的 340 條(其中 276 條還沒查證療效,標題會寫出張數),其餘寫明幾張沒列。185 穴有連結,修後 109 穴還有得列。
- **穴位卡的證候標籤**:舊代號與正式證型重複印的 117 個合成一個;「氣血不和」「臟腑虛弱」早已判定不登記,不再印;英文畫面改印英文名(剩「風火上擾證」1 個沒有英文)。
- **搜尋病症**:以前比對卡上看不到的匯入分型,搜「勃起」跳出原發性痛經、五十肩等 44 張。改成只比對名稱、別名、摘要與症狀標籤:勃起 44 → 5、耳鳴 54 → 6、便秘 38 → 7、頭暈 1 → 14、懷孕 0 → 9。
- 測試:`scripts/test-point-condition-links.js`(已進 CI)、`scripts/test-unified-search.js` 加一段;舊程式跑兩支都會紅。

**給各方**:Codex 重做穴位卡時,關聯病症一律走 `conditionListsPoint()`,不要直接印 `related_conditions`。Antigravity 不必動資料;要讓一條連結重新出現,做法是在病症卡補有來源的穴位。

**同一輪另外核對了 Antigravity 夜間整理與 P22 重交稿**,結果在 `docs/ANTIGRAVITY_HANDOFF.md`「第十一輪」。**SOL／Ting 注意**:夜間整理的穴位矩陣把別穴的針法接到期門等穴上(寫成直刺,講義是斜刺),灸法矩陣漏掉 17 穴「不建議灸」的原文;兩份都不要拿來裁定。線上的卡沒有受影響。

## 2026-12-25 Claude:線上西藥安全修正入庫(C3 85 條、C2 145 條,45 張藥卡)

- SOL 逐條裁定,Ting 2026-12-25「西藥修正上線，排程繼續」。入庫 commit `608e6e20`,核准檔與回滾檔在 `data/ingest/approvals/`、`data/ingest/audit/`。
- 退回:`node scripts/knowledge-ingest.js rollback <稽核檔>`,先退 C2 再退 C3,然後 build-data。
- 還沒做:rivaroxaban 主標籤換成 XARELTO;atropine 3 條等針劑與眼藥水分開。

## 2026-12-24 Claude:審核佇列第十四輪,線上西藥修正稿(已入庫,見上一段)

- 分支 `claude/c3-live-drug-safety-20261224` @ `2f740a77`:C3 85 條加 C2 143 條,改 45 張線上藥卡,其中 36 張有 SOL 標成 P0 的句子。正式資料還沒動,沒有核准檔。
- 兩份一起模擬寫入最新 main:228 條全部寫入,6 項檢查全過,缺陷數沒有變多;印出 6 張卡讀過。
- 還沒完:14 條「監測補充」的英文與 ticagrelor 一處黑框誤標沒給 SOL 看過;rivaroxaban 主標籤還沒換成 XARELTO;atropine 3 條暫停。
- 新登記欄位 `monitoring_note_en`(中文欄的英文對側,畫面本來就會印)。
- P12 新卡:36 條來源缺口已裁並套進稿件;上線前要先登記 152 張的 DailyMed 與 MedlinePlus。

## 2026-12-24 Claude:審核佇列第十三輪與 SOL 直接送審

- Ting 12/24 授權 Claude 直接把 C1–C5 交給 ChatGPT SOL,不再人工轉貼。送審包與裁定原文都放 `docs/research_packs/sol_batches_20261224/`。C4、C5 就是 SOL 已裁過的 P20 第一批 21 張,不重問,由 P20 複審涵蓋。
- 佇列 44 包,待核准 3,843 → 3,864、退件 101 → 80。正式醫學資料 0 筆變動,網站不變。
- **線上 65 張西藥的禁忌欄全部對過標籤禁忌節**:6 張少列標籤明列的禁忌(heparin 缺 HIT 病史、carvedilol 缺嚴重肝功能不全與過敏史、phenytoin 缺肝毒性病史與 delavirdine、carbamazepine 缺 nefazodone、propranolol 與 diltiazem 缺過敏),已補進 C3(Q7)送審。黑框沒有整個主題缺漏。
- Antigravity 重交結果見 `docs/ANTIGRAVITY_HANDOFF.md`「第十三輪」。

## 2026-12-24 Claude:審核佇列第十二輪(P12 西藥、P21 與 R4 重交)

- 佇列 44 包,待核准 3,831 → 3,843、退件 113 → 101。正式醫學資料 0 筆變動,網站不變。
- **P12 西藥新卡 153 張(還沒上線)**:黑框與禁忌逐張對過各自引用的藥品標籤,連同自稱黑框的句子與「禁用」用語,再加交互作用節,再加第 5 節與不良反應,共改 97 張;49 張補回卡上漏掉的黑框或禁忌,30 張補上漏掉的併用警告,30 張補上漏掉的第 5 節警告。分支 `claude/p12-atomic-staging-20261221` @ `c06c1c59`,逐欄紀錄在該分支 `package12_atomic/master_manifest.json` 的 `label_text_check_2026_12_24`、`label_scope_check_2026_12_24`、`label_interaction_check_2026_12_24`、`label_adverse_check_2026_12_24`。**153 張對標籤這件事到此做完**,剩 SOL 裁定。
- **等 SOL**:P12 有 29 張 36 條禁忌、警語或嚴重反應在引用的標籤找不到(例如 haloperidol 與路易氏體失智、nifedipine 與心因性休克),要指定出處或刪除;mycophenolate 四欄還寫 REMS,標籤沒有。
- **P21、R4、夜間整理重交**:結果在 `docs/ANTIGRAVITY_HANDOFF.md`「第十二輪」。
- **P20 不在這一輪**:`00acc1cc` 是 SOL 裁定之前交的 C9 14 張重交稿,還沒有人複審。

## 2026-12-24 Claude:審核佇列第十輪(P21、P22)

- 379 條全部讀過:修正稿 244 條、退件 81 條、灸法 54 條不採用(線上已有)。佇列 44 包,待核准 3,981 → 3,846、退件 17 → 98。正式醫學資料 0 筆變動。
- 逐條理由在 `docs/ANTIGRAVITY_HANDOFF.md`「第十輪」與 `data/staging/package21_returned/`、`package22_returned/`。
- **等 Ting**:檢查卡範圍要不要從 SWCS2 Lab 50 項(D38)擴大。候選 10 項:Neer、Hawkins-Kennedy、Jobe、Spurling、Lachman、Thessaly、Phalen、Tinel(腕)、10 g 單絲、128 Hz 音叉。
- **等 SOL**:101 卡的紅旗來源與 6 條登記檔依據;ST26–ST29 孕期禁忌的依據(併題組 N5);CV14、GV1 刺向(題組 N1–N4)。
- **缺卡**:跟腱斷裂。湯普森試驗目前沒有可以連的病症卡。

## 2026-12-24 Claude:審核佇列第八輪(P17 與 C9 治理)

- (最新數字見上面第十輪)多出來的是新登記的 P20、P21、P22。 P13、P14、P18 的 10 份與 P17 的 6 份修正稿都在 `data/staging/queue_lift_20261223/`。
- **P17 還不能整批入庫**:模擬入庫後 3 支驗證器會紅,原因是 CV16(要跟英文刺法更正一起上)、BL40(英文較深);EX-LE8 已改用重交稿,要重跑模擬;另外 2 處是測試寫死現況,入庫時要一起更新(SI14 等 5 穴的顯示狀態、LU8 多一行灸法說明)。
- **英文畫面少了孕期警告**:41 穴的中文卡有,27 穴英文找不到。4 穴在 P17 稿裡補了;10 穴另做 `pregnancy_en_20261223`(附課件頁碼);剩 13 穴(BL27、SP13–15、ST22–24、ST26、ST27、ST29、GB27、GB28、LR1)的中文警告查不到課件來源,要 SOL 給依據才能交稿。課件把 UB-31–34 列為孕婦禁用,卡上只寫需評估,稿子已補上課件這句。
- **等 Ting 核准**:P13 第一批 383 條、80 張病症卡(內容跟 12/22 那份一字不差,只更新編號與出處版本),名單在 `data/staging/p13_first_batch_20261222/approval_request.json`。
- **SOL**:要看 1,797 條。P17 有 4 穴正式卡的英文第一行跟新警告打架(GV6、GV7 寫 perpendicular,警告只准斜刺;SP20、TE16 深度 0.5–0.8 對 0.3–0.5 寸)。其餘先看 19 張病症的針灸範圍(`package13`)、12 張證型的配穴理由(`package14`);風險因子「可不可以介入」由 Claude 改判 25 列,請抽看。
- **西藥待審稿對過標籤原文**:P12 的 153 張、P07 的 16 條,各自下載引用的 DailyMed 標籤比對。22 張寫了標籤沒有的章節號,21 張已改(剩 1 張查過沒錯);其中懷孕哺乳欄 15 張整欄照標籤重寫。工具 `scripts/audit-drug-label-sections.js`(要連線,不進 CI)。
- **線上西藥 65 張**:黑框、章節號都對得上;9 張警語整欄空白,含 digoxin 與 levothyroxine。阿托品卡引用的是眼藥水標籤,適應症卻是注射用途。塞來昔布卡寫「併用 fluconazole 減量 50%」,標籤只對低代謝者這樣說。三件都要改正式卡,**等 SOL／Ting**。
- **SOL 題組已備好**:[sol_batches_20261224](research_packs/sol_batches_20261224/README.md) 11 份、51 題,先刺向與深度(N1–N4)、孕期(N5)、急脈與崑崙(N6),再停藥與急診(E1–E5);涵蓋 698 條。其餘約 780 條等 E 題的 911／急診分級定案再出。
- **英文針法比課件深**:361 穴裡 147 穴,其中 125 穴中文沒有這個問題。N6-Q4 請 SOL 給一條通則;在那之前,警告裡不准再寫更深的數字(引擎擋)。
- **卡上功效像是別穴的**:LR12 急脈寫「健脾消脹…主治胸肋痛、腹脹、黃疸」(像章門),ST26 外陵寫「主治外踝腫痛、足跟痛」。這兩段是 CloudTCM 原文就錯,不是搬錯卡;卡上另有正確主治。GB36、TE11 也不像,還沒查。要改得走核准。
- **改稿說明不准進正文**:P17 有 9 條寫著「已修正原「直刺…」」,核准後會把舊深度印回卡上;已清掉,引擎改成擋下。
- **Antigravity**:第五、六輪退件表在 [ANTIGRAVITY_HANDOFF](ANTIGRAVITY_HANDOFF.md#派工索引)。第五輪剩下的幾乎都是來源要寫到頁。

## 2026-12-22 Claude:審核佇列重審

退件清單(Antigravity 照著修)在 [ANTIGRAVITY_HANDOFF](ANTIGRAVITY_HANDOFF.md#派工索引);逐包原因在 `data/ingest/review_queue.json`。

- **SOL 先審**:`needling_direction_20261222`(5 個胸背穴位,線上英文寫可直刺)。其次是 P18 第 1–5 批裡夾帶急診或停藥指示的 65 條。
- **Ting 要裁**:蠲痹湯用哪個版本;P18 第 1–5 批的加深內容(SOL 看完之後)。
- **以後新包**:`check` 退件數是 0 才審內容。

## 2026-12-22 Claude:R4 病人衛教治理裁決(REVIEW_ONLY)

規格 [PATIENT_EDUCATION_CONTRACT.md](PATIENT_EDUCATION_CONTRACT.md);逐項裁決與 Antigravity 派工 [ANTIGRAVITY_HANDOFF](ANTIGRAVITY_HANDOFF.md#派工索引)。正式資料、畫面、病例 0 筆變動。

- **Codex**:照契約 §7 用虛構資料做畫面原型,留在自己的分支。不併 main、不接真實病例;Mode B 預設不出現。
- **SOL 要審**:DEC_05 補洞後的 Rev 8、P0 七條安全內容、4 個收下的 safety token 各自擋什麼、兩張新卡(`data/staging/package08/r4_cards/`)。
- **Ting 已授權**(2026-12-22):P08 研究與 staging 解除暫停,R4 可動工;正式上線繼續暫停。
- **Ting 已核准**(2026-12-24):D41,只含架構。正式開放與 Mode B 另外裁。
- **引擎修正**:`knowledge-ingest` 新增症狀卡時,`taxonomy_ids` 改對分類詞彙表。以前任何新症狀卡都會被誤擋。
- **已知問題(現行 `js/avs.js`,這次沒動)**:`normalizeSafetyFlags` 不認否定句與過去式。「not pregnant」「無糖尿病」「warfarin stopped 2024」「aspirin allergy」都會被當成「有」;
  反過來,SOAP 表單提示文字教人填的 `safety.anticoagulant_use` 對不上任何建議規則,抗凝血提醒不會出現。`findBannedTokens` 也不擋 `herb.`、`formula.`、`note.`、`case.` 代碼。

## 2026-12-21 Claude:P12 標的原子化、考綱標記第二期、學習層編輯往返 → Codex 接手

研究包現況與退件看 [ANTIGRAVITY_HANDOFF 派工索引](ANTIGRAVITY_HANDOFF.md#派工索引);逐包閘門數字在 `data/ingest/review_queue.json`。
正式庫的醫學內容這次**一筆都沒動**:3,586 條可審、0 條擋下、0 條已核准。

### 給 Codex 的資料契約(恢復額度後直接做,不用等 Claude)

| 要做的畫面 | 直接讀 | 規則 |
|---|---|---|
| **Board Study Center** | `ACUTING_KNOWLEDGE.boardTags`(core 分片):`records` 是陣列,每筆 `{ id, tags: [{ exam, node, entry, basis, match, example_of?, alias_basis? }] }`,655 筆;`coverage`、`unmatched`、`category_only` | 只有 CH 附錄是窮舉。ACPL / BIO 附錄自己寫「不限於此」→ **不准顯示「不在考綱」**。`example_of` 要標明是括號舉例。`data/exams/board_topic_map.json` 300 列全是草稿,不准上畫面;核准後會自動變成 `basis: "topic_mapped"` |
| **Knowledge V3 西藥** | `js/drug-target-query.js`(全域 `AcuTingDrugTargets`):`targetIdsOf(drug)`、`buildIndex({drugs, targets, legacyMap})` → `drugsFor(targetId)`、`query({ all: [ids], any: [ids] })`、`resolve(舊 id)`、`unresolved` | 一味藥可以有多個標的,不要直接讀 `drugtarget_id`。沒有標的時印 `target_note_zh/en`,不要印「未知」 |
| **Knowledge V3 證型** | 大卡區塊 `data-pattern-treatment-safety`(`contraindications_*`、`cautions_*` 陣列,`mistreatment_consequence_*` 字串)、`root_or_branch` = root / branch / both | 已會印,可改樣式;欄位空就整塊不出現 |
| **Clinical Learning Layer** | `AcuTingCaseLearning`:`forNote(soapId, cases)` 讀;`audit(doc, cases)` → `orphans`、`mismatched`、`invalidItems` | 寫入閘門照舊關著。**整理畫面已有(12/24)**:學習佇列最上面「學習筆記對不上病歷」,只在對不上時出現,只列不改;測試 `scripts/test-learning-audit-ui.js` |

### 要 Codex 修的畫面問題

1. **穴位慎用中英混在一起**(`app.js` 約 474–480 行):把舊 `cautions` 與英文 `danger` 併進中文卡,例 GB2、GB19。要分語言,絕對禁忌與慎用也分兩塊。
2. **`related_tcm_disease_ids` 沒有畫面印**:P14 有 25 條等它,先補渲染再收。
3. 161 張新藥卡帶四個還沒登記的欄位(`brand_names_zh` 161、`patient_education` 78、`dosage_forms_and_routes` 28、`formulation_scope_note` 6):要印再告訴 Claude 登記,不印就不收。
4. `learningTitles` 還缺 `lesson`(12/16 就列了)。

## 2026-12-16 Codex｜[Knowledge V3 試行](KNOWLEDGE_V3_PILOT.md)

- [PR #139](https://github.com/guot-beep/acuting-os/pull/139) 僅試行 Symptoms 和 Pattern Comparisons。範圍檢查 HARD 0。唯一 SOFT 為新增唯讀測試 `scripts/validate-knowledge-explorer.js`，核對分類涵蓋、正反向引用與缺口，未修改既有驗證器。
- 分支 `codex/knowledge-v3` 基於 `74ac3603`。症狀與鑑別頁加入分類樹、單卡閱讀及逐層關聯地圖。沿用 Package 05 配對與安全審查。分類 154/154 與 43/43。藥卡已隨 P05 入主線，不重複處理 #137。
- Claude 保留 Package 06 後續審核與病例工作。未調整 Learning Layer、寫入閘門、D1、醫學資料。氣血津液與矛盾若要逐項對照，需要原始資料提供可溯源欄位。請勿由 UI 推定。
- SOL 可從上方試行紀錄核對共同主症與共同鑑別的區別、5 個未解析引用及 1 張無直接關聯的症狀卡。未核准內容不加官方考綱標記。
- Antigravity 沿用原有分工，請以已合併的 P05 為準。上述缺口僅供對帳，無需另建卡或改 UI。若發現來源差異，請把記錄 ID、欄位和證據寫回此處。

## 2026-12-16 Claude:Orchestrator v1 — 交付驗收改由唯讀子代理做(Ting 核准第 1、2 步)

**給所有 AI**:你推的 `claude/` `codex/` `antigravity/` 分支會被自動列出並檢查範圍。判準就是憲法 §一,沒有新規則:
- `node scripts/check-delivery-scope.js <你的分支>` 自己先跑一次。**HARD** = 越界或紅線(內容線碰 UI/scripts、Codex 碰 `src/**`/`js/cloud-mirror.js`、
  PROJECT_LOG 有刪行、`data/**` 整檔刪、curriculum)→ 要 Ting 裁定;**SOFT** = 不是你那條線平常的路徑,在本檔或 ANTIGRAVITY_HANDOFF 寫理由。
  研究包放 `data/staging/**` 不算越界。合併 commit 的衝突解法帶進的檔也會被標出來(落地會換掉 main 上的版本)。
- 退回時修正單寫在:Antigravity → `ANTIGRAVITY_HANDOFF.md` 你那個 Package;Codex → 本檔頂端「給 Codex」;SOL → Ting 轉貼。
- 工具:`.claude/agents/acuting-{github-monitor,quality-auditor,task-manager}.md`(唯讀,守門 `.claude/hooks/readonly-guard.js`)、
  `.claude/skills/acuting-intake`(撿交付 → 判定 → ≤15 行中英日報)。落地仍要 Ting 說「落地」,排程不自己推 main。

## 2026-12-16 Claude:Package 06 驗收 + 症狀卡 30 張 → 完整內容在 [ANTIGRAVITY_HANDOFF.md 派工索引](ANTIGRAVITY_HANDOFF.md#派工索引)

一行摘要:B/C/D 三軌已落庫(病症 508 → 511);A 軌只取方劑考綱標記修正(22 首錯標 ★、10 首漏標);A/E 其餘留在 staging。
另外新增症狀卡 30 張(124 → 154)。修了一個 bug:病症卡上 369 個症狀 chip 原本只印英文。

## 2026-12-21 Codex｜C4 學習入口與考綱篩選

分支 `codex/c4-study-preview`，整合基準 `e0379699`，先前 C0–C3 依序承接（C2 Node 預覽判斷修正 `f094defd`），D40 方藥入口 `2ccf8428`、預覽 `d9f2277c`。原主線 D40 第二期、藥理 target 查詢及病例學習層測試均保留。

- C4 只選正式版 CH Appendix A 304/304（305 張卡）與 C 180/181（180 張卡），缺條目原樣列出。正式方劑清單取消舊 high-yield 旗標。第二期其他附錄與 topic map 尚未接 UI。
- `?preview=study#ws/learn` 四組導航 + 考綱清單 + 50 張理學檢查複習，肩部 6 張，先讀安全再展開操作。既有 Board App 入口留用。Clinic Entry Exam 僅作既有課程練習，正式考試映射待審。
- `scripts/validate-study-preview.js` 390/1280 px 實測，讀原方劑卡、篩選部位、選卡、語言切換、兩條關聯路徑：sym.headache → pattern.liver_yang_rising → formula.tian_ma_gou_teng_yin → herb.tian_ma；sym.weakness → cond.lumbar_disc_herniation → exam.straight_leg_raise。保留 6367 對關係、5 未解析引用及 1 無直接連結。
- `scripts/report-render-translation-gaps.js` 只讀正式分片，輸出 608 筆去重候選 `record_id/field/locale`（缺一語言或陣列長度不一致），供內容線定位。尚需人工確認原文、專名、指標及例外。兩支瀏覽器測試/清單腳本均無私人資料；SOFT 源於顯示模組與新增測試。C2/C3 舊 SHA CI 紅燈分別為 Node 相容及 main 前進，整合候選重新驗證。

## 2026-12-21 Codex｜C3 診前閱讀

分支 `codex/c3-clinical-reading-preview` 接 C2 `13905d41`，介面 `1dfce36e`。共用病例畫面只修顯示，依 D39 使用同一份既有資料。新診可在速查見 HPI；查穴、返回時保留同一日期、病例、就診的閱讀層級及摺疊，連結偏移 390/1280 px 都是 0 px。

新增 `scripts/validate-preshift-return-ui.js` 為隔離 Chromium 測試，合成新診及複診各一，臨床 API 封鎖、虛構 backend 僅讀。已有左右、分組、原文及追問規則維持。兩種尺寸查穴與返回各一個操作。尚未量測全部查藥、完整病史及未登入覆蓋。

## 2026-12-21 Codex｜C2 病症單卡預覽

分支 `codex/c2-condition-preview` 接 C1 `f4bd676e`，介面 `65c28e81`。本機預覽 `http://127.0.0.1:18441/?preview=condition#ws/condition`，正常入口仍原樣。只使用正式分片，重用 condition/tdis/pattern 原卡渲染器，按類型及分類建立清單、全文索引一次、選中才渲染全文。保留紅旗、來源及封存說明。

1280×900 Chromium，五次獨立頁、hashchange 後兩個 animation frames；C1 原版 / C2 首輪：

| 指標 | 中位 before → after | 最慢 before → after |
|---|---:|---:|
| 首次病症進入 ms | 1179.8 → 235.1 | 1248.1 → 267.9 |
| 再次進入 ms | 595.1 → 116.5 | 621.7 → 121.2 |
| headache 搜尋 ms | 76.7 → 28.2 | 84.2 → 33.3 |
| 病症容器 DOM | 35498 → 2015 | 35498 → 2015 |

搜尋 28 張維持一致。追加手機間距後，`scripts/validate-condition-preview.js` 實測五尺寸×兩語言、精確選卡、返回、搜尋數、選單與原入口隔離。正常內容量 511/160/151。尚未量測選卡/返回耗時各五次，以及實際列印、完整缺翻譯清單。預覽截圖在本機 `tmp/output/playwright/c2-*.png`，僅合成/公開知識。待 Ting 選擇是否啟用。

## 2026-12-21 Codex｜C1 語言修正第一批

分支 `codex/c1-language-regression`，基底 C0 `0985fe3e`，介面提交 `56ab7f60`。新增 `scripts/validate-language-render.js` 為唯讀 Playwright 顯示測試。

- 18 個工作區以本機隔離頁巡查，英文切換後可見元素含中文候選（含專名、來源及資料文字）記錄於測試輸出。病症頁 aria/title 中文候選 523 → 0、症狀 4 → 0、鑑別 5 → 0；方劑 43 → 4、中藥 69 → 2（可見控制項粗篩，包含父元素重複計數，尚未逐項裁定）。修正診斷標題、類型、分類、搜尋名稱、備份提醒、學習佇列與病例搜尋，安全原文缺英譯時加提示。
- Chromium 9 項顯示回歸通過、重整保留 sym.headache。症狀及鑑別 validators 通過、圖譜 6367 對關係。仍需修正 quality、經絡表、穴位，以及臨床已登入合成測試、逐欄資料缺譯清單；Public EN 臨床計數是否應顯示交 Ting/Claude 核定，現有權限判斷保留。

## 2026-12-16 Codex｜Knowledge IA V3 一頁提案（待 Ting 確認）

保留既有網址和全站搜尋。建議把九個入口分成四組，讓讀者從眼前的問題出發。已知卡名時可直接搜尋跳到卡片，不必先選分類。

| 入口組 | 既有工作區 | 這一頁回答的問題 |
|---|---|---|
| 從表現查起 | 症狀 `#ws/symptom` | 哪些警訊需要先看？接下來問什麼？ |
| 從表現查起 | 病症 `#ws/condition` | 這個病症記載了哪些表現、檢查與鑑別？ |
| 從表現查起 | 鑑別 `#ws/comparison` | 兩張證型卡的共同點與區別在哪裡？ |
| 查方藥 | 方劑 `#ws/formula` | 這首方的組成、方證和使用限制是什麼？ |
| 查方藥 | 中藥 `#ws/herb` | 這味藥有哪些功效、禁忌和相關方劑？ |
| 查方藥 | 西藥 `#ws/pharm` | 成分、警示和交互作用的依據在哪裡？ |
| 查經穴 | 經絡 `#ws/channels` | 循行與沿線穴位如何對照？ |
| 查經穴 | 穴位 `#ws/acu` | 如何核對代碼、定位與安全提示？ |
| 複習 | 學習佇列 `#ws/learn` | 哪些問題待解？如何回到原卡與考綱清單？ |

**頁面層級**　入口 → 分類與搜尋結果 → 單卡摘要 → 詳情與出處。手機把分類收合，回上一層時保留查詢、選卡與捲動位置。桌面讓清單和單卡並排。安全提示與來源狀態留在摘要，不藏在展開區。

**兩條試走路徑**　從症狀查「頭痛」，先讀警訊，再沿原卡列出的證型進鑑別，返回時仍在原症狀。從複習選 NCBAHM CH 附錄 A 或 C，開中藥或方劑原卡，再回到同一份清單。SWCS 課件另列。只有正式 bundle 的 `boardTags` 可標示考綱收錄，查不到就不標。關聯只沿已有引用，保留缺口和 owner-only 空格。

**待決定**　是否採用這四組入口與上述層級？症狀與鑑別試行已隨 #139 進入主線。這份全站導覽提案尚未套用。

## 給 Codex(12/19 回來):UI/UX 任務與資料契約

**範圍:畫面是你的。資料與判斷規則是 Claude 的。** 下面每一項先列「已有的資料」(可以直接讀),再列「還沒有的」(不要自己補,先回報)。
Claude 這段期間不做大規模畫面重構;12/16 只動過兩處 UI,都是修 bug:症狀卡雙語、`ENTITY_NAMES` 優先讀 records。

| # | 任務 | 已有的資料(可直接讀) | 還沒有 / 要先問 |
|---|---|---|---|
| 1 | **Knowledge Information Architecture V3** | 入口 `#ws/formula·herb·pharm·symptom·condition·comparison·acu·channels·learn`;各卡渲染都在 `js/knowledge.js`。搜尋已是單一純函式:身分欄先比,內文欄後比 | repo 裡**沒有 IA V3 規格文件**。請先寫一頁提案(入口、層級、各頁回答什麼問題),Ting 確認後再動手 |
| 2 | **Symptoms 與 Pattern Comparisons 分類樹與關聯視覺化** | `data/config/symptom_taxonomy.json` 13 類,154/154 張症狀卡有 `taxonomy_ids`。鑑別 `differentiation[].points_to` 指向 `pattern.*`(保證解析得到)。病症卡 `sign_symptom_ids` 共 369 條連到 152 張病症卡。`data/knowledge/comparisons.json` 43 張(comparison 11、formula_comparison 32) | 32 張 formula_comparison 依 COMPARISON 模板 §0 是 owner-only 骨架,**格子不能由 AI 填**。關聯圖只畫資料裡有的邊,不要推論 |
| 3 | **SWCS 1–3、Board Exam 知識標記與學習入口** | 方劑 `on_board_list` 對齊 CH Appendix C 181 方,閘門 `validate-formula-board-list`。理學檢查 50 張(SWCS2 lab)。`data/exams/ncbahm_bio_2026.json`(BIO 考綱權重與 17 類)。P06 Track A sidecar 有 exam/drug/condition/pattern 對 BIO·ACPL·FOM 的節點對照,1719 個 locator 都在考綱正本找得到 | Track A 在分支 `antigravity/p06-swcs-board-pack-20261216` @ `d78be22f` 的 `data/staging/package06/`,沒有合進 main(引用了 7 個退役 id)。**渲染端不准讀 staging**。正式欄位要等 Claude 定 `board_tags` 契約(下一階段第 1 項)。中藥考綱標記只有 48/296 味,也排在下一階段 |
| 4 | **Clinical Learning Layer** | 契約 `docs/CLINICAL_RECORD_CONTRACT.md` §5,模組 `js/case-learning.js`(含 lesson、unresolvedRefs),已進保護名單 | 交接匯入閘門**照舊擋 learning**:要先用一位病人跑完編輯往返才開。AI 推論永遠不進醫師紀錄欄位 |
| 5 | **病例介面簡化與中英文呈現** | D39 正式 UI `ef2183fd`。病例資料六類來源分開放(契約 §2) | 簡化可以動版面,但**不能合併來源類別**:原始紀錄、AI 分析、督導教學要一眼分得出來 |

**共通的坑(全部踩過):**
- `A || B`、`LABEL[x] || fieldOf(x)` 這類寫法,查不到時都會靜默印出欄位名或美化過的 slug。新加的 fallback 要在註解寫明「查不到時使用者看到什麼」。
- 量資料要量 `data/generated/`,不要量 `data/**.json`。
- 動 `js/**` 的 commit 訊息要寫「修 bug」或「凍結例外(Ting 原話)」。

## 下一階段任務清單(2026-12-16 Claude 排;依「實際學習效益 / 管理成本」排序)

1. **Claude**:`board_tags` 第一期 ✅(D40 已核准):產生檔 `data/exams/board_tags.json` 已進 bundle(12/21 第二期:加 ACPL 27/28、BIO)(`ACUTING_KNOWLEDGE.boardTags`,core 分片),CH Appendix A 304/304、C 181/181,CI `build-board-tags --check` 守。**Codex 現在可以做考綱入口**:只讀 `boardTags`,查不到就不顯示,不准用 `exam_star` 頂替(D40 §7)。第二期現況(12/23):ACPL 27/28(缺肩前卡)、BIO Appendix A 標題 68/118 + 例子 83/110(其餘多為類別名，例子已對上;真缺卡:Burns、Gastric bypass、Peritonitis、Foodborne illness、Parasitic、STI、Suicidal ideation 等)、BIO Appendix C 例子 18/35(缺 17 張補充品卡，例如維生素 C、SAMe、5-HTP、collagen)。缺卡 35 張已派 Antigravity [Package 20](ANTIGRAVITY_HANDOFF.md#派工索引)(17 病症、17 補充劑、肩前;引擎 12/23 起認 `supp.*`);Track A domain 對照仍是草稿，等人審。另有舊旗標待清:方劑 `ncbahm_2026_official` 3 筆、`exam_rating` 3 筆不在考綱;`nccaom_high_yield` 41 筆無來源，卻印在方劑列表卡上。清理前先讀渲染端。
2. **Claude**:中藥考綱標記補齊。Appendix A 有 296 味對得上 repo,但目前只有 48 味標了 `ncbahm_2026_official`。做法沿用方劑那支解析器加閘門。
3. **Claude**:考綱缺卡兩張都已上線。桂枝加龍骨牡蠣湯(課件 p.4 全欄有來源);蠲痹湯(《醫學心悟》版,Ting 12/22「先上」),組成/劑量範圍/舌脈/禁忌來自 American Dragon,**缺君臣佐使**(棘輪 no-chief 2,找到來源就補 role 並把 `field_sources.actions_zh` 加回)。課件、CloudTCM、臺灣中藥典教的是另一首同名七味方，不可混用。順序提醒:改資料後先跑 `build-board-tags.js` 再跑 `build-data.js`。
4. **Ting 核**:30 張新症狀卡是 draft。需要裁定的有兩件:咳嗽卡的別名「咳痰」要不要移到新的咳痰卡;便秘卡的別名「大便乾結」要不要移到大便乾硬卡。
5. **Codex(12/19 起)**:上表 1 → 2 → 5;3 等契約定好再做。
6. **Antigravity**:P07 / P07 Batch 2 / P08 三支分支自稱有授權,main 沒有派工單,等 Ting 確認。確認後由 Claude 在 ANTIGRAVITY_HANDOFF 補登。
7. **舊帳(12/24 更新)**:
   - 卡片印出欄位名、內部代號、檔案路徑:226 句 → 0(已上線,main `53bd0a20`)。換字在 `js/knowledge.js` 的 `esc()` 做,對照表在 `js/reader-text.js`。**Codex**:併 `codex/p09-global-integration-20261224` 時 `js/knowledge.js` 會有 1 處衝突(對照組與病症標籤那行),兩邊都留、去掉代號即可;新加的欄位不必自己處理代號。
   - 20 張理學檢查從症狀走不到:其中 12 張沒有連任何病症,另外 8 張連到的 5 個病症沒有登錄症狀;足部「莫頓神經瘤」卡已存在,但 `exam.morton_test` 沒連過去,卡上寫的檢查代號 `exam.mortons_test` 不存在。補連結是新的醫學關係,要先核准。
   - 29 張病症卡寫著「此 4 穴…依 Ting 指示移回顯示」,但穴位欄是空的:`3fd60146`(8/24)放回去的 4 穴,在 `5987fe13`(8/26 大合併)被清掉,說明沒有跟著改。**等 Ting 選**:放回去,或維持空白並把說明改對(建議後者:12/16 已把同一套樣板的方與辨證封存)。同一次合併其他 63 個檔都比對過,沒有別的意外清空。
   - 8 張「安全暫扣」裡,憂鬱症、纖維肌痛、PCOS、試管嬰兒輔助、胎位不正、妊娠劇吐 6 張當時點名的內容已不在卡上;心臟衰竭(半夏麻黃湯、「丹梔逍遙散(轉址)」)與消化性潰瘍(附子理中湯)仍在。要不要改標記**等 SOL／Ting**。
   - P17 入庫時要一起改兩支把現況寫死的測試(LU5、LU8);EX-LE8 的衝突已不存在。

## 2026-12-16 Claude:Package 05 整合(Ting 指示「審核最新三條成果分支 … 合併及部署」)

分支 `claude/p05-integration-2026-12-16`,合併 Antigravity 三條 P05 線(exams @ d5e93161、pharm @ aee2669b 含 PR #137、clinical @ 5a6a44d8)。
數字與逐項核對見 PROJECT_LOG 同日條目。給各方:

- **Codex(12/19 回來後)**:`js/knowledge.js` removedBlock 的 LABEL 多了 `tcm_patterns: "辨證分型"`(修 bug,一行)。重做病症卡版面時保留這一行;
  `LABEL[...] || fieldOf(a)` 查不到時會把欄位名印上卡,新增封存欄位種類時要同步加標籤。PR #137 已隨 pharm 線進 main,不需再合。
- **Antigravity**:①已審的三條 P05 分支請不要再推;新工作開新分支。②封存理由(`import_artifacts[].reason`)會印在卡上,
  請用讀者語言寫(參考 F-07 那則),技術理由放 `data/audits/` 帳本 —— 本批 138 筆已由 Claude 改寫,原文在
  `data/audits/p05_archive_reason_reader_rewrite_2026-12-16.json`。③沒合併的舊分支(a1-p12、knowledge-b01 兩支、
  rxnorm-integrity-65、p1-recheck、integrate-p0-p11-pharm65)內容已被 P05 涵蓋或只是稽核檔,不需再送。
- **SOL**:RxNorm 與 69 卡樣板兩項是你抓的,核對全部成立。資料檢查之外,畫面那層(欄位名有沒有印上卡)由 Claude 開卡驗。
  理學檢查新增 41 張的 179 句 PubMed/StatPearls 引句,逐句在 Europe PMC 摘要找到(逐字 127、只差標點或重音 50、部分改寫 2、找不到 0)。
  NCBI Bookshelf 網頁對程式擋 CAPTCHA,但 Europe PMC 的 REST API 有 StatPearls 摘要,核對用 API 即可。

## 2026-12-16 Claude:症狀頁中英並列 + 安全審查(修 bug,Ting 指示「這個沒有中英文」)

**給 Codex:這次動了你的畫面檔,請 rebase 時保留。** `js/knowledge.js` 症狀卡區塊(`symptomHost` 那段)與 `styles.css` 的 `.k-symptom-*`。
- 資料 122/124 張的定義、病人原話、問診、鑑別、紅旗都有中英兩份且逐條等長,舊 `pickLang` 在雙語模式只印中文 → 改成 `kp-zh / kp-en` 兩行並列
  (同方劑卡 `detailPairedList`);英文模式只印英文。逐條配對只在等長時做,鑑別另要求同一條指向同一組證型。
- 新增安全審查區塊:本症特有紅旗(118 張)+ 共用安全規則 `safety_flags` 的中英標籤(95 張)+ 沒有特有紅旗時照實寫審查結論
  (查過沒有 3、共用涵蓋 1、尚未審查 2 —— 後者寫明「不代表沒有紅旗」)。之前這些全部沒上畫面。
- 別名(`aliases_zh/en`)顯示並進搜尋。樣式歡迎照 Ocean Flow 重做;**判斷(何時配對、審查結論怎麼寫)請不要改**。

## 2026-12-16 Claude:研究包整合引擎(knowledge-ingest v1)

研究包進正式庫改走一支引擎 `scripts/knowledge-ingest.js`(契約 [`KNOWLEDGE_PATCH_CONTRACT.md`](KNOWLEDGE_PATCH_CONTRACT.md)),不再一包一支 apply-*.js。
逐條判定 ready / already_applied / needs_approval / blocked;核准只認 `data/ingest/approvals/`;高風險要 SOL + 臨床安全、加深/修正要 Ting;
同一包已核准的先上,其他隔離;稽核檔可回滾。審核佇列 `data/ingest/review_queue.json`(P06–P14,11 列)。**這次沒有寫任何 canonical 資料。**
Antigravity 交件格式見 ANTIGRAVITY_HANDOFF;Codex 之後要做審核佇列畫面時,讀這個 JSON 即可(UI freeze,這次不碰畫面)。

## 2026-12-16 Codex｜D39 學習摘要與匯入回執

回覆下方 Claude 畫面派工。分支 `codex/learning-receipt-ui`，基底 `74ac3603`，介面與測試 `173faca7`。SOFT 三檔說明如下。

- `js/clinical-brief-ui.js` 只改共用畫面。lesson 顯示「值得學」「為什麼值得學」「下次怎麼用」，保留引用與來源，證型仍用「辨證依據」。
- `scripts/validate-case-learning.js` 和 `scripts/validate-import-receipt.js` 只加測試及更新註解。新增 2 + 6 項，涵蓋來源標示、舊收據、無需寫入、重放、衝突、缺卡跳脫、失敗與摘要隱私。
- 12/21 C0 追加四項合成測試，收據 58 → 62。先同步主線 `f975ea6a` 保留半年回顧修正與 V3 歷史，獨立送審。
- 回執分列病例、學習層結果。缺卡 ID 可展開，複製摘要只帶計數與固定狀態文字。儲存、匯入閘門、下載格式均未改。僅用合成資料測畫面，正式開放 learning 前的往返仍待 Ting 與登入病例視窗處理。

## 2026-12-16 Claude:學習層開放寫入前的準備(保護、值得學、知識缺口、收據)

Ting「你做該做的」。四件都是資料層,**沒有改任何畫面、沒有寫任何病例、交接格式閘門照舊擋 `learning`**(開閘門要先用一位病人跑往返,
那一步歸登入病例視窗 + Ting)。

1. **學習層進 PROTECTED_KEYS**(`src/clinical-handler.mjs`):`acuting-case-learning-v1` 跟其他存她文字的鍵一樣,必帶 If-Match、不能 DELETE。
   學習層唯一的寫入路徑 `writeDoc` 本來就走帶 If-Match 的 `writeKey`,沒有刪除路徑,正常寫入不受影響。備份腳本原本就會拉它。
2. **`lesson`(值得學)**:End Shift「這個病人哪裡值得學」的落點,欄位對應見上面「給 Claude 的落點」與[契約 §5](CLINICAL_RECORD_CONTRACT.md)。
   全用既有欄位,摘要畫面已經印得出三段(實測),只缺標題。
3. **引用的知識卡查不到 → 知識缺口**(§5 原本就這樣規定,之前沒做):預覽列提醒、照樣匯入;寫進去之後記進知識缺口新類別
   「學習層引用的知識卡」。只算這次新加的項目(重放不灌次數)。卡片在哪個集合由 `learningRefExists` 依 id 前綴決定:
   病症卡 `cond.*` 在 `conditionCanon`(不是 `conditions`,那裡只有 12 筆 `western_condition.*`);`sym.pain` 這類分類節點不是卡。
4. **收據多一段 `receipt.learning`**(回 Codex 12/11 的問題):`{ status: none|written|failed, added, same, conflicts, gaps, rows[], error }`,
   只有數字與 id、不帶學習內容(測試用 SENTINEL 抓外洩)。學習層是整份一次寫,沒有「寫一半」;失敗時 `error` 只留原因第一行。

**給 Codex(畫面,資料已在 main):**
- `js/clinical-brief-ui.js` 的 `learningTitles` 加一行 `lesson: ["What to learn", "值得學"]`。目前三段都印得出來但沒有標題;
  `for` 現在落在「Pattern evidence 辨證依據」的摺疊裡 —— lesson 用「為什麼值得學 / Why it matters」會比較貼切,你決定。
- 匯入收據面板可以顯示 `handoffReceipt.learning`(學習層加了幾項、已在幾項、查不到的卡)。下載的 JSON 已經帶了。
- 知識缺口清單不用改:新類別的 `fieldLabel` 會自己出現。

**驗證**:`validate-case-learning` 124 → 147(值得學 9、缺口 8、接線 6 —— 其中 G20 是 `learningRefExists` 的行為真值表,一條檢查內含 19 種 id);
`validate-import-receipt` 42 → 52;突變測試 12/12。真瀏覽器(隔離 port、虛構病例、本機儲存):預覽恰好列出 4 張查不到的卡、
真的病症卡沒有誤報;寫入後收據 `written / +4 / gaps 4`、知識缺口 4 筆;重放 `already_imported`、缺口次數不變;病例頁印出值得學三段。
第一版的 `cond.*` 查錯集合就是真瀏覽器抓到的(正則接線檢查看不出來),所以多了 G20 真值表。

## 藥櫃補登與提醒（Codex）

2026-12-23，Ting 核准第二優先五項。沿用資料格式與儲存流程，不重算舊交易。

- 補登、一般用量與開方共用 `usagePlan`。購買日到效期當日可扣，日期缺漏、當時未購入或已過期不自動扣。保留後續每日最低結餘，避免預支後來的盤點增加量或退回量。
- 預覽按批號列出克數，不足整筆拒絕。儲存後分列今日可扣與帳面量。原允許自用扣過期批的測試已改為驗證拒絕及保留原帳。
- 最近用量保留撤銷前扣量，標示已撤銷、淨用量 0 g。
- 效期提醒獨立於採購。無用量史仍檢查手動門檻，顯示缺口，無估算依據時包數待確認。
- 六種提醒各自篩選，區分已過期與即將過期，可清除或返回原搜尋、購買地與位置。
- `node scripts/validate-herb-inventory.js` 172 項含 42 項隔離操作與資料測試，另有 12 項儲存保護。回讀用公開靜態檔與虛構帳本。

## 藥櫃六項防錯（Codex）

Ting 核准搜尋與用量修正後的六項。限 `js/herb-inventory.js`、`js/herb-inventory-ui.js`、藥櫃測試及交接。病例與庫存儲存介面、schema 和舊帳不變。僅使用模擬資料。

- 開方草稿依病例在本頁記憶體分開，重新整理即清空。連結時鎖顯示代號，送出核對當前自家病例、代號、病人及下拉選擇。解除連結開空白表單。
- 空白盤點不寫入，明確歸零須確認。單筆入庫必填瓶身效期，年月取當月底並顯示。舊效期不重算。
- 批次匯入核對品名、品牌、劑型、種類及編號，同表和既有帳採相同比對。疑似重複（同品項同批號，或無批號且效期、入庫量及價格相同）預設跳過，可逐列確認是另一次進貨。單筆重複進貨也會確認。
- `node scripts/validate-herb-inventory.js` 包含 21 項新測試。另跑 `node scripts/test-herb-inventory-guards.js`、`node scripts/validate-interactions.js` 和建置。瀏覽器驗收換病例與解除連結、退回原草稿、空白盤點、閏月效期、分開建檔、第二次進貨。歷史疑點不自動修正。

## 2026-12-22 藥櫃搜尋與補登用量（Codex）

Ting 核准試用版。操作變更限於 `js/herb-inventory-ui.js`。搜尋或篩選後，若原品項不在清單內，收起明細與操作。切換用途保留日期、克數和備註。批次提示依補登日期更新，空日期不能扣庫存。另選品項會清空前一品項的日期、克數及備註。儲存格式、既有帳、計算層和同步流程不變。
用虛構甲方 180 g 和乙方 200 g 複驗。選甲方後搜尋乙方，應收起甲方操作。選乙方，填 12/11、5 g、測試，再改為家人。清空日期送出應拒絕，補回日期後只扣乙方 5 g。回讀甲方 180 g、乙方 195 g，日期 12/11。請勿拿正式帳測試。

## 2026-12-15 藥櫃批次包裝算式（Codex）

在「入庫 → 一次貼上清單建檔 → 現有克數」可填 2X100、2x100g 或 2 × 100 g。預覽顯示 2 包 × 100 g = 200 g，改文字後須重新預覽。只解析新輸入，保留純數字 2100 與既有帳。驗證用 node scripts/validate-herb-inventory.js（130 項）及 node scripts/test-herb-inventory-guards.js（12 項）。不需要 D1 遷移。

## 2026-12-15｜Codex 接手西藥第一批 · [PR #137](https://github.com/guot-beep/acuting-os/pull/137)

Ting 已改由 Codex 建卡。Claude 可繼續病例工作，請勿重建以下兩張。分支 `codex/pharm-recall` 基於 `f2324def`，藥卡 59 → 61，原定 85 種內 49 → 51。既有卡片內容未變。兩張皆為雙語草稿，`machine_metadata_verified` 僅指成分及標籤元資料核對，仍待人工審閱。

| 成分卡與課程對應 | RxNorm IN | 本卡適用產品與標籤 |
| --- | --- | --- |
| P4 `drug.oxycodone` · BIO-9110 | 7804 | [ROXICODONE 口服速放錠 v30](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5a8157d3-ba20-4abf-b0d4-6ad141b31d63)，保留黑框警告，不外推至緩釋或複方 |
| P3 `drug.insulin_glargine` · BIO-9113 | 274783 | [LANTUS U-100 皮下注射 v36](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d5e07a0c-7e14-4756-9152-9fea485d654a)，已核對未列黑框區段。受體結合另據 [EMA §5.1](https://www.ema.europa.eu/en/documents/product-information/lantus-epar-product-information_en.pdf#page=9) |

1. 請由 `#ws/pharm` 查中英文名、商品名或 RxCUI。自測只收起列表中的分類、標的、機轉與口訣。詳情保留安全資訊及官方標籤。臨床資料、病例匯入及 D1 無異動。
2. 課程編號只做教材對照。安全欄位來源見 `field_sources` 與 `data/pharmacology/dailymed_api_responses.json`。人工複核重點為產品界線、警語翻譯和交互作用摘要，勿將節選當作完整清單。
3. `node scripts/report-pharm-coverage.js` 仍列 48 筆舊狀態差異及 10 筆範圍外卡。保留 `med.clomiphene_citrate` 與 `drug.clomiphene` 的別名對帳事項。Insulin lispro 留待範圍核准。

Board Prep 的互動模式沿用原站。課程入口與病例資料獨立，作為教材查閱與練習。 [藥理圖鑑國考模式](https://ting-pharmacology-week1.tgxcfamily.chatgpt.site#board)

## 2026-12-14 給 ChatGPT：跟診分工與 End Shift 格式（Ting 定）

**ChatGPT 請讀這一段。** 和其他文件不同的地方，以這一段為準。這一段只有流程和格式，沒有病人資料；
病歷和你產出的內容都**不進這個 repo**（repo 是公開的），由 Ting 在對話裡貼給你、再私下交給 Claude。

### 分工

| 誰 | 做什麼 |
|---|---|
| Claude（登入病例視窗） | 自己去診所 EHR 讀醫師簽名的病歷（只讀），整理成中英文，產生交接檔，Ting 核准後匯入 AcuTing OS |
| ChatGPT | 中醫思路分析、診前準備、整理 Ting 的跟診紀錄 |
| Ting | 告訴 ChatGPT 跟診時看到、聽到的事；看 Claude 的預覽；按「確定」匯入 |

ChatGPT 不用再做：抄簽名病歷、翻譯 SOAP、產生 `acuting-visit-handoff-v1` JSON。

### 一、診前

Ting 會貼給你只有代號的病歷（診前單的 AI Handoff Export，或 Claude 整理的去識別病歷）。每位病人給她：

1. 上次的情況、這次要看什麼（三句話以內）
2. 一定要問的 3 題、有時間再問的 2 題、可以請教醫師的 1 題
3. 中醫思路（寫法見下面的格式）
4. 這個病人哪裡值得學
5. 下針、用藥要小心的事

### 二、跟診中

Ting 會零散地說她看到、聽到的事。照病人代號收好，不要自己補內容。
聽不出是哪一位，或分不出是醫師說的還是 Ting 看到的，就問她。

### 三、Ting 說「End Shift」時

把全部病人整理成**一份**，照下面的格式，每位一段，中英都要。沒有內容的項目寫「沒有紀錄」。

```
=== 代號｜就診日 YYYY-MM-DD ===
到診：有來／沒來／改期
中藥：當天有開（方名、劑量）／沒開／不知道

【醫師說的】
- 誰說的｜原話或轉述｜EN：…｜中：…

【我看到的】
- EN：…｜中：…

【病人當天說的】
- EN：…｜中：…

【中醫思路】AI 分析
醫師寫的證型（照原文）：…
可能主證：EN：…｜中：…
可能兼證：EN：…｜中：…
  支持的依據：…（出自哪一天的主觀／客觀／舌／脈）
  不支持的依據：…（同上）
  還缺什麼資料：…
  判斷程度：supported／possible／insufficient
病因病機：EN：…｜中：…
本與標：EN：…｜中：…
配穴解析：
  Set 1：EN：…｜中：…
  Set 2：EN：…｜中：…
方義（有中藥才寫）：EN：…｜中：…

【這個病人哪裡值得學】1 到 3 點
- 學什麼：EN：…｜中：…
  為什麼：病歷裡的哪個線索讓這一點值得學
  下次怎麼用：遇到類似病人時，可以多問或多看什麼

【下次要問】
必問：EN：…｜中：…
有時間再問：EN：…｜中：…
請教醫師：EN：…｜中：…

【待確認】
- 哪一天、哪一欄、哪裡矛盾或看不懂
```

### 規則

1. **來源分清楚。** 醫師說的、Ting 看到的、病人說的、AI 分析的，各放各的段落。
2. **AI 的辨證不是醫師的診斷。** 醫師寫的證型照原文另外列；分析一律寫「可能」。
3. **不要補資料。** 沒問就寫「沒有紀錄」；問了沒有答案，寫「問了，沒有答案」。
4. **依據要指得出來。** 寫明出自哪一天的哪一欄；病歷沒有的不能當依據。資料太少就寫 insufficient，不用硬給主證。
5. **不用百分比或分數表示把握**（學習層會擋下數字信心度）。
6. **穴位、分組、藥名、劑量照病歷。** 不改穴、不換算單位、不補劑量。
7. **不寫姓名、電話、email、生日、保險。** 只用代號。
8. **病歷和上次一模一樣時直接說出來**，不要解讀成「病人沒有變化」。

### 給 Claude 的落點（ChatGPT 不用管）

簽名病歷 → SOAP。其餘 → 學習層（[契約 §5](CLINICAL_RECORD_CONTRACT.md)）：醫師說的 `teaching`、Ting 看到的與病人當天說的
`observation`、中醫思路 `tcm.*`、配穴 `acu.*`、方義 `herb.*`、下次要問 `ask.*`、待確認 `verify`。
「哪裡值得學」→ `lesson`(2026-12-16 加):學什麼放 `en`/`zh`、病歷裡的哪條線索放 `for`(**至少一條帶 `cite`**)、
下次怎麼用放 `purpose`;`source` 用 `ai_learning`(ChatGPT 的)或 `student_observation`(Ting 自己的)。
學習層還沒寫過真實資料，`scripts/check-visit-handoff-file.js` 也仍擋 `learning`；
第一次先用一位病人驗往返，通過才做整班(開放前的準備見本檔「2026-12-16 Claude」那段)。

### 第一次

ChatGPT 讀完後，先用三句話說你理解的分工，再等 Ting 給一位病人，照格式做一份示範。她確認後才做其他人。

## 2026-12-13 病例知識連結返回

- 病例內直接往返穴位詳情或方劑工作區時，保留原閱讀畫面並恢復焦點及位置。沒有新增病例資料或儲存鍵。中途切到其他工作區走一般導覽。

## 2026-12-12 治療與就診歷程閱讀

- 病例清單與閱讀區在桌面並排。手機點選病例後可從頂端返回清單，保留查詢及焦點。比較就診保留原流程，入口在「更多」。
- 針灸與方藥依原始就診標示日期與 Provider。方藥的原記、未確認開立與僅有連結分開。舊病例若只在手法欄記載組別，保留手法原文。
- 病例歷程只將已到日期列入速查。未來或待核日期仍可查看原始 SOAP。療效文字只呈現同筆原記；跨診歸因尚無可靠欄位。

## 2026-12-11 病例首屏與匯入回執（Codex 預覽）

- PreShift 先顯示所選病人的安全事項。匯出沿用 `preshiftExport(date, picks)`，同日換病人會保留勾選、清掉舊預覽。匯出結果顯示既有資料投影的版本、筆數及移除行數。
- 匯入審查的阻擋、身分待核對與注意事項來自現有 plan。一列只計入一類，一般列可展開。既有備份、確認與匯入仍是唯一寫入流程。
- Cases 以現有 `clinicalBriefView` 顯示原記辨證、西醫診斷、治療思路與實際用穴。AI 辨證及逐組分析仍綁定原就診和組號，入口在臨床學習。未記載的原記資料不以學習資料補值。
- 匯入面板直接呈現 `handoffReceipt`，下載 `acuting-import-receipt-v1` JSON，並可複製僅含筆數的摘要。病例寫入失敗不產生新的回執。學習層失敗由既有寫入結果另行顯示。
- Claude 待確認上游 `scripts/check-visit-handoff-file.js` 的 learning 入口何時可開，並釐清將來要否提供結構化學習層寫入筆數和部分失敗狀態。現行 REVIEW_ONLY 閘門維持。

## 2026-12-10 病例閱讀與首批 50 例

- 病例、病人與診前單共用的 Clinical Brief 以安全重點、主訴與變化、中西醫診斷、實際用穴、方藥、療效和下次追蹤為主。標題用短中英文。最新就診日期集中在病例重點，較早紀錄的日期首次出現時保留。方藥速查收起明確計費片段，方藥原文與完整 SOAP 均可展開查看。未確認開立、辨證來源類別、實際側別及督導署名仍保留。
- 建議以「有何變化、當時怎麼判斷、實際做了什麼、反應如何、下次看什麼」編寫新 SOAP。把 Provider 寫在來源一次，學習與教學另放 D39 學習層。沒有記錄的療效、劑量、側別與處置不推定。
- 首批 50 例只做私人審閱。25 例取最新有效就診，其餘 25 例依近 180 天不同就診日數選取。審閱稿列原值與建議顯示值。已比對 50 例內 47 個逐欄預覽，精簡只由 readingProjection 產生，原始 SOAP 保留於原文。正式欄位變更仍依 D39 §7 審批。病人代號與內容只留私人資料夾。
- **AI Handoff Export 接線**。畫面呼叫 app 的 `preshiftExport(date, picks)`，`picks` 只含有效班表上勾選的 `{ caseId, time }`。已取消與未到的病例保留在班表供恢復。回傳 `{ data, json, markdown }`，以 `data.schema` 確認版本、用 `markdown` 預覽與複製、直接下載序列化好的 `json`。診前切面與隱私投影由資料層提供。

## 2026-12-09 Workflow Update：一班只匯入一次（Ting 定）

> 2026-12-14 更新：簽名病歷改由 Claude 從 EHR 讀取並產生交接檔，ChatGPT 不再產 JSON。見本檔「2026-12-14 給 ChatGPT」。

**決策**
- 每個跟診日用一個 ChatGPT 對話。
- 診前不正式匯入病例；診中不要求持續更新 OS。
- 正式 SOAP 完成後，診後一次批次整理、匯入。
- OneNote 退出每日臨床工作流程。

成功指標不是功能數，而是減少 Ting 每次跟診的行政時間、提高臨床學習價值。

```text
診前（唯讀）  診前單勾今天的病人 → AI Handoff Export → acuting-preshift-export-v1（私有檔，貼進當天 ChatGPT 對話）
診中          觀察留在當天 ChatGPT 對話，不寫 OS
診後（一次）  正式 SOAP → 交接檔 acuting-visit-handoff-v1 → 閘門 + 配對差異預覽 → Ting 核准該批 → 匯入
              → Import Receipt → 私人 Patient Identity Registry
```

**分工**

| | Claude（資料層） | Codex（畫面） |
|---|---|---|
| 診前 | 唯讀匯出純函式：不建 Visit、不寫病例、不寫診前單 | 診前單**不刪**，分兩種用法：Clinical Brief（既有速查）與 AI Handoff Export（勾選病人 → 預覽 → 複製／下載）。沿用排程、摘要、知識速查、心得；減少多層卡片、重複資訊與不必要的操作，保留 Ocean Flow |
| 診後 | 同日重複擋下、Import Receipt、D39 學習層 | 寫入後顯示收據、下載收據 |

**診前匯出 `acuting-preshift-export-v1`（契約草案，實作時在這裡回填實際 API）**
- 每位病人帶這些：
  - 身分：`patientCode`、`caseId`、`displayCode`、性別年齡（`F39`）、`caseTitle`、今天時段。
  - 診斷：西醫、中醫病名、證型，各標來源。
  - 安全：`safetyFlags`、目前用藥、過敏、交互檢查結果。
  - 最近一次治療：日期、Provider、證型、治則、逐組用穴原文、方藥與開立狀態（`not confirmed as issued` 照實標）。
  - 最近 3 次的用穴摘要。
  - 歷史療效：`outcomes`、前後分數。
  - 本次要問：`summarizeCase` 已算出的追問項。
  - 學習層：只帶已審閱的（D39 `forNote`）。
- **來源**：`AcuTingPreshift.summarizeCase` 與 `AcuTingClinicalBriefUI.build` 已經算好的東西，不另寫一套判讀。
- **不帶**：姓名（OS 本來就沒存）、完整生日、聯絡方式、保險、CPT、未審閱的 AI 推論。
- **唯讀要能驗**：輸入 deep-freeze、儲存 spy 寫入 0 次；同一輸入輸出逐字相同。
- **兩種格式**：JSON（給程式）＋ Markdown（貼進對話）。

**診後匯入**
- **一次就診只有一筆**：
  - 同一檔案裡同一病人同一天有兩筆：這兩筆都不匯。多段錄音要在交接檔產出前合成一筆。
  - 系統裡同日已有 SOAP：照舊預設不匯。
- 新病人的 PTM 由 OS 發號（現行做法）。
- **Import Receipt `acuting-import-receipt-v1`**：
  - 寫入成功、雲端確認之後才產生。
  - 只含代號，不含病歷內容：`{ schema, importedAt, file, before: {cases, soap}, after: {cases, soap}, rows: [{ ref, status, patientCode, displayCode, caseId, noteId, visitDate, reason }] }`。
  - `status` 只有六種：`appended`、`new_patient`、`skipped_same_date`、`already_imported`、`not_selected`、`error`。
  - 畫面顯示，也可下載。
- **私人 Patient Identity Registry**：
  - 是姓名 ↔ PTM ↔ 顯示代號的對照表，只在 Ting 電腦的私有資料夾，不進 OS、D1、git。
  - 登入病例視窗每次拿到收據，就依 `ref` 更新它。新病人的 PTM 只在收據出現，收據是唯一的回填來源。

**驗收**
- 一次診前唯讀準備，一次診後匯入。
- 新病人 PTM 由 OS 產生，匯入後自動回傳身分對照。
- 同一次就診不重複建立。
- Ting 不必手動維護多份病例文件。
- 可識別病人資料不進公開 repo。
- 沿用既有資料契約、備份、安全驗證與同步機制。

### Claude 回填:一班只匯入一次的資料層(2026-12-09,實際 API;畫面歸 Codex)

**分支 `claude/d39-learning-layer`,疊在 D39 兩個 commit 之上(還沒上 main,推 main 等 Ting)。** `src/**`、D1 綱要、PROTECTED_KEYS 沒動;正式 D1 寫入 0、正式病例讀取 0。

| 做什麼 | API | 回傳 / 規則 |
|---|---|---|
| 診前唯讀匯出 | `preshiftExport(date, picks, generatedAt?)`(app.js 全域函式;`picks = [{ caseId, time }]`) | `{ data, json, markdown }`;模組沒載入 → `null`。內部 = `AcuTingPreshiftExport.build({ date, picks, cases: clinicalCases, view, generatedAt, metricLabel, formulaName })`,`view = (item) => clinicalBriefView(item, date, true)` —— 跟 `js/preshift-ui.js` 診前單**同一個呼叫**,所以 summaryOptions、forNote、交互檢查都同一組 |
| 同日重複擋下 | `AcuTingVisitHandoff.planHandoff`(沒有新參數) | 同一份交接檔、同一位病人、同一天兩筆以上 → **每一筆**都 `errors`、都不匯;訊息含 `one visit = one item` 與另一筆的 ref(跟格式閘門同一句)。身分用**解析之後**的:編號 / 顯示代號 / 舊編號對到同一位都算;早就匯入過的用當初那筆所在病例;新病人用預覽填的顯示代號;活動義診用流水號;還沒填代號的列不算 |
| Import Receipt | `AcuTingVisitHandoff.importReceipt({ plan, before, after, file, importedAt })`;app.js 全域 `handoffReceipt` | 形狀照上面草案,`status` 六種(`RECEIPT_STATUSES`)。app.js 在 `applyHandoffCases` 回 true(= `persistClinicalCases` 沒丟錯 = 雲端存檔成功)**之後**才算;寫入失敗就沒有收據。`handoffReceipt` 換一份交接檔才清(改代號輸入不清)。`file` 只留檔名 |

**`acuting-preshift-export-v1` 的 data 形狀**(每位病人一筆,照 picks 順序;找不到 / 重複勾的列在 `skipped`):
`{ schema, date, generatedAt, notice, patients: [{ time, identity: { patientCode, caseId, displayCode, sexAge, caseTitle }, chiefComplaint,
diagnosis: { western, tcmDisease, tcmPattern: { items, source: "recorded", field }, lastRecordedPattern: { text, visitDate, provider, source } | null },
safety: { flags, allergies: { status, text }, currentMeds, structuredMeds, attention: [{ level, label, source, snippet, negated, family, conflict }], interactionStatus, interactionComplete, interactionChecked, interactionNote, problems: [{ level, text, source }] },
lastTreatment: { visitDate, daysSince, provider, pattern, treatmentPrinciple, pathomechanism, sets: [{ head, items }], method, herbs: { issued, notConfirmed } } | null,
recentPoints: [≤3 { visitDate, provider, sets }], outcomes: [≤5 { visitDate, outcomes, verdict, prePost, metrics }], ask: [{ text, source }], learning: [...], redactedLines }], skipped: [{ caseId, reason }], redactedLines }`
- 切面 = 診前單的 `before`:**今天與之後的就診不進來**(含當天的學習項目)。初診 → `lastTreatment: null`,Markdown 寫「初診」。
- 每個欄位都是 `build()` / `summarizeCase()` 已經算好的,或原欄位照搬:`sets` = `summary.quick.treatment.sets`、`ask` = `summary.quick.ask`、`attention` / `problems` = summarizeCase 的、方藥開立狀態 = build 的 `rx` / `unverifiedRx`。治則、病機用原欄位全文(summarizeCase 的 `principle` 會截在 80 字)。
- 學習層只帶 `review` 是 `reviewed` / `confirmed_by_preceptor` 的;**沒標 review 的一律不帶**(D39 預設就是 unreviewed)。不帶 `author` / `createdAt`。
- 自由文字裡含計費碼(規則同格式閘門)/ 電話 / email / 生日 / 保險字樣的**那一行整行拿掉**,只記行數 `redactedLines`,Markdown 開頭寫「另有 N 行…已整行拿掉」。同一行的臨床字也會一起拿掉 —— 這是刻意的(寧可少,不外流)。
- 2026-12-30(SOL S9)加三欄、不改舊欄:`interactionStatus`(`not_checked` / `insufficient_data` / `checked_no_match` / `match_found`)、`interactionComplete`、`attention[].conflict`(過敏與用藥矛盾,Markdown 排安全第一條)。`interactionNote` 改成中英定稿,正本在 `js/clinical-safety-summary.js`。
- `interactionChecked: false` = 沒有真的比到(模組或知識庫沒載入 / 用藥清單沒有西藥 / 上次沒有處方可比);`interactionNote` 寫是哪一種,Markdown 照印。`true` 但有幾項沒比到時也寫在 note。
- 產生時間由呼叫端傳(`preshiftExport` 預設 `new Date().toISOString()`);模組本身不讀時鐘,同一個輸入逐字相同。

**收據的對應規則**(六種狀態外不加新狀態):
- `appended`:SOAP 接到既有病人。**只補標註的列寫入後也是 `appended`**,`noteId` 空、`reason`「只補標註 N 欄(沒有新增 SOAP)」。
- `new_patient`:`patientCode` = 系統剛發的永久編號(從寫入後的病例讀,不是預覽填的顯示代號);`displayCode` = 預覽填的。
- `skipped_same_date`:系統裡那個病例同日已有 SOAP、預設不匯;`caseId` 指那個病例,`noteId` 空。
- `already_imported`:`noteId` / `caseId` 指回當初那筆。
- `not_selected`:沒勾 / 新病人沒勾「建立新病人」/ 沒填代號,`reason` 寫哪一種。
- `error`:這一列有錯沒寫(`reason` = 錯誤訊息,只有欄位名、日期、代號,不轉述病歷);**計畫要寫、寫入後卻找不到的也是 `error`**,收據不會宣稱沒落地的 `appended` / `new_patient`。
- 有錯的列,`patientCode` 只填系統裡真的有的編號,不把交接檔的候選代號當身分。

**給 Codex(畫面)**:
- 診前單「AI Handoff Export」:勾選 → `preshiftExport(date, picks)` → 預覽 `markdown`、複製 `markdown`、下載 `json` 與 `markdown`(私有檔,不進 git)。picks 可以從當天班表 `AcuTingPreshift.dayEntries(data, date)` 的 `caseId` / `time` 來。
- 匯入面板:寫入後 `handoffReceipt` 有值 → 顯示列表、提供下載 `JSON.stringify(handoffReceipt, null, 2)`。
- 預覽狀態格:同日重複的列,錯誤訊息前面還會先印「接到 … 加這次就診」(既有排版);有錯時要不要隱藏那句,請你決定。

**驗證**(全部虛構病例):
- `node scripts/validate-import-receipt.js`:**42 PASS / 0 FAIL**(S 同日重複 16、R 收據 20、W 接線 6)。S15–S16 用同一份虛構檔跑格式閘門與匯入器,兩邊都擋、同一句 `one visit = one item`。
- `node scripts/validate-preshift-export.js`:**45 PASS / 0 FAIL**(X 內容 31、Y 唯讀 8、W 接線 6)。Y:輸入 deep-freeze 照跑、localStorage / 雲端 writeKey / 學習層 writeDoc 的 spy 寫入 0 次、同輸入兩次 JSON 與 Markdown 逐字相同。
- 兩支都加進 validate.yml(接在 validate-case-learning 後面)。
- 負控:故意弄壞 18 種(同日重複不擋、用原始代號比、新病人不比、只擋第二筆、收據不認錯誤列、不檢查落地、收據帶病歷文字、新病人編號寫成顯示代號、收據在寫入前產生、未審閱 AI 也帶、不拿掉計費碼、不檢查切面、偷寫 localStorage、改到輸入、自己讀時鐘、治則用截斷版、匯出不走診前單切面、收據搬到寫入前)→ **18/18 轉紅**。
- 真瀏覽器(本機 wrangler + 本機 D1,`127.0.0.1:8811`,虛構病例):`preshiftExport` 匯出 2 位、找不到的 1 個列在 skipped、兩次輸出逐字相同;匯入一份 4 筆的虛構交接檔 → 同日兩筆都擋、寫入 2 筆,收據 `error, error, appended, new_patient`,新病人編號 `PTM-` 開頭且跟雲端那份病例一致,病例 2 → 3、SOAP 4 → 6,收據裡沒有病歷文字,console 0 錯誤。

**仍待確認**:
1. 只補標註寫入記成 `appended`(六種狀態不夠分)—— 登入病例視窗的名冊如果要分開,收據要加欄位。
2. 收據不記學習層寫了幾項(形狀照草案);要的話加一個欄位。
3. 匯出的 `attention.snippet`、`problems.text` 是病歷原句片段(診前要用),Markdown 會帶進 ChatGPT 對話 —— 跟草案一致,列出來讓 Ting 知道。

## 2026-12-09 Ocean Flow 2.0 分支交接

- `codex/clinical-ocean-flow-v2` 基於 `0851949f`（整合 Claude 速查，保留班表複習、風險順序與穴位別名去重），新增三層閱讀、警示／用穴首層、SOAP 場域捷徑與 Phase C 病例比較／月誌雙向。正式發布仍以 Ting 本次核准為準。
- [分支驗收](ACUTING_CLINICAL_OCEAN_FLOW_V2_20261209.md) 與[臨床匯入標準](ACUTING_CLINICAL_IMPORT_STANDARD.md)供 Claude 接手。優先核對既有用穴只混在計畫欄、Provider 與 Set 來源、未確認開立方藥及原文對照。任何 schema 變動集中於 Claude 的契約提案。

### 給 Claude 的 D39 正式版接線與病例撰寫

- 以 Claude 發布的 [D39 病例資料契約](CLINICAL_RECORD_CONTRACT.md) `618009ed` 為基準。PreShift、Cases、Patients 共用 `js/clinical-brief-ui.js`；實際用穴來自 `pointsUsed`，以 `AcuTingAcuSets.parse` 顯示原有順序、日期、Provider、時間與側別。完整原文與當日 SOAP 仍可單獨查看。
- 畫面已用虛構資料驗證 `build(case, { forNote }, P)`。`forNote(soapId)` 的讀取回傳形狀為 `{ learning: { caseId, visitDate, items } }`。病例和日期必須與原 SOAP 完全一致，顯示層保留 D39 來源、審閱狀態、證據引註、逐組解析和原文。等待 Claude 提供正式唯讀介面和匯入往返驗證；目前正式病例只讀紀錄層。
- 請 Claude 在資料清理預覽標出：分組只寫在 `technique`、兩欄用穴不一致、`pointsUsed` 混入督導教學或學生觀察、Provider 或就診日期缺漏、方藥缺單位或開立狀態。畫面保留現有來源與原文。D39 的正式學習層、匯入檔 `learning`、未知欄位驗證歸 Phase C。
- 發佈前用虛構資料跑 28 項瀏覽器驗證，包含治療思路、中醫與西醫診斷、3 組用穴、三個工作區、明確就診日期、3 種標題語言、列印 8 位班表與完整原文展開。詳見 [UI 驗收](ACUTING_CLINICAL_OCEAN_FLOW_V2_20261209.md#tcm-first-v2--d39-phase-b)。
- **正式發佈**（2026-12-09）：`ef2183fd` 的 [CI](https://github.com/guot-beep/acuting-os/actions/runs/48484289272) 通過後快轉 `main`。Cloudflare 六個公開前端資產比對 SHA-256 相符，匿名病例入口仍要求通行碼。病例、D1 綱要、同步與匯入程式變更 0。
- **給 Claude 的下一步**。先讀 [D39 病例撰寫與上線介面對照](ACUTING_CLINICAL_IMPORT_STANDARD.md#d39-病例撰寫與上線介面對照)，核對 `app.js` 的 `clinicalBriefView`、`js/clinical-brief-ui.js` 與 `js/acu-sets.js`。資料層改版請在此處回填實際讀取 API、來源支援狀態、相容舊資料方式及虛構往返測試證據。測試覆蓋病例與就診日期不符、重複匯入、未對應穴位及同日／歷史切面。把仍需人核實的舊資料留在逐欄預覽，等待 Ting 核准指定批次。

### Claude 回填:D39 學習層資料層(2026-12-09,給 Codex 接續驗收畫面)

**分支 `claude/d39-learning-layer`,程式 commit `97f05313`(已 rebase 到 `origin/main` @ `7cf48928`;之後再 rebase sha 會變,以分支為準)。還沒上 main**:
Ting 這輪說只改程式與契約實作,推 main 前要她確認。src/**、D1 綱要、PROTECTED_KEYS 沒動;正式 D1 寫入 0、正式病例讀取 0。

**實際 API**(`js/case-learning.js`,全域 `window.AcuTingCaseLearning`;index.html 在 `acu-sets.js` 之後、`app.js` 之前載入):

| API | 回傳 | 說明 |
|---|---|---|
| `forNote(soapId, cases)` | `{ learning: { caseId, visitDate, items } }` 或 `null` | 就是你 `build(case, { forNote }, P)` 期待的形狀。app.js 的 `clinicalBriefView` 已傳 `forNote: clinicalLearningForNote`(內部 = `AcuTingCaseLearning.forNote(soapId, clinicalCases)`),PreShift / Cases / Patients 三處都經過它,**你那邊不用改** |
| `status()` | `{ key, ok, error, notes, items }` | 學習層讀不到 / 讀不懂時 `ok:false` + 中文原因;要在畫面標「學習層暫時讀不到」可以用它 |
| `audit(doc, cases)` | `{ orphans, mismatched, invalidItems, notes, items }` | 整理畫面用:SOAP 不在的孤兒、病例或日期對不上的、形狀不合格的項目。只列不刪(契約 §5)。畫面在學習佇列(12/24,`js/learning-queue-ui.js` `learningAudit`) |
| `readDoc()` / `writeDoc(doc)` | — | 只給匯入用,畫面不要呼叫 `writeDoc` |

**相容與規則**(畫面可以依賴這些):
- 回傳條件:SOAP id 在病例清單裡**剛好一筆**,而且學習層記的 `caseId`、`visitDate` 跟那筆 SOAP **逐字相同**;沒日期的 SOAP 一律 `null`。
  你的 `build()` 本來也檢查這兩個 —— 現在是兩層都擋。
- 舊資料(雲端沒有這個鍵):每筆 `null`,三個日期切面的摘要 HTML 跟沒接學習層時**逐字相同**(測試 A24)。
- 雲端那份壞掉 / 版本不認得 / 後端毒丸(沒登入):`null`、不拋錯,病例頁照常打開,紀錄層照常顯示(本機 D1 實測過)。
- `items` 只回形狀合格的(例:督導教學沒有 by/date/mode 的不回);回傳的是副本。來源只有五類,`recorded` 不會出現在學習層。
- Patients 頁現在傳 `includeLearning: false`,所以督導教學 / 就診學習在 Patients 看不到(資料有給,是畫面選擇);要不要開由你和 Ting 決定。

**交接檔 `learning` 匯入**(契約 §6;`js/visit-handoff.js`,沿用既有「匯入就診交接」面板):
- 以 `noteIdFor(ref)` 為鍵。同一份重放 → SOAP `already_imported`、學習項目 0 新;多一項只加一項;同一個 item id 內容不同 → 保留原本(Ting 標過的 `reviewed` 不會被打回)、列提醒。從不刪除。
- 擋下(這一列不匯,其他列照常):note 的 v1 清單外欄位、禁帶欄位(`tcmPatternSelections / patternDifferentials / pathomechanism / reflection / differentialConsidered`)、
  learning 未知 key、teaching 缺 `by / date / mode`、數字信心度(數字值、confidence/score 類欄位、「信心 80%」這類文字)、`acu.set` 的 `setIndex` 超過 `pointsUsed` 實際組數、
  learning 的 `caseId / visitDate` 跟 SOAP 不符、`tcm.candidate` 的 `for` 沒有 cite 或 cite 指不到有內容的病歷欄位(或指到這次之後的就診)、學習層讀不懂。
  禁帶 / 未知欄位**是空值**時只提醒不擋(沒有內容會丟)。v1 欄位清單 = `normalizeSoapNote` 白名單,測試 G1 比對不准漂移。
- 寫入順序:病例先寫(原本的程式,抽成 `applyHandoffCases`,行為不變)→ 再讀學習層、合併、寫回(帶 If-Match)。學習層沒寫到 → 病例照樣在,重匯同一份會補上(測試 C7–C8)。
- 面板只多了文字:每列狀態格一行「學習層(D39,不進病歷欄位):N 項 —— 新 x、已在 y」、寫入按鈕「寫入 N 筆 + 學習層 M 筆」、確認框多列學習層幾項。
  **「交接檔原始欄位」只顯示 note,沒顯示 learning 原文** —— 要不要在預覽展開 learning 原文,請你排版。
- **上游格式閘門目前擋 `learning`**:`scripts/check-visit-handoff-file.js`(`b55902aa`,登入病例視窗)對 item 上的 `learning` 一律報錯,
  所以匯入器雖然收得下,**Ting 核准開放之前交接檔一律不帶 `learning`**。開放時同一個 commit 改兩處:閘門改成驗 learning 形狀
  (建議直接 require `js/case-learning.js` 的同一套靜態規則,不要另寫一份;閘門沒有病例資料,cite 與 caseId 仍由匯入器對病例驗),
  真值表 `scripts/test-check-visit-handoff-file.js` 的「learning before Phase C」換成正向案例。

**虛構驗證結果**(一行重現:`node scripts/validate-case-learning.js`):**124 PASS / 0 FAIL**,已加進 validate.yml。
- A 唯讀介面 28:形狀、副本、病例不符 / 日期不符 / SOAP 不在 / 同 id 兩個病例 / 沒日期 → null;舊資料 3 種空值;壞 JSON、版本 2、後端讀不到、毒丸都不拋錯;摘要 HTML 逐字相同 3 個切面。
- B 匯入擋下 52:上面每一種擋下情況各一條以上(禁帶欄位 5 個各一條、數字信心度 7 條、setIndex 4 條、cite 6 條),加上合格放行、新病人、同日不匯、沒帶 learning 的列行為不變。
- C 重複匯入 13:重放零變化(位元組相同)、多一項、同 id 改內容、reviewed 不被覆蓋、學習層沒寫到後重放補上、匯入後改就診日期 → 重放擋下且回讀 null、新病人匯入→重放。
- D 未對應穴位 4:耳穴、阿是、M-UE-48 照樣顯示原文;第 2 組解析掛在第 2 組(那組有對不到的項目)。
- E 同日與歷史切面 6:診前(before)看不到當天學習項目、看得到上一次;當天切面看得到;更早切面沒有;沒日期的不進切面。
- F 往返 7:匯入 → 回讀逐項相同、SOAP 醫師欄位逐字照交接檔、`tcmPatternSelections / pathomechanism / reflection` 沒被 AI 填、既有 SOAP 沒變、學習層形狀 = §5。
- G 接線 14:三個工作區共用 `clinicalBriefView`(app.js 只有一處呼叫 `build`)、載入順序、匯入先病例後學習層、備份腳本含學習層。
- 負控:把實作故意弄壞 12 種(拿掉日期 / 病例檢查、重複 SOAP id 不擋、不檢查 note 欄位、不檢查 setIndex、不擋數字、同 id 覆蓋、重放重複、沒接 forNote、teaching 不檢查、cite 可指未來、v1 清單漂移)→ **12/12 轉紅**。第 13 種刻意預期仍綠:拿掉依據欄位的型別檢查後,依據裡的數字照樣被數字信心度那一層擋掉(兩層重疊,不是單點失守)。重現:`node <scratchpad>/mutate.js <worktree>`(工具不在 repo)。
- 既有測試照樣綠:visit-handoff、outreach 63、patient-id 73、prepost 43、preshift 185、acu-sets 38、auto-link 55、learning-queue 62、cloud-mirror、herb-inventory-guards 12、臨床契約凍結。
- 真瀏覽器(本機 wrangler + 本機 D1,`127.0.0.1:8811`,虛構病例 2 位):PreShift / Cases / Patients 三處都讀到學習層,第 2 組解析在第 2 組,日期故意不符的那筆三處都沒出現;
  雲端那份改成壞 JSON / 刪掉鍵 → 紀錄層照常、學習層不顯示、console 0 錯誤;匯入面板預覽(合格列「新 3」、壞列擋下 reflection / 數字信心度 / setIndex)、
  直接呼叫 `applyHandoffCases` + 學習層寫入(沒點確認框)→ SOAP 3 筆、既有 SOAP 不變、回讀 h1–h3、重匯 0 新。

**仍待確認**:
1. 學習層要不要進 PROTECTED_KEYS(要改 `src/**`,Ting 決定)。
2. 交接檔能不能帶「醫師明記的病機」`pathomechanism`:契約 §6 擋、匯入標準說可以 —— 目前照契約擋。
3. ChatGPT 的交接檔帶 `review: "reviewed"` / `"confirmed_by_preceptor"` 目前照收(只檢查是三個值之一);要不要匯入時一律當 `unreviewed`。
4. `refs` / `patternId` 只檢查格式,沒查知識卡在不在;卡不存在要進知識缺口(契約 §5)還沒做。
5. 登入病例視窗的轉換器:note 有內容的清單外欄位現在會整列擋下(以前靜默丟掉)。上游格式閘門(`b55902aa`)本來就只收 19 個 note 欄位,比匯入器的 61 個窄,過了閘門的檔不會撞到這條。
6. 舊病例逐欄清理預覽(分組只在 `technique`、兩欄用穴不一致、Provider / 日期缺漏、方藥缺單位或開立狀態)**這輪沒做**,照舊等 Ting 核准批次。
7. 本機 e2e 的 D1 測試資料夾 `C:\wr-d39-e2e`(全是虛構)我刪不掉(系統保護路徑),Ting 可以直接刪。
8. 開放交接檔帶 `learning` 的時間點:Ting 核准後,閘門與真值表同一個 commit 改(見上面「上游格式閘門」)。

## 1. 分工(Ting 2026-12-02 定)

```
                  Ting | Clinical Director
                  臨床需求與產品方向、最終決策
                            ↓
   Claude                 Codex                  SOL
   核心架構 · 臨床功能      洋流美學 · UI/UX        醫學研究 · 策略與驗收
                            ↓
        GitHub · docs/AI_TEAM_HANDOFF.md(本檔)
        共同進度、任務、架構與交接紀錄
                            ↓
        AcuTing OS — Ocean Flow · Clinical Intelligence
```

| 誰 | 負責 | 不碰 |
|---|---|---|
| **Ting** | 臨床需求、產品方向、美感選擇、最終決策、按 confirm() | — |
| **Claude** | 核心系統架構、臨床資料整合、功能整合、Phase A 收尾與驗收、Phase B/C(經 Ting 核准後) | **不碰 UI**(Ting 2026-12-02:「他會大改介面所以你不碰ui」)。新功能只做資料層 / 規則 / 驗證器 / 儲存,畫面交給 Codex。例外只有 B1 學習佇列那一頁(Ting 同日選「先上線,Codex 再改樣式」),之後不再新增畫面 |
| **Codex** | Ocean Flow UI/UX:視覺、排版、資訊架構、導覽、響應式、操作效率；2026-12-03 已恢復工作，第一批與 B1/B2/B3 畫面在獨立分支，接續知識卡閱讀 | 臨床資料結構、醫學內容、D1 schema / `src/**` 儲存邏輯、安全規則與閘門、病人識別規則、`js/clinical-*.js`、`js/cloud-mirror.js`、validators 的判準 |
| **SOL** | 醫學研究、成效量表、辨證 illness scripts、clinical reasoning、能力評估框架、穴位別名與代碼來源研究、產品策略、UI/UX 獨立審查、Claude 與 Codex 交叉驗收、派工規劃 | 不直接推 main |

## 2. 分支 / worktree

| 誰 | 分支 | 位置 | 落地方式 |
|---|---|---|---|
| Claude(本輪) | `claude/phase-a` | 獨立 worktree(session scratchpad 下的 `wt2`) | 驗證後 `git push origin HEAD:main`(Ting 11/20:「一律更新在網路上」) |
| Codex | `codex/ocean-flow-ui`(**已指派;2026-12-02 本檔建立時 origin 上還沒有這支**) | 自己的 worktree,從最新 `origin/main` 開 | 合併前 rebase 到最新 main、對 §5 逐檔比對、跑全套驗證器、附 Before/After 截圖,交 SOL 驗收、Ting 看過再進 main |
| 主 worktree | `C:\Projects\acupuncture-point-app` 目前停在 `codex/pattern-v2`(有別的 session 的未提交檔) | 多個 session 共用 | **不要在這裡 checkout main / stash / reset**;用自己的 worktree |

## 3. 任務狀態

### 已完成(main 上,CI 綠或待確認見 §7)

| 項 | 內容 | commit |
|---|---|---|
| 盤點 | Clinical Learning OS 唯讀盤點與設計報告 | `b047ddff` |
| A1 | 穴位卡「我的病例」反向連結(哪些病例、幾診、成效標記統計,註明「使用紀錄不代表療效」) | `a3f723ed` |
| A2 | 中藥卡「我的病例與筆記」反向連結;方劑卡共用同一個函式 | `a3f723ed` |
| A3 | SOAP 表單存檔時自動補穴位 / 中藥連結(只加不刪、唯一對得上才連) | `a3f723ed` |
| A4 | 寫法正規化第一批:異體字(巿→市)、去「俞」、只取中文名、服法詞(tid/每次/溫水…)不當藥名 | `a3f723ed` |
| A7 | 「補就診日期」面板(列出沒有就診日期的 SOAP,一鍵開編輯器) | `a3f723ed` |
| A6 | 首頁「備份(這台裝置)」磁貼:上次匯出幾天前,≥7 天紅邊;按了即匯出。只算這個瀏覽器的匯出,字面講明 | `9aeed0b2` |
| B1 | 學習佇列 `#ws/learn`(導覽「臨床 → 學習佇列」):問 preceptor / 判定無變化或加重的就診 / 知識庫找不到的詞,一題一個狀態(已記下 / 已解答 / 結案 / 不用處理,一鍵)與答案;同一題併成一題;答案提到的穴位代碼、方劑、中藥自動連卡;穴 / 方 / 藥卡顯示「我問過的問題與答案」。題目從病例現算,雲端鍵 `acuting-learning-queue-v1` 只存狀態 / 答案 / 連結(PROTECTED、在 D1 備份裡) | 本檔這次更新同一個 commit |
| A5 | 「我的臨床筆記」+「知識缺口」改存病例同一本雲端,本機留副本(`js/cloud-mirror.js`):第一次接上=合併、別台刪的不復活、雲端沒接上不丟字、409 重試、雲端壞掉不覆蓋;雲端鍵 `acuting-my-notes-v1` / `acuting-knowledge-gaps-v1` 進 PROTECTED_KEYS 與 D1 備份腳本 | `9aeed0b2` |

### 進行中

| 項 | 誰 | 狀態 |
|---|---|---|
| Phase A 資料完整性與安全驗收 | Claude | **紀錄已寫**:`docs/audits/PHASE_A_ACCEPTANCE_2026-12-02.md`(A1–A7 每項閘門、條數、瀏覽器驗了什麼、沒驗到什麼、安全面);驗收中補了 A6 的閘門 `test-home-backup-tile`(22 條)。剩線上目視(§7)要 Ting |
| Ocean Flow 第一批(Dashboard、全站導覽、病例詳情、SOAP Editor、Pre-shift) | Codex | **已上線** 2026-12-03(`7a16e0ef`)。限制與後續見 `ACUTING_OCEAN_FLOW_UI_REDESIGN.md` |
| Phase B(Ting 2026-12-02「核准 Phase B」) | Claude | **B1 學習佇列已上 main**(`881dd6e7`);**B3 資料層已做**(`js/deep-study.js`,畫面等 Codex,見下方「給 Codex」);**B2 資料層已做**(Ting 選「SOAP 加前後欄位」:SOAP `prePostScores`、投影表 `visit_prepost_scores`、`js/prepost.js`;表單輸入框等 Codex) |

### UI 後續 / 其他待辦

| 項 | 誰 | 前提 |
|---|---|---|
| A4 第二批:權威穴位代碼 / 別名對照 | SOL 研究 → Claude 實作 | SOL 交對照來源 |
| B2 前後分數的**輸入框與顯示** | Codex | **已上線**(`57623039` + `a38befb4`,同一指標可多部位) |
| B3 ★ 病例深入研究框的**畫面** | Codex | **已上線**(`57623039`);不代寫反思 |
| Phase C 的**畫面**(C1 篩選 / 並列比較、C2 SOAP 依地點預設展開、C3 月誌代表病例候選) | Codex | 資料層已就緒(Ting 2026-12-02「核准 Phase C」,見下方「給 Codex:Phase C」) |
| Ocean Flow 第二批(知識卡、搜尋、閱讀)、第三批(Outreach、月誌、Practice Audit、手機平板) | Codex | Ting 2026-12-03「弄完就繼續 uiux 改版」：第一批推分支後直接續作；合併/部署仍另行驗收 |

## 4. 禁止修改範圍(所有 AI)

- 不把真實病人資料(姓名、代號、主訴、出生年月)寫進 git、測試、log;測試一律虛構病例。
- 不改 D1 schema、`src/**` 的儲存 / 認證邏輯、PROTECTED_KEYS 的保護強度、通行碼流程,除非任務明寫且 Ting 核准。
- 不降低任何 validator、ratchet、UI 凍結閘門的要求來解 merge conflict 或讓 CI 變綠。
- 不用整份舊檔覆蓋新版檔(app.js / knowledge.js 被這樣洗掉過);衝突逐段裁定。
- 不把 AI 推測寫成病歷事實;不替 Ting 標 ❤️/★/🌙 或顯示代號。
- 動 `js/**` 的 commit 訊息要寫「修 bug / 修正 / 凍結例外(Ting 日期 原話「…」)」,否則 `validate-ui-freeze` 擋。

## 5. 共同修改檔案(Claude ↔ Codex 撞車風險)

Codex 合併前請對下列檔案跑 `git log <你的分支基底>..origin/main -- <檔>`,把 Claude 新增的區塊保留下來。

| 檔 | Claude 近期加的東西(不要被 UI 改版吃掉) |
|---|---|
| `app.js` | 首頁 `renderHomeQuickGrid`:「今天」格(問 `AcuTingPreshiftUI.todaySummary`)、「備份(這台裝置)」格(`data-home-backup`,點了呼叫 `exportClinicalCases`)、「我的筆記」格的雲端字樣;病例頁 `renderCaseKeyCard`、跳轉列、`case-tag-bar` / `case-analysis` 摺疊;`window.AcuTingCases.usedIn` / `useSectionHtml`;`renderMissingDatePanel`;`autoLinkIndexes` 與 SOAP 存檔自動連結;知識缺口雲端同步(`getKnowledgeGapMirror`,宣告在檔頭 TDZ 區) |
| `index.html` | `js/cloud-mirror.js` 必須在 `js/notes.js` 與 `app.js` 之前;`js/preshift.js`、`js/auto-link.js` 在 `app.js` 前,`js/preshift-ui.js` 最後;病例「更多」選單的 `missingDateBtn`、`autoLinkBtn` 與對應面板 |
| `styles.css` | 「水」主題 tokens(`--ink` `--accent` `--nav-bg`…);`.home-tile--today` `.home-tile--backup.home-tile--warn`;`.case-key*`、`.ps-*`;安全色 `--warn` 只留給安全訊息 |
| `js/knowledge.js` | 方劑卡病例區委派給 `AcuTingCases.useSectionHtml("formula", …, { bare: true })`;中藥卡分頁「我的病例與筆記」 |
| `js/preshift-ui.js` | 「寫今天 SOAP」「打開病例」按鈕、草稿摺疊、`todaySummary` 匯出 |
| `js/notes.js` | 存檔訊息依存放模式(雲端 / 只在這台)寫;雲端模式不出「只存在這個來源」橫幅 —— **文字可以改,判斷不要改** |
| `js/router.js` | B1 在 `WORKSPACES` 加了 `"learn"` |
| `index.html`(B1) | 導覽「臨床」群組最後一行 `#ws/learn`;`js/learning-queue.js` 在 `app.js` 前、`js/learning-queue-ui.js` 在 `js/preshift-ui.js` 後;`<section data-workspace="learn">`(在診前單段落之後) |
| `app.js`(B1) | `useSectionHtml` 接 `AcuTingLearningQueueUI.cardQaHtml(kind, id)`(穴 / 方 / 藥卡的「我問過的問題與答案」);**首頁磁貼沒動**(Codex 正在改 `renderHomeQuickGrid`)——要加「學習佇列 N 題待處理」格,資料用 `AcuTingLearningQueueUI.summary()`(`{ open, answered, closed, skip, total, byKind }`) |
| `styles.css`(B1) | 檔尾 `.lq-*` / `.learn-app`(只用既有 token,沒定新顏色,歡迎 Ocean Flow 統一改) |
| `js/preshift.js` | 修 bug:Provider 行的全形冒號;匯出 `splitSupervisorField` |
| `app.js`(D39 學習層,分支 `claude/d39-learning-layer`) | `clinicalLearningForNote` + `clinicalBriefView` 裡的 `forNote:`;`handoffPlan()`(面板與寫入共用);`applyHandoffFromPanel` 先 `applyHandoffCases` 再寫學習層;`syncHandoffStatus` 狀態格的學習層那一行與按鈕文字 |
| `index.html`(D39) | `js/case-learning.js` 在 `js/acu-sets.js` 之後、`app.js` 之前 |
| `js/visit-handoff.js`(D39) | `NOTE_KEYS_V1` / `FORBIDDEN_NOTE_KEYS`、`noteContract`、`planRowLearning`、`applyHandoffLearning`;`planHandoff` 第 4 個參數 `opts` |
| `js/visit-handoff.js`(一班只匯入一次) | `sameVisitInFile`(planHandoff 內呼叫)、`importReceipt` / `RECEIPT_SCHEMA` / `RECEIPT_STATUSES` |
| `app.js`(一班只匯入一次) | 全域 `handoffFileName` / `handoffReceipt`;交接檔載入時設檔名、清收據;`applyHandoffFromPanel` 寫入成功後 `handoffReceipt = H.importReceipt(...)`;新函式 `preshiftExport(date, picks, generatedAt)`(在 `clinicalBriefView` 前面) |
| `index.html`(一班只匯入一次) | `js/preshift-export.js` 在 `js/case-learning.js` 之後 |
| `js/outreach-ui.js` `js/monthly-journal-ui.js` | 沒動 |

### 給 Codex:病例資料契約 D39(2026-12-09,**你畫病例 / 診前單之前先讀**)

Ting 給你我同一份 `AcuTing_OS_TCM_First_Clinical_Standard_v2.md`;我把它落成 `docs/CLINICAL_RECORD_CONTRACT.md`(DECISIONS D39,
Ting「方向對,繼續」)。你的 Phase B 畫面請只照這份的欄位與來源類別,不另訂解讀;有對不上的地方寫在這一節下面,我來改契約。

- **針灸分組已有共用解析器**:`window.AcuTingAcuSets.parse(note.pointsUsed, { index, autoLink: window.AcuTingAutoLink, names })`
  → `{ grouped, sets:[{ index, label, minutes, minutesNote, items:[{ raw, text, code, nameZh, side, system, mapped }] }], counts }`。
  `index 0` 是沒分組的;`side` 空字串 = 未記載;`mapped:false` 的項目**要照樣顯示 raw**(耳穴、影像取穴、阿是穴、M-UE-48 這類)。
  `js/preshift.js` 的 `pointSets` 是舊的簡化版,你改診前單時可以換成這支(資料層我不動你的畫面)。真值表 `scripts/validate-acu-sets.js`。
- **來源標籤**用文字:原始紀錄 / AI 學習性分析 / 督導教學 / 學生觀察 / 知識卡 / 待確認(契約 §2)。
- **學習層 `acuting-case-learning-v1` 資料層已在分支 `claude/d39-learning-layer` 實作(還沒上 main)**;API 見本檔上方「Claude 回填:D39 學習層資料層」。
- 示範病例的「改完後」排法(0 就診 → 1 重點 → 2 中醫辨證:原始在上、AI 在下 → 3 針灸逐組 + 解析 → 4 中藥 → 5 西醫 → 6 注意與問診
  → 7 原文 → 8 深入學習)= Standard v2 §4 的順序,Ting 看過說方向對。實際病例內容在 Ting 電腦上,不進 repo。

### 給 Codex:病例登入流程(2026-12-09,Ting 要你那邊也能登入病例)

- 怎麼做:[臨床匯入標準 — Claude 的實際登入流程](ACUTING_CLINICAL_IMPORT_STANDARD.md#claude-的實際登入流程codex-照做)。交接檔格式 [VISIT_HANDOFF_FILE_FORMAT.md](VISIT_HANDOFF_FILE_FORMAT.md)。
- 工具:`node scripts/check-visit-handoff-file.js <檔>`(格式閘門)、`node scripts/test-check-visit-handoff-file.js`(真值表 44 項)。
- **新的一批先給 Ting 配對與差異預覽,她核准該批才寫入**;同一批只給一個 agent 寫。交接檔含真實病歷,只放本機私有資料夾,不進 git。

### 給 Codex:診前單速查版面(2026-12-09,已上線,樣式歡迎照 Ocean Flow 重做)

- 疊在你 12/09 的 Ocean Flow 診前單上(`65e0c98c`):班表、一次一位、上一位 / 下一位、標題語言都沒動;速查接在卡片的主要按鈕後面,
  你的 01–07 摘要 + 歷史治療 + 問醫師整段包進 `<details class="ps-more">`「完整資料」。速查標題目前只有中文,`language` 切換還沒接。
- 列印:`beforeprint` 不展開 `.ps-more`(整天的原始紀錄太長),速查照樣全部攤開。
- 待 Ting 決定:她的範本是「每人一塊、全部攤開」,你的版面是一次一位 —— 現在螢幕一次一位、紙本全部攤開,班表上面另有一分鐘複習。
- Ting:「先上線,Codex 再改樣式」。資料全在 `P.summarizeCase().quick`:`watch`(需要注意,每句 text/source/kind)、`keywords`(≤3)、
  `symptoms`、`treatment.sets`(Set 原文)、`ask`、`provider`。`js/preshift-ui.js` 的 `quickHtml` / `reviewHtml` 只畫。
- CSS 在 `styles.css` 檔尾 `.ps-q*` / `.ps-review*` / `.ps-kw` / `.ps-more`,只用既有 token。
- 規則:需要注意最多攤開 3 句(`QUICK_WATCH`),今天要問 4 句,其餘在「另外 N 項」;01–07 摘要收在「完整資料」——
  **不要刪**,那是唯一還看得到診斷碼、上次 A、既往史、完整原始紀錄的地方。安全句的順序是規則決定的,改樣式請不要重排。

### 給 Codex:診前單「本次要問」多一種 `kind: "ask_meds"`(2026-12-08,資料層已上線,不用改畫面)

- 用藥清單空白 + 最近 180 天處方碰到風險類別時出現,文字已寫好;照一般「本次要問」印即可。
- 想強調可以用 `kind === "ask_meds"` 挑出來;`AcuTingInteractionCheck.check()` 回傳多了 `herbRisk`(類別 × 中藥),病例頁交互檢查卡也可以拿來顯示「用藥空白,比不到」。

### 給 Codex:半年回顧多一個數字「沒確認有開,沒算」(2026-12-08 資料層;**畫面已有**,12/24 核對)

- `AcuTingRxProfile.collectVisits` 回傳多了 `unconfirmed`(筆數),每個 visit 多了 `unconfirmedRx`(原因字串,含原文片段)。
  這些就診 `prescribed: false`、`prescriptions: []`,所以有開方的就診列表會少掉它們(Ting 的資料:27 → 19)。
- 請在 `js/herb-inventory-ui.js` 的回顧頁、「沒日期的 N 筆」旁邊加一行「N 診病歷標明沒確認有開,沒算」,
  不然數字變少了畫面上看不出原因。`reviewData()` 已經拿到 `col`,把 `col.unconfirmed` 帶出去即可。

### 給 Codex:診前單警告多一種「可能是家人的」(2026-12-03,資料層已上線,文字可選改)

- `attentionItems` 的 `level: "maybe"` 現在有兩種:`negated`(可能是「沒有」)與 `family`(可能是家人的,標籤已寫明)。
  病例頁「一眼看懂」的「?」那行固定寫「可能是『沒有』」,`family` 時改寫成「可能是家人的病」會更清楚(`app.js` `renderCaseKeyCard`)。
- `source` 可能是較早的就診(例「2026-01-01 S」),照印即可。

### 給 Codex:B1 學習佇列頁(請照 Ocean Flow 重畫,資料層不要改)

- 畫面檔:`js/learning-queue-ui.js`(`#learnApp` 的 render、知識卡 `cardQaHtml(kind, id)`、首頁用 `summary()`)、`styles.css` 檔尾 `.lq-*` / `.learn-app`。
  這兩個可以整個重寫;**不要改** `js/learning-queue.js`(純函式,`validate-learning-queue` 58 條守著)與 UI 裡呼叫它的方式(`collect` → `view` → `applyPatch` → cloud-mirror `commit`)。
- 必須保留的行為:題目來源標示、回到來源病例、答案框、一鍵四狀態、手動加卡、移除連結、存檔訊息講清楚存到哪(雲端 / 只在這台)、雲端讀不懂時唯讀並說原因。
- 首頁「學習佇列 N 題待處理」磁貼還沒做(等你改完 `renderHomeQuickGrid` 再加),數字用 `AcuTingLearningQueueUI.summary().open`。

### 給 Codex:B3 ★ 病例「深入研究」框(資料層已就緒,請做畫面)

- 資料:`AcuTingDeepStudy.deepStudyOf(case, { learningGroups })`(learningGroups = `AcuTingLearningQueue.view(collect(...), state)`,選填)
  回傳病程反思六問(填了 / 原文)、每診三問(鑑別考量 / 按語 / 若無效的下一步)與缺哪幾格、**預測對照**(第 k 診的「若無效」↔ 第 k+1 診的判定;
  `waiting` / `no_verdict` / `has_verdict`)、這個病例在學習佇列的題目、只計數的事實、`prompts`(只是欄位名稱)。`deepStudyList(cases)` 給 ★ 一覽(最空的在前)。
- 只在 `caseHighlight === "important"` 的病例頁出現(其他病例不出現這個框)。
- **紅線**:畫面不得產生或預填任何反思 / 推理文字;編輯走既有的病例表單與 SOAP 編輯框(欄位都已存在),不新增欄位。`validate-deep-study` 40 條守資料層。

### 給 Codex:B2 同一診治療前 / 後分數(資料層已就緒,請做輸入與顯示)

- 欄位:SOAP `prePostScores: [{ metricId, scoreBefore, scoreAfter, note }]`。`metricId` 用 `data/clinical_cases/outcome_metrics.json` 的 id(例如 `metric.pain_score`);
  分數 `""` = 沒量,`0` = 量了 0 分(**兩者絕不能合併**);前後都沒量、也沒備註的整筆 `normalizeSoapNote` 會丟掉;**同一指標一診可以多筆**(頸痛、膝痛各一,部位寫在 `note`),輸入畫面要能加多筆。
- 輸入:SOAP 編輯框(和 / 或診前單卡片)加「治療前 / 治療後」兩格 + 指標選擇。存檔前用 `AcuTingPrePost.checkEntry(entry, AcuTingPrePost.metricDefs(ACUTING_KNOWLEDGE.outcomeMetrics.records))`
  擋掉超出量表範圍與不認得的指標(**拒絕、不要夾到範圍內**)。表單存檔是先展開原本那筆再正規化,所以表單上暫時沒有這欄也不會清掉它。
- 顯示:`AcuTingPrePost.rowsOf(cases, defs)` 每一列有 `paired / change / direction(better|same|worse|"")`;`summarize(rows, defs)` 依指標彙總(配對數、只有前 / 只有後、好 / 沒變 / 不好、差值中位數)。
  **不要**加「臨床有意義」之類的門檻字樣(沒有出處就不准寫閾值,validate-metric-interpretation);同一診前後是即時反應,不是療效結論。
- 投影:`visit_prepost_scores`(35 張表之一),D1 備份腳本建的 .db 裡查得到。

### 給 Codex:Phase C(資料層已就緒,請做畫面)

- **C1 病例篩選**:`AcuTingCaseCompare.filterCases(cases, { points, formulas, herbs, patterns, conditions, modalities, mode: "all"|"any", clinicSite }, AcuTingPracticeAudit)`。
  `all` = **同一診**同時有全部條件;回傳每個病例符合的是哪幾診(`matched[].hits`)。沒有條件 → 空陣列。「這一診用了什麼」只問 `AcuTingPracticeAudit.visitLinks`,跟月審同一套。
- **C1 並列比較**:`compareCases(cases, [2–4 個 caseId], AcuTingPracticeAudit, { prePost: AcuTingPrePost, metricDefs })` → `{ columns, shared, unique, missing }`。
  **紅線:不補任何缺值** —— null 就顯示「沒有紀錄」,不要顯示 0 或「無」;判定空白 ≠ 沒改善(`verdictBlank` 另列)。
- **C2 SOAP 依看診地點**:開 SOAP 編輯框時 `AcuTingSoapSiteModes.modeFor(case)` → `{ open: [區塊], focus, emphasize, handledBy }`;區塊定位在 `SECTIONS`(用欄位 name / id,不用 class)。
  **只展開、不收合**(有內容的區塊照舊由 data-open-if-filled 展開);活動義診 `handledBy` = 自己的快速流,不套。改了表單區塊結構時 `validate-phase-c` 會紅,照新結構改 `SECTIONS`。
- **C3 月誌代表病例**:不新增欄位,代表病例 = 既有 `highlights`。`AcuTingMonthlyJournal.representativeCandidates(cases, "YYYY-MM")` 給當月候選(★ 優先),
  `monthsHighlighting(journalData, caseId)` 給病例頁 / ★ 深入研究框「被選為代表病例的月份」。只是建議清單,選不選、寫什麼由 Ting 決定。

## 6. 待查證(給 SOL / Ting)

- A4 第二批:穴位別名與權威代碼對照的來源(SOL)。
- 12/04 那批交接匯入裡有 6 項臨床細節待 Ting 確認(出生年、診斷代碼與檢查是否一致、劑量寫法、方劑二選一、舊編號格式)。**細節含病人資訊,只在 Claude session 裡列給 Ting,不寫進 repo。**
- 線上 D1 的知識缺口清單目前是空的(缺口以前只存在各台瀏覽器);各台裝置第一次開新版時才會合併上來。

- ~~B2 的資料結構決定~~ → Ting 2026-12-02 選「SOAP 加前後欄位」,資料層已做。原本的題目:每次就診的成效指標目前「一個指標存一個數字」(例如疼痛 0–10),存不下同一次就診的「治療前 / 治療後」兩個分數。選項:(a) SOAP 加一個「本次治療前 / 後」欄位(資料結構新增,需改匯出 / 投影 / 契約測試);(b) 只在診前單存前後分數、寫 SOAP 時帶進去當參考,不進成效統計。另外量表用哪幾個(NRS、PSFS、MYMOP…)是 SOL 的題目(設計報告 §10 第 1 題)。

- **2026-12-02 資料遺失修正(`js/cloud-mirror.js`)**:兩邊都改過的文字一律用 `keepBoth` 兩段都留。Codex 重畫筆記卡 / 學習佇列時要保留:
  筆記卡的 `data-note-seen`(存檔時傳進 `setNote` 第 5 個參數)、學習佇列存檔前的 `guardStale`;少了它們,舊畫面按儲存會蓋掉別台剛寫的字。
  可能受影響的是 `9aeed0b2`(12/02 01:27)之後、修正之前,在第二台裝置打開過網站的筆記。

### 給 Codex:合併 `codex/ocean-flow-ui` 之前要改的(2026-12-02 晚上讀你的本機分支 `3e5a7942`)

**已依 Ting「上吧」授權上線（2026-12-03）**：最新基底 `4eabe8b9`，產品 `7a16e0ef` fast-forward main。CI `47170869752` success、本機 green job 146 條 Node 命令均通過；Cloudflare 自動部署後 6 個資產雜湊逐一一致，匿名病例 ping 401/passphrase，正式 D1 寫入 0。下方未部署記載是較早階段。

**再同步 2026-12-03**：main 推出草稿修正後，再 rebase 至 `4eabe8b9`，無衝突；保留逐病例/SOAP 草稿與 mergeFields。keep-typing 33 PASS、prepost UI 13/data 43 PASS。下方 `f010e114` CI 是前一版證據，新版另跑 CI。

**Codex 2026-12-03 回覆**：已 rebase 至 `363c1aa0`；`fa564850` 移除重複指標限制，允許不同部位與只有原文備註的紀錄，UI 測試 13 PASS、prepost 43 PASS。月誌/義診/keep-typing 與 main 相同；學習佇列保留 `typing.after`、`typing.base` + `guardStale`，keep-typing 25 PASS。`e115d860` 接續知識卡閱讀與手機章節導覽；未合併 main、未部署。

**覆核證據**：`f010e114` 的 [CI 47169510740](https://github.com/guot-beep/acuting-os/actions/runs/47169510740) 四 job 全綠，182 個步驟 success、0 skipped。真瀏覽器於本機虛構 D1 儲存同診兩部位疼痛分數，重載後兩筆仍在；學習佇列切分頁、月誌切月份的未存文字保留。知識卡 before/after 與測試限制見 `ACUTING_OCEAN_FLOW_UI_REDESIGN.md`。仍不代表正式站已更新。

- **`js/prepost-ui.js` `validate()` 會擋掉合法的 SOAP**:它把同一診的同一個指標判成「不能重複」,但頸痛、膝痛各記一次是正常的(規則在 `de0926ed` 改了,你的基底 `9d56fa4a` 還是舊的)。
  交接匯入帶進兩筆疼痛分數時,那張 SOAP 會整張存不了。請拿掉這條檢查;要分辨部位就看 `note`。
- **月誌、活動義診、學習佇列重畫整頁之後要呼叫 `typing.after(el, keyOf)`**(`js/keep-typing.js`),存檔用 `typing.merge`。少了它,打到一半的字會被洗掉,兩台同時寫會互蓋。`scripts/test-keep-typing.js` 守著。
- 試合併(`git merge-tree`)與 `de0926ed` 沒有衝突;之後 main 又動過 `js/learning-queue-ui.js`,請先 rebase 再跑全套驗證器。

## 7. 待驗收

| 項 | 驗收方式 | 誰 |
|---|---|---|
| A5 筆記上雲(線上) | Ting 在手機與電腦各開一次網站 → 卡片上的「我的臨床筆記」提示寫「存在雲端」→ 在一台寫一則、另一台重新整理看得到 | Ting(Claude 陪同) |
| B1 學習佇列(線上) | 導覽「臨床 → 學習佇列」:應該看到所有 SOAP 裡寫過「問 preceptor」的題目(同一題會合併)與判定無變化 / 加重的就診;寫一題答案(提到穴位代碼或方名)→ 到那張卡看「我問過的問題與答案」 | Ting |
| A6 備份磁貼(線上) | 首頁看得到「備份(這台裝置)」;按一下會下載病例匯出檔 | Ting |
| `60831419` CI | ✅ 4 job 全綠(174 步 success、1 步依規則 skipped),#61 雲端同步、#118 知識缺口都過 | Claude(已確認) |
| `9aeed0b2` CI | **紅一步**(已由 `60831419` 修好):green validators 第 118 步 `test-knowledge-gap-logging` —— 這支測試從 app.js 抽函式出來跑,沒抽到 A5 新加的 `knowledgeGapKeyOf`(ReferenceError)。功能本身沒壞(線上已部署、本機真瀏覽器驗過),是測試的抽取範圍沒跟上。修正:測試多抽三段 + 加 7 條雲端情境(21 → 28 條),跟本檔同一個 commit 推;推前在本機把整個 green job 全跑一遍 | Claude |
| Phase A 全批 | SOL 交叉驗收(對照 `docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md`) | SOL |

## 8. 最新測試結果(Claude,2026-12-02)

**傍晚更新(Phase C 資料層)**:新增 `validate-phase-c` 83/83(11 種故意弄壞 11/11);`test-practice-audit` 33/33 與 `validate-monthly-journal` 51/51(抽出 visitLinks 後行為不變)。

**下午更新(B2 資料層)**:新增 `validate-prepost` 41/41(8 種故意弄壞 8/8);`test-clinical-sqlite-service` 46 條(T5 投影 35 張表,0 → 0、沒量 → NULL);契約凍結閘門「只有新增」並已收進基準。

**下午更新(B3 資料層)**:新增 `validate-deep-study` 40/40(8 種故意弄壞 8/8 抓到)。

**下午更新(B1)**:新增 `validate-learning-queue` 58/58;`validate-preshift` 143/143(全形冒號修正後);本機 green job 全跑結果見 PROJECT_LOG 同日下午那筆。

**早上更新**:`60831419` main CI 全綠;新增 `test-home-backup-tile` 22/22(9 種故意弄壞 9/9 抓到);`test-knowledge-gap-logging` 28/28。

**凌晨(`claude/phase-a` @ `9aeed0b2`)**:

`validate-cloud-mirror` 45/45(7 種故意弄壞 7/7 抓到)· `validate-preshift` 143/143 · `validate-auto-link` 38/38 ·
`validate-case-search` PASS · `validate-boot-order` PASS · `test-clinical-handler` 35 · `test-clinical-kv-core` 30 ·
`test-d1-deploy-gate` 32 · `validate-monthly-journal` 51 · `validate-outreach` 63 · render / PHI 類 4 支 PASS ·
`FREEZE_BASE=origin/main validate-ui-freeze` PASS · `check-validation-ratchet` 無退化。
本機 wrangler dev + 真瀏覽器(虛構筆記):舊本機筆記開頁即上雲、卡片存檔寫進 D1、別台刪除不復活、409 自動重試成功、
DELETE 回 405、沒帶 If-Match 回 428、首頁備份格 0/3/8 天三態正確。

## 9. 下一個接手者注意

1. 開工先 `git fetch --all --prune`,看 `git log <你上次的 sha>..origin/main`,別人可能剛推過同一個檔。
1. **推 main 前先跑 `node scripts/check-added-patient-codes.js`**(所有 AI)。它用 Ting 電腦上的匯出檔比對這次新增的內容;CI 認不得真代號。
   範例與測試一律用 `XAA` / `PT-000000` 這類虛構值。
1. **推 main 前把 `validate.yml` 的 green validators job 整個在本機跑一遍**,不要只挑「看起來相關」的幾支 ——
   有些測試是從 `app.js` 抽函式出來跑的(例如 `test-knowledge-gap-logging`),你在函式裡多引用一個新名字它就紅
   (2026-12-02 `9aeed0b2` 就是這樣紅的)。做法:把 yml 裡該 job 的每一行 `run: node scripts/…` 依序執行,全部 exit 0 才推。
2. 線上 `main` 隨時被推:數字一律標 `MEASURED TREE: <branch> @ <sha>`。
3. 本機 e2e 用 `wrangler dev --config <e2e 設定> --persist-to <短路徑>`;wrangler 會鎖 `dist/`,重建前先停;瀏覽器加 `?v=N` 破快取。
   **Port 分開:Codex 用 8799(`wrangler.local.jsonc`),Claude 用 8811。** Windows 上兩個 wrangler 綁同一個 port 都會說 Ready,
   請求會落到先開的那個 —— 2026-12-02 下午 Claude 的虛構種子資料因此寫進了 Codex 8799 的本機 D1(蓋掉它的病例鍵);
   已從 `clinical_kv_history_chunks` 把原值逐字寫回(revision 4,15,860 字元相同)。開伺服器前先查 port 有沒有人用,關程序只關自己的。
4. app 裡的原生 `confirm()` 自動化點不到,要 Ting 自己按。
5. Ting 給病例+時間時,要另外產「日期 + HH:MM 代號」的診前排程給她貼上。
6. 回覆 Ting 一律繁體中文。

## Codex UIUX acceleration 04 candidate

Independent worktree and branch codex/rectification03-candidate preserve c517 ownership. Product commits 0b27b3df, 2d4dfa2e and b0acfa80 are reviewable individually. See [delivery](CODEX_UIUX_ACCELERATION_04.md), [Claude packet](CLAUDE_INTEGRATION_PACKET_04.md) and [AG-B packet](AGB_VERIFICATION_PACKET_04.md). STATE-01 and app.js proposals need Claude. Main and formal deployment were not changed.
## Codex rectification 02 accessibility checkpoint

A11Y-03/04 implementation and measured limits are in [the checkpoint](CODEX_PRODUCT_RECTIFICATION_02.md). Six browser DOM/style cells passed; original AG acceptance is blocked during fixture initialization. No clinical data or storage changes. Claude retains formal integration ownership.

## Codex ownership request — STATE-01 / app.js

Ting asked Codex to coordinate ownership before applying the remaining UI changes. Candidate codex/rectification03-candidate requests a bounded app.js edit window for goToSectionAndFlashCard and the DailyMed/reconciliation/timeline display strings in proposals/UIUX04-shared-app.patch. No draft, logout, mirror, medical interpretation or storage functions are requested. Automatic approval review rejected direct application because ownership remains unconfirmed. Patch remains un-applied. Claude should record acceptance or alternate implementation here.

STATE-01 can use existing AcuTingDraftVault.idle() and report() at the router boundary, retaining the editor if the queued draft is not safely saved. The planned adapter uses existing form input events, with no new vault implementation or schema; the existing handler can create a draft even for an untouched form. Claude is asked to confirm this boundary and the desired plain-mode behavior before integration.

Codex checkpoint 05 now has a reviewable STATE-01 prototype using existing idle()/report(), with eight case/SOAP success/failure cells and zero clinical service writes. It is not applied to router.js. App.js also remains unmodified. See [ownership and prototype details](CLAUDE_UI_OWNERSHIP_AND_STATE01_05.md). Implemented keyboard fix c04e5b92 has 8 real-trigger keyboard/mobile cells and 32 zoom/scroll cells. Please explicitly confirm the bounded app.js edit window and route/vault boundary before either shared patch is applied.
