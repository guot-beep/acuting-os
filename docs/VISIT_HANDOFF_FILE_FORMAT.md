# AcuTing OS｜Visit Handoff JSON 格式（交接檔產出規格）

版本：v1.1 · 2026-12-09 · 由 Claude（負責驗證與寫入的那一端）依照 AcuTing OS 目前的匯入程式與
[D39 病例資料契約](CLINICAL_RECORD_CONTRACT.md) 整理。給產出交接檔的一方（ChatGPT、Codex、Claude）。
Ting 說「Claude 輸入病例檔案」時，`YYYY-MM-DD_Visit_Handoff.json` 照這份產出。這份是 JSON 的唯一標準；
其他輸入標準和這份不一樣的地方，以這份為準（因為匯入程式只認這些欄位）。
檔案產出後先跑格式閘門：`node scripts/check-visit-handoff-file.js <檔案>`（只印 ref 與欄位名，不印內容）。
整條登入流程見 [臨床匯入標準](ACUTING_CLINICAL_IMPORT_STANDARD.md#claude-的實際登入流程codex-照做)。

**2026-12-14 起交接檔由 Claude 產生**，ChatGPT 改做中醫思路、診前準備與跟診紀錄，格式見
[AI_TEAM_HANDOFF「2026-12-14 給 ChatGPT」](AI_TEAM_HANDOFF.md)。

**交接檔含真實病歷，永遠不進 git**（repo 是公開的）。只放在本機私有資料夾，例 `Downloads/AcuTing_Import_<日期>/`。

匯入程式的行為（你不用寫程式，但要知道它會怎麼處理你的檔案）：

- 每一筆 = **加一次就診**（append 一份 SOAP），不會刪除或覆蓋系統裡既有的 SOAP。
- 病例層級的欄位（主訴、病史、用藥、診斷……）**只補系統裡空白的欄位，不覆蓋已有內容**。
  所以既有病人如果病例資訊有變（新藥、新診斷），JSON 改不動它 —— 請列在 `Import_Review.md` 的
  「病例欄位要更新」一節，Claude 會拿給 Ting 確認後手動改。
- 同一個 `ref` 匯過一次就不會再匯；同一病例同一天已有 SOAP 會被標成「可能重複」預設不匯。
- 認不得的欄位不會出錯，但**也不會存** —— 等於內容消失。只用下面列出的欄位。

---

## 1. 外層

```json
{
  "schema": "acuting-visit-handoff-v1",
  "meta": {
    "prepared": "2026-12-09",
    "dates": "2026-12-01..2026-12-05",
    "scope": "Last signed chart of each patient on the 12/10 schedule: 2 existing, 1 new."
  },
  "items": [ ... ]
}
```

`schema` 一個字都不能錯。`meta` 用英文，不放病人姓名。

## 2. 一筆 item = 一份已簽名的病歷（一次實際就診）

| 欄位 | 規則 |
|---|---|
| `ref` | 這次就診的固定編號，重做同一份病歷時**不能變**。既有病人：`<visitDate>_<PTM-ID>`，例 `2026-12-04_PTM-ZZ0001`。新病人：`<visitDate>_NEW-<順序>`，例 `2026-12-04_NEW-1`。只用英數、`-`、`_`。**不放姓名**：ref 會變成系統裡永久的 SOAP 編號 `soap.handoff.<ref>`。 |
| `patientCode` | 既有病人：照 Ting 的病人清單填 `PTM-XXXXXX`。新病人：`""`（空字串）。**不要自己編號、不要放縮寫或顯示代號** —— 新病人的編號由系統產生，顯示代號由 Ting 在匯入畫面上決定（族群字母要問她）。 |
| `display` | 只給匯入預覽看、不存進系統：`{ "label": "<顯示代號>", "title": "<caseTitle>" }`；新病人 label 寫 `新病人 1`。**不放姓名。** |
| `note` | 這次就診的 SOAP，見第 3 節。必填。 |
| `newCase` | 新病人**必填**；既有病人選填（只會補空白欄位）。見第 4 節。 |
| `safetyFlags` | 醫療紅旗陣列，見第 5 節。沒有就 `[]`。 |

同一位病人同一批有兩次就診 → 兩筆 item（兩個 ref），日期各自照病歷。
**同一位病人同一天只能有一筆**：同一次就診有好幾段錄音或好幾份紀錄，要先合成一筆再交。
同一天兩筆的話，格式閘門會擋下。匯入器目前還會兩筆都寫入，同樣的檢查待補，見 AI_TEAM_HANDOFF「一班只匯入一次」。

## 3. `note`（這次就診）

日期一律 `YYYY-MM-DD`，取自病歷 header（`4 Fri Dec` → `2026-12-04`）。年份或日期不確定就在 `Import_Review.md` 標出來，**不要用今天的日期代替**。

| 欄位 | 放什麼 | 格式 |
|---|---|---|
| `visitDate` | 就診日期 | 單行 `YYYY-MM-DD` |
| `visitNumber` | 一律 `""`（系統不推算） | — |
| `subjective` | S：主訴、HPI（onset/frequency/cause/nature/severity/aggravation/alleviation）、系統回顧、病人自述 | 多行雙語 |
| `objective` | O：理學檢查、ROM、觸診、特殊檢查、量表 | 多行雙語 |
| `vitals` | 血壓、心跳等 | **單行**雙語 |
| `tongueBody` | 舌質＋舌形（病歷原有的分項用 ` · ` 連起來） | **單行**雙語 |
| `tongueCoating` | 舌苔 | **單行**雙語 |
| `pulse` | 脈 | **單行**雙語 |
| `tcmPattern` | 醫師在病歷上寫的證型／病名（不是你的推論） | 多行雙語 |
| `treatmentPrinciple` | 治則 | **單行**雙語 |
| `assessment` | A：病歷原文的 assessment、西醫診斷與 ICD | 多行雙語 |
| `pointsUsed` | 實際下的針，見下方格式 | 多行 |
| `technique` | 手法（平補平瀉、留針等） | **單行**雙語 |
| `modalities` | 電針、拔罐、艾灸、TDP 等，含電針參數 | **單行**雙語 |
| `formulaHerbs` | 這次開的方藥，見下方格式 | 多行 |
| `advice` | 醫囑、衛教、居家運動 | 多行雙語 |
| `outcomes` | 治療前後變化（例 `Pain 6/10 → 3/10 after treatment`）；0 和「沒記錄」要分清楚 | 多行雙語 |
| `plan` | 下次計畫、回診頻率、轉診 | 多行雙語 |
| `referralOrSupervisorQuestion` | **第一行固定**：`Provider: <醫師> · Visit type: <類型> · Location: external clinic`。第二行起才是要問 preceptor 的問題（沒有就只有第一行）。Provider、Visit type **只寫在這裡**，不要留在 `subjective`。**不加 CPT 或計費碼。** | 多行 |

`pointsUsed` 格式（一行一穴；組別照病歷順序；左右側、Ashi、看不懂的原文都照抄）：

```
Set 1: 15 mins
LI-4 / 合谷 (L)
ST-36 / 足三里 (B)
22.05 / 靈骨
Ashi points / 阿是穴 (R upper trapezius)
Set 2: 20 mins
...
```

經穴代號用 `LI-4`、`LR-3`、`BL-23`、`GV-20`、`CV-6`；董氏奇穴用編號 `22.05`；奇穴用 `M-UE-48`。
病歷只寫描述（例「hand points per image」）就照抄描述，**不要自己推成穴位**。
病歷把幾個穴寫在同一行、共用一個側別（例 `UB23, UB24, UB25 (bilateral)`）：照原樣保留一行，
因為拆開就得判斷側別適用哪幾穴；匯入預覽會照逗號拆開對卡。側別、留針時間、電針參數只寫病歷有記的。

`formulaHerbs` 格式（原劑量、原單位照抄；單位不清楚就寫 `unit not documented`，不要換算）：

```
Formula: Shu Jing Huo Xue Tang 疏經活血湯 — granules 6 g TID x 7 days
Added: Yan Hu Suo 延胡索 1 g
```

病歷這次沒開藥 → `""`。以前開過的藥不要搬進這次。
病歷的方藥欄本身就列著歷史處方（行首有日期、`For …`、`Repeat …`）或看不出這次有沒有開
（例如沒有中藥的計費紀錄）：整段照抄，第一行加
`Listed in chart, not confirmed as issued at this visit`，下一行 `病歷列出，未確認本次是否開立`。
系統讀到這句就不會把這張方連成「本診開立」（`js/auto-link.js` 的 `unconfirmedRx`）。

## 4. `newCase`（病例層級）

| 欄位 | 放什麼 | 格式 |
|---|---|---|
| `clinicSite` | 一律 `"external"`（外部合作診所） | 固定值 |
| `sex` | `"F"` / `"M"` / `"Other"` | 固定值 |
| `birthYear` | 出生年（數字，例 `1988`）。**不要放完整生日。** | 數字 |
| `caseTitle` | 英文主訴標題，`; ` 分隔，主要的放第一個。每個主訴首字大寫、其餘小寫（縮寫除外：TMJ、PTSD…），用完整寫法（Low back pain，不寫 LBP），左右側寫在前面（Left/Right/Bilateral），用 `Hx of` / `S/P`。例 `Left shoulder pain; Neck stiffness; Insomnia` | **單行**、只英文 |
| `chiefComplaint` | 主訴 | 多行雙語 |
| `historyPresent` | 現病史 | 多行雙語 |
| `pastHistory` | 過去病史、手術、家族史、影像報告（病人自述的要寫 per patient report） | 多行雙語 |
| `currentMeds` | 目前用藥（西藥、補充品），`; ` 分隔，含劑量 | **單行**雙語 |
| `allergyStatus` | `"none"` / `"has"` / `"unknown"`；病歷沒寫就 `""` | 固定值 |
| `allergies` | 過敏內容 | **單行**雙語 |
| `menstrualObHistory` | 月經／孕產史 | 多行雙語 |
| `lifestyle` | 睡眠、飲食、運動、菸酒 | 多行雙語 |
| `westernConditions` | 西醫診斷，**陣列**，一項一個，ICD 照病歷：`"Lumbar disc herniation M51.26 腰椎間盤突出"` | 陣列 |
| `easternDiseases` | 中醫病名（醫師記錄的），陣列：`"Bi syndrome 痺症"` | 陣列 |
| `tcmPatterns` | 醫師記錄的證型，陣列：`"Liver qi stagnation 肝氣鬱結"` | 陣列 |
| `onsetApprox` | 發病時間：`2026`、`2026-09`、`2026-09-15`、`unknown`、`congenital`，或「多久以前」`P3M`（3 個月）、`P2Y` | 固定格式 |
| `chronicity` | `"acute"` / `"subacute"` / `"chronic"` / `"unknown"` | 固定值 |
| `safetyFlags` | **新病人**：和 item 的 `safetyFlags` 放同一個陣列（新病人只讀這裡） | 陣列 |

## 5. `safetyFlags`（醫療紅旗）

- 只放真的會影響下針／用藥的事：懷孕（寫週數與日期）、抗凝血劑、心律調節器、出血傾向、癲癇、近期手術、對針暈針史等。
- 一條一件事，**一條裡不能有 `;`、`；` 或換行**。雙語寫在同一條：`Pregnant ~17 weeks as of 2026-12-03 懷孕約 17 週 — avoid LI-4 / SP-6 / GB-21`。
- 病歷互相矛盾的（例週數對不上）照實寫兩個數字，並列進 `Import_Review.md`。
- **EHR header 的「Red Flags:」那一行是帳單／保險資訊，不是醫療紅旗，不要放。**

## 6. 雙語規則

- **英文 = 簽名病歷原文，逐字照抄，不改寫、不摘要、不修正拼字。** Claude 會拿原始病歷逐行比對，英文行對不上原文的那筆會被退回。
- 多行欄位：一行英文，下一行接它的中文翻譯：
  ```
  Aggravation: typing, cold weather
  加重：打字、天冷
  ```
- 單行欄位：`English｜中文` 寫在同一行（這些欄位在表單上是單行輸入框，換行會在之後編輯時被吃掉）。
- 陣列項目（`westernConditions`、`easternDiseases`、`tcmPatterns`）：英文接中文寫在同一項；**項目裡不能有 `、` `,` `，`**（之後編輯會從逗號處拆成兩項）。需要逗號就改用空格或括號。
- 中文是翻譯，不是新的醫療判斷。
- **中文裡不寫譯者評語。** 「原文照錄」「待核對」「兩者原樣保留」「不改猜為…」「（組成未列）」
  「[Source text ends mid-sentence]」這類話會原封不動顯示在卡上，讀起來像病歷內容。
  這些一律寫進 `Import_Review.md` 的待核清單。翻不出來的詞照英文原樣留在中文行裡（例 `飲食 chess`）。
- 病歷互相矛盾的兩句（例 `Increasing Anxiety` 和 `Anxiety: Better`）各自照翻，不加說明。

## 7. 不要放進 JSON 的（留在 Clinical_Master.md）

- 你的分析、鑑別診斷假設、病機解析、具象化、學習筆記、Clinical Pearls、Medical English。
  依 D39，AI 辨證、配穴解析、督導教學、學生觀察屬於學習層（`acuting-case-learning-v1`）。
  學習層的匯入往返驗證通過前，一律放 `Clinical_Master.md` 的 `REVIEW_ONLY` 段，交接檔不帶 `learning`。
- 醫師沒記在病歷上的 `pathomechanism`、`tcmPatternSelections`、`differentialConsidered`、`reflection`：不帶。
- 行政文字：`Source: …`、計費碼（CPT）、保險、EHR 欄名標題（`Subjective- History Present Illness` 這類）。
- 給病人的問診問題（must ask / if time）—— 系統目前沒有對應欄位，會在 Clinical_Master.md 讓 Ting 看。
- 姓名、電話、email、完整生日、地址、保險、帳單代碼、EHR 的 Patient Avatar / No file chosen 這類介面文字。
- 欄位以外的任何 key（例 `agentExposures`、`visitNumber` 以外的推算值、`acupointLinks`、`formulaLinks`、`tcmPatternSelections`）—— 連結由系統和 Claude 處理。
- 病歷沒寫的值：寫 `""`，不要寫 `N/A`、`none`、`not documented`（`formulaHerbs` 的 `unit not documented` 例外）。

## 8. 一起交的 Import_Review.md

至少列：

1. 每筆 item 的 `ref`、PTM 狀態（既有／新病人）、`visitDate`、病歷來源（哪個對話、哪一天貼的）。
2. 新病人：需要 Ting 決定族群字母（A 亞洲 / B 黑人 / W 白人 / M 墨西哥）＋姓名縮寫的建議。
3. 日期不確定、病歷互相矛盾、看不懂的穴位寫法。
4. 既有病人「病例欄位要更新」：哪個欄位、系統可能是舊值、病歷的新值。
5. 原始病歷有、但你這次沒收進來的（例圖片內容讀不到）—— 不要假裝收齊。

## 9. 完整範例（虛構病人）

```json
{
  "schema": "acuting-visit-handoff-v1",
  "meta": { "prepared": "2026-12-09", "dates": "2026-12-04", "scope": "Synthetic example: 1 existing, 1 new." },
  "items": [
    {
      "ref": "2026-12-04_PTM-ZZ0001",
      "patientCode": "PTM-ZZ0001",
      "display": { "label": "WQX", "title": "Right knee pain" },
      "note": {
        "visitDate": "2026-12-04",
        "visitNumber": "",
        "subjective": "Right knee pain 4/10, better since last visit\n右膝痛 4/10，比上次好",
        "objective": "Mild swelling medial joint line\n內側關節線輕微腫脹",
        "vitals": "BP 128/82｜血壓 128/82",
        "tongueBody": "Pale · Teeth marks｜淡 · 齒痕",
        "tongueCoating": "Thin white｜薄白",
        "pulse": "Slippery｜滑",
        "tcmPattern": "Damp bi\n濕痺",
        "treatmentPrinciple": "Resolve damp, unblock channels｜祛濕通絡",
        "assessment": "Right knee osteoarthritis M17.11\n右膝退化性關節炎 M17.11",
        "pointsUsed": "Set 1: 20 mins\nST-35 / 犢鼻 (R)\nSP-9 / 陰陵泉 (R)\n33.10 / 腎關 (L)",
        "technique": "Even method｜平補平瀉",
        "modalities": "E-stim ST-35 to SP-9 2 Hz 20 min｜電針 犢鼻—陰陵泉 2 Hz 20 分鐘",
        "formulaHerbs": "",
        "advice": "Ice 10 min after walking\n走路後冰敷 10 分鐘",
        "outcomes": "Pain 4/10 → 2/10 after treatment\n治療後疼痛 4/10 → 2/10",
        "plan": "Weekly x 4\n每週一次，共 4 次",
        "referralOrSupervisorQuestion": "Provider: Dr. Example · Visit type: Acupuncture · Location: external clinic"
      },
      "safetyFlags": []
    },
    {
      "ref": "2026-12-04_NEW-1",
      "patientCode": "",
      "display": { "label": "新病人 1", "title": "Right wrist pain; Tension headache" },
      "note": {
        "visitDate": "2026-12-04",
        "visitNumber": "",
        "subjective": "Right wrist pain when typing 5/10\n打字時右手腕痛 5/10",
        "objective": "",
        "vitals": "",
        "tongueBody": "Red tip｜舌尖紅",
        "tongueCoating": "Thin yellow｜薄黃",
        "pulse": "Thready｜細",
        "tcmPattern": "",
        "treatmentPrinciple": "",
        "assessment": "",
        "pointsUsed": "Set 1: 15 mins\nLI-5 / 陽谿 (R)\nSJ-4 / 陽池 (R)\nGB-20 / 風池 (B)",
        "technique": "",
        "modalities": "",
        "formulaHerbs": "",
        "advice": "",
        "outcomes": "",
        "plan": "",
        "referralOrSupervisorQuestion": "Provider: Dr. Example · Visit type: New Patient Consultation · Location: external clinic"
      },
      "newCase": {
        "clinicSite": "external",
        "sex": "F",
        "birthYear": 1992,
        "caseTitle": "Right wrist pain; Tension headache",
        "chiefComplaint": "Right wrist pain when typing\n打字時右手腕痛\nTension headache\n緊張型頭痛",
        "historyPresent": "Onset: 2 months ago after a new office job\n發病：兩個月前換新辦公室工作後開始",
        "pastHistory": "Hx of migraine as a teenager\n青少年時期有偏頭痛史",
        "currentMeds": "Warfarin 5 mg daily; Vitamin D 2000 IU｜華法林 每天 5 mg；維生素 D 2000 IU",
        "allergyStatus": "none",
        "allergies": "",
        "westernConditions": ["Right wrist tendinopathy 右腕肌腱病變", "Tension-type headache 緊張型頭痛"],
        "easternDiseases": [],
        "tcmPatterns": [],
        "onsetApprox": "P2M",
        "chronicity": "subacute",
        "safetyFlags": ["Anticoagulant warfarin 5 mg 抗凝血劑 — watch bleeding and bruising"]
      },
      "safetyFlags": ["Anticoagulant warfarin 5 mg 抗凝血劑 — watch bleeding and bruising"]
    }
  ]
}
```
