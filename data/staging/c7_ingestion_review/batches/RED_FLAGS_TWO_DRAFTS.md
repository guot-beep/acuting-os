# 紅旗兩份稿並排

REVIEW_ONLY。Production Authorization = NOT_GRANTED。14 個審核單位(42 條)、14 張卡;負責:Ting 選底稿,SOL 審內容。
改前 = main `8396f9d1`。只列變動的句子。這份清單不是核准;核准要逐條登記,條目編號與內容版本在 `review_units.json` 同名單位的 `items`。

同一張卡不在這批、卡在別人手上的單位(安全內容請一起裁,不要只核准半張卡):
- cond.postherpetic_neuralgia:acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(等 Ting)、summary(兩份稿)、western_context(兩份稿)
- cond.chronic_constipation:acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(兩份稿)、summary(兩份稿)、western_context(兩份稿)
- cond.cinv:acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(兩份稿)、summary(兩份稿)、western_context(兩份稿)
- cond.diabetic_neuropathy:acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(兩份稿)、summary(兩份稿)、western_context(兩份稿)
- cond.dizziness_vertigo:western_context(兩份稿)、acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(兩份稿)、summary(兩份稿)
- cond.essential_tremor:acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(等 Ting)、summary(兩份稿)、western_context(兩份稿)
- cond.food_sensitivity:western_context(兩份稿)、acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(兩份稿)、summary(兩份稿)
- cond.gallbladder_dysfunction:acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(兩份稿)、summary(兩份稿)、western_context(兩份稿)
- cond.migraine_vestibular:acupuncture_scope(退件)、etiology(等 Ting)、risk_factors(退件)、sign_symptom_ids(兩份稿)、summary(兩份稿)、western_context(兩份稿)
- cond.post_op_ileus:acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(兩份稿)、summary(兩份稿)、western_context(兩份稿)
- cond.stroke_rehab:western_context(兩份稿)、acupuncture_scope(退件)、risk_factors(退件)、sign_symptom_ids(兩份稿)、summary(兩份稿)

### 1. cond.hemorrhoids · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Rectal bleeding in adults aged ≥45 years, dark/maroon blood mixed with stool, change in bowel caliber/habits, or family history of colorectal cancer -> DO NOT assume hemorrhoids; prompt colonoscopy/GI evaluation required!
  - 改後 + Heavy active rectal bleeding with dizziness, lightheadedness, tachycardia, or syncope -> EMERGENCY 911/ED (hemodynamic instability / GI hemorrhage!)
  - 改後 + Severe acute excruciating anal pain with fever, chills, or perianal induration/fluctuance -> URGENT/ED evaluation (perianal abscess / necrotizing soft-tissue infection — especially in diabetic or immunocompromised patients!)
  - 改後 + Irreducible, edematous, necrotic/violaceous strangulated prolapsed hemorrhoids -> URGENT surgical evaluation
  - 改後 + Unexplained iron-deficiency anemia or unintentional weight loss -> prompt medical/GI workup
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"Severe anal pain with rectal bleeding, especially with abdominal discomfort, diarrhea, or fever","rationale":"NIDDK lists this combination as requiring care right away","recommended_action":"Seek immediate medical evaluation rather than treating this as uncomplicated hemorrhoids","source":"NIDDK — Treatment of Hemorrhoids","urgency_level":"urgent"}
    - 另一份 + {"finding":"Heavy bleeding with dizziness, fainting, shortness of breath, altered consciousness, or cold sweating","rationale":"This may represent severe gastrointestinal bleeding or shock and must not be attributed to uncomplicated hemorrhoids","recommended_action":"Activate emergency medical services immediately","source":"NIDDK — Symptoms & Causes of GI Bleeding","urgency_level":"emergency"}
    - 另一份 + {"finding":"Any rectal bleeding that has not been medically evaluated","rationale":"NIDDK states that not every anal symptom or episode of rectal bleeding is caused by hemorrhoids","recommended_action":"Arrange medical evaluation to exclude inflammatory bowel disease, polyps, colorectal cancer, or another cause","source":"NIDDK — Symptoms & Causes of Hemorrhoids","urgency_level":"same_day"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + ≥45 歲成人直腸出血、暗紅血混於糞便中、排便習慣或糞便變細或大腸癌家族史——絕不可逕歸因於痔瘡，須儘速轉診大腸鏡檢查！
  - 改後 + 大量活動性直腸出血伴頭暈、心悸或暈厥——立即撥打 911 或赴急診（血流動力學不穩／消化道大出血！）
  - 改後 + 突發劇烈肛門疼痛伴發燒、畏寒或肛周紅腫硬塊——緊急就醫（排除肛周膿瘍或壞死性筋膜炎，糖尿病／免疫低下者尤須警戒！）
  - 改後 + 脫垂痔核無法推回且劇痛水腫發紫壞死——緊急外科評估（嵌頓絞窄痔）
  - 改後 + 不明原因缺鐵性貧血或非預期體重減輕——儘速腸胃科排查
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"劇烈肛門痛合併直腸出血，尤其伴隨腹部不適、腹瀉或發燒","rationale":"NIDDK 將此組合列為應立即求診的情況","recommended_action":"立即就醫評估，不能只按痔瘡處理","source":"NIDDK — Treatment of Hemorrhoids","urgency_level":"urgent"}
    - 另一份 + {"finding":"大量出血合併頭暈、昏厥、呼吸困難、意識改變或冷汗","rationale":"可能為嚴重消化道出血或休克，不應歸因於單純痔瘡","recommended_action":"立即啟動緊急醫療服務","source":"NIDDK — Symptoms & Causes of GI Bleeding","urgency_level":"emergency"}
    - 另一份 + {"finding":"任何未經評估的直腸出血","rationale":"NIDDK 明確指出並非所有肛門症狀或直腸出血都由痔瘡造成","recommended_action":"安排醫療評估以排除發炎性腸病、息肉或大腸直腸癌等其他原因","source":"NIDDK — Symptoms & Causes of Hemorrhoids","urgency_level":"same_day"}
- 出處:[1]

### 2. cond.postherpetic_neuralgia · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Active/recurrent vesicles on the tip/side of the nose (Hutchinson sign), eye redness, eye pain, or blurred vision -> EMERGENCY ophthalmology/ED evaluation (Herpes Zoster Ophthalmicus — vision-threatening keratitis/retinal necrosis!)
  - 改後 + Ear vesicles + acute facial droop + vertigo/hearing loss -> URGENT ENT/ED evaluation (Ramsay Hunt syndrome / geniculate ganglion zoster!)
  - 改後 + Disseminated vesicles (>20 lesions outside primary dermatome), new confusion, stiff neck, severe headache, or focal weakness -> EMERGENCY ED evaluation (VZV encephalitis, vasculopathy/stroke, or disseminated zoster in immunocompromised host!)
  - 改後 + Severe refractory neuropathic pain causing depression or suicidal ideation -> IMMEDIATE 988/911 crisis or urgent psychiatric/pain referral
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"A shingles rash, pain, or blisters involving the eye area, eye, forehead, or tip of the nose, or any vision change","rationale":"Ocular shingles can cause permanent vision damage and must not be managed as uncomplicated neuralgia","recommended_action":"Obtain immediate emergency ophthalmic or medical evaluation","source":"MedlinePlus — Shingles","urgency_level":"emergency"}
    - 另一份 + {"finding":"A new, spreading, or multi-area shingles-like rash in an immunocompromised person","rationale":"Immunocompromised people have higher risk of shingles complications and dissemination","recommended_action":"Contact the medical team immediately to assess active infection and complications","source":"CDC — Clinical Overview of Shingles","urgency_level":"urgent"}
    - 另一份 + {"finding":"Pain severely disrupting sleep, eating, activity, or mood, or inadequate benefit or marked adverse effects from current medicines","rationale":"Persistent neuropathic pain may require treatment adjustment and assessment of functional and psychological effects","recommended_action":"Arrange medical reassessment or pain/neurology review","source":"NHS — Post-herpetic neuralgia; NIA — Shingles","urgency_level":"routine"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 鼻尖或鼻側出現水泡（Hutchinson 徵）、眼紅、眼痛或視力模糊——緊急眼科／急診評估（眼部帶狀皰疹——恐致角膜炎或視網膜壞死失明！）
  - 改後 + 耳廓水泡併急性顏面歪斜、眩暈或聽力下降——緊急耳鼻喉／急診評估（Ramsay Hunt 症候群！）
  - 改後 + 播散性水泡（跨皮節 >20 處）、意識混亂、頸僵、劇烈頭痛或局灶無力——立即急診（VZV 腦炎、血管病變中風或免疫低下播散感染！）
  - 改後 + 頑固劇痛引發重度憂鬱或自殺意念——立即 988／911 危機介入或精神／疼痛專科轉診
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"帶狀皰疹皮疹、疼痛或水泡累及眼周、眼睛、額頭或鼻尖，或出現視力改變","rationale":"眼部帶狀皰疹可能造成永久視力損傷，不能按單純神經痛處理","recommended_action":"立即接受急症眼科／醫療評估","source":"MedlinePlus — Shingles","urgency_level":"emergency"}
    - 另一份 + {"finding":"免疫低下者出現新發、擴散或多處帶狀皰疹樣皮疹","rationale":"免疫低下者發生帶狀皰疹併發症與播散的風險較高","recommended_action":"立即聯絡醫療團隊評估活動性感染與併發症","source":"CDC — Clinical Overview of Shingles","urgency_level":"urgent"}
    - 另一份 + {"finding":"疼痛嚴重影響睡眠、進食、活動或情緒，或既有藥物無效／副作用明顯","rationale":"持續神經痛可能需要調整治療並評估功能與心理影響","recommended_action":"安排醫療複評或疼痛／神經專科評估","source":"NHS — Post-herpetic neuralgia; NIA — Shingles","urgency_level":"routine"}
- 出處:[2]

### 3. cond.chronic_constipation · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Hematochezia (rectal bleeding), melena, or unexplained iron-deficiency anemia -> urgent GI evaluation (colorectal cancer screen)
  - 改後 + Unintentional weight loss (>5–10%), persistent severe/nocturnal abdominal pain, or palpable abdominal/rectal mass -> urgent medical workup
  - 改後 + New-onset progressive constipation in adults aged ≥45–50 years without up-to-date colorectal cancer screening -> prompt medical referral
  - 改後 + Complete obstipation (inability to pass stool OR flatus) with progressive abdominal distension and vomiting -> EMERGENCY 911/ED (suspected bowel obstruction!)
  - 改後 + New constipation paired with saddle anesthesia, bilateral leg weakness, or urinary retention -> EMERGENCY 911/ED (cauda equina syndrome!)
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"Inability to pass gas, vomiting, fever, or constant abdominal pain","rationale":"This combination is outside routine self-management of chronic constipation","recommended_action":"Obtain immediate medical evaluation to exclude bowel obstruction or another acute abdominal condition","source":"NIDDK — Symptoms & Causes of Constipation","urgency_level":"urgent"}
    - 另一份 + {"finding":"Rectal bleeding or blood in the stool","rationale":"Bleeding may arise from an anal, rectal, or colonic condition requiring separate diagnosis","recommended_action":"Arrange prompt medical evaluation of the bleeding source","source":"NIDDK — Symptoms & Causes of Constipation","urgency_level":"same_day"}
    - 另一份 + {"finding":"Unintentional weight loss, or persistent symptoms despite self-care","rationale":"Persistent symptoms and unintentional weight loss require exclusion of structural or systemic disease","recommended_action":"Arrange medical assessment and evaluate for a secondary cause","source":"NIDDK — Symptoms & Causes of Constipation; NHS — Constipation","urgency_level":"routine"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 血便、黑便或不明原因缺鐵性貧血——儘速轉診腸胃科評估（排除大腸直腸癌）
  - 改後 + 非預期體重減輕（>5–10%）、持續劇烈／夜間腹痛或觸及腹部／直腸腫塊——儘速就醫檢查
  - 改後 + ≥45–50 歲新發漸進性便秘且未接受最新大腸癌篩檢——儘速轉診醫療評估
  - 改後 + 完全停止排便與排氣伴腹脹惡化及嘔吐——立即撥打 911 或赴急診（疑腸阻塞！）
  - 改後 + 新發便秘伴鞍區麻木、雙下肢無力或尿瀦留——立即撥打 911 或赴急診（馬尾症候群！）
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"無法排氣、嘔吐、發燒或持續腹痛","rationale":"此組表現不屬單純慢性便秘的常規自我處理範圍","recommended_action":"立即接受醫療評估，以排除腸阻塞或其他急性腹部問題","source":"NIDDK — Symptoms & Causes of Constipation","urgency_level":"urgent"}
    - 另一份 + {"finding":"直腸出血或糞便帶血","rationale":"出血可能來自需另外診斷的肛門、直腸或結腸病變","recommended_action":"儘速由醫療人員評估出血來源","source":"NIDDK — Symptoms & Causes of Constipation","urgency_level":"same_day"}
    - 另一份 + {"finding":"非刻意體重下降，或症狀持續且自我照護無效","rationale":"持續症狀與非刻意體重下降需要排除結構性或全身性疾病","recommended_action":"安排醫療評估並釐清次發原因","source":"NIDDK — Symptoms & Causes of Constipation; NHS — Constipation","urgency_level":"routine"}
- 出處:[3]

### 4. cond.chronic_diarrhea · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Bloody diarrhea (hematochezia), persistent nocturnal diarrhea waking the patient from sleep, or sustained fever -> urgent medical/GI evaluation (IBD, invasive infection, ischemic colitis, malignancy)
  - 改後 + Unintentional weight loss (>5–10%), steatorrhea/malabsorption signs, or iron-deficiency anemia / hypoalbuminemia -> prompt GI workup (celiac disease, IBD, pancreatic insufficiency, neoplasm)
  - 改後 + Severe dehydration signs (orthostatic dizziness/syncope, minimal/no urine output, confusion, dry mucous membranes, resting tachycardia) -> EMERGENCY ED/IV fluid evaluation
  - 改後 + Recent antibiotic use or hospitalization within 3 months -> test for Clostridioides difficile infection (avoid antimotility agents until severe colitis excluded!)
  - 改後 + New-onset chronic diarrhea in adults aged ≥45–50 years or family history of IBD/colorectal cancer -> colonoscopy/GI evaluation
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"Black, tarry stool or stool containing red blood or pus","rationale":"NIDDK lists black or tarry stool and stool containing blood or pus as warning symptoms requiring prompt medical care","recommended_action":"Contact a medical professional immediately to assess for gastrointestinal bleeding, infection, or inflammatory disease","source":"NIDDK — Symptoms & Causes of Diarrhea","urgency_level":"urgent"}
    - 另一份 + {"finding":"Significant dehydration such as extreme thirst or dry mouth, reduced urination, dark urine, dizziness, or lethargy","rationale":"Severe dehydration may worsen quickly and is a major complication of diarrhea","recommended_action":"Contact a medical professional immediately; altered mental state, fainting, or inability to replace fluids requires emergency care","source":"NIDDK — Symptoms & Causes of Diarrhea","urgency_level":"urgent"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 血性腹瀉、夜間腹瀉致睡眠中斷或持續發燒——儘速轉診腸胃科（排除發炎性腸病、侵襲性感染、缺血性結腸炎或腫瘤）
  - 改後 + 非預期體重減輕（>5–10%）、脂肪瀉／吸收不良或缺鐵性貧血／低白蛋白——儘速完整腸胃檢查（乳糜瀉、IBD、胰臟功能不全、腫瘤）
  - 改後 + 重度脫水徵象（起身頭暈暈厥、少尿／無尿、意識混亂、黏膜乾燥、心搏過速）——立即急診靜脈輸液處置
  - 改後 + 近 3 個月曾用抗生素或住院——務必檢測困難梭狀桿菌（C. difficile），排除重度結腸炎前避免貿然止瀉
  - 改後 + ≥45–50 歲新發慢性腹瀉或具 IBD／大腸癌家族史——轉診大腸鏡與腸胃評估
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"黑色柏油樣便，或糞便含鮮血或膿液","rationale":"NIDDK 將黑便、鮮血便或膿便列為腹瀉時應立即就醫的警示症狀","recommended_action":"立即聯絡醫療人員評估消化道出血、感染或發炎性疾病","source":"NIDDK — Symptoms & Causes of Diarrhea","urgency_level":"urgent"}
    - 另一份 + {"finding":"明顯脫水徵象，例如口乾極渴、尿量減少、深色尿、頭暈或嗜睡","rationale":"嚴重脫水可迅速惡化，且是腹瀉的重要併發症","recommended_action":"立即聯絡醫療人員；若意識改變、昏厥或無法補充液體則緊急處理","source":"NIDDK — Symptoms & Causes of Diarrhea","urgency_level":"urgent"}
- 出處:[4]

### 5. cond.cinv · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + ANY single oral temperature ≥38.0°C (100.4°F), rigors, or chills during chemotherapy -> IMMEDIATE oncology/ED emergency evaluation for FEBRILE NEUTROPENIA (do NOT wait 1 hour and do NOT mask with antipyretics first!)
  - 改後 + Inability to keep oral fluids or prescribed antiemetics down for >24 hours, minimal urination, dizziness on standing, or confusion -> URGENT/ED IV hydration and electrolyte replacement
  - 改後 + Hematemesis (blood or coffee-ground vomit), severe abdominal pain/distension, or inability to pass stool/gas -> EMERGENCY 911/ED (GI bleeding, perforation, or malignant bowel obstruction!)
  - 改後 + New severe headache, focal neurologic deficits, or visual changes -> EMERGENCY ED evaluation (rule out CNS metastasis or intracranial bleed in thrombocytopenic patients!)
  - 改後 + Severe chest pain, shortness of breath, or irregular heartbeat (note QTc prolongation risk of 5-HT3 antiemetics + hypokalemia from vomiting!) -> EMERGENCY 911/ED
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"A temperature of 100.4°F (38°C) or higher during chemotherapy","rationale":"Fever may be the only sign of infection, and infection during chemotherapy can be life-threatening","recommended_action":"Contact the oncology team immediately or follow its emergency instructions and state that chemotherapy is in progress","source":"CDC — Watch Out for Fever","urgency_level":"emergency"}
    - 另一份 + {"finding":"Persistent vomiting, inability to keep fluids down, reduced urine, dizziness, or another sign of dehydration","rationale":"Uncontrolled vomiting can cause dehydration, electrolyte imbalance, and nutritional problems","recommended_action":"Contact the oncology team immediately for fluid, electrolyte, and antiemetic assessment","source":"NCI — Nausea and Vomiting and Cancer Treatment","urgency_level":"urgent"}
    - 另一份 + {"finding":"Blood or coffee-ground material in vomit, severe abdominal pain, altered consciousness, or breathing difficulty","rationale":"Bleeding, an acute abdominal condition, severe infection, or another critical cause is possible and must not be attributed to routine CINV","recommended_action":"Activate emergency medical services immediately","source":"MedlinePlus — Nausea and Vomiting","urgency_level":"emergency"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 化療期間「單次口溫 ≥38.0°C（100.4°F）」、寒顫或畏寒——立即聯繫腫瘤科或赴急診排除「嗜中性球低下發燒」（絕不等待 1 小時，亦不先自行吃退燒藥掩蓋！）
  - 改後 + 無法進水或吞服處方止吐藥逾 24 小時、尿量極少、起身頭暈或意識模糊——緊急急診靜脈輸液與矯正電解質
  - 改後 + 吐血／咖啡渣嘔吐物、劇烈腹痛腹脹或停止排便排氣——立即撥打 911 或急診（消化道出血、穿孔或惡性腸阻塞！）
  - 改後 + 新發劇烈頭痛、神經功能缺損或視力改變——立即急診（排除中樞轉移或血小板低下致顱內出血！）
  - 改後 + 胸痛、呼吸困難或心律不整（嘔吐低血鉀合併 5-HT3 止吐藥可致 QT 延長！）——立即撥打 911 或赴急診
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"化療期間體溫達 38°C（100.4°F）或更高","rationale":"發燒可能是感染唯一徵象，化療期間感染可危及生命","recommended_action":"立即聯絡腫瘤團隊或依其急症指示就醫，並說明正在接受化療","source":"CDC — Watch Out for Fever","urgency_level":"emergency"}
    - 另一份 + {"finding":"持續嘔吐、無法保留液體、尿量減少、頭暈或其他脫水徵象","rationale":"未控制的嘔吐可造成脫水、電解質失衡與營養問題","recommended_action":"立即聯絡腫瘤團隊評估補液、電解質與止吐方案","source":"NCI — Nausea and Vomiting and Cancer Treatment","urgency_level":"urgent"}
    - 另一份 + {"finding":"嘔血、咖啡渣樣嘔吐物、劇烈腹痛、意識改變或呼吸困難","rationale":"可能為出血、急腹症、嚴重感染或其他危急原因，不應歸因於一般 CINV","recommended_action":"立即啟動緊急醫療服務","source":"MedlinePlus — Nausea and Vomiting","urgency_level":"emergency"}
- 出處:[5]

### 6. cond.diabetic_neuropathy · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Any new foot ulcer, blister, black/necrotic toe, warmth/redness/swelling, or purulent drainage -> URGENT podiatry/wound-care/ED evaluation (high risk of limb-threatening infection, osteomyelitis, and amputation!)
  - 改後 + Hot, red, swollen, deformed foot (often relatively painless!) -> URGENT orthopedic/podiatry evaluation (acute CHARCOT NEUROARTHROPATHY — immediate offloading mandatory!)
  - 改後 + Rapidly progressive, asymmetric, predominantly MOTOR weakness or proximal thigh wasting -> URGENT neurology workup (rule out CIDP, Guillain-Barré syndrome, diabetic amyotrophy, or spinal cord compression!)
  - 改後 + Severe orthostatic dizziness/syncope, resting tachycardia, or silent chest discomfort/dyspnea -> prompt cardiology/medical evaluation (diabetic autonomic neuropathy / silent myocardial ischemia!)
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"A foot infection that is turning black or becoming foul-smelling","rationale":"In diabetes, combined nerve and blood-flow problems can allow infection to progress rapidly and threaten the limb","recommended_action":"Obtain immediate medical evaluation for gangrene or severe infection","source":"NIDDK — Diabetes & Foot Problems","urgency_level":"urgent"}
    - 另一份 + {"finding":"A new blister, wound, ulcer, redness, swelling, drainage, or ingrown toenail","rationale":"Reduced sensation can allow a small injury to worsen without being noticed","recommended_action":"Do not self-treat; contact a medical or foot-care professional promptly","source":"CDC — Your Feet and Diabetes","urgency_level":"same_day"}
    - 另一份 + {"finding":"A marked change in foot color, temperature, or shape, or sudden inability to bear weight or walk","rationale":"This may indicate infection, impaired blood flow, a bone or joint problem, or progressive nerve injury","recommended_action":"Obtain prompt foot, circulation, and neurologic assessment","source":"CDC — Your Feet and Diabetes","urgency_level":"same_day"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 足部任何新發潰瘍、水泡、發黑壞死、紅腫發熱或流膿——緊急足科／傷口門診或急診評估（高截肢與骨髓炎風險！）
  - 改後 + 單足發熱紅腫變形（卻常相對不痛！）——緊急骨科／足科評估（急性夏科氏神經關節病變 Charcot foot——必須立即免負重！）
  - 改後 + 快速惡化、不對稱、以「運動無力」為主或近端大腿萎縮——緊急神經科排查（排除 CIDP、格林巴利、糖尿病肌萎縮或脊髓壓迫！）
  - 改後 + 重度姿勢性暈厥、靜息心搏過速或無痛性胸悶氣促——儘速心臟內科評估（自主神經病變／無痛性心肌缺血！）
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"足部感染、發黑或出現惡臭","rationale":"糖尿病合併神經與血流問題時，感染可快速惡化並威脅肢體","recommended_action":"立即接受醫療評估，以排除壞疽或嚴重感染","source":"NIDDK — Diabetes & Foot Problems","urgency_level":"urgent"}
    - 另一份 + {"finding":"新發水泡、傷口、潰瘍、紅腫、化膿或嵌甲","rationale":"感覺下降可能使小傷口在未察覺下惡化","recommended_action":"不要自行處理，儘速聯絡一般醫師或足病專業人員","source":"CDC — Your Feet and Diabetes","urgency_level":"same_day"}
    - 另一份 + {"finding":"足部顏色、溫度或形狀明顯改變，或突然無法承重／行走","rationale":"可能提示感染、血流障礙、骨關節問題或進展性神經損傷","recommended_action":"儘速接受足部、血流與神經評估","source":"CDC — Your Feet and Diabetes","urgency_level":"same_day"}
- 出處:[6]

### 7. cond.dizziness_vertigo · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Acute vertigo/dizziness with ANY "5 Ds" or focal neurological signs — Diplopia, Dysarthria, Dysphagia, Dysmetria/ataxia, sensory/motor Deficit, Horner syndrome, or inability to stand/walk unassisted (truncal ataxia) -> CALL 911 IMMEDIATELY (posterior circulation / cerebellar stroke!)
  - 改後 + HINTS central danger signs (ONLY interpretable by trained clinician in continuous acute vertigo WITH spontaneous nystagmus): NORMAL Head Impulse Test, Direction-changing/vertical/pure torsional nystagmus, OR Skew deviation (plus new unilateral hearing loss in HINTS-Plus -> AICA stroke!) -> EMERGENCY 911/ED!
  - 改後 + Sudden severe occipital/neck pain + vertigo (especially after neck trauma/manipulation!) -> EMERGENCY 911/ED (vertebral artery dissection!)
  - 改後 + Dizziness/presyncope with chest pain, palpitations, exertional syncope, or abnormal heart rate/hypotension -> EMERGENCY 911/ED (arrhythmia, MI, PE, GI bleed!)
  - 改後 + New sudden severe unilateral hearing loss with vertigo -> URGENT ENT/ED evaluation (labyrinthine/AICA stroke vs sudden sensorineural hearing loss)
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"Dizziness or vertigo with sudden one-sided weakness or numbness, trouble speaking, or vision change","rationale":"This may represent acute stroke or another central neurologic emergency","recommended_action":"Activate emergency medical services immediately","source":"MedlinePlus — Dizziness and vertigo aftercare; CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
    - 另一份 + {"finding":"Dizziness or vertigo with fainting, reduced alertness, or inability to awaken normally","rationale":"A cardiovascular, neurologic, or other life-threatening cause is possible","recommended_action":"Activate emergency medical services immediately","source":"MedlinePlus — Dizziness and vertigo aftercare","urgency_level":"emergency"}
    - 另一份 + {"finding":"Sudden inability to walk, severe loss of balance, or loss of coordination","rationale":"CDC lists sudden trouble walking, dizziness, loss of balance, or lack of coordination as stroke warning signs","recommended_action":"Use an acute stroke pathway immediately","source":"CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 急性頭暈眩暈合併任何神經缺損（5 Ds：複視、口齒不清、吞嚥困難、肢體共濟失調、臉或肢體麻無力、霍納氏徵，或「無法獨立站立行走」之軀幹共濟失調）——立即撥打 911（後循環腦幹／小腦中風！）
  - 改後 + 急性持續眩暈伴自發眼震之 HINTS 中樞危險徵（限受訓醫師判讀）：頭脈衝試驗「正常」、換向／垂直／純旋轉眼震或眼偏斜（HINTS-Plus 加新發單耳失聰警戒 AICA 中風！）——立即 911／急診！
  - 改後 + 突發劇烈後枕或頸部疼痛伴眩暈（尤見於頸部外傷或整脊後！）——立即撥打 911（椎動脈剝離！）
  - 改後 + 頭暈近暈厥伴胸痛、心悸、運動暈厥或低血壓——立即撥打 911（心律不整、心肌梗塞、肺栓塞或內出血！）
  - 改後 + 眩暈合併突發單側重度聽力喪失——緊急耳鼻喉／急診評估（排除 AICA 中風或突發性耳聾）
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"頭暈或眩暈合併突然單側無力／麻木、說話困難或視力改變","rationale":"可能為急性中風或其他中樞神經急症","recommended_action":"立即啟動緊急醫療服務","source":"MedlinePlus — Dizziness and vertigo aftercare; CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
    - 另一份 + {"finding":"頭暈或眩暈合併昏厥、意識下降或無法正常喚醒","rationale":"可能為心血管、神經或其他威脅生命的病因","recommended_action":"立即啟動緊急醫療服務","source":"MedlinePlus — Dizziness and vertigo aftercare","urgency_level":"emergency"}
    - 另一份 + {"finding":"突然無法行走、嚴重失去平衡或協調","rationale":"CDC 將突發行走困難、頭暈、失衡或失去協調列為中風警訊","recommended_action":"立即按急性中風路徑評估","source":"CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
- 出處:[7]

### 8. cond.essential_tremor · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Sudden-onset or rapidly progressive tremor, OR tremor accompanied by severe headache, weakness, diplopia, slurred speech, or acute gait instability -> EMERGENCY 911/ED (stroke, mass lesion, acute toxicity!)
  - 改後 + Unilateral/markedly asymmetric resting tremor with bradykinesia, cogwheel rigidity, shuffling gait, or REM sleep behavior disorder -> neurology referral (evaluate for Parkinsonism!)
  - 改後 + Tremor with tachycardia, weight loss, heat intolerance, or exophthalmos -> prompt medical workup (hyperthyroidism / thyroid storm screen!)
  - 改後 + Tremor in patients aged <40–50 years with liver disease, psychiatric changes, or Kayser-Fleischer rings -> URGENT neurology/GI workup (rule out Wilson disease!)
  - 改後 + New coarse tremor + confusion/nausea/ataxia in a patient taking LITHIUM -> EMERGENCY ED evaluation (acute lithium toxicity — Package 12 drug.lithium!)
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"A new tremor, or tremor that interferes with writing, eating, dressing, work, or other daily activities","rationale":"Essential tremor is a clinical diagnosis after other causes are considered; a new or disabling tremor should not be self-classified","recommended_action":"Arrange medical and neurologic assessment to identify tremor type and reversible causes","source":"MedlinePlus — Essential tremor","urgency_level":"routine"}
    - 另一份 + {"finding":"Sudden-onset tremor with one-sided weakness or numbness, facial droop, speech or vision change, or trouble walking","rationale":"This may represent stroke or another acute neurologic event rather than essential tremor","recommended_action":"Activate emergency medical services immediately","source":"MedlinePlus — Tremor; CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
    - 另一份 + {"finding":"Tremor with marked rigidity, slowed movement, worsening balance, or another new neurologic symptom","rationale":"These features may indicate another movement disorder or neurologic disease","recommended_action":"Arrange neurology review of the diagnosis","source":"MedlinePlus — Tremor","urgency_level":"routine"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 突發性或快速惡化顫抖，或伴劇烈頭痛、無力、複視、口齒不清或急性步態不穩——立即撥打 911／急診（中風、腦腫瘤或急性中毒！）
  - 改後 + 單側或顯著不對稱「靜止性顫抖」伴動作遲緩、齒輪狀僵硬或小碎步——轉診神經科（評估巴金森氏症候群！）
  - 改後 + 顫抖伴心悸、體重驟降、怕熱或突眼——儘速檢驗甲狀腺功能（排除甲狀腺亢進／風暴！）
  - 改後 + <40–50 歲顫抖伴肝病、精神變化或角膜銅環——緊急神經／肝膽排查（排除威爾森氏症！）
  - 改後 + 服用「鋰鹽」者出現新發粗大顫抖伴意識混亂、噁心或步態不穩——立即急診（急性鋰中毒——對齊 Package 12 drug.lithium！）
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"新出現的顫抖，或顫抖已妨礙書寫、進食、穿衣、工作或其他日常活動","rationale":"原發性顫抖是排除其他原因後的臨床診斷，新發或失能性顫抖不能自行定性","recommended_action":"安排醫療與神經學評估，以確認顫抖類型與可逆原因","source":"MedlinePlus — Essential tremor","urgency_level":"routine"}
    - 另一份 + {"finding":"顫抖突然發作並合併單側無力／麻木、臉歪、說話或視力改變、行走不穩","rationale":"可能為中風或其他急性神經事件，而非原發性顫抖","recommended_action":"立即啟動緊急醫療服務","source":"MedlinePlus — Tremor; CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
    - 另一份 + {"finding":"顫抖合併明顯僵硬、動作遲緩、平衡惡化或其他新神經症狀","rationale":"這些表現提示可能存在其他動作障礙或神經疾病","recommended_action":"安排神經科評估重新檢視診斷","source":"MedlinePlus — Tremor","urgency_level":"routine"}
- 出處:[8]

### 9. cond.food_sensitivity · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Hives/urticaria, lip/tongue/throat swelling (angioedema), wheezing, hoarseness, sudden dizziness, or throat tightness within minutes to 2 hours of eating -> EMERGENCY 911 + epinephrine (IgE-mediated ANAPHYLAXIS, NOT food intolerance!)
  - 改後 + Unintentional weight loss, bloody stools, persistent nocturnal diarrhea, iron-deficiency anemia, or growth faltering -> prompt GI evaluation (rule out celiac disease, IBD, eosinophilic GI disease, or malignancy!)
  - 改後 + Severe progressive food avoidance leading to malnutrition, micronutrient deficiencies, or disordered eating (ARFID) -> dietitian and medical/behavioral referral
  - 改後 + Severe abdominal pain with fever or persistent vomiting after eating -> urgent medical workup
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"Sudden swelling of the lips, mouth, tongue, or throat after eating; rapid or difficult breathing; throat tightness; pale or gray color; confusion; or fainting","rationale":"This may be anaphylaxis and must not be classified as ordinary food intolerance","recommended_action":"Activate emergency medical services immediately; if epinephrine has been prescribed, follow the individual's emergency plan","source":"MedlinePlus — Food Allergy; NHS Wales — Food Intolerance","urgency_level":"emergency"}
    - 另一份 + {"finding":"Recurrent symptoms with unintentional weight loss, nutrient deficiency, impaired growth in a child, or a progressively narrowing diet","rationale":"Long-term restriction or an undiagnosed digestive disorder may cause nutritional harm","recommended_action":"Arrange medical and dietetic assessment","source":"NIDDK — Lactose Intolerance; NHS Wales — Food Intolerance","urgency_level":"routine"}
    - 另一份 + {"finding":"A reaction to the same food changes from isolated gastrointestinal symptoms to hives, wheeze, facial or tongue swelling, or dizziness","rationale":"This may represent food allergy rather than intolerance, and severity cannot be predicted from previous reactions","recommended_action":"Stop unsupervised food challenges and seek immediate medical advice; use an emergency pathway for breathing or circulatory symptoms","source":"MedlinePlus — Food Allergy; Food Allergy Testing","urgency_level":"urgent"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 進食後數分鐘至 2 小時內出現蕁麻疹、嘴唇／舌頭／喉嚨腫脹、喘鳴、聲音沙啞、暈厥或喉頭緊縮——立即撥打 911 並使用腎上腺素（此為 IgE 過敏性休克，絕非食物不耐！）
  - 改後 + 非預期體重減輕、血便、夜間腹瀉、缺鐵性貧血或兒童生長遲滯——儘速腸胃科排查（排除乳糜瀉、IBD、嗜酸性腸胃炎或腫瘤！）
  - 改後 + 過度嚴格避食導致營養不良、微量營養素缺乏或進食障礙——轉診註冊營養師與醫療團隊
  - 改後 + 餐後劇烈腹痛伴發燒或持續嘔吐——儘速就醫評估
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"進食後突然口唇、口腔、舌或喉嚨腫脹，呼吸急促／困難、喉嚨緊、臉色發灰發白、意識混亂或昏厥","rationale":"這可能是過敏性休克，不能歸為一般食物不耐","recommended_action":"立即啟動緊急醫療服務；若已處方 epinephrine，依個人急救計畫使用","source":"MedlinePlus — Food Allergy; NHS Wales — Food Intolerance","urgency_level":"emergency"}
    - 另一份 + {"finding":"反覆症狀伴隨非刻意體重下降、營養不足、兒童生長問題或飲食範圍持續縮小","rationale":"長期限制飲食或未診斷的消化疾病可能造成營養傷害","recommended_action":"安排醫療與營養評估","source":"NIDDK — Lactose Intolerance; NHS Wales — Food Intolerance","urgency_level":"routine"}
    - 另一份 + {"finding":"同一食物反應由原本腸胃症狀轉為蕁麻疹、喘鳴、臉舌腫脹或頭暈","rationale":"表現可能屬食物過敏而非不耐，嚴重度不可由過去反應預測","recommended_action":"停止自行挑戰食物並立即尋求醫療建議；出現呼吸或循環症狀按急症處理","source":"MedlinePlus — Food Allergy; Food Allergy Testing","urgency_level":"urgent"}
- 出處:[9]

### 10. cond.gallbladder_dysfunction · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Right upper quadrant pain lasting >6 hours with fever, chills, or positive Murphy sign -> EMERGENCY ED evaluation (acute cholecystitis!)
  - 改後 + Jaundice (yellow skin/sclera), dark tea-colored urine, pale clay stools, plus fever/RUQ pain (Charcot triad) or hypotension/confusion (Reynolds pentad) -> EMERGENCY 911/ED (ascending cholangitis — life-threatening sepsis!)
  - 改後 + Severe epigastric/RUQ pain radiating straight to the back with persistent vomiting -> EMERGENCY ED evaluation (acute biliary pancreatitis!)
  - 改後 + Unintentional weight loss, painless progressive jaundice, or palpable gallbladder -> URGENT GI/oncology workup (biliary/pancreatic malignancy!)
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"Fever, including low-grade fever, chills, or jaundice of the skin or whites of the eyes","rationale":"These findings may signal infection, persistent biliary obstruction, or a hepatopancreatic complication and must not be classified as uncomplicated functional pain","recommended_action":"Obtain immediate medical assessment; activate emergency services if systemic condition worsens, consciousness changes, or pain is severe","source":"NIDDK — Symptoms & Causes of Gallstones","urgency_level":"urgent"}
    - 另一份 + {"finding":"Upper or right-upper abdominal pain lasting several hours, or pain with repeated vomiting, tea-colored urine, or pale stools","rationale":"Functional biliary pain can overlap symptomatically with stone complications, and persistent symptoms require renewed exclusion of structural disease","recommended_action":"Obtain same-day medical assessment to exclude cholecystitis, bile-duct obstruction, and pancreatitis","source":"NIDDK — Symptoms & Causes of Gallstones","urgency_level":"urgent"}
    - 另一份 + {"finding":"New chest pain, breathing difficulty, fainting, or upper abdominal pain with profuse sweating","rationale":"Cardiopulmonary emergencies can present as atypical upper abdominal pain and must not first be attributed to gallbladder dysfunction","recommended_action":"Activate emergency medical services immediately","source":"AcuTing OS safety differential; Cleveland Clinic — Biliary Dyskinesia diagnosis by exclusion","urgency_level":"emergency"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 右上腹劇痛持續 >6 小時伴發燒、畏寒或墨菲氏徵陽性——立即赴急診評估（急性膽囊炎！）
  - 改後 + 黃疸（眼白皮膚發黃）、茶色尿、灰白便合併發燒與右上腹痛（Charcot 三聯徵），或出現低血壓／意識混亂（Reynolds 五聯徵）——立即撥打 911 或赴急診（急性上行性膽管炎——致命敗血症！）
  - 改後 + 劇烈上腹／右上腹痛放射至背部伴持續嘔吐——立即急診評估（急性膽源性胰臟炎！）
  - 改後 + 非預期體重減輕、無痛性漸進黃疸或可觸及腫大膽囊——緊急轉診肝膽腫瘤評估
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"發燒（包括低燒）、畏寒或黃疸（皮膚或眼白發黃）","rationale":"這些表現提示感染、持續膽道阻塞或肝胰併發症，不能歸為單純功能性疼痛","recommended_action":"立即接受醫療評估；若全身狀況惡化、意識改變或疼痛劇烈，啟動急診服務","source":"NIDDK — Symptoms & Causes of Gallstones","urgency_level":"urgent"}
    - 另一份 + {"finding":"上腹或右上腹痛持續數小時，或伴反覆嘔吐、茶色尿、灰白便","rationale":"功能性膽道疼痛與結石併發症的症狀可能重疊，持續症狀需要重新排除結構性疾病","recommended_action":"當日接受醫療評估以排除膽囊炎、膽管阻塞與胰臟炎","source":"NIDDK — Symptoms & Causes of Gallstones","urgency_level":"urgent"}
    - 另一份 + {"finding":"新出現胸痛、呼吸困難、昏厥或上腹痛合併大量出汗","rationale":"心肺急症可能以非典型上腹痛表現，不可先假定為膽囊功能障礙","recommended_action":"立即啟動緊急醫療服務","source":"AcuTing OS safety differential; Cleveland Clinic — Biliary Dyskinesia diagnosis by exclusion","urgency_level":"emergency"}
- 出處:[10]

### 11. cond.migraine_vestibular · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + First-ever acute severe vertigo or "worst headache of life" (thunderclap onset) -> EMERGENCY 911/ED (subarachnoid hemorrhage or posterior circulation stroke!)
  - 改後 + Progressive unilateral hearing loss, persistent low-frequency tinnitus, or focal cranial-nerve deficits -> URGENT neurology/ENT MRI evaluation (rule out vestibular schwannoma / cerebellopontine angle tumor or Meniere overlap!)
  - 改後 + Diplopia, dysarthria, dysphagia, limb weakness/numbness, or severe inability to walk -> CALL 911 IMMEDIATELY (posterior circulation stroke / brainstem ischemia!)
  - 改後 + New-onset migraine-like headaches with vertigo after age 50, fever, or cancer/immunosuppression history -> URGENT neuroimaging/medical workup
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"A sudden worst headache of life, or a headache reaching peak intensity within seconds to minutes","rationale":"Subarachnoid hemorrhage, a cerebrovascular event, or another dangerous secondary headache must be excluded","recommended_action":"Activate emergency medical services immediately","source":"MedlinePlus — Migraine; data/pathology/red_flag_registry.json","urgency_level":"emergency"}
    - 另一份 + {"finding":"New vertigo with facial or limb weakness or numbness, slurred speech, double vision, marked gait instability, inability to stand, or altered consciousness","rationale":"Posterior-circulation stroke can resemble vestibular migraine or an inner-ear disorder and cannot be excluded by self-assessment","recommended_action":"Activate the emergency stroke pathway immediately","source":"Johns Hopkins Medicine — If You Are Experiencing Dizziness","urgency_level":"emergency"}
    - 另一份 + {"finding":"A first episode of severe vertigo persisting for hours to days with repeated vomiting or difficulty walking, even without obvious neurologic symptoms","rationale":"An acute vestibular syndrome may be vestibular neuritis but can also be a brainstem or cerebellar stroke","recommended_action":"Obtain immediate emergency assessment including eye-movement and neurologic examination by a trained clinician","source":"Johns Hopkins Medicine — If You Are Experiencing Dizziness","urgency_level":"urgent"}
    - 另一份 + {"finding":"New or progressive unilateral hearing loss, otologic neurologic symptoms, or a vertigo pattern clearly different from prior attacks","rationale":"Significant hearing loss suggests Ménière disease or another inner-ear disorder, and a changed pattern requires renewed exclusion of other causes","recommended_action":"Arrange prompt otolaryngology, neurology, and hearing assessment","source":"Johns Hopkins Medicine — Vestibular Migraine","urgency_level":"urgent"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 首次突發劇烈眩暈或「人生最劇烈雷擊樣頭痛」——立即撥打 911／急診（排除蜘蛛膜下腔出血或後循環中風！）
  - 改後 + 漸進性單側聽力下降、持續低頻耳鳴或局灶腦神經缺損——緊急神經／耳鼻喉 MRI 評估（排除聽神經瘤／小腦橋腦角腫瘤或梅尼爾重疊！）
  - 改後 + 複視、口齒不清、吞嚥困難、肢體無力麻木或無法行走——立即撥打 911（後循環／腦幹中風！）
  - 改後 + 50 歲後新發偏頭痛樣眩暈、發燒或癌症／免疫低下史——緊急神經影像與醫療排查
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"突發人生中最嚴重的頭痛，或頭痛在數秒至數分鐘內達高峰","rationale":"需排除蛛網膜下腔出血、腦血管事件或其他危急的繼發性頭痛","recommended_action":"立即啟動緊急醫療服務","source":"MedlinePlus — Migraine; data/pathology/red_flag_registry.json","urgency_level":"emergency"}
    - 另一份 + {"finding":"新發眩暈伴臉或肢體無力／麻木、說話含糊、複視、明顯步態不穩、無法站立或意識改變","rationale":"後循環中風可與前庭性偏頭痛或內耳眩暈相似，不能靠症狀自行排除","recommended_action":"立即啟動中風急救路徑","source":"Johns Hopkins Medicine — If You Are Experiencing Dizziness","urgency_level":"emergency"}
    - 另一份 + {"finding":"第一次發生持續數小時至數日的劇烈眩暈，伴反覆嘔吐或難以行走，即使沒有明顯神經症狀","rationale":"急性前庭症候群可能來自前庭神經炎，也可能是腦幹或小腦中風","recommended_action":"立即接受急症評估，由具訓練的臨床人員檢查眼球運動與神經功能","source":"Johns Hopkins Medicine — If You Are Experiencing Dizziness","urgency_level":"urgent"}
    - 另一份 + {"finding":"新出現或進行性單側聽力下降、耳部神經症狀，或眩暈型態與既往發作明顯不同","rationale":"明顯聽力下降提示梅尼爾氏症或其他內耳疾病，型態改變亦需重新排除其他原因","recommended_action":"儘快安排耳鼻喉／神經科與聽力評估","source":"Johns Hopkins Medicine — Vestibular Migraine","urgency_level":"urgent"}
- 出處:[11]

### 12. cond.nausea_vomiting · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Hematemesis (bright red blood or coffee-ground emesis) or melena -> EMERGENCY 911/ED (upper GI bleeding!)
  - 改後 + Severe acute abdominal pain with rigidity/guarding, bilious or feculent vomiting, or inability to pass stool/flatus -> EMERGENCY 911/ED (bowel obstruction, perforation, or mesenteric ischemia!)
  - 改後 + Thunderclap/severe headache, stiff neck, photophobia, focal neurologic deficit, or altered mental status -> EMERGENCY 911/ED (increased ICP, intracranial hemorrhage, or meningitis!)
  - 改後 + Chest pain, diaphoresis, jaw/arm radiation, or unexplained dyspnea (especially in women, elderly, or diabetics) -> EMERGENCY 911/ED (acute coronary syndrome!)
  - 改後 + Inability to keep fluids down >24 hours, signs of severe dehydration/oliguria, or diabetic ketoacidosis signs (polyuria, fruity breath, rapid deep breathing) -> EMERGENCY ED evaluation
  - 改後 + Any woman of reproductive age with unexplained nausea/vomiting -> check pregnancy test (rule out pregnancy / hyperemesis gravidarum / ectopic pregnancy!)
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"Blood in the vomit","rationale":"MedlinePlus lists blood in vomit as a warning symptom requiring immediate medical contact","recommended_action":"Contact a medical professional immediately to evaluate gastrointestinal bleeding","source":"MedlinePlus — Nausea and Vomiting","urgency_level":"urgent"}
    - 另一份 + {"finding":"Severe headache with a stiff neck","rationale":"This combination is not explained by an uncomplicated gastrointestinal symptom","recommended_action":"Obtain immediate medical evaluation to exclude meningeal irritation or another central neurologic emergency","source":"MedlinePlus — Nausea and Vomiting","urgency_level":"urgent"}
    - 另一份 + {"finding":"Severe abdominal pain or signs of dehydration","rationale":"This may indicate an abdominal emergency or dehydration requiring fluid treatment","recommended_action":"Contact a medical professional immediately; altered mental state, fainting, or inability to replace fluids requires emergency care","source":"MedlinePlus — Nausea and Vomiting","urgency_level":"urgent"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 吐鮮血、咖啡渣樣嘔吐物或解黑便——立即撥打 911 或赴急診（上消化道出血！）
  - 改後 + 劇烈腹痛伴腹肌僵硬、膽汁樣或糞臭味嘔吐、停止排便排氣——立即撥打 911 或赴急診（腸阻塞、穿孔或腸繫膜缺血！）
  - 改後 + 雷擊樣劇烈頭痛、頸部僵硬、畏光、局灶神經缺損或意識改變——立即撥打 911 或赴急診（顱內壓升高、腦出血或腦膜炎！）
  - 改後 + 伴胸痛、冒冷汗、下頷／手臂放射痛或不明喘促（尤見於女性、高齡、糖尿病）——立即撥打 911（急性冠心症！）
  - 改後 + 無法進水超過 24 小時、重度脫水少尿，或疑糖尿病酮酸中毒（多尿、深快呼吸）——立即赴急診評估
  - 改後 + 所有育齡女性不明原因噁心嘔吐——務必優先驗孕（排除懷孕、妊娠劇吐或子宮外孕！）
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"嘔吐物帶血","rationale":"MedlinePlus 將嘔血列為需要立即聯絡醫療人員的警示症狀","recommended_action":"立即聯絡醫療人員評估消化道出血","source":"MedlinePlus — Nausea and Vomiting","urgency_level":"urgent"}
    - 另一份 + {"finding":"劇烈頭痛伴隨頸部僵硬","rationale":"此組合不是單純胃腸症狀","recommended_action":"立即醫療評估，排除腦膜刺激或其他中樞神經急症","source":"MedlinePlus — Nausea and Vomiting","urgency_level":"urgent"}
    - 另一份 + {"finding":"劇烈腹痛或出現脫水徵兆","rationale":"可能提示腹部急症或需要補液治療的脫水","recommended_action":"立即聯絡醫療人員；若意識改變、昏厥或無法補液則緊急處理","source":"MedlinePlus — Nausea and Vomiting","urgency_level":"urgent"}
- 出處:[12]

### 13. cond.post_op_ileus · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + Worsening severe abdominal pain, peritoneal rigidity/rebound tenderness, fever >38.0°C, or persistent tachycardia -> EMERGENCY surgical evaluation (rule out ANASTOMOTIC LEAK, intra-abdominal abscess, or bowel ischemia/perforation!)
  - 改後 + High-pitched tinkling bowel sounds, colicky crescendo pain, bilious/feculent vomiting, or complete failure to improve beyond postoperative day 4–5 -> URGENT surgical imaging (rule out mechanical small bowel obstruction!)
  - 改後 + Hemodynamic instability (hypotension, oliguria, confusion) or wound dehiscence/purulent drainage -> EMERGENCY surgical team / ED evaluation
  - 改後 + Persistent vomiting with electrolyte depletion -> monitor for cardiac arrhythmia and aspiration risk
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"Inability to pass stool or gas, persistent abdominal swelling, or continued vomiting","rationale":"This may be persistent ileus or complete mechanical obstruction; complete bowel obstruction is a medical emergency","recommended_action":"Contact the surgical team immediately or obtain emergency assessment","source":"MedlinePlus — Intestinal obstruction and Ileus; Intestinal Obstruction","urgency_level":"urgent"}
    - 另一份 + {"finding":"Persistent or worsening abdominal pain, abdominal tenderness or rigidity, fever, rapid heart rate, or systemic deterioration","rationale":"Intestinal ischemia, tissue death, perforation, peritonitis, or intra-abdominal infection must be excluded","recommended_action":"Activate emergency and surgical assessment immediately","source":"MedlinePlus — Intestinal obstruction and Ileus; NIDDK — Abdominal Adhesions","urgency_level":"emergency"}
    - 另一份 + {"finding":"Blood or coffee-ground material in vomit, breathing difficulty, fainting, or altered consciousness","rationale":"Gastrointestinal bleeding, aspiration, shock, or another critical postoperative complication is possible","recommended_action":"Activate emergency medical services immediately","source":"AcuTing OS postoperative safety differential; MedlinePlus obstruction complications","urgency_level":"emergency"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 腹痛加劇、腹膜僵硬反彈痛、發燒 >38.0°C 或持續心搏過速——緊急外科評估（排除「吻合口滲漏」、腹腔膿瘍或腸缺血穿孔！）
  - 改後 + 高音調金屬腸音、陣發絞痛加劇、膽汁／糞臭嘔吐或術後 4–5 天未改善——緊急外科影像排查（機械性小腸阻塞！）
  - 改後 + 血壓下降、少尿、意識混亂或傷口裂開流膿——立即外科急診處置
  - 改後 + 持續嘔吐併電解質流失——警戒心律不整與吸入性肺炎風險
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"無法排便或排氣、腹部持續膨脹，或持續嘔吐","rationale":"這可能是持續腸麻痺或完全性機械阻塞；完全性腸阻塞屬醫療急症","recommended_action":"立即聯絡手術團隊或接受急症評估","source":"MedlinePlus — Intestinal obstruction and Ileus; Intestinal Obstruction","urgency_level":"urgent"}
    - 另一份 + {"finding":"腹痛持續或加劇、出現腹部壓痛或僵硬、發燒、心跳加快或全身狀況惡化","rationale":"需排除腸缺血、壞死、穿孔、腹膜炎或腹腔感染","recommended_action":"立即啟動急診／手術評估","source":"MedlinePlus — Intestinal obstruction and Ileus; NIDDK — Abdominal Adhesions","urgency_level":"emergency"}
    - 另一份 + {"finding":"嘔吐物帶血或咖啡渣樣、呼吸困難、昏厥或意識改變","rationale":"可能存在消化道出血、吸入、休克或其他術後危急併發症","recommended_action":"立即啟動緊急醫療服務","source":"AcuTing OS postoperative safety differential; MedlinePlus obstruction complications","urgency_level":"emergency"}
- 中英差異(package13,只看這次交的內容):數字不同:只在中文 5 day;只在英文 無
- 出處:[13]

### 14. cond.stroke_rehab · red_flags
先處理:**另一條未併分支對同一欄有不同內容,先定用哪一份**;之後:要 SOL 與臨床安全審;要 Ting 核准
- `red_flags_en`(fill,package13)
  - 改前 (空)
  - 改後 + ANY NEW or WORSENING acute focal neurologic deficit — BE-FAST (Balance loss, Eye/vision loss, Face droop, Arm/leg weakness, Speech slurring/aphasia, sudden severe headache) -> CALL 911 IMMEDIATELY (recurrent acute stroke / hemorrhagic transformation — time-critical thrombolysis/thrombectomy window!)
  - 改後 + Coughing/choking on liquids, wet/gurgly voice after swallowing, fever, or new shortness of breath -> URGENT medical evaluation (dysphagia with aspiration pneumonia!)
  - 改後 + Unilateral calf swelling/warmth/pain or sudden pleuritic chest pain/dyspnea -> URGENT/911 evaluation (DVT / pulmonary embolism!)
  - 改後 + Severe suicidal ideation or severe post-stroke depression -> IMMEDIATE 988/911 crisis or urgent psychiatric evaluation
  - 改後 + Uncontrolled severe hypertension (BP ≥180/120 mmHg with symptoms) or major bleeding while on anticoagulants/antiplatelets -> EMERGENCY 911/ED
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"Sudden new or recurrent one-sided weakness or numbness of the face, arm, or leg, facial droop, or arm drift","rationale":"This may be acute stroke, for which treatment is time-dependent","recommended_action":"Activate emergency medical services immediately and record symptom-onset time","source":"CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
    - 另一份 + {"finding":"Sudden trouble speaking or understanding, vision change, trouble walking, loss of balance, or loss of coordination","rationale":"CDC lists these as acute stroke warning signs","recommended_action":"Activate emergency medical services immediately","source":"CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
    - 另一份 + {"finding":"A sudden severe headache with no known cause, or any warning symptom that resolves after a few minutes","rationale":"Transient symptoms may represent a transient ischemic attack and still signal major risk","recommended_action":"Obtain emergency assessment even if symptoms resolve","source":"CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
- `red_flags_zh`(fill,package13)
  - 改前 (空)
  - 改後 + 任何「新發或惡化」之急性局灶神經缺損（BE-FAST：平衡喪失、視力缺損、臉歪、肢體無力、口齒不清或突發劇烈頭痛）——立即撥打 911（疑再次急性中風或出血轉化——分秒必爭！）
  - 改後 + 喝水嗆咳、吞嚥後聲音含糊濕潤、發燒或新發氣喘——緊急醫療評估（吞嚥障礙併吸入性肺炎！）
  - 改後 + 單側小腿腫熱痛或突發胸痛氣促——緊急／911 評估（深層靜脈栓塞／肺栓塞！）
  - 改後 + 嚴重自殺意念或重度中風後憂鬱——立即 988／911 危機處置或精神科緊急評估
  - 改後 + 重度高血壓急症（≥180/120 mmHg 伴症狀）或抗凝／抗血小板藥物相關重大出血——立即 911／急診
  - 另一條分支 `codex/condition-safety-b1`:**內容不同**,它寫的是:
    - 另一份 + {"finding":"突然新發或復發的單側臉、手臂或腿無力／麻木，臉歪或手臂下垂","rationale":"可能為急性中風，治療具有時間窗","recommended_action":"立即啟動緊急醫療服務並記錄症狀開始時間","source":"CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
    - 另一份 + {"finding":"突然說話困難、理解困難、視力改變、行走不穩、失去平衡或協調","rationale":"這些是 CDC 列出的急性中風警訊","recommended_action":"立即啟動緊急醫療服務","source":"CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
    - 另一份 + {"finding":"突然發生、原因不明的劇烈頭痛，或上述症狀數分鐘後自行消失","rationale":"短暫症狀可能是短暫性腦缺血發作，仍代表重大風險","recommended_action":"仍須立即接受急症評估，不因症狀消失而延誤","source":"CDC — Signs and Symptoms of Stroke","urgency_level":"emergency"}
- 出處:[14]

## 出處

[1] pubmed 38294832 pubmed:38294832 (Dis Colon Rectum 2024; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[2] pubmed 38261232 pubmed:38261232 (Curr Pain Headache Rep 2024; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[3] pubmed 37211380 pubmed:37211380 (Gastroenterology 2023; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[4] pubmed 32293842 pubmed:32293842 (Am Fam Physician 2020; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[5] pubmed 38594320 pubmed:38594320 (Support Care Cancer 2024; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[6] pubmed 27999003 pubmed:27999003 (Diabetes Care 2017; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[7] pubmed 37166022 pubmed:37166022 (Acad Emerg Med 2023; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[8] pubmed 29193359 pubmed:29193359 (Mov Disord 2018; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[9] pubmed 31336652 pubmed:31336652 (Nutrients 2019; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[10] pubmed 33478678 pubmed:33478678 (Dis Mon 2021; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[11] pubmed 35859353 pubmed:35859353 (Brain 2022; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[12] pubmed 29545633 pubmed:29545633 (Am J Gastroenterol 2018; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[13] pubmed 38875379 pubmed:38875379 (Medicine (Baltimore) 2024; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[14] pubmed 27145936 pubmed:27145936 (Stroke 2016; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
