# SOL 審核 L-B：同欄還沒審過的句子（1/2）（2026-12-30）

這些句子跟你在 E1–E5 裁定過的句子在同一欄，但還沒送你審。Claude 讀過，沒有標出問題，不代表已查證。「…」表示中間夾著你裁定過的句子。

**語境**：美國華盛頓州針灸與東方醫學門診的知識卡，讀者是針灸師。都還沒上線。Production Authorization = NOT_GRANTED。

**請審**：醫學內容、臨床安全、急迫程度、針灸師執業範圍、中英文是否同義。英文是對譯，請一起看。

**請這樣回**（L21–L74）：
1. 先列出內容與臨床安全**都**通過、一字不改的編號：`APPROVE: L…`。
2. 其他每一段各寫 `APPROVE_WITH_EDITS`（附完整中英文定稿）、`REJECT` 或 `HOLD`（缺什麼），加一句理由。
3. 每個編號都要出現一次，不要用「其餘比照」帶過。
4. 依據給純文字完整網址或 PMID，並註明有沒有親自打開。沒查證的請寫明，不要當成已核實。

## 西洋參・注意事項　`herb.xi_yang_shen`

**L21**
- 中：與華法林併用須監測國際標準化比值：一項納入二十名年輕健康受試者的隨機雙盲安慰劑對照試驗顯示，西洋參可顯著降低華法林最高國際標準化比值與血中藥物曲線下面積；
- 英：Monitor INR when combined with warfarin: a randomized, double-blind, placebo-controlled trial in 20 healthy young volunteers showed American ginseng (Panax quinquefolius) significantly reduced peak INR (difference -0.19; 95% CI -0.36 to -0.07; P = 0.0012) and plasma warfarin AUC;

## 血脂異常・針灸範圍　`cond.dyslipidemia`

**L22**（可做什麼）
- 中：作為健康飲食生活型態支持，及排除史他汀肌病變後之肌骨不適輔助照護
- 英：Adjunctive lifestyle/dietary habit support and musculoskeletal discomfort care (after ruling out statin-associated necrotizing myopathy or rhabdomyolysis!)

## 克隆氏症・針灸範圍　`cond.crohn_disease`

**L23**（可做什麼）
- 中：僅於胃腸科追蹤且病情緩解或穩定時，作為疲倦、腹痛痙攣與壓力調適之輔助照護
- 英：Adjunctive quality-of-life, fatigue, abdominal cramping, and stress support ONLY in remission or medically supervised stable disease alongside gastroenterology therapy

**L24**（注意）
- 中：關鍵安全：病人常使用生物製劑、免疫抑制劑或類固醇，必須嚴守潔針無菌技術以防感染；嚴禁於腸狹窄、膿瘍、瘻管或造口周圍深刺腹部； … 務必勸導戒菸
- 英：CRITICAL SAFETY: Many patients take biologics (anti-TNF, anti-IL-23, anti-integrin), thiopurines, JAK inhibitors, or systemic steroids -> enforce strict Clean Needle Technique (infection risk!), avoid deep abdominal needling over active strictures, abscesses, fistulas, or ostomy sites, … Note tobacco smoking markedly worsens Crohn flares and strictures

**L25**（共同照護）
- 中：全程配合胃腸專科依 2025 ACG 指引追蹤腸黏膜癒合（糞便鈣衛蛋白、內視鏡）與鐵／B12／維生素 D 缺損；
- 英：Mandatory gastroenterology co-management per 2025 ACG Guideline (treat-to-target endoscopic/biochemical remission, fecal calprotectin, iron/B12/vitamin D monitoring, dysplasia colonoscopy surveillance);

**L26**（備註）
- 中：主觀症狀緩解不等於腸壁黏膜癒合，未控制之全層發炎會導致不可逆腸狹窄與瘻管。
- 英：Symptom relief does not guarantee mucosal healing; untreated subclinical transmural inflammation causes irreversible strictures and fistulas

## 潰瘍性結腸炎・針灸範圍　`cond.ulcerative_colitis`

**L27**（可做什麼）
- 中：僅於胃腸科穩定控制或緩解期作為壓力、睡眠與功能性不適之輔助照護，絕不可於急性發作期作為主要療法
- 英：Adjunctive stress, sleep, and functional symptom support ONLY in quiescent or stable medically managed UC; NEVER primary therapy for active flares

**L28**（共同照護）
- 中：配合胃腸科依 2024 AGA 動態指引追蹤黏膜癒合與大腸癌變監測；
- 英：Mandatory gastroenterology co-management per 2024 AGA Living Guideline (5-ASA, biologics, JAK/S1P modulators, colorectal dysplasia surveillance);

## 記憶力減退・針灸範圍　`cond.poor_memory`

**L29**（可做什麼）
- 中：配合家庭醫學科／神經內科完整認知評估下，作為睡眠、壓力、運動習慣與照護支持之輔助照護
- 英：Adjunctive sleep, stress, vascular-lifestyle, and caregiver-supported wellness care ONLY alongside primary care/neurology cognitive evaluation

**L30**（注意）
- 中：評估用藥安全、走失與駕駛風險；
- 英：（這句英文已在線上、已核准或沒有對應句）

## 下視丘-腦下垂體-腎上腺軸失調・針灸範圍　`cond.hpa_dysregulation`

**L31**（可做什麼）
- 中：排除真正腎上腺功能不全、貧血、甲低與睡眠呼吸中止（或經內分泌科穩定替代治療）後，作為減壓與睡眠生活調養之輔助照護
- 英：Adjunctive stress, sleep, and restorative lifestyle support ONLY AFTER true adrenal insufficiency, anemia, hypothyroidism, and sleep apnea are medically ruled out (or stably managed by endocrinology)

**L32**（共同照護）
- 中：轉診內科／內分泌科檢驗晨間 8 點血清皮質醇與 ACTH、電解質、TSH 與鐵蛋白
- 英：Refer to primary care/endocrinology for 8 AM cortisol + ACTH, BMP (hyponatremia/hyperkalemia), TSH, CBC/ferritin, and formal steroid-tapering guidance

**L33**（備註）
- 中：嚴格區分致命內分泌腎上腺功能不全與無實證「腎上腺疲勞」概念，是避免危象漏診之安全基石。
- 英：Clearly separating true endocrine adrenal insufficiency from unvalidated "adrenal fatigue" protects patients from missed adrenal crisis and unnecessary unproven supplements

## 原發性膽汁性膽管炎・針灸範圍　`cond.primary_biliary_cholangitis`

**L34**（注意）
- 中：若已肝硬化須核對血小板與凝血功能再評估施針
- 英：Check platelet count/INR before needling in cirrhotic patients!

**L35**（備註）
- 中：長期規則服用 UDCA 可顯著延長免換肝存活期，草藥肝傷可能誘發急性肝失代償。
- 英：UDCA substantially prolongs transplant-free survival; herbal hepatotoxicity can precipitate rapid hepatic decompensation in PBC

## 思覺失調症・針灸範圍　`cond.schizophrenia`

**L36**（可做什麼）
- 中：僅限精神科穩定治療且具完整知情同意能力之病人，作為肌肉痠痛、睡眠或壓力調適之輔助照護；絕不可作為精神病症狀主要治療
- 英：Adjunctive stress, sleep, or musculoskeletal pain support ONLY in stable, psychiatrist-managed patients with full decision-making capacity; NEVER primary care for psychosis

**L37**（共同照護）
- 中：全程由精神專科管理藥物、AIMS 運動異常量表、血脂血糖追蹤與心理社會復健；
- 英：Mandatory psychiatry / coordinated specialty care co-management (antipsychotic adherence, metabolic/lipid/HbA1c/AIMS monitoring, CBT for psychosis,

**L38**（備註）
- 中：規律抗精神病藥物治療與多專科社會心理支持為預防復發之不可取代核心。
- 英：Antipsychotic pharmacotherapy plus multidisciplinary psychosocial support is essential for relapse prevention and functional stability

## 小柴胡湯・禁忌　`formula.xiao_chai_hu_tang`

**L39**
- 中：日本 PMDA／厚生勞動省正式監管禁忌（1994 及 1996 緊急安全警訊，針對七味複方小柴胡湯 TJ-9）：除本卡「中西藥交互」欄已載之干擾素併用禁忌外，亦正式禁用於「肝硬化」或「肝癌」患者（尤其血小板 ≤100,000/mm3 者），因日本警戒通報多起嚴重及致死性「間質性肺炎」。
- 英：JAPAN PMDA / MHLW REGULATORY CONTRAINDICATION (1994 & 1996 Emergency Safety Information for 7-herb Sho-saiko-to / TJ-9): In addition to the interferon contraindication already recorded in herb_drug_interactions, formally CONTRAINDICATED in patients with LIVER CIRRHOSIS or LIVER CANCER (especially platelets <=100,000/mm3) due to severe and fatal interstitial pneumonia cases.

**L40**
- 中：重大不良反應警示（日本 Kampo 標示與 NIH LiverTox NBK548777）：曾通報罕見急性藥物性肝損傷／黃疸，以及因方中含甘草引發之假性醛固酮增多症（低血鉀、高血壓、水腫、肌病）；
- 英：CLINICALLY SIGNIFICANT ADVERSE REACTIONS (Japan PMDA Kampo Label & NIH LiverTox NBK548777): Rare idiosyncratic acute drug-induced liver injury/jaundice and licorice-related pseudoaldosteronism (hypokalemia, hypertension, edema, myopathy)

## 何首烏・禁忌　`herb.he_shou_wu`

**L41**
- 中：重大肝毒性禁忌（人體實證與監管警訊）：生何首烏與製何首烏均已有確鑿人體藥物性肝損傷（DILI）與急性肝衰竭病例報告（含與 HLA-B*35:01 基因高度相關之免疫特異質肝損，炮製雖減輕部分毒性但無法消除特異質肝損）；活動性肝病、不明原因肝指數（ALT／AST／膽紅素）升高及曾因何首烏發生肝損者禁用；
- 英：CRITICAL HEPATOTOXICITY CONTRAINDICATION (Human DILI & Regulatory Advisories): BOTH raw (Sheng) and processed (Zhi) He Shou Wu have confirmed human drug-induced liver injury (DILI) and acute liver failure cases (including HLA-B*35:01 immune-mediated idiosyncratic susceptibility; processing reduces anthraquinones but does NOT eliminate human idiosyncratic DILI). Contraindicated in active liver disease, unexplained elevated LFTs, or prior He Shou Wu liver injury;

## 急性腎損傷・針灸範圍　`cond.acute_kidney_injury`

**L42**（注意）
- 中：嚴禁以利水中藥自行處理少尿無尿或急性水腫
- 英：Never treat oliguria/anuria or rapidly worsening edema with herbal diuretics!

## 黃疸・問診　`sym.jaundice`

**L43**
- 中：自然光下檢查鞏膜與舌下黏膜發黃（血清膽紅素通常 >2.5–3 mg/dL 顯現）、右上腹墨菲氏徵象（膽囊炎）、無痛腫大膽囊（Courvoisier 徵象警示胰頭／膽管腫瘤！）、肝脾腫大、腹水、蜘蛛痣與撲翼樣震顫（肝性腦病變！）
- 英：Inspect sclera and sublingual frenulum in natural light (bilirubin >2.5-3 mg/dL), RUQ Murphy sign, painless palpable gallbladder (Courvoisier sign -> malignancy!), hepatosplenomegaly, ascites, spider angiomata, and asterixis (encephalopathy!)

**L44**
- 中：所有新發黃疸均須立即西醫檢驗！查總／直接（結合型）膽紅素、AST/ALT/ALP/GGT、白蛋白、PT/INR、CBC／網狀紅血球／LDH／haptoglobin（排除溶血！）、病毒性肝炎血清（A/B/C）及「右上腹超音波」排除膽道阻塞；
- 英：ALL new jaundice requires prompt medical workup: total & direct bilirubin, AST/ALT/ALP/GGT, albumin, PT/INR, CBC/hemolysis labs, viral hepatitis panel, and RUQ ultrasound (biliary obstruction);

## 酒糟性皮膚炎・針灸範圍　`cond.rosacea`

**L45**（可做什麼）
- 中：配合皮膚科標準防曬與外用／口服藥物下，可採「遠端體針」作為自律神經減壓與體質輔助照護
- 英：Adjunctive systemic heat/stress regulation using DISTAL body points alongside dermatology skincare and topical/oral therapy

**L46**（注意）
- 中：嚴禁於發炎紅斑丘疹膿皰與擴張微血管處直接臉部針刺，亦禁臉部熱敷、烤燈、拔罐或強力刮痧（會劇烈誘發神經血管潮紅惡化！）；
- 英：AVOID local facial needling directly into actively inflamed erythematous papules/pustules or prominent telangiectasias, and NEVER apply facial heat lamps, steam, facial cupping, or vigorous facial gua sha (triggers neurovascular flushing flares!);

**L47**（共同照護）
- 中：配合皮膚科治療；
- 英：Refer to dermatology for phenotype-directed topical/oral care

**L48**（備註）
- 中：選取遠端穴位可避開臉部微血管潮紅刺激，並應常規詢問眼部症狀。
- 英：Distal points avoid provoking neurovascular facial flushing; screening for ocular rosacea prevents corneal scarring

## 十二指腸炎・針灸範圍　`cond.duodenitis`

**L49**（注意）
- 中：必核對 NSAIDs／阿斯匹靈／抗凝藥史；
- 英：（這句英文已在線上、已核准或沒有對應句）

**L50**（共同照護）
- 中：配合家庭醫學科／胃腸科檢測除菌幽門螺旋桿菌、PPI 療程及必要胃鏡與乳糜瀉篩檢
- 英：Coordinate with primary care/GI for H. pylori testing & eradication, PPI therapy, celiac serology when indicated, and upper endoscopy for alarm features or refractory symptoms

## 柴胡・注意事項　`herb.chai_hu`

**L51**
- 中：單味 vs 複方證據分層與肝損傷警訊：台灣 639,779 例 B 型肝炎世代研究（PMID:21264326）顯示含柴胡中藥製劑具劑量依賴性肝損傷住院風險（校正勝算比 1.90）；NIH LiverTox（NBK548777）亦記錄含柴胡複方（如小柴胡湯）之罕見急性肝損傷。日本 PMDA 針對干擾素併發致命間質性肺炎之正式監管禁忌主要規範複方「小柴胡湯」，惟服用干擾素患者原則上應避免含柴胡單複方，且須嚴防誤用有毒偽品大葉柴胡（Bupleurum longiradiatum）。
- 英：SINGLE-HERB VS FORMULA TIERING & DILI SIGNAL: A Taiwanese cohort of 639,779 HBV patients (PMID:21264326) found dose-dependent liver-injury hospitalization risk with Radix bupleuri-containing herbal products (aOR 1.90, 95% CI 1.30–2.77), and NIH LiverTox (NBK548777) documents rare acute DILI with Bupleurum-containing formulas. Japan PMDA formal fatal interstitial pneumonia contraindication with interferon specifically governs compound formula Xiao Chai Hu Tang (Sho-saiko-to), though interferon-treated patients should avoid Bupleurum preparations broadly; also exclude toxic adulterant Bupleurum longiradiatum.

## 心腎不交・注意事項　`pattern.heart_kidney_not_communicating`

**L52**
- 中：切勿使用含硃砂（汞毒）外衣之傳統丸劑。
- 英：verify modern Tian Wang Bu Xin Dan is strictly cinnabar/mercury-free.

## 多夢・問診　`sym.dream_disturbed_sleep`

**L53**
- 中：篩檢阻塞性睡眠呼吸中止體徵（頸圍、BMI、咽喉 Mallampati 評分）及甲狀腺腫大／手震顫，並詢問伴侶有無夢中大喊揮拳（REM 睡眠行為障礙）或打鼾呼吸暫停
- 英：Screen for OSA signs (neck circumference, BMI, oropharyngeal crowding), thyroid enlargement/tremor, and bed-partner history of witnessed apneas or dream-enactment movements (REM sleep behavior disorder)

**L54**
- 中：必要時評估多導睡眠檢查（PSG）、PHQ-9／GAD-7 與 TSH
- 英：consider polysomnography, PHQ-9/GAD-7/PTSD screening, and TSH

## 不能平臥・問診　`sym.orthopnea`

**L55**
- 中：平躺數分鐘內氣喘加重且須墊高 ≥2 個枕頭或坐起緩解高度支持左心衰竭肺鬱血；須與重度 COPD／氣喘夜間支氣管痙攣、橫膈無力（神經肌病）及夜間胃酸逆流誘發咳嗽氣喘鑑別（端坐呼吸本身屬高危警訊）。
- 英：Dyspnea developing within minutes of lying flat and relieved by propping >=2 pillows or sitting up strongly favors left heart failure/pulmonary congestion; differentiate from severe COPD/asthma, diaphragmatic weakness, and supine GERD.

**L56**
- 中：測量血氧、呼吸速率、血壓與心率，檢查頸靜脈壓（JVP）、雙側肺底濕囉音、第三心音（S3）奔馬律及雙下肢凹陷性水腫；限制：慢性心衰患者肺底可能無明顯囉音，單次聽診清澈不可排除肺水腫。
- 英：Measure SpO2, RR, BP, HR, jugular venous pressure (JVP), bilateral basilar crackles, S3 gallop, and pitting leg edema; limitation: chronic heart failure patients may lack audible crackles despite elevated filling pressures.

## 皮疹・問診　`sym.rash`

**L57**
- 中：優先排除四大致命皮疹急症：①「史蒂芬強生症候群／毒性表皮壞死溶解症（SJS/TEN）」——用藥數天至數週出現口腔／眼／生殖器黏膜潰爛、皮膚劇痛、暗紅靶狀斑或輕推起泡脫皮（Nikolsky 徵象）； … ③「腦膜炎雙球菌血症／敗血症」——發燒伴壓之不褪色瘀點紫癜；④「壞死性筋膜炎」——劇痛遠超皮膚表徵！另手掌腳底皮疹須查二期梅毒、洛磯山斑點熱與腸病毒。
- 英：Rule out 4 lethal dermatologic emergencies FIRST: (1) SJS/TEN (mucosal erosions, severe skin pain, dusky targetoid lesions, blistering/Nikolsky sign after drugs), … (3) meningococcemia/sepsis (fever + non-blanching petechiae/purpura), (4) necrotizing fasciitis (pain out of proportion)! Palms/soles rash screens secondary syphilis, RMSF, and coxsackie.

**L58**
- 中：非急症視型態由醫師評估 KOH 真菌鏡檢、皮膚切片、梅毒血清或自體免疫檢驗；用藥史務必精確回溯「過去 8 週內所有新藥、OTC 與草藥」——SJS/TEN 與 DRESS 經典高危藥物包括 lamotrigine、carbamazepine、phenytoin、allopurinol、磺胺類（TMP-SMX）、NSAIDs 與 β-內醯胺抗生素！
- 英：Map EVERY drug, OTC, and herb started within the prior 8 weeks — classic SJS/TEN & DRESS culprits include lamotrigine, carbamazepine, phenytoin, allopurinol, TMP-SMX, NSAIDs, and beta-lactams!

## 中風後復健・針灸範圍　`cond.stroke_rehab`

**L59**（可做什麼）
- 中：嚴格作為標準物理／職能／語言治療與次級血管預防之「輔助」復健選項，絕不可取代西醫風險控管與任務導向復健（AHA/ASA 指引提到，部分研究可考慮以針灸／電針輔助中風後吞嚥困難、痙攣與疼痛，但證據確定性不一）。
- 英：Adjunctive rehabilitation modality ONLY alongside standard PT/OT/SLP and strict secondary vascular prevention — NEVER replaces medical risk control or task-specific neurorehabilitation (AHA/ASA guidelines note acupuncture/electroacupuncture may be considered as an adjunct for post-stroke dysphagia/spasticity/pain in some studies, though evidence certainty varies).

**L60**（注意）
- 中：診間核心安全：(1) 病人幾乎均服抗血小板或抗凝藥，須細針輕手法並確實按壓止血；(2) 切勿強力拉扯偏癱側上肢（防肩關節半脫位與偏癱肩痛！）；(3) 患側常具感覺遲鈍，熱敷艾灸前必驗溫痛覺；(4) 量坐姿與站姿血壓，嚴防姿勢性跌倒；
- 英：CRITICAL CLINIC SAFETY: (1) Almost all stroke patients take antiplatelets or anticoagulants -> use fine needles, gentle technique, and firm post-withdrawal hemostasis; (2) NEVER perform forceful passive pulling on a hemiplegic arm (shoulder subluxation/hemiplegic shoulder pain risk!); (3) Test sensory/thermal integrity on affected limbs BEFORE any heat/moxa; (4) Check sitting/standing BP and fall risk;

**L61**（共同照護）
- 中：與物理、職能、語言治療及次級血管預防團隊共照。
- 英：Co-manage with PT/OT/SLP and the secondary vascular prevention team.

## 原發性顫抖症・紅旗　`cond.essential_tremor`

**L62**
- 中：單側或顯著不對稱「靜止性顫抖」伴動作遲緩、齒輪狀僵硬或小碎步——轉診神經科（評估巴金森氏症候群！）
- 英：Unilateral/markedly asymmetric resting tremor with bradykinesia, cogwheel rigidity, shuffling gait, or REM sleep behavior disorder -> neurology referral (evaluate for Parkinsonism!)

**L63**
- 中：<40–50 歲顫抖伴肝病、精神變化或角膜銅環——緊急神經／肝膽排查（排除威爾森氏症！）
- 英：Tremor in patients aged <40–50 years with liver disease, psychiatric changes, or Kayser-Fleischer rings -> URGENT neurology/GI workup (rule out Wilson disease!)

## 前庭性偏頭痛・紅旗　`cond.migraine_vestibular`

**L64**
- 中：漸進性單側聽力下降、持續低頻耳鳴或局灶腦神經缺損——緊急神經／耳鼻喉 MRI 評估（排除聽神經瘤／小腦橋腦角腫瘤或梅尼爾重疊！）
- 英：Progressive unilateral hearing loss, persistent low-frequency tinnitus, or focal cranial-nerve deficits -> URGENT neurology/ENT MRI evaluation (rule out vestibular schwannoma / cerebellopontine angle tumor or Meniere overlap!)

**L65**
- 中：50 歲後新發偏頭痛樣眩暈、發燒或癌症／免疫低下史——緊急神經影像與醫療排查
- 英：New-onset migraine-like headaches with vertigo after age 50, fever, or cancer/immunosuppression history -> URGENT neuroimaging/medical workup

## 急性缺血性腦中風・針灸範圍　`cond.acute_ischemic_stroke`

**L66**（注意）
- 中：絕不可因把脈、額紋面癱鑑別、十宣放血或餵水服藥（吸入性肺炎風險）延誤送醫；務必記錄精確「最後正常時間」交予救護人員
- 英：Never delay EMS transport for pulse-taking, forehead/Bell palsy differentiation, bloodletting (e.g., Shixuan), or oral medication/water administration (aspiration risk); document exact "Last Known Well" time for EMS

**L67**（備註）
- 中：（這句中文已在線上或已核准）
- 英：post-acute rehabilitation co-management belongs under cond.stroke_rehab

## 言語謇澀・問診　`sym.slurred_speech`

**L68**
- 中：亞急性漸進者評估腦部 MRI、乙醯膽鹼受體抗體（重症肌無力）及用藥中毒（鋰鹽、苯妥英、鎮靜藥）
- 英：subacute progression warrants brain MRI, myasthenia antibodies, and drug toxicity check (lithium/phenytoin/sedatives)

## 言語謇澀・辨證鑑別　`sym.slurred_speech`

**L69**（表現）
- 中：言語不清伴痰熱神昏、高熱面赤、喉中痰鳴
- 英：Impaired speech with fever, flushed face, rattling phlegm, clouded consciousness

## 口眼喎斜・問診　`sym.facial_deviation`

**L70**
- 中：特發性貝爾氏麻痺由醫師於 72 小時內啟動口服類固醇（重度加抗病毒藥）與眼部人工淚液／夜間護眼；若具蜱蟲流行區史查萊姆病血清，若 >3 週持續進展或無恢復須腦部顯影 MRI 排除腫瘤
- 英：idiopathic Bell palsy requires medical oral corticosteroids within 72 hours + ocular lubrication/taping; Lyme serology in endemic regions; contrast MRI if progressive >3 weeks or non-recovering

## 口眼喎斜・辨證鑑別　`sym.facial_deviation`

**L71**（表現）
- 中：口眼喎斜伴耳後劇痛、外耳道或耳廓水泡、聽力眩暈
- 英：Facial droop with severe otalgia, ear-canal/auricle vesicles, vertigo or hearing loss

**L72**
- 中：高度提示帶狀皰疹膝狀神經節感染（Ramsay Hunt 症候群），須立即西醫抗病毒＋類固醇治療！
- 英：Strongly suggests Ramsay Hunt syndrome (herpes zoster oticus) -> urgent antiviral + steroid therapy!

**L73**（表現）
- 中：面癱久治不癒、面部肌肉僵緊痙攣或萎縮、面色無華
- 英：Protracted non-recovering facial weakness with stiffness, fatigue, pale complexion

## 動作遲緩・紅旗　`sym.bradykinesia`

**L74**
- 中：反覆向後跌倒、吞嚥嗆咳（吸入性肺炎高風險）、幻覺意識波動或合併尿失禁／步態磁吸（正常壓力水腦） → 盡速轉診神經專科評估
- 英：Early recurrent backward falls, dysphagia/choking (aspiration pneumonia risk), visual hallucinations, or triad of magnetic gait + urinary incontinence + dementia (NPH) → prompt neurology evaluation
