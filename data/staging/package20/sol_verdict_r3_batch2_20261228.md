# SOL 第三輪裁定原文 batch2(2026-12-28,對 613087a9)

對話 6b335f5f-6fd8-83e8-b1c0-149fa25d2e10;以下逐字取自頁面文字。裁定不是入庫核准檔。

---

SOL 正式裁定｜Package 20 第三輪複審・第二批

審核分支： claude/p20-r4-edits-20261228

Commit： 613087a9

審核範圍： 病症 2 張、經外奇穴 1 張、補充劑 8 張，共 11 張。

審核方式： 對照 R2 原裁定及 R3 完整卡片，重新檢查醫學內容、臨床安全、中英文一致性及來源適切性。

雙項 APPROVE
5 / 11
內容審核通過
仍須修正
6 / 11
等待定稿
REJECT
0
無須整卡重建

上一輪主要修正已經落實。本輪不因單純文字優化而扣留卡片，但仍有幾項涉及安全指示、證據表述及結構化資料語意的問題需要修正。

以下陣列索引採用 0-based index。

一、病症卡
01｜cond.measles — 麻疹

Revision 4

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

必改：2 項

已通過

MMR 疫苗效力及暴露後預防適應症。

嚴重免疫抑制者既往疫苗接種不排除 IG。

免疫失憶及併發症描述。

急救優先於口罩及隔離的原則。

移除 StatPearls、MMWR、MedlinePlus 三項舊來源的處理。

必改 1.1｜red_flags_zh/en[0].finding

中文將 seizures 寫成「癲癇」，是疾病與急性症狀的混淆；另外英文包含曾接種疫苗者的不典型表現，中文沒有。

中文定稿：

疑似或確診麻疹患者出現低血氧、呼吸困難、意識改變、嚴重嗜睡或癲癇發作（包括免疫功能低下或曾接種疫苗患者的不典型表現）。

英文定稿：

Suspected or confirmed measles with hypoxemia, respiratory distress, altered consciousness, severe lethargy, or seizures, including atypical presentations in immunocompromised or previously vaccinated patients.

來源：

https://www.cdc.gov/measles/hcp/clinical-overview/index.html

https://www.cdc.gov/epilepsy/first-aid-for-seizures/

必改 1.2｜統一普通隔離流程與急症優先順序

目前第一條 Emergency 已經修正，但第二條 Urgent 仍涵蓋「任何疑似麻疹病例」，包括可能需要立即急救的患者。

若系統獨立顯示第二條，仍可能造成流程衝突。

red_flags_zh/en[1].finding

中文：

門診發現疑似麻疹病例，包括典型發燒、呼吸道症狀及皮疹，或具有暴露史及不典型表現，但目前無立即危及生命的急症徵象。

英文：

Suspected measles identified in a clinical setting, including typical fever, respiratory symptoms and rash, or exposure history and atypical presentation, without immediately life-threatening emergency features.

red_flags_zh/en[1].recommended_action

中文：

立即採取空氣傳播隔離措施；患者能安全耐受時配戴醫用口罩，安排 AIIR 或暫時使用獨立關門房間，並預先通知接收醫療機構。所有進入人員須配戴經密合度測試的 N95 或更高等級呼吸防護具。立即通報當地公衛單位，不等待確診；患者離開後依換氣率決定房間空置時間，換氣條件不明時採兩小時保守原則。若出現急診紅旗，立即啟動 EMS（911），不得因隔離延誤急救。

英文：

Immediately implement airborne precautions. Provide a medical mask when safely tolerated, place the patient in an AIIR or temporarily in a private room with the door closed, and notify the receiving facility in advance. All entering personnel must wear a fit-tested N95 or higher-level respirator. Notify local public health immediately without waiting for confirmation. After departure, determine room clearance time according to ventilation, using a conservative two-hour interval when ventilation is unknown. If emergency red flags develop, activate EMS (911) immediately without delaying emergency care for isolation.

同步於 western_context 的隔離段落及 acupuncture_scope.precautions 加入以下共同句：

中文：患者僅在能安全耐受且不妨礙呼吸或急救時配戴醫用口罩；不得因感染控制流程延誤緊急救護。

EN: Apply a medical mask only when safely tolerated and when it does not interfere with breathing or emergency care; infection-control procedures must not delay emergency treatment.

來源：

https://www.cdc.gov/infection-control/hcp/measles/index.html

https://doh.wa.gov/public-health-provider-resources/notifiable-conditions/measles

CDC 的一般隔離流程包含口罩、AIIR、轉送，以及轉送時患者能耐受口罩的條件。
CDC
+1

非必改建議

將年齡風險界線與目前引用的 CDC Clinical Overview 統一為 >20 years。

02｜cond.implanted_devices — 體內植入裝置與醫美處置安全

Revision 4

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

必改：4 項

已通過

填充物注射風險與針灸穿刺既有填充物的證據已正確區分。

糖尿病、免疫抑制與操作風險拆成兩列的架構正確。

FDA 填充物器材頁面替換正確。

2005 年 Europace 的 ICD 不適當放電病例來源正確。

11 人心律調節器研究未被錯誤推廣至其他電子裝置。

PMID 25575769 確實支持糖尿病及免疫抑制與人工關節周圍感染的相關性。
pubmed.ncbi.nlm.nih.gov

必改 2.1｜risk_factors_zh/en[2].factor

目前內容是「須審慎評估，並嚴格遵守潔針技術」，但 direction 設為 increases，造成預防措施本身被標示成增加感染風險的語意問題。

中文定稿：

未經充分風險評估即在人工關節鄰近組織進行針刺，或未遵守潔針技術，屬應避免的操作風險。現有病例報告不足以量化針灸相關人工關節周圍感染的發生率。

英文定稿：

Needling adjacent to prosthetic joints without adequate risk assessment, or failure to adhere to Clean Needle Technique, represents an avoidable procedural risk. Existing case reports are insufficient to quantify the incidence of acupuncture-related periprosthetic joint infection.

結構化欄位維持：

direction: increases

modifiable: true

來源：

https://www.ccahm.org/Document.asp?DocID=10950

https://pubmed.ncbi.nlm.nih.gov/42077234/

必改 2.2｜電針限制的證據層級

CNT 第七版第 47 頁明確區分：

Critical： 心臟電子植入裝置患者避免軀幹電針。

Strongly Recommended： 心律調節器或其他電子植入裝置患者全身避免電針。

目前卡片只有「常規全身避免」以及「特殊需求專科評估」，沒有明確指出軀幹限制不可藉由例外評估而被解除。
ccahm.org

以下共同定稿適用於 western_context 和 acupuncture_scope.precautions 的電針段落。

中文定稿：

具植入式心臟電子裝置者須避免軀幹電針。具心律調節器、ICD 或其他植入式電子刺激裝置者，常規針灸門診應避免全身電針，包括遠端肢體。特殊治療需求須由相關專科與裝置管理團隊個別評估；此評估不代表已解除 CNT 的安全限制。

英文定稿：

Avoid electroacupuncture on the trunk in patients with implanted cardiac devices. Routine outpatient electroacupuncture should be avoided anywhere on the body, including distal limbs, in patients with pacemakers, ICDs, or other implanted electronic stimulators. Exceptional treatment considerations require individualized specialist and device-management assessment; such assessment does not override CNT safety restrictions.

來源：

CCAHM Clean Needle Technique Manual，第七版，2026 年 5 月更新，印刷頁 47。

https://www.ccahm.org/Document.asp?DocID=10950

必改 2.3｜醫美血管阻塞紅旗

FDA 使用的是 unusual pain，而非一定要達到 severe pain。不能要求患者疼痛達到劇烈程度才啟動急症評估。
FDA

red_flags_zh/en[0].finding 中文定稿：

胸痛、呼吸困難、昏厥、疑似氣胸、持續心律異常、疑似 ICD 異常放電；或醫美注射後出現異常疼痛、視力改變、注射部位附近皮膚蒼白、灰色或藍色變化、中風徵象、吞嚥困難、全身肌無力或呼吸困難。

英文定稿：

Chest pain, respiratory distress, syncope, suspected pneumothorax, persistent arrhythmia, or suspected inappropriate ICD discharge; or unusual pain, visual changes, white, gray or blue skin discoloration near an injection site, stroke symptoms, dysphagia, generalized weakness, or respiratory difficulty following an aesthetic injection.

western_context 的醫美紅旗段落同步使用上述標準。

來源：

https://www.fda.gov/medical-devices/aesthetic-cosmetic-devices/dermal-fillers-soft-tissue-fillers

https://www.accessdata.fda.gov/drugsatfda_docs/Label/2024/103000s5316s5319s5323s5326s5331lbl.pdf

必改 2.4｜red_flags_zh/en[1].recommended_action

原文包含低血壓、意識改變及疑似敗血症，但只有「直接轉急診」，未明確要求在不穩定或具其他急症徵象時啟動 EMS。

中文定稿：

立即暫停局部針灸並安排當日緊急醫療評估。若合併發燒、寒顫等可能的全身性感染徵象，須立即接受醫療評估；若疑似敗血症、出現低血壓、意識改變或呼吸循環不穩，立即啟動 EMS（911），不得等待原手術醫師門診。

英文定稿：

Defer local acupuncture and arrange same-day urgent medical evaluation. Fever, chills, or other possible signs of systemic infection require immediate medical assessment. Activate EMS (911) immediately for suspected sepsis, hypotension, altered mental status, or respiratory or circulatory instability; do not wait for an appointment with the original surgeon.

來源：

https://www.cdc.gov/sepsis/about/index.html

非必改建議

將 FDA 仿單的來源名稱精確標示為：

FDA Labeling — BOTOX Cosmetic (onabotulinumtoxinA) Prescribing Information, October 2024

所附 PDF 確實是 BOTOX Cosmetic 仿單。

二、經外奇穴卡
03｜ex.ue18 — 肩前（肩內陵）

Revision 3

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE（僅限非操作性學習卡）

必改：1 項

已通過

EX-UE18 明確標示為本庫自編碼。

NCBAHM 2026 ACPL Appendix A 確實列有 Jianqian/Jianneiling。

未核實的深度、角度、灸法及處方已清除。

功效及 action/disease tags 清空正確。

移除 American Dragon 操作連結正確。

「待核實」改記 manifest 的做法可接受。

不加選用的中風說明，不構成退件理由。

必改 3.1｜locationEn 及定位來源追溯

locationEn 現在只寫 anterior axillary crease，未指定應從皺襞的哪一端取點；exam_pearl_en 已有正確的 upper end，應統一。

中文定稿：

上臂自然下垂時，肩前穴位於腋前皺襞上端與肩髃穴（LI15）連線的中點。

英文定稿：

With the arm resting naturally at the side, Jianqian is located midway between the upper end of the anterior axillary fold and Jianyu (LI15).

來源：

https://www.ncbahm.org/wp-content/uploads/pdf/NCBAHM_ACPL_Exam_Content_Outline-w-Bibliography_Jan_2026.pdf

https://cnmstudent.com/_library/jcm_79_07/files/article/24-3.pdf#page=3

補充定位來源：

https://www.chinesemedicineeducation.com/wp-content/uploads/2018/02/LEGGE-2017-Upper-Limb-NOTES.pdf#page=3

NCBAHM 考綱支持名稱識別；1987 年 Journal of Chinese Medicine 第 24 期印刷頁 5 的索引內容，以及 Legge 2017 肩部教材第 3 頁，支持該體表定位。
ncbahm.org
+2

注意：JCM 原始 PDF 本次直接開啟時跳轉至登入頁，但搜尋索引可讀取相關定位段落。請於內部 field_sources 或 manifest 登記定位文獻，不必把包含未審核操作方法的文獻設成前端操作連結。

正式權限裁定

功能

裁定

考綱識別

APPROVE

體表定位

修正後 APPROVE

安全警訊教育

APPROVE

針刺深度及方向

HOLD

艾灸操作

HOLD

自動選穴及臨床推薦

禁止

臨床配穴處方

禁止

B 的核准僅適用於目前的非操作性卡片文字，不得解除原有的臨床操作安全鎖定。

三、補充劑卡
04｜supp.vitamin_c — 維生素 C

Revision 3

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0

感冒發生率、病程及症狀嚴重程度的證據已正確區分。RDA、UL、腎結石、鐵過載、化療及血糖監測干擾的警示均可保留。

Warfarin 交互作用仍妥善限定於個案證據，未誤列為普遍禁忌。

來源：

https://ods.od.nih.gov/factsheets/VitaminC-HealthProfessional/

https://pubmed.ncbi.nlm.nih.gov/30661388/

本卡內容審核通過，可依既有入庫程序處理。

05｜supp.choline — 膽鹼

Revision 4

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0

已正確區分：

酒石酸膽鹼。

磷脂醯膽鹼。

卵磷脂製劑。

Citicoline。

α-GPC。

實際膽鹼含量與化合物重量不等同的問題已修正。AI、UL、TMAO 及藥物交互作用表述合理。

來源：

https://ods.od.nih.gov/factsheets/Choline-HealthProfessional/

https://pmc.ncbi.nlm.nih.gov/articles/PMC10025538/

本卡內容審核通過。

非必改建議：PMC10025538 的來源名稱可使用原始文獻名稱 Choline supplements: An update (2023)。

06｜supp.guarana — 瓜拿納

Revision 3

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

必改：2 項

已通過

R2 要求的孕期、哺乳期、癲癇發作病史、GERD、lithium、clozapine、MAOI 及 adenosine 相關注意事項均已補入。

必改 6.1｜key_safety_notes[0]

中文應區分急性癲癇發作與癲癇疾病。另外，停止攝取含咖啡因產品的指示應限於相關飲品及自行使用的補充品，不應被解讀為自行停用處方藥。

中文定稿：

隱藏與疊加咖啡因風險：瓜拿納與其他含咖啡因飲品、去充血劑或中樞興奮劑併用，可能引起心搏過速、心律不整、血壓升高、震顫、嚴重焦慮、失眠或癲癇發作。若出現胸痛、昏厥、持續嚴重心悸、癲癇發作或意識改變，應停止攝取瓜拿納及自行使用的含咖啡因補充品與飲品，立即啟動緊急醫療處置。

英文定稿：

Hidden and additive caffeine exposure: Combining guarana with other caffeinated beverages, decongestants, or CNS stimulants may cause tachycardia, arrhythmias, elevated blood pressure, tremor, severe anxiety, insomnia, or seizures. Chest pain, syncope, persistent severe palpitations, seizures, or altered consciousness requires stopping guarana and self-administered caffeine supplements and beverages and obtaining immediate emergency care.

來源：

https://medlineplus.gov/druginfo/natural/935.html

https://www.poison.org/articles/caffeine

https://www.poison.org/first-aid-for-poisonings

必改 6.2｜evidence_snapshot_zh/en

原文表示瓜拿納具有與咖啡因相近的短期提神效果，但目前研究不足以確立兩者效果等同。

2023 年系統性回顧發現部分認知測試的反應時間小幅改善，準確率沒有明顯改善，研究尚不能區分咖啡因與其他成分的影響。
pmc.ncbi.nlm.nih.gov

中文定稿：

瓜拿納種子富含咖啡因及其他甲基黃嘌呤。部分短期研究顯示認知任務反應時間可能小幅改善，但尚無充分證據確立其與等量咖啡因的效果相同，或具有獨立於咖啡因的額外效益。長期減重、運動增能及慢性疲勞治療的臨床療效尚未確立。

英文定稿：

Guarana seeds contain caffeine and other methylxanthines. Some short-term studies suggest small improvements in cognitive-task response time, but evidence is insufficient to establish equivalence to matched caffeine doses or additional benefits independent of caffeine. Clinical efficacy for sustained weight loss, athletic enhancement, or chronic fatigue treatment remains unestablished.

來源：

https://pubmed.ncbi.nlm.nih.gov/36678305/

https://pmc.ncbi.nlm.nih.gov/articles/PMC9865053/

https://medlineplus.gov/druginfo/natural/935.html

非必改建議

不必在孕期 200 mg 明確限制之外，再並列 300 mg 的流產相關研究門檻，以免學習者混淆。

07｜supp.saw_palmetto — 鋸棕櫚

Revision 3

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0

R2 要求的急性尿滯留、嚴重下腹痛、血尿、發燒及寒顫警訊已正確修正，key_safety_notes 與 interaction_focus 的急迫程度也一致。

出血風險維持適當的證據限定，沒有將個案報告誤認為確立的因果關係。

2023 Cochrane 對鋸棕櫚單獨使用的療效結論亦符合原研究。
pubmed.ncbi.nlm.nih.gov

來源：

https://www.nccih.nih.gov/health/saw-palmetto

https://pubmed.ncbi.nlm.nih.gov/37345871/

https://www.niddk.nih.gov/health-information/urologic-diseases/prostate-problems/enlarged-prostate-benign-prostatic-hyperplasia

非必改建議

可以將 PMID 39042923 補入整卡來源清單，方便追溯研究劑量。

08｜supp.valerian — 纈草

Revision 3

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0

Claude 將中文改為「使用纈草期間應避免飲酒」，修正正確，完全符合英文原意。

中樞神經抑制、呼吸抑制、罕見肝損傷、慢性使用後的戒斷反應及麻醉手術注意事項均已妥善呈現。

短期研究劑量沒有被誤認為已確立的治療劑量。

來源：

https://www.nccih.nih.gov/health/valerian

https://www.ncbi.nlm.nih.gov/books/NBK548255/

https://pubmed.ncbi.nlm.nih.gov/27998379/

本卡內容審核通過。

09｜supp.same — SAMe

Revision 3

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0

加拿大衛生部成分資料庫確實列有修正後的兩種原料形式。
webprod.hc-sc.gc.ca

血清素症候群、雙極性情感障礙、levodopa 交互作用及免疫低下者的理論性疑慮均有適當證據限定。

來源：

https://webprod.hc-sc.gc.ca/nhpid-bdipsn/singredReq?id=960

https://www.nccih.nih.gov/health/sadenosyllmethionine-same-in-depth

https://pubmed.ncbi.nlm.nih.gov/27727432/

非必改建議

未來可另增加躁症伴精神病性症狀、危及自身或他人安全時的緊急求助警訊，但不影響本次核准。

10｜supp.five_htp — 5-HTP

Revision 3

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

必改：1 項

已通過

2017 年病例報告已正確標示研究類型。劑量限制、carbidopa、中樞神經抑制、嗜酸性白血球增多－肌痛症候群及手術前注意事項均可保留。

必改 10.1｜key_safety_notes[0]

血清素症候群急症警訊的 seizures 被翻譯為「癲癇」，須修正為急性癲癇發作。

替換原欄位中的急症句子：

中文定稿：

若出現發熱、肌陣攣、反射亢進、激躁、意識混亂或癲癇發作，須警惕血清素症候群並立即接受急診評估。

英文定稿：

Fever, clonus, hyperreflexia, agitation, confusion, or seizures may indicate serotonin syndrome and require immediate emergency assessment.

來源：

https://medlineplus.gov/ency/article/007272.htm

https://medlineplus.gov/druginfo/natural/794.html

https://pmc.ncbi.nlm.nih.gov/articles/PMC5580516/

非必改建議

Griffonia simplicifolia extract 可作為相關產品搜尋詞，但不可用於純 5-HTP 的化學身分判定或劑量等效換算。

11｜supp.yohimbine — 育亨賓

Revision 3

A 內容：APPROVE_WITH_EDITS

B 臨床安全：APPROVE_WITH_EDITS

必改：1 項

已通過

MAOI 與 TCA 已改為明確不得使用。

心血管藥物須經處方醫師評估。

49 種產品的標示準確性數據正確。

Yohimbe 植物萃取物與 yohimbine 生物鹼沒有被視為劑量等效。

毒物控制中心研究已正確更正為 Ann Pharmacother（2010）。

NCCIH 確實建議正在使用 MAOI 或 TCA 的患者不得使用 yohimbe。
NCCIH

必改 11.1｜key_safety_notes[0]

同樣存在 seizures 翻譯為「癲癇」的問題，兩處須同步更正。

中文定稿：

育亨賓與心律不整、血壓異常、心肌梗塞、心搏過速、焦慮、腸胃不適及癲癇發作等不良反應相關；若出現胸痛、昏厥、嚴重心悸、癲癇發作或意識改變，應立即停止使用育亨賓補充品並啟動緊急醫療處置。

英文定稿：

Yohimbine is associated with adverse effects including cardiac arrhythmias, blood pressure abnormalities, myocardial infarction, tachycardia, anxiety, gastrointestinal symptoms, and seizures. Chest pain, syncope, severe palpitations, seizures, or altered consciousness requires immediate discontinuation of the yohimbe supplement and emergency medical care.

來源：

https://www.nccih.nih.gov/health/yohimbe

https://pubmed.ncbi.nlm.nih.gov/20442348/

https://www.poison.org/first-aid-for-poisonings

四、第三輪正式裁定總表

卡片 ID

A 內容

B 臨床安全

必改數

cond.measles

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

2

cond.implanted_devices

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

4

ex.ue18

APPROVE_WITH_EDITS

APPROVE¹

1

supp.vitamin_c

APPROVE

APPROVE

0

supp.choline

APPROVE

APPROVE

0

supp.guarana

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

2

supp.saw_palmetto

APPROVE

APPROVE

0

supp.valerian

APPROVE

APPROVE

0

supp.same

APPROVE

APPROVE

0

supp.five_htp

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

1

supp.yohimbine

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

1

合計

11

¹ 僅限非操作性學習卡。

必改數按問題組計算，同一問題涉及多個中英文欄位時，只計為一項。

五、Claude Code 交接裁定
可進入既有入庫程序：5 張
Plain text
supp.vitamin_c
supp.choline
supp.saw_palmetto
supp.valerian
supp.same
修正後送局部覆核：6 張
Plain text
cond.measles
cond.implanted_devices
ex.ue18
supp.guarana
supp.five_htp
supp.yohimbine

下一輪不必重新送審整批內容，建議僅提交本次 11 項修正的前後對照，以及受影響的完整欄位。

另建議建立醫學翻譯一致性檢查：

英文

標準中文

Epilepsy

癲癇

Seizure

癲癇發作

Seizure history

癲癇發作病史

Convulsion

抽搐、痙攣

Myoclonus

肌陣攣

不要直接全庫進行字串替換，應依上下文判定。

審核限制： 本次完整閱讀了三份附件，並重新查閱主要政府醫學指引、CNT 手冊及相關研究摘要。部分論文原頁受到存取限制，僅核對可取得的索引或摘要。附件未展示完整 field_sources、acuTags、manifest 與實際執行時的安全鎖定，因此這些項目的程式實作仍需 Claude 驗證。本裁定亦不替代持照臨床專業人員的正式簽認。

SOL 複審完成：11/11。
