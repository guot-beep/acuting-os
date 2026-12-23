# 最小審核決策摘要

REVIEW_ONLY。Production Authorization = NOT_GRANTED。沒有任何一條因為這份清單而核准。
由 `node scripts/audit-c7-build.js` 產生,不手改。基準 main `8396f9d1`,帳本 `28d2ab19`。

3656 條併成 **2210** 個審核單位(同一張卡同一件事:中文、英文、出處一起看)。每條的來源與內容版本都留著。
待處理的逐條原稿 5,553,320 字元;待審清單 2,389,444 字元(43%)。

## 先做這幾件(依臨床風險與解除阻塞的效益)

1. **28 個穴位的危險警告,英文模式沒印(線上現況)。** `danger` 欄併在中文安全提醒裡,英文模式不讀它。
   例:GB22、GB23 氣胸、CV2、CV3 孕期禁忌、GV15 延髓。文字早就在庫裡、中文模式也在印,只要改顯示。
   不先修,P17 的 152 條 `danger` 核准後也是英文印在中文卡上、英文模式看不到。
   重現:`node scripts/audit-c7-point-probe.js`
2. **SOL 第 1 級 86 個單位**:線上現在的安全句要改(SOL-001 起)。
3. **C6 的 P0 裡沒有任何候選稿的穴**:孕期 ST26、ST27、ST28、ST29;氣胸 GB22、GB23、SI14、SP17、SP18;刺深 GB24、KI22、KI23、KI24、KI25、KI26、KI27、SP17、SP18、SP19、SP20、ST18、TE15。
4. **4 條穴位安全稿把「已修正原『舊深度』」寫進正文**,核准後舊深度會重新印在卡上;入庫引擎沒擋到:LR13.needling、GB25.needling、BL23.cautions、BL23.acumethod_zh。退 Antigravity 刪掉那半句。
5. **病症卡有兩份稿**:`codex/condition-safety-b1`(未併)跟 P13 對同一欄寫了不同內容,198 條、40 張卡;其中 14 張是紅旗。先決定用哪一份,再審。

## 誰要做什麼

| 誰 | 單位 | 條 | 內容 | 從哪裡看 |
|---|---:|---:|---|---|
| **SOL**(與臨床安全) | 744 | 1193 | 第 1 級 86、第 2 級 153、第 3 級 271、第 4 級 234 | SOL-001 至 SOL-026 |
| **Ting** | 815 | 1326 | 沒有安全訊號的內容。關鍵字會漏,所以仍要逐條核准 | TING-001 至 TING-029 |
| **Antigravity**:重交 | 167 | 356 | 退件原因(條):shape_mismatch 134、internal_note_in_content 96、value_not_in_vocabulary 10、held_by_package 8、scope_of_practice 2 | `review_units.json` 的 `returned` |
| **Antigravity**:刪改稿說明 | 4 | 4 | 見上面第 4 件;同一欄另有乾淨的稿,所以單位仍算在 SOL 名下 | `edit_note_in_content` |
| **Antigravity**:補頁碼 | 113 | 234 | 安全內容只引書名或網站首頁,SOL 找不到那一句 | `source_not_locatable` |
| **Codex** | 65 | 92 | 畫面沒讀的欄位:patterns.related_tcm_disease_ids 25 條、patterns.qi_blood_fluid 24 條、patterns.zang_fu 16 條。另有上面第 1 件 | `renderer_missing` |
| **Claude**:對稿 | 115 | 260 | 兩份稿並排,等 Ting 選定來源線 | `other_branch_differs` |
| **Claude**:架構 | 187 | 187 | 只補出處 | `architecture_only` |
| 已處理 | 4 | 18 | 被較新的版本取代(條數含其他單位裡的舊條目) | `superseded` |

一個單位只算在最先要動的人名下。要經過 SOL 的總共 955 個單位,要 Ting 的總共 1920 個。

## 要 Ting 裁的(只有這三題)

1. 病症卡以哪一份為底:P13(Antigravity)或 `codex/condition-safety-b1`?建議:逐卡併排給 SOL 看,紅旗 14 張先看(已並排在 `batches/RED_FLAGS_TWO_DRAFTS.md`)。
2. 英文模式把 `danger` 印出來,可以嗎?建議可以:不改任何醫學文字。
3. 中醫證型的分類欄(related_tcm_disease_ids、qi_blood_fluid、zang_fu)要不要上卡?不上就先不收這 92 條。

## 新藥卡裡畫面不會印的欄位

`drugs.patient_education_en` 78、`drugs.patient_education_zh` 78、`drugs.dosage_forms_and_routes_en` 28、`drugs.dosage_forms_and_routes_zh` 28、`drug_targets.location_en` 26、`drug_targets.location_zh` 26、`drug_classes.mechanism_overview_en` 17、`drug_classes.mechanism_overview_zh` 17(張)。內容沒錯,只是核准後在藥卡上看不到。

## 讀這些數字要小心

- 「出處找得到」只看格式,不代表那篇真的支持該說法。
- 「畫面有讀」只代表程式裡有這個欄名,不保證印得出來;「沒讀」是所有 js 都找不到這個欄名。穴位 `danger` 是跑真函式量的。
- 中英差異與風險分級是機械訊號,會誤報也會漏。
- 別條分支只比 2026-12-01 之後有動的 66 條未併分支。
