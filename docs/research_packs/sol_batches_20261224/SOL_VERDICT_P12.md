# SOL 裁定原文:P12 來源缺口 36 條

- 對話:https://chatgpt.com/g/g-p-6a73c8e524cc81919d2b33c21e60b2d1-acuting-os-tao-lun/c/6b2ddc10-5ecc-83e8-aa8f-28c02bf7ee5c
- 模型:6.2 Sol Extra High;2026-12-24 約 19:00 送出
- 審的版本:claude/p12-atomic-staging-20261221 @ c06c1c59
- 送審包:同資料夾 P12_GAPS.md
- 這是逐條裁定,不是整批 153 張卡的入庫核准。以下為原文,未改字。

---

SOL 正式裁定｜P12 西藥新卡來源缺口

審核版本： claude/p12-atomic-staging-20261221 @ c06c1c59
範圍： 29 張待審西藥卡、36 條來源缺口。
Production Authorization：NOT_GRANTED

以下定稿僅裁定指定的來源缺口，不代表整張卡片或全部 153 張西藥卡已通過臨床安全審核。不同劑型、適應症及標籤版本必須分別標註，不可直接跨用。

P12-1｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=266b92c5-867a-d024-e063-6394a90a3875 ｜現行標籤 §5.1 支持中毒危險因子，但不將嚴重虛弱列為絕對禁忌。
LITHIUM CARBONATE capsule
｜EN: Renal impairment, dehydration, significant cardiovascular disease and electrolyte disturbances increase the risk of lithium toxicity. New muscular weakness during treatment may indicate toxicity and requires prompt medical assessment.｜中文：腎功能不全、脫水、顯著心血管疾病及電解質異常會增加鋰中毒風險。用藥期間新發肌肉無力可能是中毒徵兆，須立即接受醫療評估。

P12-2｜裁定:DELETE｜https://www.accessdata.fda.gov/drugsatfda_docs/anda/2002/76170_Lithium%20Carbonate_Prntlbl.pdf ｜確有歷史 FDA 標籤記載特定高風險患者的住院及每日監測例外，但不得將歷史規定套用為現行普遍禁忌。
accessdata.fda.gov
｜EN: Do not restore the historical conditional contraindication. Retain current serum lithium monitoring requirements.｜中文：不恢復歷史性條件式禁忌；保留現行血鋰濃度監測要求。

P12-3｜裁定:SWAP_SOURCE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2577dd8d-ab1b-4a55-990a-18c69395edfe ；https://pmc.ncbi.nlm.nih.gov/articles/PMC11104284/ ｜AF 專用標籤明列 CrCl 低於 40 的禁忌，且 2023 ACC/AHA/ACCP/HRS 心房顫動指引支持。
dailymed.nlm.nih.gov
+1
｜EN: For maintenance of sinus rhythm in atrial fibrillation or atrial flutter, the AF-specific sotalol labeling and 2023 AF guideline contraindicate use when creatinine clearance is below 40 mL/min.｜中文：用於維持心房顫動或心房撲動患者的竇性心律時，依 AF 專用索他洛爾標籤及 2023 年心房顫動指引，肌酸酐清除率低於 40 mL/min 者禁用。

P12-4｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4f5902e1-9f9f-4c6b-817d-2efbb5e28061 ；https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2577dd8d-ab1b-4a55-990a-18c69395edfe ｜一般標籤 §4 列竇性心搏過緩為禁忌，AF 專用標籤另外明定清醒時低於 50 次／分。
SOTALOL HYDROCHLORIDE tablet
+1
｜EN: Sinus bradycardia, sick sinus syndrome and second- or third-degree AV block are contraindications unless a functioning pacemaker is present. The AF-specific label specifies a waking sinus rate below 50 beats/min.｜中文：竇性心搏過緩、病竇症候群及二度或三度房室傳導阻滯為禁忌，裝有功能正常的心律調節器者除外。AF 專用標籤明定清醒時竇性心率低於每分鐘 50 次。

P12-5｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2577dd8d-ab1b-4a55-990a-18c69395edfe ｜AF 專用標籤確有不可任意替換的規定，但不得概括為所有現行索他洛爾產品的黑框警告。
dailymed.nlm.nih.gov
｜EN: Do not substitute standard sotalol tablets for products specifically labeled sotalol AF without verifying the applicable prescribing information, indication and dosing requirements.｜中文：未核對適用標籤、適應症及給藥規範前，不得以一般索他洛爾錠任意替換 AF 專用產品。

P12-6｜裁定:SWAP_SOURCE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=554baee5-b171-4452-a50a-41a0946f956c ｜Valium 口服錠標籤明列四項禁忌。
VALIUM- diazepam tablet
｜EN: Valium oral tablets are contraindicated in patients with myasthenia gravis, severe respiratory insufficiency, severe hepatic insufficiency or sleep apnea syndrome.｜中文：Valium 口服錠禁用於重症肌無力、重度呼吸功能不全、重度肝功能不全或睡眠呼吸中止症患者。

P12-7｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8468623b-9584-43ef-ac16-fc15b060624c ｜現行混合安非他命鹽標籤支持血壓與心率升高警告，但未將未控制高血壓列為正式禁忌。
dailymed.nlm.nih.gov
｜EN: Amphetamine stimulants can increase blood pressure and heart rate. Assess and monitor both; uncontrolled hypertension warrants prescriber evaluation before initiation.｜中文：安非他命類中樞神經刺激劑可能升高血壓及心率，須進行評估與監測；高血壓未獲控制者，開始用藥前須由處方醫師評估。

P12-8｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8e36b946-cf2a-44d9-9ba7-4385cfe6b360 ；https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=07e66554-bc85-4853-9f40-1249617630a9 ｜RizaFilm 口溶膜列 WPW 為禁忌，但不可將該劑型標籤直接替換成口服錠標籤。
RIZAFILM- rizatriptan benzoate film
+1
｜EN: RizaFilm is contraindicated in Wolff–Parkinson–White syndrome and accessory-pathway-associated arrhythmias. For rizatriptan tablets, follow the product-specific contraindications and discontinue treatment if serious arrhythmias develop.｜中文：RizaFilm 口溶膜禁用於沃夫－巴金森－懷特症候群及與心臟附加傳導路徑相關的心律不整。利扎曲坦口服錠須遵循其個別產品禁忌；若發生嚴重心律不整，應停藥。

P12-9｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=789606e3-9efa-440c-84f1-f1c56fcbf0cd ｜Ticagrelor 標籤 §7.1 明確要求避免併用克拉黴素，屬避免併用而非正式禁忌。
TICAGRELOR tablet, film coated
｜EN: Avoid concomitant clarithromycin and ticagrelor because strong CYP3A inhibition increases ticagrelor exposure and bleeding risk.｜中文：應避免克拉黴素與替格瑞洛併用，因強效 CYP3A 抑制作用會增加替格瑞洛暴露量及出血風險。

P12-10｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4d06a816-4e82-4327-950d-82ba83015227 ｜刪除未經該藥物標籤支持的固定交叉過敏百分比，保留 §4、§5.1 的過敏禁忌。
CEFUROXIME AXETIL tablet, film coated
｜EN: Cefuroxime axetil is contraindicated in patients with known hypersensitivity to cefuroxime or other beta-lactam antibiotics, including penicillins and cephalosporins. Serious and potentially fatal allergic reactions can occur.｜中文：已知對頭孢呋辛酯或其他 β-內醯胺類抗生素，包括青黴素類及頭孢菌素類過敏者，禁用頭孢呋辛酯。可能發生嚴重甚至致命的過敏反應。

P12-11｜裁定:DELETE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2669b843-9337-78bb-e063-6394a90aba19 ｜冠狀動脈疾病禁忌並未因合併 β 阻斷劑而解除。
HYDRALAZINE HYDROCHLORIDE tablet
｜EN: Hydralazine is contraindicated in coronary artery disease and rheumatic mitral valvular disease.｜中文：肼屈嗪禁用於冠狀動脈疾病及風濕性二尖瓣疾病患者；刪除「未併用 β 阻斷劑保護時」但書。

P12-12｜裁定:SWAP_SOURCE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ef00202d-7a97-43df-adc7-c4043b54df03 ｜單方 PEG 3350 處方粉劑標籤直接支持腸阻塞禁忌。
POLYETHYLENE GLYCOL 3350 powder, for solution
｜EN: Polyethylene glycol 3350 is contraindicated in known or suspected bowel obstruction. Symptoms suggestive of obstruction require medical evaluation before use.｜中文：已知或疑似腸阻塞者禁用聚乙二醇 3350。出現疑似腸阻塞症狀時，須先接受醫療評估，不可自行服用。

P12-13｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6f14ced9-c16b-905a-e053-2a91aa0a031e ｜依現行口服標籤區分肝毒性、骨髓抑制及重度感染警告，不恢復舊標籤的一律禁忌分類。
METHOTREXATE tablet
+1
｜EN: Methotrexate can cause severe hepatotoxicity, bone marrow suppression and serious infections. Heavy alcohol consumption increases hepatotoxicity risk. Patients with significant liver disease, pre-existing severe blood-count abnormalities or immunodeficiency require specialist assessment before treatment.｜中文：甲氨蝶呤可能造成嚴重肝毒性、骨髓抑制及重度感染。大量飲酒會增加肝毒性風險。顯著肝病、既有嚴重血球異常或免疫功能不全患者，用藥前須經專科評估。

P12-14｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e702b2f0-d464-41c3-977a-d37bb22c0ab0 ｜氟哌啶醇注射劑標籤明列路易氏體失智症禁忌，口服卡應保留安全警告但分別標註來源。
dailymed.nlm.nih.gov
｜EN: Avoid haloperidol in dementia with Lewy bodies because of marked vulnerability to severe neurological adverse effects. Haloperidol lactate injection specifically contraindicates use in this population.｜中文：路易氏體失智症患者因對抗精神病藥的嚴重神經學不良反應高度敏感，應避免使用氟哌啶醇；氟哌啶醇乳酸鹽注射劑標籤明列此族群為禁忌。

P12-15｜裁定:SWAP_SOURCE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ac9c72c5-5092-27db-e053-2995a90a7d12 ｜另有氟康唑標籤直接確認 cisapride 禁忌，不應僅因藥物已非一般市場常用藥而刪除重大交互作用。
FLUCONAZOLE tablet
｜EN: Concomitant fluconazole and cisapride are contraindicated because of increased cisapride exposure, QT prolongation and risk of torsades de pointes.｜中文：氟康唑與西沙必利禁止併用，因可能增加西沙必利暴露量、延長 QT 間期並引發尖端扭轉型心室頻脈。

P12-16｜裁定:SWAP_SOURCE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fb6d8f32-198e-4ccf-bf25-069c03d624fd ｜已找到硝苯地平緩釋錠標籤明列心因性休克禁忌。
NIFEDIPINE tablet, extended release
｜EN: Nifedipine extended-release tablets are contraindicated in cardiogenic shock according to this product's prescribing information.｜中文：依此產品仿單，心因性休克患者禁用硝苯地平緩釋錠。

P12-17｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51cdb22b-035f-47d7-8048-38006e2589f2 ｜速放膠囊標籤直接支持禁止急性降壓、避免急性冠心症及心肌梗塞後早期使用，但不宜一律標示為正式禁忌。
NIFEDIPINE capsule
｜EN: Immediate-release nifedipine capsules are not approved for routine hypertension treatment and should not be used for rapid blood pressure reduction. Avoid their use in acute coronary syndrome and during the first one to two weeks following myocardial infarction.｜中文：硝苯地平速放膠囊未獲核准用於常規高血壓治療，不應用於快速降壓；急性冠心症及心肌梗塞後最初一至兩週應避免使用。

P12-18｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5f76e16f-0c24-454a-81af-4080b312c940 ｜現行 INVOKANA 標籤未將透析列為正式禁忌，但相關療效與安全性試驗未納入末期腎病透析患者。
INVOKANA- canagliflozin tablet, film coated
+1
｜EN: Canagliflozin is not recommended for glycemic control when eGFR is below 30 mL/min/1.73 m². Patients with end-stage kidney disease receiving dialysis were excluded from efficacy and safety trials.｜中文：eGFR 低於 30 mL/min/1.73 m² 時，不建議使用卡格列淨控制血糖。接受透析的末期腎病患者未納入相關療效及安全性試驗。

P12-19｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4977567e-3525-44ac-9ff5-f1e74b053950 ；https://pmc.ncbi.nlm.nih.gov/articles/PMC9273041/ ｜HUMIRA 標籤要求謹慎監測，2021 ACR 指引則對特定 NYHA III–IV 級心衰竭的類風濕性關節炎患者提出條件式建議。
HUMIRA- adalimumab kit
+1
｜EN: Adalimumab may cause new or worsening heart failure. Use cautiously and monitor patients with existing heart failure. For rheumatoid arthritis patients with NYHA class III or IV heart failure and inadequate response to conventional DMARDs, ACR conditionally recommends a non-TNF inhibitor biologic or targeted synthetic DMARD over a TNF inhibitor.｜中文：阿達木單抗可能引起新發或惡化的心衰竭。既有心衰竭患者須謹慎使用並密切監測。對傳統 DMARDs 治療反應不足且合併 NYHA III–IV 級心衰竭的類風濕性關節炎患者，ACR 條件式建議優先選擇非 TNF 抑制劑生物製劑或標靶合成 DMARD。

P12-20｜裁定:SWAP_SOURCE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6bb30cef-c460-4696-8acd-a453408640f4 ｜吲哚美辛直腸栓劑標籤 §4 直接支持此劑型專屬禁忌。
INDOMETHACIN- indomethacin suppository
｜EN: Indomethacin rectal suppositories are contraindicated in patients with a history of proctitis or recent rectal bleeding.｜中文：曾有直腸炎病史或近期直腸出血者，禁用吲哚美辛直腸栓劑。

P12-21｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=58e85e02-93e7-42ba-b8f5-a36290c68423&type=display ｜單方緊急避孕藥、子宮內投藥系統及含雌激素複方避孕藥應拆為三種產品類型，複方禁忌不得沿用至單方。
dailymed.nlm.nih.gov
｜EN: Levonorgestrel/ethinyl estradiol combined oral contraceptives are contraindicated in women older than 35 who smoke; those at high risk of arterial or venous thrombosis, including previous DVT/PE, cerebrovascular disease, coronary artery disease, thrombogenic cardiac conditions or hypercoagulability; uncontrolled hypertension or hypertension with vascular disease; specified high-risk diabetes; migraine with aura or focal neurological symptoms, or any migraine in women older than 35; current or previous breast cancer; liver tumors, acute viral hepatitis or decompensated cirrhosis; unexplained abnormal uterine bleeding; and use of ombitasvir/paritaprevir/ritonavir with or without dasabuvir. Boxed warning: smoking increases serious cardiovascular risk associated with combined oral contraceptives.｜中文：左炔諾孕酮／炔雌醇複方口服避孕藥禁用於超過35歲且吸菸的女性；動脈或靜脈血栓高風險者，包括曾有深部靜脈血栓或肺栓塞、腦血管疾病、冠狀動脈疾病、易致血栓的心臟疾病或高凝血狀態；未控制高血壓或伴血管疾病的高血壓；標籤指定的高風險糖尿病；先兆性偏頭痛、伴局部神經症狀的頭痛，或超過35歲女性的任何偏頭痛；現有或既往乳癌；肝腫瘤、急性病毒性肝炎或失代償性肝硬化；原因不明的異常子宮出血；以及使用含 ombitasvir/paritaprevir/ritonavir（無論是否合併 dasabuvir）的藥物組合。黑框警告：吸菸會增加複方口服避孕藥相關的嚴重心血管事件風險。

P12-22｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/fda/fdaDrugXsl.cfm?setid=dcbd6aa2-b3fa-479a-a676-56ea742962fc&type=display ｜Mirena §4 列急性肝病或肝腫瘤為禁忌，不應將複方避孕藥的失代償性肝硬化條文直接移植。
dailymed.nlm.nih.gov
｜EN: Mirena is contraindicated in acute liver disease and benign or malignant liver tumors. Apply the contraindications of the specific levonorgestrel formulation.｜中文：Mirena 禁用於急性肝病及良性或惡性肝腫瘤患者。其他左炔諾孕酮劑型須依各自產品標籤判定禁忌。

P12-23｜裁定:REVISE｜https://www.accessdata.fda.gov/drugsatfda_docs/appletter/2026/050722Orig1s056%2CS058%3B050723Orig1s056%2Cs058%3B050758Orig1s054%2Cs056%3B050759Orig1s063%2Cs065correctedltr.pdf ；https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=37241e87-4af4-4dc3-a1aa-ea6f20d8dc40 ｜FDA 於2026年7月31日正式確認不再要求 mycophenolate REMS，但生殖毒性黑框及標籤中的驗孕、避孕規定仍須保留。
accessdata.fda.gov
+1
｜EN: Mycophenolate carries a boxed warning for embryofetal toxicity, including pregnancy loss and congenital malformations. The FDA no longer requires a mycophenolate REMS. Pregnancy testing is required immediately before initiation, repeated 8–10 days later and during routine follow-up. Females of reproductive potential must receive contraceptive counseling and follow acceptable contraception requirements throughout treatment and for six weeks afterward, unless abstinent. Mycophenolate may reduce oral contraceptive effectiveness; follow the contraception combinations specified in the prescribing information. Sexually active male patients and/or their female partners should use effective contraception during treatment and for at least 90 days afterward.｜中文：黴酚酸酯具有胚胎及胎兒毒性黑框警告，包括流產及先天畸形風險。FDA 已不再要求 mycophenolate REMS。開始用藥前須立即驗孕，8–10天後及常規追蹤期間再次驗孕。具生育能力的女性須接受避孕諮詢，並於治療期間及停藥後六週採用標籤認可的避孕方式，選擇禁慾者除外。黴酚酸酯可能降低口服避孕藥效力，須遵循標籤指定的避孕組合。有性生活的男性患者及／或其女性伴侶，建議在治療期間及停藥後至少90天採取有效避孕措施。

P12-24｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b0c23a2c-b250-4c0d-9b2a-c1483faa2ca0 ；https://journals.sagepub.com/doi/pdf/10.1089/thy.2016.0229#page=20 ｜2016 ATA 指引支持 PTU 用於甲狀腺風暴，但應標註為指引支持的仿單外用途，而非獨立 FDA 核准適應症。
PROPYLTHIOURACIL tablet
+1
｜EN: Guideline-supported off-label use: propylthiouracil may be used as part of multimodal emergency treatment for thyroid storm because it inhibits thyroid hormone synthesis and peripheral T4-to-T3 conversion. Thyroid storm requires urgent hospital-based management.｜中文：指引支持的仿單外用途：丙基硫氧嘧啶可作為甲狀腺風暴多模式急救治療的一部分，因其能抑制甲狀腺激素合成及周邊 T4 向 T3 的轉換。甲狀腺風暴須立即接受醫院急救處置。

P12-25｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=49e5afe9-a0c7-40c4-af9f-f287a80c5c88 ；https://www.fda.gov/drugs/drug-safety-communications/fda-adds-boxed-warning-increased-risk-severe-hypocalcemia-patients-advanced-chronic-kidney-disease ｜心律不整及痙攣發作不是獨立黑框條目，但 FDA 安全通告明確支持其為重度低血鈣的可能表現。
PROLIA- denosumab injection
+1
｜EN: Boxed warning: Prolia increases the risk of severe, potentially fatal hypocalcemia in advanced chronic kidney disease, including dialysis-dependent patients, particularly with CKD-related mineral and bone disorder. Severe hypocalcemia may manifest as seizures, irregular heart rhythm, confusion or muscle spasms and requires urgent medical evaluation.｜中文：黑框警告：Prolia 會增加晚期慢性腎病患者，包括透析患者，發生嚴重甚至致命低血鈣的風險，合併慢性腎病相關礦物質及骨骼障礙者風險尤其高。重度低血鈣可能表現為痙攣發作、心律不整、意識混亂或肌肉痙攣，須緊急就醫。

P12-26｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=76fa4eb6-fefa-4e97-9543-f81e465743e6 ｜黑框支持嚴重或危及生命的毒性，不宜擅自以猝死替代原標籤措辭。
LIOTHYRONINE SODIUM tablet
｜EN: Liothyronine must not be used for obesity treatment or weight loss. Excessive doses can cause serious or life-threatening toxicity, especially when combined with sympathomimetic agents.｜中文：三碘甲狀腺原氨酸不得用於治療肥胖或減重。過量可能造成嚴重甚至危及生命的毒性，與擬交感神經作用藥物併用時尤其危險。

P12-27｜裁定:REVISE｜https://www.cdc.gov/yellow-book/hcp/travelers-with-additional-considerations/immunocompromised-travelers.html ；https://pmc.ncbi.nlm.nih.gov/articles/PMC10291822/ ｜CDC 及 ACR 支持免疫抑制期間避免或延後活性疫苗，但須依免疫抑制程度、接種必要性及專科評估判定。
CDC
+2
｜EN: Live attenuated vaccines should generally be deferred during immunosuppressive azathioprine therapy. Vaccination timing and possible exceptions require evaluation of the degree of immunosuppression by the treating clinician.｜中文：硫唑嘌呤免疫抑制治療期間，原則上應延後接種活性減毒疫苗。接種時機及可能例外須由治療醫師依免疫抑制程度評估。

P12-28｜裁定:KEEP_HOLD｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=648f005f-1eae-4718-bc3a-2587d706fae2 ｜急性近視及隅角閉鎖性青光眼確有 chlorthalidone 個案報告，但尚未找到符合本批來源白名單要求的正式藥物標籤或指引，不能標為已核實藥物警告。
CHLORTHALIDONE- chlorthalidone tablet
+1
｜EN（目前可保留文字）: Chlorthalidone may cause significant fluid and electrolyte disturbances, including hypokalemia and hyponatremia. Monitor serum electrolytes and promptly evaluate symptoms of severe imbalance.｜中文（目前可保留文字）：氯噻酮可能引起顯著體液及電解質異常，包括低血鉀與低血鈉。應監測血清電解質，出現嚴重失衡症狀時須立即接受評估。眼科不良反應的待核實文字繼續安全暫隱。

P12-29｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=266cf6e2-eb23-026f-e063-6294a90afb5f ；https://www.dailymed.nlm.nih.gov/dailymed/getFile.cfm?setid=969a421e-37d8-499e-9e89-67e210bd5d9d&type=pdf ｜Cephalexin 標籤支持 SJS/TEN；DRESS 僅以 β-內醯胺類抗生素的類別安全警告呈現。
CEPHALEXIN capsule
+1
｜EN: Serious hypersensitivity reactions reported with cephalexin include anaphylaxis, Stevens–Johnson syndrome and toxic epidermal necrolysis. DRESS has also been reported with beta-lactam antibiotics as a class. Suspected severe cutaneous reactions require immediate medical evaluation and drug discontinuation.｜中文：頭孢氨苄曾通報嚴重過敏反應，包括過敏性休克、史蒂文斯－強生症候群及毒性表皮壞死溶解症。β-內醯胺類抗生素另有 DRESS 的類別性通報。疑似嚴重皮膚不良反應者須立即停藥並接受醫療評估。

P12-30｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=36c07ebf-b091-483e-b2c4-f0fc0c2b4186 ；https://www.dailymed.nlm.nih.gov/dailymed/getFile.cfm?setid=969a421e-37d8-499e-9e89-67e210bd5d9d&type=pdf ｜Ceftriaxone 標籤支持 AGEP、SJS/TEN，DRESS 須另外標明屬 β-內醯胺類別警告。
dailymed.nlm.nih.gov
+1
｜EN: Severe cutaneous reactions reported with ceftriaxone include acute generalized exanthematous pustulosis, Stevens–Johnson syndrome and toxic epidermal necrolysis. DRESS has been reported with beta-lactam antibiotics as a class. Suspected severe cutaneous reactions require immediate drug discontinuation and medical evaluation.｜中文：頭孢曲松曾通報嚴重皮膚不良反應，包括急性全身性發疹性膿皰症、史蒂文斯－強生症候群及毒性表皮壞死溶解症。β-內醯胺類抗生素另有 DRESS 的類別性通報。疑似嚴重皮膚不良反應者須立即停藥並就醫。

P12-31｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4d06a816-4e82-4327-950d-82ba83015227 ；https://www.dailymed.nlm.nih.gov/dailymed/getFile.cfm?setid=969a421e-37d8-499e-9e89-67e210bd5d9d&type=pdf ｜Cefuroxime 標籤支持嚴重過敏及 SJS/TEN，DRESS 不得標為該標籤已直接確認的特定不良反應。
CEFUROXIME AXETIL tablet, film coated
+1
｜EN: Cefuroxime has been associated with serious hypersensitivity and severe cutaneous reactions, including Stevens–Johnson syndrome and toxic epidermal necrolysis. DRESS is a reported beta-lactam class reaction. Suspected severe cutaneous reactions require immediate discontinuation and medical assessment.｜中文：頭孢呋辛可能引起嚴重過敏及皮膚不良反應，包括史蒂文斯－強生症候群及毒性表皮壞死溶解症。DRESS 為 β-內醯胺類抗生素的類別性通報反應。疑似嚴重皮膚不良反應者須立即停藥並接受醫療評估。

P12-32｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e73087af-d485-42e2-8821-51d906e3eeaf ；https://www.dailymed.nlm.nih.gov/dailymed/getFile.cfm?setid=969a421e-37d8-499e-9e89-67e210bd5d9d&type=pdf ｜Penicillin V 標籤直接支持過敏性休克及剝脫性皮膚炎，SJS/TEN/DRESS 則須標示為 β-內醯胺類別安全警告。
PENICILLIN V POTASSIUM tablet, film coated
+1
｜EN: Penicillin V may cause severe hypersensitivity, including anaphylaxis and exfoliative dermatitis. Severe cutaneous reactions, including SJS, TEN and DRESS, have been reported with beta-lactam antibiotics as a class. Suspected severe reactions require immediate drug discontinuation and urgent medical evaluation.｜中文：青黴素 V 可能引起嚴重過敏反應，包括過敏性休克及剝脫性皮膚炎。β-內醯胺類抗生素曾有 SJS、TEN 及 DRESS 等嚴重皮膚不良反應的類別性通報。疑似嚴重反應者須立即停藥並緊急就醫。

P12-33｜裁定:SWAP_SOURCE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=61e6cbb8-ddd2-4e07-b182-6348f216858b ｜現行 finasteride 標籤 §6.2 已列自殺意念為上市後通報事件，惟不能據此確定發生率或因果關係。
FINASTERIDE tablet, film coated
｜EN: Depression and suicidal ideation have been reported during postmarketing use of finasteride. Their frequency and causal relationship cannot be reliably established from spontaneous reports. Suicidal thoughts require immediate professional assessment.｜中文：非那雄胺上市後曾通報憂鬱及自殺意念。自發通報無法可靠確定其發生率或因果關係。出現自殺意念時須立即接受專業評估。

P12-34｜裁定:DELETE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=f69edfa9-0efb-4fe8-aeab-50f7baeebb6a ｜刪除未經該藥物標籤支持的 0.2–0.5% 固定數值，完整保留危及生命的顆粒性白血球缺乏症警告。
METHIMAZOLE tablet
｜EN: Methimazole can cause life-threatening agranulocytosis. Fever or sore throat requires immediate medical assessment and a white blood cell count with differential. Discontinue methimazole if agranulocytosis is confirmed.｜中文：甲巰咪唑可能引起危及生命的顆粒性白血球缺乏症。出現發燒或喉嚨痛時須立即就醫，接受白血球計數及分類檢查；確診顆粒性白血球缺乏症後須停藥。

P12-35｜裁定:SWAP_SOURCE｜https://www.ncbi.nlm.nih.gov/sites/books/NBK548332/?report=printable ；https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ceab8e8b-d022-4d0c-a552-cc5782446248 ｜NIH LiverTox 直接支持結節性再生性增生，且 DailyMed 另支持肝靜脈阻塞性疾病，兩者不可互相替代。
NCBI Bookshelf
+1
｜EN: Long-term azathioprine therapy has been associated with nodular regenerative hyperplasia of the liver and portal hypertension. Rare, potentially life-threatening hepatic veno-occlusive disease has also been reported. Monitor liver function and investigate suspected hepatic vascular injury.｜中文：長期使用硫唑嘌呤與肝臟結節性再生性增生及門脈高壓有關，另曾通報罕見但可能危及生命的肝靜脈阻塞性疾病。須監測肝功能，並針對疑似肝臟血管損傷進行評估。

P12-36｜裁定:REVISE｜https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7d1907c9-d292-4cf9-bb63-ebad771bddab ；https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=187ce680-e3de-45cb-98f3-96e069804c62 ｜已分別找到懸液血糖升高警告，以及錠劑和懸液的血管性水腫上市後通報。
SUCRALFATE suspension
+1
｜EN: Postmarketing hypersensitivity reports involving sucralfate tablets and suspension include angioedema and respiratory difficulty, although causality has not been established. Hyperglycemia has been reported in patients with diabetes receiving sucralfate oral suspension; close glucose monitoring is recommended.｜中文：硫糖鋁錠劑及懸液上市後曾通報血管性水腫及呼吸困難等過敏反應，但尚未確立因果關係。糖尿病患者使用硫糖鋁口服懸液時曾發生血糖升高，建議密切監測血糖。

執行限制： P12-23 的舊候選標籤未能正常開啟，但已由 FDA 正式解除 REMS 核准文件及現行 CellCept 標籤直接確認。P12-21 必須完成劑型拆分；P12-29 至 P12-32 的 DRESS 類別警告不得標記為個別藥物標籤直接核實。整批仍不得直接入庫上線，須完成修訂與臨床安全覆審。

KEEP_HOLD 清單：P12-28。