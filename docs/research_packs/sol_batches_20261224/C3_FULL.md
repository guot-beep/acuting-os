你是 SOL,AcuTing OS 的醫學審核。Ting 已授權我(Claude)直接把 C1–C5 交給你裁定,這是第一份:C3,已上線的西藥安全說明。
版本:repo guot-beep/acuting-os,data/pharmacology/drugs.json @ 03db675c。標籤於 2026-12-24 從 DailyMed 讀取。引文都已逐字比對過標籤全文。補充標籤:XARELTO setid 10db92f9-2300-4a80-836b-673e1ae91610(2026-09)、Atropine Sulfate Injection(Medefil)setid fbfdf718-befe-ad22-e053-6294a90a3715。
「線上」是現在網站顯示的字。請逐條裁定醫學正確性與臨床安全性;A 案是 Claude 的稿,B 案是 Antigravity 12/24 重交的稿(分支 antigravity/p12-main65-safety-zh-translation-20261221 @ facb34ab)。兩案都不是正確答案,可以選一案、混用或重寫;有疑問請自己開標籤核對。卡片是給臨床讀者看的,不要留內部流程文字(例如「原卡誤引」「標籤列在注意事項而非禁忌欄」)。

請用下面的格式,每條一行,共 35 條,不要省略、不要只回摘要:
C3-Q1-1|醫學:APPROVE 或 REVISE 或 REJECT 或 HOLD|臨床安全:APPROVE 或 REVISE 或 REJECT 或 HOLD|P0:YES 或 NO|理由一句|採 A 或 B 就寫 A/B;REVISE 請寫完整的英文定稿與中文定稿
規則:
- P0 = 線上現在的字會讓使用者低估重大風險(禁忌、黑框、重大交互作用、停藥或急診)。
- 引用來源不支持的句子,不可維持已核實。要保留請給可公開開啟的完整網址(DailyMed、FDA、NIH、學會指引;不要用 Mayo Clinic、WebMD、Drugs.com)。
- 「清空」的條目:請確認刪掉後不會少掉重要警告;會的話改給替代句與來源。
- 必改與建議請分開寫。
- 全部逐條之後,最後一行寫:P0 清單、HOLD 清單。
這份裁定只針對這 35 條,不代表核准其他卡片。

### C3-Q1-1|drug.phenelzine|苯乙肼 Phenelzine|tablet, film coated / oral
標籤:PHENELZINE SULFATE TABLET, FILM COATED [MYLAN PHARMACEUTICALS INC.];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fa041652-fdde-4794-a8d2-279dd309e075
欄位:renal_considerations|性質:禁忌
線上英文:Contraindicated in severe renal disease or renal failure.
線上中文:(沒有,畫面只有英文)
標籤原文:§CONTRAINDICATIONS「severe renal impairment or renal disease, a history of liver disease, or abnormal liver function tests」
差異:標籤把「renal disease」列為禁忌,不限重度;卡片只寫 severe / renal failure,漏掉較輕的腎病
A 案英文:Contraindicated in severe renal impairment or renal disease.
A 案中文:嚴重腎功能不全或腎臟疾病禁忌使用。
B 案英文:Contraindicated in patients with severe renal impairment or renal disease (FDA label Contraindications).
B 案中文:嚴重腎功能不全或腎臟疾病患者禁忌使用（藥品標籤禁忌節）。

### C3-Q1-2|drug.phenelzine|苯乙肼 Phenelzine|tablet, film coated / oral
標籤:同上一條同藥
欄位:hepatic_considerations|性質:禁忌
線上英文:Contraindicated in severe liver disease or abnormal LFTs.
線上中文:(沒有,畫面只有英文)
標籤原文:§CONTRAINDICATIONS「severe renal impairment or renal disease, a history of liver disease, or abnormal liver function tests」
差異:標籤是「有肝病史或肝功能異常」就禁忌;卡片寫成只有重度肝病
A 案英文:Contraindicated with a history of liver disease or abnormal liver function tests.
A 案中文:有肝病史或肝功能檢查異常者禁忌使用。
B 案英文:Contraindicated in patients with a history of liver disease or abnormal liver function tests (not restricted to severe liver disease; FDA label Contraindications).
B 案中文:有肝病病史或肝功能檢查異常者禁忌使用（不限嚴重肝病；藥品標籤禁忌節）。

### C3-Q1-3|drug.disulfiram|雙硫崙 Disulfiram|tablet / oral
標籤:DISULFIRAM TABLET [GOLDEN STATE MEDICAL SUPPLY, INC.];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=d3832a1a-a140-49c1-a7df-134fa81341e3
欄位:renal_considerations|性質:警告
線上英文:Use caution in renal failure; no specific dosage adjustment provided.
線上中文:(沒有,畫面只有英文)
標籤原文:§WARNINGS「extreme caution in patients with any of the following conditions: diabetes mellitus, hypothyroidism, epilepsy, cerebral damage, chronic and acute nephritis, hepatic cirrhosis or insufficiency」
差異:卡片只寫 caution in renal failure;標籤是急、慢性腎炎 extreme caution
A 案英文:Use with extreme caution in acute or chronic nephritis; the label gives no renal dose adjustment.
A 案中文:急性或慢性腎炎須極度小心使用;標籤沒有腎功能劑量調整。
B 案英文:Use with extreme caution in patients with acute or chronic nephritis because of the risk of accidental disulfiram-alcohol reactions; no specific renal dosage adjustment is stated in labeling.
B 案中文:急性或慢性腎炎患者須極度小心使用（以防意外發生雙硫崙－酒精反應）；藥品標籤未提供特定腎功能劑量調整標準。

### C3-Q1-4|drug.ticagrelor|替格瑞洛 Ticagrelor|tablet, film coated / oral
標籤:TICAGRELOR TABLET, FILM COATED [REDPHARM DRUG];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=557351f1-47b7-216d-e063-6394a90afb51
欄位:hepatic_considerations|性質:警告
線上英文:Avoid use in severe hepatic impairment (Child-Pugh C); no dose adjustment for mild impairment.
線上中文:(沒有,畫面只有英文)
標籤原文:§5.5「Avoid use of ticagrelor in patients with severe hepatic impairment」;§8.6「There is limited experience with ticagrelor in patients with moderate hepatic impairment; consider the risks and benefits of treatment, noting the probable increase in exposure to ticagrelor」;§8.6「No dosage adjustment is needed in patients with mild hepatic impairment」
差異:漏掉中度肝功能不全那一級(黑框藥物為出血風險)
A 案英文:Avoid use in severe hepatic impairment. Limited experience in moderate impairment: weigh risks and benefits, as exposure probably increases. No dose adjustment in mild impairment.
A 案中文:重度肝功能不全避免使用。中度經驗有限,藥物暴露量可能增加,須衡量利弊。輕度無須調整劑量。
B 案英文:Avoid use in severe hepatic impairment (likely increased exposure and bleeding risk; not studied). Experience is limited in moderate hepatic impairment; consider the risks and benefits of treatment, noting that ticagrelor exposure may increase. No dosage adjustment is needed in mild hepatic impairment.
B 案中文:嚴重肝功能不全應避免使用（暴露量與出血風險可能增加且未經研究）。中度肝功能不全臨床經驗有限，應權衡治療利弊並留意替格瑞洛暴露量可能上升。輕度肝功能不全無須調整劑量。

### C3-Q1-5|drug.warfarin|華法林 Warfarin|tablet / oral
標籤:WARFARIN SODIUM (WARFARIN) TABLET [A-S MEDICATION SOLUTIONS];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=541c9a70-adaf-4ef3-94ba-ad4e70dfa057
欄位:pregnancy_lactation|性質:禁忌
線上英文:Contraindicated in pregnancy (teratogenic; causes fetal warfarin syndrome, nasal hypoplasia, and CNS anomalies).
線上中文:(沒有,畫面只有英文)
標籤原文:§4「contraindicated in women who are pregnant except in pregnant women with mechanical heart valves, who are at high risk of thromboembolism」;§5.7「the potential benefits of using warfarin sodium may outweigh the risks for pregnant women with mechanical heart valves at high risk of thromboembolism」;§8.1「can cause fetal harm」
差異:漏掉機械瓣膜例外:讀的人可能要這類病人自行停藥。(卡片的禁忌欄已寫例外,同卡自相矛盾)
A 案英文:Contraindicated in pregnancy, except in pregnant women with mechanical heart valves at high risk of thromboembolism, for whom benefits may outweigh risks. Can cause fetal harm, including congenital malformations.
A 案中文:懷孕禁忌;血栓高風險的機械心臟瓣膜孕婦例外,利可能大於弊。可傷害胎兒,包括先天畸形。
B 案英文:Contraindicated in pregnancy (teratogenic; causes fetal warfarin syndrome, nasal hypoplasia, and CNS anomalies), except in pregnant women with mechanical heart valves who are at high risk of thromboembolism where potential benefits may outweigh risks (§4, §5.7, §8.1).
B 案中文:懷孕期禁用（具致畸性，可致胎兒華法林症候群、鼻骨發育不全與中樞神經系統異常），惟高血栓栓塞風險之機械心臟瓣膜孕婦除外，經評估利大於弊時可依專科指示考量使用（§4、§5.7、§8.1）。

### C3-Q2-1|drug.rivaroxaban|利伐沙班 Rivaroxaban|tablet / oral
標籤:RIVAROXABAN (RIVAROXABAN) TABLET [MICRO LABS LIMITED];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=481b7802-5093-43e7-bbd9-1532197eb6e6
欄位:renal_considerations|性質:劑量/警告
線上英文:Renally cleared (~36% unchanged). Nonvalvular AF: reduce to 15 mg daily with evening meal if CrCl <=50 mL/min. VTE treatment/prophylaxis: avoid use if CrCl <30 mL/min (per indication thresholds in label).
線上中文:(沒有,畫面只有英文)
標籤原文:§5.4 (XARELTO)「There are no clinical data in patients with CrCl <15 mL/min (including patients on dialysis); therefore, avoid the use of XARELTO in these patients」;§2.1 (XARELTO)「CrCl ≤50 mL/min」;§7.2 (cited generic)「should not be used in patients with CrCl 15 to <80 mL/min who are receiving concomitant combined P-gp and moderate CYP3A inhibitors」
差異:VTE 門檻:卡片 CrCl <30,現行 XARELTO 是 <15(卡片較嚴)。卡片引用的學名藥標籤(2.5 mg)沒有 AF/VTE 適應症,要換成 XARELTO 標籤
A 案英文:Nonvalvular AF: 15 mg once daily with the evening meal if CrCl <=50 mL/min. VTE treatment and prophylaxis: avoid use if CrCl <15 mL/min.
A 案中文:非瓣膜性心房顫動:CrCl <=50 mL/min 用 15 mg 每日一次,隨晚餐服用。靜脈血栓治療與預防:CrCl <15 mL/min 避免使用。
B 案英文:Renally cleared (~36% unchanged). Nonvalvular atrial fibrillation: reduce to 15 mg once daily with the evening meal if CrCl <=50 mL/min. VTE treatment and prophylaxis: avoid use in patients with CrCl <15 mL/min (per current XARELTO label thresholds).
B 案中文:約 36% 以原形經腎臟排泄。非瓣膜性心房顫動：肌酸酐清除率小於等於 50 mL/min 時減量為每日一次 15 毫克隨晚餐服用。靜脈血栓栓塞（VTE）治療與預防：肌酸酐清除率低於 15 mL/min 應避免使用（依現行 XARELTO 仿單閾值）。

### C3-Q2-2|drug.dabigatran|達比加群 Dabigatran|capsule, coated pellets / oral
標籤:DABIGATRAN ETEXILATE CAPSULE, COATED PELLETS [ASCEND LABORATORIES, LLC];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3a8ec82a-c367-40dc-9302-e1896fcb05ea
欄位:renal_considerations|性質:劑量
線上英文:Predominantly renally eliminated (~80%). NVAF: 150 mg BID if CrCl >30 mL/min; 75 mg BID if CrCl 15-30 mL/min; dosing cannot be recommended if CrCl <15 mL/min or on dialysis. VTE indications: avoid if CrCl <=30 mL/min.
線上中文:(沒有,畫面只有英文)
標籤原文:§2.2「Dosing recommendations for patients with a CrCl <15 mL/min or on dialysis cannot be provided」;§2.2 表「CrCl ≤30 mL/min or on dialysis」
差異:VTE CrCl ≤30:標籤寫「無法提供建議劑量」並含透析,卡片寫 avoid 且漏透析
A 案英文:Predominantly renally eliminated (~80%). NVAF: 150 mg BID if CrCl >30 mL/min; 75 mg BID if CrCl 15-30 mL/min; dosing cannot be recommended if CrCl <15 mL/min or on dialysis. VTE indications: dosing recommendations cannot be provided if CrCl <=30 mL/min or on dialysis.
A 案中文:主要經腎排除(約 80%)。非瓣膜性心房顫動:CrCl >30 mL/min 用 150 mg 每日兩次;15–30 用 75 mg 每日兩次;<15 或透析無法提供建議劑量。靜脈血栓適應症:CrCl <=30 mL/min 或透析,無法提供建議劑量。
B 案英文:Predominantly renally excreted (~80%). Non-valvular atrial fibrillation: CrCl >30 mL/min, 150 mg twice daily; CrCl 15–30 mL/min, 75 mg twice daily; CrCl <15 mL/min or dialysis, dosing recommendations cannot be provided. DVT/PE treatment and reduction of recurrence: for CrCl <=30 mL/min or dialysis, dosing recommendations cannot be provided.
B 案中文:主要經腎臟排泄（約 80%）。非瓣膜性心房顫動：CrCl >30 mL/min 用 150 毫克每日兩次；CrCl 15–30 mL/min 減為 75 毫克每日兩次；CrCl <15 mL/min 或透析無法提供建議劑量。深層靜脈血栓／肺栓塞（VTE）治療與預防復發：CrCl <=30 mL/min 或透析無法提供建議劑量。

### C3-Q2-3|drug.lisinopril|李斯諾普 Lisinopril|tablet / oral
標籤:LISINOPRIL TABLET;https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ab561d21-7466-4d8b-8d06-291c1d4d82ff
欄位:renal_considerations|性質:劑量
線上英文:Dose reduction required in renal impairment (eGFR < 30 mL/min). Monitor serum creatinine and potassium.
線上中文:(沒有,畫面只有英文)
標籤原文:§2.4「In patients with creatinine clearance ≥ 10 mL/min and ≤ 30 mL/min, reduce the initial dose of lisinopril to half of the usual recommended dose」;§2.4「For patients on hemodialysis or creatinine clearance < 10 mL/min, the recommended initial dose is 2.5 mg once daily」
差異:標籤用 CrCl,不是 eGFR;漏掉 <10 與血液透析那一級
A 案英文:CrCl 10-30 mL/min: halve the usual initial dose. CrCl <10 mL/min or hemodialysis: start 2.5 mg once daily. Monitor serum creatinine and potassium.
A 案中文:CrCl 10–30 mL/min:起始劑量減半。CrCl <10 mL/min 或血液透析:2.5 mg 每日一次起始。監測血清肌酐與血鉀。
B 案英文:Dose adjustment based on creatinine clearance (CrCl): for CrCl 10–30 mL/min, halve the usual initial dose; for CrCl <10 mL/min or hemodialysis, initiate at 2.5 mg once daily. Monitor renal function (serum creatinine) and serum potassium.
B 案中文:依肌酐清除率（CrCl）調整劑量：CrCl 10–30 mL/min 起始劑量減半；CrCl <10 mL/min 或血液透析者起始劑量為每日一次 2.5 毫克。治療期間監測腎功能（血清肌酐）與血鉀。

### C3-Q2-4|drug.carbamazepine|卡馬西平 Carbamazepine|tablet / oral
標籤:CARBAMAZEPINE TABLET [REMEDYREPACK INC.];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=52cf3ba9-0a7c-4809-830e-af93d1532726
欄位:hepatic_considerations|性質:停藥條件
線上英文:Contraindicated in active severe hepatic disease; baseline and periodic LFTs required.
線上中文:(沒有,畫面只有英文)
標籤原文:§PRECAUTIONS, Laboratory Tests「Baseline and periodic evaluations of liver function, particularly in patients with a history of liver disease, must be performed」;§同上「should be discontinued, based on clinical judgment, if indicated by newly occurring or worsening clinical or laboratory evidence of liver dysfunction or hepatic damage, or in the case of active liver disease」
差異:標籤的禁忌欄沒有肝病;卡片寫成禁忌(偏嚴),且漏掉停藥條件
A 案英文:Baseline and periodic liver function tests are required. Discontinue, based on clinical judgment, for new or worsening liver dysfunction or active liver disease.
A 案中文:須做基線與定期肝功能檢查。新發或惡化的肝功能異常、活動性肝病,依臨床判斷停藥。
B 案英文:Obtain baseline and periodic evaluations of liver function, particularly in patients with a history of liver disease; discontinue carbamazepine based on clinical judgment if newly occurring or worsening liver dysfunction or active liver disease develops (hepatic disease is addressed under precautions rather than absolute contraindications).
B 案中文:應於用藥前及治療期間定期評估肝功能，尤以有肝病史者為甚；若出現新發或惡化之肝功能異常或活動性肝病，應依臨床判斷停藥（仿單將肝病列於注意事項與監測，非絕對禁忌欄）。

### C3-Q2-5|drug.disulfiram|雙硫崙 Disulfiram|tablet / oral
標籤:同上一條同藥
欄位:hepatic_considerations|性質:警告
線上英文:Contraindicated in severe hepatic impairment or baseline active hepatitis. Monitor LFTs.
線上中文:(沒有,畫面只有英文)
標籤原文:§WARNINGS「chronic and acute nephritis, hepatic cirrhosis or insufficiency」;§PRECAUTIONS「Baseline and follow-up liver function tests (10 to 14 days) are suggested」;§PRECAUTIONS「Hepatic toxicity including hepatic failure resulting in transplantation or death have been reported」
差異:標籤是 extreme caution,不在禁忌欄;卡片寫禁忌(偏嚴)
A 案英文:Use with extreme caution in hepatic cirrhosis or insufficiency. Check liver function at baseline and again at 10-14 days.
A 案中文:肝硬化或肝功能不全須極度小心使用。基線與 10–14 天後檢查肝功能。
B 案英文:Use with extreme caution in patients with hepatic cirrhosis or hepatic insufficiency (listed under precautions rather than absolute contraindications). Perform baseline and periodic liver function tests to monitor for hepatotoxicity.
B 案中文:肝硬化或肝功能不全者須極度小心使用（仿單列於注意事項而非絕對禁忌欄）。應執行基線與定期肝功能檢查以監測肝毒性。

### C3-Q2-6|drug.oxycodone|羥考酮 Oxycodone|tablet (ROXICODONE) / oral
標籤:ROXICODONE (OXYCODONE HYDROCHLORIDE) TABLET [SPECGX LLC];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5a8157d3-ba20-4abf-b0d4-6ad141b31d63
欄位:hepatic_considerations|性質:劑量(黑框藥)
線上英文:Initiate at lower doses (1/3 to 1/2 of usual starting dose) in hepatic impairment and titrate cautiously while monitoring for respiratory depression.
線上中文:(沒有,畫面只有英文)
標籤原文:§8.6「Initiate therapy in these patients with a lower than usual dosage of ROXICODONE and titrate carefully. Regularly evaluate for adverse events such as respiratory depression, sedation, and hypotension」
差異:標籤沒有 1/3–1/2 這個比例
A 案英文:Start with a lower than usual dose and titrate carefully; monitor for respiratory depression, sedation and hypotension.
A 案中文:以低於一般的劑量起始並小心調整;監測呼吸抑制、鎮靜與低血壓。
B 案英文:Hepatic impairment (§8.6): because oxycodone is extensively metabolized in the liver, its clearance may decrease in patients with hepatic impairment. Initiate therapy with a lower than usual dosage and titrate carefully while regularly evaluating for respiratory depression, sedation, and hypotension.
B 案中文:肝功能不全（§8.6）：因羥考酮主要經肝臟廣泛代謝，肝功能不全病人清除率可能下降。應以低於常規劑量起始並謹慎調整劑量，同時定期評估呼吸抑制、鎮靜與低血壓等不良事件。

### C3-Q2-7|drug.clonidine|可樂定 Clonidine|tablet / oral
標籤:CLONIDINE HYDROCHLORIDE TABLET [MAJOR PHARMACEUTICALS];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8171776a-dd14-4dcc-8860-3c27d8ea9504
欄位:renal_considerations|性質:劑量
線上英文:Reduce dose and adjust frequency in renal impairment.
線上中文:(沒有,畫面只有英文)
標籤原文:§Renal Impairment「Patients with renal impairment may benefit from a lower initial dose」;§同上「there is no need to give supplemental clonidine following dialysis」
差異:標籤沒有「調整頻次」
A 案英文:Patients may benefit from a lower initial dose; monitor carefully. No supplemental dose is needed after hemodialysis.
A 案中文:可能適合較低的起始劑量,並仔細監測。血液透析後不需補充劑量。
B 案英文:Patients with renal impairment may benefit from a lower initial dose; monitor blood pressure carefully (label does not specify a fixed dosing-frequency adjustment).
B 案中文:腎功能不全患者可能適合以較低起始劑量開始，並審慎監測血壓（藥品標籤未規定固定調整給藥頻次）。

### C3-Q3-1|drug.carbamazepine|卡馬西平 Carbamazepine|tablet / oral
標籤:同上一條同藥
欄位:renal_considerations|性質:監測
線上英文:Monitor renal function and serum sodium; clearance may be altered.
線上中文:(沒有,畫面只有英文)
標籤原文:§PRECAUTIONS, Laboratory Tests「Baseline and periodic complete urinalysis and BUN determinations are recommended for patients treated with this agent because of observed renal dysfunction」
差異:標籤沒有「清除率可能改變」。(血鈉監測若要留,需另附低血鈉來源)
A 案英文:Baseline and periodic urinalysis and BUN are recommended.
A 案中文:建議基線與定期做尿液檢查與 BUN。
B 案英文:Obtain baseline and periodic complete urinalysis and BUN determinations per label precautions; monitor serum sodium for hyponatremia/SIADH.
B 案中文:依仿單注意事項，應於用藥前及治療期間定期進行完整尿液檢查與血中尿素氮檢測；並監測血鈉以防低血鈉或抗利尿激素分泌不當症候群。

### C3-Q3-2|drug.prazosin|哌唑嗪 Prazosin|capsule / oral
標籤:PRAZOSIN HYDROCHLORIDE CAPSULE [REMEDYREPACK INC.];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2f86fc8e-71c1-4749-b67e-86d86cf1d984
欄位:renal_considerations|性質:無來源
線上英文:Initiate at lowest dose in renal impairment due to increased sensitivity.
線上中文:(沒有,畫面只有英文)
標籤原文:(標籤裡找不到支持這句的文字)
差異:標籤全文沒有腎功能不全的劑量建議
A 案英文:(清空)
A 案中文:(清空)
B 案英文:Specific renal impairment dosing recommendations are not stated in the cited DailyMed label; consult current clinical prescribing references when initiating or titrating in renal disease.
B 案中文:所引 DailyMed 仿單未載明腎功能不全之具體劑量調整建議；腎臟疾病病人起始或調整劑量時應參照現行臨床處方指引。

### C3-Q3-3|drug.prazosin|哌唑嗪 Prazosin|capsule / oral
標籤:同上一條同藥
欄位:hepatic_considerations|性質:無來源
線上英文:Reduce dose in hepatic impairment due to decreased drug clearance.
線上中文:(沒有,畫面只有英文)
標籤原文:(標籤裡找不到支持這句的文字)
差異:標籤全文沒有肝功能不全的劑量建議(只在不良反應列 liver function abnormalities)
A 案英文:(清空)
A 案中文:(清空)
B 案英文:Specific hepatic impairment dosing recommendations are not stated in the cited DailyMed label; consult current clinical prescribing references when initiating or titrating in hepatic disease.
B 案中文:所引 DailyMed 仿單未載明肝功能不全之具體劑量調整建議；肝臟疾病病人起始或調整劑量時應參照現行臨床處方指引。

### C3-Q3-4|drug.albuterol|沙丁胺醇 Albuterol|metered aerosol / inhalation
標籤:ALBUTEROL SULFATE AEROSOL, METERED [NUCARE PHARMACEUTICALS, INC.];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=583c6408-45cc-9121-e063-6294a90afcc4
欄位:renal_considerations|性質:無來源的保證
線上英文:No dosage adjustment necessary; monitor in severe renal impairment.
線上中文:(沒有,畫面只有英文)
標籤原文:(標籤裡找不到支持這句的文字)
差異:標籤全文沒有出現 renal 或 kidney;卡片寫「無須調整」是正面保證
A 案英文:(清空)
A 案中文:(清空)
B 案英文:Renal impairment dosing is not stated in the cited DailyMed label; absence of label guidance does not imply no adjustment is needed—consult current clinical prescribing references.
B 案中文:所引 DailyMed 仿單未載明腎功能不全之劑量調整建議；仿單未記載不等於無須調整，應參照現行臨床處方指引評估。

### C3-Q3-5|drug.gabapentin|加巴噴丁 Gabapentin|capsule / oral
標籤:GABAPENTIN CAPSULE [AMNEAL PHARMACEUTICALS LLC];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=507bf6d0-e7a2-413d-9848-cd2445a1411d
欄位:hepatic_considerations|性質:無來源的保證
線上英文:No dosage adjustment required (drug is not metabolized by the liver).
線上中文:(沒有,畫面只有英文)
標籤原文:§12.3「Because gabapentin is not metabolized, no study was performed in patients with hepatic impairment」
差異:標籤是「沒有研究」,卡片寫成「無須調整」
A 案英文:Not metabolized by the liver; not studied in hepatic impairment.
A 案中文:不經肝臟代謝;沒有肝功能不全病人的研究。
B 案英文:Because gabapentin is not metabolized in the liver, studies in patients with hepatic impairment were not conducted (labeling does not state "no dose adjustment required").
B 案中文:因加巴噴丁不經肝臟代謝，藥品標籤未於肝功能不全患者進行相關研究（標籤未寫「無須調整劑量」）。

### C3-Q3-6|drug.metoprolol|美托洛爾 Metoprolol|succinate ER tablet (TOPROL XL) / oral
標籤:TOPROL XL (METOPROLOL SUCCINATE) TABLET, EXTENDED RELEASE;https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=151079c5-6360-45ed-8118-885543d6a4ad
欄位:monitoring_requirements|性質:監測
線上英文:Monitor blood pressure, heart rate, and ECG during dosage titration.
線上中文:(沒有,畫面只有英文)
標籤原文:§5.4「Monitor heart rate in patients receiving metoprolol succinate」
差異:標籤沒有提到例行 ECG
A 案英文:Monitor heart rate and blood pressure during dosage titration.
A 案中文:劑量調整期間監測心率與血壓。
B 案英文:Monitor heart rate and blood pressure during initiation and dose titration, and watch for signs of worsening heart failure or bronchospasm.
B 案中文:起始用藥與劑量調整期間監測心率與血壓，並觀察是否有心臟衰竭惡化或支氣管痙攣徵象。

### C3-Q3-7|drug.metoprolol|美托洛爾 Metoprolol|succinate ER tablet (TOPROL XL) / oral
標籤:同上一條同藥
欄位:hepatic_considerations|性質:劑量
線上英文:Consider lower initial dose in severe hepatic impairment due to decreased CYP2D6 clearance.
線上中文:(沒有,畫面只有英文)
標籤原文:§8.6「No studies have been performed with metoprolol succinate extended-release tablets in patients with hepatic impairment」;§8.6「blood levels are likely to increase substantially with poor hepatic function」;§8.6「initiate therapy at doses lower than those recommended for a given indication; and increase doses gradually in patients with impaired hepatic function」
差異:卡片限「重度」才低劑量;標籤是肝功能不全就要低劑量起始
A 案英文:Not studied in hepatic impairment; blood levels are likely to rise. Start low, increase gradually and monitor closely.
A 案中文:沒有肝功能不全病人的研究;血中濃度可能上升。低劑量起始、逐步增加並密切監測。
B 案英文:Not formally studied in hepatic impairment; blood levels of metoprolol are likely to increase substantially in patients with hepatic impairment. Initiate at doses lower than those recommended for a given indication and increase gradually.
B 案中文:尚未於肝功能不全族群進行正式研究；肝功能受損時美托洛爾血中濃度可能明顯上升，應以低於一般適應症建議之劑量起始並緩慢調升。

### C3-Q3-8|drug.cyclobenzaprine|環苯扎林 Cyclobenzaprine|tablet, film coated / oral
標籤:CYCLOBENZAPRINE HYDROCHLORIDE TABLET, FILM COATED [REMEDYREPACK INC.];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=b09ca979-ab6b-441b-a66f-41ca32eae6cb
欄位:monitoring_requirements|性質:高齡用藥
線上英文:Intended for short-term use only (typically 2–3 weeks). Monitor for excessive sedation, anticholinergic effects (urinary retention, blurred vision, dry mouth, confusion—avoid in older adults per Beers criteria), serotonin syndrome with serotonergic agents, and cardiac arrhythmias/conduction abnormalities.
線上中文:僅供短期使用（通常 2–3 週）。監測過度嗜睡、抗膽鹼副作用（尿瀦留、視力模糊、譫妄——高齡者依 Beers 準則多建議避免）、血清素症候群及心律傳導異常。
標籤原文:§Use in the Elderly「therapy with cyclobenzaprine hydrochloride in the elderly should be initiated with a 5 mg dose and titrated slowly upward」
差異:標籤沒有提到 Beers 準則;標籤對高齡是 5 mg 起始、慢慢加
A 案英文:Intended for short-term use only (typically 2–3 weeks). In older adults start at 5 mg and titrate slowly. Monitor for excessive sedation, anticholinergic effects (urinary retention, blurred vision, dry mouth, confusion), serotonin syndrome with serotonergic agents, and cardiac arrhythmias/conduction abnormalities.
A 案中文:只供短期使用(通常 2–3 週)。高齡者從 5 mg 開始、慢慢調整。監測過度鎮靜、抗膽鹼作用(尿瀦留、視力模糊、口乾、意識混亂)、併用血清素藥物時的血清素症候群,以及心律不整與傳導異常。
B 案英文:Intended for short-term use only (typically 2–3 weeks). Monitor for excessive sedation, anticholinergic effects (urinary retention, blurred vision, dry mouth, confusion—elderly patients are at higher risk of CNS and anticholinergic adverse events), serotonin syndrome with serotonergic agents, and cardiac arrhythmias/conduction abnormalities.
B 案中文:僅限短期使用（通常 2 至 3 週）。監測過度鎮靜、抗膽鹼副作用（尿瀦留、視力模糊、口乾、意識混亂，高齡患者中樞與抗膽鹼不良反應風險較高）、併用促血清素藥物之血清素症候群，以及心律不整與傳導異常。

### C3-Q3-9|drug.acetaminophen|乙醯胺酚(對乙醯胺基酚) Acetaminophen|500 mg gelcap OTC / oral
標籤:Timely Extra Strength Acetaminophen 500 mg Gelcaps [TIME CAP LABORATORIES, INC.];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=58840cf4-aceb-c7cf-e063-6294a90a5ff4
欄位:monitoring_requirements|性質:劑量上限
線上英文:Verify total 24-hour acetaminophen intake from ALL single-ingredient and combination OTC/prescription products (do not exceed labeled adult daily maximum—commonly 3,000–4,000 mg/day, lower in hepatic impairment or chronic alcohol use); monitor AST/ALT and bilirubin in patients with liver disease or suspected overdose.
線上中文:務必加總所有單方與複方成藥／處方藥的 24 小時總劑量（成人不超過標示日上限，肝病或長期飲酒者須更嚴格減量）；肝病或疑過量者須監測 AST/ALT 與膽紅素。
標籤原文:§Warnings (Drug Facts)「more than 4,000 mg of acetaminophen in 24 hours」;§同上「3 or more alcoholic drinks every day while using this product」
差異:標籤只寫 4,000 mg,沒有 3,000。改掉 3,000 會不會讓高風險者低估,請裁定
A 案英文:Verify total 24-hour acetaminophen intake from ALL single-ingredient and combination OTC/prescription products; do not exceed the labeled maximum (this label: 4,000 mg in 24 hours). Severe liver damage risk is higher with 3 or more alcoholic drinks a day; ask a doctor before use in liver disease. Monitor AST/ALT and bilirubin in patients with liver disease or suspected overdose.
A 案中文:核對 24 小時內所有單方與複方、成藥與處方藥的乙醯胺酚總量,不超過標籤上限(這份標籤是 24 小時 4,000 mg)。每天喝 3 杯以上酒精飲料者,嚴重肝損傷風險較高;有肝病者用前先問醫師。肝病或疑似過量時監測 AST/ALT 與膽紅素。
B 案英文:Reconcile total acetaminophen intake from all single-ingredient and combination OTC/prescription products over 24 hours; FDA Drug Facts labeling warns not to exceed 4,000 mg in 24 hours and warns of severe liver damage with concomitant heavy alcohol use (3 or more alcoholic drinks daily) or liver disease.
B 案中文:核對過去 24 小時內所有單方與複方非處方／處方藥品之總乙醯胺酚攝取量；藥品標籤警語載明 24 小時內不可超過 4,000 毫克，並警示併用大量飲酒（每日三杯以上酒精飲料）或肝病者具嚴重肝損傷風險。

### C3-Q3-10|drug.simvastatin|辛伐他汀 Simvastatin|tablet, film coated (ZOCOR) / oral
標籤:ZOCOR (SIMVASTATIN) TABLET, FILM COATED [ORGANON LLC];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=8f55d5de-5a4f-4a39-8c84-c53976dd6af9
欄位:monitoring_requirements|性質:監測
線上英文:Assess fasting lipid panel at baseline and 4–12 weeks after initiation/titration, baseline liver enzymes (and as clinically indicated for hepatotoxicity signs), and counsel patients to report unexplained muscle pain, tenderness, or weakness promptly (check CK if myopathy suspected).
線上中文:用藥前與調量後 4–12 週追蹤血脂，檢查基線肝功能（有肝損症狀時再驗），並提醒出現不明原因肌肉痠痛、壓痛或無力須立即回報評估肌酸激酶（CK）。
標籤原文:§2.1「Assess LDL-C when clinically appropriate, as early as 4 weeks after initiating ZOCOR, and adjust the dosage if necessary」
差異:標籤沒有 4–12 週或空腹
A 案英文:Assess LDL-C when clinically appropriate, as early as 4 weeks after starting; check liver enzymes at baseline and as clinically indicated; tell patients to report unexplained muscle pain, tenderness, or weakness promptly (check CK if myopathy is suspected).
A 案中文:臨床適當時評估 LDL-C,最早可在開始用藥 4 週後;基線與臨床需要時檢查肝酵素;請病人一有不明原因的肌肉疼痛、壓痛或無力就立即告知(懷疑肌病變時驗 CK)。
B 案英文:Assess LDL-C as early as 4 weeks after initiation and adjust dosage if necessary; obtain liver enzyme testing before initiating therapy and as clinically indicated thereafter, and counsel patients to report unexplained muscle pain, tenderness, or weakness promptly (evaluate CK if myopathy is suspected).
B 案中文:起始治療或調量後最早 4 週評估低密度脂蛋白膽固醇（LDL-C）並視需要調整劑量；治療前檢測肝臟酵素並依臨床指徵追蹤，且衛教病人若出現不明原因肌肉疼痛、壓痛或無力須立即回報（疑肌病變時評估肌酸激酶 CK）。

### C3-Q4-1|drug.atropine|阿托品 Atropine|1% ophthalmic solution / ophthalmic
標籤:ATROPINE (ATROPINE SULFATE) SOLUTION/ DROPS [GLAND PHARMA LIMITED];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a116af5c-ba4c-408c-9a02-4bc33772aa8d
欄位:monitoring_requirements|性質:來源劑型不符
線上英文:Monitor heart rate, blood pressure, pupil size, body temperature, urinary output, and bowel sounds.
線上中文:(沒有,畫面只有英文)
標籤原文:§2 (injection label)「Titrate based on heart rate, PR interval, blood pressure and symptoms」;§5.4 (injection label)「Atropine may lead to complete urinary retention in patients with prostatic hypertrophy」;§5.2 (cited ophthalmic label)「Elevations in blood pressure from systemic absorption has been reported」
差異:卡片內容是全身給藥,引用的卻是 1% 眼藥水標籤;改引注射劑標籤
A 案英文:Injection: titrate to heart rate, PR interval, blood pressure and symptoms. Watch for urinary retention in prostatic hypertrophy, acute glaucoma, and heat intolerance from reduced sweating.
A 案中文:注射劑:依心率、PR 間期、血壓與症狀調整劑量。攝護腺肥大者留意尿瀦留;另留意急性青光眼,以及出汗減少造成的不耐熱。
B 案英文:Per systemic IV atropine sulfate labeling (Medefil SPL): titrate based on heart rate, PR interval, blood pressure, and clinical symptoms; monitor for tachycardia, arrhythmias, elevated intraocular pressure/acute glaucoma, urinary retention, and CNS anticholinergic effects (card legacy ophthalmic drops SPL does not apply to systemic monitoring).
B 案中文:依全身性靜脈注射阿托品仿單（Medefil SPL）：依心率、PR 間期、血壓與臨床症狀調整劑量，並監測心搏過速、心律不整、眼壓升高／急性青光眼、尿瀦留及中樞抗膽鹼副作用（註：原卡誤引眼藥水仿單，已更正為靜脈注射劑型仿單）。

### C3-Q4-2|drug.atropine|阿托品 Atropine|1% ophthalmic solution / ophthalmic
標籤:同上一條同藥
欄位:renal_considerations|性質:無來源
線上英文:Use caution in renal impairment due to reduced clearance.
線上中文:(沒有,畫面只有英文)
標籤原文:§8 (injection label)「reflecting the greater frequency of decreased hepatic, renal, or cardiac function, and of concomitant disease」
差異:眼藥水標籤全文沒有 renal;注射劑標籤只在高齡段泛稱
A 案英文:(清空)
A 案中文:(清空)
B 案英文:Renal impairment dosing is not specifically stated in the cited DailyMed label; absence of label guidance does not establish unchanged clearance—consult current clinical prescribing references.
B 案中文:所引 DailyMed 仿單未具體載明腎功能不全之劑量調整建議；仿單未記載不等於清除率不受影響，應參照現行臨床處方指引評估。

### C3-Q4-3|drug.atropine|阿托品 Atropine|1% ophthalmic solution / ophthalmic
標籤:同上一條同藥
欄位:hepatic_considerations|性質:無來源
線上英文:No specific dosage adjustment guidelines reported.
線上中文:(沒有,畫面只有英文)
標籤原文:(標籤裡找不到支持這句的文字)
差異:兩份標籤都沒有肝功能劑量指引
A 案英文:(清空)
A 案中文:(清空)
B 案英文:No specific hepatic dosage adjustment guidance is stated in the systemic IV atropine sulfate labeling (Medefil SPL; corrected from ophthalmic drops label).
B 案中文:全身性靜脈注射阿托品仿單（Medefil SPL）未載明特定肝功能劑量調整指引（已由原誤引之眼藥水仿單更正為靜脈注射劑型仿單）。

### C3-Q5-1|drug.lisinopril|李斯諾普 Lisinopril|tablet / oral
標籤:同上一條同藥
欄位:pregnancy_lactation|性質:黑框警告
線上英文:Boxed warning for fetal toxicity (Category D in 2nd/3rd trimesters). Discontinue immediately if pregnancy detected.
線上中文:(沒有,畫面只有英文)
標籤原文:§Boxed Warning「When pregnancy is detected, discontinue lisinopril as soon as possible」;§5.1「during the second and third trimesters of pregnancy reduces fetal renal function and increases fetal and neonatal morbidity and death」
差異:標籤沒有字母分級
A 案英文:Boxed warning: fetal toxicity. Use in the second and third trimesters reduces fetal renal function and increases fetal and neonatal morbidity and death. When pregnancy is detected, discontinue as soon as possible.
A 案中文:黑框警語:胎兒毒性。第二、三孕期使用會降低胎兒腎功能,並增加胎兒與新生兒的併發症與死亡。發現懷孕應儘快停藥。
B 案英文:Boxed warning for fetal toxicity (§8.1 Pregnancy): lisinopril can cause fetal harm; use of drugs acting on the renin-angiotensin system during the second and third trimesters reduces fetal renal function and increases fetal and neonatal morbidity and death. Discontinue lisinopril as soon as pregnancy is detected.
B 案中文:胎兒毒性黑框警語（§8.1 懷孕）：賴諾普利可致胎兒傷害；妊娠第二與第三孕期使用作用於腎素—血管張力素系統藥物會降低胎兒腎功能並增加胎兒與新生兒病殘與死亡風險。一旦發現懷孕應立即停藥。

### C3-Q5-2|drug.metoprolol|美托洛爾 Metoprolol|succinate ER tablet (TOPROL XL) / oral
標籤:同上一條同藥
欄位:pregnancy_lactation|性質:警告
線上英文:Pregnancy Category C; may cause fetal bradycardia and hypoglycemia near term.
線上中文:(沒有,畫面只有英文)
標籤原文:§8.1「Metoprolol crosses the placenta」;§8.1「may be at risk for hypotension, hypoglycemia, bradycardia, and respiratory depression」
差異:標籤沒有字母分級;卡片漏了新生兒低血壓與呼吸抑制
A 案英文:Crosses the placenta. Neonates exposed during pregnancy may have hypotension, hypoglycemia, bradycardia and respiratory depression; observe and manage accordingly.
A 案中文:可通過胎盤。孕期暴露的新生兒可能出現低血壓、低血糖、心搏過緩與呼吸抑制,須觀察並處置。
B 案英文:Pregnancy (§8.1): published observational studies have not demonstrated a drug-associated risk of major birth defects or miscarriage, though untreated maternal hypertension or heart failure carries maternal-fetal risks. Neonates born to mothers receiving metoprolol at delivery may be at risk for hypotension, hypoglycemia, bradycardia, and respiratory depression and should be monitored accordingly.
B 案中文:懷孕期（§8.1）：已發表觀察性研究未顯示與重大先天缺陷或流產具藥物相關風險，惟未治療之母體高血壓或心衰竭具母胎風險。分娩期母體使用美托洛爾之新生兒出生後可能出現低血壓、低血糖、心搏過緩與呼吸抑制，應密切觀察。

### C3-Q5-3|drug.aspirin|阿斯匹靈 Aspirin|81 mg coated tablet OTC / oral
標籤:ASPIRIN 81 MG (ASPIRIN) TABLET, COATED [HAWAII REPACK, INC.];https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ac94cce3-9a39-41de-bb8b-10a5e5b8e83b
欄位:monitoring_requirements|性質:內部文字
線上英文:OTC 81 mg Drug Facts scope only (no routine INR/aPTT monitoring): watch for stomach bleeding warning signs (feeling faint, bloody/black stools, vomiting blood, persistent stomach pain), severe allergic reaction (hives, facial swelling, shock, asthma/wheezing), or ringing in ears/hearing loss — stop use and seek medical evaluation promptly. Professional antiplatelet monitoring and graded drug interactions remain pending designation of a professional Rx monograph.
線上中文:【OTC 81 mg Drug Facts 範圍，無常規 INR/aPTT】監測胃出血警訊（頭暈欲厥、血便／黑便、吐血、持續胃痛）、嚴重過敏反應（蕁麻疹、臉腫、休克、氣喘喘鳴）與耳鳴／聽力下降，出現即停藥就醫。專業處方級抗血小板機轉與分級交互作用與 OTC 分層管理，待 SOL 核定專業來源後補齊。
標籤原文:§Stop use (Drug Facts)「feel faint, have bloody or black stools, vomit blood, have stomach pain that does not get better」
差異:最後一句是內部流程文字,不該給讀者看
A 案英文:Scope: OTC 81 mg Drug Facts only (no routine INR/aPTT monitoring). Watch for stomach bleeding warning signs (feeling faint, bloody/black stools, vomiting blood, persistent stomach pain), severe allergic reaction (hives, facial swelling, shock, asthma/wheezing), or ringing in ears/hearing loss — stop use and seek medical evaluation promptly.
A 案中文:範圍:只依 81 mg 成藥標籤(不需常規監測 INR/aPTT)。留意胃出血警訊(頭昏、血便或黑便、吐血、胃痛不止)、嚴重過敏(蕁麻疹、臉部腫脹、休克、氣喘/喘鳴),或耳鳴、聽力下降:停止使用並立即就醫。
B 案英文:OTC 81 mg Drug Facts scope only (no routine INR/aPTT monitoring): watch for stomach bleeding warning signs (feeling faint, bloody or black stools, vomiting blood, persistent stomach pain), severe allergic reaction (hives, facial swelling, shock, asthma/wheezing), or ringing in ears/hearing loss — stop use and seek medical evaluation promptly.
B 案中文:僅屬非處方 81 毫克標示範圍（無常規凝血數值監測）：留意胃出血警訊（暈厥感、血便或黑便、吐血、持續胃痛）、嚴重過敏反應（蕁麻疹、臉部腫脹、休克、氣喘或喘鳴），或耳鳴與聽力下降——出現時應立即停用並就醫評估。

### C3-Q6-1|drug.phenelzine|苯乙肼 Phenelzine|tablet, film coated / oral
標籤:同上一條同藥
欄位:contraindications|性質:禁忌
線上英文:Pheochromocytoma / Congestive heart failure or severe renal disease / Concomitant use of sympathomimetics, SSRIs, SNRIs, TCAs, meperidine, dextromethorphan, or tyramine-rich foods / Severe hepatic impairment
線上中文:嗜鉻細胞腫 / 充血性心衰竭或嚴重腎臟疾病 / 併用交感神經刺激劑、SSRI、SNRI、TCA、Meperidine、Dextromethorphan 或富含酪胺食物 / 嚴重肝功能受損
標籤原文:§CONTRAINDICATIONS「severe renal impairment or renal disease, a history of liver disease, or abnormal liver function tests」
差異:補題:禁忌欄本身也只寫 severe renal disease 與 Severe hepatic impairment,和 Q1-1、Q1-2 同一個漏洞
A 案英文:Replace items: "Congestive heart failure or severe renal disease" → "Congestive heart failure", "Severe renal impairment or renal disease"; "Severe hepatic impairment" → "History of liver disease or abnormal liver function tests".
A 案中文:兩條改成:「鬱血性心衰竭」「嚴重腎功能不全或腎臟疾病」「有肝病史或肝功能檢查異常」。

## C3-Q7　禁忌欄少列標籤明列的禁忌(12/24 晚上全部 65 張線上西藥對標籤禁忌節後補題;這幾條沒有 B 案)

### C3-Q7-1|drug.heparin|肝素 Heparin|injection / intravenous, subcutaneous
標籤:HEPARIN SODIUM INJECTION, SOLUTION [CARDINAL HEALTH 107, LLC]|https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9ea0a519-dc7c-42e3-939e-2a7c80eedd25
欄位:contraindications|性質:禁忌
線上英文:Severe thrombocytopenia / Known hypersensitivity to heparin or pork products / When suitable blood coagulation tests cannot be performed at appropriate intervals / An uncontrolled active bleeding state, except when due to disseminated intravascular coagulation
線上中文:嚴重血小板減少 / 對肝素或豬類製品過敏 / 無法在適當間隔進行合適凝血檢驗時 / 無法控制的活動性出血,但因瀰漫性血管內凝血(DIC)所致者除外
標籤原文:§4「History of heparin-induced thrombocytopenia and heparin-induced thrombocytopenia and thrombosis」
差異:標籤把曾有 HIT／HITT 列為第一條禁忌,卡上禁忌欄只有「嚴重血小板減少」。血小板已回升、但曾有 HIT 的人會被漏掉。警語欄有講 HIT,但沒說有病史就禁用。
A 案英文(整欄):History of heparin-induced thrombocytopenia (HIT) or heparin-induced thrombocytopenia and thrombosis (HITT) / Severe thrombocytopenia / Known hypersensitivity to heparin or pork products / When suitable blood coagulation tests cannot be performed at appropriate intervals / An uncontrolled active bleeding state, except when due to disseminated intravascular coagulation
A 案中文(整欄):曾有肝素誘發性血小板低下症(HIT)或合併血栓(HITT)病史 / 嚴重血小板減少 / 對肝素或豬類製品過敏 / 無法在適當間隔進行合適凝血檢驗時 / 無法控制的活動性出血,但因瀰漫性血管內凝血(DIC)所致者除外

### C3-Q7-2|drug.carvedilol|卡維地洛 Carvedilol|tablet, film coated / oral
標籤:CARVEDILOL tablet, film coated [Zydus Pharmaceuticals USA Inc.]|https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=32098c09-7580-4975-a3e1-31b619c04c69
欄位:contraindications|性質:禁忌
線上英文:Bronchial asthma or related bronchospastic conditions / Second- or third-degree AV block without functioning pacemaker / Sick sinus syndrome without functioning pacemaker / Cardiogenic shock or decompensated heart failure requiring IV inotropic therapy / Severe bradycardia
線上中文:支氣管哮喘或相關支氣管痙攣疾病 / 無功能心律器的二度或三度房室傳導阻滯 / 無功能心律器的病竇症候群 / 心原性休克或需靜脈正性肌力藥物的失代償性心衰竭 / 嚴重心跳過緩
標籤原文:§4「Patients with severe hepatic impairment」「Patients with a history of a serious hypersensitivity reaction」「Severe bradycardia (unless a permanent pacemaker is in place)」
差異:缺「嚴重肝功能不全」與「嚴重過敏史」兩條。另外標籤的節律器例外只寫在嚴重心跳過緩,卡上卻把例外寫在房室傳導阻滯與病竇症候群,等於放寬。
A 案英文(整欄):Bronchial asthma or related bronchospastic conditions / Second- or third-degree AV block / Sick sinus syndrome / Severe bradycardia (unless a permanent pacemaker is in place) / Cardiogenic shock or decompensated heart failure requiring IV inotropic therapy / Severe hepatic impairment / History of a serious hypersensitivity reaction (e.g., Stevens-Johnson syndrome, anaphylaxis, angioedema) to carvedilol or any component
A 案中文(整欄):支氣管氣喘或相關支氣管痙攣疾病 / 二度或三度房室傳導阻滯 / 病竇症候群 / 嚴重心跳過緩(已裝永久性心律調節器者除外) / 心因性休克,或需靜脈強心藥物的失代償性心衰竭 / 嚴重肝功能不全 / 對 carvedilol 或任何成分曾有嚴重過敏反應(如史蒂芬強生症候群、過敏性休克、血管性水腫)

### C3-Q7-3|drug.phenytoin|苯妥英 Phenytoin|capsule, extended release / oral
標籤:PHENYTOIN SODIUM CAPSULE, EXTENDED RELEASE [A-S MEDICATION SOLUTIONS]|https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ef4e97a7-cd18-47a9-a016-2eca5481a87e
欄位:contraindications|性質:禁忌
線上英文:Sinus bradycardia, sinoatrial block, 2nd or 3rd degree AV block / Stokes-Adams syndrome / Hypersensitivity to phenytoin or other hydantoins
線上中文:竇性心跳過緩、竇房阻滯、二度或三度房室傳導阻滯 / 斯托克氏-亞當斯症候群 (Stokes-Adams) / 對苯妥英或其他乙內醯脲類過敏
標籤原文:§4「A history of prior acute hepatotoxicity attributable to phenytoin」「Coadministration with delavirdine」
差異:缺「曾因 phenytoin 急性肝毒性」與「併用 delavirdine」。卡上的心跳過緩、傳導阻滯、Stokes-Adams 不在這份口服膠囊標籤的禁忌節,請裁要不要標明只適用靜脈注射。
A 案英文(整欄):History of prior acute hepatotoxicity attributable to phenytoin / Coadministration with delavirdine / Hypersensitivity to phenytoin or other hydantoins / Intravenous phenytoin: sinus bradycardia, sinoatrial block, 2nd or 3rd degree AV block; Stokes-Adams syndrome
A 案中文(整欄):曾發生可歸因於 phenytoin 的急性肝毒性 / 併用 delavirdine / 對苯妥英或其他乙內醯脲類過敏 / 靜脈注射劑型:竇性心跳過緩、竇房阻滯、二度或三度房室傳導阻滯;斯托克氏-亞當斯症候群 (Stokes-Adams)

### C3-Q7-4|drug.carbamazepine|卡馬西平 Carbamazepine|tablet / oral
標籤:CARBAMAZEPINE TABLET [REMEDYREPACK INC.]|https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=52cf3ba9-0a7c-4809-830e-af93d1532726
欄位:contraindications|性質:禁忌
線上英文:History of bone marrow depression / Hypersensitivity to carbamazepine or tricyclic compounds / Co-administration with or within 14 days of MAOIs
線上中文:骨髓抑制病史 / 對卡馬西平或三環類化合物過敏 / 併用或 14 天內曾使用 MAO 抑制劑
標籤原文:§CONTRAINDICATIONS「Coadministration of carbamazepine with nefazodone is contraindicated」
差異:缺「併用 nefazodone」。
A 案英文(整欄):History of bone marrow depression / Hypersensitivity to carbamazepine or tricyclic compounds / Co-administration with or within 14 days of MAOIs / Coadministration with nefazodone
A 案中文(整欄):骨髓抑制病史 / 對卡馬西平或三環類化合物過敏 / 併用或 14 天內曾使用 MAO 抑制劑 / 併用 nefazodone

### C3-Q7-5|drug.propranolol|普萘洛爾 Propranolol|tablet / oral
標籤:PROPRANOLOL HYDROCHLORIDE TABLET [REMEDYREPACK INC.]|https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=1cd914b6-b250-4b11-8404-41db3589361e
欄位:contraindications|性質:禁忌
線上英文:Asthma, COPD, or history of severe bronchospasm / Sinus bradycardia, 2nd or 3rd degree AV block, cardiogenic shock / Decompensated heart failure
線上中文:氣喘、COPD 或嚴重支氣管痙攣病史 / 竇性心跳過緩、二度或三度房室傳導阻滯、心源性休克 / 失代償性心衰竭
標籤原文:§CONTRAINDICATIONS「in patients with known hypersensitivity to propranolol hydrochloride」
差異:缺「對 propranolol 過敏」。
A 案英文(整欄):Asthma, COPD, or history of severe bronchospasm / Sinus bradycardia, 2nd or 3rd degree AV block, cardiogenic shock / Decompensated heart failure / Known hypersensitivity to propranolol hydrochloride
A 案中文(整欄):氣喘、COPD 或嚴重支氣管痙攣病史 / 竇性心跳過緩、二度或三度房室傳導阻滯、心源性休克 / 失代償性心衰竭 / 已知對 propranolol 過敏

### C3-Q7-6|drug.diltiazem|地爾硫卓 Diltiazem|tablet / oral
標籤:DILTIAZEM HYDROCHLORIDE tablet [ScieGen Pharmaceuticals, Inc.]|https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=196fc367-330e-4d15-b1d6-084ad3f97ae7
欄位:contraindications|性質:禁忌
線上英文:Sick sinus syndrome (except with functioning pacemaker) / Second- or third-degree AV block (except with functioning pacemaker) / Severe hypotension (systolic < 90 mmHg) / Acute myocardial infarction with pulmonary congestion / Concomitant IV beta-blockers
線上中文:病竇症候群（有功能心律器除外） / 二度或三度房室傳導阻滯（有功能心律器除外） / 嚴重低血壓（收縮壓<90 mmHg） / 伴肺充血的急性心肌梗塞 / 禁止與靜脈注射β阻斷劑合用
標籤原文:§CONTRAINDICATIONS「Patients who have demonstrated hypersensitivity to the drug」
差異:缺「對本藥過敏」。
A 案英文(整欄):Sick sinus syndrome (except with functioning pacemaker) / Second- or third-degree AV block (except with functioning pacemaker) / Severe hypotension (systolic < 90 mmHg) / Acute myocardial infarction with pulmonary congestion / Concomitant IV beta-blockers / Demonstrated hypersensitivity to diltiazem
A 案中文(整欄):病竇症候群（有功能心律器除外） / 二度或三度房室傳導阻滯（有功能心律器除外） / 嚴重低血壓（收縮壓<90 mmHg） / 伴肺充血的急性心肌梗塞 / 禁止與靜脈注射β阻斷劑合用 / 曾對 diltiazem 過敏
