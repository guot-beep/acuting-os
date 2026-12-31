# SOL 裁定 S12（原文逐字存檔）

- 日期 2026-12-30，模型 6.2 Sol Extra High
- 對話 https://chatgpt.com/g/g-p-6a73c8e524cc81919d2b33c21e60b2d1-acuting-os-tao-lun/c/6b359eb3-4660-83e8-a71e-8a0cedc7c3ec
- 題目 S12.md；基準 main 851c2111
- 裁定不是入庫授權，上線由 Ting 核准。

SOL｜S12 醫學內容裁定

Production Authorization = NOT_GRANTED

本輪裁定適用於 AcuTing OS 的公開知識卡、臨床查詢及學習系統。所有修改仍須經 Ting 核准後才能入庫及部署。

一、S12-1｜方劑卡「現代運用」

題號

裁定

處理方式

S12-1a

APPROVE

移除直接將癌症或白血病列作治療適應症的項目，原文存檔。

S12-1b

HOLD

癌症症狀、治療副作用及輔助療法，暫停公開，等待逐項證據審查。

S12-1a：核准使用統一規則批次處理

適用於所述 88 張方劑卡，包括胃癌、乳癌、肝癌、肺癌、白血病等直接疾病名稱。

必須：

逐卡列出刪除的中英文項目。

中英文依語義配對，不可只按字串批次刪除。

原文、來源、卡片 ID、欄位路徑全部保留於審核紀錄。

不得刪除癌症相關安全警告、轉診指示及交互作用提醒。

不得因刪除癌症項目而誤刪其他有獨立意義的適應症。

S12-1b：暫不核准保留在適應症清單

癌症本身的治療與癌症患者的支持性照護是不同概念。但即使是支持性照護，也不能僅憑 American Dragon 的 Treats 清單認定某一方劑安全有效。

若需要保留一般性說明，可使用以下文字，放在安全說明欄，而非適應症欄。

ZH： 本方在癌症相關症狀或治療副作用方面的臨床療效與安全性尚未充分確立。不得用以替代或延誤標準癌症治療。癌症患者使用前須由腫瘤科醫療團隊評估。

EN： The clinical efficacy and safety of this formula for cancer-related symptoms or treatment-related adverse effects have not been adequately established. It must not replace or delay standard cancer treatment. Patients with cancer should consult their oncology team before use.

依據：NCI 與 NCCIH 均區分癌症治療及支持性照護，並提醒草藥可能干擾標準治療。
NCI
+2

來源：

https://www.cancer.gov/about-cancer/causes-prevention/risk/myths

https://www.nccih.nih.gov/health/cancer-and-complementary-health-approaches-what-you-need-to-know

https://www.cancer.gov/about-cancer/treatment/cam/hp/dietary-interactions-pdq

二、S12-2｜方劑卡療效斷言（10 條）

題號

方劑

裁定

理由

1

小柴胡湯

刪除

不足以支持臨床抗腫瘤療效已獲證實的結論。

2

小柴胡湯

改寫

有體外研究，但不可外推至人體；11 種細胞株的數字未核實。

3

小柴胡湯

刪除＋HOLD

癌症適應症刪除；併發症及治療副作用 HOLD。

4

半夏瀉心湯

改寫

有特定化療相關口腔黏膜炎的人體研究，但不足以支持原文的廣泛療效。

5

四逆湯

刪除

缺乏足夠臨床依據，且含具有心臟毒性風險的附子。

6

小青龍湯

HOLD

動物研究原始來源未核實。

7

六味地黃丸

HOLD

抗癌機轉及臨床推論缺乏可核實依據。

8

槐花散

HOLD

單一成分或細胞實驗不能等同整體方劑的臨床療效。

9

酸棗仁湯

HOLD

單味藥成分研究不能直接證明方劑有效。

10

十全大補湯

改寫＋刪除

人體證據有限，不支持強效抗腫瘤或廣泛減毒宣稱。

S12-2.2｜小柴胡湯

原文中的「11 種」維持 HOLD。已查到可核實的人肝細胞癌及膽管癌細胞株體外研究。
pubmed.ncbi.nlm.nih.gov

僅可放入研究欄：

ZH： 體外研究曾觀察到小柴胡湯水溶性成分抑制部分肝細胞癌及膽管癌細胞株增殖，但此結果不能證明人體抗癌療效或臨床使用安全性。

EN： In vitro studies have reported inhibition of proliferation in certain hepatocellular carcinoma and cholangiocarcinoma cell lines by water-soluble constituents of Sho-saiko-to. These findings do not establish anticancer efficacy or clinical safety in humans.

來源：https://pubmed.ncbi.nlm.nih.gov/8275481/

S12-2.3｜小柴胡湯應用欄

癌症病名全部移除。癌性發熱、癌性腹水、化療不良反應及 TACE 術後症候群維持 HOLD，不列為一般適應症。

必須額外保留或補充安全警語：

ZH： 化療期間出現發熱可能是嚴重感染的表現，須立即聯絡腫瘤科醫療團隊，不得以中藥自行處理或延誤醫療評估。

EN： Fever during chemotherapy may indicate a serious infection. Contact the oncology team immediately. Do not self-treat with herbal medicine or delay medical evaluation.

來源：CDC，https://www.cdc.gov/cancer-preventing-infections/patients/fever.html

S12-2.4｜半夏瀉心湯

此項不建議完全撤銷所有研究內容。已查到特定日本漢方製劑 TJ-14 的隨機對照研究，但原文把特定症狀研究擴大成廣泛癌症療效，必須修正。
pubmed.ncbi.nlm.nih.gov
+2

ZH： 特定半夏瀉心湯漢方製劑（TJ-14）曾用於化療相關口腔黏膜炎的臨床研究。部分研究提示可能縮短症狀持續時間，但預防效果及整體臨床效益仍需進一步確認。這些結果不能證明本方具有抗癌療效，也不能直接外推至其他劑型或煎劑。

EN： A specific Hangeshashinto preparation (TJ-14) has been studied for chemotherapy-induced oral mucositis. Some studies suggest a possible reduction in symptom duration, but preventive efficacy and overall clinical benefit require further confirmation. These findings do not establish anticancer efficacy and cannot be directly extrapolated to other preparations or decoctions.

限定研究欄，不加入臨床適應症清單。

來源：

https://pubmed.ncbi.nlm.nih.gov/25983022/

https://pubmed.ncbi.nlm.nih.gov/29805697/

https://pubmed.ncbi.nlm.nih.gov/42423860/

S12-2.5｜四逆湯

原抗癌輔助段落整段刪除，附子安全警語必須保留。

ZH： 本方含附子，使用不當可能引起嚴重心律不整及其他中毒反應。不應依癌症診斷自行使用本方，亦不得以本方替代或延誤腫瘤科治療。

EN： This formula contains aconite root (Fu Zi). Improper use may cause serious cardiac arrhythmias and other toxic effects. It should not be self-administered based on a cancer diagnosis or used to replace or delay oncology treatment.

來源：National Capital Poison Center，https://www.poison.org/articles/why-is-monkshood-considered-a-poison--174

S12-2.6–9｜統一 HOLD 規則

四項原文移至不公開審核區，等待原始文獻、研究材料及研究類型核實。

不需要為了填滿欄位而另寫推測性藥理內容。

尤其注意：

槐花散：成分研究不等於方劑研究。

酸棗仁湯：單味藥研究不等於複方研究。

六味地黃丸：生化指標變化不等於人體臨床療效。

小青龍湯：動物模型結果不等於癌症預防效果。

S12-2.10｜十全大補湯

必改標題：

ZH：癌症支持性照護相關研究（臨床證據有限）

EN：Research on supportive cancer care (limited clinical evidence)

ZH： 部分小型臨床研究探討十全大補湯在癌症治療相關副作用及疲勞方面的可能作用，目前證據不足以確認其臨床效益或抗癌療效。癌症患者使用前須由腫瘤科醫療團隊評估。

EN： Small clinical studies have investigated Shi Quan Da Bu Tang for cancer treatment-related adverse effects and fatigue. Current evidence is insufficient to establish its clinical benefit or anticancer efficacy. Patients with cancer should consult their oncology team before use.

加減欄的 For cancer: + Anti-cancer herbs：直接刪除，不替換。

來源：Memorial Sloan Kettering Cancer Center（MSKCC），https://www.mskcc.org/cancer-care/integrative-medicine/herbs/shi-quan-da-bu-tang

三、S12-3｜化療藥物交互作用
P0 優先修正

同意你的判斷。這裡不能單純刪掉增效宣稱，必須把已發現的風險資訊移入交互作用或安全欄。

S12-3.1｜小柴胡湯與 5-FU、IL-2

裁定：APPROVE_WITH_EDITS

已查到小柴胡湯與 5-FU 及 IL-2 併用的動物研究，但不能據此認定人體併用具有療效或安全性。
pubmed.ncbi.nlm.nih.gov
+1

ZH： 小柴胡湯與氟尿嘧啶（5-FU）或白介素-2（IL-2）併用的相關研究主要來自動物模型，人體交互作用、臨床療效及安全性尚未充分確立。接受相關癌症治療的患者不得自行併用本方，使用前須由腫瘤科醫療團隊評估。

EN： Studies of Sho-saiko-to combined with fluorouracil (5-FU) or interleukin-2 (IL-2) have primarily involved animal models. Human interactions, clinical efficacy, and safety have not been adequately established. Patients receiving these cancer treatments should not combine them with this formula without prior assessment by their oncology team.

來源：

https://pubmed.ncbi.nlm.nih.gov/3761748/

https://pubmed.ncbi.nlm.nih.gov/9339641/

S12-3.2｜加味逍遙散與 5-FU

裁定：APPROVE_WITH_EDITS

已查到直接相關的大鼠藥物動力學研究，觀察到 5-FU 在腦內半衰期及清除率的變化。這不是人體化療增效的證據。
pmc.ncbi.nlm.nih.gov

ZH： 動物研究顯示，加味逍遙散可能改變氟尿嘧啶（5-FU）的藥物動力學，包括腦內半衰期延長與清除率降低。其人體臨床意義尚不明確，不應解讀為化療增效。接受氟尿嘧啶治療的患者不得自行併用本方，使用前須由腫瘤科醫療團隊或腫瘤科藥師評估。

EN： Animal studies suggest that Jia Wei Xiao Yao San may alter fluorouracil (5-FU) pharmacokinetics, including prolonging its half-life and reducing its clearance in the brain. The clinical significance in humans remains uncertain, and these findings should not be interpreted as enhanced chemotherapy efficacy. Patients receiving fluorouracil should not use this formula concurrently without prior assessment by their oncology team or oncology pharmacist.

其餘兩項：

直接抑制乳癌、肝癌增殖與轉移：HOLD，不公開。

改善肝癌患者免疫力、疲勞、厭食、情緒低落：HOLD，不列入臨床效益。

來源：

https://pmc.ncbi.nlm.nih.gov/articles/PMC4377464/

https://www.mskcc.org/cancer-care/integrative-medicine/herbs/xiao-yao-san

S12-3.3｜小柴胡湯與干擾素
併用禁忌

裁定：APPROVE_WITH_EDITS

日本 PMDA 的小柴胡湯製劑仿單明確將 interferon-alpha 與 interferon-beta 列為併用禁忌，原因為間質性肺炎風險。小柴胡湯相關間質性肺炎亦有死亡病例報告。
pmda.go.jp
+1

研究欄及交互作用欄統一使用：

ZH： 小柴胡湯與干擾素 α 或 β 併用為禁忌，可能引起嚴重間質性肺炎。小柴胡湯相關間質性肺炎已有死亡病例報告。若目前正在併用，應停止自行續用小柴胡湯並立即聯絡處方醫療團隊，不可自行停用處方干擾素。

EN： Concurrent use of Sho-saiko-to with interferon alpha or beta is contraindicated because of the risk of serious interstitial pneumonitis. Fatal cases of Sho-saiko-to-associated interstitial pneumonitis have been reported. Patients currently combining these treatments should not take further doses of Sho-saiko-to without medical guidance and should contact their prescribing team immediately. Do not discontinue prescribed interferon without medical guidance.

來源：

日本 PMDA 製劑仿單：https://www.pmda.go.jp/PmdaSearch/iyakuDetail/ResultDataSetPDF/460026_5200073D1117_1_18

日本 PMDA 安全性資訊 No.146：https://www.pmda.go.jp/safety/info-services/drugs/calling-attention/safety-info/0147.html

新發現：小柴胡湯另有安全缺口需要排查

日本小柴胡湯醫療用萃取製劑的仿單亦將肝癌、肝硬化及特定血小板低下的慢性肝炎患者列為禁忌。

必須檢查現行卡是否已有上述警告。 若缺少，另建 P0 審核項目，明確標示日本製劑仿單的適用範圍，不可擅自將不同製劑視為完全相同。

交互作用引擎處理

配對

裁定

小柴胡湯 × Interferon α／β

明確併用禁忌

小柴胡湯 × 5-FU

人體證據不足，專業評估提醒

小柴胡湯 × IL-2

動物研究，專業評估提醒

加味逍遙散 × 5-FU

潛在藥物動力學交互作用，人體意義未明

後三項不得自動升級為已證實的人體交互作用或絕對禁忌。

四、S12-4｜白花蛇舌草、半枝蓮

子題

裁定

a. 課件抗癌字樣只保留於考點

APPROVE_WITH_EDITS

b. 癌症高劑量從劑量欄移除

APPROVE

c. 癌症適應症與功能標籤移除

APPROVE

這兩張卡應保留學校考試需要的知識，但不能把考試教材的分類當成人體臨床療效證據。

白花蛇舌草 Bai Hua She She Cao

功能欄： 保留原有非癌症相關的中醫傳統功能，刪除「抗癌方向」「腫瘤輔助」用語。

考點欄定稿：

ZH：學校教材將白花蛇舌草列於 WM: Anti-Cancer 學習內容，並列舉直腸癌、胃癌及食道癌。此為課程辨識考點，不代表已證實人體抗癌療效或臨床適應症。

EN：The school course materials categorize Bai Hua She She Cao under “WM: Anti-Cancer” and list rectal, gastric, and esophageal cancers. This is a curriculum recognition point and does not establish anticancer efficacy or clinical indications in humans.

研究欄定稿：

ZH：白花蛇舌草已有體外及動物腫瘤相關研究，但缺乏足夠的人體臨床證據支持其癌症治療用途。

EN：Oldenlandia diffusa has been investigated in laboratory and animal cancer studies, but sufficient human clinical evidence supporting its use as a cancer treatment is lacking.

來源：https://www.mskcc.org/cancer-care/integrative-medicine/herbs/oldenlandia-diffusa

半枝蓮 Ban Zhi Lian

考點欄定稿：

ZH：學校教材將半枝蓮列於 WM: Anti-Cancer 學習內容。此為課程辨識考點，不代表已證實人體抗癌療效或臨床適應症。

EN：The school course materials categorize Ban Zhi Lian under “WM: Anti-Cancer.” This is a curriculum recognition point and does not establish anticancer efficacy or clinical indications in humans.

研究欄定稿：

ZH：半枝蓮已有體外、動物及少量人體腫瘤相關研究，但目前證據不足以確認其抗癌療效，亦不能直接外推至不同製劑或劑量。

EN：Scutellaria barbata has been investigated in laboratory, animal, and a limited number of human cancer-related studies. Current evidence is insufficient to establish anticancer efficacy and cannot be directly extrapolated to different preparations or doses.

來源：https://www.mskcc.org/cancer-care/integrative-medicine/herbs/scutellaria-barbata

劑量欄裁定

中藥

課件一般劑量（依送審資料）

癌症專用高劑量

白花蛇舌草

15–30 g

移除、原文存檔

半枝蓮

9–30 g

移除、原文存檔

上述一般劑量僅核准作為教材學習紀錄，仍須核對原課件、藥材及劑型，不等於核准臨床處方劑量。

系統必須隔離

考點內保留的 Anti-Cancer 字樣，不得進入：

臨床推薦引擎

癌症適應症搜尋索引

方劑及中藥治療配對

劑量推薦

病人衛教輸出

學習模式可以保留，但必須連同證據限制一起呈現。

五、S12-5｜蜈蚣、巴豆
高毒性藥材
S12-5.1｜蜈蚣

裁定：APPROVE_WITH_EDITS

適應症欄的 cancer/tumors：移除。

藥理欄的 antineoplastic (sarcoma)：HOLD，原文存檔。

傳統功能「散結」不必因為此次癌症審查一併移除，但不得將其解釋為治療惡性腫瘤。

安全欄定稿：

ZH：蜈蚣為有毒中藥材，可能引起中毒及過敏反應。其人體抗癌療效尚未充分確立，不得自行用於癌症治療。

EN：Medicinal centipede (Scolopendra) is a toxic medicinal substance that may cause poisoning and allergic reactions. Its anticancer efficacy in humans has not been adequately established. It should not be self-administered as a cancer treatment.

來源：

香港理工大學中藥資料庫：https://herbaltcm.sn.polyu.edu.hk/herbal/centipede

人體過敏原相關研究：https://pubmed.ncbi.nlm.nih.gov/32680616/

S12-5.2｜巴豆

裁定：APPROVE_WITH_EDITS

不同意將「喉閉或痰閉竅絡等極端閉證」原樣保留在臨床適應症。

喉閉可能涉及急性呼吸道阻塞。如果只補上「專家監督」，仍可能造成延誤急救。

可移至古法辨識或考點欄。

ZH： 古籍曾記載巴豆用於喉閉、痰閉等證候，僅作傳統醫學及考試辨識，不構成現代臨床使用建議。巴豆具有劇毒，不可自行使用。若出現疑似呼吸道阻塞、呼吸困難或意識改變，應立即撥打 911，不得以中藥延誤急救。

EN： Historical texts describe the use of Ba Dou for traditional patterns involving throat obstruction or phlegm obstruction. This information is for historical and examination recognition only and does not constitute a modern clinical recommendation. Ba Dou is highly toxic and must not be self-administered. If airway obstruction, breathing difficulty, or altered consciousness is suspected, call 911 immediately. Do not delay emergency care by administering herbal medicine.

來源：

香港醫院管理局有毒植物圖鑑：https://www3.ha.org.hk/toxicplant/hk/croton_tiglium.html

NIH MedlinePlus 呼吸道阻塞：https://medlineplus.gov/ency/article/000067.htm

六、S12-6｜吐血 Hematemesis 中英文急診級別

裁定：APPROVE_WITH_EDITS

同意修正英文，但建議將 emergency care 明確寫成 transfer to the emergency department，以完全對應中文的送急診。

完整中英文定稿：

ZH：限制：急性大量出血初期，血紅素與血壓可能暫時正常。絕不可因初次血紅素正常或單次血壓尚可而延誤送急診。

EN：Limitation: Hemoglobin and blood pressure may initially remain normal despite significant acute bleeding. Never delay transfer to the emergency department because of a normal initial hemoglobin level or a single acceptable blood pressure reading.

急迫程度：立即急診。

上一段針對疑似大量上消化道出血、持續吐血或休克的 立即撥打 911 指示必須保留，不得降級。

來源：

ACG Clinical Guideline: Upper Gastrointestinal and Ulcer Bleeding（2021）：https://pubmed.ncbi.nlm.nih.gov/33929377/

Society for Academic Emergency Medicine：https://www.saem.org/about-saem/academies-interest-groups-affiliates2/cdem/for-students/online-education/m4-curriculum/group-m4-approach-to/gi-bleed

七、下一階段派工

指派 AI：Claude Code
指定視窗：AcuTing OS 主線醫學內容整改
任務編號：CLAUDE-S12-CANCER-SAFETY-01

建議調整執行順序如下：

順序

任務

優先級

1

小柴胡湯干擾素禁忌、化療交互作用修正

P0

2

巴豆、四逆湯及癌症高劑量安全整改

P0

3

吐血中英文急迫程度一致性

P0

4

88 張方劑卡癌症適應症批次清理

P1

5

方劑療效斷言及課件考點隔離

P1

6

TASK 3：P17 高風險穴位，每批 20–30 條

P0

S12 高風險修改草稿完成並送審後，即可接續 P17，不必等待 S12 全部部署。

驗收必須包含
中英文修改前後對照。
刪除及 HOLD 原文完整存檔。
癌症安全警語沒有被刪除。
研究欄、學習欄與臨床推薦資料隔離。
交互作用證據分級正確。
不存在可由搜尋或推薦引擎重新露出的 HOLD 項目。
不自動 merge 或部署。
不涉及 AcuTing Play。

審核限制： 本輪已依送審文字及可查閱的外部醫學來源裁定，未獨立核對 Git 分支實際內容、學校原始課件或全部 88 張方劑卡。因此完整資料差異及原始教材核對仍是入庫前必要驗收項目。

Production Authorization = NOT_GRANTED
