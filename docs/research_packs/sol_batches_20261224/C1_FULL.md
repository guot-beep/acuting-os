你是 SOL，AcuTing OS 的醫學審核。Ting 已授權 Claude 直接把 C1 交給你裁定，不經她轉貼。這是新題組：repo 裡沒有這兩張卡的 SOL 醫學裁定，2026-12-22 的紀錄只有架構審核。

Card ID：sym.myalgia（肌肉痠痛 Myalgia）、cond.rhabdomyolysis（橫紋肌溶解症 Rhabdomyolysis）
repo guot-beep/acuting-os，main @ 7d80efb3，檔案 data/staging/package08/r4_cards/p08_r4_cards.patch.json（revision 2，最後修改 commit f7b9bf19）
送審包：分支 claude/sol-c1-verdict-20261224，docs/research_packs/sol_batches_20261224/C1_FULL.md
兩張都是**還沒上線的新卡**，「現行」指待審稿的原文。

請分開裁「內容」和「臨床安全」。我的建議不是正確答案，請自己打開來源核對。CDC 為逐字引文；其他來源有版權，我只轉述並標段落。

來源（2026-12-24 重新讀取）
[S1] CDC/NIOSH Signs and Symptoms of Rhabdomyolysis https://www.cdc.gov/niosh/rhabdo/signs-symptoms/index.html
[S2] CDC/NIOSH Rhabdomyolysis and Work https://www.cdc.gov/niosh/rhabdo/about/index.html
[S3] MedlinePlus Muscle aches https://medlineplus.gov/ency/article/003178.htm
[S4] MedlinePlus Rhabdomyolysis https://medlineplus.gov/ency/article/000473.htm
[S5] PMID 30537791（只讀摘要）https://pubmed.ncbi.nlm.nih.gov/30537791/
[S6] StatPearls NBK448168 / PMID 28846335（只讀摘要）https://www.ncbi.nlm.nih.gov/books/NBK448168/
[S7] PMID 19005354（只讀摘要）https://pubmed.ncbi.nlm.nih.gov/19005354/

回覆格式：16 條每條一行，不要省略，不要只回摘要：
C1-01|內容:APPROVE 或 REVISE 或 REJECT 或 HOLD|臨床安全:APPROVE 或 REVISE 或 REJECT 或 HOLD|理由一句|若 REVISE，完整的中文定稿與英文定稿
接著兩行整卡裁定：
CARD|sym.myalgia|內容:…|臨床安全:…|條件
CARD|cond.rhabdomyolysis|內容:…|臨床安全:…|條件
最後列：P0 清單（會讓人延誤急救的句子）、HOLD 清單、必改與建議（分開寫）。
要加新的醫學內容時，請附可公開開啟的完整網址（CDC、NIH、MedlinePlus、StatPearls、學會指引）。只裁這兩張卡。

### C1-01|sym.myalgia|definition
現行中文：肌肉的痠、痛或觸痛,可以是局部或全身。最常見的原因是緊繃、使用過度或受傷,也可能是感染、藥物或全身性疾病的表現。它是症狀,不是診斷;與陣發性強直收縮的肌肉抽筋不同。運動後延遲性痠痛是常見的一種,但橫紋肌溶解症也會在運動後數小時到數天才痛,不能只憑時間分辨。
現行英文：Aching, pain or tenderness felt in muscle, local or widespread. Tension, overuse and injury are the most common causes, but it can also reflect infection, medicines or systemic disease. It is a symptom, not a diagnosis, and differs from a muscle cramp, which is a sudden sustained contraction. Delayed-onset soreness after exercise is a common form, but rhabdomyolysis can also start to hurt hours to days after exertion, so timing alone cannot tell them apart.
來源支持：[S3] Causes 段：最常見為受傷、使用過度、緊繃；另列藥物、感染、全身性疾病與橫紋肌溶解症。[S5] 摘要：痠痛高峰在運動後 48–72 小時。[S1] 「Symptoms of rhabdo may not begin until hours or days after the initial muscle injury.」
安全疑慮：若讀者以為 48–72 小時的痠痛一定無害，會延誤。
請裁定：定義與「不能只憑時間分辨」是否正確？
建議修正：沒有，照現行文字送審。

### C1-02|sym.myalgia|inquiry（問診）
現行中文：部位：局部痠痛多與使用過度、受傷有關;全身痠痛要想到感染、藥物或全身性疾病 / 時間：活動當下或之後開始;運動後延遲性痠痛約在 48–72 小時最明顯。橫紋肌溶解症的症狀也可能數小時到數天後才出現,時間吻合不能排除 / 誘因：新的或過量的運動、高溫下勞動、外傷、最近開始或調整藥物(例如 statin)、蜱蟲叮咬 / 伴隨症：痛是否超過活動量應有的程度、能否完成平常的活動;無力、深色尿、尿量減少、水腫、嘔吐、發燒、皮疹、呼吸或吞嚥困難 / 病程：超過 3 天,應聯絡醫師評估
現行英文：Location：Local soreness usually relates to overuse or injury; widespread aching suggests infection, medicines or systemic disease / Timing：Begins during or after activity; delayed-onset soreness peaks around 48–72 hours. Rhabdomyolysis can also appear hours to days later, so matching timing does not exclude it / Triggers：New or excessive exercise, exertion in heat, trauma, a recently started or adjusted medicine such as a statin, a tick bite / Accompanying signs：Whether the pain is worse than the effort explains and whether usual activities can be finished; weakness, dark urine, reduced urine, swelling, vomiting, fever, rash, trouble breathing or swallowing / Course：Lasting more than 3 days warrants contacting a medical provider
來源支持：[S3] 就醫時機與問診段；[S1] 「The muscle pain and fatigue are often worse than expected based on the effort exerted.」；[S2] 風險因子 「Heat exposure」
安全疑慮：沒問到物質使用、癲癇、長時間不動。[S3] 也列 ACE inhibitor，卡上只舉 statin。
請裁定：有沒有必問但漏掉的項目？
建議修正：沒有，照現行文字送審。

### C1-03|sym.myalgia|red_flags 第 1 條
現行中文：肌肉痛明顯超過活動量應有的程度、茶色或可樂色尿、或做不完平常做得到的運動,任何一項 → 停止運動,立即就醫抽血驗 CK,排除橫紋肌溶解症;尿色正常不能排除
現行英文：Any one of these: muscle pain clearly worse than the activity would explain, tea- or cola-colored urine, or being unable to finish exercise you could do before → stop exercising and seek immediate care with CK blood testing to rule out rhabdomyolysis; normal urine color does not exclude it
來源支持：[S1] 「Seek medical treatment right away.」；「Urine dipstick tests are not a good way to diagnose rhabdo.」；「Myoglobin quickly clears from the body so it may not show up in urine.」
安全疑慮：「尿色正常不能排除」是由上面第二、三句推出來的，來源沒有直接寫「尿色」。
請裁定：推論可否保留？「立即就醫」夠不夠？
建議修正：沒有，照現行文字送審。

### C1-04|sym.myalgia|red_flags 第 2 條
現行中文：肌肉痛合併無力、肢體不能動、尿量比平常少、突然體重增加或水腫、呼吸困難、吞嚥困難、嘔吐、頸部很僵硬或高燒 → 立即撥打 911 或當地急救電話
現行英文：Muscle pain with weakness, inability to move a body part, urinating less than usual, sudden weight gain or water retention, shortness of breath, difficulty swallowing, vomiting, a very stiff neck or high fever → call 911 or the local emergency number now
來源支持：[S3] 撥打 911 的條件：突然體重增加、水分滯留或尿量少於平常；呼吸困難或吞嚥困難；肌肉無力或身體某部位不能動；嘔吐、頸部很僵硬或高燒。
安全疑慮：跟 C1-10 分級不一致：同樣是無力，這張 911，另一張寫立即就醫。[S3] 寫的是有肌肉無力就打 911，沒有分輕重。
請裁定：無力與尿少的分級，兩張卡要統一成哪一種？
建議修正：
- 甲案（分兩級）zh：肌肉痛合併肢體不能動、明顯或越來越重的無力、尿量比平常少、突然體重增加或水腫、呼吸困難、吞嚥困難、嘔吐、頸部很僵硬或高燒 → 立即撥打 911 或當地急救電話
- 甲案 en：Muscle pain with inability to move a body part, marked or worsening weakness, urinating less than usual, sudden weight gain or water retention, shortness of breath, difficulty swallowing, vomiting, a very stiff neck or high fever → call 911 or the local emergency number now
- 乙案：維持現行文字（照 [S3]，任何無力都 911），改 C1-10 配合這一條
- 我的看法：甲案比 [S3] 寬，等於把輕微無力降級；要由你判斷是否安全。

### C1-05|sym.myalgia|red_flags 第 3 條
現行中文：最近開始或調整 statin 等藥物後出現肌肉痛 → 聯絡開藥醫師,不要自行停藥;合併上面任何一項時,先照上面處理
現行英文：Muscle pain after starting or changing a medicine such as a statin → contact the prescriber; do not stop the medicine on your own. If any sign above is also present, act on that first
來源支持：[S3] 只寫：痛跟開始服用或調整藥物劑量有關（例如 statin）時，聯絡醫師。
安全疑慮：「不要自行停藥」沒有來源，是臨床判斷。若其實是 statin 引起的橫紋肌溶解，「不要停」有風險，所以後半句要求先照急症處理。
請裁定：「不要自行停藥」可以留嗎？要不要改成「同一天聯絡」？
建議修正：沒有，照現行文字送審。

### C1-06|sym.myalgia|red_flags 第 4 條
現行中文：痛超過 3 天、原因不明的劇痛、痛處紅腫、痛在循環不良的部位、蜱蟲叮咬或皮疹 → 聯絡醫師評估
現行英文：Pain lasting more than 3 days, severe unexplained pain, redness or swelling at the sore muscle, pain in an area with poor circulation, or a tick bite or rash → contact a medical provider
來源支持：[S3] 聯絡醫師的條件：超過 3 天、原因不明的劇痛、感染徵象（紅、腫）、該部位循環不良、蜱蟲叮咬或皮疹。
安全疑慮：原因不明的劇痛、循環不良部位的痛可能是急性缺血或深層感染，只寫「聯絡醫師」可能太慢。
請裁定：這幾項要不要有一部分升級為當日就醫或急診？
建議修正：沒有，照現行文字送審。

### C1-07|cond.rhabdomyolysis|summary
現行中文：橫紋肌溶解症是骨骼肌受損分解,肌紅蛋白、肌酸激酶與電解質等細胞內容物進入血液的臨床症候群,可造成急性腎損傷、電解質異常與心律不整。常見表現是肌肉痛、無力與深色尿,但只憑症狀無法確定,需要抽血驗肌酸激酶。
現行英文：Rhabdomyolysis is a clinical syndrome in which skeletal muscle breaks down and releases intracellular contents such as myoglobin, creatine kinase and electrolytes into the blood. It can cause acute kidney injury, electrolyte disturbance and arrhythmia. Muscle pain, weakness and dark urine are common, but symptoms alone cannot confirm it; blood testing for creatine kinase is needed.
來源支持：[S2] 「Rhabdo occurs when damaged muscle tissue releases its proteins and electrolytes into the blood.」；[S1] 「You can't tell by symptoms alone if you have rhabdo.」；[S6] 摘要：急性腎損傷與心律不整為併發症
安全疑慮：低。
請裁定：是否正確？
建議修正：沒有，照現行文字送審。

### C1-08|cond.rhabdomyolysis|western_context
現行中文：診斷主要靠抽血驗肌酸激酶(CK)。沒有公認的單一診斷值,常以正常上限的 3–5 倍為參考。CK 不一定馬上升高,需要重複抽血看趨勢。尿液試紙不能用來排除:肌紅蛋白很快被清除,可能驗不到。熱抽筋、脫水與其他熱傷害可有相同症狀,只能靠抽血分辨。治療重點是及早補液,並處理電解質異常與腎損傷,部分病人需要透析。此處僅供文件對照,不是治療指示。
現行英文：Diagnosis rests mainly on a blood test for creatine kinase (CK). There is no single established diagnostic level; 3 to 5 times the upper limit of normal is often used as a reference. CK may not rise right away, so repeat tests are needed to see the trend. A urine dipstick cannot exclude it: myoglobin clears quickly and may not be found. Heat cramps, dehydration and other heat-related illness can cause the same symptoms, and only blood testing can tell them apart. Care centers on early fluids and on treating electrolyte disturbance and kidney injury; some people need dialysis. Documentation context only, not a treatment instruction.
來源支持：[S6] 摘要：沒有公認的 CK 診斷值，許多臨床醫師用正常上限的 3–5 倍（約 1000 U/L），CK 高低不代表嚴重度。[S7] 摘要：用 ≥5 倍。[S1] 「Like symptoms, the rise in CK may not appear right away.」
安全疑慮：兩個來源的門檻不同（3–5 倍與 ≥5 倍）；卡上沒寫「CK 高低不代表嚴重度」。
請裁定：CK 門檻怎麼寫才安全？要不要補上述那句？
建議修正：沒有，照現行文字送審。

### C1-09|cond.rhabdomyolysis|western_pathology
現行中文：肌肉損傷後,肌紅蛋白釋入血液並由腎臟過濾,其分解產物可傷害腎臟細胞;同時釋出的電解質(例如鉀)可造成危險的心律不整。原因分為創傷性(擠壓傷、長時間不動)與非創傷性(過度體力活動、病毒感染、代謝性肌病、藥物或物質、癲癇發作、遺傳疾病)。
現行英文：After muscle injury, myoglobin enters the blood and is filtered by the kidney, where its breakdown products can damage kidney cells; electrolytes released at the same time (such as potassium) can cause dangerous heart rhythms. Causes are grouped as traumatic (crush injury, prolonged immobilization) and nontraumatic (extreme exertion, viral illness, metabolic myopathy, drugs or substances, seizures, inherited disorders).
來源支持：[S4] Causes 段：肌紅蛋白經腎臟過濾，分解物傷害腎臟細胞；[S2] 「Dangerous heart rhythms (arrhythmias)」；[S6] 摘要：創傷、不動、過度體力活動、代謝性肌病、病毒感染、癲癇、藥物、遺傳疾病
安全疑慮：低。「例如鉀」來自 [S4] 治療段提到高血鉀要立即處理。
請裁定：是否正確？
建議修正：沒有，照現行文字送審。

### C1-10|cond.rhabdomyolysis|red_flags 第 1 條
現行中文：運動或勞動後,出現以下任何一項:肌肉痛明顯超過活動量應有的程度、深色尿(茶色或可樂色)、異常無力或疲倦到做不完平常做得到的活動。停止活動,立即就醫抽血驗 CK,不要當成一般運動後痠痛
現行英文：Any one of these after exercise or physical work: muscle pain clearly worse than the activity would explain, dark (tea- or cola-colored) urine, or unusual weakness or tiredness that stops you finishing an activity you could do before. Stop the activity and seek immediate care with CK blood testing; do not treat it as ordinary post-exercise soreness
來源支持：[S1] 「Feeling weak or tired , unable to complete tasks or finish a workout you were able to do previously (also called exercise intolerance)」；[S2] 「Seek immediate care at the nearest medical facility」
安全疑慮：同 C1-04 的分級衝突。
請裁定：「立即就醫」要不要寫明「急診」？無力是否改 911？
建議修正：
- 若選 C1-04 甲案：本條不改。
- 若選乙案 zh：在句末加「合併肌肉無力時撥打 911」；en: add “If there is muscle weakness, call 911.”

### C1-11|cond.rhabdomyolysis|red_flags 第 2 條
現行中文：尿液顏色正常或試紙陰性不能排除本病。症狀可能在肌肉受傷後數小時到數天才出現,跟一般延遲性痠痛的時間重疊,不能只憑時間判斷
現行英文：Normal urine color or a negative dipstick does not exclude it. Symptoms may begin hours to days after the muscle injury, overlapping with ordinary delayed soreness, so timing alone cannot tell them apart
來源支持：同 C1-01、C1-03；[S5] 摘要的 48–72 小時高峰
安全疑慮：低。「尿色正常」同樣是推論。
請裁定：是否正確？
建議修正：沒有，照現行文字送審。

### C1-12|cond.rhabdomyolysis|red_flags 第 3 條
現行中文：尿量明顯減少:可能已有腎損傷,立即急診
現行英文：Markedly reduced urine output: possible kidney injury, go to the emergency department now
來源支持：[S4] Symptoms 段列出尿量減少；[S3] 尿量少於平常要打 911。
安全疑慮：跟 C1-04 的 911 不一致。
請裁定：改成 911 是否同意？
建議修正：
- 建議 zh：尿量明顯減少:可能已有腎損傷,立即撥打 911 或當地急救電話
- 建議 en：Markedly reduced urine output: possible kidney injury, call 911 or the local emergency number now

### C1-13|cond.rhabdomyolysis|red_flags 第 4 條
現行中文：心悸、昏厥或抽搐:可能為電解質異常或心律不整,立即撥打急救電話
現行英文：Palpitations, fainting or seizure: possible electrolyte disturbance or arrhythmia, call emergency services
來源支持：[S2] 併發症列 「Dangerous heart rhythms (arrhythmias)」 與 「Seizures」
安全疑慮：「心悸、昏厥」沒有來源直接寫，是由心律不整推出。[S2] 也列噁心、嘔吐，本卡紅旗沒有。
請裁定：推論可否保留？要不要補嘔吐？
建議修正：
- 建議只統一用語 zh：心悸、昏厥或抽搐:可能為電解質異常或心律不整,立即撥打 911 或當地急救電話
- 建議 en：Palpitations, fainting or seizure: possible electrolyte disturbance or arrhythmia, call 911 or the local emergency number now

### C1-14|cond.rhabdomyolysis|red_flags 第 5 條
現行中文：患肢腫脹、疼痛劇烈且持續加重:須排除腔室症候群,立即急診
現行英文：A swollen limb with severe, worsening pain: compartment syndrome must be excluded, go to the emergency department now
來源支持：[S6] 摘要把腔室症候群列為橫紋肌溶解症可能出現的急症。**更正**：稿子把這句掛在 [S2]，但 [S2] 頁面沒有提到腔室症候群，來源要改成 [S6]。
安全疑慮：徵象「患肢腫脹、劇痛且加重」沒有逐字來源；沒寫麻木、無力、被動伸展痛。
請裁定：徵象夠不夠？要不要補，請附可公開開啟的來源。
建議修正：沒有，照現行文字送審。

### C1-15|cond.rhabdomyolysis|risk_factors（全部標為增加風險）
現行中文：創傷或擠壓傷；劇烈或過度的體力活動；高溫環境；statin 類降血脂藥(是否調整由開藥醫師決定,不要自行停藥)；古柯鹼、安非他命、海洛因、PCP 等物質；遺傳性肌肉疾病；癲癇發作、某些感染、低血磷或低血鉀
現行英文：Trauma or crush injury；Severe physical exertion；Heat exposure；Statin medicines (any change is the prescriber's decision; do not stop on your own)；Substances such as cocaine, amphetamines, heroin and PCP；Genetic muscle diseases；Seizures, certain infections, low blood phosphate or potassium
來源支持：[S4] Causes 段逐項列出；高溫環境來自 [S2]。
安全疑慮：[S4]、[S6] 另有長時間不動或長時間手術、嚴重脫水、酒精，卡上沒列。「癲癇發作、某些感染、低血磷或低血鉀」整項標成「不可改變」，但低血磷、低血鉀可以矯正。
請裁定：要不要補漏掉的項目？「不可改變」要不要拆開？
建議修正：沒有，照現行文字送審。

### C1-16|cond.rhabdomyolysis|acupuncture_scope
現行中文：不適用。這是需要緊急就醫的疾病,針灸證據未評估；懷疑本病時不施針、不按摩患處,先轉急診；由急診、腎臟科或內科主治。恢復後何時重新運動由主治醫師決定
現行英文：Not applicable. This is a condition needing urgent medical care; acupuncture evidence has not been assessed; When suspected, do not needle or massage the area; refer to emergency care first; Managed by emergency, nephrology or internal medicine. The treating physician decides when exercise can resume
來源支持：沒有來源。整欄標為臨床判斷，evidence = unknown。
安全疑慮：[S3] 說過度使用的肌肉痠痛常對按摩有反應，所以「懷疑橫紋肌溶解症時不按摩」必須寫清楚只限懷疑時。
請裁定：沒有來源的臨床判斷能不能保留？範圍寫法是否安全？
建議修正：沒有，照現行文字送審。
