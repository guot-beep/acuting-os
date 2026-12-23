# 病人衛教介面契約(P08 / R4)— Antigravity 與 Codex 共用

> **狀態:架構裁定(Claude,2026-12-22,SOL-ANTI-20261221-R4)。REVIEW_ONLY,Production Authorization = NOT_GRANTED。**
> 醫學內容由 SOL 與 Ting 核准;架構通過不等於內容核准。DECISIONS D41 待 Ting 核准。
> 可執行版:`scripts/patient-education-contract.js`(純函式,沒有接到任何畫面);測試 `scripts/test-patient-education-contract.js`。
> 不另建病例系統:病人資料只掛在現有病例 / SOAP / AVS v3 上。

## 1. 資料放哪裡

| 東西 | 位置 | 誰寫 |
|---|---|---|
| 衛教模組 `edu.*`(零病人資料) | 現在:`data/staging/package08_r4/`。正式集合預留 `data/patient_education/modules.json`(key `records`) | Antigravity → 閘門 → Claude 落庫 |
| 這次就診選了哪些(P08 Schema 2) | `soap.avsSnapshots[]` 的草稿與定稿,不另開紀錄表 | 醫師在 checkout |
| 下次追蹤(P08 Schema 3) | 下一次 SOAP 既有欄位:`ifIneffectivePlan`、`adverseEvents`、`outcomeMetrics`、`prePostScores` | 醫師 |
| 臨床狀態、功能、語言、飲食(§4) | 病例的 additive 欄位,**尚未實作** | 醫師 / 病人自述 |

正式集合**現在不登記**進 `scripts/lib/knowledge-collections.js`,等第一批內容過 SOL 與 Ting 才一起開檔。之前用
`node scripts/patient-education-contract.js check <檔>` 自檢,不需要 `knowledge-ingest check`。

## 2. 模組格式

`id`(`edu.<topic>`)、`title_en/zh`、`review_status: "draft"`、`auto_selectable: false`、`external_image: "never" | "allowed"`、
`trigger_refs[]`、`actions[]`、`defined_red_flags[]`、`contraindications[]`、`stop_conditions[]`、`teach_back_en/zh`、`sources[]`。

- `actions[]`:`{ action_id, domain, evidence_layer, requires[], target_site?, instruction_en, instruction_zh }`。
  `action_id` 以模組 id 開頭;一條 action 只屬於一個 domain(冷敷和按壓要拆成兩條)。
- `defined_red_flags[]`:`{ tier, text_en, text_zh }`,tier 只有 `emergency / same_day / routine_follow_up`。
  對應紅旗正典:`emergency_referral → emergency`、`urgent_referral → same_day`、`routine_referral → routine_follow_up`。
  正典裡 40 條沒有 tier 的 legacy 紅旗 = 未分級,不准猜。
- `contraindications[]`、`stop_conditions[]`:`{ text_en, text_zh }`。
- 冷熱敷一定要有 `target_site`,`requires` 要有 `functional.thermalSensation`;自我按壓的 `requires` 要有 `safety.pregnancy`。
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
`state`:`known_present / known_absent / history / not_applicable / unknown`。算法就是 `resolveClinicalState()`:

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

### 三個欄位的最小格式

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

## 6. 外部 AI 插圖:資料最小化

- **只做 Mode A**:外部 AI 只畫**沒有字的插圖**,文字由 app 自己排版。Mode B(整張海報丟給 ChatGPT / Gemini)**不開**,要開另由 Ting 裁定。
- 用**允許清單**,不用「去識別化」:`buildIllustrationPrompt()` 只收模組、版型、最多 3 個**審過的**食物物件、評估日、紅旗結果。
  病例、SOAP、備註、年齡、日期、診斷、用藥、宗教、語言,多傳一個 key 就拒絕。沒有自由輸入框。
- 模組要已核准、未過複審日、紅旗關卡開著,而且 `external_image: "allowed"`。
  涉及自傷、飲食失調、癌症、懷孕流產、性傳染病的模組一律 `never`。
- 由醫師自己複製貼出,app 不自動送、不存外部對話連結。插圖回來要人工看過才用。

## 7. 誰做什麼

| 誰 | 做 | 不做 |
|---|---|---|
| Antigravity | P08 Rev 8(§3 四個洞);R4 15 個主題照 §2 重交;`check` 要 PASS | 不改 `data/**` 正式檔、`js/**`、`scripts/**`;不自填核准 |
| Codex | 等 D41 核准後:checkout 選衛教、四種版型、狀態帳表單。判定照抄可執行版 | 現在不接 production;不寫第二套規則;不改 AVS 定稿不可變的規則 |
| Claude | 病例欄位的資料層、集合登記、落庫 | 不核准醫學內容 |
| SOL | P0 七條安全內容、每個模組的醫學審核 | — |
| Ting | D41、正式開放、Mode B | — |
