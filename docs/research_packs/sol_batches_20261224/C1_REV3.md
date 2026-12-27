SOL，這是 C1 的覆審稿 revision 3。你裁 REVISE 的 12 條都已照你的定稿改好；C1-01、04、07、11 你兩項都核准，文字沒有動，不必重審。

檔案：分支 claude/sol-c1-verdict-20261224，data/staging/package08/r4_cards/p08_r4_cards.patch.json（revision 3）
裁定原文已存：docs/research_packs/sol_batches_20261224/sol_verdict_c1_20261224.md

**我的更正**：CDC「Rhabdomyolysis and Work」確實有 Compartment syndrome 專段，你是對的，是我讀漏了。來源保留，並加上 AAOS。
新來源我都打開讀過：ACC 工具、LIPITOR 標籤 5.1（DailyMed setid a60cc18b-0631-4cf0-b021-9f52224ece65）、SVS、CDC 壞死性筋膜炎、AAST 共識、CDC 治療頁、AHA、AAOS，支持你的改法。

回覆格式：12 條每條一行，內容與臨床安全分開：
C1-02|內容:APPROVE 或 REVISE 或 REJECT 或 HOLD|臨床安全:APPROVE 或 REVISE 或 REJECT 或 HOLD|理由一句|若 REVISE，完整中英文定稿
接著：
CARD|sym.myalgia|內容:…|臨床安全:…|條件
CARD|cond.rhabdomyolysis|內容:…|臨床安全:…|條件
整卡裁定請把已核准的 4 條一起算進去，直接寫這張卡現在能不能入庫。另外請回答：
Q-A：C1-15 的「可介入／不可改變」標籤是否都同意？
Q-B：衛教模組 edu.post_exercise_soreness 目前寫「快速加重的肌肉無力」「尿量銳減」才打 911 或去急診。依你的分級，是否應改成「肌肉無力」「尿量比平常少」就打 911？

### C1-02|sym.myalgia|inquiry
改前中文：部位：局部痠痛多與使用過度、受傷有關;全身痠痛要想到感染、藥物或全身性疾病 / 時間：活動當下或之後開始;運動後延遲性痠痛約在 48–72 小時最明顯。橫紋肌溶解症的症狀也可能數小時到數天後才出現,時間吻合不能排除 / 誘因：新的或過量的運動、高溫下勞動、外傷、最近開始或調整藥物(例如 statin)、蜱蟲叮咬 / 伴隨症：痛是否超過活動量應有的程度、能否完成平常的活動;無力、深色尿、尿量減少、水腫、嘔吐、發燒、皮疹、呼吸或吞嚥困難 / 病程：超過 3 天,應聯絡醫師評估
改後中文：部位：局部痠痛可能與使用過度或受傷有關；全身痠痛須考慮感染、藥物或全身性疾病 / 時間：症狀可於活動當下或之後出現；延遲性肌肉痠痛通常於運動後48–72小時最明顯，但橫紋肌溶解症亦可於數小時至數天後發病，不能單憑時間排除 / 誘因：新的或過量的運動、高溫暴露、外傷、擠壓傷、長時間不動或手術、癲癇發作、近期感染、脫水、酒精或其他物質使用、近期開始或調整的藥物及可能的藥物交互作用、蜱蟲叮咬 / 伴隨症：疼痛是否超過預期、是否出現異常疲倦或實際肌力下降、深色尿、尿量減少、水腫、嘔吐、發燒、皮疹、呼吸或吞嚥困難 / 病程：無急症警訊但症狀持續超過3天者，應聯絡醫師；若出現紅旗警訊，不得等待滿3天
改後英文：Location: Localized muscle pain may be associated with overuse or injury; widespread pain warrants consideration of infection, medication effects, or systemic disease / Timing: Symptoms may develop during or after activity. Delayed-onset muscle soreness typically peaks 48–72 hours after exercise, but rhabdomyolysis may also develop hours to days later; timing alone cannot exclude it / Triggers: New or excessive exercise, heat exposure, trauma, crush injuries, prolonged immobilization or surgery, seizures, recent infection, dehydration, alcohol or other substance use, recently initiated or adjusted medications and potential drug interactions, and tick bites / Accompanying signs: Pain greater than expected, unusual fatigue or actual loss of muscle strength, dark urine, reduced urine output, swelling, vomiting, fever, rash, and breathing or swallowing difficulties / Course: Contact a medical provider if symptoms persist beyond three days without emergency warning signs. Do not wait three days if red flags are present
說明：文字照你的定稿；欄位標題沿用全庫既有的「伴隨症」「Accompanying signs」。

### C1-03|sym.myalgia|red_flags 1
改前中文：肌肉痛明顯超過活動量應有的程度、茶色或可樂色尿、或做不完平常做得到的運動,任何一項 → 停止運動,立即就醫抽血驗 CK,排除橫紋肌溶解症;尿色正常不能排除
改後中文：肌肉疼痛明顯超過活動量應有的程度、茶色或可樂色尿、異常疲倦而無法完成平常做得到的活動，任何一項出現時，應立即停止活動並前往急診評估是否為橫紋肌溶解症，包括抽血檢驗CK及必要的重複檢驗。尿色正常或早期CK正常不能排除本病。若出現肌肉無力或其他須呼叫急救的警訊，立即撥打911或當地急救電話。
改後英文：Muscle pain substantially greater than expected for the activity, tea- or cola-colored urine, or unusual fatigue preventing completion of previously manageable activities warrants immediately stopping activity and going to an emergency department for evaluation of possible rhabdomyolysis, including CK testing and repeat testing when indicated. Normal urine color or an initially normal CK level does not exclude rhabdomyolysis. If muscle weakness or other emergency-service warning signs are present, call 911 or the local emergency number immediately.
說明：逐字照定稿。

### C1-05|sym.myalgia|red_flags 3
改前中文：最近開始或調整 statin 等藥物後出現肌肉痛 → 聯絡開藥醫師,不要自行停藥;合併上面任何一項時,先照上面處理
改後中文：服用statin期間出現新發且原因不明、疑與藥物相關的肌肉疼痛或其他肌肉症狀，應暫停statin並於當日聯絡開藥醫師評估。若出現疑似橫紋肌溶解症或其他急症警訊，立即依警訊前往急診或撥打911，不得等待開藥醫師回覆。未經醫師評估，不自行恢復statin。若懷疑其他藥物引起肌肉疼痛，應於當日聯絡開藥醫師，依個別藥物及病情決定是否調整，急症處理優先。
改後英文：If new, unexplained muscle pain or other muscle symptoms potentially related to statin therapy develop, temporarily stop the statin and contact the prescriber for evaluation that day. If rhabdomyolysis or other emergency warning signs are suspected, immediately seek emergency department care or call 911 as appropriate; do not wait for the prescriber's response. Do not restart the statin without medical evaluation. If another medication is suspected of causing muscle pain, contact the prescriber that day for medication-specific guidance. Emergency care takes priority.
說明：逐字照定稿。

### C1-06|sym.myalgia|red_flags 4
改前中文：痛超過 3 天、原因不明的劇痛、痛處紅腫、痛在循環不良的部位、蜱蟲叮咬或皮疹 → 聯絡醫師評估
改後中文：原因不明的劇烈肌肉疼痛、突然發作或快速加重的劇痛、肢體突然蒼白冰冷或麻木、局部紅腫迅速擴散並伴隨劇痛，應立即前往急診。循環不良部位出現新的疼痛、局部紅熱腫痛、蜱蟲叮咬或皮疹，應於當日聯絡醫師評估。無其他警訊但肌肉疼痛超過3天者，應聯絡醫師。若合併須呼叫急救的警訊，立即撥打911或當地急救電話。
改後英文：Severe unexplained muscle pain, sudden or rapidly worsening severe pain, sudden pallor, coldness or numbness of a limb, or rapidly spreading redness and swelling accompanied by severe pain requires immediate emergency department evaluation. New pain in an area with impaired circulation, localized redness, warmth and swelling, a tick bite, or a rash warrants contacting a medical provider that day. Contact a provider if muscle pain persists beyond three days without other warning signs. If emergency-service warning signs are present, call 911 or the local emergency number immediately.
說明：逐字照定稿。

### C1-08|cond.rhabdomyolysis|western_context
改前中文：診斷主要靠抽血驗肌酸激酶(CK)。沒有公認的單一診斷值,常以正常上限的 3–5 倍為參考。CK 不一定馬上升高,需要重複抽血看趨勢。尿液試紙不能用來排除:肌紅蛋白很快被清除,可能驗不到。熱抽筋、脫水與其他熱傷害可有相同症狀,只能靠抽血分辨。治療重點是及早補液,並處理電解質異常與腎損傷,部分病人需要透析。此處僅供文件對照,不是治療指示。
改後中文：橫紋肌溶解症的診斷須結合臨床表現、病史及血清肌酸激酶（CK）檢驗；目前沒有適用於所有情況的單一診斷門檻，常用的共識參考值為CK超過正常值上限5倍或超過1,000 IU/L。早期CK可能尚未升高，單次正常結果不能排除本病，須由醫師安排必要的重複檢驗並追蹤趨勢。CK數值不能單獨判定疾病嚴重程度或腎損傷風險，亦須評估腎功能、電解質及必要的心電圖。尿液試紙陰性或尿色正常不能排除本病。熱傷害、脫水與橫紋肌溶解症可能有相似表現，亦可能同時存在，須由醫療人員評估。醫療處置包括及早評估補液需求、必要時靜脈輸液、監測並處理電解質異常及腎損傷；部分病人需透析。本段僅供臨床知識與文件對照，不作為自行治療指示。
改後英文：Diagnosis of rhabdomyolysis requires correlation of clinical findings and history with serum creatine kinase (CK) testing. No single diagnostic threshold applies to every situation; commonly used consensus reference criteria include CK above five times the upper limit of normal or above 1,000 IU/L. CK may not yet be elevated early in the course, and one normal result does not exclude rhabdomyolysis. Clinicians should arrange repeat testing and trend monitoring when indicated. CK alone cannot establish disease severity or kidney injury risk; renal function, electrolytes, and an ECG when indicated must also be assessed. A negative urine dipstick or normal urine color does not exclude rhabdomyolysis. Heat-related illness, dehydration, and rhabdomyolysis may present similarly and may coexist, requiring medical evaluation. Medical management includes early assessment of fluid requirements, intravenous fluids when indicated, and monitoring and management of electrolyte disturbances and kidney injury. Some patients require dialysis. This section provides clinical knowledge and documentation context only, not self-treatment instructions.
說明：逐字照定稿。

### C1-09|cond.rhabdomyolysis|western_pathology
改前中文：肌肉損傷後,肌紅蛋白釋入血液並由腎臟過濾,其分解產物可傷害腎臟細胞;同時釋出的電解質(例如鉀)可造成危險的心律不整。原因分為創傷性(擠壓傷、長時間不動)與非創傷性(過度體力活動、病毒感染、代謝性肌病、藥物或物質、癲癇發作、遺傳疾病)。
改後中文：骨骼肌損傷後，肌紅蛋白及其他細胞內容物進入血液；肌紅蛋白相關的腎毒性及其他病理機轉可造成急性腎損傷。肌肉細胞釋出的鉀等電解質亦可能導致危險的心律不整。病因包括創傷或擠壓傷、長時間不動或肌肉受壓、過度體力活動、感染、代謝性肌病、藥物或其他物質、癲癇發作及遺傳性肌肉疾病。
改後英文：Following skeletal muscle injury, myoglobin and other cellular contents enter the bloodstream. Myoglobin-related nephrotoxicity and other pathological mechanisms may cause acute kidney injury. Electrolytes released from injured muscle cells, including potassium, may cause dangerous cardiac arrhythmias. Causes include trauma or crush injuries, prolonged immobilization or muscle compression, excessive physical exertion, infections, metabolic myopathies, medications or other substances, seizures, and inherited muscle disorders.
說明：逐字照定稿。

### C1-10|cond.rhabdomyolysis|red_flags 1
改前中文：運動或勞動後,出現以下任何一項:肌肉痛明顯超過活動量應有的程度、深色尿(茶色或可樂色)、異常無力或疲倦到做不完平常做得到的活動。停止活動,立即就醫抽血驗 CK,不要當成一般運動後痠痛
改後中文：無論是否有運動或勞動史，出現肌肉疼痛明顯超過預期、茶色或可樂色尿、異常疲倦而無法完成平常做得到的活動，任何一項均應立即停止活動並前往急診，評估是否為橫紋肌溶解症及進行CK檢驗。不得將症狀直接視為一般運動後痠痛。若出現肌肉無力、肢體無法活動或其他須呼叫急救的警訊，立即撥打911或當地急救電話。
改後英文：Regardless of whether exercise or physical work preceded the symptoms, muscle pain substantially greater than expected, tea- or cola-colored urine, or unusual fatigue preventing completion of normal activities warrants immediately stopping activity and going to an emergency department for evaluation of possible rhabdomyolysis and CK testing. Do not assume that these symptoms are ordinary post-exercise soreness. If muscle weakness, inability to move a body part, or other emergency-service warning signs are present, call 911 or the local emergency number immediately.
說明：逐字照定稿。

### C1-12|cond.rhabdomyolysis|red_flags 3
改前中文：尿量明顯減少:可能已有腎損傷,立即急診
改後中文：尿量比平常減少：可能已有急性腎損傷或其他嚴重併發症，立即撥打911或當地急救電話。
改後英文：Urine output below the person's usual level may indicate acute kidney injury or another serious complication. Call 911 or the local emergency number immediately.
說明：逐字照定稿。

### C1-13|cond.rhabdomyolysis|red_flags 4
改前中文：心悸、昏厥或抽搐:可能為電解質異常或心律不整,立即撥打急救電話
改後中文：疑似橫紋肌溶解症時，若出現新發心悸、昏厥、抽搐、嘔吐、胸痛或呼吸困難，可能代表電解質異常、心律不整或其他嚴重併發症，立即撥打911或當地急救電話。
改後英文：In suspected rhabdomyolysis, new palpitations, fainting, seizures, vomiting, chest pain, or difficulty breathing may indicate electrolyte disturbances, cardiac arrhythmias, or other serious complications. Call 911 or the local emergency number immediately.
說明：逐字照定稿。

### C1-14|cond.rhabdomyolysis|red_flags 5
改前中文：患肢腫脹、疼痛劇烈且持續加重:須排除腔室症候群,立即急診
改後中文：患肢出現明顯超過傷勢預期的疼痛、持續加重的劇痛或肌肉被牽拉時疼痛顯著加劇，尤其伴隨局部腫脹、緊繃或刺麻感時，須警覺急性腔室症候群並立即前往急診。麻木、肌力下降或癱瘓可能代表嚴重或較晚期的神經肌肉損傷，不得等待這些症狀出現才就醫。若出現肌肉無力、肢體無法活動或無法安全前往急診，立即撥打911或當地急救電話。
改後英文：Limb pain substantially greater than expected for the injury, progressively worsening severe pain, or markedly increased pain when the affected muscles are stretched, particularly with swelling, tightness, or tingling, raises concern for acute compartment syndrome and requires immediate emergency department evaluation. Numbness, loss of muscle strength, or paralysis may indicate severe or advanced neuromuscular injury. Do not wait for these symptoms to develop before seeking care. If muscle weakness, inability to move the limb, or inability to travel safely to the emergency department is present, call 911 or the local emergency number immediately.
說明：逐字照定稿。

### C1-15|cond.rhabdomyolysis|risk_factors
改前中文：創傷或擠壓傷；劇烈或過度的體力活動；高溫環境；statin 類降血脂藥(是否調整由開藥醫師決定,不要自行停藥)；古柯鹼、安非他命、海洛因、PCP 等物質；遺傳性肌肉疾病；癲癇發作、某些感染、低血磷或低血鉀
改後中文：
1. 創傷或擠壓傷［不可改變］
2. 長時間不動、肌肉受壓或長時間手術［可介入］
3. 劇烈或過度體力活動［可介入］
4. 高溫暴露［可介入］
5. statin及其他相關藥物或藥物交互作用。服用statin期間出現疑與藥物相關的新發、不明原因肌肉症狀，應暫停statin並當日聯絡開藥醫師；疑似急症時立即就醫，不得等待。未經醫師評估，不自行恢復statin［可介入］
6. 古柯鹼、安非他命、海洛因、PCP等物質［可介入］
7. 過量飲酒［可介入］
8. 癲癇發作［可介入］
9. 某些感染［可介入］
10. 低血磷與低血鉀（可由醫療人員評估及矯正）［可介入］
11. 嚴重脫水（可能加重病情與腎損傷風險）［可介入］
12. 遺傳性肌肉疾病［不可改變］
改後英文：
1. Trauma or crush injuries［fixed］
2. Prolonged immobilization, muscle compression, or lengthy surgery［modifiable］
3. Intense or excessive physical exertion［modifiable］
4. Heat exposure［modifiable］
5. Statins and other implicated medications or drug interactions. If new, unexplained muscle symptoms potentially related to statin use develop, temporarily stop the statin and contact the prescriber that day. Seek immediate care if an emergency is suspected. Do not restart the statin without medical evaluation［modifiable］
6. Substances such as cocaine, amphetamines, heroin, and PCP［modifiable］
7. Excessive alcohol use［modifiable］
8. Seizures［modifiable］
9. Certain infections［modifiable］
10. Low phosphate and potassium levels (potentially correctable; require medical evaluation)［modifiable］
11. Severe dehydration (may worsen the condition and increase kidney injury risk)［modifiable］
12. Inherited muscle diseases［fixed］
說明：這欄必須逐項存，所以把你的段落拆成 12 項；每項一定要標「可介入」或「不可改變」，沒有第三種。你裁了低血磷、低血鉀與遺傳疾病；其餘是我填的，請特別確認：長時間不動或手術、癲癇發作、某些感染、過量飲酒、嚴重脫水我標「可介入」。「不應歸為不可改變因素」是給工程的指示，改用標籤呈現，不印在卡上。

### C1-16|cond.rhabdomyolysis|acupuncture_scope
改前中文：不適用。這是需要緊急就醫的疾病,針灸證據未評估。懷疑本病時不施針、不按摩患處,先轉急診。由急診、腎臟科或內科主治。恢復後何時重新運動由主治醫師決定
改後中文：［適用範圍］疑似或急性橫紋肌溶解症不適用於針灸、推拿或按摩處置。本限制屬於臨床安全與轉診政策，並非對針灸療效的研究結論；目前本卡尚未完成相關針灸證據評估。［注意］應立即停止活動並轉送急診評估；符合急救警訊者，立即撥打911或當地急救電話。不得以任何輔助療法延誤緊急醫療。［共同處置］恢復期是否適合重新運動或接受輔助療法，須由主治醫師依病情及恢復狀況評估。
改後英文：[Scope] Acupuncture, manual therapy, and massage are not appropriate interventions for suspected or acute rhabdomyolysis. This restriction represents a clinical safety and referral policy, not a conclusion from acupuncture efficacy research; acupuncture evidence has not been evaluated for this card. [Precautions] Stop activity immediately and arrange emergency department evaluation. Call 911 or the local emergency number if emergency-service warning signs are present. Complementary therapies must not delay emergency medical care. [Co-management] Resumption of exercise or consideration of complementary therapies during recovery requires assessment by the treating physician.
說明：你的句子全部保留，依卡片三個欄位分開放，順序有調整。
