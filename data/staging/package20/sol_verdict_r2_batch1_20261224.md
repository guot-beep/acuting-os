# SOL 複審原文(第二輪)— Package 20 第一批

> SOL 2026-12-24 的回答,Claude 12/25 從 ChatGPT 對話逐字抄入,只補了標題層級。審的是 `claude/p20-r3-fixes-20261224` @ `4e20c086`。
> 表格貼進來會拆成一行一格,順序是 Card ID → A → B → 理由。網域或期刊名單獨成行是 ChatGPT 的引用標籤,不是內容。
> **照改之前先看** docs/ANTIGRAVITY_HANDOFF.md「Package 20 SOL 複審」的整合註記。

---

AcuTing OS｜Package 20 第一批正式複審 R2

審核日期： 2026-12-24

審核分支： claude/p20-r3-fixes-20261224

審核版本： 4e20c086

範圍： 14 張病症卡 Revision 3、6 張補充劑卡 Revision 2。

排除： cond.labor_preparation，繼續等待產科背景臨床審核者。

本次已逐張閱讀三份附件的完整內容，以目前提交版本進行獨立裁定。

## 一、20 張卡正式裁定總表

Card ID

A：SOL 內容

B：臨床安全

裁定理由

cond.burns

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

ABA 轉診條件仍有遺漏，引用的研究並非正式轉診指引。

cond.post_bariatric_surgery

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

硫胺與緊急低血糖處置衝突，術後警訊須再修正。

cond.peritonitis

APPROVE_WITH_EDITS

APPROVE

抗生素途徑、止痛及緊急轉診已修正；病因分類及來源仍須整理。

cond.foodborne_illness

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

孕婦李斯特菌警訊不足，STEC 警語須明確化。

cond.giardiasis

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

無症狀感染不一定需用藥，但部分欄位仍要求一律除蟲。

cond.enterobiasis

APPROVE_WITH_EDITS

APPROVE

藥物安全及急腹症轉診正確，衛生衛教中英不完整。

cond.chlamydia

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

禁慾條件中文版存在邏輯錯誤，非孕患者複檢遺漏。

cond.gonorrhea

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

無併發症與播散性感染的抗生素處置仍未完全區分。

cond.suicidal_ideation

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

英文殘句、危機分流一致性與安全計畫內容須修正。

cond.opioid_use_disorder

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

MOUD 死亡風險證據過度概括，naltrexone 停藥後過量警語不足。

cond.pediculosis

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

陰蝨伴侶處理中英不一致，體蝨不一定需要滅蝨劑。

cond.melanocytic_nevus

APPROVE_WITH_EDITS

APPROVE

小於 6 mm 的黑色素瘤警語已修正，但 ABCDE 教學文字及切片敘述仍有問題。

cond.mrsa_infection

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

紅旗欄與正文的抗生素適應症互相矛盾。

cond.breast_lump

APPROVE_WITH_EDITS

APPROVE

年齡影像分流與急診界線正確，乳腺炎及敗血症來源須分開。

supp.collagen

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

研究劑量來源未完整對應，交互作用缺乏資料不應暗示安全。

supp.digestive_enzymes

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

處方胰酶與 OTC 證據、藥品標籤及交互作用來源仍須分離。

supp.arnica_homeopathic

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

6C 稀釋分類及 FDA 安全聲明不精確，缺少中毒處置。

supp.nux_vomica_homeopathic

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

交互作用欄仍有絕對安全暗示，疑似士的寧攝入的急救門檻不足。

supp.wild_yam

APPROVE_WITH_EDITS

APPROVE

荷爾蒙安全警語已修正，但 diosgenin 中文化學名稱及來源歸屬須更正。

supp.dhea

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

抗凝血警語已修正；甲狀腺、免疫抑制劑及部分中藥交互作用仍需完善。

雙項無條件核准
0/20
臨床安全單項核准
5/20
仍須修訂後覆審
20/20

本次沒有整卡必須重新建構的 REJECT，但所有 APPROVE_WITH_EDITS 均為尚未取得正式入庫資格，不是附帶建議的通過。

## 二、逐張複審：必改項目及來源核對結果

以下替換文字均為建議寫入正式卡片的完整中英定稿。若一個欄位同時包含多項主張，必須建立相應的來源對應，不可僅在來源清單末尾增加網址，就視為完成修正。

### 01｜cond.burns

#### 必改 1：western_context、燒傷轉診相關 red_flags

原句：

部分皮層燒傷達 10% TBSA 或以上、任何全層燒傷、臉部、手、足、生殖器、會陰或關節處之深部部分皮層或全層燒傷，以及疑似吸入性損傷、化學灼傷、高壓電傷或雷擊，須立即進行燒傷中心諮詢並考慮轉送。

ZH： 部分皮層燒傷達 10% TBSA 或以上、任何全層燒傷、臉部、手、足、生殖器、會陰或關節處的深部部分皮層或全層燒傷，以及伴有重要共病、合併創傷、疼痛控制不佳、疑似吸入性損傷、化學灼傷、高壓電傷或雷擊者，須立即諮詢燒傷中心並考慮轉送。任何可能的深部燒傷、低於 10% TBSA 的部分皮層燒傷及低壓電傷亦應依燒傷中心指引安排諮詢。兒童燒傷可能因疼痛照護、換藥、復健及其他安全考量而受益於燒傷中心轉介。若疑似呼吸道損傷、生命徵象不穩定或肢體灌流受損，立即啟動緊急醫療服務。

EN: Immediate burn-center consultation with consideration for transfer is indicated for partial-thickness burns involving at least 10% TBSA, any full-thickness burn, deep partial- or full-thickness burns involving the face, hands, feet, genitalia, perineum, or joints, burns with significant comorbidities or concomitant trauma, poorly controlled pain, suspected inhalation injury, chemical injuries, high-voltage electrical injuries, or lightning injuries. Consultation is also recommended for potentially deep burns of any size, partial-thickness burns involving less than 10% TBSA, and low-voltage electrical injuries. Pediatric burns may benefit from burn-center referral for pain management, dressing changes, rehabilitation, and other safety considerations. Activate EMS immediately for suspected airway injury, hemodynamic instability, or threatened limb perfusion.

#### 必改 2：acupuncture_scope.co_management

原句：

急性與中重度燒傷立即交由急診與燒燙傷專科處理清創、輸液與抗感染治療。

ZH： 急性燒傷應依深度、面積、位置及全身狀況接受適當醫療評估；符合緊急轉診條件者立即轉急診或燒傷中心。清創、輸液及抗菌治療由醫療團隊依個別適應症決定，不得因針灸延誤處置。

EN: Acute burns require appropriate medical assessment according to depth, extent, location, and systemic condition. Burns meeting emergency referral criteria require immediate ED or burn-center referral. Debridement, fluid resuscitation, and antimicrobial treatment are determined by the medical team according to individual indications and must not be delayed by acupuncture.

依據： 美國燒傷協會指引確實有上述分流條件，現版仍漏掉若干情境。
ABA Burn Care
+1

https://www.ameriburn.org/burn-care-team/resources/guidelines-for-burn-patient-referral

https://medlineplus.gov/ency/article/000030.htm

本次核對： ABA 正式轉診指引及 MedlinePlus 燒傷頁已開啟；PMID 33022054 已核對，但屬轉診研究，不能取代 ABA 正式指引。PMID 42272806 僅能作為不良事件個案證據，不宜推論發生率。其他歷史文獻未完成逐句全文核證。

### 02｜cond.post_bariatric_surgery

#### 必改 1：red_flags — 術後急性併發症

原句：

術後持續心搏過速（>100–120 次／分）、劇烈腹痛、發燒、呼吸急促、吐血或黑便。

ZH： 減重手術後出現持續且無法解釋的心搏過速、新發持續性或劇烈腹痛、發燒、低血壓、呼吸急促、低血氧、吐血或黑便，應立即接受急診評估，以排除吻合口滲漏、腸阻塞、出血、感染或血栓栓塞等併發症。不得等待所有症狀出現或心率達特定數值才轉診。

EN: Persistent unexplained tachycardia, new persistent or severe abdominal pain, fever, hypotension, tachypnea, hypoxemia, hematemesis, or melena following bariatric surgery requires immediate ED assessment for complications such as anastomotic leakage, obstruction, bleeding, infection, or thromboembolism. Referral must not be delayed until all symptoms are present or a particular heart-rate threshold is reached.

#### 必改 2：red_flags — 硫胺素缺乏

原句：

勿於給足靜脈硫胺前單獨給予葡萄糖輸液。

Administer IV thiamine before glucose infusion.

ZH： 疑似硫胺素缺乏或 Wernicke 腦病時，應立即轉急診接受非口服硫胺素治療；可行時應在葡萄糖給予前或同時補充硫胺素，但不得因此延誤嚴重低血糖的緊急葡萄糖治療。疑似硫胺素缺乏者不應持續接受未伴隨硫胺素補充的葡萄糖輸液。

EN: Suspected thiamine deficiency or Wernicke encephalopathy requires immediate ED referral for parenteral thiamine treatment. Thiamine should be administered before or concurrently with glucose when feasible, but emergency glucose treatment for severe hypoglycemia must not be delayed. Continued glucose administration without thiamine replacement should be avoided when thiamine deficiency is suspected.

#### 必改 3：acupuncture_scope.precautions

原句：

緩釋劑型藥物與大體積中藥湯劑／膠囊吸收可能不穩定且易誘發不適。

ZH： 減重手術可能改變部分口服藥物的吸收及劑型適用性，應由開藥醫師或藥師評估。中藥湯劑及膠囊於不同減重術式後的吸收與安全性缺乏充分資料，須個別評估，不可自行調整或替代必要處方藥物。

EN: Bariatric surgery may alter the absorption of some oral medications and the suitability of particular formulations; medication review by the prescriber or pharmacist is required. absorption and safety data for herbal decoctions and capsules after different bariatric procedures are insufficient, requiring individual assessment. Essential prescription medications must not be independently adjusted or replaced.

來源：
pmc.ncbi.nlm.nih.gov
+2

https://pmc.ncbi.nlm.nih.gov/articles/PMC9516804/

https://doi.org/10.1111/obr.13087

https://pubmed.ncbi.nlm.nih.gov/22104258/

本次核對： OBA 急症指引、BOMSS 2020 期刊正文、葡萄糖與硫胺素文獻摘要已實際核對。原 PMID 37276282 未成功開啟原文；PMID 29261889 未完成全文核對。不可將其視為中藥吸收主張已獲證實。

### 03｜cond.peritonitis

#### 必改：etiology_zh/en

原句：

分為原發性（如肝硬化腹水之自發性細菌性腹膜炎……及腹膜透析導管相關感染……）。

ZH： 自發性細菌性腹膜炎常發生於肝硬化合併腹水時，其特徵為未發現需要外科處理的腹腔內感染來源。繼發性腹膜炎常由胃腸道穿孔、感染性腹腔病灶或其他腹腔內病變引起。腹膜透析相關腹膜炎屬需獨立評估的臨床類別，可能與接觸污染、導管感染或腹腔內感染來源相關。

EN: Spontaneous bacterial peritonitis commonly occurs in patients with cirrhosis and ascites, without an identifiable intra-abdominal source requiring surgical treatment. Secondary peritonitis commonly results from gastrointestinal perforation, intra-abdominal infection, or other intra-abdominal pathology. Peritoneal dialysis-associated peritonitis is a distinct clinical category requiring separate evaluation and may result from touch contamination, catheter-related infection, or an intra-abdominal source.

來源：
journals.sagepub.com

https://pubmed.ncbi.nlm.nih.gov/35264029/

https://doi.org/10.1177/08968608221080586

https://doi.org/10.1002/hep.31884

本次核對： ISPD 2022 指引及其相關正文已開啟；Cochrane 急性腹痛止痛研究 PMID 21249672 摘要已開啟。AASLD 指引本次找到官方期刊資料，但未完成全文核對；原 PMID 28846337 未核對完整原文。

B 臨床安全維持 APPROVE。 現版緊急轉診及不得進行針灸的安全邊界可保留。

### 04｜cond.foodborne_illness

#### 必改 1：summary_zh/en

原句：

急性腸胃道或系統性感染。

預先形成的細菌毒素可能造成中毒，而非感染。

ZH： 食源性疾病是因攝入受病毒、細菌、寄生蟲或其毒素污染的食物或飲水而引起的急性胃腸道或全身性疾病，包括感染及毒素所致中毒。多數輕症可自行緩解，但部分病例可能造成嚴重脫水、神經系統併發症或侵襲性感染。

EN: Foodborne illness is acute gastrointestinal or systemic disease caused by consuming food or water contaminated with viruses, bacteria, parasites, or their toxins, including both infections and toxin-mediated intoxications. Most mild illnesses resolve spontaneously, but some cases cause severe dehydration, neurological complications, or invasive infection.

#### 必改 2：red_flags — 嚴重感染、脫水與孕期轉診

原句：

血便、腹瀉持續超過三日、高燒或反覆嘔吐無法進食。

ZH： 血便、腹瀉超過三日、體溫高於約 38.9°C、反覆嘔吐而無法留住液體或出現脫水徵象者，應儘速接受醫療評估。若出現意識改變、休克徵象或嚴重脫水，立即轉急診。孕婦疑似食源性感染後出現發燒或類流感症狀，即使腹瀉輕微或未出現腹瀉，亦應儘速聯繫產科醫療人員。

EN: Bloody diarrhea, diarrhea lasting more than three days, fever above approximately 38.9°C (102°F), repeated vomiting preventing fluid retention, or signs of dehydration require prompt medical assessment. Altered mental status, signs of shock, or severe dehydration require immediate ED referral. Pregnant patients with suspected foodborne illness who develop fever or flu-like symptoms should promptly contact their obstetric clinician, even when diarrhea is mild or absent.

#### 必改 3：western_context — STEC 用藥

原句：

常規使用抗生素或止瀉藥可能增加……應交由醫師評估。

ZH： 疑似或確診產志賀毒素大腸桿菌（STEC）感染時，應避免自行使用抗生素及抑制腸蠕動的止瀉藥，以降低溶血性尿毒症候群等併發症風險。血性腹瀉或高燒時亦不應自行使用抑制腸蠕動的藥物。其他病原所致感染是否需要抗生素，應由醫師依病原、病情及個人風險決定。

EN: In suspected or confirmed Shiga toxin-producing E. coli (STEC) infection, avoid self-directed antibiotic and antimotility medication use because of the risk of complications such as hemolytic uremic syndrome. Antimotility agents should also not be self-administered for bloody diarrhea or high fever. Antibiotic indications for other pathogens depend on the organism, disease severity, and individual risk and must be determined by a medical clinician.

來源：
CDC
+1

https://www.cdc.gov/food-safety/signs-symptoms/index.html

https://www.cdc.gov/listeria/signs-symptoms/index.html

https://www.cdc.gov/ecoli/hcp/guidance/index.html

https://www.cdc.gov/ecoli/treatment/index.html

本次核對： CDC 食源性疾病、Listeria、肉毒桿菌中毒及諾羅病毒相關頁面已開啟。STEC 治療指引已取得相關檢索文字，但未完成整頁正文核對。MedlinePlus 原來源未核對。

### 05｜cond.giardiasis

#### 必改 1：western_context — 診斷方法

原句：

糞便抗原酵素免疫分析（EIA）或多重糞便 PCR 敏感度優於單次傳統蟲卵鏡檢。

ZH： 梨形鞭毛蟲感染可藉糞便檢驗診斷，包括直接螢光抗體檢查、抗原檢驗、分子檢驗及顯微鏡檢查。CDC 建議在不同日期採集三份糞便檢體，以提高診斷準確性，並將直接螢光抗體顯微鏡檢查列為診斷黃金標準。

EN: Giardia infection can be diagnosed using stool testing, including direct fluorescent antibody testing, antigen testing, molecular assays, and microscopy. CDC recommends collecting three stool specimens on separate days to improve diagnostic accuracy and identifies direct fluorescent antibody microscopy as the diagnostic gold standard.

#### 必改 2：acupuncture_scope.can_treat/precautions/co_management

原句：

於西醫確診並完成處方治療後……

懷疑寄生蟲感染一律先轉診西醫檢驗與開藥。

ZH： 疑似梨形鞭毛蟲感染應轉介醫療人員進行診斷與治療評估。有症狀者可能需要處方抗原蟲藥物；部分無症狀感染者不一定需要藥物治療。針灸僅可在完成適當醫療評估、必要治療及感染控制後，作為殘留症狀的輔助照護。症狀持續者應重新接受醫療評估，以鑑別持續感染、再感染或感染後腸道症狀。

EN: Suspected Giardia infection requires referral for medical diagnosis and treatment assessment. Symptomatic patients may require prescription antiprotozoal medications, while some asymptomatic infections do not necessarily require medication. Acupuncture may be considered only as supportive care for residual symptoms after appropriate medical evaluation, indicated treatment, and infection control. Persistent symptoms require medical reassessment for ongoing infection, reinfection, or postinfectious gastrointestinal symptoms.

來源：
CDC
+2

https://www.cdc.gov/giardia/hcp/clinical-care/index.html

https://www.cdc.gov/giardia/hcp/diagnosis-testing/index.html

https://www.cdc.gov/giardia/treatment/index.html

https://www.cdc.gov/giardia/prevention/

本次核對： 上述 CDC 四個頁面均已實際開啟。PMID 30020611 原頁未成功開啟；MedlinePlus 未核對。建議以 CDC 直接來源取代尚未核對的診斷與治療引文。

### 06｜cond.enterobiasis

#### 必改 1：western_context — 臨床表現

原句涉及：

磨牙。

英文版未完整對應，且本次未找到足以支持其作為蟯蟲病臨床特徵的可靠來源。

ZH： 蟯蟲感染最典型的症狀為夜間肛門周圍搔癢，可能導致睡眠干擾及抓傷；部分感染者無明顯症狀。女性患者偶可出現外陰或陰道刺激症狀。

EN: The characteristic symptom of pinworm infection is nocturnal perianal itching, which may cause sleep disturbance and excoriations. Some infected individuals are asymptomatic. Vulvar or vaginal irritation can occasionally occur in female patients.

#### 必改 2：western_context — 家庭感染控制

原文中文版有清潔措施，但英文未完整對應。

ZH： 為降低再感染，感染者、同住家庭成員及照護者應依醫療建議同步接受治療，並在最後一次治療後至少兩週持續勤洗手、晨間沐浴、修剪指甲及清洗衣物與寢具等衛生措施。

EN: To reduce reinfection, infected individuals, household members, and caregivers should receive simultaneous treatment as medically advised. Handwashing, morning bathing, nail trimming, and laundering of clothing and bedding should continue for at least two weeks after the final treatment.

來源：
CDC
+2

https://www.cdc.gov/pinworm/diagnosing/

https://www.cdc.gov/pinworm/prevention/index.html

本次核對： CDC 疾病概述、診斷、預防頁及相關 NIDDK 資料已開啟。PMID 30725659 未完成原文核對。

B 臨床安全維持 APPROVE。

### 07｜cond.chlamydia

#### 必改 1：western_context — 治療後性行為及伴侶管理

原句：

單劑治療後七天內，或七日療程尚未完成且症狀尚未緩解前，應避免性行為；所有性伴侶亦須完成適當治療。

原句的「且」可能被理解為只要其中一項符合即可恢復性行為。

ZH： 單劑治療後須等待七日；七日療程則須完成全部療程，且症狀已緩解，方可恢復性行為。為避免再感染，所有相關性伴侶亦須完成適當治療。診斷或症狀出現前 60 日內的性伴侶應接受評估及治療；若最近一位性伴侶的接觸時間超過 60 日，仍應接受評估與治療。患者應於治療後約三個月重新檢驗；孕婦另須於治療完成約四週後進行治癒確認檢驗。

EN: Patients should abstain from sexual intercourse for seven days after single-dose therapy or until completion of a seven-day regimen and resolution of symptoms. All relevant sexual partners must also receive appropriate treatment to reduce reinfection. Partners within the 60 days preceding symptom onset or diagnosis should receive evaluation and treatment; the most recent partner should also be evaluated and treated even if the last contact occurred more than 60 days earlier. Patients should be retested approximately three months after treatment. Pregnant patients additionally require a test of cure approximately four weeks after completion of treatment.

#### 必改 2：red_flags — 骨盆腔發炎

ZH： 疑似骨盆腔發炎（PID）的患者，即使下腹或骨盆疼痛較輕微，亦應於當日接受醫療評估。若出現劇烈疼痛、高燒、嚴重嘔吐、懷孕或疑似異位妊娠、生命徵象不穩定或無法排除外科急症，應立即轉急診。是否需住院或靜脈抗菌治療由醫療團隊依臨床指徵決定。

EN: Suspected pelvic inflammatory disease (PID) warrants same-day medical assessment even when lower abdominal or pelvic pain is mild. Severe pain, high fever, severe vomiting, pregnancy or suspected ectopic pregnancy, unstable vital signs, or inability to exclude a surgical emergency requires immediate ED referral. Hospitalization and intravenous antimicrobial treatment are determined by the medical team according to clinical indications.

#### 必改 3：red_flags — 睪丸扭轉

原句：

立即送急診評估都卜勒超音波排除睪丸扭轉。

ZH： 突發或劇烈單側睪丸疼痛應立即轉急診接受睪丸扭轉評估。若臨床高度懷疑睪丸扭轉，不得因等待影像檢查而延誤緊急泌尿科或外科處置。

EN: Sudden or severe unilateral testicular pain requires immediate ED assessment for testicular torsion. When clinical suspicion is high, urgent urological or surgical management must not be delayed while awaiting imaging.

來源：
STI Treatment Guidelines
+1

https://www.cdc.gov/std/treatment-guidelines/chlamydia.htm

https://www.cdc.gov/std/treatment-guidelines/pid.htm

https://www.cdc.gov/std/treatment-guidelines/epididymitis.htm

本次核對： CDC Chlamydia、PID 指引已實際開啟；Epididymitis 取得相關指引檢索文字，未完成直接全文開啟。PMID 30725971、MedlinePlus、USPSTF 原引文未完成核對。

### 08｜cond.gonorrhea

#### 必改 1：summary_zh/en

原句：

近年抗藥性持續升高（需單劑肌肉注射 ceftriaxone）。

ZH： 淋病奈瑟菌的抗菌藥物抗藥性限制了治療選擇。依美國 CDC 指引，單純性泌尿生殖道、直腸及咽部淋病通常以肌肉注射 ceftriaxone 治療；播散性淋病感染及其他複雜感染須採不同的醫療評估與治療方案。

EN: Antimicrobial resistance in Neisseria gonorrhoeae limits treatment options. Under U.S. CDC guidelines, uncomplicated urogenital, rectal, and pharyngeal gonorrhea is generally treated with intramuscular ceftriaxone. Disseminated gonococcal infection and other complicated infections require different medical evaluation and treatment regimens.

#### 必改 2：red_flags — 播散性感染與 PID

原句：

立即轉急診進行血液與關節液培養及靜脈抗生素住院治療。

ZH： 疑似播散性淋病感染、感染性關節炎、敗血症或嚴重骨盆腔發炎者，應立即轉急診。醫療團隊應依臨床情況安排血液、關節液及相關部位檢驗，並決定抗菌藥物種類、給藥途徑及住院需要；不可將所有疑似病例一律指定為接受關節液培養及靜脈抗菌治療。

EN: Suspected disseminated gonococcal infection, septic arthritis, sepsis, or severe pelvic inflammatory disease requires immediate ED referral. Blood, synovial-fluid, and relevant site testing, antimicrobial selection and route, and the need for hospitalization are determined by the medical team according to clinical indications.

來源：
STI Treatment Guidelines
+1

https://www.cdc.gov/std/treatment-guidelines/gonorrhea-adults.htm

https://www.cdc.gov/std/treatment-guidelines/pid.htm

本次核對： CDC 淋病、PID 正式指引及 PMID 32644329 摘要已開啟。原 MedlinePlus 資料未核對。

### 09｜cond.suicidal_ideation

#### 必改 1：western_context — 危機處置

現版英文仍有破句：

maintained.S.) and arrange urgent behavioral-health evaluation.

同時需要將危機專線、緊急轉診與非迫切危險的評估分開。

ZH： 患者出現當下主動自殺意念、明確自殺意圖、近期自殺行為、無法維持自身安全或無法確定是否存在迫切危險時，應立即安排緊急專業評估。安全可行時安排人員陪伴，不讓患者自行離開或自行駕車，必要時啟動緊急醫療服務。經合格專業人員確認無迫切危險者，仍須安排及時心理或精神醫療評估、協作式安全計畫及後續追蹤。危機專線可以提供輔助支持，但不可替代迫切危險時的緊急醫療處置。

EN: Current active suicidal thoughts, suicidal intent, recent suicidal behavior, inability to maintain personal safety, or uncertainty about imminent danger requires immediate professional emergency assessment. When safe and feasible, arrange supportive supervision, avoid unaccompanied departure or self-driving, and activate EMS when necessary. Patients assessed by qualified professionals as not being in imminent danger still require timely behavioral-health evaluation, collaborative safety planning, and follow-up. Crisis-line support may supplement, but must not replace, emergency medical intervention for imminent danger.

#### 必改 2：red_flags — 非迫切危險

ZH： 被動死亡意念、嚴重絕望、明顯情緒惡化或其他自殺風險警訊均應受到重視，並安排及時專業評估；嚴重困擾者應安排當日評估。如無法確認安全性，應依緊急危機處置流程處理，不得僅依患者口頭承諾判斷安全。

EN: Passive death wishes, severe hopelessness, marked emotional deterioration, or other suicide-risk warning signs require serious attention and timely professional assessment. Severe distress warrants same-day assessment. If safety cannot be established, follow the emergency crisis pathway. A patient's verbal promise alone must not be used to establish safety.

#### 必改 3：acupuncture_scope.precautions/co_management

原句：

切勿讓高危病人獨自離開診間。

ZH： 針灸師應在其專業能力與執業範圍內辨識危機警訊，停止非必要治療，在不危及自身或他人安全的情況下維持陪伴並安排緊急轉介。不得以強制拘留取代專業緊急處置。應記錄觀察結果、已採取的措施、轉介及交接情況；針灸不得替代自殺風險評估、危機介入或精神醫療。

EN: Acupuncturists should recognize crisis warning signs within their competence and scope of practice, stop nonessential treatment, maintain supportive supervision when safe, and arrange emergency referral. Forced detention must not substitute for professional emergency intervention. Document observations, actions taken, referral, and handoff. Acupuncture must not replace suicide-risk assessment, crisis intervention, or psychiatric care.

來源：
National Institute of Mental Health (NIMH)
+1

https://www.nimh.nih.gov/health/publications/5-action-steps-to-help-someone-having-thoughts-of-suicide

https://www.nimh.nih.gov/research/research-conducted-at-nimh/asq-toolkit-materials/adult-outpatient/adult-outpatient-brief-suicide-safety-assessment-guide

本次核對： 上述 NIMH 危機介入及成人門診評估指南均已實際開啟。第二份是供受訓醫療專業人員使用，不能解讀為針灸師獲得獨立精神科風險評估資格。PMID 33351435 未完成原文核證。

### 10｜cond.opioid_use_disorder

#### 必改 1：etiology_zh/en

原句：

非法合成鴉片（如芬太尼、海洛因）。

海洛因並非全合成鴉片類藥物。

ZH： 鴉片類藥物使用障礙可涉及處方鴉片類止痛藥或非法鴉片類藥物，例如非法製造的芬太尼及海洛因，並受生理、心理與社會因素共同影響。

EN: Opioid use disorder may involve prescription opioid analgesics or illicit opioids, including illicitly manufactured fentanyl and heroin, and is influenced by biological, psychological, and social factors.

#### 必改 2：western_context — MOUD

原句：

MOUD（buprenorphine、methadone、naltrexone）可顯著降低過量死亡與復用風險。

ZH： Buprenorphine、methadone 及 naltrexone 為美國核准用於鴉片類藥物使用障礙的藥物治療選項。藥物治療可改善治療結果，其中 methadone 與 buprenorphine 具有支持降低過量死亡風險的充分證據。治療不得自行停藥、改變劑量或中斷；耐受性降低後重新使用鴉片類藥物可能造成致命過量。Naltrexone 開始治療及停藥後的過量風險須由開藥醫師專門評估。患者與照護者宜接受 naloxone 使用及過量緊急處置教育。

EN: Buprenorphine, methadone, and naltrexone are U.S.-approved medication treatment options for opioid use disorder. Medication treatment improves treatment outcomes, with strong evidence supporting reduced overdose mortality for methadone and buprenorphine. Patients must not independently discontinue, adjust, or interrupt treatment. Resuming opioid use after loss of tolerance can cause fatal overdose. Naltrexone initiation and overdose risk following discontinuation require specific prescriber assessment. Patients and caregivers should receive education on naloxone and emergency overdose response.

#### 必改 3：western_context、acupuncture_scope.can_treat

原句涉及既往 Cochrane protocol 引用及 PMID 33912273。

該研究不能直接證實針灸治療 OUD 的療效。

ZH： 本卡所核對的資料不足以確立針灸對鴉片類藥物使用障礙、復用預防或過量死亡的獨立治療效果。針灸僅可在成癮治療團隊知情及患者病情穩定的前提下，作為個別症狀的輔助照護，不得替代藥物治療、過量處置或心理社會支持。

EN: The evidence reviewed for this card is insufficient to establish independent efficacy of acupuncture for opioid use disorder, prevention of return to opioid use, or overdose mortality. Acupuncture may be considered only as adjunctive symptom support in medically stable patients with the addiction-treatment team's knowledge and must not replace medication treatment, overdose management, or psychosocial support.

來源：
CDC
+2

https://www.cdc.gov/overdose-prevention/hcp/clinical-care/opioid-use-disorder-treating.html

https://www.cdc.gov/stop-overdose/caring/naloxone.html

https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=cd11c435-b0f0-4bb9-ae78-60f101f3703f

本次核對： CDC OUD 治療、naloxone、DailyMed naltrexone 標籤及 PMID 31985959 摘要已開啟。PMID 33912273 未完成全文核對，且涉及不同研究族群，不得作為 OUD 針灸療效的直接依據。

現版 naloxone 緊急處置核心可保留。

### 11｜cond.pediculosis

#### 必改 1：western_context — 體蝨與陰蝨

原句：

體蝨重點為衣物寢具高溫清洗與衛生改善；陰蝨應同步評估其他性傳染病篩檢。

英文已有額外性伴侶與兒童安全評估內容，但中文版遺漏。

ZH： 體蝨主要以個人衛生改善、清洗衣物與寢具處理，多數病例不需額外滅蝨藥物。陰蝨患者應接受其他性傳染病篩檢，並評估及治療近期性伴侶。完成治療與必要的衣物寢具處理前應避免性接觸。兒童若發現陰蝨，尤其位於睫毛時，應由醫療專業人員評估病因及兒童安全；一般滅蝨藥物不得自行塗於眼睛。

EN: Body lice are primarily managed through improved personal hygiene and laundering of clothing and bedding; additional pediculicides are unnecessary in most cases. Patients with pubic lice should undergo screening for other sexually transmitted infections, and recent sexual partners should be evaluated and treated. Sexual contact should be avoided until treatment and necessary decontamination are completed. Pubic lice in children, particularly on eyelashes, warrant professional medical and child-safety assessment. Ordinary pediculicides must not be self-applied to the eyes.

#### 必改 2：acupuncture_scope.can_treat

原句：

應先完成正規滅蝨與感染控制。

ZH： 應先依蝨病種類完成適當的醫療處理及傳播控制，包括需要時的滅蝨藥物或衛生措施。針灸不能消除蝨蟲感染，且不得造成診間交叉傳播。

EN: Appropriate medical management and transmission-control measures must be completed according to the type of lice infestation, including pediculicides when indicated or hygiene measures. Acupuncture does not eradicate lice and must not contribute to cross-transmission in the clinical setting.

來源：
STI Treatment Guidelines
+3

https://www.cdc.gov/std/treatment-guidelines/ectoparasitic.htm

https://www.cdc.gov/lice/about/body-lice.html

https://www.cdc.gov/lice/about/pubic-lice.html

https://www.cdc.gov/lice/hcp/clinical-care/index.html

本次核對： 上述 CDC 頁面及 PMID 29489282 摘要已開啟。PMID 29262055 未完成原文核證。

### 12｜cond.melanocytic_nevus

#### 必改：western_context_zh/en — ABCDE 及切片適應症

原句涉及：

良性後天痣通常直徑小於 6 mm……

及 ABCDE 段落、強制皮膚鏡與切片的表述。

ZH： 良性色素痣通常具有相對對稱、邊界規則、色澤均勻及長期穩定等特徵，但大小並不能單獨區分良惡性。黑色素瘤警訊包括 A：不對稱；B：邊界不規則；C：顏色不均；D：直徑通常超過 6 mm，但較小病灶亦可能為黑色素瘤；E：大小、形狀、顏色或症狀出現變化。與其他痣顯著不同的「醜小鴨徵象」亦應提高警覺。任何可疑病灶應儘速轉介皮膚科，由專科醫師決定皮膚鏡及切片適應症。

EN: Benign melanocytic nevi are often relatively symmetric, regularly bordered, uniformly pigmented, and stable over time, but lesion size alone does not distinguish benign from malignant lesions. Melanoma warning signs follow ABCDE: A, asymmetry; B, irregular borders; C, variation in color; D, diameter often greater than 6 mm, although melanomas may be smaller; and E, evolution in size, shape, color, or symptoms. An ugly-duckling lesion that differs substantially from other nevi also raises concern. Suspicious lesions require prompt dermatology referral, with dermoscopy and biopsy determined by the specialist as indicated.

來源：
aad.org

https://www.aad.org/public/diseases/skin-cancer/abcdes-melanoma

本次核對： AAD ABCDE 正式資料、PMID 33085315 摘要及 CCAHM 安全手冊已開啟。PMID 29262023 未完成原文核對。CCAHM 手冊不得被擴大解釋為已證實所有良性痣均具有相同針刺風險；現行避開病灶的保守診間政策可以保留。

B 臨床安全維持 APPROVE。

### 13｜cond.mrsa_infection

#### 必改 1：red_flags — 重症感染

原句：

立即撥打 911 或緊急送急診接受靜脈 MRSA 抗生素與外科清創評估。

ZH： 疑似壞死性軟組織感染、敗血症或快速進展的重症感染時，應立即啟動緊急醫療服務或轉急診，接受緊急外科評估及醫療團隊決定的廣效經驗性抗菌治療。不得因等待 MRSA 培養結果或進行針灸而延誤處置。

EN: Suspected necrotizing soft-tissue infection, sepsis, or rapidly progressive severe infection requires immediate EMS activation or ED referral, urgent surgical assessment, and broad empiric antimicrobial treatment as determined by the medical team. Treatment must not be delayed while awaiting MRSA culture results or providing acupuncture.

#### 必改 2：red_flags、acupuncture_scope.co_management

原句：

當日轉診西醫進行切開引流、細菌培養與抗 MRSA 處方藥物治療。

ZH： 疑似化膿性皮膚感染或膿瘍者應於當日接受醫療評估。膿瘍可能需要切開引流；細菌培養及抗菌藥物應依感染嚴重度、全身症狀、共病及微生物檢驗結果決定。不得僅憑外觀確診 MRSA，也不得假定所有膿瘍均須使用全身性抗菌藥物。

EN: Suspected purulent skin infection or abscess requires same-day medical assessment. An abscess may require incision and drainage, while culture and antimicrobial therapy depend on disease severity, systemic symptoms, comorbidities, and microbiological findings. MRSA must not be diagnosed solely by appearance, and systemic antimicrobials are not required for every abscess.

#### 必改 3：etiology_zh/en

原句將鼻腔無症狀帶菌與直接傳播途徑並列。

ZH： MRSA 可經直接皮膚接觸、受污染物品或醫療器材傳播。皮膚或鼻腔無症狀帶菌者亦可能在皮膚屏障受損時發生自身感染。其甲氧西林抗藥性通常與改變青黴素結合蛋白的抗藥性基因有關。

EN: MRSA may spread through direct skin contact, contaminated objects, or medical equipment. Individuals colonized on the skin or in the nose may also develop endogenous infection when the skin barrier is disrupted. Methicillin resistance is generally associated with resistance genes encoding altered penicillin-binding proteins.

#### 必改 4：acupuncture_scope.precautions

ZH： 活動性、尚未控制或無法完整覆蓋的化膿性感染應暫緩非必要針灸治療。禁止在感染病灶及周邊受影響皮膚處針刺、拔罐或刮痧；須依感染控制規範處理器材、手部衛生及污染物。

EN: Nonessential acupuncture should be deferred in patients with active, uncontrolled, or inadequately covered draining infections. Needling, cupping, and gua sha must not be performed over infectious lesions or affected surrounding skin. Follow appropriate infection-control procedures for equipment, hand hygiene, and contaminated materials.

來源：

https://www.cdc.gov/mrsa/about/index.html

https://www.idsociety.org/practice-guideline/skin-and-soft-tissue-infections/

https://www.ccahm.org/Document.asp?DocID=10950

本次核對： CDC MRSA、IDSA 皮膚軟組織感染指引、CCAHM 手冊、daptomycin 標籤及 PMID 29489200、24973422、42272806 相關文獻紀錄已開啟。其中個案報告只能支持可能發生不良事件，不能建立風險發生率。MedlinePlus 未核對。

### 14｜cond.breast_lump

#### 必改 1：red_flags — 乳房膿瘍 rationale

原句：

乳房膿瘍需即時抗生素與引流，且未消退之紅腫須鑑別發炎性乳癌。

ZH： 疑似乳房膿瘍須及時接受醫療評估，確診膿瘍通常需要適當引流，並依臨床情況決定抗菌治療。乳房發炎不一定皆為細菌感染。持續、進展或治療後未改善的乳房紅腫，須儘速接受乳房專科評估，以排除發炎性乳癌等其他病因。

EN: Suspected breast abscess requires timely medical assessment. Confirmed abscess generally requires appropriate drainage, with antimicrobial treatment determined by the clinical circumstances. Breast inflammation is not invariably bacterial. Persistent, progressive, or treatment-resistant breast erythema or swelling requires prompt breast-specialist evaluation to exclude inflammatory breast cancer and other causes.

#### 必改 2：red_flags.source

ACR 乳房腫塊影像指引不能單獨支持乳腺炎藥物治療、膿瘍引流及敗血症處置。

乳房腫塊影像分流：保留 ACR。
乳腺炎與膿瘍：改用 Academy of Breastfeeding Medicine Protocol #36，並限其適用族群。
敗血症：追加 CDC Sepsis。

來源：

https://acsearch.acr.org/list/TopicNarrativePdf?topicId=153

https://www.bfmed.org/assets/ABM%20Protocol%20%2336.pdf

https://www.cdc.gov/sepsis/about/index.html

本次核對： ACR 官方影像指引 PDF、ABM 協定、CDC 敗血症及 NCI 乳癌風險因子頁已開啟。PMID 32809592 摘要已開啟；PMID 37236740 的 PubMed 網頁未成功開啟，但 ACR 對應官方文件已核對。

B 臨床安全維持 APPROVE。 此版主要轉診分流及禁止以針灸處理未確診腫塊的邊界可保留。

## 三、補充劑卡
### 15｜supp.collagen

#### 必改 1：dose_source

目前僅引用 PMID 37717022，但這篇主要研究水解膠原蛋白，不能單獨支持 UC-II 40 mg。

現版數字本次核對後可以保留，使用兩組來源：

ZH： 膝退化性關節炎研究使用的水解膠原蛋白製劑包括每日約 2、8 或 10 克；部分非變性二型膠原蛋白研究使用每日 40 毫克的特定製劑。上述為不同研究及產品的研究劑量，不是通用臨床建議劑量。

EN: Knee osteoarthritis studies evaluated hydrolyzed collagen formulations at approximately 2, 8, or 10 g/day. Some undenatured type II collagen studies evaluated specific formulations at 40 mg/day. These are formulation-specific research doses rather than universally recommended clinical doses.

https://pmc.ncbi.nlm.nih.gov/articles/PMC10505327/

https://pubmed.ncbi.nlm.nih.gov/40253594/

#### 必改 2：key_safety_notes[0]

原句：

Allergen risk depends on animal source (fish/shellfish marine collagen, bovine, poultry/egg)……

ZH： 膠原蛋白產品的過敏風險取決於實際動物來源及其他添加成分。魚類與甲殼類屬不同過敏原類別，不可僅依「海洋膠原蛋白」標示判斷安全性。具有相關食物過敏者應核對完整成分，避免使用含已知過敏原的產品。部分使用者可能出現胃腸道不適。

EN: Allergy risk from collagen products depends on their actual animal source and other ingredients. Fish and crustaceans represent distinct allergen categories; a marine-collagen label alone does not establish safety. Individuals with relevant food allergies should verify the complete ingredient list and avoid products containing known allergens. Gastrointestinal discomfort may occur.

https://pubmed.ncbi.nlm.nih.gov/33178560/

https://pmc.ncbi.nlm.nih.gov/articles/PMC10505327/

#### 必改 3：key_safety_notes[1]

原句包含：

PDCAAS = 0。

以及慢性腎病高蛋白限制，但兩項使用同一來源。

ZH： 膠原蛋白缺乏色胺酸，屬不完整蛋白質，不應作為主要或唯一蛋白質來源。慢性腎臟病患者使用額外蛋白質補充品前，應由其醫療團隊依腎病分期、營養狀況及是否接受透析個別評估。

EN: Collagen lacks tryptophan and is an incomplete protein; it should not serve as the primary or only protein source. Patients with chronic kidney disease should obtain individualized assessment before adding protein supplements, considering CKD stage, nutritional status, and dialysis status.

https://pmc.ncbi.nlm.nih.gov/articles/PMC7399875/

https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf

#### 必改 4：interaction_focus.focus_note_en

原句：

No defining pharmacokinetic interactions identified across anticoagulant, immunosuppressant, or thyroid classes.

ZH： 目前所核對資料不足以確立膠原蛋白與抗凝血藥、免疫抑制劑或甲狀腺藥物的特定交互作用，亦不能據此排除交互作用。複方產品須另行評估所有成分。

EN: The reviewed evidence is insufficient to establish specific interactions between collagen and anticoagulants, immunosuppressants, or thyroid medications and does not exclude possible interactions. All ingredients in combination products require separate review.

本次核對： 水解膠原蛋白統合分析全文與劑量表、UC-II 研究摘要、魚膠原蛋白過敏個案、蛋白質品質文獻及 KDIGO 正式指引已開啟。PMID 37854210 未完成全文核對。

### 16｜supp.digestive_enzymes

#### 必改 1：key_safety_notes[0]、dose_source

原句：

from unregulated OTC multi-enzyme blends.

美國膳食補充劑並非完全不受 FDA 管理，而是與處方藥採不同監管制度。

ZH： FDA 核准的處方胰酶製劑與市售膳食補充劑適用不同監管及品質要求。處方胰酶適用於胰外分泌功能不全，過高劑量可能造成纖維化結腸病變。應注意豬源成分過敏、腸溶製劑不得任意壓碎或咀嚼，以及高尿酸血症、痛風或腎功能異常患者的個別風險。出現異常或持續嚴重胃腸道症狀時應聯繫開藥醫師。OTC 消化酵素不得替代處方胰酶。

EN: FDA-approved prescription pancrelipase products and OTC dietary supplements are subject to different regulatory and quality requirements. Prescription pancrelipase is indicated for exocrine pancreatic insufficiency, and excessive doses may cause fibrosing colonopathy. Consider porcine-protein hypersensitivity, restrictions against crushing or chewing delayed-release formulations, and individual risks in patients with hyperuricemia, gout, or renal impairment. Unusual or persistent severe gastrointestinal symptoms require prompt prescriber contact. OTC digestive enzymes must not replace prescription pancrelipase.

https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=073201aa-556d-4a70-918e-84e9616fd88d

https://www.fda.gov/food/information-consumers-using-dietary-supplements/questions-and-answers-dietary-supplements

#### 必改 2：key_safety_notes[1]、interaction_focus.source

現版文字已有 acarbose、miglitol、bromelain，但來源實際僅指向 acarbose 仿單。

ZH： 含澱粉酶或 pancreatin 等分解碳水化合物酵素的製劑，可能降低 acarbose 或 miglitol 的藥效，依兩者仿單不宜同時使用。Bromelain 可能增加抗凝血或抗血小板藥物相關出血風險，但臨床證據有限；亦須注意相關過敏及其他成分特異性交互作用。Papain 不應直接套用相同的交互作用結論。所有複方應由藥師依實際成分及用藥評估。

EN: Preparations containing carbohydrate-splitting enzymes such as amylase or pancreatin may reduce the effects of acarbose or miglitol and should not be used concomitantly according to their prescribing information. Bromelain may increase bleeding risk with anticoagulants or antiplatelets, although clinical evidence is limited; hypersensitivity and other ingredient-specific interactions must also be considered. Identical interaction conclusions should not be extrapolated to papain. Pharmacists should review combination products according to their actual ingredients and concurrent medications.

https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d1b627e1-d78d-47dd-93f5-2bf4998466ba

https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=f16ecb50-e54e-43e1-8789-eaf5bc94f332

https://www.mskcc.org/cancer-care/integrative-medicine/herbs/bromelain

#### 必改 3：evidence_snapshot

原文使用 pancrelipase 來源同時支持乳糖酶、α-半乳糖苷酶及 OTC 複方。

ZH： 處方胰酶為確診胰外分泌功能不全的標準治療。乳糖酶可幫助部分乳糖不耐症患者消化乳糖。其他單一酵素及複方消化酵素的療效須依成分、適應症與研究證據分別評估；不可由處方胰酶的療效推論一般 OTC 複方對消化不良或腸躁症有效。

EN: Prescription pancreatic enzyme replacement is standard treatment for confirmed exocrine pancreatic insufficiency. Lactase may help some patients with lactose intolerance digest lactose. Evidence for other single enzymes and combination digestive-enzyme products must be evaluated separately by ingredient and indication. The efficacy of prescription pancrelipase cannot be extrapolated to OTC blends for dyspepsia or irritable bowel syndrome.

https://www.niddk.nih.gov/health-information/digestive-diseases/lactose-intolerance/treatment

https://pubmed.ncbi.nlm.nih.gov/30521237/

#### 必改 4：interaction_focus.classes.thyroid

將 no_specific_flag_in_source 改為 insufficient_data。

不同複方成分不能由單一胰酶或降糖藥仿單排除甲狀腺相關交互作用。

本次核對： CREON 完整 FDA 標籤、原 CREON 連結、acarbose、miglitol 標籤、MSKCC bromelain、FDA 補充劑管理資料及 NIDDK 乳糖不耐治療頁均已開啟。α-半乳糖苷酶研究未完成全文確認，因此此次定稿不保留其明確療效結論。

### 17｜supp.arnica_homeopathic

#### 必改 1：common_forms_zh/en

原句：

oral homeopathic pellets/tablets (e.g., 6C, 30C ultra-dilutions)

ZH： 口服順勢療法糖球或錠劑，具有不同連續稀釋標示（如 6C、30C）。標示不能保證產品的實際活性成分濃度、安全性或純度。

EN: Oral homeopathic pellets or tablets labeled with different serial dilutions, such as 6C or 30C. The labeled dilution does not guarantee the actual concentration of active constituents, safety, or purity.

#### 必改 2：key_safety_notes[0]

原句：

...causing severe gastroenteritis, tachycardia, hypertension, organ damage, coma, or death; FDA considers non-homeopathic arnica unsafe for oral use.

現版部分毒性敘述與 FDA 歸因未獲充分支持，也缺少疑似中毒時的處置。

ZH： 非順勢稀釋或未充分稀釋的山金車植物製劑可能具有嚴重口服毒性，可造成嘔吐、出血、心臟或其他器官損傷、昏迷及死亡。不得自行內服具毒性風險的植物製劑。疑似攝入有毒製劑者應立即聯繫毒物控制中心或接受緊急醫療評估，不得等待症狀出現；嚴重症狀應立即啟動緊急醫療服務。

EN: Non-homeopathic or insufficiently diluted botanical arnica preparations may cause serious oral toxicity, including vomiting, bleeding, cardiac or other organ injury, coma, and death. Potentially toxic botanical preparations must not be self-administered orally. Suspected ingestion requires immediate poison-control consultation or urgent medical assessment without waiting for symptoms. Severe symptoms require immediate EMS activation.

#### 必改 3：evidence_snapshot

ZH： NCCIH 指出，支持順勢療法對特定疾病具有效性的科學證據極為有限。山金車用於術後症狀的研究涉及不同口服及外用製劑，結果不一致。特定植物性外用凝膠的研究結果不可推廣至所有山金車產品或口服順勢製劑。

EN: NCCIH reports that there is little scientific evidence supporting homeopathy as effective for specific health conditions. Studies of arnica for postoperative symptoms involve different oral and topical preparations and have inconsistent results. Findings from specific topical botanical gels must not be generalized to all arnica products or oral homeopathic preparations.

來源：

https://medlineplus.gov/druginfo/natural/721.html

https://www.fda.gov/drugs/nonprescription-over-counter-drugs-consumer-information/homeopathic-products

https://www.nccih.nih.gov/health/homeopathy

https://pubmed.ncbi.nlm.nih.gov/42698408/

本次核對： MedlinePlus Arnica、FDA、NCCIH 及 PMID 42698408 摘要已開啟。尚不足以支持現版對所有製劑作出的特定療效結論。

### 18｜supp.nux_vomica_homeopathic

#### 必改 1：interaction_focus.classes.anticoagulant.note_en

原句：

Ultra-diluted homeopathic remedies lack measurable active alkaloids.

此句與本卡其他段落「順勢標示不保證安全」直接矛盾。

ZH： 高度稀釋的順勢製品可能不含可測量的原始成分，但不能僅依標示確定不含具毒性風險的生物鹼。相關藥物交互作用資料不足；含有士的寧等毒性成分的製品可能造成嚴重中毒，不應作為一般膳食補充劑自行使用。

EN: Highly diluted homeopathic preparations may contain no measurable starting material, but labeling alone cannot establish the absence of potentially toxic alkaloids. Drug-interaction data are insufficient. Products containing toxic constituents such as strychnine can cause serious poisoning and must not be self-administered as ordinary dietary supplements.

#### 必改 2：key_safety_notes[1] — 中毒緊急處置

原句：

Suspected ingestion of a potentially toxic nux vomica preparation requires immediate poison-control consultation or emergency medical assessment WITHOUT waiting for symptoms.

ZH： 所有人均不應自行使用含原植物馬錢子、未標準化或可能具有毒性濃度生物鹼的製品。若已知或疑似攝入士的寧或具有明確毒性風險的馬錢子製品，應立即啟動緊急醫療服務，不得等待症狀出現。若產品成分或暴露狀況不明，應立即聯繫毒物控制中心以取得專業處置指示，不可延誤必要的急診轉送。不得自行催吐或強行給予液體。

EN: No patient should self-administer raw, unstandardized, or potentially toxic alkaloid-containing nux vomica preparations. Known or suspected ingestion of strychnine or a clearly potentially toxic nux vomica preparation requires immediate EMS activation without waiting for symptoms. If the product composition or exposure is uncertain, contact poison control immediately for professional guidance without delaying indicated emergency transfer. Do not induce vomiting or force oral fluids.

#### 必改 3：interaction_focus.focus_note_en

原句：

verify label potency and source.

ZH： 應區分順勢製品與含毒性生物鹼的馬錢子原植物製劑。產品標示、聲稱的稀釋倍數及來源資訊均不能單獨證明安全性；不得因此推薦患者自行使用。

EN: Distinguish homeopathic preparations from botanical nux vomica products containing toxic alkaloids. Product labeling, claimed dilution, and source information alone do not establish safety and must not be used to recommend self-administration.

#### 必改 4：dose_source

不應僅使用毒理學 PMID 29083795 作為順勢製品劑量依據。保留無確立安全自用劑量的結論，改為 FDA 與 CDC 直接資料。

來源：

https://www.cdc.gov/chemical-emergencies/chemical-fact-sheets/strychnine.html

https://www.fda.gov/drugs/nonprescription-over-counter-drugs-consumer-information/homeopathic-products

https://www.ncbi.nlm.nih.gov/sites/books/NBK589896/

https://www.nccih.nih.gov/health/homeopathy

本次核對： CDC 士的寧毒理及緊急處置、FDA 順勢製品警告、LiverTox、NCCIH 及 PMID 37011123、29083795 文獻資料均已實際核對。

安全重點： 即使已修改主要警語，只要 interaction_focus 仍有「不含可測量生物鹼」的無條件保證，就不能核准。

### 19｜supp.wild_yam

#### 必改 1：typical_dose_range_zh/en

原句：

Humans CANNOT biochemically convert its diosgenin into progesterone in vivo (PMID 11428178).

該小型臨床試驗並非直接驗證人體全部生化轉化途徑的研究。

ZH： 野山藥尚無醫學確立的通用臨床劑量。野山藥與中藥山藥為不同物種。薯蕷皂苷元可作為實驗室合成類固醇的原料，但目前沒有證據支持人體可藉攝取或外用野山藥將其轉化為具臨床替代效果的黃體素，因此野山藥不得視為黃體素替代治療。

EN: No established universal clinical dose exists for wild yam, which is botanically distinct from Chinese yam. Diosgenin can serve as a starting material for laboratory steroid synthesis, but available evidence does not establish that oral or topical wild yam produces clinically meaningful conversion to progesterone in humans. Wild yam must not be regarded as progesterone replacement therapy.

#### 必改 2：evidence_snapshot_zh

原句：

薯蕷皂苷（diosgenin）。

ZH： 薯蕷皂苷元（diosgenin）。

EN: Diosgenin, a steroidal sapogenin.

#### 必改 3：interaction_focus.focus_note_en

原句：

inspect topical creams for undeclared or added progesterone.

ZH： 應評估荷爾蒙敏感性疾病病史、雌激素或黃體素治療，並核對外用乳霜是否列有另外添加的荷爾蒙。僅憑成分標示不能排除未申報的成分。

EN: Review hormone-sensitive disease history and estrogen or progestogen treatment, and check topical cream labels for added hormones. Ingredient labels alone cannot exclude undeclared constituents.

來源：

https://medlineplus.gov/druginfo/natural/970.html

https://www.mskcc.org/cancer-care/integrative-medicine/herbs/wild-yam

https://pubmed.ncbi.nlm.nih.gov/11428178/

本次核對： MedlinePlus 與 MSKCC 已開啟。PMID 11428178 取得研究摘要的檢索內容，原文頁未成功開啟；可作研究背景，但須標示未完成原文核對。

B 臨床安全維持 APPROVE。 荷爾蒙敏感疾病、孕哺期及雌激素治療的限制可以保留。

### 20｜supp.dhea

#### 必改 1：common_forms、typical_dose_range

原句：

Clinical studies commonly evaluated 25–50 mg/day under medical supervision.

ZH： 常規口服 DHEA 補充尚無確立的通用安全劑量，研究劑量不可視為自用建議。處方陰道 prasterone 與口服 DHEA 補充劑不可互換。依美國核准標籤，陰道 prasterone 用於更年期外陰陰道萎縮所致中度至重度性交疼痛；未經診斷的異常生殖道出血為禁忌，現有或既往乳癌患者另有標籤警告，且未在具有乳癌病史的患者中完成相應研究。

EN: No established universally safe oral DHEA dose exists for routine supplementation, and research doses must not be interpreted as self-treatment recommendations. Prescription vaginal prasterone is not interchangeable with oral DHEA supplements. The U.S. label indicates vaginal prasterone for moderate-to-severe dyspareunia due to postmenopausal vulvar and vaginal atrophy. Undiagnosed abnormal genital bleeding is a contraindication, and current or previous breast cancer carries a labeling warning; the product has not been studied in women with a history of breast cancer.

#### 必改 2：key_safety_notes[1]

原句：

Avoid self-directed use during pregnancy, lactation, PCOS, or liver disease.

ZH： 孕期、哺乳期、多囊性卵巢症候群或肝病患者應避免口服 DHEA 補充。糖尿病、高血脂、心血管疾病及情緒障礙患者應先接受醫療評估。DHEA 可能影響血糖、HDL 膽固醇、雄激素相關症狀及情緒穩定性；出現明顯煩躁、衝動或異常情緒高昂者應聯繫醫療人員。DHEA／prasterone 列入 WADA 禁用清單；NCAA 規定須另行核對。

EN: Oral DHEA supplementation should be avoided during pregnancy and lactation and in patients with PCOS or liver disease. Patients with diabetes, dyslipidemia, cardiovascular disease, or mood disorders require prior medical assessment. DHEA may affect blood glucose, HDL cholesterol, androgenic symptoms, and mood stability; marked irritability, impulsivity, or abnormal mood elevation warrants medical contact. DHEA/prasterone is included on the WADA Prohibited List; NCAA rules require separate verification.

#### 必改 3：interaction_focus.classes.immunosuppressant

原句：

Endogenous steroid precursor with immunomodulatory signals.

修改 status 及 staged_label 為 insufficient_data。

ZH： 目前所核對來源不足以確立 DHEA 與免疫抑制劑的特定臨床交互作用。器官移植或其他接受免疫抑制治療的患者，不應在專科醫師未評估前自行補充 DHEA。

EN: The reviewed evidence is insufficient to establish a specific clinical interaction between DHEA and immunosuppressants. Transplant recipients and other patients receiving immunosuppressive therapy should not self-administer DHEA without specialist review.

#### 必改 4：interaction_focus.classes.thyroid

將 no_specific_flag_in_source 改為 insufficient_data。

ZH： 目前資料不足以確立 DHEA 與甲狀腺藥物的特定臨床交互作用；接受甲狀腺疾病治療者應先由開藥醫師評估，不得自行變更甲狀腺用藥。

EN: Available evidence is insufficient to establish a specific clinical interaction between DHEA and thyroid medications. Patients receiving treatment for thyroid disease should obtain prescriber review before supplementation and must not independently alter their thyroid medication.

#### 必改 5：interaction_focus.focus_note_en

ZH： 應優先審核抗凝血藥、抗血小板藥、tamoxifen、fulvestrant、芳香環酶抑制劑、雌激素、睪固酮、抗憂鬱藥、triazolam 及可能受 CYP3A4 影響的藥物。亦應核對其他補充劑及可能增加出血風險的草藥。交互作用的重要性取決於特定藥物與個人狀況，不能將潛在交互作用全部視為已確認的臨床藥物交互作用。

EN: Prioritize review of anticoagulants, antiplatelets, tamoxifen, fulvestrant, aromatase inhibitors, estrogen, testosterone, antidepressants, triazolam, and potentially affected CYP3A4 substrates. Review other supplements and herbs that may increase bleeding risk. Interaction significance depends on the specific medication and patient circumstances; potential interactions must not all be classified as confirmed clinical drug interactions.

來源：

https://medlineplus.gov/druginfo/natural/331.html

https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ada639d4-bac0-2ad0-e053-2a95a90afce7

https://www.wada-ama.org/en/prohibited-list

本次核對： MedlinePlus DHEA 完整藥物及交互作用資料、DailyMed INTRAROSA FDA 標籤、WADA 禁用清單均已開啟。甲狀腺相關 PMID 33245519 僅取得檢索摘要，未完成原文核對。NCAA 未核對，不能宣稱已確認。

可以保留的項目：

荷爾蒙敏感性癌症警語。
子宮內膜異位症與子宮肌瘤警語。
Tamoxifen、fulvestrant、芳香環酶抑制劑警語。
抗凝血及抗血小板藥的潛在出血風險警語。
## 四、Claude Code 三項補問正式裁定
Q1｜是否接受沿用既有 interaction_focus staged_label？

APPROVE。

DHEA 可以沿用：

JSON
{
  "status": "possible_concern",
  "staged_label": "possible_bleeding_concern"
}

不必另外建立 dhea_anticoagulant_bleeding_risk。

條件如下：

完整的臨床警語不得被縮減。
必須維持潛在風險的證據層級，不得顯示為已確立的禁忌。
實際前端渲染及篩選不得使警語消失。

本項為語意及內容架構裁定，並未驗證 repo 內的實際 schema 或 renderer。

Q2｜未核對的來源能否保留？

分三種情況處理：

來源狀態 裁定
正文已開啟，明確支持對應主張 可保留
PubMed 無法開啟，但同一文獻的官方期刊正文或指引已核對 可保留，記錄實際核對網址
僅找到標題、檢索摘要，或完全無法開啟 不可作為正式臨床主張的唯一證據

未核對的文獻可以在 staging 保留作為待研究書目。如果正式知識庫無法區分已核對與未核對的來源，應先移除未核對引文，或換成確實支持該句且已開啟的來源。

NCBAHM 考綱本次未獨立核對。即使考綱分類正確，也不能替代醫學內容或臨床安全的證據。

Q3｜是否已逐張核對來源？

已逐張區分：

實際開啟的正文或正式指引。
實際開啟的文獻摘要。
僅取得搜尋檢索文字的來源。
未能完成核對的來源。

各卡核對結果已列於前述紀錄。沒有將無法開啟的原始文獻視為全文通過。

## 五、非必要優化建議

以下不單獨構成退件理由，但建議後續實作。

來源與欄位一對一連結。 尤其補充劑卡，不要將多項不同的藥物安全主張全部掛在單一 source.url 下。
急診、當日轉診、常規轉診分級。 三者應在所有病症卡使用統一語意。
證據與針灸執業安全分開。 缺乏證據不等同已證明無效；診間採取保守安全政策，也不需要偽裝成已有臨床試驗證實的禁忌。
## 六、入庫授權結論
項目 數量
本次複審 20
A、B 雙 APPROVE 0
單獨 B APPROVE 5
仍須修改 20
整卡 REJECT 0
本次未送審的產前分娩準備卡 1

cond.labor_preparation 維持原有安全鎖定，等待產科背景臨床審核者。

Production Authorization：NOT_GRANTED

本輪裁定適用於附件所示 claude/p20-r3-fixes-20261224 @ 4e20c086 版本。我沒有直接修改 repo。這份紀錄屬 SOL 的 AI 內容與臨床安全審核，不等同持照臨床專業人員的簽認；未核對來源及修改後的新版本仍須依上述條件完成覆審，方可正式入庫。
