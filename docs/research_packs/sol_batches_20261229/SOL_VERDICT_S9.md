# SOL 裁定原文：S9（2026-12-30，6.2 Sol Extra High）

從 ChatGPT 頁面逐字擷取，沒有改字。這是規則裁定，不是入庫或上線授權。

SOL｜S9 安全判定規則正式裁定

審核基準： main 2f8d395e 所附測試結果
審核範圍： S9-1a 至 S9-3，共 9 題
授權範圍： 僅規則裁定，不代表入庫、合併 main 或上線授權。

S9-1｜抗凝血／抗血小板藥物與過敏判定
S9-1a｜裁定：A，附帶必改條件

兩處共用結帳的分類邏輯，但須先修正其判讀缺陷，不可直接沿用現有程式。

理由： 同一病歷在不同畫面不得產生不同的安全判定。過敏紀錄、目前用藥紀錄及用藥狀態不明應分開處理。

畫面用語定稿：

狀態

中文

English

目前使用

有目前用藥紀錄，請核對。

Current medication use documented; please verify.

過敏紀錄

有過敏紀錄，尚未確認目前是否使用。

Allergy documented; current use not confirmed.

紀錄衝突

過敏與目前用藥紀錄不一致，請優先確認。

Conflicting allergy and current-use records; please verify as a priority.

狀態不明

有藥物紀錄，但目前用藥狀態不明，請確認。

Medication documented, but current use is unclear; please verify.

明確否定過敏

此紀錄否認對該藥過敏，但未確認用藥狀態。

This record denies an allergy to this medication but does not establish current use.

必改： 共用判定引擎，涵蓋中英文、前置與後置過敏描述、括號、標點、否定詞及同一藥物的衝突紀錄。

建議： 保留原始病歷文字，方便醫師核對判定依據。

S9-1b｜裁定：同意，依過敏描述的作用範圍判定

原文

正確判定

過敏:阿斯匹靈

阿斯匹靈過敏紀錄

過敏:阿斯匹靈、warfarin

兩者均列為過敏紀錄

過敏:阿斯匹靈；目前服用 warfarin

阿斯匹靈為過敏紀錄；warfarin 為目前用藥紀錄

無法確定過敏描述涵蓋哪些藥物

保留相關藥名，逐項請醫師確認

理由： 明確列在同一過敏清單內的藥名應採相同判定，但不得將過敏描述無限延伸至後續用藥敘述。

畫面用語定稿：

ZH： 有過敏紀錄；此紀錄不作為目前用藥的依據。

EN： Allergy documented; this record does not establish current medication use.

範圍不明時：

ZH： 過敏紀錄涉及的藥物不明確，請逐項確認。

EN： The medications covered by this allergy record are unclear; please verify each item.

必改： 修正前置過敏詞、多藥名及混合用藥敘述的判讀。

S9-1c｜裁定：A

列入診前單最上方的重要安全提醒，結帳時也必須顯示。

理由： 同時存在過敏與目前使用紀錄，不能將其中一項自動排除。應優先由臨床人員釐清。

畫面用語定稿：

ZH： 重要安全提醒：同一藥物同時有過敏及目前用藥紀錄。請在治療決策前優先確認。

EN： Important safety alert: Both allergy and current-use records exist for the same medication. Verify as a priority before making treatment decisions.

必改： 不得因過敏標記而隱藏目前用藥紀錄，也不得自動要求病人停藥。

建議： 使用琥珀色或橘色醒目提示，與一般待確認事項區隔，不將紀錄衝突本身標為急診事件。

S9-1d｜裁定：A，修正提醒分類

只有過敏紀錄，且目前用藥尚未核對時，保留「用藥狀態待確認」，但不得列為已確認正在使用抗凝血或抗血小板藥。

若另有經人工核對的目前用藥清單，已確認未使用該藥，則只保留過敏提醒。

理由： 過敏紀錄不等於目前用藥，也不能反向證明沒有使用該藥。

畫面用語定稿：

ZH： 有抗凝血或抗血小板藥物的過敏紀錄，目前是否使用尚未確認。

EN： An anticoagulant or antiplatelet medication allergy is documented; current use has not been confirmed.

必改： 區分「目前用藥提醒」與「用藥狀態待確認」，不可混為同一風險狀態。

S9-2｜中藥 × 西藥交互檢查狀態
S9-2a｜裁定：A

核准四種狀態，所有畫面及匯出文件共用同一判定契約。

實際檢查結果

顯示狀態

零項完成比對

沒有檢查

部分完成，尚無符合記載

資料不足

預定範圍全部完成，沒有符合記載

已比對，無符合記載

至少一項符合比對規則

有符合記載

有符合記載，但仍有未完成項目

有符合記載＋資料不足

理由： 比對完整性與是否找到符合記載是兩個獨立維度，不可互相覆蓋。

畫面用語定稿（同時有符合記載及未完成項目時）：

ZH： 有符合的記載，但仍有部分項目未完成比對。請查閱結果並確認未比對項目。

EN： Documented matches were found, but some items remain unchecked. Review the results and verify the unchecked items.

必改： 共用安全摘要契約，且同時保留比對完整性及符合記載兩種資訊。

S9-2b｜裁定：同意

零項實際完成比對，一律不得顯示「已比對」。

理由： 系統成功執行不代表實際完成藥物比對。

畫面用語定稿：

ZH： 沒有檢查：未完成任何藥物組合的比對。

EN： Not checked: No medication pairs were successfully checked.

若原因是藥名未連結藥卡：

ZH： 沒有檢查：用藥紀錄尚未連結可供比對的藥物資料。

EN： Not checked: Medication records are not linked to data available for comparison.

必改： 禁止將程式成功執行、成功讀取藥名或零項比對視為檢查完成。

S9-2c｜裁定：同意，附帶條件

如果所有相關用藥紀錄均未確認目前使用狀態，且沒有任何實際比對，應顯示「沒有檢查」。

如果其他已確認的藥物完成了部分比對，則應顯示「資料不足」。

畫面用語定稿：

ZH： 沒有檢查：有用藥紀錄，但目前用藥狀態不明，請先確認。

EN： Not checked: Medication records exist, but current use is unclear. Please verify first.

必改： 不得將用藥狀態不明轉換為「沒有西藥」。

S9-2d｜裁定：採用以下中英文定稿

狀態

中文定稿

English

Not checked

沒有檢查，請確認原因。

Not checked. Review the reason.

Partial

資料不足，僅完成部分比對。

Insufficient data: only part of the check was completed.

Complete, no match

已完成預定範圍的比對，未發現符合的記載；不代表安全。

Check completed within the defined scope. No documented matches found; this does not establish safety.

Match found

發現符合系統風險比對規則的記載，請查閱內容。

Documented matches to the system's risk-checking rules were found. Review the details.

理由： 符合風險旗標不一定代表已證實存在臨床交互作用；沒有符合記載也不代表不存在風險。

必改：

完整比對的判定須考慮資料是否足以支援預定範圍。

缺少必要資料不可直接視為無風險。

不得使用「安全」「無交互作用」「可以開方」作為自動檢查結論。

建議： 顯示已完成項數、未完成項數及原因；若總範圍尚不明確，不應顯示誤導性的完成百分比。

S9-3｜遺漏的危險情況

裁定：APPROVE_WITH_EDITS，須補充以下安全規則。

以下根據附件兩張測試表延伸推導，並非已在程式中實測確認的其他缺陷。

必改

情況

判定規則

中英文畫面定稿

空白用藥欄位

空白不等於沒有用藥

用藥資料未填寫，請確認。 / Medication information is missing; please verify.

藥名無法辨識或連結

不得靜默排除

有未辨識或未連結的藥物紀錄，請確認。 / Unrecognized or unlinked medication records require verification.

否認過敏

不可推導為正在使用或未使用

此紀錄否認過敏，但用藥狀態尚待確認。 / Allergy is denied in this record, but current use remains unconfirmed.

曾經服用、暫停、停用或按需服用

分開判定，不可一律視為目前未使用或沒有相關風險

請確認目前用藥狀態及最後一次使用時間。 / Verify current medication status and the time of the last dose.

比對所需風險資料缺失

缺資料不等於沒有風險

缺少必要的風險比對資料。 / Required risk-checking data are missing.

模組載入失敗或執行錯誤

零項成功時為沒有檢查；部分成功時為資料不足

檢查未完成，請確認原因。 / Check incomplete; review the reason.

比對完成後修改用藥或處方

舊結果不得繼續顯示為目前有效結果

用藥或處方已變更，請重新比對。 / Medications or prescriptions have changed; repeat the check.

沒有西藥或沒有中藥處方可比

顯示沒有檢查及具體原因，不能當成檢查通過

沒有檢查：目前沒有可供比對的藥物組合。 / Not checked: No medication pairs are available for comparison.

建議

顯示比對時間、資料版本及檢查範圍。

提供展開功能，查看原始文字、未比對藥物及原因。

不使用綠色勾號代表沒有符合記載，以免被直覺解讀為安全通過。

建立中英文混合文字及多藥名的固定回歸測試案例。

必改清單｜交付 Claude Code

ID

必改事項

S9-F01

診前單、結帳共用藥物及過敏判定引擎。

S9-F02

支援前置、後置、括號、標點及中英文過敏描述。

S9-F03

正確處理多藥名及過敏描述作用範圍。

S9-F04

正確處理否定詞、歷史用藥、暫停、停用及按需使用。

S9-F05

過敏與目前用藥紀錄衝突時，優先顯示並保留兩項紀錄。

S9-F06

過敏紀錄不得直接轉成目前用藥或確認未用藥。

S9-F07

安全摘要、診前匯出及相關畫面共用四種比對狀態。

S9-F08

有符合記載且比對不完整時，同時顯示兩種資訊。

S9-F09

零項實際完成比對時，一律顯示沒有檢查。

S9-F10

區分沒有用藥、狀態不明、資料缺失及未連結藥卡。

S9-F11

模組失敗不得預設為沒有風險或完成檢查。

S9-F12

用藥或處方變更後，舊比對結果失效。

S9-F13

禁止將無符合記載表述為安全、無交互作用或允許開方。

S9-F14

中英文畫面及匯出文件的安全語義與判定結果必須一致。

S9-F15

無法判讀的紀錄須顯示待確認，不得靜默略過。

安全設計依據

本次屬系統規則審核，參考兩項通用安全原則，而非針對個別藥物作醫學裁定：

AHRQ：用藥清單須透過核對確認準確性與完整性。
Agency for Healthcare Research and Quality

https://www.ahrq.gov/patient-safety/settings/hospital/match/appendix/app-7.html

FDA：臨床決策支援系統應揭示資料缺失及判定限制，協助臨床人員獨立判斷。
fda.gov

https://www.fda.gov/media/109618/download

最終裁定

題目審核完成

9 / 9

規則裁定

APPROVE_WITH_EDITS

程式修改與回歸測試

待 Claude Code 執行

上線授權

NOT AUTHORIZED

本次已完整閱讀 S9.md，但未獨立檢查原始程式碼或執行測試。Claude Code 完成必改項目及回歸測試後，仍須取得 Ting 的正式上線核准。
