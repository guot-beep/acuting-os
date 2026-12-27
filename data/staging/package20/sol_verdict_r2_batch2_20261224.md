# SOL 複審原文(第二輪)— Package 20 第二批

> SOL 2026-12-24 的回答,Claude 12/25 從 ChatGPT 對話逐字抄入,只補了標題層級。審的是 `claude/p20-r3-fixes-20261224` @ `4e20c086`。
> 表格貼進來會拆成一行一格,順序是 Card ID → A → B → 理由。網域或期刊名單獨成行是 ChatGPT 的引用標籤,不是內容。
> **照改之前先看** docs/ANTIGRAVITY_HANDOFF.md「Package 20 SOL 複審」的整合註記。

---

SOL 正式複審裁定｜Package 20 第二批

審核版本： claude/p20-r3-fixes-20261224 @ 4e20c086

審核日期： 2026-12-24

審核範圍： 病症 2 張、經外奇穴 1 張、補充劑 11 張，共 14 張。

入庫條件： A、B 均須為 APPROVE。

## 一、14 張總裁定表

Card ID

A：SOL 內容

B：臨床安全

裁定理由

cond.measles

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

PEP 適用範圍、緊急救護與隔離優先順序仍須補正。

cond.implanted_devices

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

填充物風險的因果表述、病例來源分類及急診轉介仍有問題。

ex.ue18

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

已移除危險操作數據，但仍有未核實配穴、疾病標籤及外部操作指引連結。

supp.vitamin_c

APPROVE_WITH_EDITS

APPROVE

安全欄合格，但感冒研究結論過度限縮。

supp.potassium

APPROVE

APPROVE

鉀攝取量、高血鉀、藥物交互作用及無症狀風險均已妥善處理。

supp.l_glutamine

APPROVE

APPROVE

已正確區分處方用途、重症研究與一般補充劑用途。

supp.l_lysine

APPROVE

APPROVE

皰疹證據限制、理論性風險及眼部皰疹轉介均已修正。

supp.choline

APPROVE_WITH_EDITS

APPROVE

別名已修正，但仍有化學形式與含量計算用詞不精確。

supp.guarana

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

胃腸疾病注意事項中英不一致，癲癇病史及咖啡因風險須補正。

supp.saw_palmetto

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

出血證據已妥善區分，但泌尿紅旗的急迫程度及來源仍須統一。

supp.valerian

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

酒精與鎮靜劑併用限制仍未完整表達。

supp.same

APPROVE_WITH_EDITS

APPROVE

血清素症候群及躁症警示合格，製劑化學名稱仍須更正。

supp.five_htp

APPROVE_WITH_EDITS

APPROVE

臨床安全欄合格，但血清素症候群個案報告被錯列為臨床綜述。

supp.yohimbine

APPROVE_WITH_EDITS

APPROVE_WITH_EDITS

MAOI／TCA 禁用警示強度不足，毒物中心研究期刊名稱錯誤。

雙項 APPROVE
3 / 14

可入庫

仍須修訂
11 / 14

維持 HOLD

REJECT
0 / 14

無須整卡重建

來源核對說明： 本次直接查閱政府醫學資料、正式考綱及 CNT 手冊，並核對研究摘要與可取得的文章內文。部分 PubMed／PMC 原頁受驗證機制阻擋，後文會明確標為「原頁未核對，索引摘要已核」，不冒稱已閱讀研究全文。

## 二、逐卡必改項目

以下只列未取得雙 APPROVE 的 11 張。欄位路徑供 Claude Code、Antigravity 精確定位；未點名的句子不要求重新撰寫。

### 1. cond.measles — 麻疹
#### 1.1 western_context_zh/en：暴露後預防（PEP）

判定：內容及臨床安全必改。

原句：

中：不適合接種活疫苗的高風險暴露者，可依指徵於首次暴露後六日內給予免疫球蛋白。

EN: Immune globulin may be indicated within six days for high-risk contacts unable to receive live vaccines.

原文的時間正確，但適用對象過度限縮，亦未交代嚴重免疫抑制者即使曾經接種疫苗，仍有 IG 適應症。

中文替換：

兩劑 MMR 疫苗預防麻疹的效力約為 97%。所有麻疹暴露者須立即由公衛單位評估免疫狀態及暴露後預防（PEP）適應症。無禁忌的易感接觸者可於首次暴露後 72 小時內接種 MMR。具適應症者可於首次暴露後六日內接受免疫球蛋白（IG）。未滿六個月嬰兒、無麻疹免疫證據的孕婦及嚴重免疫抑制者應評估 IG；嚴重免疫抑制者不因既往接種疫苗而排除 IG。部分其他易感接觸者亦可依公衛指引考慮 IG。不得為等待檢驗而延誤適用的 PEP。

English replacement:

Two doses of MMR vaccine are approximately 97% effective against measles. All exposed individuals require prompt public-health assessment of immunity and eligibility for postexposure prophylaxis (PEP). Eligible susceptible contacts may receive MMR within 72 hours of initial exposure. Immune globulin (IG) may be administered within six days when indicated. Infants younger than six months, pregnant patients without evidence of immunity, and severely immunocompromised contacts require assessment for IG; severely immunocompromised contacts should receive indicated IG regardless of previous measles vaccination. Other susceptible contacts may also qualify under public-health guidance. Do not delay indicated PEP while awaiting laboratory results.

來源：

https://www.cdc.gov/surv-manual/php/table-of-contents/chapter-7-measles.html

https://www.cdc.gov/measles/hcp/vaccine-considerations/index.html

CDC 已明確列出上述適用對象與例外。
CDC

#### 1.2 red_flags_zh/en[0]：Emergency 行動

原句：

中：立即配戴醫用口罩並隔離、啟動 EMS（911），並提前預警接收急診與公衛單位麻疹空氣暴露風險。

EN: Mask and isolate immediately, activate EMS (911), and provide advance notification of measles airborne exposure risk to receiving ED and public health.

中文替換：

立即啟動 EMS（911），評估呼吸與循環並提供必要急救，同時採取空氣傳播防護措施。患者能安全耐受且不妨礙呼吸或急救時，才配戴醫用口罩。提前通知救護人員、接收急診及公衛單位疑似麻疹暴露風險；不得因隔離或配戴口罩延誤緊急救護。

English replacement:

Immediately activate EMS (911), assess breathing and circulation, provide necessary emergency care, and implement airborne precautions. Apply a medical mask only when safely tolerated and when it does not interfere with breathing or emergency care. Notify EMS, the receiving emergency department, and public health of the suspected measles exposure risk in advance. Do not delay emergency care for masking or isolation.

來源：

https://www.cdc.gov/measles/hcp/infection-control/index.html

https://www.cdc.gov/infection-control/hcp/measles/index.html

https://www.cdc.gov/measles/if-sick-exposed/index.html

#### 1.3 red_flags[0].rationale、western_pathology_zh/en

原句：

中：提示麻疹肺炎、急性腦炎或重症呼吸神經併發症，具高度致死率與極強空氣傳染性。

EN: Indicates potential measles pneumonia, acute encephalitis, or severe respiratory/neurologic compromise with extreme airborne contagion.

「高度致死率」不是英文原意，而且不適用於所有列出的情況。

Rationale 中文替換：

可能提示麻疹肺炎、急性腦炎或其他危及生命的呼吸與神經系統併發症，且具有高度空氣傳染性。

Rationale English replacement:

May indicate measles pneumonia, acute encephalitis, or other potentially life-threatening respiratory or neurological complications, with substantial airborne transmission risk.

另將 western_pathology 最後兩句修正。

原句：

中：感染可能削弱既有免疫記憶（免疫失憶），使患者於康復後數月更易罹患其他感染；嚴重併發症包括肺炎、中耳炎、急性腦炎及延遲發作之亞急性硬化性全腦炎（SSPE）。

EN: Infection can impair preexisting immune memory and increase susceptibility to subsequent infections; severe complications include pneumonia, otitis media, acute encephalitis, and delayed subacute sclerosing panencephalitis (SSPE).

中文替換：

感染可能削弱既有免疫記憶，使患者康復後仍較易罹患其他感染。常見併發症包括中耳炎，嚴重併發症包括肺炎、急性腦炎及延遲發作的亞急性硬化性全腦炎（SSPE）。

English replacement:

Infection may impair preexisting immune memory and increase susceptibility to subsequent infections after recovery. Common complications include otitis media; serious complications include pneumonia, acute encephalitis, and delayed subacute sclerosing panencephalitis (SSPE).

來源：

https://www.cdc.gov/measles/hcp/clinical-overview/index.html

https://www.cdc.gov/pinkbook/hcp/table-of-contents/chapter-13-measles.html

https://pubmed.ncbi.nlm.nih.gov/31672891/

#### 1.4 acupuncture_scope_zh/en.source

原句：

CDC Measles Clinical Overview; StatPearls PMID 28846330 (2026)

StatPearls 已從整卡來源清單移除，這個欄位仍有殘留引用。本次未核對該版本全文，不核准其作為本欄正式依據。

中文替換： CDC 麻疹臨床指引、醫療機構麻疹感染控制指引、麻疹監測手冊第七章及華盛頓州麻疹通報與調查指引。

English replacement: CDC Measles Clinical Overview; CDC Measles Infection Control Guidance; CDC Surveillance Manual Chapter 7; Washington State Measles Reporting and Investigation Guidelines.

來源：

https://www.cdc.gov/measles/hcp/clinical-overview/index.html

https://www.cdc.gov/infection-control/hcp/measles/index.html

https://www.cdc.gov/surv-manual/php/table-of-contents/chapter-7-measles.html

https://doh.wa.gov/sites/default/files/2025-08/420-063-Guideline-Measles.pdf

已通過項目： 出疹前後四日傳染期、免疫低下者延長隔離、N95、AIIR、華盛頓州立即通報、兩小時保守空置原則，均不必重新改寫。

### 2. cond.implanted_devices — 植入裝置安全
#### 2.1 western_pathology_zh/en：填充物、埋線與缺血風險

原句：

中：填充物與埋線穿刺具感染、移位與血管缺血併發症風險。

EN: Filler/thread penetration risks infection, migration, and ischemic injury.

FDA 證實的是填充物注射本身發生血管阻塞的風險，不能直接當成針灸穿刺既有填充物造成相同風險的證據。

中文替換：

填充物注射可能造成血管阻塞、組織缺血及視力嚴重損害；埋入式金屬針體已有移位病例報告。針灸直接穿刺既有填充物或埋線的特定併發症發生率與因果證據仍不足，基於保守安全原則應避免直接穿刺。

English replacement:

Dermal filler injections can cause vascular occlusion, tissue ischemia, and severe visual injury. Migration of embedded metallic acupuncture fragments has been documented in case reports. Evidence defining the incidence and causality of complications from needling through existing filler deposits or threads is insufficient; direct penetration should be avoided as a conservative safety precaution.

來源：

https://www.fda.gov/medical-devices/aesthetic-cosmetic-devices/dermal-fillers-soft-tissue-fillers

https://pubmed.ncbi.nlm.nih.gov/39699410/

#### 2.2 risk_factors_zh/en[1]

原句：

中：糖尿病、免疫抑制或皮膚消毒不完全合併鄰近人工假體進針（人工關節感染風險）。

EN: Diabetes, immunosuppression, or suboptimal asepsis near a prosthetic joint (PJI risk).

Source: PMID 42077234 (2026)

單一針灸後人工關節感染病例不能證明全部列舉的獨立危險因子。

中文替換：

糖尿病及免疫抑制與人工關節周圍感染風險增加相關；人工關節鄰近組織的針刺須審慎評估，並嚴格遵守潔針技術。現有病例報告不足以量化針灸相關感染風險。

English replacement:

Diabetes and immunosuppression are associated with increased risk of periprosthetic joint infection. Needling near prosthetic joints requires careful assessment and strict adherence to Clean Needle Technique. Existing case reports are insufficient to quantify acupuncture-related infection risk.

將 modifiable 分類調整為混合型；若 schema 僅允許布林值，請拆分患者疾病風險與可改變的操作風險。

來源：

https://pubmed.ncbi.nlm.nih.gov/25575769/

https://pubmed.ncbi.nlm.nih.gov/42077234/

https://www.ccahm.org/Document.asp?DocID=10950

#### 2.3 red_flags_zh/en[0].finding：補齊醫美急症

原句：

中：……或醫美注射後出現視力改變、皮膚缺血變色、吞嚥困難、全身肌無力或呼吸困難。

EN: …or post-cosmetic-procedure visual changes, ischemic skin discoloration, dysphagia, generalized weakness, or respiratory difficulty.

中文替換：

胸痛、呼吸困難、昏厥、疑似氣胸、持續心律異常、疑似 ICD 異常放電；或醫美注射後出現異常劇痛、視力改變、皮膚蒼白或灰藍色變化、中風徵象、吞嚥困難、全身肌無力或呼吸困難。

English replacement:

Chest pain, respiratory distress, syncope, suspected pneumothorax, persistent arrhythmia, suspected inappropriate ICD discharge; or unusual severe pain, visual changes, white, gray or bluish skin discoloration, stroke symptoms, dysphagia, generalized weakness, or respiratory difficulty following an aesthetic injection.

來源：

https://www.fda.gov/medical-devices/aesthetic-cosmetic-devices/dermal-fillers-soft-tissue-fillers

https://www.accessdata.fda.gov/drugsatfda_docs/Label/2024/103000s5316s5319s5323s5326s5331lbl.pdf

#### 2.4 acupuncture_scope_zh/en.co_management

原句：

中：特殊電針需求須由心臟科／裝置團隊個別評估；疑似感染、假體問題或醫美併發症依穩定度即時轉當日醫療或急診。

EN: Any exceptional electroacupuncture requires specialist/device-team evaluation; refer suspected infection, implant rupture, or cosmetic red flags promptly based on hemodynamic stability.

問題： 生命徵象穩定不代表沒有視力喪失、填充物血管阻塞或其他時間敏感急症。

中文替換：

特殊電針需求須由相關專科及裝置管理團隊個別評估。無急症徵象的疑似植入物感染或破裂應安排當日醫療評估；任何急診紅旗均須立即啟動緊急醫療處置，不得僅因血流動力學穩定而降低轉介急迫程度。

English replacement:

Any exceptional consideration of electroacupuncture requires individualized assessment by the relevant specialist and device-management team. Suspected implant infection or rupture without emergency features requires same-day medical assessment. Any emergency red flag requires immediate emergency management, regardless of hemodynamic stability.

來源：

https://www.ccahm.org/Document.asp?DocID=10950

https://www.fda.gov/medical-devices/aesthetic-cosmetic-devices/dermal-fillers-soft-tissue-fillers

#### 2.5 red_flags_zh/en[1].finding

原文中文有「局部紅腫熱痛」，英文只有 localized erythema, warmth, drainage，遺漏腫脹及疼痛。

中文替換：

假體或植入物鄰近區域出現局部紅腫熱痛、滲液、不明原因人工關節痛或疑似植入物破裂，且無急診紅旗。

English replacement:

Localized redness, swelling, warmth, pain or drainage near an implant or prosthesis, unexplained prosthetic joint pain, or suspected implant rupture without emergency red flags.

來源：

https://pubmed.ncbi.nlm.nih.gov/42077234/

https://www.fda.gov/medical-devices/breast-implants/risks-and-complications-breast-implants

#### 2.6 sources[6]：期刊及研究類型

原句：

Pacing Clin Electrophysiol (2005) — Pacemaker/ICD EMI review

中文替換： Europace（2005）——針灸引發 ICD 不適當放電之病例報告。

English replacement: Europace (2005) — Acupuncture triggering inappropriate ICD shocks: case report.

來源：

https://pubmed.ncbi.nlm.nih.gov/15670973/

本次 CNT 核對結果： 確實讀到第七版、2026 年 5 月 11 日更新版，電針章節印刷頁 45–47，其中 p.47 明確區分胸腹軀幹的限制及全身避免電針的強烈建議。現有卡片的遠端肢體電針限制可以保留。氣胸章節印刷頁 10–12 亦已核對。
ccahm.org
ccahm.org

### 3. ex.ue18 — 肩前（肩內陵）

實際修訂情況： 所有未核實的進針深度與操作角度已移除，這個方向正確。但是，目前附件仍不是純定位與安全警訊卡，另保留了未核實配穴、適應症、傳統功效及可直接進入舊針刺操作說明的商業網站連結。

#### 3.1 combinePointsZh/En、patterns/PatternsEn

原句包括：

Bastyr 肩三針：LI15、SI9、肩前。

肩關節周圍炎配 LI15、LI14、SI11、TE14、SI9、阿是穴。

肱二頭肌長頭肌腱鞘炎配 LU5、LI14、LU9。

American Dragon 所列配穴。

中文替換：

傳統文獻記載肩前穴用於肩部及上臂疼痛、肩部活動不利等情況。具體配穴及疾病專屬治療方案須待合格教材原文核實後另行審核，本卡不提供臨床配穴處方。

English replacement:

Traditional acupuncture literature describes Jianqian in the context of shoulder or upper-arm pain and restricted shoulder movement. Disease-specific point combinations and treatment protocols require verification against qualified teaching materials and separate review. This card does not provide clinical point-prescription guidance.

本次可核對 1987 年《Journal of Chinese Medicine》的肩部章節，內容支持其體表定位及肩部應用；但不能據此證實 Bastyr p.35、p.140 的完整配穴方案。

來源：

https://cnmstudent.com/_library/jcm_79_07/files/article/24-3.pdf#page=3

https://www.ncbahm.org/wp-content/uploads/pdf/NCBAHM_ACPL_Exam_Content_Outline-w-Bibliography_Jan_2026.pdf

#### 3.2 functions、functionsEn、功能清單及 action tags

原句：

中：活血行氣；利肩關節；通經活絡；祛寒除濕。

EN: Activates Qi and Blood; Benefits the shoulder joint; Removes obstructions from the channel; Expels Cold and Dampness.

完整四項功效的合格來源未核對。

中文替換： 傳統功效待合格針灸教材原文核實。

English replacement: Traditional functions pending verification against qualified acupuncture textbooks.

結構化功能清單與 action_tags_zh/en 暫設空陣列，不得讓舊標籤繼續參與自動選穴。

#### 3.3 disease_tags_zh/en

原句：

半身不遂 / Hemiplegia

必須刪除。 現有標籤未區分慢性中風後遺症與急性單側無力，且沒有合格的穴位專屬依據。

若保留相關學習說明，使用：

中：新發單側肢體無力或癱瘓可能是急性中風徵象，須立即啟動 EMS（911），不得先行針灸。

EN: New unilateral weakness or paralysis may indicate an acute stroke and requires immediate EMS activation (911); acupuncture must not delay emergency assessment.

來源：

https://www.cdc.gov/stroke/signs-symptoms/index.html

其餘未核實的疾病專屬標籤亦不得用於臨床自動推薦。

#### 3.4 evidence、pointIdentityZh/En、exam_importance、exam_pearl、nameIntroZh/En

原文仍有：

M-UE-48 常見別碼。

Bastyr 肩三針及能力檢核表的確定敘述。

肩前痛與凍結肩要穴。

英文額外列出 biceps long-head tenosynovitis。

American Dragon 的穴名翻譯。

核准替換的共同核心內容：

中文：

肩前（肩內陵）為 NCBAHM 2026 ACPL Appendix A 所列經外奇穴，考綱名稱為 Jianqian/Jianneiling。本庫 EX-UE18 為自編識別碼，非 WHO 標準穴位代碼。垂臂時，取腋前皺襞上端與肩髃（LI15）之連線中點。本卡限於考綱識別、體表定位與安全教育，不提供針刺操作或臨床配穴指引。

English:

Jianqian (Jianneiling) is an extra point listed in Appendix A of the 2026 NCBAHM ACPL Content Outline. EX-UE18 is a local database identifier, not a WHO-standard point code. With the arm resting at the side, the point is located midway between the upper end of the anterior axillary fold and Jianyu (LI15). This card is limited to examination identification, surface localization, and safety education; it does not provide procedural needling or clinical point-prescription guidance.

來源：

https://www.ncbahm.org/wp-content/uploads/pdf/NCBAHM_ACPL_Exam_Content_Outline-w-Bibliography_Jan_2026.pdf

https://cnmstudent.com/_library/jcm_79_07/files/article/24-3.pdf#page=3

#### 3.5 visualLinks、otherNamesZh/En、sources

移除 visualLinks 中的 American Dragon。

otherNamesEn 可保留 Jianneiling；其餘翻譯及別碼等合格來源核實再加入。

Bastyr 兩處教材頁碼可留在內部待查紀錄，不得標示為已驗證的正式卡片來源。

原因是即使本卡已刪去危險深度，外部連結仍可能將使用者直接導回那些未核准的操作數據。

可保留的氣胸安全警示來源：

https://www.ccahm.org/Document.asp?DocID=10950

https://pmc.ncbi.nlm.nih.gov/articles/PMC5911139/

本卡最終方向：可以改為非操作性考綱學習卡，但目前 revision 2 尚不可直接入庫。

### 4. supp.vitamin_c — 維生素 C
evidence_snapshot_zh/en

原句：

中：一般族群常規補充無法預防普通感冒（僅略微縮短病程）。

EN: Routine supplementation does not prevent common colds in the general population (modest duration reduction only).

NIH ODS 並不只列出病程縮短，也提到症狀嚴重程度可能減輕。
Health Professional Fact Sheet

中文替換：

人體必需的水溶性抗氧化維生素及膠原蛋白合成輔因子，可有效預防與治療壞血病。一般族群常規補充通常不能降低感冒發生率，但可能略微縮短病程或減輕症狀；其預防心血管疾病或癌症的療效尚未證實。

English replacement:

An essential water-soluble antioxidant and cofactor for collagen synthesis, established for preventing and treating scurvy. Routine supplementation generally does not reduce common cold incidence in the general population but may modestly shorten illness duration or reduce symptom severity. Benefits for cardiovascular disease or cancer prevention remain unproven.

來源：

https://ods.od.nih.gov/factsheets/VitaminC-HealthProfessional/

B 臨床安全維持 APPROVE。 腎結石、鐵過載、化療、血糖儀干擾及 warfarin 個案證據的描述均已適當限定。

### 5. supp.choline — 膽鹼
common_forms_zh/en[0–1]

原句：

choline bitartrate (distinct choline-containing compound; calculate intake by actual elemental choline content)

phosphatidylcholine / lecithin (distinct compound, not chemically identical to free choline)

膽鹼不是元素；卵磷脂與磷脂醯膽鹼也不應被視為完全相同的單一化合物。NIH ODS 說明卵磷脂是一種富含磷脂醯膽鹼的物質。
Health Professional Fact Sheet

中文替換：

酒石酸膽鹼（含膽鹼化合物，營養攝取量須按實際膽鹼含量計算）。

磷脂醯膽鹼及富含磷脂醯膽鹼的卵磷脂製劑（均不能直接視為游離膽鹼或相同重量的膽鹼）。

English replacement:

Choline bitartrate (a choline-containing compound; calculate nutritional intake using its actual choline content).

Phosphatidylcholine and phosphatidylcholine-rich lecithin preparations (neither should be treated as chemically identical to free choline or as providing an equivalent weight of choline).

來源：

https://ods.od.nih.gov/factsheets/Choline-HealthProfessional/

本次 revision 3 清除不正確的化學同義別名，處理方式正確，無須恢復那些別名。

### 6. supp.guarana — 瓜拿納
key_safety_notes[1].note_zh/en

原句：

中：孕期、哺乳期、未控高血壓、心律不整、恐慌焦慮症及消化性潰瘍者應避免或嚴格限量。

EN: Avoid or strictly limit in pregnancy, breastfeeding, uncontrolled hypertension, cardiac arrhythmias, panic/anxiety disorders, and peptic ulcer/GERD.

問題：

中文漏掉 GERD。

消化性潰瘍不應被直接列為普遍禁止咖啡因的疾病。

MedlinePlus 列有既往癲癇發作及抗癲癇藥物相關警示，不宜在高咖啡因產品卡中遺漏。

中文替換：

孕期每日總咖啡因攝取應低於 200 毫克；哺乳期應控制總量並留意嬰兒是否出現睡眠問題或躁動。未控制高血壓、心律不整、恐慌或嚴重焦慮、癲癇發作病史者，不宜自行使用高咖啡因瓜拿納製劑。若咖啡因引發胃食道逆流或胃腸症狀，應減少或避免攝取。咖啡因可與單胺氧化酶抑制劑、clozapine、lithium、adenosine 等藥物產生交互作用；使用 lithium 者不得自行大幅改變咖啡因攝取量，接受 adenosine 心臟壓力測試者須遵守檢查機構的咖啡因停用指示。

English replacement:

During pregnancy, total caffeine intake should remain below 200 mg/day. Breastfeeding patients should limit total caffeine exposure and monitor the infant for sleep disturbances or irritability. Patients with uncontrolled hypertension, cardiac arrhythmias, panic or severe anxiety, or a seizure history should not self-administer high-caffeine guarana products. Reduce or avoid caffeine if it triggers gastroesophageal reflux or other gastrointestinal symptoms. Caffeine may interact with MAOIs, clozapine, lithium, and adenosine. Patients taking lithium should not independently make major changes in caffeine intake; patients undergoing adenosine cardiac stress testing must follow the testing facility's caffeine restrictions.

來源：

https://medlineplus.gov/druginfo/natural/935.html

https://pubmed.ncbi.nlm.nih.gov/20664420/

https://www.niddk.nih.gov/health-information/digestive-diseases/acid-reflux-ger-gerd-adults/eating-diet-nutrition

https://www.niddk.nih.gov/health-information/digestive-diseases/peptic-ulcers-stomach-ulcers/eating-diet-nutrition

400 毫克一般成人參考值及非普遍安全上限的描述可以保留。

### 7. supp.saw_palmetto — 鋸棕櫚
key_safety_notes[1]、interaction_focus.focus_note_en

原句：

中：血尿或發燒合併泌尿症狀需及時評估。

EN: Hematuria or fever with urinary symptoms requires prompt assessment.

Focus note: immediate care for acute urinary retention or hematuria/fever.

兩個欄位使用的急迫程度不一致。NIDDK 的攝護腺肥大及攝護腺炎指引亦比目前引用的尿滯留頁面更直接支持血尿及發燒寒顫等紅旗。

中文替換：

突然完全無法排尿、嚴重下腹或泌尿道疼痛者須立即接受緊急醫療評估。出現血尿或排尿症狀合併發燒、寒顫者，須立即尋求醫療評估，不得使用鋸棕櫚延誤診斷或正規治療。

English replacement:

Acute inability to urinate or severe lower abdominal or urinary tract pain requires immediate emergency assessment. Blood in the urine or urinary symptoms accompanied by fever or chills requires immediate medical evaluation. Saw palmetto must not delay diagnosis or conventional treatment.

來源：

https://www.niddk.nih.gov/health-information/urologic-diseases/prostate-problems/enlarged-prostate-benign-prostatic-hyperplasia

https://www.niddk.nih.gov/health-information/urologic-diseases/prostate-problems/prostatitis-inflammation-prostate

https://www.niddk.nih.gov/health-information/urologic-diseases/urinary-retention/symptoms-causes

出血欄本身通過。 目前已正確區分個案通報、未確立因果關係以及文獻回顧未支持明確出血關聯，不需要重新撰寫。

### 8. supp.valerian — 纈草
key_safety_notes[0]

原句：

中：纈草可能與酒精及鎮靜藥產生鎮靜疊加，避免自行併用苯二氮平類、安眠藥、鴉片類及其他中樞抑制劑。

EN: Valerian may have additive sedating effects with alcohol and sedative drugs; avoid unsupervised combinations with benzodiazepines, hypnotics, opioids, or other CNS depressants.

問題是酒精只出現在風險說明，沒有列入明確的避免併用指示。NCCIH 的原意是不應與酒精或鎮靜劑同服。
NCCIH

中文替換：

纈草可能具有鎮靜作用，與酒精及鎮靜藥物併用可能增加中樞神經抑制風險。應避免飲酒及使用纈草，未經處方醫師評估不得與苯二氮平類、安眠藥、鴉片類或其他中樞神經抑制劑併用。出現嗜睡時不得駕車或操作機械。若出現難以喚醒、呼吸減慢或意識異常，須立即啟動緊急醫療處置。

English replacement:

Valerian may have sedating effects, and combining it with alcohol or sedative medications may increase central nervous system depression. Avoid alcohol while using valerian, and do not combine valerian with benzodiazepines, hypnotics, opioids, or other CNS depressants without assessment by the prescribing clinician. Do not drive or operate machinery when drowsy. Difficulty awakening, slowed breathing, or altered consciousness requires immediate emergency care.

來源：

https://www.nccih.nih.gov/health/valerian

已通過： 罕見肝損傷、複方產品因果不確定、黃疸及深色尿警示、長期使用後突然停用的注意事項。

### 9. supp.same — SAMe
common_forms_zh/en[0]

原句：

中：腸溶膜衣錠（對甲苯磺酸鹽或丁二磺酸鹽）。

EN: Enteric-coated tablets (tosylate disulfate or butanedisulfonate salts).

中文漏掉 disulfate，未準確反映完整化學形式。

中文替換：

腸溶膜衣錠；SAMe 可使用二硫酸對甲苯磺酸鹽（S-adenosyl-L-methionine disulfate tosylate）或 1,4-丁二磺酸鹽等原料形式。

English replacement:

Enteric-coated tablets; SAMe may be supplied as S-adenosyl-L-methionine disulfate tosylate or S-adenosylmethionine 1,4-butanedisulfonate.

來源：

https://webprod.hc-sc.gc.ca/nhpid-bdipsn/singredReq?id=960

https://pmc.ncbi.nlm.nih.gov/articles/PMC7734772/

加拿大衛生部的天然健康產品成分資料庫已核對兩種原料身分。
webprod.hc-sc.gc.ca

B 臨床安全已通過。 血清素症候群、雙極性情感障礙的躁症風險、levodopa 交互作用及免疫低下者的理論疑慮均已適當區分。

### 10. supp.five_htp — 5-HTP
sources[2].name

原句：

PMC (2017) — Serotonin Syndrome Clinical Overview

該來源實際是補充劑與藥物交互作用引起血清素症候群的病例報告，不是臨床總論。

中文替換：

2017 年病例報告——補充劑與藥物交互作用引起血清素症候群，並進展為急性腔室症候群。

English replacement:

2017 case report — Dietary supplement–drug interaction associated with serotonin syndrome progressing to acute compartment syndrome.

來源：

https://pmc.ncbi.nlm.nih.gov/articles/PMC5580516/

一般血清素症候群症狀與急迫程度仍以：

https://medlineplus.gov/ency/article/007272.htm

為主要來源。

B 臨床安全 APPROVE。 劑量不作推薦、血清素症候群、carbidopa、呼吸抑制、嗜酸性白血球增多－肌痛症候群及手術前停用的警示均已妥善處理。

### 11. supp.yohimbine — 育亨賓
#### 11.1 key_safety_notes[1]

原句：

中：不得自行與單胺氧化酶抑制劑（MAOI）、三環抗憂鬱藥或血壓藥物併用。

EN: Avoid unsupervised combinations with MAOIs, tricyclic antidepressants, or blood pressure medications.

NCCIH 對 MAOI、TCA 的原意是正在使用這兩類抗憂鬱藥時不應使用 yohimbe，而非僅避免自行併用。

中文替換：

正在使用單胺氧化酶抑制劑（MAOI）或三環抗憂鬱藥（TCA）者不得使用育亨賓補充品。使用降血壓藥或其他影響心血管功能的藥物者，應由處方醫師評估，不得自行併用。懷孕及哺乳期間應避免使用。由於嚴重不良反應及產品標示不可靠，不建議自行使用市售育亨賓補充品。

English replacement:

Patients taking monoamine oxidase inhibitors (MAOIs) or tricyclic antidepressants (TCAs) should not use yohimbe supplements. Patients taking antihypertensive or other cardiovascular medications require assessment by the prescribing clinician and should not self-combine these products. Avoid use during pregnancy and breastfeeding. Unsupervised use of OTC yohimbe supplements is not recommended because of serious adverse effects and unreliable product labeling.

來源：

https://www.nccih.nih.gov/health/yohimbe

https://pubmed.ncbi.nlm.nih.gov/26391406/

#### 11.2 sources[2].name

原句：

J Med Toxicol (2010) — California Poison Control System Yohimbe Exposure Surveillance

實際刊登期刊為 The Annals of Pharmacotherapy。
pubmed.ncbi.nlm.nih.gov

中文替換： Ann Pharmacother（2010）——加州毒物控制系統含育亨賓產品不良事件之回溯性研究。

English replacement: Ann Pharmacother (2010) — Retrospective review of adverse drug events associated with yohimbine-containing products reported to the California Poison Control System.

來源：

https://pubmed.ncbi.nlm.nih.gov/20442348/

目前的 49 種產品、11 種標示含量、23%–147% 的測量範圍及 4.1% 的雙重標示數據與研究摘要吻合，可保留。

## 三、各卡本次來源核對紀錄

以下將「直接開啟正文或 PubMed 摘要」與「原頁未核對，但已取得可比對的索引內容」分開記錄。

Card ID

本次實際開啟核對

原頁未核對及保留裁定

cond.measles

CDC Clinical Overview、Infection Control、Surveillance Ch.7、Vaccine Considerations、Pink Book Ch.13、WA DOH 指引、NCBAHM BIO 考綱

PMID 31672891：摘要已核，可保留。StatPearls PMID 28846330：未核對，移除。

cond.implanted_devices

CCAHM CNT 第七版、NCBAHM BIO、FDA 乳房植入物、填充物、BOTOX 仿單、PMID 25575769

PMC13299824：會議研究摘要已核，可保留但不得升格為安全性確證。PMID 15670973、42077234、39699410：摘要已核，限病例報告用途。

ex.ue18

NCBAHM ACPL Appendix A、CCAHM CNT、PMC5911139、1987 年 Journal of Chinese Medicine 肩部章節

Bastyr Therapeutics Notes p.35、p.140、Competency Checklist：未核對，不得作為已核實來源。American Dragon 不核准保留。

supp.vitamin_c

NIH ODS、PMID 26463139、23592361

PMID 25127026、30661388：索引摘要已核，可保留。

supp.potassium

NIH ODS、MedlinePlus 高血鉀、PMID 34292479、25047526

無未取得相關證據的必要來源。全部可保留。

supp.l_glutamine

DailyMed Endari 2025 仿單、MedlinePlus 胸痛

PMID 23594003、30108163：原頁未核對，研究摘要已核，可保留。

supp.l_lysine

PMID 33000161、NIH NEI Corneal Conditions

PMID 30881246、PMC6419779：可讀取摘要及文章結論，可保留。

supp.choline

NIH ODS

PMC10025538：索引內文已核，可保留。

supp.guarana

MedlinePlus 935、FDA 咖啡因指引、NIDDK GERD 飲食指引

PMID 20664420、42329224：摘要已核，可保留。

supp.saw_palmetto

NCCIH、PMID 36304597、NIDDK 尿滯留、攝護腺肥大及攝護腺炎指引

PMID 37345871、39042923、PMC10324748／PMID 37426613：摘要或索引內文已核，可保留。

supp.valerian

NCCIH、AASM 指引 PMID 27998379

LiverTox NBK548255、PMID 33086877：索引內文及摘要已核，可保留。

supp.same

NCCIH、PMID 19821403、MedlinePlus Serotonin Syndrome、加拿大衛生部 NHPID

PMID 27727432、PMC4994794、PMC7734772：相關摘要或索引內文已核，可保留。

supp.five_htp

MedlinePlus 794、MedlinePlus Serotonin Syndrome

PMC5580516：索引內文已核，可在更正為病例報告後保留。

supp.yohimbine

NCCIH Yohimbe

PMID 26391406、20442348：摘要已核，可保留，須更正後者期刊名稱。

兩處定稿說明：

麻疹第 1.2 項來源中，https://www.cdc.gov/measles/hcp/infection-control/index.html 未能開啟，請勿登記該網址。應使用已核對的 https://www.cdc.gov/infection-control/hcp/measles/index.html 。

纈草第 8 項中文的「應避免飲酒及使用纈草」應定稿為「使用纈草期間應避免飲酒」，以與英文完全一致。

本次核對不能等同於所有研究全文及所有校內教材都已查驗。沒有取得全文的研究，只核准其可由實際取得內容支持的有限敘述。

## 四、Claude Code 四題正式答覆
Q1. Saw palmetto 的 possible_bleeding_concern 可以保留嗎？

可以保留。

現有 label 可作為保守的藥物核對提醒，前提是顯示說明中的：

已有個案通報。

因果關係未確立。

文獻回顧未支持明確關聯。

抗凝血及手術患者仍應告知醫療團隊。

不必新增 enum，也不必強制改成 insufficient_data。

但若系統只顯示標籤、不顯示證據限制，則使用 insufficient_data 較合適。

Q2. Yohimbine 的搜尋別名可以保留嗎？

可以。

yohimbe

Pausinystalia yohimbe

yohimbine hydrochloride

搜尋索引可以涵蓋相關產品與化學形式，但不得用於自動判定化學身分相同、劑量等效或產品可互換。

現有 evidence_snapshot 的區分足以支持搜尋別名保留。

Q3. ex.ue18 能不能上卡？

目前不能直接上卡；但允許改為非操作性學習卡後重新送審。

功能

裁定

NCBAHM 考綱識別

可保留

體表定位

有文獻支持，可保留

氣胸及神經血管安全警訊

可保留

未核實的針刺深度、方向

維持禁止

Bastyr 配穴

待教材原文核對

疾病自動選穴及臨床推薦

維持鎖定

American Dragon 操作連結

移除

不要求一定補齊針刺深度才能製作學習卡，但不得以學習卡的核准繞過臨床操作審核。

Q4. 未核對來源能否保留？

依第三節逐張裁定。

原則為：

原頁受阻，但可取得完整摘要或相關原文： 可限於已支持的主張保留。

完全無法取得內容： 只可放入內部待查清單。

來源與研究類型、主張不符： 必須更正，不能以來源存在為由放行。

## 五、非必改建議

以下不影響本次 A／B 裁定。

所有補充劑卡增加明確的資料類別區分：營養攝取參考值、臨床研究劑量、處方劑量，避免學習者誤認為推薦治療量。

supp.potassium 將已核對的 PMID 25047526 同步補入整卡 sources 清單，目前欄位已有直接引用，因此不構成退件理由。

supp.saw_palmetto 可將 PMID 39042923 一併補入整卡來源清單，方便追溯研究劑量。

來源登記新增 full_text_verified、abstract_verified、not_verified 等核對層級，避免未來反覆送審時把不同證據程度混在一起。

## 六、最終入庫清單

本次取得雙項 APPROVE：

Plain text
supp.potassium
supp.l_glutamine
supp.l_lysine

其餘 11 張維持 HOLD，修訂後重新送審。

本裁定屬 SOL 醫學知識內容與臨床安全資料審核，不替代持照臨床專業人員的正式簽認，尤其不授權尚未核實的穴位操作。

SOL 複審完成：14/14。
