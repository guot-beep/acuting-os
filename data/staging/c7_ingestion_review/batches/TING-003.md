# TING-003

REVIEW_ONLY。Production Authorization = NOT_GRANTED。29 個審核單位(41 條)、14 張卡;負責:Ting。
改前 = main `8396f9d1`。只列變動的句子。這份清單不是核准;核准要逐條登記,條目編號與內容版本在 `review_units.json` 同名單位的 `items`。

同一張卡不在這批、卡在別人手上的單位(安全內容請一起裁,不要只核准半張卡):
- cond.common_cold::western_context:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.hpa_dysregulation::summary:要 SOL 與臨床安全審
- cond.essential_tremor::red_flags:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.insulin_resistance::red_flags:要 SOL 與臨床安全審
- cond.chronic_cough::western_context:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.common_cold::acupuncture_scope:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.crps::acupuncture_scope:要 SOL 與臨床安全審
- cond.de_quervain::acupuncture_scope:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.duodenitis::acupuncture_scope:要 SOL 與臨床安全審
- cond.edema_fluid::acupuncture_scope:要 SOL 與臨床安全審
- cond.epididymitis::acupuncture_scope:要 SOL 與臨床安全審
- cond.hpa_dysregulation::acupuncture_scope:要 SOL 與臨床安全審
- cond.hpa_dysregulation::western_context:要 SOL 與臨床安全審
- cond.interstitial_cystitis::acupuncture_scope:要 SOL 與臨床安全審
- cond.learning_disorder::acupuncture_scope:要 SOL 與臨床安全審
- cond.lymphadenopathy::acupuncture_scope:要 SOL 與臨床安全審
- cond.chronic_cough::acupuncture_scope:引擎退件,要重交
- cond.chronic_cough::risk_factors:引擎退件,要重交
- cond.chronic_cough::summary:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.chronic_sinusitis::acupuncture_scope:引擎退件,要重交
- cond.chronic_sinusitis::risk_factors:引擎退件,要重交
- cond.chronic_sinusitis::summary:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.chronic_sinusitis::western_context:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.common_cold::risk_factors:引擎退件,要重交
- cond.common_cold::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.common_cold::summary:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.de_quervain::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.de_quervain::risk_factors:引擎退件,要重交
- cond.de_quervain::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.duodenitis::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.duodenitis::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.edema_fluid::risk_factors:引擎退件,要重交
- cond.essential_tremor::acupuncture_scope:引擎退件,要重交
- cond.essential_tremor::risk_factors:引擎退件,要重交
- cond.essential_tremor::summary:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.essential_tremor::western_context:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.hpa_dysregulation::risk_factors:引擎退件,要重交
- cond.interstitial_cystitis::risk_factors:引擎退件,要重交

### 1. cond.chronic_cough · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13)
  - 改前 (空)
  - 改後 + sym.cough
  - 改後 + sym.wheezing
  - 改後 + sym.shortness_of_breath
- 出處:[1]

### 2. cond.chronic_sinusitis · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13)
  - 改前 (空)
  - 改後 + sym.nasal_congestion
  - 改後 + sym.headache
- 出處:[2]

### 3. cond.common_cold · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(deepen,package13_batch2) 不變 1 句
  - 改後 + sym.nasal_congestion
  - 改後 + sym.rhinorrhea
  - 改後 + sym.sneezing
  - 改後 + sym.sore_throat
  - 改後 + sym.cough
  - 改後 + sym.aversion_to_cold
  - 理由:Add verified canonical symptom linkages while preserving existing sign_symptom_ids.
- 出處:[3]

### 4. cond.crps · etiology
先處理:**要 Ting 核准**
- `etiology_en`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + Complex regional pain syndrome (Type I without confirmed major nerve lesion;
  - 改後 + Type II with confirmed peripheral nerve injury) typically triggered by distal limb fracture, surgery, or sprain.
  - 改後 + Pathophysiology combines aberrant post-traumatic neurogenic inflammation, microvascular endothelial dysfunction, sympathetic-afferent coupling, central dorsal-horn sensitization, and maladaptive somatosensory cortical reorganization.
- `etiology_zh`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + 複雜性局部疼痛症候群（第一型無明確主神經幹損傷；第二型伴明確周邊神經損傷），多由遠端肢體骨折、手術或扭傷誘發。
  - 改後 + 病理機轉結合異常神經源性發炎、微血管內皮失調、交感—感覺神經耦合、脊髓背角中樞敏化與大腦皮質重塑。
- 出處:[4]

### 5. cond.crps · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.wrist_hand_pain
  - 改後 + sym.ankle_foot_pain
  - 改後 + sym.edema
  - 改後 + sym.numbness
  - 改後 + sym.limb_stiffness
- 出處:[4]

### 6. cond.crps · sources
先處理:**要 Ting 核准**
- `sources`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + PubMed PMID 38569195 (Ann Med 2024 Dec): A brief review of complex regional pain syndrome and current management. https://pubmed.ncbi.nlm.nih.gov/38569195/
- 出處:[4]

### 7. cond.de_quervain · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.wrist_hand_pain
  - 改後 + sym.joint_swelling
- 出處:[5]

### 8. cond.duodenitis · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + sym.epigastric_pain
  - 改後 + sym.nausea
  - 改後 + sym.abdominal_bloating
  - 改後 + sym.early_satiety
  - 改後 + sym.poor_appetite
- 出處:[6]

### 9. cond.edema_fluid · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(deepen,package13_batch3) 不變 1 句
  - 改後 + sym.leg_swelling
  - 改後 + sym.limb_heaviness
  - 改後 + sym.shortness_of_breath
  - 改後 + sym.orthopnea
  - 理由:Add verified canonical symptom linkages while preserving existing sign_symptom_ids.
- 出處:[7]

### 10. cond.edema_fluid · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package13_batch3) 不變 1 句
  - 改後 + PubMed PMID 36379502 (Am Fam Physician 2022 Nov): Peripheral Edema: Evaluation and Management in Primary Care. https://pubmed.ncbi.nlm.nih.gov/36379502/
  - 理由:Append live-verified PubMed clinical guideline/review citation while preserving existing sources.
- 出處:[7]

### 11. cond.edema_fluid · summary
先處理:**要 Ting 核准**
- `summary_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Excess interstitial fluid accumulation manifesting as pitting or non-pitting swelling (most often lower extremities), requiring systematic separation of acute unilateral causes (DVT, cellulitis) from bilateral systemic organ causes (heart failure, CKD/nephrotic syndrome, cirrhosis, venous insufficiency, medications).
- `summary_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 組織間隙液體過度積聚所致凹陷性或非凹陷性水腫（最常見於下肢），臨床首要區分急性單側病因（深層靜脈血栓 DVT、蜂窩性組織炎）與雙側系統性病因（心衰竭、慢性腎病／腎病症候群、肝硬化、靜脈不全與藥物）。
- 出處:[7]

### 12. cond.edema_fluid · western_context
先處理:**要 Ting 核准**
- `western_context_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Diagnosis & workup per 2022 Am Fam Physician Peripheral Edema Review: FIRST assess acuteness (<72h) and laterality — acute unilateral leg edema mandates Wells score + D-dimer / venous duplex ultrasound to exclude DVT!
  - 改後 + Bilateral chronic edema workup: check JVD, lung crackles, S3 gallop, hepatomegaly/ascites, Stemmer sign (lymphedema), and baseline labs (BMP/creatinine, LFTs/albumin, urinalysis/protein-to-creatinine ratio, BNP/NT-proBNP, TSH, CBC;
  - 改後 + echocardiogram if cardiac;
  - 改後 + venous duplex if venous;
  - 改後 + OSA screen if pulmonary hypertension!
  - 改後 + ).
  - 改後 + ALWAYS audit edema-inducing medications: dihydropyridine CCBs (amlodipine/nifedipine!
  - 改後 + ), NSAIDs, thiazolidinediones (pioglitazone), corticosteroids, gabapentin/pregabalin, and vasodilators.
- `western_context_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 依 2022 Am Fam Physician 周邊水腫指引：首要區分急性單側（<72 小時必以 Wells 評分與靜脈超音波排除 DVT！）與雙側慢性水腫。
  - 改後 + 雙側檢查涵蓋頸靜脈怒張、肺囉音、腹水、Stemmer 徵象（淋巴水腫），檢驗包含腎功能、肝功能白蛋白、尿蛋白比值、BNP、TSH 及心臟超音波。
  - 改後 + 必查致水腫藥物：鈣離子阻斷劑（amlodipine！）、NSAIDs、類固醇、pioglitazone 與 gabapentin／pregabalin。
- 中英差異(package13_batch3,只看這次交的內容):數字不同:只在中文 72 hour;只在英文 3 g
- 出處:[7]

### 13. cond.epididymitis · etiology
先處理:**要 Ting 核准**
- `etiology_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Acute (<6 weeks) or chronic inflammation/infection of the epididymis behind the testis, most commonly caused by retrograde bacterial ascent via the ejaculatory duct/vas deferens: Chlamydia trachomatis or Neisseria gonorrhoeae in sexually active men <35 years, enteric Gram-negative bacilli (E.
  - 改後 + coli) in men >35 or with BPH/catheterization/urologic procedures, or non-infectious drug-induced (amiodarone!
  - 改後 + ).
- `etiology_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 副睪急慢性發炎或感染，最常由細菌經輸精管逆行感染所致：35 歲以下性活躍男性以披衣菌與淋病雙球菌為主；35 歲以上或合併 BPH／導尿者以大腸桿菌等腸道菌為主；另有罕見藥物誘發（如胺碘酮 amiodarone）。
- 中英差異(package13_batch3,只看這次交的內容):數字不同:只在中文 無;只在英文 6 week
- 出處:[8]

### 14. cond.epididymitis · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + sym.dysuria
  - 改後 + sym.urinary_frequency
  - 改後 + sym.fever
  - 改後 + sym.abdominal_pain
- 出處:[8]

### 15. cond.epididymitis · sources
先處理:**要 Ting 核准**
- `sources`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + PubMed PMID 27929243 (Am Fam Physician 2016 Nov 1): Epididymitis: An Overview. https://pubmed.ncbi.nlm.nih.gov/27929243/
- 出處:[8]

### 16. cond.essential_tremor · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13)
  - 改前 (空)
  - 改後 + sym.tremor
  - 另一條分支 `codex/condition-safety-b1`:內容相同
- 出處:[9]

### 17. cond.hpa_dysregulation · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + sym.fatigue
  - 改後 + sym.dizziness
  - 改後 + sym.weakness
  - 改後 + sym.weight_loss
  - 改後 + sym.insomnia
- 出處:[10]

### 18. cond.hpa_dysregulation · sources
先處理:**要 Ting 核准**
- `sources`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + PubMed PMID 40522647 (JAMA 2025 Aug 26): Adrenal Insufficiency in Adults: A Review. https://pubmed.ncbi.nlm.nih.gov/40522647/
- 出處:[10]

### 19. cond.insulin_resistance · related_patterns
先處理:**要 Ting 核准**
- `related_patterns`(fill,package13)
  - 改前 (空)
  - 改後 + pattern.spleen_qi_deficiency
  - 改後 + pattern.phlegm_damp
  - 改後 + pattern.qi_yin_deficiency
- 出處:[11]

### 20. cond.interstitial_cystitis · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.urinary_urgency
  - 改後 + sym.urinary_frequency
  - 改後 + sym.nocturia
  - 改後 + sym.dysuria
  - 改後 + sym.abdominal_pain
- 出處:[12]

### 21. cond.interstitial_cystitis · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package13_batch2) 不變 1 句
  - 改後 + PubMed PMID 35536143 (J Urol 2022 Jul): Diagnosis and Treatment of Interstitial Cystitis/Bladder Pain Syndrome. https://pubmed.ncbi.nlm.nih.gov/35536143/
  - 理由:Append live-verified PubMed guideline/review citation while preserving existing sources.
- 出處:[12]

### 22. cond.interstitial_cystitis · summary
先處理:**要 Ting 核准**
- `summary_en`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + Chronic pelvic pain condition (bladder pain syndrome, IC/BPS) characterized by >=6 weeks of unpleasant bladder-perceived pain, pressure, or discomfort linked to urinary urgency/frequency in the absence of urinary tract infection or other identifiable bladder pathology.
- `summary_zh`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + 慢性骨盆疼痛症候群（間質性膀胱炎／膀胱疼痛症候群 IC/BPS），特徵為持續 >=6 週與膀胱相關之疼痛、壓迫或不適伴隨頻尿尿急，且已排除泌尿道感染及其他明確膀胱器質病變。
- 出處:[12]

### 23. cond.interstitial_cystitis · western_context
先處理:**要 Ting 核准**
- `western_context_en`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + Diagnosis & workup per 2022 AUA IC/BPS Guideline: clinical diagnosis of exclusion requiring detailed history, voiding diary, pelvic floor musculoskeletal exam (high prevalence of pelvic floor myofascial tenderness!
  - 改後 + ), urinalysis and urine culture (exclude UTI), and post-void residual;
  - 改後 + cystoscopy is NOT required for routine uncomplicated cases UNLESS Hunner lesions, hematuria, bladder malignancy (smokers/age >50), or unclear diagnosis is suspected.
  - 改後 + Differentials: recurrent UTI, overactive bladder, bladder cancer/carcinoma in situ, endometriosis, chronic prostatitis/CPPS, urolithiasis, pelvic floor dysfunction.
  - 改後 + Multimodal management: behavioral/dietary trigger identification, specialized pelvic floor physical therapy (Class A — AVOID Kegel strengthening exercises when hypertonic pelvic floor is present!
  - 改後 + ), oral agents (amitriptyline, hydroxyzine, cimetidine;
  - 改後 + note pentosan polysulfate carries pigmentary maculopathy retinal risk!
  - 改後 + ), intravesical instillations, and cystoscopic fulguration if Hunner lesions exist.
- `western_context_zh`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + 依 2022 美國泌尿科學會（AUA）指引：屬排除性臨床診斷，須完成排尿日記、骨盆底肌張力評估（常合併骨盆底肌高張力壓痛！）、尿液常規與培養排除感染及餘尿評估；若伴血尿、吸菸史或疑似 Hunner 潰瘍須行膀胱鏡排除膀胱癌。
  - 改後 + 治療採多模式整合：辨識飲食誘因、骨盆底物理放鬆治療（骨盆底高張力者避免凱格爾收縮訓練！）、口服藥物（如阿米替林、羥嗪；注意 pentosan polysulfate 具色素性黃斑病變視網膜風險！）及膀胱灌注等。
- 出處:[12]

### 24. cond.learning_disorder · etiology
先處理:**要 Ting 核准**
- `etiology_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Neurodevelopmental disorder (DSM-5 Specific Learning Disorder affecting reading/dyslexia, written expression, or mathematics/dyscalculia) arising from heritable neurobiological differences in phonological processing, orthographic decoding, working memory, and executive-function neural networks — NOT caused by intellectual disability, poor motivation, or uncorrected vision/hearing deficits (which must be ruled out first).
- `etiology_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 神經發展障礙（DSM-5 特定學習障礙，涵蓋閱讀障礙、書寫障礙或數學障礙），源於遺傳性大腦語音處理、文字解碼、工作記憶與執行功能神經迴路差異，並非智力障礙或學習態度不佳（評估前必先排除視力與聽力缺損）。
- 出處:[13]

### 25. cond.learning_disorder · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + sym.poor_concentration
  - 改後 + sym.anxiety
  - 改後 + sym.fatigue
  - 改後 + sym.poor_memory
- 出處:[13]

### 26. cond.learning_disorder · sources
先處理:**要 Ting 核准**
- `sources`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + PubMed PMID 39424962 (Nat Hum Behav 2024 Dec): Executive function in children with neurodevelopmental conditions: a systematic review and meta-analysis. https://pubmed.ncbi.nlm.nih.gov/39424962/
- 出處:[13]

### 27. cond.lymphadenopathy · etiology
先處理:**要 Ting 核准**
- `etiology_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Abnormal enlargement (>1 cm;
  - 改後 + >1.5 cm inguinal;
  - 改後 + ANY palpable supraclavicular or epitrochlear node!
  - 改後 + ) or altered consistency of lymph nodes caused by reactive immune hyperplasia (viral/bacterial/mycobacterial/fungal infections), autoimmune disease (SLE, RA, Sjögren, sarcoidosis), medications (phenytoin, allopurinol, carbamazepine), or primary/metastatic malignancy (lymphoma, leukemia, solid-tumor metastasis).
- `etiology_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 淋巴結異常腫大（一般 >1 cm、鼠蹊部 >1.5 cm，或任何可觸及之鎖骨上／滑車上淋巴結）或質地異常，成因涵蓋感染反應性增生（病毒、細菌、結核、黴菌）、自體免疫（狼瘡、乾燥症、類肉瘤病）、藥物反應（phenytoin、allopurinol 等）以及血液或轉移性惡性腫瘤（淋巴瘤、白血病、實體癌轉移）。
- 出處:[14]

### 28. cond.lymphadenopathy · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + sym.lymphadenopathy
  - 改後 + sym.fever
  - 改後 + sym.night_sweats
  - 改後 + sym.weight_loss
  - 改後 + sym.fatigue
- 出處:[14]

### 29. cond.lymphadenopathy · sources
先處理:**要 Ting 核准**
- `sources`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + PubMed PMID 40961306 (Am Fam Physician 2025 Sep): Lymphadenopathy: Evaluation and Differential Diagnosis. https://pubmed.ncbi.nlm.nih.gov/40961306/
- 出處:[14]

## 出處

[1] pubmed 31515408 pubmed:31515408 (Eur Respir J 2020; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[2] pubmed 33236525 pubmed:33236525 (Int Forum Allergy Rhinol 2021; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[3] pubmed PMID:32495003〔點得到那一篇〕
[4] pubmed PMID:38569195〔點得到那一篇〕
[5] pubmed PMID:37252462〔點得到那一篇〕
[6] pubmed PMID:38885678〔點得到那一篇〕
[7] pubmed PMID:36379502〔點得到那一篇〕
[8] pubmed PMID:27929243〔點得到那一篇〕
[9] pubmed 29193359 pubmed:29193359 (Mov Disord 2018; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[10] pubmed PMID:40522647〔點得到那一篇〕
[11] pubmed 35054972 pubmed:35054972 (Int J Mol Sci 2022; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[12] pubmed PMID:35536143〔點得到那一篇〕
[13] pubmed PMID:39424962〔點得到那一篇〕
[14] pubmed PMID:40961306〔點得到那一篇〕
