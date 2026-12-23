# TING-001

REVIEW_ONLY。Production Authorization = NOT_GRANTED。29 個審核單位(41 條)、14 張卡;負責:Ting。
改前 = main `8396f9d1`。只列變動的句子。這份清單不是核准;核准要逐條登記,條目編號與內容版本在 `review_units.json` 同名單位的 `items`。

同一張卡不在這批、卡在別人手上的單位(安全內容請一起裁,不要只核准半張卡):
- cond.postherpetic_neuralgia::red_flags:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.alcohol_use::acupuncture_scope:要 SOL 與臨床安全審
- cond.alcohol_use::summary:要 SOL 與臨床安全審
- cond.alcohol_use::western_context:要 SOL 與臨床安全審
- cond.alopecia::acupuncture_scope:要 SOL 與臨床安全審
- cond.bph::western_context:要 SOL 與臨床安全審
- cond.cad::acupuncture_scope:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.chronic_fatigue::acupuncture_scope:要 SOL 與臨床安全審
- cond.cluster_headache::acupuncture_scope:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.crohn_disease::acupuncture_scope:要 SOL 與臨床安全審
- cond.crohn_disease::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.dyslipidemia::acupuncture_scope:要 SOL 與臨床安全審
- cond.dyslipidemia::summary:要 SOL 與臨床安全審
- cond.dyslipidemia::western_context:要 SOL 與臨床安全審
- cond.erectile_dysfunction::western_context:要 SOL 與臨床安全審
- cond.h_pylori_infection::acupuncture_scope:引擎退件,要重交
- cond.hiatal_hernia::acupuncture_scope:要 SOL 與臨床安全審
- cond.obesity::acupuncture_scope:要 SOL 與臨床安全審
- cond.alcohol_use::risk_factors:引擎退件,要重交
- cond.alopecia::risk_factors:引擎退件,要重交
- cond.bph::risk_factors:引擎退件,要重交
- cond.cad::risk_factors:引擎退件,要重交
- cond.cad::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.cad::summary:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.cad::western_context:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.chronic_fatigue::risk_factors:引擎退件,要重交
- cond.cluster_headache::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.cluster_headache::risk_factors:引擎退件,要重交
- cond.cluster_headache::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.copd::acupuncture_scope:引擎退件,要重交
- cond.copd::risk_factors:引擎退件,要重交
- cond.copd::summary:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.copd::western_context:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.crohn_disease::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.dyslipidemia::risk_factors:引擎退件,要重交
- cond.h_pylori_infection::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.h_pylori_infection::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.hiatal_hernia::etiology:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.hiatal_hernia::sources:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.obesity::risk_factors:引擎退件,要重交
- cond.postherpetic_neuralgia::acupuncture_scope:引擎退件,要重交
- cond.postherpetic_neuralgia::risk_factors:引擎退件,要重交
- cond.postherpetic_neuralgia::summary:另一條未併分支對同一欄有不同內容,先定用哪一份
- cond.postherpetic_neuralgia::western_context:另一條未併分支對同一欄有不同內容,先定用哪一份

### 1. cond.alcohol_use · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + sym.tremor
  - 改後 + sym.insomnia
  - 改後 + sym.anxiety
  - 改後 + sym.nausea
  - 改後 + sym.jaundice
- 出處:[1]

### 2. cond.alcohol_use · sources
先處理:**要 Ting 核准**
- `sources`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + PubMed PMID 37934220 (JAMA 2023 Nov 7): Pharmacotherapy for Alcohol Use Disorder: A Systematic Review and Meta-Analysis. https://pubmed.ncbi.nlm.nih.gov/37934220/
- 出處:[1]

### 3. cond.alopecia · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package13_batch3) 不變 1 句
  - 改後 + PubMed PMID 38169088 (J Eur Acad Dermatol Venereol 2024 Apr): European expert consensus statement on the systemic treatment of alopecia areata. https://pubmed.ncbi.nlm.nih.gov/38169088/
  - 理由:Append live-verified PubMed clinical guideline/review citation while preserving existing sources.
- 出處:[2]

### 4. cond.alopecia · summary
先處理:**要 Ting 核准**
- `summary_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Non-scarring, autoimmune hair loss disorder (alopecia areata) characterized by well-demarcated smooth round/oval alopecic patches (or totalis/universalis) caused by collapse of hair-follicle immune privilege and CD8+ T-cell attack on anagen bulbs.
- `summary_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 非瘢痕性自體免疫落髮疾患（斑禿／圓禿），特徵為邊界清楚之圓形或橢圓形光滑掉髮區（重則全頭禿／全身禿），由毛囊免疫豁免崩潰與 CD8+ T 細胞攻擊生長期毛球所致。
- 出處:[2]

### 5. cond.alopecia · western_context
先處理:**要 Ting 核准**
- `western_context_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Diagnosis & workup per 2024 European Expert Consensus: clinical/trichoscopic diagnosis showing exclamation-mark hairs, yellow dots, black dots, and intact follicular ostia (non-scarring).
  - 改後 + Key differentials: tinea capitis (scaling/broken hairs/cervical lymphadenopathy — fungal KOH/culture required, especially in children!
  - 改後 + ), trichotillomania, secondary syphilis ("moth-eaten" alopecia — RPR/treponemal test if risk!
  - 改後 + ), telogen effluvium, androgenetic alopecia, and scarring alopecias (lupus/lichen planopilaris — permanent loss if untreated!
  - 改後 + ).
  - 改後 + Screen associated autoimmune thyroid disease (TSH/TPO Ab) and iron/ferritin/vitamin D.
  - 改後 + Management: intralesional triamcinolone injections (first-line for limited patches), high-potency topical steroids, topical minoxidil, and FDA-approved oral JAK inhibitors (baricitinib, ritlecitinib, deuruxolitinib) for severe AA.
- `western_context_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 依 2024 歐洲專家共識：臨床與皮膚鏡可見驚嘆號毛、黃點、黑點且毛囊口完整（非瘢痕性）。
  - 改後 + 核心鑑別包含頭癬（脫屑斷髮必查黴菌）、拔毛癖、二期梅毒蟲蝕樣落髮、休止期落髮及瘢痕性禿髮（紅斑狼瘡／扁平苔癬——延誤將永久禿髮！）。
  - 改後 + 常規篩查甲狀腺自體免疫（TSH）、鐵蛋白與維生素 D。
  - 改後 + 西醫一線為病灶內類固醇注射，重度斑禿可用 FDA 核准口服 JAK 抑制劑。
- 出處:[2]

### 6. cond.bph · etiology
先處理:**要 Ting 核准**
- `etiology_en`(deepen,package13_batch2)
  - 改前 − Age-related hormonal, inflammatory and stromal/epithelial growth changes contribute.
  - 改後 + Age-dependent androgenic (DHT-mediated) and stromal-epithelial paracrine proliferation in the prostatic transition zone, compounded by metabolic syndrome, chronic prostatic inflammation, and increased alpha-1A adrenergic tone in the prostatic urethra and bladder neck.
  - 理由:Expand thin canonical etiology_en (~84 chars) with complete BPH etiologic drivers per AUA Guideline.
- `etiology_zh`(deepen,package13_batch2)
  - 改前 − 西醫病因病機：二氫睪固酮（DHT）刺激攝護腺內的生長因子，引起腺體增生（hyperplasia），腺體體積隨之增大；症狀多於五十歲以後開始出現。
  - 改前 − 中醫方面，本病按虛實辨證：實證包括下焦濕熱、肝氣鬱結與下焦血瘀；虛證包括腎陰虛、腎陽虛、脾氣虛（下陷）與脾陽虛。
  - 改後 + 核心病因源自中老年男性年齡相關雄性素調控變化（睪固酮經 5-alpha 還原酶轉化為二氫睪固酮 DHT 刺激移行區間質與上皮增生），並受代謝症候群、腹部肥胖、慢性攝護腺微發炎、家族遺傳傾向，以及攝護腺尿道與膀胱頸甲型 1A 腎上腺素平滑肌張力升高共同促成。
  - 理由:Expand thin canonical etiology_zh with paired bilingual BPH etiologic drivers per AUA Guideline.
- 出處:[3]

### 7. cond.bph · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(deepen,package13_batch2) 不變 2 句
  - 改後 + sym.urinary_frequency
  - 改後 + sym.nocturia
  - 理由:Add verified canonical symptom linkages while preserving existing sign_symptom_ids.
- 出處:[3]

### 8. cond.bph · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package13_batch2) 不變 1 句
  - 改後 + PubMed PMID 34384237 (J Urol 2021 Oct): Management of Lower Urinary Tract Symptoms Attributed to Benign Prostatic Hyperplasia: AUA GUIDELINE PART I-Initial Work-up and Medical Management. https://pubmed.ncbi.nlm.nih.gov/34384237/
  - 理由:Append live-verified PubMed guideline/review citation while preserving existing sources.
- 出處:[3]

### 9. cond.bph · summary
先處理:**要 Ting 核准**
- `summary_en`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + Non-malignant histological hyperplasia of stromal and epithelial cells in the prostatic transition zone causing progressive bladder outlet obstruction and lower urinary tract symptoms (LUTS: weak stream, hesitancy, incomplete emptying, frequency, urgency, nocturia) in aging men.
- `summary_zh`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + 中老年男性攝護腺移行區基質與上皮細胞良性增生，造成漸進性膀胱出口阻塞與下泌尿道症狀（尿流細弱、排尿躊躇、殘尿感、頻尿、尿急與夜尿）。
- 出處:[3]

### 10. cond.bph · western_pathology
先處理:**要 Ting 核准**
- `western_pathology_en`(deepen,package13_batch2)
  - 改前 − Prostate enlargement and smooth-muscle tone increase urethral resistance and can impair bladder emptying.
  - 改後 + Benign stromal and epithelial proliferation within the periurethral transition zone of the prostate, driven by dihydrotestosterone (DHT via 5-alpha-reductase) and age-related hormonal/growth-factor remodeling, produces both static mechanical urethral compression and dynamic alpha-1-adrenergic smooth-muscle tone elevation, leading to progressive detrusor hypertrophy and lower urinary tract symptoms.
  - 理由:Expand thin canonical western_pathology_en (~105 chars) with DHT/static-dynamic mechanism per AUA BPH Guideline.
- `western_pathology_zh`(deepen,package13_batch2)
  - 改前 − 攝護腺為一核桃大小的腺體，位於膀胱與陰莖之間，其分泌的腺液可滋養並保護精子。
  - 改前 − 良性攝護腺增生（BPH，又稱良性攝護腺肥大）即攝護腺腺體增大；其病理機轉為 DHT 刺激攝護腺內的生長因子，導致腺體增生、體積增大。
  - 改前 − 病情嚴重時可導致膀胱無力、尿液逆流引起膀胱或腎臟感染、尿流完全阻塞，甚至腎衰竭。
  - 改後 + 良性攝護腺增生源於尿道周圍移行區間質與腺體上皮細胞在二氫睪固酮（DHT，經 5-alpha 還原酶轉化）與年齡相關生長因子調控下持續非惡性增生。
  - 改後 + 病理上同時造成「靜態機械性尿道壓迫」與「動態甲型腎上腺素受體介導之平滑肌張力升高」，使膀胱出口阻力上升、逼尿肌代償性肥厚與不穩定，臨床表現排尿躊躇、尿流變細、殘尿感、頻尿、尿急與夜尿，嚴重時可導致急性尿滯留或阻塞性腎病變。
  - 理由:Expand thin canonical western_pathology_zh with paired bilingual BPH pathophysiology per AUA Guideline.
- 出處:[3]

### 11. cond.cad · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.chest_pain
  - 改後 + sym.chest_tightness
  - 改後 + sym.shortness_of_breath
  - 改後 + sym.palpitations
  - 改後 + sym.fatigue
  - 改後 + sym.cold_sweating
- 出處:[4]

### 12. cond.chronic_fatigue · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + sym.fatigue
  - 改後 + sym.poor_concentration
  - 改後 + sym.insomnia
  - 改後 + sym.dizziness
  - 改後 + sym.weakness
- 出處:[5]

### 13. cond.chronic_fatigue · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package13_batch3) 不變 1 句
  - 改後 + PubMed PMID 34454716 (Mayo Clin Proc 2021 Nov): Myalgic Encephalomyelitis/Chronic Fatigue Syndrome: Essentials of Diagnosis and Management. https://pubmed.ncbi.nlm.nih.gov/34454716/
  - 理由:Append live-verified PubMed clinical guideline/review citation while preserving existing sources.
- 出處:[5]

### 14. cond.chronic_fatigue · summary
先處理:**要 Ting 核准**
- `summary_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Myalgic encephalomyelitis / chronic fatigue syndrome (ME/CFS): complex multisystem neuroimmune illness defined by >=6 months of substantial functional impairment, hallmark post-exertional malaise (PEM), unrefreshing sleep, and cognitive impairment ("brain fog") and/or orthostatic intolerance (POTS).
- `summary_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 肌痛性腦脊髓炎／慢性疲勞症候群（ME/CFS）：複雜多系統神經免疫疾病，核心診斷包含持續 >=6 個月顯著功能受限、標誌性「勞力後不適崩潰（PEM）」、無恢復感睡眠，以及認知障礙（腦霧）與／或姿勢性不耐。
- 出處:[5]

### 15. cond.chronic_fatigue · western_context
先處理:**要 Ting 核准**
- `western_context_en`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + Diagnosis & workup (NAM/IOM 2015 criteria;
  - 改後 + Mayo Clin Proc 2021): positive clinical diagnosis anchored by PEM (delayed 12–48h symptom crash after minor physical/cognitive exertion) AFTER excluding treatable fatigue mimics (CBC/ferritin, CMP, TSH, HbA1c, vitamin B12/D, celiac, ESR/CRP, sleep apnea, heart failure, autoimmune disease, malignancy, depression).
  - 改後 + CRITICAL MANAGEMENT UPDATE: Graded Exercise Therapy (GET) pushing past energy thresholds is NO LONGER RECOMMENDED because it triggers severe PEM crashes!
  - 改後 + Core management is energy-envelope pacing, targeted symptom control (orthostatic hydration/electrolytes/fludrocortisone/midodrine, sleep, neuropathic pain), and multidisciplinary support.
- `western_context_zh`(fill,package13_batch3)
  - 改前 (空)
  - 改後 + 依 NAM/IOM 準則與 Mayo Clin Proc 2021 臨床綜述：在排除貧血、甲狀腺低下、糖尿病、睡眠呼吸中止、自體免疫疾病與惡性腫瘤後，以勞力後延遲 12–48 小時惡化（PEM）為核心特徵建立診斷。
  - 改後 + 重大治療更新：強迫突破體力上限之「分級遞增運動療法（GET）」已不再建議，因會誘發嚴重 PEM 崩潰！處置以能量配額步調管理（pacing）與針對性症狀支持（姿勢性低血壓、睡眠、疼痛）為基石。
- 中英差異(package13_batch3,只看這次交的內容):數字不同:只在中文 48 hour;只在英文 無
- 出處:[5]

### 16. cond.cluster_headache · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(deepen,package13_batch2) 不變 1 句
  - 改後 + sym.eye_pain
  - 改後 + sym.red_eyes
  - 改後 + sym.excessive_tearing
  - 改後 + sym.nasal_congestion
  - 改後 + sym.restlessness
  - 理由:Add verified canonical symptom linkages while preserving existing sign_symptom_ids.
- 出處:[6]

### 17. cond.copd · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13)
  - 改前 (空)
  - 改後 + sym.shortness_of_breath
  - 改後 + sym.cough
  - 改後 + sym.wheezing
- 出處:[7]

### 18. cond.crohn_disease · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.abdominal_pain
  - 改後 + sym.diarrhea
  - 改後 + sym.weight_loss
  - 改後 + sym.fatigue
  - 改後 + sym.bloody_stool
  - 改後 + sym.fever
  - 改後 + sym.mouth_ulcers
- 出處:[8]

### 19. cond.dyslipidemia · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package13_batch2) 不變 1 句
  - 改後 + PubMed PMID 41824590 (J Am Coll Cardiol 2026 May 19): 2026 ACC/AHA/AACVPR/ABC/ACPM/ADA/AGS/APhA/ASPC/NLA/PCNA Guideline on the Management of Dyslipidemia: A Report of the American College of Cardiology/American Heart Association Joint Committee on Clinical Practice Guidelines. https://pubmed.ncbi.nlm.nih.gov/41824590/
  - 理由:Append live-verified PubMed guideline/review citation while preserving existing sources.
- 出處:[9]

### 20. cond.erectile_dysfunction · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.erectile_dysfunction
  - 改後 + sym.low_libido
  - 改後 + sym.fatigue
  - 改後 + sym.anxiety
- 出處:[10]

### 21. cond.erectile_dysfunction · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package13_batch2) 不變 1 句
  - 改後 + PubMed PMID 29746858 (J Urol 2018 Sep): Erectile Dysfunction: AUA Guideline. https://pubmed.ncbi.nlm.nih.gov/29746858/
  - 理由:Append live-verified PubMed guideline/review citation while preserving existing sources.
- 出處:[10]

### 22. cond.erectile_dysfunction · summary
先處理:**要 Ting 核准**
- `summary_en`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + Persistent inability to attain or maintain a penile erection sufficient for satisfactory sexual performance, most commonly reflecting systemic endothelial/vascular dysfunction (an early sentinel marker of cardiovascular disease!
  - 改後 + ), neurogenic injury, endocrine deficiency, medication effects, or psychogenic factors.
- `summary_zh`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + 持續無法達到或維持足以進行滿意性行為之陰莖勃起，最常見反映全身血管內皮功能障礙（常為冠心病之早期哨兵警訊！），亦可能源於神經損傷、內分泌低下、藥物副作用或心理因素。
- 出處:[10]

### 23. cond.h_pylori_infection · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.epigastric_pain
  - 改後 + sym.nausea
  - 改後 + sym.abdominal_bloating
  - 改後 + sym.early_satiety
  - 改後 + sym.belching
  - 改後 + sym.poor_appetite
- 出處:[11]

### 24. cond.hiatal_hernia · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.reflux
  - 改後 + sym.regurgitation
  - 改後 + sym.epigastric_pain
  - 改後 + sym.belching
  - 改後 + sym.early_satiety
  - 改後 + sym.dysphagia
- 出處:[12]

### 25. cond.obesity · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + sym.fatigue
  - 改後 + sym.limb_heaviness
  - 改後 + sym.knee_pain
  - 改後 + sym.shortness_of_breath
  - 改後 + sym.hypersomnia
- 出處:[13]

### 26. cond.obesity · sources
先處理:**要 Ting 核准**
- `sources`(deepen,package13_batch2) 不變 2 句
  - 改後 + PubMed PMID 40789597 (CMAJ 2025 Aug 10): Pharmacotherapy for obesity management in adults: 2025 clinical practice guideline update. https://pubmed.ncbi.nlm.nih.gov/40789597/
  - 理由:Append live-verified PubMed guideline/review citation while preserving existing sources.
- 出處:[13]

### 27. cond.obesity · summary
先處理:**要 Ting 核准**
- `summary_en`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + Chronic, relapsing, multifactorial neuroendocrine and metabolic disease characterized by excessive or dysfunctional adiposity that impairs cardiometabolic, biomechanical, hepatic, respiratory, and psychosocial health.
- `summary_zh`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + 慢性、易復發、多因子神經內分泌與代謝性疾病，特徵為過度或功能失調之脂肪堆積，損害心臟代謝、關節力學、肝臟、呼吸與心理健康。
- 出處:[13]

### 28. cond.obesity · western_context
先處理:**要 Ting 核准**
- `western_context_en`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + Diagnosis & workup per 2025 Adult Obesity Clinical Practice Guidelines: assess BMI (>=30 kg/m2, or >=27.5 in Asian ancestry populations for heightened risk) alongside waist circumference/waist-to-height ratio and Edmonton Obesity Staging System (EOSS) comorbidities (T2D, HTN, dyslipidemia, MASLD, OSA, knee OA, GERD, depression).
  - 改後 + Rule out secondary contributors (hypothyroidism, Cushing syndrome, PCOS, obesogenic medications).
  - 改後 + Comprehensive management: patient-centered non-stigmatizing behavioral nutrition and exercise therapy, obesity pharmacotherapy (GLP-1 / GIP-GLP-1 receptor agonists such as semaglutide or tirzepatide, phentermine-topiramate, naltrexone-bupropion, orlistat), and metabolic/bariatric surgery when criteria are met.
- `western_context_zh`(fill,package13_batch2)
  - 改前 (空)
  - 改後 + 依 2025 成人肥胖臨床實務指引：綜合評估 BMI（一般 >=30，亞裔族群 >=27.5 即屬高風險）、腹圍腰高比與肥胖相關共病（第二型糖尿病、高血壓、血脂異常、脂肪肝、睡眠呼吸中止、膝退化性關節炎與胃食道逆流），並排除甲狀腺低下、庫欣氏症與致胖藥物等次發原因。
  - 改後 + 整合治療涵蓋去污名化飲食與運動行為治療、減重藥物（GLP-1／雙重腸泌素受體促效劑等）及符合指徵之減重代謝手術。
- 中英差異(package13_batch2,只看這次交的內容):數字不同:只在中文 無;只在英文 30 kg
- 出處:[13]

### 29. cond.postherpetic_neuralgia · sign_symptom_ids
先處理:**要 Ting 核准**
- `sign_symptom_ids`(fill,package13)
  - 改前 (空)
  - 改後 + sym.numbness
  - 改後 + sym.rash
- 出處:[14]

## 出處

[1] pubmed PMID:37934220〔點得到那一篇〕
[2] pubmed PMID:38169088〔點得到那一篇〕
[3] pubmed PMID:34384237〔點得到那一篇〕
[4] pubmed PMID:37471501〔點得到那一篇〕
[5] pubmed PMID:34454716〔點得到那一篇〕
[6] pubmed PMID:37515405〔點得到那一篇〕
[7] pubmed 36858443 pubmed:36858443 (Eur Respir J 2023; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
[8] pubmed PMID:40701562〔點得到那一篇〕
[9] pubmed PMID:41824590〔點得到那一篇〕
[10] pubmed PMID:29746858〔點得到那一篇〕
[11] pubmed PMID:39626064〔點得到那一篇〕
[12] pubmed PMID:29451037〔點得到那一篇〕
[13] pubmed PMID:40789597〔點得到那一篇〕
[14] pubmed 38261232 pubmed:38261232 (Curr Pain Headache Rep 2024; verified via NCBI efetch XML 2026-12-16)〔點得到那一篇〕
