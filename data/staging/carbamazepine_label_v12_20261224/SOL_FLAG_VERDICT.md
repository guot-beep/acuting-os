# SOL 裁定原文:藥卡風險旗標補問

收到:2026-12-25,ChatGPT 對話「藥卡逐題裁定」,模型 6.2 Sol High。題目見同資料夾 FLAG_QUESTIONS.md。**Ting 尚未核准。**

---

SOL 正式裁定｜西藥風險旗標

已核對附件列出的候選項目及相關 DailyMed 標籤。附件未提供全部 65 張卡的清單及各卡 SETID，因此本次裁定涵蓋已列名的藥物，不能視為全庫完整稽核。

R0｜旗標判準

R0：修改後同意。 一般治療使用下，官方標籤明確記載的藥物風險或不良反應可以掛旗標；僅見於過量、特定併用情境或禁忌背景者，不得直接掛為藥物自身風險。上市後通報應保留因果關係未確定的限制。

另外，必須區分三種狀態：

已核實有此風險。

已核查指定來源，未找到足夠依據。

尚未核查。

沒有旗標不代表沒有風險或交互作用。

A｜出血風險 bleeding_risk

A1：掛（diclofenac 本身即具有胃腸道出血風險）。
dailymed.nlm.nih.gov

A2：掛（fluoxetine 本身可增加出血風險，並非僅限與抗凝血藥併用）。
FLUOXETINE capsule

B｜低血鉀 electrolyte_hypokalemia

B1：掛（furosemide 可直接造成低血鉀，標籤也明確提醒大量甘草可能增加此風險）。
FUROSEMIDE tablet

B2：掛（hydrochlorothiazide 具有明確低血鉀風險）。
HYDROCHLOROTHIAZIDE tablet

B3：掛（acetazolamide 可造成低血鉀及低血鈉）。
ACETAZOLAMIDE tablet

B4：掛（prednisone 的 Adverse Reactions 明確列有低血鉀、鉀流失及低血鉀性鹼中毒，不需要借用 hydrocortisone 或 cortisone 的描述）。
PREDNISONE tablet

B5：掛（insulin glargine 可促使鉀離子移入細胞，造成低血鉀）。
dailymed.nlm.nih.gov

B6：掛（albuterol 在治療使用下可造成低血鉀，通常為暫時性）。
ALBUTEROL SULFATE inhalant

B7：改為 hypokalemia_increases_toxicity（低血鉀可提高 digoxin 毒性風險，但不能因此將 digoxin 標記為造成低血鉀的藥物）。
DIGOXIN tablet

B7 必改： 不掛 electrolyte_hypokalemia，另建立具方向性的風險配對規則，使造成低血鉀的中藥仍能觸發 digoxin 毒性提醒；新旗標須先完成註冊與驗證。

C｜高血鉀 electrolyte_hyperkalemia

C1：掛（losartan 標籤明確列有高血鉀警告）。
LOSARTAN POTASSIUM tablet

C2：掛（valsartan 可造成血鉀升高，尤其是有腎功能不全的心衰竭患者）。
VALSARTAN tablet, film coated

C3：掛（spironolactone 可直接造成高血鉀）。
SPIRONOLACTONE tablet

D｜心跳過慢 bradycardia

D1：掛（digoxin 可造成嚴重竇性心搏過緩及心臟傳導阻滯）。
DIGOXIN tablet

D2：掛（diltiazem 本身可降低心率並造成房室傳導阻滯）。
DILTIAZEM HYDROCHLORIDE tablet, extended release

D3：掛（atenolol 的單藥治療臨床試驗已記載心搏過緩，不限於併用其他藥物）。
dailymed.nlm.nih.gov

D4：掛（carvedilol 的臨床試驗及安全警告均明確記載心搏過緩）。
CARVEDILOL tablet, film coated

D5：改為 tachycardia（移除眼用 atropine 的 bradycardia；眼用標籤明確記載全身吸收後可能出現心率增加，新旗標須已註冊方可寫入）。
ATROPINE- atropine sulfate solution/ drops

E｜血糖影響／掩蓋低血糖

E1：掛 glucose_effects（insulin glargine 可造成低血糖）。
dailymed.nlm.nih.gov

E2：掛 glucose_effects（levothyroxine 可能使糖尿病患者的血糖控制惡化）。
LEVOTHYROXINE SODIUM tablet

E3：掛 glucose_effects（furosemide 可使血糖升高及影響葡萄糖耐受性）。
FUROSEMIDE tablet

E4：掛 glucose_effects（hydrochlorothiazide 可能造成高血糖）。
HYDROCHLOROTHIAZIDE tablet

E5：掛 masking_hypoglycemia（atenolol 可能掩蓋低血糖的早期警訊，並增加嚴重或持續性低血糖的風險）。
ATENOLOL tablet

E6：掛 masking_hypoglycemia（carvedilol 同樣可能掩蓋低血糖警訊）。
CARVEDILOL tablet, film coated

F｜鎮靜／頭暈 sedation_dizziness

F1：掛（oxycodone 單獨使用已可造成嗜睡及頭暈，不需要以併用中樞神經抑制劑作為掛旗標的依據）。
OXYCODONE HYDROCHLORIDE tablet

F2：掛（acetazolamide 的不良反應及駕駛安全警告明確包含嗜睡）。
ACETAZOLAMIDE tablet

G｜姿勢性低血壓 orthostatic_hypotension

G1：掛（oxycodone 可造成嚴重低血壓，包括姿勢性低血壓及暈厥）。
OXYCODONE HYDROCHLORIDE tablet

G2：掛（carvedilol 臨床試驗明確記載姿勢性低血壓）。
CARVEDILOL tablet, film coated

G3：掛（hydrochlorothiazide 不良反應明確記載姿勢性低血壓）。
HYDROCHLOROTHIAZIDE tablet

G4：掛（valsartan 臨床試驗明確記載姿勢性低血壓及劑量相關的姿勢性反應）。
VALSARTAN tablet, film coated

G5：掛（losartan 的 RENAAL 試驗確有姿勢性低血壓的比較數據，但須註明為臨床試驗觀察結果，未確立個別事件的因果關係）。
LOSARTAN POTASSIUM tablet

G6：不確定，暫不掛（lisinopril 標籤記載姿勢性反應及症狀性低血壓，但尚未核實明確的姿勢性低血壓敘述）。
LISINOPRIL tablet

G7：不掛（spironolactone 現行標籤明確記載低血壓，但未找到足夠的單藥姿勢性低血壓依據）。
SPIRONOLACTONE tablet

G8：掛，限已核實的延釋製劑來源（diltiazem 延釋錠標籤明確記載突然站立時偶有姿勢性低血壓；若原卡限定即釋製劑，須另核對）。
DILTIAZEM HYDROCHLORIDE tablet, extended release

H｜低血鈉 electrolyte_hyponatremia

H：核准新增（即使目前沒有對應的中藥旗標，仍有獨立藥物安全提示的價值）。

第一批核准掛旗標：共 8 張。

carbamazepine

furosemide

hydrochlorothiazide

acetazolamide

spironolactone

fluoxetine

sertraline

escitalopram

以上均有明確的官方標籤依據。
CARBAMAZEPINE tablet
+7

另有兩張具有上市後低血鈉通報：

losartan

lisinopril

這兩張可記錄為上市後安全訊號，但須保留因果關係與發生率未確立的說明；若系統尚不能區分證據類型，暫緩掛旗標。
LISINOPRIL tablet
+1

DailyMed 核查來源網址

以下為本次實際核對的標籤，Claude Code 應比對原卡的製劑與 SETID，再決定是否補充或更新引用。

Diclofenac：https://www.dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=2bebda5e-227e-4a49-80e3-191cfc805295&type=display

Fluoxetine：https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d1c768b5-64bb-4036-aa92-797b3a5f92eb

Furosemide：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=adda78ee-0cf5-4613-a748-5d6571afe354

Hydrochlorothiazide：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=f795db5e-d5ef-4a20-e053-6394a90a7fda

Acetazolamide：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ddfd44dc-3136-4dda-8ed0-eb2991c2a0b6

Prednisone：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a0e8d1a2-8c82-4dc0-8c2f-9da84382f34e

Insulin glargine：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d5e07a0c-7e14-4756-9152-9fea485d654a

Albuterol：https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b7c6ae06-b1a8-4bf1-934d-439572e19931

Digoxin：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6d3b7200-37df-4879-ab38-85eccb8e9a71

Losartan：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e5886220-43b7-46e1-9034-5242ba245bd1

Valsartan：https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=73e01dc6-7dd4-421a-a4f6-137e75f69f9a

Spironolactone：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ca194a2a-ed16-40f6-a78c-45c5f3392170

Diltiazem ER：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=bce61158-201d-458c-be0c-9bdd2d3a0bec

Atenolol：https://www.dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=602bf7dd-e41c-bd2d-e063-6294a90a1a22&type=display

Carvedilol：https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d7d6bfff-fbb6-4a1f-aa13-babbb9a1e878

Atropine ophthalmic：https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=bfdb85b2-86d0-4f32-a8fa-272af48a191c

Levothyroxine：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5852d874-1ebc-49ff-b6c2-1dd513fca784

Oxycodone：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=62bb78af-00f2-99d8-e063-6294a90abc7c

Lisinopril：https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=764d51bf-731f-4a37-8e30-e79328cf5a12

Sertraline：https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2f81b0c4-9ad9-4dda-8950-70321a8769e4

Escitalopram：https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=de803217-6d32-4ef8-afe7-02462f37bf0c

Carbamazepine：https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=52cf3ba9-0a7c-4809-830e-af93d1532726

我漏掉、你認為必須補的旗標

以下僅列附件已確認存在的藥卡；若已掛則不必重複新增。

1. 高血鉀

diclofenac：electrolyte_hyperkalemia

lisinopril：electrolyte_hyperkalemia

兩者均有明確標籤警告。
dailymed.nlm.nih.gov
+1

2. 血糖影響

prednisone：高血糖

spironolactone：高血糖

acetazolamide：血糖可能升高或降低

fluoxetine：血糖控制改變

albuterol：高血糖

carvedilol：可能使部分心衰竭合併糖尿病患者的高血糖惡化

atenolol：嚴重或持續性低血糖風險增加

以上應補查 glucose_effects，並保留血糖影響方向及適用情境。
PREDNISONE tablet
+6

3. 姿勢性低血壓

furosemide

atenolol

兩者標籤均明確記載姿勢性低血壓；atenolol 應保留其試驗結果的限制。
FUROSEMIDE tablet
+1

4. 鎮靜／頭暈

以下藥物均有頭暈或嗜睡的標籤依據：

carbamazepine、fluoxetine、sertraline、escitalopram

atenolol、carvedilol、diltiazem、losartan、valsartan、lisinopril

furosemide、hydrochlorothiazide、spironolactone

diclofenac、prednisone、digoxin、albuterol、眼用 atropine

注意：sedation_dizziness 是合併分類，不代表上述藥物全都具有中樞神經鎮靜作用。

補充來源：

https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=61835f25-bfe4-49ac-9dbf-3d6387866e78

https://www.dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cb3f9af4-5bb4-48a8-b972-ff92cff1ea01

5. 高優先級新旗標建議

hypokalemia_increases_toxicity：digoxin。

tachycardia：眼用 atropine、albuterol。

respiratory_depression：oxycodone。

新識別碼均須先完成 registry、顯示邏輯與驗證器，不得直接繞過既有資料規範。

最終授權： 核准上述已核實項目的旗標修正；B1–B6 應與 carbamazepine 錯誤低血鉀旗標的移除同批上線。未提供的其他藥卡及未核實製劑不在本次核准範圍，也不得將沒有旗標顯示成「無交互作用」。
