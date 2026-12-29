# SOL 第四輪裁定原文 batch1(2026-12-29,對 2298f927)

對話 6b3367bf-fe0c-83e8-a924-5a1b74a003ee;以下逐字取自頁面文字。裁定不是入庫核准檔。

---

AcuTing OS｜Package 20 第一批 R4 正式複審裁定

審核版本： 2298f927
審核範圍： 11 張病症卡 Revision 5、3 張補充劑卡 Revision 4
對照文件： SOL_R3_ruling_batch1.md

已逐張閱讀兩份 R4 附件全文，並對照 R3 的全部 25 項必改。

R3 指定修正已寫入
25 / 25
本輪雙項核准
6 / 14
仍須局部修正
8
整卡退件 REJECT
0

本輪剩餘問題主要為結構化紅旗與正文的急迫程度不一致，以及少數保留文字的適用範圍問題。不是要求重新撰寫整張卡。

一、病症卡
01｜cond.burns

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

R3 核對：2/2 已寫入。

SJS/TEN、SSSS 鑑別診斷與深部環狀燒傷處置句均正確。

必改 1｜red_flags[1].finding

目前 finding 仍列出所有「環狀燒傷」，但 recommended_action 已縮限為頸部、胸部或四肢的深部環狀燒傷，兩者分流範圍不完全一致。

將 finding 中的環狀燒傷項目改為：

ZH： 頸部、胸部或四肢深部環狀燒傷，或伴有呼吸受限、遠端肢體灌流異常的環狀燒傷。

EN： Deep circumferential burns of the neck, chest, or extremities, or circumferential burns associated with respiratory compromise or impaired distal limb perfusion.

其餘 finding 與 recommended_action 保留。

來源：

https://www.ameriburn.org/burn-care-team/resources/guidelines-for-burn-patient-referral

https://onlinelibrary.wiley.com/doi/full/10.1111/1346-8138.15335

ABA 轉診指引與深部環狀燒傷造成呼吸或循環受限的處置原則支持上述區分。
ABA Burn Care
+1

建議：無其他必須調整事項。

02｜cond.post_bariatric_surgery

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

R3 核對：3/3 已正確寫入。

NSAIDs、aspirin 不得自行停藥、術後針刺限制及急症轉診原則均已修正。

必改 1｜red_flags[1]、red_flags[2] 分流一致性

目前 urgent finding 包含無法維持足夠液體攝取，而 emergency finding 又包含無法維持補水，存在結構化分流重疊。

red_flags[1].finding — urgent

ZH：術後反覆或持續嘔吐、飲食攝取不足，但仍能維持補水且尚無急症警訊。

EN：Recurrent or persistent postoperative vomiting or inadequate dietary intake, with hydration maintained and no emergency warning signs.

red_flags[1].recommended_action

ZH：須於當日聯繫減重手術團隊或接受緊急醫療評估，並立即評估硫胺素缺乏；懷疑缺乏時不得等待檢驗結果才開始適當補充治療。若無法維持補水或出現其他急症警訊，須立即轉急診。

EN：Contact the bariatric surgical team or obtain same-day urgent medical assessment, including prompt evaluation for thiamine deficiency. When deficiency is suspected, appropriate replacement must not be delayed pending laboratory confirmation. Inability to maintain hydration or other emergency warning signs requires immediate ED referral.

red_flags[2].recommended_action 開頭追加：

ZH：出現上述任何急症警訊時，均須立即接受急診評估，不以是否懷疑硫胺素缺乏作為轉診前提。

EN：Any of the above emergency warning signs warrants immediate ED assessment, regardless of whether thiamine deficiency is suspected.

原有非口服硫胺素及嚴重低血糖急救段落保留。

來源：

https://link.springer.com/article/10.1186/s13017-022-00452-w

https://pmc.ncbi.nlm.nih.gov/articles/PMC7583474/

上述來源支持術後重大併發症警訊及硫胺素缺乏的及時處理。
link.springer.com
+1

建議：無。

03｜cond.peritonitis

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE

R3 核對：2/2 已寫入。

額外修改裁定：

胃酸、膽汁及腸內容物造成化學性腹膜刺激：APPROVE。

腹水 PMN ≥250 cells/mm³：可保留。

X 光與 CT：可保留，但應區分各自用途。

必改 1｜western_context 診斷段落

目前英文可被理解為 X 光和 CT 均能定位穿孔來源。一般 X 光主要用於發現游離氣體，而 CT 更有助於評估穿孔位置及病因。

替換原有 PMN 與影像兩句：

ZH： 肝硬化合併腹水患者的腹水嗜中性球（PMN）計數達 250 cells/mm³ 或以上時，須高度警覺自發性細菌性腹膜炎，並評估是否存在續發性腹膜炎的感染來源。立位胸腹部 X 光可協助辨識腹腔游離氣體，腹部 CT 更有助於評估穿孔位置、感染來源及其他腹腔內病變；陰性 X 光不能排除胃腸道穿孔。

EN： An ascitic polymorphonuclear leukocyte (PMN) count of at least 250 cells/mm³ in a patient with cirrhosis and ascites raises strong concern for spontaneous bacterial peritonitis, while a secondary intra-abdominal source must also be considered. Upright chest or abdominal radiographs may identify free intraperitoneal air, whereas abdominal CT better assists in localizing perforation, identifying infection sources, and evaluating other intra-abdominal pathology. A negative radiograph does not exclude gastrointestinal perforation.

來源：

https://doi.org/10.1002/hep.31884

https://pmc.ncbi.nlm.nih.gov/articles/PMC6947898/

AASLD 指引及 WSES 穿孔性消化性潰瘍指引支持此修正。
aasldpubs.onlinelibrary.wiley.com
+1

既有急診轉送及禁止針灸延誤治療的內容已足夠，因此 B 核准。

04｜cond.foodborne_illness

A 內容：APPROVE

B 臨床安全：APPROVE

R3 核對：1/1 正確完成。

STEC 抗生素及抑制腸蠕動止瀉藥警語正確。

不得自行開始或停用處方抗生素的警語完整。

英文紅旗已補入 oliguria、pallor、bruising，與中文一致。

HUS 已正確列為 emergency。

CDC 2026 年 12 月更新的資料仍支持上述警訊及用藥原則。
CDC
+1

來源：

https://www.cdc.gov/ecoli/treatment/index.html

https://www.cdc.gov/ecoli/signs-symptoms/hus.html

必改：0。

建議：未來可將 emergency rationale 分別描述為循環衰竭、HUS 腎損傷及肉毒桿菌中毒呼吸衰竭，避免混合三者的主要併發症。不阻擋本輪核准。

05｜cond.chlamydia

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

R3 核對：2/2 已寫入。

性伴侶治療、恢復性行為條件及 PID 雙層紅旗拆分方向均正確。

必改 1｜red_flags[1].finding

urgent finding 尚未明確排除 emergency 條件。前端若依 finding 配對急迫程度，可能同時命中兩種分流。

替換為：

ZH： 疑似骨盆腔發炎，包括新發或持續下腹／骨盆疼痛，即使症狀輕微，但尚無急症警訊。可伴隨異常陰道分泌物或子宮頸舉痛。

EN： Suspected pelvic inflammatory disease, including new or persistent lower abdominal or pelvic pain, even when mild, without emergency warning signs. Abnormal vaginal discharge or cervical motion tenderness may be present.

urgency_level: urgent 保留。

原 recommended_action、emergency 紅旗及睪丸扭轉紅旗均可保留。

來源：

https://www.cdc.gov/std/treatment-guidelines/chlamydia.htm

https://www.cdc.gov/std/treatment-guidelines/pid.htm

CDC 強調即使症狀輕微，PID 仍可能造成生殖系統併發症。
STI Treatment Guidelines

建議：性行為限制英文未來可拆成兩句，使伴侶治療條件更易閱讀，不列必改。

06｜cond.gonorrhea

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

R3 核對：2/2 已寫入，但 PID 分流尚須補完整。

必改 1｜red_flags[0] PID emergency 範圍

目前 finding 將嚴重 PID 限縮為「劇烈骨盆痛伴發燒」，可能漏掉未發燒的孕婦、疑似異位妊娠或其他外科急症。

將原 finding 中 PID 部分替換為：

ZH： 疑似骨盆腔發炎合併劇烈疼痛、高燒、嚴重嘔吐、懷孕或疑似異位妊娠、生命徵象不穩定或無法排除外科急症。

EN： Suspected pelvic inflammatory disease accompanied by severe pain, high fever, severe vomiting, pregnancy or suspected ectopic pregnancy, unstable vital signs, or inability to exclude a surgical emergency.

將 recommended_action 中嚴重 PID 的句子替換為：

ZH： 疑似骨盆腔發炎合併上述任何急症警訊時，亦須立即轉急診。

EN： Suspected pelvic inflammatory disease accompanied by any of the above emergency warning signs also requires immediate ED referral.

原感染性關節炎、DGI、敗血症及其他醫療處置敘述保留。

來源：

https://www.cdc.gov/std/treatment-guidelines/pid.htm

CDC 將懷孕、無法排除外科急症及重症表現等列為住院評估因素。
STI Treatment Guidelines

必改 2｜acupuncture_scope.precautions

英文目前使用 refer urgently，未明確區分疑似感染性關節炎及一般局部淋病感染。

ZH： 疑似感染性關節炎或播散性淋病感染，包括急性紅腫熱痛關節或腱鞘炎伴膿皰性皮疹，即使沒有發燒，仍須立即轉急診，不得以針灸處理。單純膿性生殖道分泌物而無急症警訊者，須儘速接受性傳染病檢測及醫療評估。

EN： Suspected septic arthritis or disseminated gonococcal infection, including an acutely inflamed painful joint or tenosynovitis with a pustular rash, requires immediate ED referral even without fever and must not be treated with acupuncture. Purulent genital discharge without emergency warning signs warrants prompt STI testing and medical assessment.

來源：

https://www.cdc.gov/std/treatment-guidelines/gonorrhea-adults.htm

https://pmc.ncbi.nlm.nih.gov/articles/PMC9901514/

感染性關節炎不能因缺少發燒而排除。
pmc.ncbi.nlm.nih.gov

建議：無。

07｜cond.suicidal_ideation

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

R3 核對：3/3 已寫入。

PTSD、突然情緒平靜及主動自殺意念的 emergency finding 均已完成修正。

必改 1｜red_flags[1] 被動死亡意念觸發條件

目前 finding 要求被動死亡念頭「合併」嚴重絕望、激躁或藥物調整後情緒惡化，但單獨存在的被動死亡意念也不能被漏掉。

Finding

ZH：被動死亡意念，即使未合併嚴重絕望或激躁；或出現明顯情緒惡化及其他自殺風險警訊，但尚未辨識出迫切危險。

EN：Passive death wishes, even without severe hopelessness or agitation, or marked emotional deterioration and other suicide-risk warning signs, without identified imminent danger.

Recommended action

ZH：應於當日協助患者取得合格專業人員的自殺風險與安全評估，並依評估結果安排後續照護及協作式安全計畫。若無法確認患者安全、出現主動自殺意念或其他急症警訊，須立即啟動緊急危機處置流程。

EN：Facilitate same-day suicide-risk and safety assessment by a qualified professional, followed by appropriate care and collaborative safety planning based on that assessment. If safety cannot be established, or active suicidal ideation or other emergency warning signs emerge, activate the emergency crisis-response pathway immediately.

此處當日評估屬 AcuTing 診間保守安全規範，不宣稱 NIMH 對所有非迫切危險患者一律要求急診。

必改 2｜western_context 強制拘留用語一致性

中文版仍保留「不讓患者自行離開」，與新增的不得以強制拘留代替專業處置存在解讀衝突。

ZH： 在安全可行的情況下，鼓勵患者留在安全場所接受陪伴及專業評估，避免自行駕車或無人陪同離開。若患者欲離開而安全性仍無法確認，應立即啟動診所緊急處置流程及緊急醫療服務，不得以自行強制拘留取代專業危機處置。

EN： When safe and feasible, encourage the patient to remain in a safe setting with supportive supervision while awaiting professional assessment, avoiding self-driving or unaccompanied departure. If the patient wishes to leave and safety cannot be established, activate the clinic emergency protocol and emergency medical services immediately. Independent forced detention must not substitute for professional crisis intervention.

來源：

https://www.nimh.nih.gov/research/research-conducted-at-nimh/asq-toolkit-materials/adult-outpatient/adult-outpatient-brief-suicide-safety-assessment-guide

NIMH 支持即時安全評估、陪伴及專業轉介，也明確區分安全計畫與安全契約。上述不自行強制拘留為診間執業邊界規範，並非法律權限的通用判定。
National Institute of Mental Health (NIMH)

建議：無。

08｜cond.opioid_use_disorder

A 內容：APPROVE

B 臨床安全：APPROVE

R3 核對：1/1 正確完成。

過量風險因子已明確標示為 opioid overdose risk factors，不再混同 OUD 發病風險。

MOUD、naloxone 急救、耐受性下降、不得自行停藥及針灸執業限制均可接受。

來源：

https://www.cdc.gov/overdose-prevention/hcp/clinical-care/opioid-use-disorder-treating.html

https://www.cdc.gov/overdose-prevention/media/pdfs/2024/04/Naloxone-Fact-Sheet_Clinician_4_11_2024.pdf

必改：0。

09｜cond.pediculosis

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

R3 核對：3/3 已正確寫入。

額外來源替換裁定：APPROVE

PMID 28714128 確實是同一份 2017 年歐洲陰蝨管理指引。

本輪另找到 IUSTI 新的 PDF 路徑，並直接核對全文，確認支持藍灰色斑及內衣小血點的敘述。
PubMed
+1

https://pubmed.ncbi.nlm.nih.gov/28714128/

https://iusti.org/wp-content/uploads/2026/03/PPubis.pdf

可保留 PubMed，建議同時加入新 PDF。

歐洲指引與美國 CDC 的性伴侶回溯時間不同，目前卡片明確採用美國 CDC 的一個月原則，因此不構成錯誤。

必改 1｜acupuncture_scope_en.precautions

中文版對體蝨合併發燒要求立即急診，但英文僅寫 refer febrile body-lice cases urgently。

為同步既有 emergency 紅旗，替換該段相關句子：

ZH： 體蝨感染合併發燒或疑似蝨媒全身性感染者，應依本卡緊急轉診流程立即接受急診評估。

EN： Patients with body lice accompanied by fever or suspected systemic louse-borne infection require immediate ED assessment under this card's emergency referral pathway.

此為與本卡既定保守急症分流一致的修正。

來源：

https://www.cdc.gov/typhus/about/epidemic.html

https://www.cdc.gov/lice/about/body-lice.html

建議：英文恢復性接觸條件中的 assessment for persistent infestation 可進一步改為 persistent infestation has been ruled out，更貼近中文，不列必改。

10｜cond.mrsa_infection

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

R3 核對：2/2 已寫入。

注射型藥物濫用翻譯已正確。

臉部感染及感染性關節炎 finding 已與處置句一致。

艾灸燙傷個案報告的證據限制保留正確。

必改 1｜red_flags[0].recommended_action 保留的外科評估句

保留外科評估、廣效經驗性抗菌治療及緊急醫療服務的方向正確，但不能暗示所有急診感染病例均必然需要緊急外科評估及廣效抗菌治療。

替換最後兩句：

ZH： 疑似壞死性軟組織感染須接受緊急外科評估與適當的廣效經驗性抗菌治療；其他重症感染則由醫療團隊依感染部位、嚴重程度及臨床指徵決定外科介入與抗菌治療。生命徵象不穩定或無法安全轉送者，應立即啟動緊急醫療服務（911）。

EN： Suspected necrotizing soft-tissue infection requires urgent surgical assessment and appropriate broad empiric antimicrobial therapy. For other severe infections, surgical intervention and antimicrobial therapy are determined by the medical team according to the infection site, severity, and clinical indications. Activate EMS (911) immediately when vital signs are unstable or safe transport is otherwise unavailable.

來源：

https://www.idsociety.org/practice-guideline/skin-and-soft-tissue-infections/

https://pmc.ncbi.nlm.nih.gov/articles/PMC9901514/

IDSA 的緊急外科評估與廣效經驗性抗菌治療建議具有特定臨床適用條件。
idsociety.org

建議：無。

11｜cond.breast_lump

A 內容：APPROVE

B 臨床安全：APPROVE

R3 核對：1/1 正確完成。

Cooper 韌帶牽拉與皮膚凹陷的關聯已正確表達。

乳頭內縮未再被全部歸因於 Cooper 韌帶侵犯。

適齡影像檢查、陰性影像限制、乳房膿瘍及敗血症分流均可接受。

來源：

https://pmc.ncbi.nlm.nih.gov/articles/PMC8682950/

https://www.cancer.gov/types/breast/symptoms

上述文獻支持皮膚牽拉機轉及乳癌相關警訊。
pmc.ncbi.nlm.nih.gov
+1

必改：0。

二、補充劑卡
12｜supp.digestive_enzymes

A 內容：APPROVE

B 臨床安全：APPROVE

R3 核對：1/1 正確完成。

已清楚區分：

處方胰酶與 OTC 消化酵素。

胰外分泌功能不全與乳糖不耐症。

兩項適應症各自的 NIDDK 證據來源。

CREON 特定產品仿單及製劑不可任意互換。

單一 evidence_source URL 搭配 sources 中的獨立乳糖酶來源，符合上一輪裁定，不需要修改 schema。

兩份 NIDDK 資料均已打開核對。
NIDDK
+1

來源：

https://www.niddk.nih.gov/health-information/digestive-diseases/exocrine-pancreatic-insufficiency/treatment

https://www.niddk.nih.gov/health-information/digestive-diseases/lactose-intolerance/treatment

https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=073201aa-556d-4a70-918e-84e9616fd88d

必改：0。

13｜supp.arnica_homeopathic

A 內容：APPROVE

B 臨床安全：APPROVE

R3 核對：1/1 正確完成。

interaction_focus.classes.immunosuppressant 與 thyroid 均已正確修改：

JSON
{
  "status": "insufficient_data",
  "staged_label": "insufficient_data"
}

英文補充說明正確，沒有將證據不足誤解為安全。

單語欄位裁定

接受 note_en 僅儲存英文、中文另記於 manifest 的架構處理，不要求強行新增 schema 欄位。

但本輪未收到 manifest，因此未獨立核對其中的中文文字。

建議：若中文版前端無法讀取 manifest，後續可仿照 DHEA，將該警語同步放入既有雙語 key_safety_notes，確保中文使用者也能看到完整說明。

來源：

https://medlineplus.gov/druginfo/natural/721.html

https://www.nccih.nih.gov/health/homeopathy

https://www.fda.gov/drugs/nonprescription-over-counter-drugs-consumer-information/homeopathic-products

必改：0。

14｜supp.dhea

A 內容：APPROVE

B 臨床安全：APPROVE

R3 核對：1/1 正確完成。

甘草交互作用已同時寫入：

key_safety_notes.note_zh

key_safety_notes.note_en

interaction_focus.focus_note_en

這項額外修改正確，而且有利於 AcuTing OS 的中西藥交互作用提醒。

本輪重新核對 MedlinePlus，確實記載甘草可能提高體內 DHEA 濃度，併用 DHEA 可能增加不良反應；目前卡片沒有將潛在交互作用誇大為絕對禁忌。
medlineplus.gov

來源：

https://medlineplus.gov/druginfo/natural/331.html

https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ada639d4-bac0-2ad0-e053-2a95a90afce7

https://www.wada-ama.org/en/prohibited-list

必改：0。

建議：將甘草加入可供後續中西藥交互作用引擎辨識的結構化旗標。此為功能擴充，不阻擋卡片核准。

三、R4 正式裁定總表

卡片 ID

A 內容

B 臨床安全

必改數

cond.burns

WITH_EDITS

WITH_EDITS

1

cond.post_bariatric_surgery

WITH_EDITS

WITH_EDITS

1

cond.peritonitis

WITH_EDITS

APPROVE

1

cond.foodborne_illness

APPROVE

APPROVE

0

cond.chlamydia

WITH_EDITS

WITH_EDITS

1

cond.gonorrhea

WITH_EDITS

WITH_EDITS

2

cond.suicidal_ideation

WITH_EDITS

WITH_EDITS

2

cond.opioid_use_disorder

APPROVE

APPROVE

0

cond.pediculosis

WITH_EDITS

WITH_EDITS

1

cond.mrsa_infection

WITH_EDITS

WITH_EDITS

1

cond.breast_lump

APPROVE

APPROVE

0

supp.digestive_enzymes

APPROVE

APPROVE

0

supp.arnica_homeopathic

APPROVE

APPROVE

0

supp.dhea

APPROVE

APPROVE

0

合計

10

表內 WITH_EDITS 為 APPROVE_WITH_EDITS 的縮寫。

Package 20 第一批累計審核進度
12 / 20
60%
雙項核准 12 張
待修 8 張
包含 R3 已核准且本輪未變更的 6 張卡片。
四、Claude Code 交接裁定

指派 AI： Claude Code
指定視窗： Package 20 R4 複審原工作視窗，commit 2298f927。

本輪 6 張雙項 APPROVE 卡正式登記為 SOL_R4_APPROVED。

其餘 8 張只處理上述 10 項必改，不重新改寫已核准內容。

下一輪僅提交這 8 張卡及修正差異。

建議事項不構成入庫前置條件，不得因此扣留已核准卡片。

cond.labor_preparation、ex.ue18 原有安全鎖定維持不變。

Production 部署仍須另行授權；Mode B 維持關閉。

審核限制： 本輪已閱讀三份附件全文，並重新核對重要疑點的官方指引及文獻，但未逐一重新驗證所有歷史引用全文、manifest、GitHub commit 實際內容及前端渲染。本裁定屬 SOL 的 AI 內容與臨床安全審核，不替代持照臨床專業人員的最終簽認。

