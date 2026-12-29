# SOL 裁定原文:59 張中藥卡風險旗標

收到:2026-12-25,ChatGPT 對話「中藥卡風險裁定」,模型 6.2 Sol Extra High。題目見 HERB_SAFETY_FLAGS_59_SOL.md。**Ting 尚未核准。**

---

SOL 正式裁定｜HERB_SAFETY_FLAGS_59

送審基準： main 0674374a
審核範圍： R0、R1、A1–A16、B1–B4、C1–C10
裁定原則： 不以現有卡片文字、活血化瘀分類或單純實驗藥理作為臨床風險旗標的充分證據。

R｜全庫統一判準

R0 | 同意，補充條件 | 人體研究、可信病例報告、監管機構安全警示或明確的專業藥材專論，可以支持相應風險旗標；僅有動物或體外研究者不掛臨床交互風險旗標，另存研究備註。傳統中醫辨證禁忌須獨立標示，不得視為已證實的西醫交互作用。來源必須符合藥材基原、藥用部位、劑型及使用途徑 | 高信心。

R1 | 同意統一 | 明確禁用、忌用或不應使用 → pregnancy_caution；慎用、須經專業評估 → pregnancy_review；同一藥卡原則上不重複掛兩個。缺乏資料不得等同安全，也不能自行推定為禁用。若來源存在分歧，須標明來源或製劑差異 | 高信心。

建議同步統一 UI：

旗標

中文

English

pregnancy_caution

孕期應避免使用／禁用

Avoid use during pregnancy

pregnancy_review

孕期須專業評估

Pregnancy — professional review required

以上為 AcuTing OS 的治理分類，不是 FDA 孕期風險分級。

A｜中西藥風險提醒（優先處理）
A1–A8：出血及抗凝血

A1 桃仁 | 掛 | anticoagulant_review | 系統性回顧收錄一宗華法林合用後 INR 升高病例，但因果關係及停藥驗證有限；不足以認定桃仁本身必然造成出血。《Warfarin and food, herbal or dietary supplement interactions: A systematic review》https://doi.org/10.1111/bcp.14404 | 中信心。
bpspubs.onlinelibrary.wiley.com

A2 川牛膝 | 掛一個 | bleeding_review；不掛 anticoagulant_review | 台灣衛福部中藥材辨識資料明確提醒月經過多者不應使用；直接抗凝血藥交互作用的人體證據查不到。https://www.mohw.gov.tw/dl-10963-08f18658-4be1-4645-931d-788abe5f23dd.html | 中信心。
mohw.gov.tw

A3 五靈脂 | 不掛 | — | 《Two new isopimarane diterpenes from the feces of Trogopterus xanthipes》僅支持體外抗凝血及抗血小板活性；臨床交互作用查不到。https://pubmed.ncbi.nlm.nih.gov/19954761/ | 中高信心。
pubmed.ncbi.nlm.nih.gov

A4 薑黃 | 掛 | bleeding_review、anticoagulant_review | 紐西蘭 Medsafe 有華法林合用後 INR 顯著升高的病例及正式安全警示，適用於藥用或補充劑型薑黃／薑黃素，不應直接擴展至一般烹調用量。https://www.medsafe.govt.nz/safety/ews/2018/Turmeric.asp | 高信心。
medsafe.govt.nz

A5 虎杖 | 不掛 | — | 虎杖及白藜蘆醇的實驗性抗血栓研究不能直接證明虎杖飲片與抗凝血藥的臨床交互作用；符合 R0 的直接證據查不到 | 中信心。

A6 銀杏 | 不掛 | — | 依卡片分類及生食中毒描述，此卡應是白果 Ginkgo Semen（種子），不是銀杏葉 Ginkgo Folium；不得移植銀杏葉萃取物的出血資料。建議立即修正卡名並確認基原。香港理工大學中藥資料庫：https://herbaltcm.sn.polyu.edu.hk/tc/herbal/ginkgo-seed ；NIH NCCIH：https://www.nccih.nih.gov/health/ginkgo/index.html | 高信心。
herbaltcm.sn.polyu.edu.hk
+1

A7 麝香 | 不掛 | — | 香港衛生署資料提及抗凝血藥理作用，但未提供足以確認人體出血或抗凝血藥交互作用的臨床結果；直接人體證據查不到。https://www.cmro.gov.hk/html/gb/useful_information/public_health/publication/Interesting_Chinese_Herbs_2.html | 中高信心。
cmro.gov.hk

A8 酒 | 掛 | bleeding_review、anticoagulant_review | 美國 NIAAA 確認酒精與華法林合用的重大出血風險，尤其大量飲酒者；應註明乙醇暴露量與使用頻率。https://www.niaaa.nih.gov/health-professionals-communities/core-resource-on-alcohol/alcohol-medication-interactions-potentially-dangerous-mixes | 高信心。
niaaa.nih.gov

A9–A11：鎮靜類

A9 茯神 | 不掛 | — | 茯苓類傳統安神用途及實驗研究不能證明茯神與鎮靜藥合用會產生過度鎮靜；直接人體交互作用查不到。《Chemical constituents and pharmacological properties of Poria cocos》https://pubmed.ncbi.nlm.nih.gov/21347995/ | 中信心。
pubmed.ncbi.nlm.nih.gov

A10 燈心草 | 不掛 | — | 香港中醫藥管理委員會資料支持傳統治療心煩、失眠的用途，但與鎮靜催眠藥交互作用查不到。https://www.cmchk.org.hk/news/081203_e.pdf | 中高信心。
cmchk.org.hk

A11 酒 | 掛 | sedative_medication_review | NIAAA：酒精與鎮靜催眠藥、苯二氮平類及鴉片類藥物併用，可增加中樞神經及呼吸抑制風險。https://www.niaaa.nih.gov/health-professionals-communities/core-resource-on-alcohol/alcohol-medication-interactions-potentially-dangerous-mixes | 高信心。
niaaa.nih.gov

A12–A13：低血鉀與電解質

A12 番瀉葉 | 掛 | dehydration_electrolyte_review | EMA 番瀉葉專論：長期濫用可能造成水分及電解質失衡、低血鉀，進而影響強心苷及抗心律不整藥物安全。https://www.ema.europa.eu/system/files/documents/herbal-monograph/sennae_folium_-_mo_en.pdf | 高信心。
monograph

A13 蘆薈 | 掛 | dehydration_electrolyte_review | EMA 蘆薈乾燥葉汁專論確認低血鉀與電解質失衡風險；此裁定適用於口服瀉下用蘆薈乾燥汁液，不適用於外用蘆薈凝膠。https://www.ema.europa.eu/en/documents/herbal-monograph/final-european-union-herbal-monograph-aloe-barbadensis-mill-and-aloe-various-species-mainly-aloe-ferox-mill-and-its-hybrids-folii-succus-siccatus_en.pdf | 高信心。
ema.europa.eu

A14–A15：低血壓

A14 萹蓄 | 不掛 | — | EMA 萹蓄專論未確立臨床低血壓風險；查不到符合 R0 的降壓藥交互證據。https://www.ema.europa.eu/en/documents/herbal-monograph/final-european-union-herbal-monograph-polygonum-aviculare-l-herba_en.pdf | 中高信心。
ema.europa.eu

A15 辛夷 | 不掛 | — | 辛夷為木蘭屬植物花蕾，不是厚朴樹皮；其人體低血壓或與降壓藥合用風險查不到。香港理工大學中藥資料庫：https://herbaltcm.sn.polyu.edu.hk/herbal/biond-magnolia-flower | 中高信心。
herbaltcm.sn.polyu.edu.hk

A16：59 味漏列風險補查

以下為新增裁定，子編號供 Claude Code 分別登錄。

A16.1 穿心蓮 | 掛 | hypotension | 人體研究觀察到服用後短暫血壓下降；MSKCC 特別提醒與降壓藥併用須注意。https://pubmed.ncbi.nlm.nih.gov/28249303/ ；https://www.mskcc.org/cancer-care/integrative-medicine/herbs/andrographis | 中高信心。
pubmed.ncbi.nlm.nih.gov
+1

A16.2 酒 | 掛 | blood_sugar_review、hypotension、arrhythmia_risk | 酒精可造成延遲性低血糖、加重部分降壓藥作用，並與心律不整相關，須考慮飲酒量及用藥情況。ADA 2026 糖尿病照護標準：https://diabetesjournals.org/care/article/49/Supplement_1/S89/163932 ；NIAAA：https://www.niaaa.nih.gov/health-professionals-communities/core-resource-on-alcohol/medical-complications-common-alcohol-related-concerns | 高信心。
American Diabetes Association
+2

A16.3 茶葉 | 掛 | anticoagulant_review、arrhythmia_risk | 大量綠茶攝取曾有降低華法林抗凝血作用的病例；EMA 藥用綠茶專論亦列心律不整為禁忌。注意：華法林病例的方向是 INR 下降，而非升高，不掛 bleeding_review。https://pubmed.ncbi.nlm.nih.gov/10332534/ ；https://www.ema.europa.eu/en/documents/herbal-monograph/final-community-herbal-monograph-camellia-sinensis-l-kuntze-non-fermentatum-folium_en.pdf | 中高信心。
pubmed.ncbi.nlm.nih.gov
+1

A16.4 薑黃 | 掛 | blood_sugar_review | 人體隨機試驗的統合分析支持藥用薑黃補充劑可能降低血糖；不代表已證實會造成藥物性低血糖。https://pubmed.ncbi.nlm.nih.gov/37471428/ | 中信心。
pubmed.ncbi.nlm.nih.gov

A16.5 馬齒莧 | 有條件掛 | blood_sugar_review、hypotension | 人體研究及統合分析顯示部分馬齒莧補充製劑可影響血糖及血壓；限與研究製劑相符的藥用情境，不直接推廣至一般食用量。https://pubmed.ncbi.nlm.nih.gov/37661794/ ；https://pubmed.ncbi.nlm.nih.gov/26854844/ | 中信心。
pubmed.ncbi.nlm.nih.gov
+1

A16.6 番瀉葉 | 掛 | arrhythmia_risk | EMA 明確提醒長期濫用造成的低血鉀可能影響抗心律不整藥物安全；屬電解質失衡的次發風險。https://www.ema.europa.eu/en/medicines/herbal/sennae-folium | 高信心。
monograph

A16.7 蘆薈 | 掛 | arrhythmia_risk | 同屬口服瀉下製劑因低血鉀造成的次發性風險，不適用於外用凝膠。https://www.ema.europa.eu/en/medicines/herbal/aloes-folii-succus-siccatus | 高信心。
ema.europa.eu

A16.8 白附子 | 有條件掛 | arrhythmia_risk | 中國醫藥信息查詢平台收錄過量中毒伴心室早期收縮的病例敘述；須註明中毒或使用不當情境，原始病例全文尚未核實。https://www.dayi.org.cn/cmedical/300114 | 中信心。
dayi.org.cn

A16.9 黑芝麻 | 不掛，保留研究備註 | — | 黑芝麻粉有人體降壓研究，但未充分證實一般藥用黑芝麻造成臨床低血壓。https://doi.org/10.1186/1475-2891-10-82 | 中信心。

A16.10 碧玉散 | 暫不掛 | KEEP_HOLD | 碧玉散存在同名異方。若確定為滑石、甘草、青黛組成的內服方，應再評估甘草相關低血鉀及心律風險，不得把複方當單味藥直接處理。https://jicheng.tw/tcm/book/%E9%86%AB%E6%96%B9%E9%9B%86%E8%A7%A3/index.html ；https://www.nccih.nih.gov/health/licorice-root | 高信心。
jicheng.tw
+1

A16.11 其他漏列候選 | 暫不掛 | — | 辛夷的鎮靜藥交互作用、桑白皮的降血糖作用、黃精的降血糖作用、山豆根的直接心律不整風險，以及其他未列品項：本輪查不到足以支持新增對應旗標的直接臨床證據 | 中信心。

注意： 有條件掛的項目，如果目前系統不能保留劑型及風險情境說明，應先 KEEP_HOLD，不要直接寫入無條件旗標。

B｜孕期欄位矛盾修正

B1 川牛膝 | 掛，統一為孕婦禁用 | pregnancy_caution | 衛福部新營醫院中藥處方集及衛福部中藥材辨識資料均支持避免孕期使用。https://www.syh.mohw.gov.tw/english/public/download/645/16518193587647.pdf#page=57 ；https://www.mohw.gov.tw/dl-10963-08f18658-4be1-4645-931d-788abe5f23dd.html | 高信心。

B2 鱉甲 | 掛，統一為孕婦禁用 | pregnancy_caution | 長庚中醫婦科妊娠用藥資料及衛福部專業醫師答覆均支持避免使用。https://sp1.hso.mohw.gov.tw/doctor/All/ShowDetail.php?q_no=42623 | 中高信心。
sp1.hso.mohw.gov.tw

B3 薑黃 | 掛，統一為孕期應避免藥用 | pregnancy_caution | 台灣 TFDA 不建議孕婦食用薑黃補充產品，NIH NCCIH 提醒孕期補充劑可能不安全；不得將一般烹調用量一概列為禁忌。https://www.fda.gov.tw/TC/newsContent.aspx?cid=5049&id=22050 ；https://www.nccih.nih.gov/health/turmeric | 高信心。
fda.gov.tw
+1

B4 冰片 | 掛，統一為孕婦慎用 | pregnancy_review | 衛福部中藥製劑輔導資料及長庚妊娠用藥資料支持慎用；天然冰片、合成冰片及不同製劑仍應分別核對。https://www.mohw.gov.tw/dl-67296-d8ef4b64-30e8-46b6-870e-012a93506305.html#page=84 | 中高信心。
mohw.gov.tw

C｜其他安全旗標
C1：原卡只寫孕期禁用（9 張）

不得直接將九張全部批次掛成孕期禁用。

C1.1 桃仁 | 掛，通用藥材卡改為孕婦慎用 | pregnancy_review | TFDA 安全用藥手冊及香港理工大學均列慎用；若實際使用的核准單味產品標籤明載忌用，仍應遵守該產品標籤。https://herbaltcm.sn.polyu.edu.hk/tc/herbal/peach-seed | 中高信心。

C1.2 辛夷 | 掛，改為孕期須專業評估，不宜自行使用 | pregnancy_review | AHPA《Botanical Safety Handbook》辛夷專論，動物子宮刺激研究與傳統慎用建議，不足以宣稱已證實人體流產風險。https://s3.amazonaws.com/thinkific-import/5076/AmericanHerbalProductsAssociationsBotanicalSafetyHandbook2ndEd11529438093468-1559675898898.pdf#page=568 | 中信心。
s3.amazonaws.com

C1.3 白附子 | 掛，炮製品孕婦慎用；生品不得自行內服 | pregnancy_review | 香港理工大學白附子專論。https://herbaltcm.sn.polyu.edu.hk/herbal/giant-typhonium-rhizome | 中高信心。

C1.4 瞿麥 | 掛，改為孕婦慎用 | pregnancy_review | 香港理工大學瞿麥專論及新營醫院中藥處方集。https://herbaltcm.sn.polyu.edu.hk/herbal/lilac-pink-herb | 中高信心。

C1.5 五靈脂 | 掛，改為孕婦慎用 | pregnancy_review | 香港理工大學五靈脂專論。https://herbaltcm.sn.polyu.edu.hk/tc/herbal/trogopterus-dung | 中高信心。

C1.6 麝香 | 掛，保留孕婦禁用 | pregnancy_caution | 香港衛生署中醫藥規管辦公室麝香專文。https://www.cmro.gov.hk/html/b5/useful_information/public_health/publication/Interesting_Chinese_Herbs_2.html | 高信心。

C1.7 番瀉葉 | 掛 | pregnancy_caution | EMA 藥用番瀉葉專論列孕期禁忌；此裁定限定藥用番瀉葉製劑，不代表所有標準化番瀉苷藥品的各國標籤完全相同。https://www.ema.europa.eu/en/medicines/herbal/sennae-folium | 高信心。

C1.8 蘆薈 | 掛 | pregnancy_caution | EMA 口服蘆薈乾燥葉汁專論列孕期禁忌。https://www.ema.europa.eu/en/medicines/herbal/aloes-folii-succus-siccatus | 高信心。

C1.9 虎杖 | 掛，改為孕婦慎用 | pregnancy_review | 新營醫院中藥處方集及中國醫藥信息查詢平台虎杖專論。https://www.dayi.org.cn/cmedical/301276 | 中高信心。

C2：原卡只寫孕期慎用（8 張）

C2.1 淡竹葉 | 掛 | pregnancy_review | 煙台市政府中藥衛教建議孕婦使用前經專業中醫師評估。https://www.yantai.gov.cn/col/col93842/art/2026/art_090b11edfcd64950916b9e5c28308fb2.html | 中信心。

C2.2 通草 | 掛 | pregnancy_review | 香港理工大學通草專論。https://herbaltcm.sn.polyu.edu.hk/tc/herbal/ricepaperplant-pith | 中高信心。

C2.3 射干 | 掛 | pregnancy_review | 香港理工大學射干專論及新營醫院中藥處方集。https://herbaltcm.sn.polyu.edu.hk/tc/herbal/blackberrylily-rhizome | 中高信心。

C2.4 羚羊角 | 暫不掛 | KEEP_HOLD | 不同製劑及二手資料的孕期限制不一致；通用單味藥材的權威孕期警語查不到。https://herbaltcm.sn.polyu.edu.hk/herbal/antelope-horn | 中信心。

C2.5 銀杏（白果） | 掛 | pregnancy_review | 新加坡食品局對白果種子有孕婦及其他易受影響人群的毒性防護提醒；不得引用銀杏葉的孕期出血資料代替。https://ask.gov.sg/sfa/questions/cmvhqelh103f94h01f5om7kaq | 中信心。
Are gingko seeds safe to eat?

C2.6 敗醬草 | 暫不掛 | KEEP_HOLD | 私人醫藥資料庫列孕婦慎用，但本輪未核實相符基原的官方專論或直接孕期臨床證據，查不到 | 中低信心。

C2.7 酒 | 掛，升級為孕期避免使用 | pregnancy_caution | CDC 確認妊娠期飲酒沒有已知安全用量。https://www.cdc.gov/alcohol-pregnancy/about/ | 高信心。

C2.8 碧玉散 | 暫不掛 | KEEP_HOLD | 必須先確定方劑組成、出典及使用途徑；針對該卡實際處方的孕期資料查不到 | 高信心。

C3：脾胃虛寒／便溏（23 張）

本組旗標屬於傳統中醫辨證用藥提醒，不等同於經現代臨床試驗證實的禁忌。

C3.01 白薇 | 掛 | cold_digestive_weakness | 衛福部中藥材性味及注意事項比較研究：https://www.mohw.gov.tw/dl-45533-3e632b19-50d3-4555-8b5d-b767834f5622.html#page=132 | 中高信心。

C3.02 大薊 | 掛 | cold_digestive_weakness | 中國醫藥信息查詢平台大薊專論：https://www.dayi.org.cn/cmedical/300236 | 中信心。

C3.03 小薊 | 掛 | cold_digestive_weakness | 中國醫藥信息查詢平台小薊用藥說明：https://m.dayi.org.cn/qa/228399 | 中信心。

C3.04 射干 | 掛 | cold_digestive_weakness | 中國中醫科學院相關專業審核資料：https://www.dayi.org.cn/cmedical/303416.html | 中高信心。

C3.05 槐花 | 掛 | cold_digestive_weakness | 中國醫藥信息查詢平台槐花專論：https://s.dayi.org.cn/mip/s/cmedical/301310.html | 中信心。

C3.06 白茅根 | 掛 | cold_digestive_weakness | 中國醫藥信息查詢平台白茅根用藥說明：https://m.dayi.org.cn/qa/228269 | 中信心。

C3.07 石決明 | 掛 | cold_digestive_weakness | 衛福部中藥材比較研究：https://www.mohw.gov.tw/dl-45533-3e632b19-50d3-4555-8b5d-b767834f5622.html#page=137 | 中高信心。

C3.08 羚羊角 | 掛 | cold_digestive_weakness | 北京藥品監管部門藥材資料：https://yjj.beijing.gov.cn/yjj/resource/cms/article/435858/435995/2017110815415432289.pdf#page=4 | 中高信心。

C3.09 荷葉 | 掛 | cold_digestive_weakness | 中國醫藥信息查詢平台荷葉專論：https://s.dayi.org.cn/mip/s/cmedical/301178.html | 中信心。

C3.10 萹蓄 | 掛 | cold_digestive_weakness | KingNet 中藥資料庫萹蓄用藥禁忌：https://www.kingnet.com.tw/tcm/medicine_info?mid=296 | 中低信心，建議補一級教材來源。

C3.11 鱉甲 | 掛 | cold_digestive_weakness | 衛福部台灣ｅ院中醫師專業說明：https://sp1.hso.mohw.gov.tw/doctor/All/ShowDetail.php?q_no=42623 | 中高信心。

C3.12 黑芝麻 | 掛 | cold_digestive_weakness | 北京中醫醫院指出腹瀉及便溏患者須限制使用；不當作所有脾虛患者的絕對禁忌。https://www.bjzhongyi.com/gzb_kpyd_detail/17118.html | 中高信心。

C3.13 紫草 | 掛 | cold_digestive_weakness | 香港理工大學紫草專論：https://herbaltcm.sn.polyu.edu.hk/tc/herbal/arnebia-root | 中高信心。

C3.14 穿心蓮 | 掛 | cold_digestive_weakness | 台灣農業部藥用植物資料：https://kmweb.moa.gov.tw/subject/subject.php?id=37271&print=Y | 中高信心。

C3.15 山豆根 | 掛 | cold_digestive_weakness | 香港衛生署山豆根安全專論：https://www.cmro.gov.hk/html/b5/useful_information/public_health/publication/AdverseEvents3.html | 高信心。

C3.16 馬齒莧 | 掛 | cold_digestive_weakness | 香港理工大學馬齒莧專論：https://herbaltcm.sn.polyu.edu.hk/herbal/purslane-herb | 中高信心。

C3.17 垂盆草 | 掛 | cold_digestive_weakness | 中國醫藥信息查詢平台垂盆草專論：https://www.dayi.org.cn/cmedical/300195 | 中信心。

C3.18 敗醬草 | 掛 | cold_digestive_weakness | 衛福部中藥材比較研究所收錄的中藥學教材注意事項：https://www.mohw.gov.tw/dl-45534-59450e2c-4de6-4454-a452-b9aba2e4ebd7.html#page=117 | 中高信心。

C3.19 番瀉葉 | 掛 | cold_digestive_weakness | 中國醫藥信息查詢平台番瀉葉茶資料：https://m.dayi.org.cn/dietGuidelines/1007733 | 中信心。

C3.20 蘆薈 | 掛 | cold_digestive_weakness | 衛福部中藥材使用注意事項比較研究：https://www.mohw.gov.tw/dl-45534-59450e2c-4de6-4454-a452-b9aba2e4ebd7.html#page=122 | 中高信心。

C3.21 胖大海 | 掛 | cold_digestive_weakness | 中國醫藥信息查詢平台胖大海專業用藥資料：https://m.dayi.org.cn/qa/169993 | 中信心。

C3.22 茶葉 | 掛 | cold_digestive_weakness | 中國醫藥信息查詢平台藥用茶葉專論；需區分藥用茶葉與不同發酵程度的日常茶飲。https://www.dayi.org.cn/cmedical/1113915 | 中信心。

C3.23 碧玉散 | 暫不掛 | KEEP_HOLD | 同名異方及藥材組成未確認；原處方相符的專業證據查不到 | 高信心。

C4：毒性

C4.1 白附子 | 掛 | toxicity_review | 香港衛生署毒性中藥名錄。https://www.cmro.gov.hk/html/b5/useful_information/public_health/pamphlet/General_Knowledge_of_Toxic_Chinese_Herbal_Medicines.html | 高信心。

C4.2 銀杏（白果） | 掛 | toxicity_review | 白果種子具神經毒性，有人體中毒及抽搐病例，烹煮亦不能保證完全消除風險。https://www.chp.gov.hk/en/media/116/106964.html ；https://pubmed.ncbi.nlm.nih.gov/11240603/ | 高信心。

C4.3 山豆根 | 掛 | toxicity_review | 香港衛生署有過量中毒安全資料。https://www.cmro.gov.hk/html/b5/useful_information/public_health/publication/AdverseEvents3.html | 高信心。

C4.4 穿心蓮 | 不掛原候選旗標，必須另補嚴重過敏警示 | — | 單憑「有小毒」不足以確立固有毒性；但澳洲 TGA 確認有嚴重全身性過敏反應及死亡病例通報。應使用適合過敏風險的旗標；若尚無此旗標，至少先補明確安全警語。https://www.tga.gov.au/sites/default/files/2026-04/andrographis-paniculata-andrographis-anaphylaxis-updated-safety-review.pdf | 高信心。
Updated safety review

C5：劑量與炮製

C5.1 白附子 | 掛 | dose_preparation_review | 生白附子屬毒性藥材，須辨明炮製品；不可與白附片或製附子混淆。香港衛生署：https://www.cmro.gov.hk/files/b5/useful_information/public_health/health_promo_events/boards/2025boards-id-for-easily-confused-cmms.pdf | 高信心。

C5.2 山豆根 | 掛 | dose_preparation_review | 香港衛生署專論所列乾燥藥材內服用量範圍為 3–6 g，超量可能中毒；不得直接套用於濃縮顆粒或提取物。https://www.cmro.gov.hk/html/b5/useful_information/public_health/publication/AdverseEvents3.html | 高信心。

C5.3 磁石 | 掛 | dose_preparation_review | 香港理工大學支持先煎；長庚大學中醫學系礦石類資料提醒丸散不宜多服。不宜僅憑難以消化宣稱所有磁石製劑均禁止長期使用。https://herbaltcm.sn.polyu.edu.hk/tc/herbal/magnetite ；https://cm2.cgu.edu.tw/p/405-1069-87243%2Cc12962.php?Lang=zh-tw | 中高信心。

C6：配伍禁忌

C6.1 五靈脂 | 掛 | incompatibility_review | 人參與五靈脂屬傳統十九畏配伍提醒，並非已證實的現代藥物交互毒性。衛福部新營醫院處方集：https://www.syh.mohw.gov.tw/english/public/download/645/16518193587647.pdf#page=58 | 高信心。

C6.2 赤石脂 | 掛，修正分類文字 | incompatibility_review | 官桂／肉桂與赤石脂屬十九畏，而非十八反；建議改寫為「傳統配伍不宜同用」。https://www.syh.mohw.gov.tw/english/public/download/645/16518193587647.pdf#page=58 | 高信心。

C7：哺乳期

C7 番瀉葉 | 掛，改寫原卡絕對禁忌 | lactation_review | EMA 的藥用番瀉葉專論列哺乳期禁用，但 NIH LactMed 認為一般常規劑量的現代番瀉製劑可以用於哺乳期。應依實際製劑及適用標籤評估。https://www.ema.europa.eu/en/medicines/herbal/sennae-folium ；https://www.ncbi.nlm.nih.gov/books/NBK501349/ | 高信心。
NCBI Bookshelf

C8：兒科

C8.1 銀杏（白果） | 掛 | pediatric_review | 兒童尤其須留意白果種子的中毒風險。香港食物安全中心：https://www.cfs.gov.hk/english/multimedia/multimedia_pub/files/plant_toxin.pdf | 高信心。

C8.2 飴糖 | 不掛 | — | 小兒疳積屬特定傳統辨證限制，不等於所有兒童使用飴糖都有額外藥物安全風險；普遍兒科禁忌的證據查不到 | 中高信心。

C9：肝病

C9 酒 | 掛 | liver_disease_review | NIDDK 肝硬化治療指引及酒精相關肝病資料支持避免飲酒；不同肝病的具體限制應依疾病及醫囑決定。https://www.niddk.nih.gov/health-information/liver-disease/cirrhosis/treatment | 高信心。

C10：失眠

C10 茶葉 | 掛 | insomnia_review | FDA 咖啡因安全資料支持過量咖啡因可能造成失眠及睡眠障礙。適用於含咖啡因茶葉產品。https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much | 高信心。

本輪額外發現：應補入安全修正佇列

藥材

建議補充

桃仁

toxicity_review：苦杏仁苷相關氰化物中毒，有人體病例

白果

dose_preparation_review：生食及過量中毒

番瀉葉

pediatric_review：依 EMA 藥用製劑年齡限制

蘆薈

pediatric_review、lactation_review：限口服瀉下製劑

馬齒莧、白茅根

pregnancy_review：有衛福部傳統用藥注意資料

穿心蓮

嚴重全身性過敏反應警示

淡竹葉、黃精

cold_digestive_weakness：補查已漏列的傳統辨證注意

碧玉散

移入方劑身分核查佇列

主要補充來源：

桃仁人體中毒病例：https://pubmed.ncbi.nlm.nih.gov/24466722/

EMA 蘆薈專論：https://www.ema.europa.eu/en/medicines/herbal/aloes-folii-succus-siccatus

衛福部孕期中藥用藥衛教：https://www.mohw.gov.tw/dl-59421-954684c6-6e4b-4f7a-811e-c3f37db51cfb.html

北京市中醫藥管理局黃精資料：https://zyj.beijing.gov.cn/sy/whkp/202512/t20251202_4316399.html

SOL 最終治理裁定
APPROVE_WITH_EDITS

旗標修正方案

已有充分證據的項目可以準備 staging 修正稿。
KEEP_HOLD

尚有未核實問題

同名異方、基原不明、來源不足及無法顯示風險條件的項目，不得直接入庫。
NOT_GRANTED

Production Authorization

本次僅核准相應旗標的內容修訂方向，不等於完整藥卡臨床驗收或正式上線授權。
給 Claude Code 的五項執行要求

「不掛」代表本輪沒有足夠證據，不代表已確認沒有風險。

同為 anticoagulant_review，桃仁或薑黃可能增強抗凝血作用，綠茶則可能減弱華法林作用，說明文字不得混用。

白果與銀杏葉，以及白附子與白附片，必須分別管理。

所有孕期旗標須回頭核對卡片原文，禁止只補旗標而不修正矛盾文字。

方劑的中西藥提醒應檢查已確認的組成藥材，而不是只檢查方劑名稱自身有無旗標。

版本補充： 台灣中藥典第五版已公告，但到 2027 年 7 月 1 日才生效；其孕期警語區分禁用、忌用、慎用三個層次。AcuTing OS 目前若只保留兩個旗標，仍須在文字欄位保存原始來源的細分等級。

https://dep.mohw.gov.tw/DOcMAP/cp-759-88571-108.html

本次已逐號處理完整附件，但部分傳統中藥禁忌只能找到專業次級資料，部分人體中毒病例未取得原始全文，已反映在信心等級及擱置裁定中，不能視為所有 59 張藥卡均已完成獨立臨床驗證。
