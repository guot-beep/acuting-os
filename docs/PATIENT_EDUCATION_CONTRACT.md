# 病人衛教介面契約(P08 / R4)— Antigravity 與 Codex 共用

> **狀態:架構裁定(Claude,2026-12-22,SOL-ANTI-20261221-R4 與 Rev 2 的 C-R4-01~05)。REVIEW_ONLY,Production Authorization = NOT_GRANTED。**
> 醫學內容由 SOL 與 Ting 核准;架構通過不等於內容核准。DECISIONS D41 已由 Ting 核准(2026-12-24,只含架構)。
> 內容已核准 4 個(中英文)。運動後痠痛:SOL、臨床安全、Ting 都核准,紀錄 `data/ingest/approvals/package08_r4_education__3_20261225.json`。下背痛、頭痛與偏頭痛、經痛:Ting 直接核准,**SOL 與臨床安全沒有審過**;紀錄 `data/ingest/approvals/package08_r4_education__1_20261224.json`。這是單次決定,其餘照 §1 第 2 點。
> 可執行版:`js/patient-education-contract.js`(判定,結帳畫面載入)與 `scripts/patient-education-contract.js`(模組檢查、核准檢查、外部 AI,正式站不載入);測試 `scripts/test-patient-education-contract.js`。
> 不另建病例系統:病人資料只掛在現有病例 / SOAP / AVS v3 上。

## 1. 資料放哪裡

| 東西 | 位置 | 誰寫 |
|---|---|---|
| 衛教模組 `edu.*`(零病人資料) | 已核准:`data/patient_education/modules.json`(key `records`)。待審:`data/staging/package08/r4/`(R4 是 P08 的子包,同一條分支) | Antigravity → 閘門 → Claude 落庫 |
| 這次就診選了哪些(P08 Schema 2) | `soap.avsSnapshots[]` 的草稿與定稿,不另開紀錄表 | 醫師在 checkout |
| 下次追蹤(P08 Schema 3) | 下一次 SOAP 既有欄位:`ifIneffectivePlan`、`adverseEvents`、`outcomeMetrics`、`prePostScores` | 醫師 |
| 臨床狀態、功能、語言、飲食(§4) | 病例的 additive 欄位(存檔層已接,`scripts/test-education-data-layer.js`;**還沒有畫面會寫**) | 醫師 / 病人自述 |

交件前用 `node scripts/patient-education-contract.js check <檔>` 自檢;正式集合用 `… landed`(內容指紋要跟核准紀錄相同,改一個字就要重新核准)。
第 1–4 點已於 2026-12-24 接好;第 5 點的差異與 Ting 2026-12-25 的裁定,列在第一份核准紀錄的 `less_urgent_than_red_flag_registry`:

1. 開 `data/patient_education/modules.json`(`{ "records": [] }`),登記 `patient_education: { file, key: "records", prefixes: ["edu."] }`。
2. **把 `patient_education` 加進 `SAFETY_COLLECTIONS`**:整筆都要 SOL + 臨床安全兩個核准。不能靠欄名判斷:現行安全欄名規則
   抓不到 `stop_conditions`、`actions`、`requires`、`translations`,不加這條就等於繞過核准。
3. `knowledge-ingest check` 對 `edu.*` 另外呼叫 `checkModule()`;欄位白名單就是 §2 這張表。
4. 關聯登記 `edge.patient_education_triggers`(`edu.*.trigger_refs → cond / sym / pattern / tdis`,語意「可考慮」,不是等同);反向一律衍生,不手填。
5. 病人版的急症句跟紅旗正典(`rf.*`)互相矛盾時,以正典為準。

## 2. 模組格式

`id`(`edu.<topic>`)、`title_en/zh`、`review_status: "draft"`、`auto_selectable: false`、`external_image: "never" | "allowed"`、
`trigger_refs[]`、`actions[]`、`defined_red_flags[]`、`contraindications[]`、`stop_conditions[]`、`teach_back_en/zh`、`sources[]`。

- `actions[]`:`{ action_id, domain, evidence_layer, evidence_status, source_ids[], requires[], target_site?, instruction_en, instruction_zh }`。
  `evidence_status`:`source_verified` / `source_pending`;待查的不能進病人輸出。`source_ids` 指到模組的 `sources[].id`。
  `action_id` 以模組 id 開頭;一條 action 只屬於一個 domain(冷敷和按壓要拆成兩條)。
- `defined_red_flags[]`:`{ tier, text_en, text_zh }`,tier 只有 `emergency / same_day / routine_follow_up`。
  對應紅旗正典:`emergency_referral → emergency`、`urgent_referral → same_day`、`routine_referral → routine_follow_up`。
  正典裡 40 條沒有 tier 的 legacy 紅旗 = 未分級,不准猜。
- `contraindications[]`、`stop_conditions[]`:`{ text_en, text_zh }`。
- 冷熱敷一定要有 `target_site`,`requires` 要有 `functional.thermalSensation`;自我按壓的 `requires` 要有 `safety.pregnancy`。
- 三種狀態分開記,不互相代替:**來源**看 `evidence_status`,**臨床審核**看 `review_status`(只有 Claude 依核准紀錄改成 `approved`,並填 `review_due_at`),
  **翻譯**看 `translations.<語言>.status`。`auto_selectable` 固定 `false`:本期一律由醫師選。
- **8 個語言**:`en`、`zh-Hant` 是本文(`_en` / `_zh`)。`zh-Hans`、`ko`、`ru`、`ja`、`es`、`vi` 放
  `translations.<語言> = { status, source_hash, strings, reviewed_by?, reviewed_at? }`。交件時只能是 AI 草稿;沒有合格譯者審過就不能給病人。
  `source_hash` 是英文本文的指紋,英文一改,舊翻譯自動失效。缺翻譯就擋下並說原因,**不默默改印英文**。
- 病人看得到的文字不准有內部代碼。最多 3 條 action,安全句不算在內(沿用 P08 Rev 7)。

## 3. 紅旗(DEC_05 裁定:有條件通過)

P08 Rev 7 的「急症缺 id 仍算急症、不捏造 id、擋生活衛教、要人工確認」**通過**。實測有四個洞,Rev 8 要補:

| 輸入 | Rev 7 實際結果 | 裁定 |
|---|---|---|
| 有 `red_flag_id`,等級缺漏或不認得 | 擋衛教,但不要求人工確認 | `unclassified`,擋衛教 + 人工確認 |
| 等級寫成 `Emergency`(大小寫) | 不當急症 | 先轉小寫,當急症 |
| 紅旗是字串、`null`、或單一物件而非陣列 | 擋衛教,但不要求人工確認;物件裡的急症讀不到 | 人工確認;物件裡的等級照讀 |
| 整個欄位沒給 | **照常發衛教** | 「沒問」≠「沒有」。要明寫 `status: "done"` 才放行 |

輸入格式改成 `{ status: "done" | "not_done", flags: [] }`。人工確認 = 畫面停下來請醫師當場判斷,不是自動叫病人打 911。

## 4. 臨床狀態(現在、過去、不知道、解除)

一本帳,append-only:`case.clinicalStates[]` = `{ key, state, asOf, visitId, source: "recorded", confirmedBy?, reason? }`。
`state`:`known_present`(confirmed)/ `known_absent`(denied)/ `unknown`,另有 `history` 與 `not_applicable`。沒記錄 = `unknown`,絕不當成「沒有」。算法就是 `resolveClinicalState()`:

1. 看 `asOf` 日期,不看陣列順序,也不看病例的 `updatedAt`。
2. 「有」要變成其他狀態,必須有**確認人與理由**;沒有就繼續算「有」。沒再提到 ≠ 解除。
3. 過期只會削弱「沒有」,不會削弱「有」。懷孕、正在大量出血這兩項,「沒有」只在當次就診有效,下次沒問就回到 `unknown`。
4. 同一天互相矛盾:其中有「有」就算「有」,否則 `unknown`。
5. `known_present`、`history`、`unknown` 都擋住需要它的那一條 action;醫師可以看過後手動放行(寫理由),程式不能。
6. 舊的 `safetyFlags` 自由文字不自動轉進來:沒有日期,一律當 `unknown`,請醫師確認一次。
7. 用藥看 `agentExposures`(D17 §5):`current / prn` = 有,`unknown` = 不知道,只有 `stopped` 才是停用。過敏看 `allergyStatus`,空白與 `unknown` 都是不知道。

### 八個 safety token 的裁定(收 4、改用既有 3、改放功能欄 1)

| 提案 | 性質 | 裁定 |
|---|---|---|
| `peripheral_neuropathy` | 疾病 | **不收**。用 `cond.peripheral_neuropathy`、`cond.diabetic_neuropathy`、`cond.cipn`,加上部位溫覺 |
| `peripheral_arterial_disease` | 疾病 | **不收**。用 `cond.peripheral_arterial_disease` |
| `eating_disorder_history` | 病史 | **不收**。用 `cond.eating_disorder`,`history` 也會擋 |
| `fall_risk` | 功能限制 | **不收**。放 `functionalStatus.fallRisk` |
| `active_heavy_bleeding` | 當下安全狀態 | **收** `safety.active_heavy_bleeding`,每次就診重問。不等於 `safety.bleeding_tendency` |
| `post_exertional_malaise` | 醫師篩檢結果 | **收** `safety.post_exertional_malaise`。不從 `sym.fatigue` 或 `cond.chronic_fatigue` 推 |
| `hormone_sensitive_malignancy` | 疾病 + 治療禁忌 | **收** `safety.hormone_sensitive_malignancy`,醫師填,不從 `cond.breast_cancer` 推;`history` 也算 |
| `ckd_potassium_restriction` | 醫囑 | **收,改名** `safety.potassium_restriction_ordered`:有醫師或營養師的限鉀指示才是「有」,不從 CKD、ACEi、ARB 推 |

這些 token 還**沒有**加進 `js/avs.js`;加的時候 AVS 建議庫驗證器要同一批改。

### 三個欄位的最小格式(存檔層已實作)

查過病例現有欄位:沒有功能狀態、語言、飲食的結構化欄位,只有自由文字 `lifestyle`,所以確實要新增。`handoutPreference.language` 就是 P09 說的
`patient_preferred_language`,只留這一個,不開第二個。

| 欄位 | 內容 | 拿掉的 |
|---|---|---|
| `functionalStatus` | `mobilitySupport`: independent / assisted / seated_only / unknown · `visionFormat`: standard / large_print / unknown · `handDexterity`: intact / limited / unknown · `fallRisk`: present / absent / unknown · `thermalSensation[]`: `{ site, state: intact / impaired / unknown, asOf }` | 臥床等級、烹飪與照顧者。PEM 與血鉀放臨床狀態帳 |
| `handoutPreference` | `language`: en / zh-Hant / bilingual / 其他 BCP-47 · `interpreterNeeded`: yes / no / unknown | 只收病人自述,**不從族裔、姓名、外觀推**;跟畫面顯示語言分開 |
| `foodPreference` | `rules[]`:vegetarian / vegan / no_pork / no_beef / halal / kosher / other · `cuisines[]`:自述 | 不記宗教或國籍,只記飲食規則。過敏留在 `allergies` |

三個都是「人」的欄位。實作時 `normalizeClinicalCase` 白名單、病例表單、`PATIENT_FIELDS`、SQLite 對照表與投影、匯出往返測試**必須同一批改**,
少一個就會在存檔時靜默消失。沒做完之前不准寫入病例。

## 5. D39:AI 分析不能觸發

- 觸發只讀 SOAP 的四個結構化連結欄:`tcmPatternSelections`、`westernConditionLinks`、`easternDiseaseLinks`、`symptomLinks`。
- 不讀學習層 `acuting-case-learning-v1`、不讀自由文字。帶非 `recorded` 來源的項目丟掉。
- 觸發只產生**候選**,永遠要醫師勾選。衛教結果不寫回 SOAP 辨證欄,也不寫回學習層。
- 診斷只用來挑建議,不印給病人(沿用 AVS v3)。

## 6. 外部 AI:兩種模式

共同規則:用**允許清單**,不用「去識別化」。兩個函式都收不到病例:多傳一個 key 就拒絕。病例、SOAP、年齡、日期、診斷、用藥、宗教一律不進 prompt。
模組要已核准、未過複審日、紅旗關卡開著、`external_image: "allowed"`。涉及自傷、飲食失調、癌症、懷孕流產、性傳染病的模組一律 `never`。
由醫師自己複製貼出,app 不自動送,也不存外部對話連結。

| | Mode A(預設) | Mode B(受控輔助) |
|---|---|---|
| 函式 | `buildIllustrationPrompt()` | `buildPosterDraftPrompt()` |
| 外部 AI 做什麼 | 只畫**沒有字的插圖**,文字由 app 排版 | 畫整張海報**草稿** |
| 送出去的內容 | 審過的場景句、最多 3 個審過的食物 | 審過的模組原文,逐字鎖定,含全部安全句 |
| 額外條件 | — | 醫師已確認;1–3 條 action,只能傳 id;最多 2 個語言,每個都要審過;每條來源已核實 |
| 給病人之前 | 看過插圖 | R4 P2 的六點人工檢查全過 |
| 開關 | 隨畫面上線 | **預設關**,Ting 另外打開 |

提醒:Mode B 會讓外部公司看到「這個主題的衛教」。內容沒有病人資料,但貼在哪個帳號、對話裡還有什麼,app 管不到。

## 7. 畫面與資料介面

**2026-12-28 上線**(Ting「做進正式網站」):結帳視窗第 7 段,`js/patient-education-checkout.js`。同時核准:病歷沒連診斷時醫師可以自己挑主題(§5 的候選照舊,自己挑的不寫進病歷);步驟 1、2 的回答先不存進病例。過了 `review_due_at` 就不新發(`isCurrent()`),舊定稿照 `contentHash()` 重印。插圖(步驟 7)與口袋卡沒有上線。

**不可以做**:改 `js/avs.js` 定稿規則、寫第二套判定。

| 步驟 | 畫面 | 呼叫 | 規則 |
|---|---|---|---|
| 1 最新病情 | checkout 帶出目前狀態 | `resolveClinicalState()`、`resolveThermalSensation()`;每條 `requires` 一律問 `resolveRequirement()` | 「不知道」要顯示成「還沒問」,不能留白或顯示成「沒有」 |
| 2 急症攔截 | 在所有衛教之前 | `assessRedFlags()` | 急症或當日就醫:不顯示生活衛教與外部 AI 按鈕。`manualConfirmationRequired`:停下來請醫師判斷 |
| 3 候選建議 | 依結構化連結列出 | `collectTriggers()` | 只列候選,不預先勾選;不讀學習層 |
| 4 選擇與編輯 | 醫師選 0–3 條 | `requires` 逐條對步驟 1 | 被擋的要顯示原因;醫師放行要寫理由。改過的文字標「醫師修改」,**不能進 Mode B**,翻譯也失效 |
| 5 語言 | 單語或雙語 | `localeDeliverable()` | 語言看 `handoutPreference`,跟畫面語言無關;沒審過的語言顯示原因,不替換 |
| 6 輸出 | 手機、A4、大字、口袋卡 | 同一份內容 | 雙語:手機上下、A4 左右、大字上下且每頁最多 2 條、口袋卡建議單語。安全句不可截斷或縮小 |
| 7 插圖 | Mode A 按鈕;Mode B 預設不出現 | §6 兩個函式 | — |
| 8 定稿 | 存 `soap.avsSnapshots[]` | 既有 AVS v3 流程 | 另存 `education: { moduleId, moduleHash, actionIds, locales, layout, overrides[] }`(`moduleHash` = `contentHash()`,中英文任一改過就不能重印);這些代碼只存不印。定稿後不可變 |

## 8. 跟 P09、P10、P11 的關係

| 包 | 接點 | 不重做 |
|---|---|---|
| P09 語言 | 衛教語言跟畫面語言分開(LOC_P0_01),同一個欄位 | 不另做一套翻譯架構 |
| P10 圖譜 | §1 第 4 點那條關聯;反向連結自動產生 | 不在病症卡上手填衛教連結 |
| P11 CEE | 沒有資料相依。針刺急症與 CNT 是給執業者看的,不進病人衛教 | 不把考試標記寫進 `edu.*` |

## 9. 誰做什麼

| 誰 | 做 | 不做 |
|---|---|---|
| Antigravity | P08 Rev 8(§3 四個洞);R4 15 個主題照 §2 重交;`check` 要 PASS | 不改 `data/**` 正式檔、`js/**`、`scripts/**`;不自填核准 |
| Claude | 病例欄位的資料層、集合登記、落庫 | 不核准醫學內容 |
| SOL | P0 七條安全內容、每個模組的醫學審核 | — |
| Ting | 每個主題的核准、Mode B 開關(D41 架構 2026-12-24 核准;結帳畫面 2026-12-28 上線) | — |
