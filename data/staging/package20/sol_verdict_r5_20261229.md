# SOL 第五輪裁定原文(2026-12-29,對 2cc29d28;末段是 cond.opioid_use_disorder 一句改字的補充裁定)

對話 6b336f16-3f9c-83e8-9815-b65320dfe81b;以下逐字取自頁面文字。裁定不是入庫核准檔。

---

AcuTing OS｜Package 20 R5 正式複審裁定

審核版本： 2cc29d28
審核範圍： 8 張病症卡，Revision 6
對照版本： 2298f927

已完整閱讀兩份附件，逐項核對第四輪裁定的 10 項必改、修改前後的完整欄位，以及本輪額外保留與新增的內容。

R4 必改完成
10 / 10
R5 雙項核准
8 / 8
剩餘必改
0
整卡退件
0

本輪結論：全部 8 張均核准，不需要再進行第六輪文字複審。

01｜cond.burns 燒燙傷

A 內容：APPROVE

B 臨床安全：APPROVE

R4 核對：1/1 完成。

深部環狀燒傷的解剖位置及呼吸、遠端灌流異常條件已正確寫入。

併入原有列舉句沒有刪除其他燒傷轉診條件。

Finding 與 recommended_action 的急症範圍一致。

新增 J Dermatol 2020 燒傷指引來源正確。

ABA 轉診指引及日本皮膚科學會燒傷指引支持目前的風險分流原則。
ABA Burn Care
+1

必改：0。

建議： 中文列舉中的「呼吸受限、遠端肢體灌流異常」可改用「或」連接，使任一條件即可觸發急症的意思更明確。屬文字優化，不阻擋核准。

來源：

https://www.ameriburn.org/burn-care-team/resources/guidelines-for-burn-patient-referral

https://doi.org/10.1111/1346-8138.15335

02｜cond.post_bariatric_surgery 減重手術術後狀態

A 內容：APPROVE

B 臨床安全：APPROVE

R4 核對：1/1 完成，包含指定的三處欄位修正。

red_flags[1].finding：已限定為仍能維持補水且無急症警訊。

red_flags[1].recommended_action：當日醫療評估、硫胺素缺乏處理及急症升級條件均已寫入。

red_flags[2].recommended_action：已明確指出急診轉送不以懷疑硫胺素缺乏為前提。

嚴重低血糖不得因補充硫胺素而延誤葡萄糖治療的安全原則已保留。

BOMSS 2020 指引支持疑似硫胺素缺乏時立即治療，不應等待檢驗結果，給藥途徑依臨床狀況決定。
pmc.ncbi.nlm.nih.gov
+1

必改：0。

建議： 前端應將 emergency 的 recommended_action 與對應 finding 一起呈現，避免將非口服硫胺素的急症處理建議抽離臨床情境。現有完整欄位可核准。

來源：

https://link.springer.com/article/10.1186/s13017-022-00452-w

https://pmc.ncbi.nlm.nih.gov/articles/PMC7583474/

03｜cond.peritonitis 腹膜炎

A 內容：APPROVE

B 臨床安全：APPROVE

R4 核對：1/1 完成。

腹水 PMN 達 250 cells/mm³ 的高警覺條件已正確限定於肝硬化合併腹水患者。

已明確提醒評估續發性腹膜炎感染來源。

X 光辨識游離氣體與 CT 評估穿孔位置的用途已正確區分。

已補入陰性 X 光不能排除胃腸道穿孔的警語。

WSES 指引已加入 sources 及中英文 field_sources。

診斷段落與相關肝病及急症外科指引一致。
Wiley Online Library
+2

必改：0。

建議：無。

來源：

https://doi.org/10.1002/hep.31884

https://pmc.ncbi.nlm.nih.gov/articles/PMC6947898/

https://www.hepatitisc.uw.edu/go/management-cirrhosis-related-complications/ascites-diagnosis-management/core-concept

04｜cond.chlamydia 披衣菌感染

A 內容：APPROVE

B 臨床安全：APPROVE

R4 核對：1/1 完成。

Urgent finding 已明確排除 emergency 警訊。

即使骨盆腔發炎症狀輕微，仍須當日接受醫療評估。

懷孕、疑似異位妊娠及其他急症條件未被移除。

睪丸扭轉的緊急轉診與不得延誤處置警語完整保留。

分流原則符合 CDC 對 PID 早期辨識與重症處理的建議。
STI Treatment Guidelines
+1

必改：0。

建議：無。

來源：

https://www.cdc.gov/std/treatment-guidelines/pid.htm

05｜cond.gonorrhea 淋病

A 內容：APPROVE

B 臨床安全：APPROVE

R4 核對：2/2 完成。

第一項：PID emergency 範圍

已正確納入劇烈疼痛、高燒、嚴重嘔吐、懷孕、疑似異位妊娠、生命徵象不穩定及不能排除外科急症等條件，不再要求骨盆疼痛與發燒必須同時存在。

第二項：acupuncture_scope.precautions

已正確區分：

疑似感染性關節炎或播散性淋病：立即急診。

單純膿性生殖道分泌物且無急症警訊：儘速接受 STI 檢測及醫療評估。

中英文一致，且新增 SANJO 2023 欄位來源正確。感染性關節炎不能因缺乏發燒而排除。
STI Treatment Guidelines
+2

必改：0。

建議：無。

來源：

https://www.cdc.gov/std/treatment-guidelines/pid.htm

https://www.cdc.gov/std/treatment-guidelines/gonorrhea-adults.htm

https://jbji.copernicus.org/articles/8/29/2023/index.html

06｜cond.suicidal_ideation 自殺意念

A 內容：APPROVE

B 臨床安全：APPROVE

R4 核對：2/2 完成。

第一項：被動死亡意念分流

已移除必須合併嚴重絕望或激躁的限制，單獨存在的被動死亡意念亦會觸發當日專業安全評估。

第二項：強制拘留用語

中英文均已改為鼓勵患者留在安全場所接受陪伴與評估。無法確認安全時立即啟動專業緊急處置，不以自行強制拘留取代危機介入。

額外保留內容裁定：

保留內容

裁定

988 Suicide & Crisis Lifeline

APPROVE

不得僅依患者口頭承諾判斷安全

APPROVE

兩項保留均正確。NIMH 明確區分協作式安全計畫與缺乏效力的安全契約；危機專線可提供輔助支持，但不能取代迫切危險時的緊急處置。
National Institute of Mental Health (NIMH)

當日評估仍屬 AcuTing 診間保守安全規範，而非宣稱所有非迫切自殺意念均須急診。

必改：0。

建議：無。

來源：

https://www.nimh.nih.gov/research/research-conducted-at-nimh/asq-toolkit-materials/adult-outpatient/adult-outpatient-brief-suicide-safety-assessment-guide

07｜cond.pediculosis 蝨病

A 內容：APPROVE

B 臨床安全：APPROVE

R4 核對：1/1 完成。

體蝨合併發燒或疑似蝨媒全身性感染的英文處置已改為立即急診評估。

原診間布單清潔、交叉感染防護及避免感染皮膚針刺的內容均已保留。

中英文急症分流一致。

額外修改裁定：

修改內容

裁定

保留 PubMed PMID 28714128

APPROVE

新增 IUSTI PDF

APPROVE

保留陰蝨 STI 篩檢建議

APPROVE

體蝨警語併入原操作注意事項

APPROVE

新增 CDC 流行性斑疹傷寒來源

APPROVE

本輪重新核對 IUSTI PDF，確認為 2017 年歐洲陰蝨管理指引，支持藍色皮膚斑點、內衣血點及其他 STI 篩檢。PDF 與 PubMed 為同一篇文獻，不應計為兩份獨立證據。美國 CDC 的性伴侶回溯期限為一個月，目前卡片採用該規範正確。
iusti.org
+2

體蝨合併發燒立即急診屬 AcuTing 的保守轉診規範，不應描述為 CDC 對所有此類患者的強制急診要求。

必改：0。

建議： 可保留 R4 的非強制建議，將英文 assessment for persistent infestation 改為 persistent infestation has been ruled out，更精確對應中文及 CDC 原則。不阻擋本輪核准。

來源：

https://pubmed.ncbi.nlm.nih.gov/28714128/

https://iusti.org/wp-content/uploads/2026/03/PPubis.pdf

https://www.cdc.gov/std/treatment-guidelines/ectoparasitic.htm

https://www.cdc.gov/typhus/about/epidemic.html

https://www.cdc.gov/lice/about/body-lice.html

08｜cond.mrsa_infection MRSA 感染

A 內容：APPROVE

B 臨床安全：APPROVE

R4 核對：1/1 完成。

已將緊急外科評估與廣效經驗性抗菌治療明確限定於疑似壞死性軟組織感染情境。

其他重症感染由醫療團隊依感染部位、嚴重程度及臨床指徵決定治療。

生命徵象不穩定或不能安全轉送時，立即啟動 EMS 的警語完整。

已消除所有急診感染病例均需緊急外科介入及廣效抗菌治療的錯誤暗示。

上述修正符合 IDSA 皮膚與軟組織感染指引。
idsociety.org

必改：0。

建議：無。

來源：

https://www.idsociety.org/practice-guideline/skin-and-soft-tissue-infections/

https://jbji.copernicus.org/articles/8/29/2023/index.html

R5 正式裁定總表

卡片 ID

A 內容

B 臨床安全

必改數

cond.burns

APPROVE

APPROVE

0

cond.post_bariatric_surgery

APPROVE

APPROVE

0

cond.peritonitis

APPROVE

APPROVE

0

cond.chlamydia

APPROVE

APPROVE

0

cond.gonorrhea

APPROVE

APPROVE

0

cond.suicidal_ideation

APPROVE

APPROVE

0

cond.pediculosis

APPROVE

APPROVE

0

cond.mrsa_infection

APPROVE

APPROVE

0

合計

8/8

8/8

0

Package 20 第一批累計 SOL 審核進度（含前輪已核准卡片）
20 / 20
100% APPROVED
此為內容及臨床安全審核進度，非正式部署進度。
Claude Code 交接裁定

指派 AI： Claude Code
指定視窗： Package 20 R5 複審工作視窗，commit 2cc29d28

本輪 8 張卡正式登記為 SOL_R5_APPROVED。

R4 全部 10 項必改結案。

不必因非強制建議而開啟 R6。

cond.labor_preparation、ex.ue18 原有安全鎖定不變。

Production 部署須另行授權。

Mode B 維持關閉。

審核限制： 本輪已完整核對附件中的修改前後欄位，並重新查閱關鍵指引。未變更欄位沿用 R4 裁定，未重新讀取 GitHub 實際 commit 全卡或測試前端分流程式。本裁定屬 SOL 的 AI 內容與臨床安全審核，不替代持照臨床專業人員的最終簽認。

ChatGPT can make mistakes. Check important info.
You said:
8 張收到。另外請裁定一句小改字：cond.opioid_use_disorder 第四輪已雙項 APPROVE，入庫檢查要求凡提到停藥的句子必須明寫「諮詢」或「聯絡」醫療團隊。acupuncture_scope.co_management 最後一句想改成：

ZH：任何減量或停藥均須先諮詢成癮醫療團隊，並由團隊與病人共同決策。
EN：Any taper or discontinuation requires consultation and shared decision-making with the addiction-treatment team.

原句是「任何減量停藥須由成癮醫療團隊與病人共同決策」／「any taper requires shared decision-making with the addiction-treatment team」。該欄其他文字不動。請回覆這張卡改字後 A 內容、B 臨床安全是否都仍為 APPROVE。
Worked for 7s
ChatGPT said:
cond.opioid_use_disorder｜補充裁定

A 內容：APPROVE

B 臨床安全：APPROVE

核准直接採用以下定稿：

ZH： 任何減量或停藥均須先諮詢成癮醫療團隊，並由團隊與病人共同決策。

EN： Any taper or discontinuation requires consultation and shared decision-making with the addiction-treatment team.

理由： 中英文語意一致，明確涵蓋減量及停藥，強化不得自行調整藥物的安全原則，符合 SAMHSA TIP 63 指引。
Medications for Opioid Use Disorder

來源：https://www.samhsa.gov/sites/default/files/pep21-02-01-002.pdf

必改：0。

本次局部修改核准，原 R4 雙項 APPROVE 裁定維持有效，無須重新送審整張卡。
