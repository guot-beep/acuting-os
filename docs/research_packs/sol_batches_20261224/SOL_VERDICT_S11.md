<!-- SOL 原文,2026-12-30 從 ChatGPT 專案對話「S11裁定與派工」逐字存下(模型 6.2 Sol Extra High)。題目見 S11.md。內容裁定,不是入庫授權。
更正題目數字:S11-5 我寫「約 129 張多數只有短標籤」,實際盤點是 134 張:純標籤 44、含句子 90。SOL 的規則按類型分,不受影響。 -->

SOL｜S11 正式內容裁定與主線派工

基準版本：main @ 0a057da0

本次為醫學內容及工作流程裁定，不構成入庫、合併 main 或部署授權。

一、S11 裁定總表
題號 裁定 處理方式
S11-1 (HOLD) 未核實的研究句保留於審核資料，不在正式卡片顯示
S11-2a 獨活 (HOLD) 不得直接替換成分名稱後保留抗癌結論
S11-2b 黃芩 (HOLD) 成分名稱錯誤，另有細胞株鑑定問題
S11-2c 補骨脂 (改字) 校正化學成分名稱
S11-2d 紅花 (刪除) 藥材基原與成分混淆
S11-3 催產 (必改) 傳統教材記載與臨床適應症分離
S11-4 代赭石 (必改) 校正成分及性味，刪除未證實降壓說法
S11-5 批次處理 (同意) 純標籤可批次移除，仍須 Ting 核准
S11-1｜未核實的腫瘤研究句

裁定：HOLD 句不應顯示於正式卡片。

Claude Code 所寫的標題及段末警語方向正確，但不足以讓未經核實的研究內容取得顯示資格。

使用環境 是否保留
正式臨床知識卡 否
學習卡、考題及搜尋結果 否
臨床推理與推薦引擎 否
內部審核資料及 staging 是
已查證的獨立前臨床研究欄 另行審核

內部審核畫面用語定稿：

ZH：腫瘤相關前臨床研究（來源尚未核實，暫不公開）
EN：Preclinical cancer-related research (sources not yet verified; withheld from publication).

未來若研究來源已核實，仍須明確區分體外研究、動物研究與人體臨床研究，不得將前兩者轉換成臨床抗癌功能。

依據：美國 National Cancer Institute（NCI）指出，目前沒有草藥產品被證實可以有效治療癌症。

https://www.cancer.gov/about-cancer/causes-prevention/risk/myths

必改： 已上線的第一批16張，如仍有 HOLD 研究句公開顯示，須列入待修清單，交 Ting 核准處理。

S11-2｜化學成分名稱錯誤
a. 獨活

裁定：整句 HOLD，不得直接改成 scopoletin 後上線。

Scopolamine：東莨菪鹼，屬於莨菪烷類生物鹼。
Scopoletin：東莨菪內酯，屬於香豆素類化合物。

兩者完全不同。雖然有獨活萃取物中 scopoletin 的研究，但尚未核實原句所指的大鼠乳腺腫瘤研究是否確實使用該成分。

來源：

https://pubchem.ncbi.nlm.nih.gov/compound/Scopoletin
https://pubchem.ncbi.nlm.nih.gov/compound/Scopolamine
https://www.frontiersin.org/journals/pharmacology/articles/10.3389/fphar.2024.1268464/full

處理：保留原句於審核紀錄，正式卡片不顯示。

b. 黃芩

裁定：整句 HOLD。

Claude Code 的名稱判斷正確：

中文 英文 CAS
白楊素 Chrysin 480-40-0
黃芩素 Baicalein 491-67-8

另外發現一項重要問題：ATCC 已將 KB（CCL-17）列為受 HeLa 細胞污染的細胞株，不建議用作原始組織來源的研究模型。因此不能直接將 KB 細胞實驗描述為鼻咽癌研究證據。

來源：

https://pubchem.ncbi.nlm.nih.gov/compound/Baicalein
https://pubchem.ncbi.nlm.nih.gov/compound/Chrysine
https://www.atcc.org/the-science/authentication/reclassified-cell-lines

必改： 同時檢索其他卡片是否存在「KB 鼻咽癌細胞」的錯誤描述，列出清單，不自行改寫研究結論。

c. 補骨脂

裁定：改字。

ZH：補骨脂素（Psoralen）及 8-甲氧基補骨脂素（8-Methoxypsoralen）。
EN：Psoralen and 8-methoxypsoralen.

Bavachinin 是另一種黃酮類成分，並非 psoralen。補骨脂的成分鑑定研究也將两者分別列出。

來源：

https://pubchem.ncbi.nlm.nih.gov/compound/Psoralen
https://pubchem.ncbi.nlm.nih.gov/compound/Bavachinin
https://pubchem.ncbi.nlm.nih.gov/compound/8-Methoxypsoralen
https://pmc.ncbi.nlm.nih.gov/articles/PMC4778231/

限制： 上述定稿僅核准成分名稱校正。如果原句後方附帶特定藥理研究結果，不能直接替換研究對象，該研究句仍須單獨審核。

d. 紅花

裁定：同意刪除原句。

紅花（Carthamus tinctorius）與番紅花（Crocus sativus）為不同植物。Crocin、crocetin、safranal 為番紅花代表性研究成分；紅花代表性成分包括羥基紅花黃色素 A 及紅花紅色素。

來源：

https://pmc.ncbi.nlm.nih.gov/articles/PMC10478662/
https://pmc.ncbi.nlm.nih.gov/articles/PMC8351732/

不得將刪除的研究句直接搬入番紅花卡，仍須核實原始來源。

S11-3｜合谷、崑崙、肩井與催產

裁定：比照 S10-6a，但須同時修正功能欄、適應症欄、考點及經絡總表。

NICE NG207 並不支持使用針灸作為引產方法。Cochrane 系統性回顧亦不足以建立可靠的臨床催產效果。

各穴中英定稿
穴位 中文教材註記 English textbook note
LI4 合谷 傳統作用記載包括催產、通經；傳統主治記載包括滯產。 Traditionally described as promoting labor and regulating menstruation; traditional indications include delayed labor.
BL60 崑崙 傳統作用記載包括催產；傳統主治記載包括難產。 Traditionally described as promoting labor; traditional indications include difficult labor.
GB21 肩井 傳統作用記載包括催產、通乳；傳統主治記載包括難產及產程延長。 Traditionally described as promoting labor and lactation; traditional indications include difficult or prolonged labor.

以上三穴必須附加相同限制語句。

ZH： 上述為傳統教材記載，不代表已證實具有可靠的臨床催產效果，亦不構成孕期施針授權。疑似難產或產程異常應立即由產科醫療團隊評估，不得以針灸延誤產科處置。

EN： These are traditional textbook descriptions and do not establish reliable clinical efficacy for labor induction or authorize needling during pregnancy. Suspected difficult labor or abnormal labor progression requires immediate obstetric assessment. Acupuncture must not delay obstetric care.

適應症欄裁定
從正式臨床適應症欄移除 Delayed labor、Difficult labor、Prolonged labor。
可移至明確標示的傳統教材註記，供考試學習。
不得繼續用於臨床配穴推薦或自動治療建議。
原有孕期禁忌及安全鎖定不得放寬。
經絡總表定稿

原句「三陰交＋合谷有強烈催產作用致流產」及「合谷：強烈催產下胎」均應移除。

ZH： 三陰交與合谷傳統上有催產相關記載，也是傳統孕期慎用或禁針穴位；現有證據不足以證實其具有可靠的催產或引發流產作用。本教材註記不構成孕期施針授權。

EN： SP6 and LI4 have traditional associations with promoting labor and are traditionally cautioned against or contraindicated during pregnancy. Current evidence does not establish reliable labor-inducing or miscarriage-inducing effects. This textbook note does not authorize needling during pregnancy.

來源：

NICE NG207 — Inducing labour
https://www.nice.org.uk/guidance/ng207
Cochrane — Acupuncture or acupressure for induction of labour
https://www.cochrane.org/evidence/CD002962_acupuncture-or-acupressure-induction-labour
Using Forbidden Points in Pregnancy: Systematic Narrative Review
https://pmc.ncbi.nlm.nih.gov/articles/PMC6918516/
Singapore General Advisory on Acupuncture and Other Related Treatment, 2021
https://isomer-user-content.by.gov.sg/80/ed5d3a03-6f68-47c1-8f85-10f5b92c4d47/general-advisory-on-acupuncture-and-other-related-treatment-%282021%29%28eng%29.pdf
S11-4｜代赭石
欄位 裁定 中文定稿 英文定稿
主要成分 改字 主要成分為三氧化二鐵（Fe₂O₃）。 The principal constituent is iron(III) oxide (Fe₂O₃).
性味 改字 苦，寒。 Bitter; cold.
降血壓臨床研究句 刪除 不顯示 Remove statement.

代赭石為赤鐵礦類礦物藥，不是碳酸鎂。其傳統性味為苦、寒。

本次查得的高血壓人體研究包含代赭石在複方中的使用，不能據此證明代赭石單味具有臨床降血壓效果。

如需保留傳統功效，可用：

ZH：傳統功效為平肝潛陽、重鎮降逆、涼血止血。
EN：Traditional actions include calming the Liver and anchoring Yang, directing rebellious Qi downward, and cooling Blood to stop bleeding.

來源：

台灣國家中醫藥研究所
https://www.nricm.edu.tw/htcm/catalog/tcm_herbal_detailsd801.html?id=1051
香港理工大學中藥資料庫
https://herbaltcm.sn.polyu.edu.hk/herbal/hematite
高血壓複方系統性回顧
https://pmc.ncbi.nlm.nih.gov/articles/PMC4322192/
S11-5｜剩餘約129張中藥卡

核准採用同一內容裁定規則批次整理，不必重複送 SOL 逐卡審核純標籤刪除。

類型 處理規則
單獨「抗腫瘤 / Antitumor activity」標籤 批次刪除
含抗癌、防癌效果的完整句子 逐句審核
已核實的動物及體外研究 獨立研究欄，另行審核
來源不明或研究對象不明 HOLD，不公開顯示
涉及人體療效、安全警告 個別送審

批次交付須包含 card ID、欄位路徑、中英原文、修改結果及適用規則。仍需 Ting 核准。

二、Claude Code 主線下一階段派工

指派 AI：Claude Code

指定視窗：現有主線治理與醫學內容修復 conversation，不另開新視窗。

(Priority 1) B｜急症指示完整性修復

優先處理直接影響病人就醫安全的內容

(Priority 2) E｜S10-3 ＋ S11 安全修復

清除現有卡片可能造成的抗癌及催產誤導

(Priority 3) A｜P17 穴位注意事項分級送審

建立可安全用於臨床和考試的穴位知識庫

TASK 1｜B — E1–E5 急症指示

範圍：

127 段 Ting 已核准內容：核對定稿版本及欄位對應。
108 段 SOL 尚未審核內容：完整盤點、分類、分批送審。
優先處理 E3–E5；E1–E2 審核登記由原視窗繼續負責，不重複作業。

急迫程度統一分類：

911
立即急診
當日醫療評估
儘速就醫
常規追蹤

驗收條件：

未審108段均有唯一識別及審核狀態。
中英文急迫程度完全一致。
不得存在不當自行停用處方藥的指示。
已核准與未核准內容不得混合入庫。
每個改動可追溯原文、定稿及來源。

不可動： 其他視窗的 E1–E2 審核登記、病名卡紅旗規則、全域治理引擎。

TASK 2｜E — S10-3 剩餘批次＋S11

範圍：

第二批24張草稿。
剩餘約129張卡。
第一批已上線16張的 HOLD 顯示狀態核查。
本次 S11-2、S11-3、S11-4 涉及的欄位及相關引用。

先完成純標籤批次整理，再處理含完整研究句的卡片。

驗收條件：

所有修改均有逐卡清單。
未核實研究句不進入公開卡片或臨床推薦。
中英內容同步。
同步核查考點、經絡總表、搜尋索引及配穴推薦是否仍引用已移除內容。
未改動既有藥物交互作用旗標。

不可動： 中西藥交互提醒引擎、未經核准的其他醫學功能、既有孕期安全鎖定。

TASK 3｜A — P17 穴位注意事項

基準分支：

claude/p17-relift-20261229 @ 45127932

不要一次送審約500條，先按風險分批。

順序 審核範圍
第一批 胸背氣胸、眼眶、頸部、脊髓風險
第二批 腹部臟器、主要神經血管、孕期禁忌
第三批 其他深度、方向及操作注意事項

建議每批20–30條。

驗收條件：

每條附穴位 ID、原文、中英修訂稿及來源。
針刺方向、深度、解剖位置分開核對。
引用必須能支持具體操作內容。
來源不足即 HOLD。
不得因翻譯或措辭調整而放寬既有安全限制。

不可動： 已核准 N1–N6 裁定、ex.ue18 安全鎖定、全域穴位資料結構及其他視窗正在整改的系統架構。

三、暫不指派
工作 原因
C：P18 症狀卡 待本輪高風險工作完成後安排
D：P12 西藥新卡152張 維持 staging，下一輪優先處理97張正文修正
新增其他大型模組 暫不擴大工作範圍

全程限制： 不合併 main、不自行部署、不開啟 Mode B、不修改 AcuTing Play。各工作完成後獨立交付驗收報告，由 Ting 逐批核准。

本次裁定以提供的文字、可查證的公開資料及所述分支狀態為依據；我尚未直接驗證 repository 內完整卡片、commit 或實際程式執行結果。未核實的原始研究不予放行。
