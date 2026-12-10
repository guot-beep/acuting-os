# AcuTing OS 臨床病例匯入標準

適用於新病例及新增就診交接。依 [D39 病例資料契約](CLINICAL_RECORD_CONTRACT.md) 區分來源，用 `acuting-visit-handoff-v1` 和既有就診交接預覽。參照 `js/visit-handoff.js`、`app.js` 的 `normalizeSoapNote`／`renderHandoffPanel`／`applyHandoffFromPanel`、`scripts/validate-visit-handoff.js` 與 `data/clinical_cases/localstorage_sqlite_mapping.json`。正式內容、身份核定與醫療判斷由 Ting 核對。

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
