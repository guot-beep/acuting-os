SOL,這是第二份:P12 西藥新卡的來源缺口,29 張卡、36 條。這些卡還在待審分支,沒有上線。
版本:分支 claude/p12-atomic-staging-20261221 @ c06c1c59,data/staging/package12_atomic/p12_atomic_drugs.patch.json。每條說法都在該卡引用的 DailyMed 標籤裡找不到;「候選來源」是我找到、已確認內含該句的其他現行標籤。
Ting 定的原則:①引用來源不支持,不得維持已核實。②有其他可靠來源直接支持,可更換或補充。③找不到來源的非必要主張,可列刪除候選。④涉及重大禁忌、黑框、交互作用,不可只為消除缺口而刪除重要安全資訊。⑤必要時保留安全暫隱與待核實。
逐條裁定前,不核准整批 153 張卡。

每條一行,共 36 條,不要省略:
P12-1|裁定:SWAP_SOURCE 或 REVISE 或 DELETE 或 KEEP_HOLD|來源完整網址(SWAP、REVISE 必填;只用 DailyMed、FDA、NIH、CDC、學會指引)|理由一句|英文定稿|中文定稿
候選來源請自己打開核對;最後一行列出仍需 KEEP_HOLD 的編號。

### P12-1|drug.lithium|鋰鹽（碳酸鋰） Lithium
說法:嚴重虛弱列為禁忌
待審卡現況:warnings:「Toxicity risk rises with impaired renal function, volume depletion or dehydration, significant cardiovascular disease, and electrolyte changes, especially sodium and potassium (label §5).」/「腎功能不全、體液不足或脫水、顯著心血管疾病及電解質（尤其鈉、鉀）變化會升高鋰中毒風險（標籤 §5）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=266b92c5-867a-d024-e063-6394a90a3875
標籤最接近的文字:…tion of treatment. Increases risk of lithium toxicity. Educate patient to avoid dehydration. Monitor for lithium toxicity and metabolic acidosis. Discontinue lithium or treat with amiloride as a therapeutic agent ( 5.2 ). Hyponatremia: Symptoms are m…
候選來源:還沒找到
我的提案:KEEP_HOLD:保留為警告、不寫禁忌,請指定來源

### P12-2|drug.lithium|鋰鹽（碳酸鋰） Lithium
說法:「除住院每日監測血鋰外禁忌」
待審卡現況:(這句已不在卡上;問的是要不要補回)
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=266b92c5-867a-d024-e063-6394a90a3875
標籤最接近的文字:(標籤全文沒有相關字)
候選來源:還沒找到
我的提案:DELETE:條件式禁忌沒有出處

### P12-3|drug.sotalol|索他洛爾 Sotalol
說法:CrCl <40 mL/min 於心房顫動維持時禁用
待審卡現況:warnings:「Hospitalize for at least 3 days or until steady state when starting or restarting (label §2). Lengthen the dosing interval at CrCl 59 mL/min or below, and individualize below 10 mL/min (label §2.5).」/「起始或重新用藥須住院至少 3 天或至血中濃度穩定（標籤 §2）；CrCl 59 mL/min 以下須拉長給藥間隔，< 10 mL/min 須個別調整（標籤 §2.5）。」 ; monitoring_requirements:「…seline and periodic QTc interval (ECG 2–4 hours post-dose during initiation/titration), serum potassium and magnesium (keep K+ >= 4 mEq/L), CrCl/renal function, heart rate and BP.」/「基準與定期心電圖 QTc（起始與調量期於服藥後 2–4 小時追蹤）、血清鉀與鎂（維持血鉀 >=4 mEq/L）、肌酸酐清除率、心率與血壓。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4f5902e1-9f9f-4c6b-817d-2efbb5e28061
標籤最接近的文字:…twice daily and placebo were compared in 253 patients. In patients with reduced creatinine clearance (40 to 60 mL/min) the same doses were given once daily. Patients were excluded for the following reasons: QT >450 msec; creatinine clearance <40 mL/m…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6674d53a-7137-4822-8841-4982f702a1b8 「creatinine clearance <40 mL/min」
我的提案:SWAP:改寫成標籤有的「CrCl <40 被排除在試驗外」或換 AF 專用標籤

### P12-4|drug.sotalol|索他洛爾 Sotalol
說法:竇性心搏過緩 <50 次/分
待審卡現況:contraindications:「Sinus bradycardia, sick sinus syndrome, or second- or third-degree AV block, unless a functioning pacemaker is present.」/「竇性心搏過緩、病竇症候群，或二度／三度房室傳導阻滯（裝有功能正常之心律調節器者除外）。」 ; warnings:「QT prolongation and torsades de pointes (risk rises sharply with hypokalemia, hypomagnesemia, bradycardia, renal impairment, and high doses).」/「QT 延長與尖端扭轉型心室頻脈（低血鉀、低血鎂、心搏過緩、腎功能不全及高劑量顯著升風險）。」 ; warnings:「Bradycardia, heart block, worsening heart failure, bronchospasm, and masking of acute hypoglycemia symptoms (tachycardia) in diabetes.」/「心搏過緩、傳導阻滯、心衰惡化、支氣管痙攣，並可能遮蔽糖尿病急性低血糖之心悸徵兆。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4f5902e1-9f9f-4c6b-817d-2efbb5e28061
標籤最接近的文字:…ride/Sotalol hydrochloride (AF) tablets are contraindicated in patients with: • Sinus bradycardia, sick sinus syndrome, second and third degree AV block, unless a functioning pacemaker is present • Congenital or acquired long QT syndromes • Cardiogen…
候選來源:還沒找到
我的提案:REVISE:留竇性心搏過緩禁忌,拿掉 50 這個界線

### P12-5|drug.sotalol|索他洛爾 Sotalol
說法:不同製劑不可互換(黑框)
待審卡現況:(這句已不在卡上;問的是要不要補回)
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4f5902e1-9f9f-4c6b-817d-2efbb5e28061
標籤最接近的文字:(標籤全文沒有相關字)
候選來源:還沒找到
我的提案:KEEP_HOLD:用藥安全提醒,不標黑框,請指定來源

### P12-6|drug.diazepam|地西泮（安定） Diazepam
說法:重症肌無力、重度呼吸功能不全、睡眠呼吸中止、重度肝功能不全
待審卡現況:warnings:「Myasthenia gravis, severe respiratory insufficiency, sleep apnea, and severe hepatic insufficiency: avoid unless a prescriber has reviewed the risk (not in the cited labe…」/「重症肌無力、重度呼吸功能不全、睡眠呼吸中止症及重度肝功能不全者，未經處方醫師評估應避免使用（引用的標籤沒有寫，來源待補）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2f799120-0d08-47cd-8183-a98f0267c845
標籤最接近的文字:…red). Tablets: 2 mg, 5 mg, 10 mg ( 3 ) 4 CONTRAINDICATIONS Diazepam tablets are contraindicated in patients with: Known hypersensitivity to diazepam or any of the excipients of diazepam tablets Acute narrow-angle glaucoma [see Warnings and Precaution…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=554baee5-b171-4452-a50a-41a0946f956c 「contraindicated in patients with myasthenia gravis, severe respiratory insufficiency, severe hepatic insufficiency, and sleep apnea syndrome」
我的提案:SWAP:Valium 標籤原文就列為禁忌,建議換來源並恢復為禁忌

### P12-7|drug.amphetamine|安非他命 Amphetamine
說法:未控制高血壓應避免
待審卡現況:warnings:「…EN DEATH / STROKE / MI in patients with structural cardiac abnormalities (screen personal/family sudden-death history & ECG if indicated!), hypertension & tachycardia, psychiatric psychosis/mania exacerbation, PERIPHERAL VASCULOPATHY / RAYNAUD PHENOMENON (digital ischemia/ulcers!), serotonin syndrome, pediatr…」/「濫用成癮過量（黑框！）、結構性心臟病猝死／中風／心肌梗塞風險（開藥前必篩心臟病與早發猝死家族史！）、血壓心跳升高、誘發躁症幻覺、周邊血管病變／雷諾現象（指端蒼白發紫甚至潰瘍！）、血清素症候群及兒童生長遲緩。」 ; warnings:「…ities, cardiomyopathy, serious cardiac arrhythmia, coronary artery disease, or other serious cardiac disease (label Warnings). Uncontrolled hypertension: avoid (not in the cited label; source needed).」/「已知結構性心臟異常、心肌病變、嚴重心律不整、冠心病或其他嚴重心臟疾病應避免使用（標籤警語）；未控制高血壓亦應避免（引用的標籤沒有寫，來源待補）。」 ; serious_adverse_effects:「Fatal overdose/addiction (boxed), sudden cardiac death/MI/stroke, severe hypertension, acute psychosis/mania, digital ischemia/Raynaud necrosis, serotonin syndrome.」/「過量死亡／成癮（黑框）、心因性猝死／中風／心肌梗塞、重度高血壓、急性精神病／躁症、雷諾指端缺血、血清素症候群。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8468623b-9584-43ef-ac16-fc15b060624c
標籤最接近的文字:…ocytoma or a history of pheochromocytoma. Serious reactions, including elevated blood pressure and tachyarrhythmia, have been reported in patients with pheochromocytoma or a history of pheochromocytoma who received a CNS stimulant. WARNINGS Abuse, Mi…
候選來源:還沒找到
我的提案:KEEP_HOLD:重大安全,請指定來源

### P12-8|drug.rizatriptan|利扎曲坦 Rizatriptan
說法:WPW 列為禁忌
待審卡現況:warnings:「Discontinue if arrhythmias occur (label §5.2). The sumatriptan label also contraindicates triptan use in Wolff-Parkinson-White syndrome; the cited rizatriptan label does not mention it.」/「發生心律不整應停藥（標籤 §5.2）。sumatriptan 標籤將預激症候群（WPW）列為禁忌；引用的 rizatriptan 標籤沒有提到。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=07e66554-bc85-4853-9f40-1249617630a9
標籤最接近的文字:…ardiac evaluation in patients with multiple cardiovascular risk factors ( 5.1 ) Arrhythmias: Discontinue dosing if occurs ( 5.2 ) Chest/throat/neck/jaw pain, tightness, pressure, or heaviness; Generally not associated with myocardial ischemia; Evalua…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8e36b946-cf2a-44d9-9ba7-4385cfe6b360 「Wolff-Parkinson-White Syndrome or arrhythmias associated with other cardiac accessory conduction pathway disorders」
我的提案:SWAP:同成分 RizaFilm 標籤列為禁忌,建議換來源

### P12-9|drug.clarithromycin|克拉黴素 Clarithromycin
說法:ticagrelor 列為禁忌
待審卡現況:warnings:「Ranolazine: contraindicated with strong CYP3A inhibitors such as clarithromycin (ranolazine label §4). Ticagrelor: avoid strong CYP3A inhibitors (Brilinta label, Drug Interactions).」/「雷諾嗪（ranolazine）：其標籤 §4 禁止與克拉黴素等強效 CYP3A 抑制劑併用。替格瑞洛（ticagrelor）：其標籤交互作用節建議避免與強效 CYP3A 抑制劑併用。」 ; drug_interactions:「MASSIVE CYP3A4 & P-gp INHIBITOR: CONTRAINDICATED with simvastatin/lovastatin, colchicine (CKD/liver), ergots; AVOID ticagrelor; SEVERE TOXICITY with calcium channel blockers (amlodipine/nifedipine -> acute hypotension/AKI!), DOACs (apixaban/rivaroxaban -> major bleeding!), warfarin (IN…」/「極強效 CYP3A4 與 P-gp 抑制劑：禁併辛伐他汀／洛伐他汀，肝腎功能不全者禁併秋水仙素；應避免併用替格瑞洛；併用鈣離子阻斷劑（氨氯地平）致嚴重低血壓與急性腎損；併用新型抗凝藥／華法林致大出血；大幅拉高他克莫司、地高辛與卡馬西平毒性！」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=dea5bd78-7f93-4bc4-a2e4-1b021f5fe098
標籤最接近的文字:…roergotamine) ( 4.6 ) Lurasidone ( 4.7 ) 4.1 Hypersensitivity Clarithromycin is contraindicated in patients with a known hypersensitivity to clarithromycin, erythromycin, or any of the macrolide antibacterial drugs [see Warnings and Precautions (5.1)…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=789606e3-9efa-440c-84f1-f1c56fcbf0cd 「Avoid use of strong inhibitors of CYP3A (e.g., ketoconazole, itraconazole, voriconazole, clarithromycin」
我的提案:REVISE:寫「避免併用」,來源用 ticagrelor 標籤 §7.1

### P12-10|drug.cefuroxime|頭孢呋辛 Cefuroxime
說法:與青黴素交叉過敏約 1–2%
待審卡現況:contraindications:「Known hypersensitivity (e.g., anaphylaxis) to cefuroxime or to other beta-lactam antibacterials, including penicillins and cephalosporins.」/「已知對頭孢呋辛或其他乙內醯胺類抗生素（含青黴素類、頭孢菌素類）過敏（如過敏性休克）者禁用。」 ; warnings:「Anaphylaxis / serious hypersensitivity (the label contraindicates cefuroxime after hypersensitivity to any beta-lactam, including penicillins; reported cross-reactivity with penicillins is low, ~1–2%, but any exception is the prescriber's decision, never after penicillin SJS/TEN/DRESS!), Clostridioi…」/「過敏性休克（標籤規定對任何乙內醯胺類〔含青黴素〕過敏者禁用；文獻報告與青黴素交叉過敏率低，約 1–2%，但是否例外由處方醫師決定，曾因青黴素發生 SJS／TEN／DRESS 者一律避免）、困難梭狀芽孢桿菌腹瀉、治療萊姆病首 24 小時可能出現 Jarisch-Herxheimer 反應（非過敏！），及 CrCl <30」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4d06a816-4e82-4327-950d-82ba83015227
標籤最接近的文字:…py with cefuroxime axetil, inquire about previous hypersensitivity reactions to penicillins, cephalosporins, or other allergens. If an allergic reaction occurs, discontinue cefuroxime axetil and institute appropriate therapy. 5.2 Clostridioides diffi…
候選來源:還沒找到
我的提案:REVISE:留「可能交叉過敏」,拿掉百分比

### P12-11|drug.hydralazine|肼屈嗪 Hydralazine
說法:英文「without beta-blocker protection」的但書
待審卡現況:drug_interactions:「…treme caution — severe hypotension), other antihypertensives/vasodilators (additive hypotension), NSAIDs (blunt antihypertensive efficacy), beta-blockers/diuretics (clinically paired to blunt reflex tachycardia/edema).」/「MAOIs（慎用防重度低血壓）、其他降壓／血管擴張劑（加乘低血壓）、NSAIDs（減弱降壓效果）；臨床常與乙型阻斷劑與利尿劑併用抵銷反射性心搏過速與水腫。」 ; indications:「Essential hypertension (typically adjunctive with beta-blocker + diuretic or in pregnancy-related hypertension); heart failure with reduced ejection fraction (HFrEF) in combination with isosorbide dinitrate.」/「原發性高血壓（多作為併用輔助或妊娠高血壓選項）；與 isosorbide dinitrate 併用治療射出分率降低之心衰竭（HFrEF）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2669b843-9337-78bb-e063-6394a90aba19
標籤最接近的文字:…ion, alone or as an adjunct. CONTRAINDICATIONS Hypersensitivity to hydrALAZINE; coronary artery disease; mitral valvular rheumatic heart disease. WARNINGS In a few patients hydrALAZINE may produce a clinical picture simulating systemic lupus erythema…
候選來源:還沒找到
我的提案:DELETE 但書:會讓人以為加 β 阻斷劑就能用;禁忌本身保留

### P12-12|drug.polyethylene_glycol|聚乙二醇 3350 Polyethylene Glycol 3350
說法:腸阻塞禁用
待審卡現況:warnings:「…/vomiting, rectal bleeding, or sudden unexplained change in bowel habits >2 weeks without medical evaluation (rule out colorectal cancer or obstruction!).」/「若伴不明原因劇烈腹痛、噁心嘔吐、血便或 50 歲以上排便習慣突變逾 2 週，不可僅自行服瀉藥而須先就醫排除腸阻塞或大腸癌！」 ; warnings:「Do not use with known or suspected bowel obstruction (not in the cited OTC label; source needed).」/「已知或疑似腸阻塞者不可使用（引用的成藥標籤沒有寫，來源待補）。」 ; serious_adverse_effects:「…ction/urticaria/anaphylaxis to PEG, dehydration/electrolyte imbalance with excessive diarrhea, perforation if taken during mechanical bowel obstruction.」/「罕見聚乙二醇過敏休克、過度水瀉脫水、機械性腸阻塞誤服致腸穿孔。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=48488531-5d04-4af6-e063-6294a90afe4b
標籤最接近的文字:…ve USE • relieves occasional constipation (irregularity) • generally produces a bowel movement in 1 to 3 days WARNINGS Allergy alert: Do not use if you are allergic to polyethylene glycol DO NOT USE if you have kidney disease, except under the advice…
候選來源:還沒找到
我的提案:KEEP_HOLD:重大安全,請指定來源(處方級 PEG 或學會指引)

### P12-13|drug.methotrexate|甲氨蝶呤（口服） Methotrexate (Oral Low-Dose / Antineoplastic)
說法:酗酒/慢性肝病、重度血球異常、免疫不全症候群列為禁忌
待審卡現況:warnings:「Alcoholism or chronic liver disease, preexisting severe blood dyscrasias, and immunodeficiency syndromes: avoid for non-neoplastic diseases unless a specialist has review…」/「酗酒或慢性肝病、既有重度血球異常、免疫不全症候群者，用於非腫瘤疾病時未經專科評估應避免（引用的標籤未列為禁忌，來源待補）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6f14ced9-c16b-905a-e053-2a91aa0a031e
標籤最接近的文字:…y, including fetal death. For non-neoplastic diseases, methotrexate tablets are contraindicated in pregnancy. For neoplastic diseases, advise females and males of reproductive potential to use effective contraception [see Contraindications (4) , Warn…
候選來源:還沒找到
我的提案:KEEP_HOLD:舊版標籤的內容,留為避免並請指定來源

### P12-14|drug.haloperidol|氟哌啶醇 Haloperidol
說法:路易氏體失智症
待審卡現況:warnings:「Dementia with Lewy bodies: avoid because of severe neuroleptic sensitivity (not in the cited label; source needed).」/「路易氏體失智症：因可能對抗精神病藥極度敏感，應避免使用（引用的標籤沒有寫，來源待補）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=26a590a4-bcbb-a9cd-e063-6394a90a2aac
標籤最接近的文字:…s from any cause and in individuals who are hypersensitive to this drug or have Parkinson’s disease. WARNINGS Increased Mortality in Elderly Patients with Dementia-Related Psychosis Elderly patients with dementia-related psychosis treated with antips…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e702b2f0-d464-41c3-977a-d37bb22c0ab0 「Dementia with Lewy Bodies」
我的提案:SWAP:現行 haloperidol 注射劑標籤已列為禁忌,建議換來源並恢復

### P12-15|drug.fluconazole|氟康唑 Fluconazole
說法:cisapride 禁忌
待審卡現況:contraindications:「Concomitant drugs that prolong the QT interval and are metabolized by CYP3A4, such as erythromycin, pimozide, and quinidine (torsades de pointes!).」/「禁止併用會延長 QT 間期且經 CYP3A4 代謝之藥物，如 erythromycin、pimozide、quinidine（TdP 風險！）。」 ; warnings:「QT PROLONGATION & TORSADES DE POINTES (directly and via CYP inhibition — caution with electrolyte abnormalities, structural heart disease, or other QT-prolonging drugs).」/「QT 延長與尖端扭轉型心室頻脈（TdP，兼具直接作用與代謝抑制交互作用）。」 ; serious_adverse_effects:「Torsades de pointes / QT prolongation, fatal hepatotoxicity/hepatic necrosis, SJS/TEN/DRESS, anaphylaxis, severe drug-interaction toxicities (warfarin bleed, rhabdomyolysis, hypoglycemia).」/「尖端扭轉型心室頻脈／QT 延長、致命性肝損傷、SJS／TEN／DRESS、過敏性休克、嚴重藥物交互作用中毒（warfarin 大出血、橫紋肌溶解、低血糖）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=126406ae-1fdc-df20-e063-6294a90a2718
標籤最接近的文字:…n inhibition of quinidine metabolism. Use of quinidine has been associated with QT prolongation and rare occurrences of torsade de pointes. Coadministration of fluconazole and quinidine is contraindicated. (See CONTRAINDICATIONS and PRECAUTIONS .) Or…
候選來源:還沒找到
我的提案:DELETE:cisapride 已撤市且標籤已移除;QT 交互作用保留

### P12-16|drug.nifedipine|硝苯地平（緩釋錠） Nifedipine (Extended-Release)
說法:心因性休克
待審卡現況:warnings:「Cardiogenic shock: avoid (not in the cited extended-release label; source needed). Immediate-release nifedipine is not for hypertension or acute MI (not in the cited labe…」/「心因性休克應避免使用（引用的緩釋劑型標籤沒有寫，來源待補）。速放劑型不用於高血壓或急性心肌梗塞（引用的標籤沒有寫，來源待補）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=86c1bdae-c749-4ec3-90f6-7ebe8e76c461
標籤最接近的文字:…ant therapy, care must be taken to monitor blood pressure closely, since severe hypotension can occur from the combined effects of the drugs (see WARNINGS ). III. Hypertension Nifedipine Extended-release Tablet is indicated for the treatment of hyper…
候選來源:還沒找到
我的提案:KEEP_HOLD:重大安全,請指定來源

### P12-17|drug.nifedipine|硝苯地平（緩釋錠） Nifedipine (Extended-Release)
說法:速放劑型不用於高血壓或急性心肌梗塞
待審卡現況:warnings:「Excessive hypotension and reflex tachycardia triggering myocardial ischemia/MI (ESPECIALLY with immediate-release nifedipine — immediate-release capsules are CONTRAINDICATED for hypertensive urgencies/routine HTN!), rare GI obstruction/bezoar from non-deformable XL …」/「過度低血壓與反射性心搏過速誘發心肌缺血／心肌梗塞（速放膠囊嚴禁用於高血壓急症或常規降壓！）；嚴重腸胃道狹窄者服不可變形緩釋骨架錠罕見腸阻塞。」 ; warnings:「Cardiogenic shock: avoid (not in the cited extended-release label; source needed). Immediate-release nifedipine is not for hypertension or acute MI (not in the cited label; source needed).」/「心因性休克應避免使用（引用的緩釋劑型標籤沒有寫，來源待補）。速放劑型不用於高血壓或急性心肌梗塞（引用的標籤沒有寫，來源待補）。」 ; serious_adverse_effects:「Excessive hypotension and reflex tachycardia triggering myocardial ischemia/MI (ESPECIALLY with immediate-release nifedipine — immediate-release capsules are CONTRAINDICATED for hypertensive urgencies/routine HTN!), rare GI obstruction/bezoar from non-deformable XL …」/「過度低血壓與反射性心搏過速誘發心肌缺血／心肌梗塞（速放膠囊嚴禁用於高血壓急症或常規降壓！）；嚴重腸胃道狹窄者服不可變形緩釋骨架錠罕見腸阻塞。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=86c1bdae-c749-4ec3-90f6-7ebe8e76c461
標籤最接近的文字:…ant therapy, care must be taken to monitor blood pressure closely, since severe hypotension can occur from the combined effects of the drugs (see WARNINGS ). III. Hypertension Nifedipine Extended-release Tablet is indicated for the treatment of hyper…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=51cdb22b-035f-47d7-8048-38006e2589f2 「Nifedipine capsules should not be used for the acute reduction of blood pressure」
我的提案:SWAP:速放膠囊標籤支持「不可用於急性降壓」;急性心肌梗塞那句請裁定

### P12-18|drug.canagliflozin|卡格列淨 Canagliflozin
說法:透析列為禁忌
待審卡現況:warnings:「Not recommended for glycemic control when eGFR is below 30 mL/min/1.73 m2 (label §1); trials did not enroll patients on dialysis (label §8.6). FDA removed the 2017 amputation boxed warning in 2020; the risk remains in Warnings and Precautions.」/「eGFR < 30 mL/min/1.73 m2 時不建議用於控制血糖（標籤 §1）；臨床試驗未收納透析病人（標籤 §8.6）。FDA 於 2020 年移除 2017 年的截肢黑框，風險仍列在警語與注意事項。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5f76e16f-0c24-454a-81af-4080b312c940
標籤最接近的文字:…ich are likely related to volume depletion, some requiring hospitalizations and dialysis, in patients with type 2 diabetes mellitus receiving SGLT2 inhibitors, including INVOKANA. Patients with impaired renal function (eGFR less than 60 mL/min/1.73 m…
候選來源:還沒找到
我的提案:REVISE:改成標籤的「試驗未收透析病人」

### P12-19|drug.adalimumab|阿達木單抗 Adalimumab
說法:NYHA III–IV 級心衰竭不應起始
待審卡現況:warnings:「…Also HEPATITIS B REACTIVATION (screen HBV before starting!), new or worsening CNS demyelinating disease (MS/optic neuritis!), new/worsening HEART FAILURE, drug-induced lupus, pancytopenia, and anaphylaxis.」/「FDA 黑框警告：(1) 重度與致命感染——潛伏「肺結核復發」（啟用前必篩 TB！）、侵襲性黴菌（組織漿菌等）、細菌敗血症與伺機感染；(2) 惡性腫瘤——淋巴瘤（年輕男性 IBD 併 azathioprine 具致命肝脾 T 細胞淋巴瘤風險！）與皮膚癌！另可致「B 型肝炎復發」（啟用前必篩 HBV！）、中樞去髓鞘病變（」 ; warnings:「…B and treat it before starting (boxed). Combination with abatacept or anakinra is not recommended (label §5.7, §5.11, §7.2). Use caution in heart failure: worsening and new-onset cases reported (label §5.8).」/「活動性感染（含局部感染）期間不可起始（標籤 §5.1）；起始前須篩檢潛伏結核並先治療（黑框）。不建議與 abatacept 或 anakinra 併用（標籤 §5.7、§5.11、§7.2）。心衰竭者須謹慎：曾通報惡化與新發案例（標籤 §5.8）。」 ; serious_adverse_effects:「…Also HEPATITIS B REACTIVATION (screen HBV before starting!), new or worsening CNS demyelinating disease (MS/optic neuritis!), new/worsening HEART FAILURE, drug-induced lupus, pancytopenia, and anaphylaxis.」/「FDA 黑框警告：(1) 重度與致命感染——潛伏「肺結核復發」（啟用前必篩 TB！）、侵襲性黴菌（組織漿菌等）、細菌敗血症與伺機感染；(2) 惡性腫瘤——淋巴瘤（年輕男性 IBD 併 azathioprine 具致命肝脾 T 細胞淋巴瘤風險！）與皮膚癌！另可致「B 型肝炎復發」（啟用前必篩 HBV！）、中樞去髓鞘病變（」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4977567e-3525-44ac-9ff5-f1e74b053950
標籤最接近的文字:…te medical attention if symptoms develop, and consider stopping HUMIRA. ( 5.6 ) Heart failure: Worsening or new onset, may occur. ( 5.8 ) Autoimmunity: Stop HUMIRA if lupus-like syndrome or autoimmune hepatitis develops. ( 5.9 ) 5.1 Serious Infection…
候選來源:還沒找到
我的提案:REVISE:照標籤寫謹慎並監測;III–IV 級請指定來源

### P12-20|drug.indomethacin|吲哚美辛 Indomethacin
說法:栓劑:直腸炎或近期直腸出血
待審卡現況:warnings:「Rectal suppository: avoid with proctitis or recent rectal bleeding (not in the cited capsule label; source needed).」/「栓劑：直腸炎或近期直腸出血者應避免使用（引用的膠囊標籤沒有寫，來源待補）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=85014b51-1354-4d16-9995-3ee33a7155fa
標籤最接近的文字:…do not include all the information needed to use INDOMETHACIN EXTENDED-RELEASE CAPSULES safely and effectively. See full prescribing information for INDOMETHACIN EXTENDED-RELEASE CAPSULES. INDOMETHACIN extended-release capsules for oral use Initial…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6bb30cef-c460-4696-8acd-a453408640f4 「In patients with a history of proctitis or recent rectal bleeding」
我的提案:SWAP:栓劑標籤列為禁忌,建議換來源

### P12-21|drug.levonorgestrel|左炔諾孕酮 Levonorgestrel
說法:複方口服避孕藥的禁忌整塊缺(品牌寫 Combined OCPs)
待審卡現況:indications:「…vonorgestrel-releasing IUDs: Mirena/Kyleena/Liletta/Skyla), emergency contraception (OTC 1.5 mg single tablet within 72h — best ASAP!), and combined oral contraceptive component.」/「長效可逆子宮內避孕系統與月經過多治療（Mirena 等 IUD）、非處方事後緊急避孕（性行為後 72 小時內愈早愈好）及複方口服避孕藥成分。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=49008f10-8a70-3c08-e063-6294a90a44a3
標籤最接近的文字:…ntraceptive failed or if you did not use birth control) Warnings Allergy alert: Do not use if you have ever had an allergic reaction to levonorgestrel Sexually transmitted disease (STDs) alert: This product does not protect against HIV/AIDS or other…
候選來源:還沒找到
我的提案:SPLIT:單方與複方分兩張卡;複方卡用複方標籤,含抽菸 ≥35 歲黑框

### P12-22|drug.levonorgestrel|左炔諾孕酮 Levonorgestrel
說法:嚴重肝硬化
待審卡現況:contraindications:「…aginitis; uterine or cervical malignancy; breast or other progestin-sensitive cancer, now or past; uterine bleeding of unknown cause; acute liver disease or liver tumor; conditions that raise the risk of pelvic infection; an IUD still in place; hypersensitivity to any component.」/「Levonorgestrel 子宮內投藥系統（Mirena 標籤 §4）：懷孕或疑似懷孕；作為事後避孕；使子宮腔變形的異常；急性骨盆腔炎，或曾患骨盆腔炎且之後未曾子宮內懷孕；過去 3 個月內產後子宮內膜炎或感染性流產；未治療的急性子宮頸炎或陰道炎；子宮或子宮頸惡性腫瘤；現有或曾有乳癌或其他黃體素敏感癌症；原因不明之子宮」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=49008f10-8a70-3c08-e063-6294a90a44a3
標籤最接近的文字:(標籤全文沒有相關字)
候選來源:還沒找到
我的提案:REVISE:照 Mirena 寫急性肝病或肝腫瘤

### P12-23|drug.mycophenolate|黴酚酸酯 Mycophenolate Mofetil
說法:REMS(四欄仍寫)
待審卡現況:drug_interactions:「…al contraceptives: MMF may REDUCE efficacy of oral progestin/levonorgestrel contraceptives (use dual contraception or IUD per Mycophenolate REMS!); acyclovir/valganciclovir (competing renal tubular secretion -> monitor both); azathioprine (avoid dual antimetabolite!).」/「可能降低口服荷爾蒙避孕藥效果（FDA REMS 要求雙重避孕或宮內節育器！）；避免與 azathioprine 重複併用。」 ; pregnancy_lactation:「Pregnancy (FDA SPL Boxed Warning & §8.1): SEVERE HUMAN TERATOGEN (Mycophenolate REMS) — requires negative serum/urine pregnancy test immediately before initiation, repeat test 8–10 days later, and effective contraception during therapy AND for 6 week…」/「懷孕（FDA SPL 黑框警告與 §8.1）：強烈人類致畸胎藥（納管 Mycophenolate REMS）——起始前與 8–10 天後須驗孕陰性，用藥期間至停藥後 6 週內須採高度有效避孕（男性病人用藥期間至停藥後 90 天內亦須使用保險套）。哺乳（§8.2）：缺乏足夠人體安全性資料，須考量嬰兒免疫抑制與感染風險。」 ; monitoring_requirements:「…x 1 month, twice monthly for months 2–3, then monthly through year 1 (hold/reduce if ANC < 1.3 x 10^3/mcL per FDA SPL); pregnancy tests per REMS; renal/hepatic panels; annual skin-cancer exam.」/「全血球計數與白血球分類（第 1 個月每週、第 2–3 個月每兩週、第 1 年每月追蹤；ANC < 1.3 x 10^3/mcL 須評估減停）；依 REMS 規定驗孕；肝腎功能與每年皮膚癌檢查。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=37241e87-4af4-4dc3-a1aa-ea6f20d8dc40
標籤最接近的文字:…lk production. There are limited data in the National Transplantation Pregnancy Registry on the effects of mycophenolate on a breastfed child [see Data ] . Studies in rats treated with MMF have shown mycophenolic acid (MPA) to be present in milk. Bec…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b9a2c77e-26d8-4336-979a-fdf21012cbae 「mycophenolateREMS.com」
我的提案:KEEP_HOLD:其他廠牌現行標籤仍寫 REMS,要查 FDA REMS 現況再定

### P12-24|drug.propylthiouracil|丙基硫氧嘧啶（PTU） Propylthiouracil (PTU)
說法:甲狀腺風暴(適應症欄)
待審卡現況:indications:「… FIRST TRIMESTER of pregnancy (lower embryopathy risk than methimazole; switch back to methimazole in 2nd trimester!), and in acute thyroid storm.」/「甲狀腺機能亢進之二線限定使用：無法耐受 methimazole 且不適宜手術／放射碘者、懷孕「第一孕期」（較 methimazole 致畸風險低，第二孕期常換回 methimazole！），以及急性甲狀腺風暴。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b0c23a2c-b250-4c0d-9b2a-c1483faa2ca0
標籤最接近的文字:…thyronine in peripheral tissues and may therefore be an effective treatment for thyroid storm. Propylthiouracil is readily absorbed and is extensively metabolized. Approximately 35% of the drug is excreted in the urine, in intact and conjugated forms…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b0c23a2c-b250-4c0d-9b2a-c1483faa2ca0 「may therefore be an effective treatment for thyroid storm」
我的提案:REVISE:標籤只在藥理段寫「可能有效」,不是核准適應症;改寫為仿單外並註明

### P12-25|drug.denosumab|地舒單抗 Denosumab
說法:黑框中的心律不整、癲癇
待審卡現況:(這句已不在卡上;問的是要不要補回)
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=49e5afe9-a0c7-40c4-af9f-f287a80c5c88
標籤最接近的文字:…ENOSUMAB SORBITOL SODIUM ACETATE POLYSORBATE 20 SODIUM HYDROXIDE WATER WARNING: SEVERE HYPOCALCEMIA IN PATIENTS WITH ADVANCED KIDNEY DISEASE Patients with advanced chronic kidney disease (eGFR < 30 mL/min/1.73 m 2 ), including dialysis-dependent pati…
候選來源:還沒找到
我的提案:DELETE from boxed:黑框照標籤只寫嚴重低血鈣、住院、致命

### P12-26|drug.liothyronine|三碘甲狀腺原氨酸（T3） Liothyronine (T3)
說法:猝死
待審卡現況:(這句已不在卡上;問的是要不要補回)
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=76fa4eb6-fefa-4e97-9543-f81e465743e6
標籤最接近的文字:…are ineffective for weight reduction. Larger doses may produce serious or even life-threatening manifestations of toxicity, particularly when given in association with sympathomimetic amines such as those used for their anorectic effects [see Advers…
候選來源:還沒找到
我的提案:REVISE:照標籤寫嚴重或致命毒性

### P12-27|drug.azathioprine|硫唑嘌呤 Azathioprine
說法:避免活性疫苗
待審卡現況:drug_interactions:「…th weekly CBCs!). Also: ACE inhibitors & TMP-SMX (Bactrim) heighten leukopenia/anemia; ribavirin (severe pancytopenia — avoid!); avoid live vaccines (not in the cited label; source needed); warfarin (azathioprine may DECREASE warfarin INR -> monitor!).」/「與黃嘌呤氧化酶抑制劑「ALLOPURINOL 或 FEBUXOSTAT」具「致命交互作用」（阻斷 6-MP 代謝致致命全血球低下——嚴禁併 febuxostat，若必併 allopurinol 須減量 67–75% 並每週驗血！）；併用 ACEi 或 TMP-SMX 增白血球低下；避免活性疫苗（引用的標籤沒有寫，來源待」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ceab8e8b-d022-4d0c-a552-cc5782446248
標籤最接近的文字:…PRINE AZATHIOPRINE LACTOSE MONOHYDRATE STEARIC ACID WARNING: MALIGNANCY Chronic immunosuppression with Azathioprine Tablets, a purine antimetabolite increases risk of malignancy in humans. Reports of malignancy include post-transplant lymphoma and he…
候選來源:還沒找到
我的提案:KEEP_HOLD:免疫抑制劑的重大安全,請指定來源(CDC/ACIP)

### P12-28|drug.chlorthalidone|氯噻酮 Chlorthalidone
說法:心律不整、抽搐、意識混亂、急性隅角閉鎖性青光眼與近視
待審卡現況:warnings:「Severe hypokalemia or hyponatremia (arrhythmias, seizures, confusion), acute angle-closure glaucoma / acute myopia (sulfonamide-derived idiosyncratic reaction), severe cutaneous reactions (SJS/TEN), pancrea…」/「重度低血鉀或低血鈉（心律不整、抽搐、意識混亂）、急性隅角閉鎖性青光眼／急性近視（磺胺衍生物特異反應）、重度皮膚不良反應（SJS/TEN）、胰臟炎、急性腎損傷／脫水。」 ; serious_adverse_effects:「Severe hypokalemia or hyponatremia (arrhythmias, seizures, confusion), acute angle-closure glaucoma / acute myopia (sulfonamide-derived idiosyncratic reaction), severe cutaneous reactions (SJS/TEN), pancrea…」/「重度低血鉀或低血鈉（心律不整、抽搐、意識混亂）、急性隅角閉鎖性青光眼／急性近視（磺胺衍生物特異反應）、重度皮膚不良反應（SJS/TEN）、胰臟炎、急性腎損傷／脫水。」 ; serious_adverse_effects:「Not found in the cited label, source needed: arrhythmias, seizures, confusion, acute angle-closure glaucoma, and acute myopia.」/「引用的標籤沒有寫，來源待補：心律不整、抽搐、意識混亂、急性隅角閉鎖性青光眼與急性近視。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=648f005f-1eae-4718-bc3a-2587d706fae2
標籤最接近的文字:…tic function or progressive liver disease, since minor alterations of fluid and electrolyte balance may precipitate hepatic coma. Sensitivity reactions may occur in patients with a history of allergy or bronchial asthma. The possibility of exacerbati…
候選來源:還沒找到
我的提案:KEEP_HOLD:青光眼屬急症,請指定來源;其餘可併入電解質異常

### P12-29|drug.cephalexin|頭孢氨苄 Cephalexin
說法:DRESS
待審卡現況:warnings:「Hypersensitivity reactions (anaphylaxis, SJS/TEN/DRESS — note R1 side-chain cross-reactivity with amoxicillin/ampicillin, NOT blanket cross-allergy with all penicillins!), Clostridioides difficile-associated diarrhea (C…」/「過敏反應（休克／SJS／TEN——注意與阿莫西林具相同 R1 側鏈交叉過敏風險）、困難梭狀芽孢桿菌腹瀉（停藥逾 2 個月仍可發作）、直接庫姆斯陽性溶血性貧血及重度腎損未減量致抽搐。」 ; serious_adverse_effects:「Anaphylaxis / SJS / TEN / DRESS, Clostridioides difficile colitis, immune hemolytic anemia, seizures in severe renal failure.」/「過敏性休克／SJS／TEN／DRESS、困難梭狀芽孢桿菌腸炎、免疫性溶血性貧血、重度腎衰抽搐。」 ; serious_adverse_effects:「Not found in the cited label, source needed: DRESS.」/「引用的標籤沒有寫，來源待補：DRESS。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=266cf6e2-eb23-026f-e063-6294a90afb5f
標籤最接近的文字:…ria, angioedema, anaphylaxis, erythema multiforme, Stevens-Johnson syndrome, or toxic epidermal necrolysis have been reported with the use of cephalexin. Before therapy with cephalexin is instituted, inquire whether the patient has a history of hyper…
候選來源:還沒找到
我的提案:DELETE 候選:查 9 份標籤都沒有

### P12-30|drug.ceftriaxone|頭孢曲松 Ceftriaxone
說法:DRESS
待審卡現況:warnings:「…seudolithiasis (biliary sludge) and urolithiasis (renal stones -> ensure hydration!), Clostridioides difficile colitis, anaphylaxis/SJS/TEN/DRESS, neurological encephalopathy/seizures in severe renal impairment.」/「嚴重免疫性溶血性貧血、膽囊偽結石（膽沙）與尿路結石（須充足水分！）、困難梭狀芽孢桿菌腸炎、過敏性休克／SJS／TEN 與神經毒性。」 ; serious_adverse_effects:「Fatal neonatal calcium-ceftriaxone precipitates, severe immune hemolytic anemia, anaphylaxis / SJS / TEN / DRESS, C. difficile colitis, biliary/renal stones, kernicterus in neonates.」/「新生兒致命鈣鹽沉澱、嚴重免疫性溶血性貧血、過敏性休克／SJS／TEN／DRESS、困難梭狀芽孢桿菌腸炎、膽／腎結石。」 ; serious_adverse_effects:「Not found in the cited label, source needed: DRESS.」/「引用的標籤沒有寫，來源待補：DRESS。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=36c07ebf-b091-483e-b2c4-f0fc0c2b4186
標籤最接近的文字:…anthema, allergic dermatitis, urticaria, edema; acute generalized exanthematous pustulosis (AGEP) and isolated cases of severe cutaneous adverse reactions (erythema multiforme, Stevens-Johnson syndrome or Lyell’s syndrome/toxic epidermal necrolysis)…
候選來源:還沒找到
我的提案:DELETE 候選:查 9 份標籤都沒有

### P12-31|drug.cefuroxime|頭孢呋辛 Cefuroxime
說法:DRESS
待審卡現況:warnings:「…s; reported cross-reactivity with penicillins is low, ~1–2%, but any exception is the prescriber's decision, never after penicillin SJS/TEN/DRESS!), Clostridioides difficile diarrhea (CDAD), Jarisch-Herxheimer reaction when treating Lyme disease (transient fever/chills/myalgia in first 24h — NOT an allergy!),…」/「過敏性休克（標籤規定對任何乙內醯胺類〔含青黴素〕過敏者禁用；文獻報告與青黴素交叉過敏率低，約 1–2%，但是否例外由處方醫師決定，曾因青黴素發生 SJS／TEN／DRESS 者一律避免）、困難梭狀芽孢桿菌腹瀉、治療萊姆病首 24 小時可能出現 Jarisch-Herxheimer 反應（非過敏！），及 CrCl <30」 ; serious_adverse_effects:「Anaphylaxis / SJS / TEN / DRESS, Clostridioides difficile colitis, neurotoxicity/seizures in severe renal impairment, rare hemolytic anemia.」/「過敏性休克／SJS／TEN／DRESS、困難梭狀芽孢桿菌腸炎、重度腎衰神經抽搐毒性。」 ; serious_adverse_effects:「Not found in the cited label, source needed: DRESS.」/「引用的標籤沒有寫，來源待補：DRESS。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=4d06a816-4e82-4327-950d-82ba83015227
標籤最接近的文字:…uding hepatitis and cholestasis, jaundice. Immune System Disorders Anaphylaxis, serum sickness-like reaction, acute myocardial ischemia with or without myocardial infarction may occur as part of an allergic reaction. Investigations Increased prothrom…
候選來源:還沒找到
我的提案:DELETE 候選:查 9 份標籤都沒有

### P12-32|drug.penicillin_v|青黴素 V 鉀 Penicillin V Potassium
說法:SJS、TEN、DRESS
待審卡現況:serious_adverse_effects:「Anaphylaxis / angioedema, SJS / TEN / DRESS, Clostridioides difficile colitis, rare hemolytic anemia / interstitial nephritis.」/「過敏性休克／血管性水腫、SJS／TEN／DRESS、困難梭狀芽孢桿菌腸炎、罕見溶血性貧血或間質性腎炎。」 ; serious_adverse_effects:「Not found in the cited label, source needed: SJS, TEN, and DRESS.」/「引用的標籤沒有寫，來源待補：SJS、TEN 與 DRESS。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e73087af-d485-42e2-8821-51d906e3eeaf
標籤最接近的文字:…s a contraindication. WARNINGS SERIOUS AND OCCASIONALLY FATAL HYPERSENSITIVITY (anaphylactic) REACTIONS HAVE BEEN REPORTED IN PATIENTS ON PENICILLIN THERAPY. THESE REACTIONS ARE MORE LIKELY TO OCCUR IN INDIVIDUALS WITH A HISTORY OF PENICILLIN HYPERSE…
候選來源:還沒找到
我的提案:REVISE:照標籤寫剝脫性皮膚反應與過敏性休克;SJS/TEN 請指定來源

### P12-33|drug.finasteride|非那雄胺 Finasteride
說法:自殺意念
待審卡現況:warnings:「…slight increase in high-grade prostate cancer detection signal; rare male breast cancer (report breast lumps/nipple discharge!), depression/suicidal ideation reports, and persistent post-discontinuation sexual side effects.」/「重度「致畸胎（男胎外生殖器發育異常／尿道下裂）」——孕婦禁用，且「懷孕或可能懷孕之女性絕對不可徒手觸碰壓碎或破損藥錠」（具經皮吸收風險！）；服藥 6 個月後血清 PSA 約「減半」（醫師篩檢攝護腺癌時必須將測得 PSA 乘以 2 以防漏診！）；罕見男性乳癌（乳房硬塊／乳頭分泌物速就醫！）、憂鬱與自殺意念通報。」 ; serious_adverse_effects:「…slight increase in high-grade prostate cancer detection signal; rare male breast cancer (report breast lumps/nipple discharge!), depression/suicidal ideation reports, and persistent post-discontinuation sexual side effects.」/「重度「致畸胎（男胎外生殖器發育異常／尿道下裂）」——孕婦禁用，且「懷孕或可能懷孕之女性絕對不可徒手觸碰壓碎或破損藥錠」（具經皮吸收風險！）；服藥 6 個月後血清 PSA 約「減半」（醫師篩檢攝護腺癌時必須將測得 PSA 乘以 2 以防漏診！）；罕見男性乳癌（乳房硬塊／乳頭分泌物速就醫！）、憂鬱與自殺意念通報。」 ; serious_adverse_effects:「Not found in the cited label, source needed: suicidal ideation (the label lists depression).」/「引用的標籤沒有寫，來源待補：自殺意念（標籤列的是憂鬱）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=bafe8674-b7ee-47b2-94c1-842164ca6fa1
標籤最接近的文字:…finasteride. The independent role of finasteride in these events is unknown. - depression - male breast cancer. The following additional adverse event related to sexual dysfunction that continued after discontinuation of treatment has been reported…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=61e6cbb8-ddd2-4e07-b182-6348f216858b 「suicidal ideation」
我的提案:SWAP:其他現行 finasteride 標籤已列自殺意念,建議換來源

### P12-34|drug.methimazole|甲巰咪唑 Methimazole
說法:顆粒性白血球缺乏症 0.2–0.5%
待審卡現況:warnings:「Agranulocytosis (0.2–0.5%, life-threatening infection risk — abrupt sore throat/fever requires immediate CBC!), hepatotoxicity/cholestatic hepatitis, ANCA-positive vasculitis, 1st-trimest…」/「顆粒性白血球缺乏症（約 0.2–0.5%，致命感染風險——突發喉嚨痛或發燒須立即抽血驗白血球！）、肝毒性／膽汁鬱積肝炎、ANCA 陽性血管炎、第一孕期致畸性（皮膚發育不全、食道／後鼻孔閉鎖——依 FDA 標籤第一孕期優先改用 PTU）、醫源性甲減。」 ; serious_adverse_effects:「Agranulocytosis (0.2–0.5%, life-threatening infection risk — abrupt sore throat/fever requires immediate CBC!), hepatotoxicity/cholestatic hepatitis, ANCA-positive vasculitis, 1st-trimest…」/「顆粒性白血球缺乏症（約 0.2–0.5%，致命感染風險——突發喉嚨痛或發燒須立即抽血驗白血球！）、肝毒性／膽汁鬱積肝炎、ANCA 陽性血管炎、第一孕期致畸性（皮膚發育不全、食道／後鼻孔閉鎖——依 FDA 標籤第一孕期優先改用 PTU）、醫源性甲減。」 ; serious_adverse_effects:「Not found in the cited label, source needed: the 0.2–0.5% rate for agranulocytosis.」/「引用的標籤沒有寫，來源待補：顆粒性白血球缺乏症 0.2–0.5% 這個比例。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=f69edfa9-0efb-4fe8-aeab-50f7baeebb6a
標籤最接近的文字:…used, the lowest possible dose to control the maternal disease should be given. Agranulocytosis Agranulocytosis is potentially a life-threatening adverse reaction of methimazole therapy. Patients should be instructed to immediately report to their ph…
候選來源:還沒找到
我的提案:DELETE 比例:警告本身保留

### P12-35|drug.azathioprine|硫唑嘌呤 Azathioprine
說法:結節性再生性增生
待審卡現況:warnings:「…est TPMT + NUDT15 BEFORE starting!), serious/opportunistic infections, acute pancreatitis (~3–5% in IBD — idiosyncratic!), hepatotoxicity / nodular regenerative hyperplasia, and severe hypersensitivity shock.」/「FDA 黑框警告：長期免疫抑制顯著增加「惡性腫瘤風險」（皮膚癌、淋巴瘤——含年輕 IBD 併抗 TNF 之致命肝脾 T 細胞淋巴瘤！）。另可致危及生命之「重度骨髓抑制／全血球低下」（TPMT 或 NUDT15 基因變異者風險劇增——「NUDT15 變異於東亞華人族群盛行率高」，啟動前必檢！）、重度伺機感染、急性胰臟炎與」 ; serious_adverse_effects:「…est TPMT + NUDT15 BEFORE starting!), serious/opportunistic infections, acute pancreatitis (~3–5% in IBD — idiosyncratic!), hepatotoxicity / nodular regenerative hyperplasia, and severe hypersensitivity shock.」/「FDA 黑框警告：長期免疫抑制顯著增加「惡性腫瘤風險」（皮膚癌、淋巴瘤——含年輕 IBD 併抗 TNF 之致命肝脾 T 細胞淋巴瘤！）。另可致危及生命之「重度骨髓抑制／全血球低下」（TPMT 或 NUDT15 基因變異者風險劇增——「NUDT15 變異於東亞華人族群盛行率高」，啟動前必檢！）、重度伺機感染、急性胰臟炎與」 ; serious_adverse_effects:「Not found in the cited label, source needed: nodular regenerative hyperplasia (the label describes hepatic veno-occlusive disease).」/「引用的標籤沒有寫，來源待補：結節性再生性增生（標籤寫的是肝靜脈阻塞疾病）。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ceab8e8b-d022-4d0c-a552-cc5782446248
標籤最接近的文字:…fter interruption of Azathioprine Tablets. A rare, but life-threatening hepatic veno-occlusive disease associated with chronic administration of azathioprine has been described in transplant patients and in one patient receiving Azathioprine Tablets…
候選來源:還沒找到
我的提案:REVISE:照標籤寫肝靜脈阻塞疾病

### P12-36|drug.sucralfate|硫糖鋁 Sucralfate
說法:血管性水腫與糖尿病血糖升高
待審卡現況:warnings:「BEZOAR FORMATION (especially in ICU, delayed gastric emptying/gastroparesis, or enteral feeding tube patients); hyperglycemia episodes reported in diabetic patients (check blood sugar with suspension/sucrose content).」/「胃糞石（bezoar）形成風險（尤見於胃排空延遲／胃輕癱或管灌病人）；糖尿病病人偶見血糖波動。」 ; serious_adverse_effects:「Aluminum toxicity / encephalopathy / osteomalacia in CKD/dialysis, gastric bezoar/obstruction, anaphylaxis/angioedema (rare), hyperglycemia in diabetics.」/「腎衰竭／透析病人之鋁中毒／腦病變／軟骨症、胃糞石阻塞、罕見過敏性休克／血管性水腫、糖尿病血糖升高。」 ; serious_adverse_effects:「Not found in the cited label, source needed: angioedema and hyperglycemia in diabetics.」/「引用的標籤沒有寫，來源待補：血管性水腫與糖尿病血糖升高。」
引用標籤:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5c745485-35ed-4213-87f0-bf98e62b37cd
標籤最接近的文字:…USP is an α-D-glucopyranoside, β-D-fructofuranosyl-, octakis(hydrogen sulfate), aluminum complex. R = SO 3 Al(OH) 2 Tablets for oral administration contain 1 g of sucralfate, USP and the following inactive ingredients: corn starch, magnesium stearate…
候選來源:https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=7d1907c9-d292-4cf9-bb63-ebad771bddab 「Episodes of hyperglycemia have been reported in diabetic patients」
我的提案:SWAP:sucralfate 懸液標籤有血糖升高;血管性水腫請裁定

