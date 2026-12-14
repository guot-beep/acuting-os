# AcuTing OS 臨床病例匯入標準

適用於新病例及新增就診交接。依 [D39 病例資料契約](CLINICAL_RECORD_CONTRACT.md) 區分來源，用 `acuting-visit-handoff-v1` 和既有就診交接預覽。參照 `js/visit-handoff.js`、`app.js` 的 `normalizeSoapNote`／`renderHandoffPanel`／`applyHandoffFromPanel`、`scripts/validate-visit-handoff.js` 與 `data/clinical_cases/localstorage_sqlite_mapping.json`。正式內容、身份核定與醫療判斷由 Ting 核對。

> 2026-12-14 更新：簽名病歷的整理與交接檔改由 Claude 做，ChatGPT 的工作與 End Shift 格式見 [AI_TEAM_HANDOFF「2026-12-14 給 ChatGPT」](AI_TEAM_HANDOFF.md)。

## 產出與確認

1. **原始紀錄**。保留原始文字、記錄時間與來源。先區分診前病人自述、診中觀察與診後補記。只在私有工作區處理可識別資料。
2. **逐案解讀**。ChatGPT 先整理主訴、日期、左右側、Provider、原記診斷、證候、實際治療、藥物、安全資訊與反應。標出歧義與待確認欄位。等 Ting 說「Claude 輸入病例檔案」，再整理當天批次。
3. **結構化草案**。每個 `items` 項目提供唯一穩定的 `ref`、核對過的 `patientCode`、`note`。現有標註專用項目用 `labels` 取代 `note`。來源尚未核對的資訊保留原文與待確認敘述。
4. **驗證**。確認永久病例 ID、病人代號與實際病例關係。對照正式現存就診日期、時間、Provider 及同日是否已有紀錄。核對配穴、左右側、方藥用量與單位。不確定的配對交給人確認。
5. **匯入預覽**。打開「病例 → 更多 → 匯入就診交接」。檢查新增病例、追加 SOAP、重複／同日、待確認身分、無日期、資料欄位與安全旗標。展開交接檔原始欄位和預覽寫入項對照。多候選病例時核對下拉欄的目標。
6. **確認並匯入**。私人資料依現有流程先匯出備份。去掉所有未確認項目，再使用既有的確認寫入。回到病例和 SOAP 按實際日期驗證新增結果，確認既有 SOAP 仍在。僅對照後回報筆數與狀態。

## 資料放置原則

| 項目 | 現有欄位／來源 | 核對重點 |
|---|---|---|
| 身份 | `case.id`、`patientCode`、`displayCode`、`formerPatientCodes` | PTM、PTB 或活動流水號須按既有規格。新病人的永久編號由系統建立。只在現有病人明確對應時追加。 |
| 就診 | `note.visitDate`、原記日期、`referralOrSupervisorQuestion` 的 Provider 前綴 | 核對年月日、時段、場域、Provider；未確認日期保留空值並在預覽核對。時間缺結構欄位時保留在來源文字。 |
| 症狀及檢查 | `subjective`、`objective`、`examFindings`、已存在的舌、脈、生命徵象欄 | 留存左右側、量測方式、數字和單位；觸診、ROM、舌形、舌下所見若沒有可靠分欄，保留於客觀原文。 |
| 診斷 | `assessment`、`tcmPattern`、現有病名／證型連結 | 醫師確認的診斷保留來源。既有 `differentialConsidered` 保留 Ting 原記。新增 AI 推理依 D39 學習層處理。 |
| 針灸 | `pointsUsed`、`acupointLinks`、既有針刺參數 | 保留原 Set 順序、左右側、操作、電針配對、留針、反應。未證實的手法保留於 `plan`／原始建議，與實作紀錄分開。 |
| 方藥 | `formulaHerbs`、核實的 `formulaLinks`／`herbLinks` | 保留原方、組成、量與單位、頻率、日期、歷史方／本次開立、現用／未知。未確定是否開立照原文標註，供現有 `unconfirmedRx` 判準辨識。 |
| 藥物與安全 | 現有用藥、暴露及旗標欄位 | 區分病人本人、家族史及否定陳述，保留來源日期。過敏、用藥清單空白須人工查證。 |
| 變化與學習 | `outcomes`、`outcomeMetrics`、`prePostScores`、`reflection`、督導／轉介欄位 | 原記 0 是量測值，空字串是未量。本次反應有部位及前後值；保留督導回饋、轉介決定與學生反思來源。 |

## 目前匯入器的邊界

- 同一 `ref` 重送依既有規則辨識，既有病例同日 SOAP 預設不勾選。同一病人有多個病例時，現行預覽會建議一個目標。請確認正確病例再寫入。補病例欄位限現有空白並可取消。
- 預覽顯示來源檔欄位、規劃動作、校驗訊息。完整跨欄矛盾與未連卡逐欄比較還需獨立規劃。既有 Auto-link 回補是另一個需獨立預覽的操作。
- D39 已定義現有欄位的日期、Provider、Set 與來源分層。正式學習層、交接檔的 `learning` 與未知欄位驗證仍待 Phase C。結構調整先用虛構案例驗證匯入、匯出與回復，舊病例清理走獨立逐欄預覽。

## D39 病例撰寫與上線介面對照

適用於正式 UI 提交 [`ef2183fd`](https://github.com/guot-beep/acuting-os/commit/ef2183fdc8cd98b9acce868875979e87ac0d4ea0)；PreShift、Cases、Patients 共用 `js/clinical-brief-ui.js`。新病例先把以下項目寫在對應的正本欄位。中英對照放在審閱稿中，臨床原文照錄。來源只提供單一語言時，另一語言標為待補。

| 畫面區域 | 病例怎麼寫 |
|---|---|
| 就診來源 | `visitDate` 填實際就診日 `YYYY-MM-DD`。既有 SOAP 無獨立 Provider 欄位，照現行交接格式在 `referralOrSupervisorQuestion` 另起一行寫 `Provider: <原記姓名>`，其後再放督導問題。有已核對的就診時間或地點時保留於原始來源。 |
| 中醫診斷 | `tcmPattern` 保留醫師原始辨證。病例層若已有核對的 `easternDiseases`／`tcmPatterns` 則各自保留。醫師明記的證型才建立 `tcmPatternSelections`。主、兼證及本標只按原文標註。 |
| 治療思路 | 醫師原記治則放 `treatmentPrinciple`；醫師明記的病機放 `pathomechanism`。將尚未施作的計畫留在 `plan`，醫囑放 `advice`。配穴或方藥理由保留記錄者、所屬就診與日期。 |
| 西醫診斷 | 已有且已確認的病例診斷保留在 `westernConditions`。當次評估原句留在 `assessment`，就診的診斷卡連結使用現有的 `westernConditionLinks`。鑑別、問題或單一陽性檢查維持原本的來源和確定度。 |
| 實際針灸 | 在 `pointsUsed` 依實際順序寫 `Set 1:`、`Set 2:` 等原有組別，一行一穴，留針時間只在有紀錄時寫於 Set 標題。明記側別才用 `(L)`／`(R)`／`(B)`。董氏編號、耳穴、阿是、影像取穴及未能對應的用穴寫法照錄。操作與電針參數留在 `technique`、`modalities` 等現有臨床欄位。 |
| 實際方藥 | `formulaHerbs` 留存處方原文、用量與單位，只寫有記錄的值。開立不明時加 `not confirmed as issued`，保留原文、不當成已開立處方或目前用藥。 |
| AI、督導、學生與待確認 | 學習稿按 D39 標記 `ai_learning`、`preceptor_teaching`、`student_observation`、`knowledge_reference`、`verification_needed`。AI 治則和病機分別用 `tcm.principle`、`tcm.pathogenesis`，逐組學習解析用 `acu.set` 與原組號，西醫鑑別用 `bio.differential`。督導教學保留 `by`、`date`，`mode` 用 `quote` 或 `paraphrase`。Phase C 往返驗證前，放在私人 `Clinical_Master.md` 的 `REVIEW_ONLY`，v1 匯入檔維持紀錄層。 |

確認用穴格式的虛構語法範例（僅示範欄位，非臨床建議）：

```text
Set 1: 10 mins
LI-4 / 合谷 (L)
Set 2: Duration not documented
22.05 / 靈骨
耳穴原記位置（示意）
```

舊病例若分組只寫在 `technique`，整理預覽同時列原值和建議的 `pointsUsed`。兩欄用穴不一致、學生觀察混入實作、日期／Provider 不明、方藥缺單位或開立狀態時逐項列為待確認，保留原值。Ting 核准指定批次後，再依 D39 流程處理與回讀。

測試只使用虛構素材。執行 `node scripts/validate-visit-handoff.js`、`node scripts/validate-clinical-contract-freeze.js`、`node scripts/validate-auto-link.js`。

## Claude 的實際登入流程（Codex 照做）

Ting 給已簽名的病歷（或 ChatGPT 交接包），要寫進線上病例時，照下面做。這是登入病例視窗 2026-12-04～12-09 實際跑過的流程。
**Ting 2026-12-09 定：新的一批先給她配對與差異預覽，她核准該批才寫入。**

### 架構

```text
簽名病歷（Ting 貼上）
  → 私有資料夾：交接檔 acuting-visit-handoff-v1 ＋ Import_Review.md ＋ Clinical_Master.md（REVIEW_ONLY）   ← 不進 git
  → 格式閘門 scripts/check-visit-handoff-file.js
  → 原文覆蓋比對（英文逐行對簽名病歷）
  → 線上唯讀試算（planHandoff／AcuSets.parse／linkHerbs）
  → 配對與差異預覽 → Ting 核准該批
  → 匯出備份 → 病例 → ⋯ 更多 → 匯入就診交接 → Ting 按確定
  → 重新載入回讀 → 開卡片讀 → 逐項數字回報
```

- 病例正本在 Cloudflare D1，網址就是線上站，用通行碼登入。
- AI 只透過 Ting 已登入的瀏覽器分頁操作。不繞過匯入器直接寫 D1。
- 寫入一律由 Ting 在確認框按「確定」。
- 交接檔格式：[VISIT_HANDOFF_FILE_FORMAT.md](VISIT_HANDOFF_FILE_FORMAT.md)，一份簽名病歷 = 一筆 item。

### 步驟

1. **收件。** 病歷原文、交接檔、審閱稿都放本機私有資料夾（例 `Downloads/AcuTing_Import_<日期>/`），先分三層：
   - 簽名病歷原文
   - 翻譯
   - 分析（REVIEW_ONLY）
2. **格式閘門。** `node scripts/check-visit-handoff-file.js <檔案>` 要 PASS。
   - 擋：ref 含姓名、CPT、Provider／Source 行留在 S、譯者評語、單行欄位換行、陣列項目含逗號、未知欄位、`learning`、完整生日、電話與 email。
   - 真值表：`node scripts/test-check-visit-handoff-file.js`（44 項）。
3. **原文覆蓋。** 兩個方向都要比：
   - 交接檔每一行英文都要在簽名病歷裡找得到（空白正規化後做子字串比對）。
   - 簽名病歷每個片段都要收進交接檔，缺漏 0。
   - ChatGPT 會改寫英文，這一步抓得到。拿不到原文的批次，在預覽寫明「未對原文」。
4. **身分核對**（線上唯讀）。核對這四件事：
   - `patientCode` 存在
   - 顯示代號相符
   - 同日沒有 SOAP
   - `soap.handoff.<ref>` 還不存在

   對不到人就擱著，回報原因，**不猜代號、不建新病人**。
5. **試算**（線上唯讀，在 Ting 已登入的分頁）：

   ```js
   const H = AcuTingVisitHandoff, doc = H.parseHandoff(text);
   const plan = H.planHandoff(clinicalCases, doc.items, { "<新病人 ref>": { code: "<顯示代號>", createNew: true } });
   const X = autoLinkIndexes();                                            // app.js 同一份穴位／方藥索引
   AcuTingAcuSets.parse(note.pointsUsed, { index: X.pIdx, autoLink: X.A }); // 不給 index，全部會變 descriptive
   X.A.linkHerbs(note.formulaHerbs, X.hIdx);                               // 有 not confirmed as issued 就 skipped
   ```

   - 檔案用頁面上暫時加的 `<input type=file>` 讀進去，不要把病歷貼進程式碼。
   - 上傳前在 `#importCasesFile` 掛 capture listener 擋掉，免得誤觸一般「匯入病例」（那條路以 id 合併，會覆蓋）。
6. **配對與差異預覽**（私有檔，給 Ting）。內容：
   - 配對表：每筆的目標病人、同日、重複 ref、試算結果。
   - 和來源檔的差異：搬欄位、拿掉評語、改 ref，逐條列。
   - 每筆的 Set 數與對到卡的數目。
   - 要她決定的事。
   - 待核清單。
   - 匯入後預期的病人數與 SOAP 數。
7. **寫入**（她核准後）。
   - 路徑：病例 → ⋯ 更多 → 匯入就診交接（只加新 SOAP）。
   - 依序按「1. 先匯出備份」→「2. 寫入 N 筆」→ Ting 按確定。
   - 不用一般「匯入病例」。
8. **回讀。** 重新載入，從 D1 讀，比對：
   - 病人數、SOAP 數
   - 每筆 19 個 note 欄位和交接檔逐字相同
   - Set 數、方藥、日期
   - 其他病例 0 變動：寫入前先記 hash。
9. **開卡片讀。** Cases 與 PreShift 各開一次。殘留評語、CPT、假中文、看不見的英文，只有眼睛抓得到。
10. **回報。** 逐項列數字，例「SOAP 104 → 107、用穴 8/10 對到卡」；另列未匯的列與原因、待核清單放在哪。不寫「完成」。

### 修改已在系統裡的 SOAP（只在 Ting 核准指定欄位之後）

1. 做 apply 檔：每個欄位的新值，加上「現在應該是的值」。
2. 現值不符就停。符合就留快照，`exportClinicalCases()` 匯出備份。
3. 用 app 自己的表單存：
   - SOAP：`selectedCaseId = c.id; openSoapEditor(note)` → 設 `soapForm.elements[k].value` → `soapForm.requestSubmit()`。
   - 病例欄位：`openCaseEditor(c)` → `caseForm.requestSubmit()`。
4. 前後逐欄比對：只有指定欄位和 `updatedAt` 會變（autolink 可能多出 `acupointLinks`）。
5. 重新載入，比 hash。

### 紅線

- 病人代號、姓名、主訴、病歷內容不進 git、commit 訊息、PROJECT_LOG、測試（repo 公開）。測試只用虛構病人（`PTM-ZZ0001` 這類）。
- 不覆蓋既有 SOAP，不批次改舊病例，不搬既有欄位內容。要改走逐欄預覽，Ting 核准後才動。
- 顯示代號與 ❤️／★／🌙 只由 Ting 決定。
- D39 學習層往返驗證通過前，交接檔不帶 `learning`、AI 證型選擇、`pathomechanism`、`reflection`、`differentialConsidered`。

### 分工

- 同一批只給一個 agent 寫入，由 Ting 指定（目前是 Claude 的登入病例視窗）。
- Codex 可以照這份做全部步驟：產交接檔、跑閘門、試算、寫預覽。寫入前一樣等 Ting 核准。
- 同 ref 重匯 0 筆、同日 SOAP 預設不勾，是匯入器的最後一道防線，不是分工方式。
- 發現匯入器或畫面的 bug：寫在 [AI_TEAM_HANDOFF.md](AI_TEAM_HANDOFF.md)，不要在登入病例的同時改程式。
