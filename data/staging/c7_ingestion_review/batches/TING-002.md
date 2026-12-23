# TING-002

REVIEW_ONLY。Production Authorization = NOT_GRANTED。30 個審核單位(39 條)、22 張卡;負責:Ting。
改前 = main `8396f9d1`。只列變動的句子。這份清單不是核准;核准要逐條登記,條目編號與內容版本在 `review_units.json` 同名單位的 `items`。

同一張卡不在這批、卡在別人手上的單位(安全內容請一起裁,不要只核准半張卡):
- herb.chai_hu::clinical_use_note:要 SOL 與臨床安全審
- BL67::cautions:引擎退件,要重交
- cond.schizophrenia::acupuncture_scope:要 SOL 與臨床安全審
- BL60::cautions:引擎退件,要重交
- cond.acute_ischemic_stroke::acupuncture_scope:要 SOL 與臨床安全審
- ex.le10::cautions:要 SOL 與臨床安全審
- ex.le2::cautions:安全內容的出處只有書名或網站首頁,找不到那一句
- ex.le3::cautions:要 SOL 與臨床安全審
- ex.le5::cautions:安全內容的出處只有書名或網站首頁,找不到那一句
- ex.le6::cautions:安全內容的出處只有書名或網站首頁,找不到那一句
- ex.le7::cautions:安全內容的出處只有書名或網站首頁,找不到那一句
- ex.ue11::cautions:安全內容的出處只有書名或網站首頁,找不到那一句
- ex.ue2::cautions:安全內容的出處只有書名或網站首頁,找不到那一句
- ex.ue7::cautions:安全內容的出處只有書名或網站首頁,找不到那一句
- herb.chai_hu::cautions:要 SOL 與臨床安全審
- BL60::danger:安全內容的出處只有書名或網站首頁,找不到那一句
- BL67::danger:安全內容的出處只有書名或網站首頁,找不到那一句
- cond.anovulation::red_flags:要 SOL 與臨床安全審
- cond.sibo::acupuncture_scope:要 SOL 與臨床安全審
- cond.ulcerative_colitis::acupuncture_scope:要 SOL 與臨床安全審
- ex.le3::anatomy:要 SOL 與臨床安全審
- ex.le6::anatomy:安全內容的出處只有書名或網站首頁,找不到那一句
- ex.le7::anatomy:安全內容的出處只有書名或網站首頁,找不到那一句
- ex.ue11::anatomy:安全內容的出處只有書名或網站首頁,找不到那一句
- ex.ue2::anatomy:安全內容的出處只有書名或網站首頁,找不到那一句
- cond.acute_ischemic_stroke::etiology:要 SOL 與臨床安全審
- cond.acute_kidney_injury::acupuncture_scope:引擎退件,要重交
- cond.acute_kidney_injury::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.acute_pid::acupuncture_scope:要 SOL 與臨床安全審
- cond.ankle_sprain::acupuncture_scope:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.sibo::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.sibo::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.tmd::acupuncture_scope:引擎退件,要重交
- cond.tmd::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.tmd::risk_factors:引擎退件,要重交
- cond.tmd::western_pathology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.ulcerative_colitis::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.ulcerative_colitis::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.acute_kidney_injury::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.ankle_sprain::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.ankle_sprain::risk_factors:引擎退件,要重交
- cond.ankle_sprain::sources:另一條未併分支對同一欄有不同內容,先定用哪一份

### 1. cond.schizophrenia · etiology
先處理:**要 Ting 核准**
- `etiology_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Complex chronic neurodevelopmental psychiatric disorder with high heritability (~60–80%) interacting with prenatal/obstetric/psychosocial risk factors and neurochemical dysregulation (mesolimbic dopamine hyperactivity, mesocortical dopamine hypofunction, glutamate/NMDA and GABAergic circuit dysfunction), producing positive (delusions, hallucinations, disorganized speech), negative (avolition, flat affect), and cognitive symptoms.
- `etiology_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 高度遺傳性（約 60–80%）之慢性神經發育精神疾患，涉及遺傳易感性、早期環境因子及腦內多巴胺（中腦邊緣亢進／中腦皮質低下）與麩胺酸 NMDA／GABA 迴路失調，表現正性症狀（妄想、幻覺、思考言語混亂）、負性症狀（情感平淡、動機缺乏）與認知功能受損。
- 出處:[1]

### 2. cond.schizophrenia · sources
先處理:**要 Ting 核准**
- `sources`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + PubMed PMID 31664453 (JAMA Psychiatry 2020 Feb 1): Schizophrenia-An Overview. https://pubmed.ncbi.nlm.nih.gov/31664453/
- 出處:[1]

### 3. cond.sibo · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.abdominal_bloating
  - 改後 + sym.abdominal_pain
  - 改後 + sym.diarrhea
  - 改後 + sym.constipation
  - 改後 + sym.nausea
  - 改後 + sym.weight_loss
- 出處:[2]

### 4. cond.tmd · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13)
  - 改前 (空)
  - 改後 + sym.headache
- 出處:[3]

### 5. cond.ulcerative_colitis · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.bloody_stool
  - 改後 + sym.diarrhea
  - 改後 + sym.tenesmus
  - 改後 + sym.abdominal_pain
  - 改後 + sym.fatigue
  - 改後 + sym.weight_loss
- 出處:[4]

### 6. ex.le10 · anatomy
先處理:**要 Ting 核准**
- `anatomyZh`(fill,package17_batch6)
  - 改前 (空)
  - 改後 + 位於足背各趾間趾蹼緣後方赤白肉際處（左右共 8 穴），皮下極薄，深部為跖背動靜脈、趾背動靜脈及腓淺／腓深神經之趾背神經分支與足背靜脈弓末梢。
- `anatomyEn`(fill,package17_batch6)
  - 改前 (空)
  - 改後 + Located at the eight interdigital web spaces on the dorsum of both feet proximal to the web margins (junction of red and white skin);
  - 改後 + thin tissue directly overlies dorsal metatarsal/digital vessels and dorsal digital branches of the superficial and deep fibular nerves.
- 出處:[5] [6] [7] [8]

### 7. ex.le2 · anatomy
先處理:**要 Ting 核准**
- `anatomyZh`(fill,package17_batch4)
  - 改前 (空)
  - 改後 + 解剖結構：位於髕骨上緣中點凹陷，股四頭肌腱中央，深部正對「髕上囊（suprapatellar bursa，直接與膝關節腔相通！）」與膝最上動脈分支。
- `anatomyEn`(fill,package17_batch4)
  - 改前 (空)
  - 改後 + Anatomical structure: Superior border of patella within the quadriceps tendon directly overlying the suprapatellar bursa (which communicates directly with the knee joint cavity!
  - 改後 + ) and supreme genicular arterial branches.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 8. ex.le2 · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package17_batch4) 不變 1 句
  - 改後 + Deadman Manual of Acupuncture (2nd ed.); CCAHM Clean Needle Technique (CNT) Manual (7th ed.); WHO Standard Acupuncture Point Locations (2008)
  - 理由:Append Deadman 2nd ed., CCAHM CNT 7th ed., and WHO 2008 references while preserving existing sources.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 9. ex.le3 · pinyin
先處理:**要 Ting 核准**
- `pinyin`(correct,package17_batch6)
  - 改前 − Baizhongwo
  - 改後 + Baichongwo
  - 理由:Correct pinyin typo "Baizhongwo" to standard WHO / NCBAHM 2026 ACPL Appendix A spelling "Baichongwo" (百蟲窩).
- 出處:[5] [6] [7] [8]

### 10. ex.le5 · anatomy
先處理:**要 Ting 核准**
- `anatomyZh`(fill,package17_batch4)
  - 改前 (空)
  - 改後 + 解剖結構：雙側膝眼（合內膝眼與犢鼻 ST35），位於髕韌帶兩側凹陷，深部「直接連通膝關節滑膜腔」、髕下脂肪墊與前後十字韌帶前區。
- `anatomyEn`(fill,package17_batch4)
  - 改前 (空)
  - 改後 + Anatomical structure: Paired medial (Neixiyan) and lateral (ST35 Dubi) infrapatellar depressions opening directly into the knee synovial cavity, infrapatellar fat pad, and anterior meniscal margins.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 11. ex.le5 · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package17_batch4) 不變 1 句
  - 改後 + Deadman Manual of Acupuncture (2nd ed.); CCAHM Clean Needle Technique (CNT) Manual (7th ed.); WHO Standard Acupuncture Point Locations (2008)
  - 理由:Append Deadman 2nd ed., CCAHM CNT 7th ed., and WHO 2008 references while preserving existing sources.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 12. ex.le6 · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package17_batch4) 不變 1 句
  - 改後 + Deadman Manual of Acupuncture (2nd ed.); CCAHM Clean Needle Technique (CNT) Manual (7th ed.); WHO Standard Acupuncture Point Locations (2008)
  - 理由:Append Deadman 2nd ed., CCAHM CNT 7th ed., and WHO 2008 references while preserving existing sources.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 13. ex.le7 · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package17_batch4) 不變 1 句
  - 改後 + Deadman Manual of Acupuncture (2nd ed.); CCAHM Clean Needle Technique (CNT) Manual (7th ed.); WHO Standard Acupuncture Point Locations (2008)
  - 理由:Append Deadman 2nd ed., CCAHM CNT 7th ed., and WHO 2008 references while preserving existing sources.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 14. ex.ue11 · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package17_batch4) 不變 5 句
  - 改後 + Deadman Manual of Acupuncture (2nd ed.); CCAHM Clean Needle Technique (CNT) Manual (7th ed.); WHO Standard Acupuncture Point Locations (2008)
  - 理由:Append Deadman 2nd ed., CCAHM CNT 7th ed., and WHO 2008 references while preserving existing sources.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 15. ex.ue2 · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package17_batch4) 不變 3 句
  - 改後 + Deadman Manual of Acupuncture (2nd ed.); CCAHM Clean Needle Technique (CNT) Manual (7th ed.); WHO Standard Acupuncture Point Locations (2008)
  - 理由:Append Deadman 2nd ed., CCAHM CNT 7th ed., and WHO 2008 references while preserving existing sources.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 16. ex.ue7 · anatomy
先處理:**要 Ting 核准**
- `anatomyZh`(deepen,package17_batch4) 不變 2 句
  - 改後 + 解剖結構：位於手背第 2–3 與第 4–5 掌骨基底結合部前凹陷（雙點），淺層為手背靜脈網、橈神經淺支與尺神經手背支，深層鄰近掌背動脈與骨間肌。
  - 理由:Expand canonical anatomyZh with neurovascular/joint/pleural hazard anatomy while preserving existing text.
- `anatomyEn`(deepen,package17_batch4) 不變 3 句
  - 改後 + Anatomical structure: Paired dorsal-hand depressions distal to the bases of metacarpals 2-3 and 4-5 beneath the dorsal venous arch, superficial radial and dorsal ulnar cutaneous nerves, and dorsal metacarpal arteries.
  - 理由:Expand canonical anatomyEn with neurovascular/joint/pleural hazard anatomy while preserving existing text.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 17. ex.ue7 · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package17_batch4) 不變 4 句
  - 改後 + Deadman Manual of Acupuncture (2nd ed.); CCAHM Clean Needle Technique (CNT) Manual (7th ed.); WHO Standard Acupuncture Point Locations (2008)
  - 理由:Append Deadman 2nd ed., CCAHM CNT 7th ed., and WHO 2008 references while preserving existing sources.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 18. herb.chai_hu · actions
先處理:**要 Ting 核准**
- `actions_en[3]`(correct,package07)
  - 改前 − Disperse Wind-Heat and Resolve Phlegm
  - 改後 + Disperses exterior heat and reduces fever (corrected per Chinese Pharmacopoeia 2020: Chai Hu does NOT resolve Phlegm)
  - 理由:Bilingual English pair correcting erroneous "Disperse Wind-Heat and Resolve Phlegm" at actions_en[3].
- 出處:[12] [13] [14]

### 19. herb.chai_hu · functions
先處理:**要 Ting 核准**
- `functions_zh[3]`(correct,package07)
  - 改前 − 疏散風熱化痰
  - 改後 + 疏散退熱（依《中國藥典》2020 版更正：柴胡非化痰藥，原「化痰」屬匯入誤植）
  - 理由:Correct factually erroneous "疏散風熱化痰" at functions_zh[3] per Chinese Pharmacopoeia 2020 (Chai Hu does NOT resolve Phlegm; uses indexed subpath because herb.chai_hu pairs functions_zh with actions_en).
- 出處:[12] [13] [14]

### 20. herb.gan_cao · modern_functions
先處理:**要 Ting 核准**
- `modern_functions_zh`(correct,package07) 不變 14 句
  - 改前 − 抗心律失常
  - 改後 + 抗心律失常（僅見於炙甘草湯等複方或臨床前研究；單味甘草過量致低血鉀反而具「致心律不整／尖端扭轉室速」風險）
  - 理由:Qualify unqualified "抗心律失常" (index 6) to separate compound-formula/preclinical signals from confirmed human hypokalemic proarrhythmic risk of excess single-herb licorice.
- `modern_functions_en`(correct,package07) 不變 14 句
  - 改前 − Antiarrhythmic
  - 改後 + Antiarrhythmic (derived from compound formulas such as Zhi Gan Cao Tang or preclinical models; excessive single-herb licorice conversely causes proarrhythmic hypokalemia and torsades de pointes)
  - 理由:Bilingual English pair qualifying modern_functions_en[6] "Antiarrhythmic" with compound/preclinical vs proarrhythmic hypokalemia distinction.
- 出處:[15] [16]

### 21. BL60 · sources
先處理:**要 Ting 核准**
- `sources`(fill,package17_batch4)
  - 改前 (空)
  - 改後 + Deadman Manual of Acupuncture (2nd ed.); CCAHM Clean Needle Technique (CNT) Manual (7th ed.); WHO Standard Acupuncture Point Locations (2008)
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 22. BL67 · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package17_batch4) 不變 2 句
  - 改後 + Deadman Manual of Acupuncture (2nd ed.); CCAHM Clean Needle Technique (CNT) Manual (7th ed.); WHO Standard Acupuncture Point Locations (2008)
  - 理由:Append Deadman 2nd ed., CCAHM CNT 7th ed., and WHO 2008 references while preserving all existing sources.
- 出處:[9] [10] [11]
- 同一組出處原樣貼在 30 張卡上,不是逐條查證

### 23. cond.acute_ischemic_stroke · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(deepen,package13_batch2) 不變 5 句
  - 改後 + sym.hemiplegia
  - 改後 + sym.altered_consciousness
  - 改後 + sym.blurred_vision
  - 理由:Add verified canonical symptom linkages while preserving existing sign_symptom_ids.
- 出處:[17]

### 24. cond.acute_ischemic_stroke · sources
先處理:**要 Ting 核准**
- `sources`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + PubMed PMID 31662037 (Stroke 2019 Dec): Guidelines for the Early Management of Patients With Acute Ischemic Stroke: 2019 Update to the 2018 Guidelines for the Early Management of Acute Ischemic Stroke: A Guideline for Healthcare Professionals From the American Heart Association/American Stroke Association. https://pubmed.ncbi.nlm.nih.gov/31662037/
- 出處:[17]

### 25. cond.acute_kidney_injury · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.scanty_urination
  - 改後 + sym.edema
  - 改後 + sym.nausea
  - 改後 + sym.fatigue
  - 改後 + sym.shortness_of_breath
  - 改後 + sym.altered_consciousness
- 出處:[18]

### 26. cond.acute_pid · etiology
先處理:**要 Ting 核准**
- `etiology_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Acute ascending polymicrobial upper female genital tract infection (endometritis, salpingitis, tubo-ovarian abscess, pelvic peritonitis) most commonly initiated by sexually transmitted Chlamydia trachomatis or Neisseria gonorrhoeae along with vaginal anaerobic/enteric flora.
  - 改後 + Delayed antibiotic treatment causes tubal scarring, ectopic pregnancy, chronic pelvic pain, and tubal-factor infertility.
- `etiology_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 女性上生殖道急性上行性多菌種感染（子宮內膜炎、輸卵管炎、輸卵管卵巢膿瘍或骨盆腹膜炎），最常見由性傳染披衣菌（Chlamydia trachomatis）或淋病雙球菌（Neisseria gonorrhoeae）合併陰道厭氧菌引發。
  - 改後 + 延誤抗生素治療會導致輸卵管沾黏、子宮外孕、慢性骨盆痛與不孕。
- 出處:[19]

### 27. cond.acute_pid · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + sym.abdominal_pain
  - 改後 + sym.fever
  - 改後 + sym.vaginal_discharge
  - 改後 + sym.intermenstrual_bleeding
  - 改後 + sym.dysuria
- 出處:[19]

### 28. cond.acute_pid · sources
先處理:**要 Ting 核准**
- `sources`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + PubMed PMID 31524362 (Am Fam Physician 2019 Sep 15): Pelvic Inflammatory Disease: Diagnosis, Management, and Prevention. https://pubmed.ncbi.nlm.nih.gov/31524362/
- 出處:[19]

### 29. cond.ankle_sprain · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.ankle_foot_pain
  - 改後 + sym.joint_swelling
  - 改後 + sym.unsteady_gait
- 出處:[20]

### 30. cond.anovulation · related_patterns
先處理:**要 Ting 核准**
- `related_patterns`(fill,package13)
  - 改前 (空)
  - 改後 + pattern.kidney_deficiency
  - 改後 + pattern.spleen_qi_deficiency
  - 改後 + pattern.phlegm_damp
- 出處:[21]

## 出處

[1] pubmed PMID:31664453〔點得到那一篇〕
[2] pubmed PMID:32023228〔點得到那一篇〕
[3] pubmed 38101929 pubmed:38101929 (BMJ 2023; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[4] pubmed PMID:39572132〔點得到那一篇〕
[5] who WHO-WPRO-2008 WHO Standard Acupuncture Point Locations in the Western Pacific Region (2008) & NCBAHM 2026 ACPL Appendix A — nomenclature & surface anatomical location ONLY〔只有書名或網站首頁〕
[6] guideline CCAHM-CNT-7E CCAHM Clean Needle Technique (CNT) Manual, 7th Edition — Extra Point Neurovascular, Bloodletting, Moxibustion & Diabetic Foot Safety〔只有書名或網站首頁〕
[7] pubmed 14740809 Peuker E, Cummings M. Anatomy for the acupuncturist--facts & fiction. 3: Upper & lower extremity. Acupunct Med. 2003 Dec;21(4):122-132.〔點得到那一篇〕
[8] textbook Deadman-2e Deadman P, Al-Khafaji M, Baker K. A Manual of Acupuncture (2nd ed., 2007), Extra Points Lower Extremity (EX-LE3 Baichongwo, EX-LE8 Neihuaijian, EX-LE10 Bafeng)〔只有書名或網站首頁〕
[9] textbook Point Anatomy & Cautions〔只有書名或網站首頁〕
[10] guideline CNT 7th ed. Anatomical Safety & Asepsis〔只有書名或網站首頁〕
[11] who Standard Anatomical Localization〔只有書名或網站首頁〕
[12] pubmed 21264326 Lee CH et al., PLoS One 2011 — 639,779 HBV cohort: Radix bupleuri CHPs dose-dependent liver injury hospitalization (aOR 1.90, 95% CI 1.30–2.77)〔點得到那一篇〕
[13] ncbi_bookshelf NBK548777 NIH NIDDK LiverTox: Sho Saiko To & Dai Saiko To (Bupleurum-containing compound formulas acute DILI; corrects erroneous NBK548723 in P07 Batch 2)〔點得到那一篇〕
[14] pharmacopoeia ChP-2020-Bupleuri-Radix Chinese Pharmacopoeia 2020 — Bupleuri Radix 3 canonical actions: 疏散退熱、疏肝解鬱、升舉陽氣 (NO 化痰 or 補陽)〔只有書名或網站首頁〕
[15] pubmed 33481180 J Nat Med 2021 — licorice-induced pseudoaldosteronism causative agents〔點得到那一篇〕
[16] guideline EU-SCF-2003-Glycyrrhizin EU SCF 2003 100 mg/day glycyrrhizic acid upper limit; US FDA Consumer Update on black licorice hypokalemia/arrhythmia (adults >=40y)〔只有書名或網站首頁〕
[17] pubmed PMID:31662037〔點得到那一篇〕
[18] pubmed PMID:39826969〔點得到那一篇〕
[19] pubmed PMID:31524362〔點得到那一篇〕
[20] pubmed PMID:36281183〔點得到那一篇〕
[21] pubmed 37580314 pubmed:37580314 (J Clin Endocrinol Metab 2023; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
