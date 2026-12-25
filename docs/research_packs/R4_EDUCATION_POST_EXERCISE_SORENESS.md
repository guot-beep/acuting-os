# 運動後肌肉痠痛的病人衛教:改寫稿(2026-12-24)

只是改寫稿,**不是核准**。還沒給過病人。Production Authorization = NOT_GRANTED。
改寫稿檔案:`docs/research_packs/R4_EDUCATION_POST_EXERCISE_SORENESS_PROPOSAL.json`,SHA-256 `f0d8d9c541ecf1ece09aeadc8105528f13a034817dad0ca5b7f671f096b458d8`。
底稿:Antigravity P08 分支 `1cf9e82f`。Ting 2026-12-24:「把運動後痠痛的衛教模組也改好」。

- 門檻跟今晚上線的 `sym.myalgia`、`cond.rhabdomyolysis` 兩張卡一致,那兩張的依據是 [SOL C1 裁定](sol_batches_20261224/sol_verdict_c1_rev3_20261224.md)。
- 「SOL 已核准的門檻」= 急重程度和條件照 SOL 裁定,字句改成病人看得懂的說法,**改寫後的字句 SOL 沒有逐字看過**。只有 04 是逐字。
- 插圖場景從「伸展」改成「散步」:PMID 29755363 全文寫伸展對運動後痠痛沒有幫助,運動後 6 小時內還可能更痛。
- 來源 2026-12-24 都重新打開讀過;PMID 30537791、19005354 只讀摘要。MedlinePlus、AAOS、SVS 是轉述,不逐字引。
- 實際列印(3 條建議全選、A4):只印中文 2 頁;中英並列 5 頁,其中第 3 頁只有「立即就醫」標題。原因是 patient-education.css 不准警訊框跨頁;在暫存副本改成「每一條不拆、標題不落單」後,中英並列 3 頁、只印英文 2 頁。樣式檔由工程視窗改,本分支沒有動。

## 01 建議一:輕鬆活動

- 底稿:Use light active recovery such as easy walking and gentle mobility work while gradually progressing training volume; stop if pain is sharp, asymmetric, or worsening.
- 底稿中文:可進行輕鬆散步與溫和關節活動等低強度主動恢復，並循序漸進調整訓練量；若出現尖銳痛、不對稱腫痛或持續惡化應立即停止。
- **改後英文**:If the soreness is mild and you have none of the warning signs on this sheet, keep moving gently, such as easy walking. When it settles, start again slowly and build up little by little.
- **改後中文**:痠痛輕微、也沒有這張單子上的任何警訊時，可以做輕鬆的活動，例如慢慢散步。等痠痛緩解後，再從少量開始，慢慢加回訓練量。
- 依據:PMID 29755363(主動恢復可減輕運動後痠痛);MedlinePlus Muscle aches(散步、慢慢加量)
- 狀態:SOL 沒看過這句
- 為什麼改:加上「沒有警訊才做」,並比照下背痛模組的散步建議,要先確認跌倒風險。尖銳痛就停,搬到「停下來」,每張都會印。

## 02 建議二:喝水

- 底稿:Rehydrate steadily after exercise (unless fluid-restricted by your clinician) and monitor symptoms; typical delayed-onset muscle soreness peaks at 48 to 72 hours and gradually improves. Note that normal urine color does not rule out rhabdomyolysis.
- 底稿中文:運動後穩定補充水分（若無醫囑限水）並留意身體症狀；一般延遲性肌肉痠痛通常於四十八至七十二小時達高峰後逐步緩解。請注意：尿液顏色正常並不能排除橫紋肌溶解症。
- **改後英文**:Drink water before, during and after exercise. If your doctor has told you to limit fluids, follow that limit instead.
- **改後中文**:運動前、運動中、運動後都要喝水。如果醫師要你限制水分，就照醫師說的量。
- 依據:MedlinePlus Muscle aches(運動前、中、後都喝水)、Rhabdomyolysis;CDC 降低風險頁(保持水分)
- 狀態:SOL 沒看過這句
- 為什麼改:底稿一條講三件事,拆成兩條。「尿色正常也不能排除」搬到急診那條,每張都會印。

## 03 建議三:痠痛通常怎麼走(新拆出來)

- 底稿:Rehydrate steadily after exercise (unless fluid-restricted by your clinician) and monitor symptoms; typical delayed-onset muscle soreness peaks at 48 to 72 hours and gradually improves. Note that normal urine color does not rule out rhabdomyolysis.
- 底稿中文:運動後穩定補充水分（若無醫囑限水）並留意身體症狀；一般延遲性肌肉痠痛通常於四十八至七十二小時達高峰後逐步緩解。請注意：尿液顏色正常並不能排除橫紋肌溶解症。
- **改後英文**:Ordinary soreness after exercise is usually worst at 48 to 72 hours, then eases. A serious muscle injury can also start hours to days later, so timing alone cannot tell them apart. Check the warning signs on this sheet every day until the soreness is gone.
- **改後中文**:一般的運動後痠痛，通常在 48 到 72 小時最明顯，之後慢慢好轉。但嚴重的肌肉損傷也可能過幾小時到幾天才出現症狀，不能只看時間分辨。痠痛消失之前，請每天對照這張單子上的警訊。
- 依據:PMID 30537791(48–72 小時最明顯);CDC 症狀頁(症狀可能過幾小時到幾天才出現)
- 狀態:SOL 已核准的門檻(C1-02、C1-11)
- 為什麼改:底稿把「48–72 小時」掛在 CDC 與 MedlinePlus,那兩頁都沒寫痠痛幾小時最明顯;換成真正的出處。

## 04 打 911(一)

- 底稿:Call 911 or seek emergency care immediately for dark tea-colored or cola-colored urine, rapidly worsening muscle weakness, severe worsening muscle swelling or hardness, inability to move a limb, or minimal urination after intense exercise to rule out rhabdomyolysis (note: normal urine color does not rule out rhabdomyolysis).
- 底稿中文:若劇烈運動後出現深茶色或可樂色尿液、快速加重的肌肉無力、肌肉嚴重腫脹發硬、肢體無法活動或尿量銳減，請立即撥打 911 或前往急診排除橫紋肌溶解症（請注意：尿液顏色正常並不能排除橫紋肌溶解症）。
- **改後英文**:If post-exercise muscle pain is accompanied by new muscle weakness (an actual loss of muscle strength rather than ordinary fatigue) or reduced urine output compared with usual, call 911 or the local emergency number immediately. Do not wait for weakness to worsen or urine output to decrease dramatically.
- **改後中文**:運動後肌肉疼痛若合併新出現的肌肉無力（實際肌力下降，而非單純疲倦）或尿量比平常減少，立即撥打911或當地急救電話。不要等待無力加重或尿量銳減才求助。
- 依據:SOL C1 覆審 Q-B 定稿,逐字;MedlinePlus Muscle aches
- 狀態:SOL 已核准,逐字
- 為什麼改:底稿要「快速加重的無力」「尿量銳減」才打 911。SOL 列為發布前必改。

## 05 打 911(二)

- 底稿:沒有
- **改後英文**:Also call 911 for muscle pain with any of these: a body part you cannot move; trouble breathing or swallowing; chest pain, a new pounding or irregular heartbeat, fainting or a seizure; vomiting; sudden weight gain or swelling from fluid; a very stiff neck or high fever.
- **改後中文**:肌肉痛合併以下任何一項，也要立刻打 911：身體某個部位不能動；呼吸或吞嚥困難；胸痛、新出現的心悸（心跳很重或不規則）、昏倒或抽搐；嘔吐；體重突然增加或水腫；脖子很僵硬或發高燒。
- 依據:MedlinePlus Muscle aches、Heart palpitations;CDC 治療頁(心律不整、抽搐)
- 狀態:SOL 已核准的門檻(C1-04、C1-13)
- 為什麼改:底稿只有「肢體無法活動」。高燒原本寫成當日就醫,MedlinePlus 列在 911。

## 06 去急診(一)

- 底稿:同 04
- **改後英文**:Stop exercising and go to the emergency room now for any one of these: pain much worse than expected for what you did; dark urine, like tea or cola; or unusual tiredness that keeps you from things you could do before. Ask for a CK (creatine kinase) blood test, repeated if needed. Normal urine color or one early normal CK test does not rule out a serious muscle injury (rhabdomyolysis).
- **改後中文**:有以下任何一項，立刻停止運動並去急診：痛得遠超過這次活動該有的程度；尿色變深，像茶或可樂；異常疲倦，連平常做得到的事都做不完。請急診抽血檢查 CK（肌酸激酶），必要時重複檢查。尿色正常，或早期一次 CK 正常，都不能排除嚴重的肌肉損傷（橫紋肌溶解症）。
- 依據:CDC 症狀頁(三大症狀、尿液檢查不準、要重複驗 CK)
- 狀態:SOL 已核准的門檻(C1-03、C1-10、C1-11)
- 為什麼改:底稿漏了三大症狀裡的兩個:痛得超過預期、異常疲倦。

## 07 去急診(二)

- 底稿:同 04
- **改後英文**:Also go to the emergency room now for any one of these: severe muscle pain that has no clear cause, starts suddenly, or keeps getting worse; severe pain that gets much worse when the muscle is stretched, especially with swelling, tightness or tingling; an arm or leg that suddenly turns pale, cold or numb; or redness and swelling spreading quickly with severe pain. If you cannot get there safely, call 911.
- **改後中文**:有以下任何一項，也要立刻去急診：找不到原因、突然發作，或一直加重的劇烈肌肉痛；已經很痛，一拉到那塊肌肉又痛得更厲害，特別是又腫、又緊或刺麻時；手或腳突然變蒼白、冰冷或麻木；紅腫很快擴散，而且非常痛。沒辦法安全到急診，就打 911。
- 依據:AAOS Compartment Syndrome;SVS Acute Limb Ischemia;CDC Necrotizing Fasciitis
- 狀態:SOL 已核准的門檻(C1-06、C1-14)
- 為什麼改:底稿要「嚴重腫脹發硬」才算。SOL 的 P0:不明原因的劇痛要去急診;不可寫成腫脹、劇痛、加重要同時出現。

## 08 當天聯絡醫師

- 底稿:Seek same-day medical evaluation for severe muscle pain accompanied by fever, rash, signs of infection, or swelling after a tick bite or new medication.
- 底稿中文:若劇烈肌肉疼痛伴隨發燒、皮疹、感染徵兆，或於蜱蟲叮咬或新用藥物後出現腫痛，請於當日就醫評估。
- **改後英文**:If you have none of the signs above, contact a medical provider the same day if: the sore area is red, warm or swollen; you have a tick bite or a rash; you have new pain where your circulation was already poor; or the pain began after you started a medicine or changed its dose, such as a statin (a cholesterol medicine). Ask the prescriber that same day whether to pause it.
- **改後中文**:沒有上面的警訊，但有以下任何一項，當天就聯絡醫師：痠痛的地方發紅、發熱或腫起來；被蜱蟲叮咬過，或出現皮疹；原本血液循環就不好的地方，出現新的疼痛；開始用某種藥或改變劑量後才痛，例如降膽固醇的 statin。那種藥要不要先停，當天就問開藥醫師。
- 依據:MedlinePlus Muscle aches(感染、蜱蟲、皮疹、循環不良、新藥或改劑量「例如 statin」);LIPITOR 標籤的病人須知(不明原因肌肉痛要立刻聯絡醫師)
- 狀態:SOL 已核准的門檻(C1-06);statin 沒有照 C1-05 寫「先暫停」,原因見下
- 為什麼改:底稿把劇痛加發燒放在這一級,太低;移到急診與 911。**statin 這句跟卡片不同**:`sym.myalgia` 卡是給醫師看的,寫「先暫停、當天聯絡」(SOL C1-05);這張直接給病人,只寫「要不要先停,當天就問開藥醫師」,不由診所叫病人自己停處方藥。

## 09 預約就診

- 底稿:Follow up routinely if muscle pain persists beyond 3 days without improvement or recurs with minimal exertion.
- 底稿中文:若肌肉痠痛持續超過三天仍未改善，或於極輕微活動後即反覆發作，請安排門診評估。
- **改後英文**:Make an appointment if you have none of the signs above but the soreness lasts more than 3 days, or muscle pain keeps coming back after light activity. If a sign above appears, do not wait.
- **改後中文**:沒有上面任何警訊，但痠痛超過 3 天，或輕微活動後肌肉痛一再發作，請預約就診。一出現上面的警訊，就不要等到預約的日子。
- 依據:MedlinePlus Muscle aches(超過 3 天);MedlinePlus Genetics(有些肌肉疾病一運動就痛)
- 狀態:SOL 已核准的門檻(C1-02、C1-06);「輕微活動後一再發作」SOL 沒看過,放在這一級是臨床判斷
- 為什麼改:加上「出現警訊就不要等到預約的日子」。

## 10 請不要(一)

- 底稿:沒有
- **改後英文**:If you have any sign that calls for 911 or the emergency room, do not exercise, get a massage, or have acupuncture. Get medical care first.
- **改後中文**:出現任何要打 911 或去急診的警訊時，不要運動、按摩、推拿或針灸，先就醫。
- 依據:臨床安全規定,不是研究結論;CDC(停止活動、立即就醫)
- 狀態:SOL 已核准的門檻(C1-16)
- 為什麼改:底稿沒有這句。這張單子是在針灸診所發的。

## 11 請不要(二)

- 底稿:Do not resume intense eccentric or high-heat workouts while severe muscle swelling or dark urine is present.
- 底稿中文:若出現明顯肌肉腫脹或深色尿液，切勿繼續劇烈或高溫運動。
- **改後英文**:While you are still in pain, do not do high-impact exercise, lift weights, or exercise in the heat.
- **改後中文**:還在痛的時候，不要做高衝擊運動或重量訓練，也不要在很熱的地方運動。
- 依據:MedlinePlus Muscle aches(還在痛時避免高衝擊與重訓);CDC 降低風險頁(避免過熱)
- 狀態:SOL 沒看過這句
- 為什麼改:底稿只禁止「劇烈離心或高溫運動」,還要「明顯腫脹或深色尿」才算,會讓人以為有警訊時仍可做輕的運動。

## 12 請不要(三)

- 底稿:沒有
- **改後英文**:If you are recovering from rhabdomyolysis, do not go back to exercise, massage or acupuncture until your treating doctor agrees.
- **改後中文**:橫紋肌溶解症還在恢復的人，要等主治醫師同意，才能恢復運動、按摩、推拿或針灸。
- 依據:PMID 19005354;CDC 降低風險頁(醫師同意後才回去工作)
- 狀態:SOL 已核准的門檻(C1-16)
- 為什麼改:底稿沒有這句。

## 13 停下來

- 底稿:Stop training immediately and seek emergency medical care if urine darkens, muscle swelling escalates, or muscle weakness worsens rapidly—even if urine color looks normal.
- 底稿中文:若尿色變深、肌肉腫痛加劇或肌肉無力快速加重，即使尿液顏色看似正常，也請立即停止訓練並緊急就醫。
- **改後英文**:Stop right away if the pain turns sharp, gets worse, or one side swells more than the other, or if any warning sign on this sheet appears, even if your urine looks normal.
- **改後中文**:變成尖銳痛、越來越痛、有一邊比另一邊腫，或出現這張單子上的任何警訊，就立刻停下來，尿色看起來正常也一樣。
- 依據:CDC Rhabdomyolysis and Work(停止活動、立即就醫);「尖銳痛、一邊比另一邊腫」沒有直接來源,底稿建議一原有,保守保留
- 狀態:SOL 已核准的門檻(C1-03、C1-10);尖銳痛、單邊腫 SOL 沒看過
- 為什麼改:底稿要「無力快速加重」「腫痛加劇」才停。底稿寫在建議一的停止條件併進來,每張都會印。

## 14 離開前請病人說說看

- 底稿:What urine color or swelling signs after hard exercise mean you must seek emergency medical care?
- 底稿中文:劇烈運動後出現哪些尿液顏色或腫脹表現時必須立即前往急診？
- **改後英文**:Which signs after exercise mean you should call 911, and which mean you should go to the emergency room?
- **改後中文**:運動後出現哪些情況要打 911？哪些情況要馬上去急診？
- 依據:內容來自 04–07
- 狀態:SOL 沒看過這句
- 為什麼改:底稿只問尿色和腫脹,漏掉無力與尿量。

## 來源網址

- MedlinePlus: Muscle aches — https://medlineplus.gov/ency/article/003178.htm
- MedlinePlus: Rhabdomyolysis — https://medlineplus.gov/ency/article/000473.htm
- CDC/NIOSH: Signs and Symptoms of Rhabdomyolysis — https://www.cdc.gov/niosh/rhabdo/signs-symptoms/index.html
- CDC/NIOSH: Reducing Risk for Rhabdomyolysis — https://www.cdc.gov/niosh/rhabdo/prevention/index.html
- CDC/NIOSH: Rhabdomyolysis and Work — https://www.cdc.gov/niosh/rhabdo/about/index.html
- CDC/NIOSH: Treatment of Rhabdomyolysis — https://www.cdc.gov/niosh/rhabdo/treatment/index.html
- MedlinePlus: Heart palpitations — https://medlineplus.gov/ency/article/003081.htm
- AAOS OrthoInfo: Compartment Syndrome — https://orthoinfo.aaos.org/en/diseases--conditions/compartment-syndrome/
- Society for Vascular Surgery: Acute Limb Ischemia — https://vascular.org/patients-and-referring-physicians/conditions/acute-limb-ischemia
- CDC: About Necrotizing Fasciitis — https://www.cdc.gov/group-a-strep/about/necrotizing-fasciitis.html
- MedlinePlus Genetics: Glycogen storage disease type V — https://medlineplus.gov/genetics/condition/glycogen-storage-disease-type-v/
- LIPITOR (atorvastatin), section 17 and Patient Information, muscle problems — https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a60cc18b-0631-4cf0-b021-9f52224ece65
- PMID 29755363 — Dupuy et al., Front Physiol 2018 (99 studies; full text PMC5932411)
- PMID 30537791 — Advances in Delayed-Onset Muscle Soreness Part I, 2018 (abstract)
- PMID 19005354 — Return to physical activity after exertional rhabdomyolysis, 2008 (abstract)
