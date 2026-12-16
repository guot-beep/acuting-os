# 病例資料契約:中醫辨證與針灸優先(Clinical Record Contract, TCM-first)

> **狀態:方向已定(DECISIONS D39)。** Claude 起草 2026-12-09,依 Ting 給的
> `AcuTing_OS_TCM_First_Clinical_Standard_v2.md`;Ting 看過示範病例的修改預覽後核准原話:「方向對,繼續」。
> §10 還有兩項待她決定。**所有碰病例的 AI**(登入病例、ChatGPT 交接、Codex 畫面、主線)照這份做,
> 不另訂解讀。本文所有例子都是虛構病人。

## 0. 為什麼要這份

病例亂的原因是**同一種內容沒有固定的位置**。12/08 匯出(64 位、94 筆 SOAP)量到:

| 現象 | 筆數 |
|---|---|
| 針灸的分組(Set)寫在「手法 technique」欄,不在「用穴 pointsUsed」 | 46/94 |
| 用穴是一長串逗號清單、沒有分組 | 30/94 |
| CPT 計費碼寫在「督導問題」欄 / 寫在「計畫 plan」欄 | 36 / 14 |
| 保險、自付額等行政資訊在臨床欄位 | 13/94 |
| 「交接草稿 / 待核」標記混在臨床欄位 | 31/94 |
| 舌苔寫進「舌質」欄、舌苔欄空白 | 13/94 |
| Provider 在第一行 / 在別行 / 沒寫 | 28 / 17 / 49 |
| 結構化證型(連到證型卡) | 1/91(12/08 上午匯出) |

另外,系統裡**沒有任何地方能放 AI 的學習分析**:現有的推理欄位(`reflection`、
`differentialConsidered`)是 Ting 自己的字,`tcmPatternSelections` 依 D17 第 6 條只能放
醫師的結論。所以 AI 分析一直沒地方放,不是被塞進臨床欄位,就是只留在 ChatGPT 對話裡。

## 1. 三條原則

1. **一份正本,多種視圖。** 病歷原文只存一次;診前單、病例頁、列印都從同一份讀。
   結構化的針灸分組是**從原文解析出來的視圖**,不另存第二份。
2. **來源分層,不准混寫。** 每一則臨床內容都屬於下面六類之一;AI 的推論永遠不會寫進
   醫師紀錄的欄位,也不會改動實際治療。
3. **不為每一項分析加欄位。** 紀錄層全部沿用現有欄位;只新增**一個**學習層(一個雲端
   key),所有 AI 分析、教學、觀察、問診、待核都放在那裡,以 SOAP id 掛回病歷。

## 2. 六類來源

| 代號 | 畫面標籤 EN / 中 | 誰能寫 | 存在哪 |
|---|---|---|---|
| `recorded` | Original Record / 原始醫師紀錄 | 只來自簽名病歷原文 | 現有 SOAP / 病例欄位 |
| `ai_learning` | AI Clinical Reasoning / AI 學習性分析 | ChatGPT、Claude | 學習層 |
| `preceptor_teaching` | Preceptor Teaching / 督導醫師教學 | 只記醫師實際說過的(註明日期、直接引述或轉述) | 學習層 |
| `student_observation` | Student Observation / 學生觀察 | Ting 本人 | 學習層 |
| `knowledge_reference` | Knowledge Reference / 知識卡 | 連到既有知識卡 id,不複製課本內容 | 學習層(只存 id) |
| `verification_needed` | Needs Verification / 待確認 | 任何人提出,Ting 或醫師解決 | 學習層 |

標籤一定是文字,不能只靠顏色。英文和中文是同一件事的兩種寫法,不是兩個獨立宣稱。

## 3. 十二類內容 → 存放位置

| 內容 | 存哪裡(現有 key) | 來源 | 規則 |
|---|---|---|---|
| Original TCM Diagnosis 原始醫師辨證 | SOAP `tcmPattern`、`treatmentPrinciple`;病例 `tcmPatterns`、`easternDiseases` | recorded | 原文照存;只有醫師寫了才填 `pathomechanism` |
| 連到證型卡 | SOAP `tcmPatternSelections` | recorded | 只連**醫師寫的**證型,且要唯一對得上一張卡;主/兼證只有原文有寫才標,不猜 |
| AI Deep TCM Differentiation 深度辨證 | 學習層 `tcm.*` | ai_learning | 見 §5 |
| Primary / Secondary Pattern 可能主證兼證 | 學習層 `tcm.candidate`(`role: possible_primary / possible_secondary`) | ai_learning | **永遠不進** `tcmPatternSelections`(D17 §6) |
| Pattern Evidence 支持/反對依據 | 同一筆 `tcm.candidate` 的 `for / against / missing` | ai_learning | 每條依據都要指回病歷欄位與日期 |
| Pathogenesis 病因病機 | 學習層 `tcm.pathogenesis` | ai_learning | 不寫進 SOAP `pathomechanism` |
| 臟腑、經絡、八綱、氣血津液 | 學習層 `tcm.zang_fu / channel / eight_principles / qi_blood_fluids` | ai_learning | 醫師記錄的經絡觸診、受累經絡留在 SOAP `objective / assessment` |
| Root & Branch 本標 | 學習層 `tcm.root_branch` | ai_learning | 證據不夠就寫「未定」 |
| Recorded Acupuncture 實際配穴 | SOAP `pointsUsed`(§4 格式)、`modalities`、`technique`、`retentionMinutes` | recorded | `acupointLinks` 由系統從原文產生,不取代原文 |
| Acupuncture Rationale 配穴解析 | 學習層 `acu.set`(帶 `setIndex`)、`acu.overall`、`acu.safety` | ai_learning(醫師親口解釋的才是 preceptor_teaching) | 解析不能改動實際分組 |
| Herbal Rationale 方證方義 | 學習層 `herb.formula`、`herb.safety`;處方原文在 SOAP `formulaHerbs` | ai_learning | 未知劑量、單位不補 |
| Preceptor Teaching 醫師教學 | 學習層 `teaching` | preceptor_teaching | 必填 `by`、`date`、`mode: quote / paraphrase` |
| Clinical Questions 下次問診 | 學習層 `ask.must`、`ask.if_time`、`ask.preceptor` | ai_learning 或 student_observation | 問了不等於有答案;答案寫在**下一次**的 SOAP |
| 西醫鑑別、紅旗 | 學習層 `bio.differential`、`bio.red_flag`;醫師記錄的診斷與 ICD 在病例 `westernConditions` 與 SOAP `assessment` | ai_learning / recorded | |
| 資料矛盾、缺漏、看不懂的寫法 | 學習層 `verify`(帶 `field`) | verification_needed | 原值不動 |

**不屬於臨床欄位的東西**:CPT 計費碼、保險、自付額、EHR 介面文字、「交接草稿 / 待核」標記。
新進的交接檔一律不帶;既有的 94 筆裡已經有的,在整理預覽裡逐筆列出,Ting 決定刪除或標成
「行政·非臨床」。

## 4. 紀錄層的固定格式(沿用交接檔 v1)

`pointsUsed` 一行一穴,分組照病歷順序:

```
Set 1: 15 mins
LI-15 / 肩髃 (L)
SI-11 / 天宗
Set 2: 15 mins
ST-36 / 足三里 (B)
22.05 / 靈骨
Ashi points / 阿是穴 (R upper trapezius)
```

- 側別 `(L) (R) (B)` 只有病歷寫了才標;沒寫就不標(畫面顯示「未記載」)。
- 董氏奇穴寫編號 `22.05`;經外奇穴寫 `M-UE-48`;耳穴、影像取穴、描述性寫法**照抄原文**,
  不推成穴位。
- M 代號(`M-HN-06`,補零與否同義)只照 `js/auto-link.js` 的 `M_CODE_ALIASES` 連到 EX 卡;
  那張表每列都有 repo 內來源(卡的 `pointIdentityZh`、課件頁),表上沒有的(例 `M-UE-48` 肩前)照抄、不連。
- 電針:`modalities` 寫「有沒有用」與病歷寫到的參數;病歷只寫「有電針」就是「有、參數未記載」,
  不等於「沒用」。
- 留針時間寫在 Set 標題;計費時間不等於留針時間。

**一支共用解析器**(實作時新增,純函式):`pointsUsed` → `[{ label, minutes, items: [{ raw, code,
nameZh, side, system, mapped }] }]`。`system` 分 `meridian / extra / tung / ear / scalp / ashi /
image / descriptive`;對不到卡的項目 `mapped: false` 但**照樣顯示原文**。解析結果只用來畫畫面
和產生 `acupointLinks`,從不寫回 `pointsUsed`。

## 5. 學習層:`acuting-case-learning-v1`

跟病例同一個雲端(D1 kv),一個 key。SOAP 一個字都不改;刪掉學習層,病歷完全不受影響。

```json
{
  "version": 1,
  "notes": {
    "<SOAP id>": {
      "caseId": "<病例 id>",
      "visitDate": "2026-12-03",
      "items": [
        { "id": "a1", "section": "tcm.candidate", "source": "ai_learning",
          "author": "ChatGPT", "createdAt": "2026-12-09T20:00:00Z", "review": "unreviewed",
          "role": "possible_secondary", "patternId": "pattern.example",
          "en": "Possible Spleen qi deficiency", "zh": "可能兼脾氣虛",
          "for": [{ "en": "Fatigue", "zh": "疲勞", "cite": "2026-12-03.subjective" }],
          "against": [], "missing": [{ "en": "Appetite and stools", "zh": "食慾、大便" }],
          "support": "possible" },
        { "id": "a2", "section": "acu.set", "setIndex": 2, "source": "ai_learning", "en": "…", "zh": "…" },
        { "id": "t1", "section": "teaching", "source": "preceptor_teaching",
          "by": "Dr. Example", "date": "2026-12-03", "mode": "paraphrase", "en": "…", "zh": "…" },
        { "id": "q1", "section": "ask.must", "source": "ai_learning", "en": "Does heat or ice help more?", "zh": "熱敷還是冰敷比較舒服?", "purpose": "寒熱" },
        { "id": "v1", "section": "verify", "source": "verification_needed", "field": "2026-12-03.tongueBody", "en": "…", "zh": "…" }
      ]
    }
  }
}
```

- `section` 固定清單:`tcm.disease / candidate / eight_principles / zang_fu / channel / qi_blood_fluids /
  root_branch / pathogenesis / differential / tongue_pulse / principle`、`acu.set / overall / safety`、
  `herb.formula / safety`、`bio.differential / red_flag`、`ask.must / if_time / preceptor`、
  `teaching`、`observation`、`verify`、`lesson`。
- `lesson`(2026-12-16 加,End Shift 格式「這個病人哪裡值得學」):學什麼 → `en` / `zh`;為什麼(病歷裡的哪條線索)→
  `for: [{ en|zh, cite }]`,**至少一條帶 `cite`**(指不回病歷就不算值得學);下次怎麼用 → `purpose`(一行)。
  `source` 只能是 `ai_learning` 或 `student_observation`(醫師說的放 `teaching`)。全用既有欄位,摘要畫面本來就印得出來。
- `support` 只用 `supported / possible / insufficient`(質性),**不准用數字信心度**。
- `refs` 只放既有知識卡 id;卡不存在 → 進知識缺口,不把課本內容複製進來。
  (2026-12-16 起由匯入自動做:預覽列提醒、照樣匯入;學習層寫進去之後記進知識缺口「學習層引用的知識卡」那一類。
  `patternId` 同一條規則。依 id 前綴判斷種類:`formula.` `herb.` `pattern.` `drug.` `med.` `cond.`(病症卡在 conditionCanon)
  `western_condition.` `tdis.` `sym.` `exam.`,其餘當穴位代碼;退役卡算查不到。`sym.pain` 這類症狀分類節點不是卡,也算查不到。)
- `review`:`unreviewed`(預設) / `reviewed`(Ting 讀過) / `confirmed_by_preceptor`。
  只有醫師在病歷上寫下來,才會變成紀錄層的診斷;`review` 狀態本身**不會**把 AI 內容升格。
- 病歷被刪或改 id → 學習項目變成「孤兒」,在整理畫面列出,不自動刪。

## 6. 交接檔:v1 加一個選填的 `learning`

現行 `acuting-visit-handoff-v1`(js/visit-handoff.js)完全不變。實作時加:

- item 可帶 `learning: { items: [...] }`(形狀同 §5)。匯入時以 `noteIdFor(ref)` 當鍵寫進學習層,
  所以同一筆交接重放不會重複。
- **擋下的情況**(現在是靜默丟掉,改成報錯):`note` 裡出現 v1 清單以外的 key;ChatGPT 的交接檔
  帶了 `tcmPatternSelections / patternDifferentials / pathomechanism / reflection /
  differentialConsidered`;`teaching` 沒有 `by / date`;`learning` 裡出現數字信心度;
  `acu.set` 的 `setIndex` 超過那份病歷實際的組數。
- **`learning` 實作並通過往返測試之前**:交接檔不准帶 `learning`;AI 分析留在
  `Clinical_Master.md`,標 REVIEW_ONLY。

## 7. 舊病例整理流程

1. 唯讀盤點,只出數字(本文 §0)。
2. 每一批產出「欄位層級的修改預覽」:原值 → 建議值 → 理由 → 來源類別。
3. Ting 核准一批(例:12/10 名單的 8 位),才交給**登入病例視窗**寫入;主線不寫病例。
4. 寫入前備份、寫入後比對:病例數、SOAP 數、每個被改欄位的前後字數,沒有欄位被清空。
5. 搬欄位一律「先搬再改」:例如 `technique` 裡的分組先完整搬進 `pointsUsed`,確認無誤才清掉
   `technique` 裡的那段。

## 8. Codex 的介面

- 畫面讀兩個來源:紀錄層(病例 + SOAP)與學習層(`acuting-case-learning-v1`),用同一支選取器。診前單、病例頁、列印共用。
  紀錄層直接讀 SOAP;學習層的唯讀介面是 `AcuTingCaseLearning.forNote(soapId, cases) → { learning: { caseId, visitDate, items } } | null`
  (js/case-learning.js,app.js 的 `clinicalBriefView` 已把它交給 `AcuTingClinicalBriefUI.build`)。
  SOAP id 在系統裡要剛好一筆、病例 id 與就診日期都跟那筆 SOAP 逐字相同才回傳;沒有學習層、對不上、讀不到 → `null`。
- 預設看得到:原始醫師辨證、AI 辨證摘要、實際配穴(依 Set)、最近中藥、必問問題。
  證據表、病機、逐組配穴解析、完整原文可在原處展開。
- 解析器回傳 `mapped: false` 的穴位要照樣顯示原文,不能因為連不到卡就消失。
- 語言切換只影響顯示;缺翻譯就顯示「翻譯待補」,不准自動改寫原文。

## 9. 驗收(對應 Standard v2 §9)

| 測試 | 怎麼驗 |
|---|---|
| 籠統的原始證型保持不變、AI 分析另外顯示 | 往返測試:匯入後 `tcmPattern` 逐字相同、`tcmPatternSelections` 沒被 AI 填 |
| 資料少時不編造 | 學習層驗證器:`tcm.candidate` 的 `for` 必須指到真的病歷欄位 |
| 矛盾不覆蓋(紅舌 vs 寒證) | 虛構病例測試:兩個值都留著,學習層出一筆 `verify` |
| 分組往返 | 解析器真值表:所有原文、分組、時間、側別、看不懂的寫法都保留 |
| 劑量單位 | `unit not documented` 原樣保留,不換算 |
| 冪等 | 同一個 `ref` 重放:SOAP 與學習項目都不重複 |
| 隱私 | 只用虛構病例;`check-added-patient-codes` 照跑 |

## 10. 狀態

| 項目 | 狀態 |
|---|---|
| 六類來源、一個學習層、v1 加選填 `learning` | **已定**(Ting 2026-12-09「方向對,繼續」) |
| 針灸分組解析器 | 已實作:`js/acu-sets.js`,真值表 `scripts/validate-acu-sets.js` |
| 學習層、交接檔 `learning`、匯入器擋未知欄位 | 已實作於分支 `claude/d39-learning-layer`(`97f05313`,基底 `7cf48928`),虛構往返測試 `scripts/validate-case-learning.js` 124/124;**還沒上 main**,推之前等 Ting 確認。上 main 之前 §6 最後一條照舊:交接檔不帶 `learning` |
| 學習層要不要列為 Worker 保護鍵(PROTECTED_KEYS:必帶 If-Match、不能 DELETE) | **等 Ting 決定**(要改 `src/**`);app 自己寫入一律帶 If-Match |
| 交接檔 note 帶「醫師明記的病機」`pathomechanism` | 現行照 §6 擋下(有內容才擋,空值只提醒);匯入標準的對照表寫可以放 —— 兩份不一致,**等 Ting 決定**哪一份為準 |
| 既有病歷裡的 CPT 計費碼與保險資訊:刪除,還是保留但標「行政·非臨床」 | **等 Ting 決定**;在那之前不動,只在預覽裡列出 |
| 學習層內容由誰產生 | 暫照 Standard v2 §1:ChatGPT 產生、Claude 驗證匯入;Ting 另有指定就改這一列 |
