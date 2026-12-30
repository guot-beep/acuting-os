# SOL 審核 L-A：20 段要先改的句子（2026-12-30）

Claude 發現這 20 段有急迫程度、中英不同義或說過頭的問題，擬了改法（L14 重讀後不用改）。Ting 還沒核准改法。

**語境**：美國華盛頓州針灸與東方醫學門診的知識卡，讀者是針灸師。都還沒上線。Production Authorization = NOT_GRANTED。

**請審**：醫學內容、臨床安全、急迫程度、針灸師執業範圍、中英文是否同義。英文是對譯，請一起看。

**請這樣回**（L1–L20）：
1. 先列出內容與臨床安全**都**通過、一字不改的編號：`APPROVE: L…`。
2. 其他每一段各寫 `APPROVE_WITH_EDITS`（附完整中英文定稿）、`REJECT` 或 `HOLD`（缺什麼），加一句理由。
3. 每個編號都要出現一次，不要用「其餘比照」帶過。
4. 依據給純文字完整網址或 PMID，並註明有沒有親自打開。沒查證的請寫明，不要當成已核實。

## L1　慢性便秘・紅旗

卡片 `cond.chronic_constipation`，欄位 `red_flags`

**現稿（中）**
> 血便、黑便或不明原因缺鐵性貧血——儘速轉診腸胃科評估（排除大腸直腸癌）

**擬改（中）**
> 黑便（柏油樣）、大量或持續血便，或出血伴頭暈、昏厥、心悸——立即急診；少量或反覆血便、不明原因缺鐵性貧血——儘速轉診腸胃科評估（排除大腸直腸癌）

**現稿（英）**
> Hematochezia (rectal bleeding), melena, or unexplained iron-deficiency anemia -> urgent GI evaluation (colorectal cancer screen)

**擬改（英）**
> Black, tarry stools (melena), heavy or ongoing rectal bleeding, or bleeding with dizziness, fainting, or palpitations -> immediate emergency department care; small-volume or recurrent rectal bleeding, or unexplained iron-deficiency anemia -> prompt GI evaluation (rule out colorectal cancer)

**理由**：原句把黑便寫成「儘速轉診」。你在噁心嘔吐、十二指腸炎兩張卡的定稿是「立即急診」，這裡改成一致，並把少量血便與大量出血分開。

**依據**：NHS 對黑色或暗紅色大便寫的是當日緊急就醫（111），持續或大量出血才是 999／A&E；跟你前面的定稿不同級，請你裁定。https://www.nhs.uk/symptoms/bleeding-from-the-bottom-rectal-bleeding/

## L2　原發性膽汁性膽管炎・針灸範圍

卡片 `cond.primary_biliary_cholangitis`，欄位 `acupuncture_scope`

**現稿（中）**
> 於肝膽專科長期服用熊去氧膽酸（UDCA）或二線藥物追蹤下，僅可作為疲倦、搔癢與壓力之輔助舒緩

**擬改（中）**
> 於肝膽專科持續追蹤與處方治療下（第一線多為熊去氧膽酸 UDCA，必要時由專科加用二線藥物），僅可作為疲倦、搔癢與壓力之輔助舒緩

**現稿（英）**
> Adjunctive pruritus/fatigue/quality-of-life comfort ONLY alongside hepatology care and lifelong ursodeoxycholic acid (UDCA) or second-line therapy (elafibranor, seladelpar)

**擬改（英）**
> Adjunctive comfort for fatigue, itching, and stress ONLY alongside ongoing hepatology care and prescribed therapy (usually ursodeoxycholic acid (UDCA) first line, with second-line drugs added by the specialist when needed)

**理由**：原稿英文點名藥物、中文沒有。二線藥名與限制已寫在你裁定過的西醫背景欄（PBC1），這裡不重複點名。

**依據**：你的 PBC1 裁定（2026-12-30）

## L3　原發性膽汁性膽管炎・針灸範圍

卡片 `cond.primary_biliary_cholangitis`，欄位 `acupuncture_scope`

**現稿（中，不改）**
> 全程配合肝膽科追蹤鹼性磷酸酶（ALP）／膽紅素療效、骨密度（骨鬆篩檢）、脂溶性維生素與肝硬化靜脈曲張／肝癌監測

**現稿（英）**
> Mandatory hepatology co-management per 2024 Lancet PBC Seminar (lifelong UDCA 13–15 mg/kg/day, ALP/bilirubin biochemical response monitoring, DEXA osteoporosis screening, fat-soluble vitamin A/D/E/K checks, and HCC/variceal surveillance if advanced fibrosis/cirrhosis)

**擬改（英）**
> Co-manage with hepatology throughout: alkaline phosphatase (ALP)/bilirubin treatment response, bone density (osteoporosis screening), fat-soluble vitamins, and surveillance for varices and liver cancer in cirrhosis

**理由**：只改英文：原稿多了 UDCA 13–15 mg/kg/day，中文沒有。這一格是針灸師的共同照護說明，劑量由肝膽科決定。

**依據**：無新增事實

## L4　急性缺血性腦中風・針灸範圍

卡片 `cond.acute_ischemic_stroke`，欄位 `acupuncture_scope`

**現稿（中）**
> 立即由救護車送往中風中心完成無顯影劑腦部電腦斷層（排除腦出血）、靜脈溶栓（4.5 小時內）或機械取栓評估

**擬改（中）**
> 立即撥打 911，由救護車送往具急性中風處置能力的醫院；無顯影劑腦部電腦斷層（排除腦出血）、血管影像，以及靜脈溶栓與機械取栓的資格和時限，由中風團隊依影像與病人條件決定。不得在門診自行以發作時數判斷已過治療時機

**現稿（英）**
> Immediate EMS transfer to a certified stroke center for non-contrast head CT (exclude hemorrhage), CT angiography, IV thrombolysis (within 4.5 h window), or endovascular thrombectomy (up to 24 h in selected perfusion-matched patients)

**擬改（英）**
> Call 911 immediately for EMS transport to a hospital capable of acute stroke care. The stroke team decides on non-contrast head CT (to exclude hemorrhage), vascular imaging, and eligibility and time windows for IV thrombolysis and mechanical thrombectomy, based on imaging and patient factors. Never judge in the clinic, from hours since onset, that the treatment window has passed

**理由**：原稿寫死「4.5 小時內」，英文另有取栓 24 小時，且依 2019 舊指引。改成不寫時數，避免有人自行判斷來不及而不送醫。

**依據**：2026 AHA/ASA 急性缺血性中風指引 PMID 41582814（另有更正 PMID 42507797）。Claude 只核對了書目，全文被網站擋住沒讀到。

## L5　血脂異常・針灸範圍

卡片 `cond.dyslipidemia`，欄位 `acupuncture_scope`

**現稿（中）**
> 配合家庭醫學科／心臟科追蹤血脂；服史他汀出現全身肌肉痛無力或茶色尿須轉診驗肌酸激酶（CK）與肝功能

**擬改（中）**
> 配合家庭醫學科／心臟科追蹤血脂與心血管預防；服用史他汀出現一般肌肉不適，應聯絡開藥醫師評估，不可自行長期停藥；若有嚴重肌痛、明顯肌無力或深茶色尿，須立即就醫排除嚴重肌肉損傷，由醫療團隊檢驗肌酸激酶（CK）、腎功能與肝功能

**現稿（英）**
> Coordinate with primary care/cardiology for lipid panels, baseline/symptomatic CK & LFTs if statin myalgia occurs, and evidence-based cardiovascular prevention

**擬改（英）**
> Coordinate with primary care/cardiology on lipid monitoring and cardiovascular prevention. For general muscle discomfort on a statin, contact the prescriber for evaluation and do not stop long term on your own; severe muscle pain, marked weakness, or dark brown urine needs immediate medical care to rule out serious muscle injury, with creatine kinase (CK), kidney, and liver tests by the medical team

**理由**：原稿肌痛無力、茶色尿只寫「轉診驗 CK」，英文沒有茶色尿。改成跟你 E1-Q1-3 定稿一致。

**依據**：你的 E1-Q1-3 定稿。腎功能檢驗是 Claude 加的，請確認。

## L6　言語謇澀・問診

卡片 `sym.slurred_speech`，欄位 `inquiry`

**現稿（中）**
> 立即執行中風 BE-FAST 篩檢並記錄精確「最後正常時間」！檢查腦神經（第七對顏面神經、軟顎上提、伸舌偏向）、言語流暢度與理解力（區分構音障礙 dysarthria vs 失語症 aphasia）、眼瞼下垂／複視（重症肌無力！）及四肢肌力協調

**擬改（中）**
> 突發言語不清：立即撥打 911，並記錄「最後正常時間」；BE-FAST 只用來幫助辨識，不得因篩檢或檢查延誤呼叫急救。非急性，或急症已由醫療團隊排除者，再檢查腦神經（第七對顏面神經、軟顎上提、伸舌偏向）、言語流暢度與理解力（區分構音障礙 dysarthria 與失語症 aphasia）、眼瞼下垂／複視（重症肌無力）及四肢肌力協調；若伴呼吸困難或明顯吞嚥困難，立即撥打 911

**現稿（英）**
> IMMEDIATE BE-FAST stroke screen & document exact Last Known Well time! Assess cranial nerves (CN VII (facial nerve) exam, palate, tongue), speech articulation vs language comprehension (dysarthria vs aphasia), ptosis/diplopia (myasthenia gravis), and focal limb weakness/ataxia

**擬改（英）**
> Sudden slurred speech: call 911 immediately and record the last known well time; BE-FAST only helps with recognition, and no screening or exam may delay the call. When onset is not acute, or the medical team has ruled out an emergency, assess cranial nerves (CN VII (facial nerve), palate, tongue), speech articulation vs language comprehension (dysarthria vs aphasia), ptosis/diplopia (myasthenia gravis), and limb strength and coordination; with difficulty breathing or marked difficulty swallowing, call 911 immediately

**理由**：原稿第一步是 BE-FAST 與腦神經檢查，沒有先寫撥 911。最後一句（呼吸或吞嚥困難）是 Claude 加的。

**依據**：你的 E2 通則（不得以門診檢查延誤急救）

## L7　口眼喎斜・問診

卡片 `sym.facial_deviation`，欄位 `inquiry`

**現稿（中）**
> 突發顏面歪斜第一步永遠優先排除急性腦中風（立即檢查肢體無力、言語不清、視力／平衡異常；額紋保留與否不能單獨區分中樞性與周邊性顏面神經麻痺；部分橋腦中風可造成整側臉部無力，包括前額，故額部動作檢查不得延誤 911 急救。穩定周邊面癱檢查顏面神經（第七對腦神經）、閉眼不全角膜暴露保護，以及外耳道水泡（Ramsay Hunt 帶狀皰疹）與腮腺觸診

**擬改（中）**
> 突發顏面歪斜先視為疑似中風：立即撥打 911 並記錄「最後正常時間」；可同時觀察有無肢體無力、言語不清、視力或平衡異常，但不得因此延誤呼叫急救。額紋保留與否不能單獨區分中樞性與周邊性顏面神經麻痺；部分橋腦中風可造成整側臉部無力，包括前額，故額部動作檢查不得延誤 911 急救。急症經醫療團隊排除後，再檢查顏面神經（第七對腦神經）、閉眼不全角膜暴露保護，以及外耳道水泡（Ramsay Hunt 帶狀皰疹）與腮腺觸診

**現稿（英）**
> Whether forehead wrinkling is preserved cannot by itself separate central from peripheral facial palsy; some pontine strokes weaken the whole side of the face, forehead included, so testing forehead movement must not delay calling 911; once stroke is excluded, assess CN VII (facial nerve) exam, eye-closure corneal protection, ear canal vesicles (Ramsay Hunt), and parotid gland

**擬改（英）**
> Treat sudden facial droop as a possible stroke: call 911 immediately and record the last known well time; you may look for limb weakness, slurred speech, or vision or balance problems at the same time, but never delay the call for this. Whether forehead wrinkling is preserved cannot by itself separate central from peripheral facial palsy; some pontine strokes weaken the whole side of the face, forehead included, so testing forehead movement must not delay calling 911; once the medical team has ruled out an emergency, assess CN VII (facial nerve) exam, eye-closure corneal protection, ear canal vesicles (Ramsay Hunt), and parotid gland

**理由**：原稿中文先寫檢查、括號沒關；英文缺第一步。中間「額紋」那句是你已裁定、Ting 已核准的，沒有動。

**依據**：你的 E2-Q1-18 定稿

## L8　半身不遂・問診

卡片 `sym.hemiplegia`，欄位 `inquiry`

**現稿（中）**
> 急性新發偏癱：立即指尖血糖、無顯影劑腦部電腦斷層（排除出血）、CTA／腦部 MRI 與中風中心溶栓／取栓評估；慢性復健期追蹤血壓、血脂、HbA1c、心房顫動心電圖與復健功能量表

**擬改（中）**
> 急性新發偏癱：立即撥打 911 並記錄「最後正常時間」；血糖、腦部與血管影像（排除出血）及溶栓／取栓評估由急救人員與中風團隊執行，不得在門診先行檢查而延誤；慢性復健期追蹤血壓、血脂、HbA1c、心房顫動心電圖與復健功能量表

**現稿（英）**
> Acute onset -> stat fingerstick glucose, non-contrast head CT, CTA/MRI stroke protocol; chronic rehab phase -> secondary stroke prevention labs (lipids, HbA1c, BP, AFib ECG) and multidisciplinary PT/OT/SLP

**擬改（英）**
> Acute onset -> call 911 immediately and record the last known well time; EMS and the stroke team handle glucose, brain and vessel imaging (to exclude hemorrhage), and thrombolysis/thrombectomy evaluation, and no clinic test may delay the call; chronic rehab phase -> secondary stroke prevention labs (lipids, HbA1c, BP, AFib ECG) and multidisciplinary PT/OT/SLP

**理由**：原稿直接列血糖與 CT，像門診要做的事，沒有先寫撥 911。慢性復健期那半句沒有動。

**依據**：你的 E2 通則

## L9　原發性顫抖症・紅旗

卡片 `cond.essential_tremor`，欄位 `red_flags`

**現稿（中）**
> 顫抖伴心悸、體重驟降、怕熱或突眼——儘速檢驗甲狀腺功能（排除甲狀腺亢進／風暴！）

**擬改（中）**
> 顫抖伴心悸、體重驟降、怕熱或突眼——儘速就醫檢驗甲狀腺功能（排除甲狀腺亢進）；若伴高燒、意識混亂、明顯躁動或心跳極快（疑似甲狀腺風暴）——立即撥打 911

**現稿（英）**
> Tremor with tachycardia, weight loss, heat intolerance, or exophthalmos -> prompt medical workup (hyperthyroidism / thyroid storm screen!)

**擬改（英）**
> Tremor with palpitations, rapid weight loss, heat intolerance, or bulging eyes -> prompt medical workup with thyroid function tests (rule out hyperthyroidism); with high fever, confusion, marked agitation, or a very fast heartbeat (possible thyroid storm) -> call 911 immediately

**理由**：甲狀腺風暴會危及生命，原稿只寫「儘速檢驗」。

**依據**：https://medlineplus.gov/ency/article/000400.htm （已讀：罕見、危及生命；症狀含意識改變、發燒、心跳快、躁動）

## L10　噁心嘔吐・紅旗

卡片 `cond.nausea_vomiting`，欄位 `red_flags`

**現稿（中）**
> 所有育齡女性不明原因噁心嘔吐——務必優先驗孕（排除懷孕、妊娠劇吐或子宮外孕！）

**擬改（中）**
> 可能懷孕者出現不明原因噁心嘔吐——優先驗孕（評估懷孕、妊娠劇吐或子宮外孕）；若伴突發或單側劇烈腹痛、陰道出血、肩痛、嚴重頭暈或昏厥（疑似子宮外孕）——立即急診，昏厥或疑似休克者撥打 911

**現稿（英）**
> Any woman of reproductive age with unexplained nausea/vomiting -> check pregnancy test (rule out pregnancy / hyperemesis gravidarum / ectopic pregnancy!)

**擬改（英）**
> Unexplained nausea/vomiting in anyone who could be pregnant -> pregnancy test first (consider pregnancy, hyperemesis gravidarum, or ectopic pregnancy); with sudden or one-sided severe abdominal pain, vaginal bleeding, shoulder pain, severe dizziness, or fainting (possible ectopic pregnancy) -> immediate emergency department care, and call 911 for fainting or suspected shock

**理由**：原稿提到子宮外孕，但沒有寫什麼情況要立即急診。

**依據**：https://www.nhs.uk/conditions/ectopic-pregnancy/ （已讀：突發劇烈腹痛、頭暈或昏厥、噁心、蒼白時叫救護車或直接到急診）

## L11　記憶力減退・針灸範圍

卡片 `cond.poor_memory`，欄位 `acupuncture_scope`

**現稿（中）**
> 盤點非處方抗膽鹼助眠／過敏藥、補充 B12、矯正聽力與控制血壓為最具實證之保護措施。

**擬改（中）**
> 可請醫療團隊優先檢視的可處理因素：具抗膽鹼作用的非處方助眠／過敏藥（如 diphenhydramine）、甲狀腺功能、維生素 B12、聽力與血壓；處理後記憶是否改善因人而異

**現稿（英）**
> Reviewing OTC sleep/allergy anticholinergics (diphenhydramine) and checking TSH/B12/hearing often yields the largest immediate reversible gains

**擬改（英）**
> Treatable factors to raise with the medical team first: OTC sleep/allergy medicines with anticholinergic effects (such as diphenhydramine), thyroid function, vitamin B12, hearing, and blood pressure; whether memory improves after addressing them varies from person to person

**理由**：原稿中文寫「最具實證之保護措施」、英文寫「效益最大」，都說過頭，而且兩邊列的項目不同。

**依據**：AGS Beers 2023 PMID 37139824（摘要已讀，未逐藥核對）；Lancet 失智委員會 2024 PMID 39096926（只核對書目）

## L12　多發性骨髓瘤・針灸範圍

卡片 `cond.multiple_myeloma`，欄位 `acupuncture_scope`

**現稿（中）**
> 絕對腫瘤安全紅線：（1）嚴禁整脊推拿、重壓按摩、拔罐或溶骨病灶處深刺（極高病理性脊椎骨折與脊髓壓迫截癱風險！！）。（2）針前必核對血小板與嗜中性球並嚴守潔針無菌。（3）嚴禁 NSAIDs 與傷腎／高鉀草藥（防惡化骨髓瘤腎病！）。（4）多發性骨髓瘤患者若新發背痛合併下肢無力、麻木或大小便功能異常，須立即啟動急救，以排除惡性脊髓壓迫；接受化療或有嗜中性球低下者若體溫達 38°C，須立即接受緊急醫療評估。

**擬改（中）**
> 絕對腫瘤安全紅線：（1）嚴禁整脊推拿、重壓按摩、拔罐或溶骨病灶處深刺（極高病理性脊椎骨折與脊髓壓迫截癱風險！！）。（2）針前須由腫瘤科確認近期血小板與嗜中性球數值及是否適合針刺，並嚴守潔針無菌。（3）嚴禁 NSAIDs 與傷腎／高鉀草藥（防惡化骨髓瘤腎病！）。（4）多發性骨髓瘤患者若新發背痛合併下肢無力、麻木或大小便功能異常，須立即啟動急救，以排除惡性脊髓壓迫；接受化療或有嗜中性球低下者若體溫達 38°C，須立即接受緊急醫療評估。

**現稿（英）**
> CRITICAL ONCOLOGY SAFETY RED LINES: (1) ABSOLUTELY NO spinal manipulation, forceful massage, cupping, or deep paraspinal/bone-lesion needling (EXTREME pathologic vertebral fracture & spinal cord compression risk!!). (2) Check ANC (>500–1000) and platelets (>50,000) before needling and enforce strict CNT (immunoparesis + bortezomib/daratumumab/lenalidomide!). (3) STRICTLY AVOID NSAIDs and nephrotoxic/high-potassium herbs (cast nephropathy AKI!). (4) In a multiple myeloma patient, new back pain with leg weakness, numbness, or bladder or bowel dysfunction -> activate emergency services immediately to rule out malignant spinal cord compression; anyone on chemotherapy or with neutropenia whose temperature reaches 38°C (100.4°F) needs immediate emergency medical evaluation.

**擬改（英）**
> CRITICAL ONCOLOGY SAFETY RED LINES: (1) ABSOLUTELY NO spinal manipulation, forceful massage, cupping, or deep paraspinal/bone-lesion needling (EXTREME pathologic vertebral fracture & spinal cord compression risk!!). (2) Before needling, oncology must confirm recent platelet and neutrophil counts and whether needling is appropriate; enforce strict clean needle technique. (3) STRICTLY AVOID NSAIDs and nephrotoxic/high-potassium herbs (cast nephropathy AKI!). (4) In a multiple myeloma patient, new back pain with leg weakness, numbness, or bladder or bowel dysfunction -> activate emergency services immediately to rule out malignant spinal cord compression; anyone on chemotherapy or with neutropenia whose temperature reaches 38°C (100.4°F) needs immediate emergency medical evaluation.

**理由**：原稿英文有可下針的血球門檻，沒有具名來源，中文也沒有，所以拿掉。第（1）（3）點沒有動，也請一起審；第（4）點你已裁定。

**依據**：找到的只有回溯研究：癌症病人血小板低於 5 萬共 9 次就診，沒有出血紀錄（PMID 26401193，摘要已讀），不足以支持固定門檻。

## L13　思覺失調症・針灸範圍

卡片 `cond.schizophrenia`，欄位 `acupuncture_scope`

**現稿（中）**
> （1）不得自行減量或停用抗精神病藥物；停藥可能增加精神病症狀復發風險，任何調整均須由精神科或開藥醫師評估並安排監測。（2）使用抗精神病藥者若出現高燒、肌肉僵硬及意識改變，疑似抗精神病藥物惡性症候群（NMS），立即撥打 911；使用 clozapine 者若出現發燒或咽痛，須立即聯繫處方醫師並接受緊急感染及嗜中性球絕對計數（ANC）評估；嚴重便秘合併劇烈腹痛、腹脹或嘔吐時須立即急診。其他運動或代謝副作用依醫療計畫追蹤。（3）嚴禁使用貫葉連翹等干擾 CYP 代謝之草藥

**擬改（中）**
> （1）不得自行減量或停用抗精神病藥物；停藥可能增加精神病症狀復發風險，任何調整均須由精神科或開藥醫師評估並安排監測。（2）使用抗精神病藥者若出現高燒、肌肉僵硬及意識改變，疑似抗精神病藥物惡性症候群（NMS），立即撥打 911；使用 clozapine 者若出現發燒或咽痛，須立即聯繫處方醫師並接受緊急感染及嗜中性球絕對計數（ANC）評估；嚴重便秘合併劇烈腹痛、腹脹或嘔吐時須立即急診。其他運動或代謝副作用依醫療計畫追蹤。（3）評估自殺或自傷風險：有立即危險者撥打 911，無立即危險者可撥打或傳訊 988。（4）避免自行使用貫葉連翹（聖約翰草）等會影響藥物代謝的草藥；已有病例報告 clozapine 血中濃度下降、病情惡化

**現稿（英）**
> (1) Do not reduce or stop antipsychotic medication on your own; stopping may raise the risk of psychotic relapse, and any change must be evaluated by psychiatry or the prescriber with monitoring arranged. (2) If a patient taking antipsychotic medication develops high fever, muscle rigidity, and altered consciousness, suspect neuroleptic malignant syndrome (NMS) and call 911 immediately. A patient taking clozapine who develops fever or sore throat must contact the prescriber immediately and receive urgent evaluation for infection, including measurement of the absolute neutrophil count (ANC). Severe constipation accompanied by severe abdominal pain, distension, or vomiting requires immediate emergency department care. Other movement-related or metabolic adverse effects should be monitored according to the medical care plan. (3) Screen suicide/self-harm risk (988/911). (4) Avoid St. John's wort or CYP-altering herbs affecting antipsychotic levels!

**擬改（英）**
> (1) Do not reduce or stop antipsychotic medication on your own; stopping may raise the risk of psychotic relapse, and any change must be evaluated by psychiatry or the prescriber with monitoring arranged. (2) If a patient taking antipsychotic medication develops high fever, muscle rigidity, and altered consciousness, suspect neuroleptic malignant syndrome (NMS) and call 911 immediately. A patient taking clozapine who develops fever or sore throat must contact the prescriber immediately and receive urgent evaluation for infection, including measurement of the absolute neutrophil count (ANC). Severe constipation accompanied by severe abdominal pain, distension, or vomiting requires immediate emergency department care. Other movement-related or metabolic adverse effects should be monitored according to the medical care plan. (3) Assess suicide/self-harm risk: call 911 for immediate danger; call or text 988 when there is no immediate danger. (4) Do not self-use St. John's wort or other herbs that alter drug metabolism; a case report describes lower clozapine levels and clinical worsening

**理由**：中文原本沒有自殺風險這一條。第（1）（2）點你已裁定，沒有動。

**依據**：貫葉連翹與 clozapine 病例報告 PMID 22113252（摘要已讀，單一病例）

## L14　潰瘍性結腸炎・針灸範圍

卡片 `cond.ulcerative_colitis`，欄位 `acupuncture_scope`

**現稿（中，不改）**
> 使用生物製劑、JAK 抑制劑或類固醇者須嚴守潔針無菌技術；避免 NSAIDs 與苦寒瀉下中藥；不得自行停用 5-ASA 或其他潰瘍性結腸炎維持治療，減藥或停藥須由腸胃科依疾病活動度及復發風險評估。急性發作腹脹時避免下腹深刺

**現稿（英，不改）**
> Strictly observe Clean Needle Technique in immunosuppressed patients; avoid NSAIDs and cathartic/purgative herbs. Do not stop 5-ASA or other ulcerative colitis maintenance therapy on your own. Any dose reduction or discontinuation must be evaluated by the gastroenterology team based on disease activity and relapse risk. Avoid deep lower-abdominal needling during acute colonic distension or severe flare

**理由**：這段沒有改字。Claude 先前以為英文漏了「避免 NSAIDs」，重讀後發現英文有。請照現稿審；你在 E1-Q1-4 說過 NSAIDs 並非對所有病人一律禁用。

**依據**：無

## L15　慢性咳嗽・西醫背景

卡片 `cond.chronic_cough`，欄位 `western_context`

**現稿（中）**
> 慢性咳嗽應由醫師評估吸菸史、用藥史及其他可能病因，通常包括胸部 X 光與肺量計檢查；若懷疑 ACE 抑制劑相關咳嗽，由開藥醫師評估停藥或換藥，咳嗽通常於停藥後 1–4 週改善或消退，少數可持續至 3 個月。具紅旗者（咳血、體重下降、吸菸 >45 歲、聲啞 >4 週、氣喘、盜汗）須緊急排除肺癌、肺結核或間質性肺病。

**擬改（中）**
> 慢性咳嗽應由醫師評估吸菸史、用藥史及其他可能病因，通常包括胸部 X 光與肺量計檢查；若懷疑 ACE 抑制劑相關咳嗽，由開藥醫師評估停藥或換藥，咳嗽通常於停藥後 1–4 週改善或消退，少數可持續至 3 個月。具紅旗者（咳血、體重下降、45 歲以上吸菸者、聲啞超過 4 週、呼吸困難、盜汗）須緊急排除肺癌、肺結核或間質性肺病。

**現稿（英，不改）**
> A physician should evaluate chronic cough by reviewing smoking history, medications, and other possible causes, usually including a chest X-ray and spirometry. If ACE inhibitor cough is suspected, the prescriber evaluates stopping or switching the drug; the cough usually improves or resolves 1–4 weeks after stopping, and in a minority may last up to 3 months. Red flags (hemoptysis, weight loss, smoker >45y, hoarseness >4w, dyspnea, night sweats) require urgent malignancy/TB/ILD workup.

**理由**：只改中文：英文是 dyspnea，中文誤寫成「氣喘」。

**依據**：翻譯更正

## L16　中風後復健・紅旗

卡片 `cond.stroke_rehab`，欄位 `red_flags`

**現稿（中）**
> 喝水嗆咳、吞嚥後聲音含糊濕潤、發燒或新發氣喘——緊急醫療評估（吞嚥障礙併吸入性肺炎！）

**擬改（中）**
> 喝水嗆咳、吞嚥後聲音含糊濕潤、發燒或新發呼吸困難——緊急醫療評估（吞嚥障礙併吸入性肺炎！）

**現稿（英，不改）**
> Coughing/choking on liquids, wet/gurgly voice after swallowing, fever, or new shortness of breath -> URGENT medical evaluation (dysphagia with aspiration pneumonia!)

**理由**：只改中文：英文是 shortness of breath，中文誤寫成「氣喘」。

**依據**：翻譯更正

## L17　非阻塞性尿滯留・西醫背景

卡片 `cond.urinary_retention`，欄位 `western_context`

**現稿（中）**
> 依 Am Fam Physician 尿滯留指引：立即以膀胱超音波量測餘尿量確認。病因分四類：阻塞性（男性最常見為 BPH、尿道狹窄、糞便嵌塞、骨盆腫塊）、發炎感染（攝護腺炎、重度感染）、藥物誘發（抗膽鹼、一代抗組織胺、三環抗鬱藥、鴉片類、含偽麻黃鹼感冒藥！）及神經源性（馬尾症候群、脊髓壓迫、糖尿病自主神經病變、產後）。急性尿滯留須立即赴急診，由醫療團隊進行膀胱減壓、評估腎功能及病因，並決定是否調整可能相關的處方藥物。

**擬改（中）**
> 依 Am Fam Physician 尿滯留綜論（2018）：由醫療團隊量測餘尿量（膀胱超音波或導尿）確認。病因分四類：阻塞性（男性最常見為 BPH，另有尿道狹窄、糞便嵌塞、骨盆腫塊或器官脫垂）、發炎感染（攝護腺炎、重度泌尿道感染、疱疹）、藥物誘發（抗膽鹼、一代抗組織胺、三環抗鬱藥、鴉片類、含偽麻黃鹼感冒藥等 α 致效劑）及神經源性（馬尾症候群、脊髓壓迫、糖尿病自主神經病變、多發性硬化症、產後）。檢驗由醫療團隊安排，包括尿液檢查／培養、血清肌酸酐與電解質。急性尿滯留須立即赴急診，由醫療團隊進行膀胱減壓、評估腎功能及病因，並決定是否調整可能相關的處方藥物。

**現稿（英）**
> Diagnosis & workup per Am Fam Physician Urinary Retention Review: confirm immediately via point-of-care bladder ultrasound (PVR) or sterile straight catheterization. Categorize causes: obstructive (BPH #1 in men, urethral stricture, fecal impaction, pelvic mass/prolapse), infectious/inflammatory (prostatitis, severe UTI, herpes), pharmacologic (anticholinergics, 1st-gen antihistamines, TCAs, opioids, sympathomimetic cold decongestants, alpha-agonists!), and neurologic (cauda equina syndrome, spinal cord compression, diabetic autonomic neuropathy, MS, postpartum). Labs: urinalysis/culture, serum creatinine/electrolytes (post-obstructive renal injury!). Acute urinary retention needs immediate emergency department care, where the medical team decompresses the bladder, evaluates kidney function and cause, and decides whether to change prescription drugs that may be contributing.

**擬改（英）**
> Per the Am Fam Physician urinary retention review (2018): the medical team confirms it by measuring post-void residual (bladder ultrasound or catheterization). Categorize causes: obstructive (BPH #1 in men, urethral stricture, fecal impaction, pelvic mass/prolapse), infectious/inflammatory (prostatitis, severe UTI, herpes), pharmacologic (anticholinergics, 1st-gen antihistamines, TCAs, opioids, sympathomimetic cold decongestants, alpha-agonists!), and neurologic (cauda equina syndrome, spinal cord compression, diabetic autonomic neuropathy, MS, postpartum). The medical team arranges tests, including urinalysis/culture, serum creatinine, and electrolytes. Acute urinary retention needs immediate emergency department care, where the medical team decompresses the bladder, evaluates kidney function and cause, and decides whether to change prescription drugs that may be contributing.

**理由**：中英文對齊；它是綜論不是指引；導尿與檢驗寫明由醫療團隊做。最後一句你已裁定，沒有動。

**依據**：PMID 30277739（摘要已讀：BPH 佔 53%、量測餘尿量、導尿減壓；各類病因細項未逐條核對全文）

## L18　癃閉 / 尿瀦留・問診

卡片 `sym.urinary_retention`，欄位 `inquiry`

**現稿（中）**
> 突發無法解尿伴下腹恥骨上劇痛屬急性尿瀦留急症（需立即導尿減壓）；漸進性尿流變細、滴瀝與殘尿感支持良性攝護腺肥大（BPH）、尿道狹窄或糖尿病神經性膀胱；急性尿滯留須立即急診；若伴新發下背痛、鞍區麻木或雙下肢無力，須優先排除馬尾症候群，由急診團隊決定緊急 MRI。高齡須排除糞便嵌塞。

**擬改（中）**
> 突發無法解尿伴下腹恥骨上劇痛屬急性尿瀦留急症（須立即急診，由醫療團隊導尿減壓）；漸進性尿流變細、滴瀝與殘尿感支持良性攝護腺肥大（BPH）、尿道狹窄或糖尿病神經性膀胱；急性尿滯留須立即急診；若伴新發下背痛、鞍區麻木或雙下肢無力，須優先排除馬尾症候群，由急診團隊決定緊急 MRI。高齡須排除糞便嵌塞。

**現稿（英）**
> Sudden inability to void with suprapubic pain is an acute retention emergency (urgent catheterization); gradual weak stream/dribbling favors BPH, stricture, or diabetic neurogenic bladder; acute urinary retention needs immediate emergency department care; with new low back pain, saddle numbness, or weakness in both legs, ruling out cauda equina syndrome comes first, and the emergency team decides on emergency MRI; check fecal impaction in older adults.

**擬改（英）**
> Sudden inability to void with suprapubic pain is an acute retention emergency (immediate emergency department care; the medical team catheterizes to decompress the bladder); gradual weak stream/dribbling favors BPH, stricture, or diabetic neurogenic bladder; acute urinary retention needs immediate emergency department care; with new low back pain, saddle numbness, or weakness in both legs, ruling out cauda equina syndrome comes first, and the emergency team decides on emergency MRI; check fecal impaction in older adults.

**理由**：原稿沒寫由誰、在哪裡導尿。後面你已裁定的句子沒有動。

**依據**：PMID 30277739

## L19　口眼喎斜・辨證鑑別

卡片 `sym.facial_deviation`，欄位 `differentiation`

**現稿（中）**
> 正虛絡瘀恢復後期，須先確認已完成影像排除結構壓迫並防聯帶運動（synkinesis）

**擬改（中）**
> 正虛絡瘀恢復後期：久未恢復或持續加重者，須先由醫師評估，視需要以影像排除腫瘤等結構壓迫；並留意聯帶運動（synkinesis）

**現稿（英）**
> Chronic deficiency/stasis phase — ensure MRI ruled out mass and avoid excessive electro-stimulation promoting synkinesis

**擬改（英）**
> Chronic deficiency/stasis phase of late recovery: if recovery stalls or weakness progresses, a physician evaluates first, with imaging as needed to rule out a structural cause such as a tumor; also watch for synkinesis

**理由**：原稿中文說「防聯帶運動」，英文說「避免過度電刺激引起聯帶運動」。Claude 找不到足夠證據支持電刺激造成聯帶運動，所以兩邊都改成「留意」。若你有依據要保留電刺激警語，請直接給定稿。

**依據**：一個 20 人隨機試驗未見不良事件（PMID 32080092，摘要已讀），不能證明安全。

## L20　冷汗淋漓・辨證鑑別

卡片 `sym.cold_sweating`，欄位 `differentiation`

**現稿（中）**
> 門診暈針（血管迷走神經反射）：立即起針、平臥抬高下肢、鬆衣通風、清醒者予溫糖水並量血壓脈搏；冷汗伴胸痛、嚴重呼吸困難、昏厥、意識改變或疑似休克時，立即撥打 911。

**擬改（中）**
> 門診暈針（血管迷走神經反射）：立即起針、平臥抬高下肢、鬆衣通風，監測意識、呼吸、血壓與脈搏；糖尿病或疑似低血糖者測血糖；完全清醒且能安全吞嚥者才可給溫糖水；1 分鐘內未清醒或未完全恢復者，立即撥打 911；冷汗伴胸痛、嚴重呼吸困難、昏厥、意識改變或疑似休克時，立即撥打 911。

**現稿（英）**
> Vasovagal needle fainting: IMMEDIATELY remove all needles, lay flat with legs elevated, check vitals/glucose; for cold sweats with chest pain, severe difficulty breathing, fainting, altered consciousness, or suspected shock, call 911 immediately.

**擬改（英）**
> Vasovagal needle fainting: IMMEDIATELY remove all needles, lay flat with legs elevated, loosen clothing, and monitor consciousness, breathing, blood pressure, and pulse; check glucose if diabetic or hypoglycemia is suspected; give warm sugar water only if fully awake and able to swallow safely; if not awake within 1 minute or not fully recovered, call 911 immediately; for cold sweats with chest pain, severe difficulty breathing, fainting, altered consciousness, or suspected shock, call 911 immediately.

**理由**：中文給糖水、英文測血糖，合併成同一套。最後一句你已裁定，沒有動。

**依據**：https://www.nhs.uk/conditions/fainting/ （已讀：1 分鐘內叫不醒或未完全恢復要叫救護車）
