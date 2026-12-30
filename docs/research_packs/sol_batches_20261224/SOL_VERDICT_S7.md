# SOL 裁定 S7(原文逐字)

- 收到:2026-12-29 約 19:50;模型 6.2 Sol(Extra High)。題目:S7.md @ a40ef26c。線上版本:main 098ef4e1。
- 對話:https://chatgpt.com/g/g-p-6a73c8e524cc81919d2b33c21e60b2d1-acuting-os-tao-lun/c/6b347e0e-1d7c-83e8-ac85-19a21ef12a88
- 內容裁定,不是入庫授權。
- Claude 核對引句:CDC 中風、CDC 敗血症、AAFP、MedlinePlus 三頁、NHS 兩頁、Cleveland Clinic、StatPearls 兩篇、Cipro 標籤、NCI 都在原頁找到原句。還沒核到:FDA 投影片、EFSA、ACR/EULAR、馬來西亞衛生部、新營醫院、dayi、WHO PDF、J-STAGE。

---

SOL｜S7 醫學內容審核裁定

審核基準：AcuTing OS，main 098ef4e1，依送審文字及外部醫學來源核對。

總裁定：5 題均須改字，不建議照用現文。 本裁定不等於入庫或上線授權。

S7-1｜頭痛（tdis.tou_tong）

裁定：改字

必改：將原第 3 條拆成四項獨立紅旗，不得要求四項條件同時成立。

S7-1a｜新發神經功能缺損

中文定稿：頭痛伴突然出現的局部神經功能缺損，例如單側肢體無力、臉部下垂、言語障礙或突然視力喪失，應立即撥打 911，即使症狀已自行消失。新發但逐漸進展的神經功能缺損，應立即前往急診；若無法確定發作時間或懷疑中風，應撥打 911。

英文定稿：Headache accompanied by sudden focal neurological deficits, such as unilateral limb weakness, facial droop, speech difficulty, or sudden vision loss, requires an immediate call to 911, even if symptoms resolve. New but gradually progressive neurological deficits require immediate emergency department evaluation. If the time of onset is uncertain or stroke is suspected, call 911.

急迫程度：911／立即急診，依上述觸發條件區分。

S7-1b｜50 歲以上新發頭痛

中文定稿：50 歲及以上新發頭痛，應於當日接受醫療評估，以排除巨細胞動脈炎及其他繼發性頭痛原因；若無法取得當日評估，應前往急診。若伴突然視力喪失或其他急性中風症狀，應立即撥打 911。

英文定稿：A new-onset headache in a person aged 50 years or older requires same-day medical evaluation to rule out giant cell arteritis and other secondary causes of headache. If same-day evaluation is unavailable, seek emergency department care. If accompanied by sudden vision loss or other acute stroke symptoms, call 911 immediately.

急迫程度：當日評估；符合急性中風警訊時升級為 911。

S7-1c｜漸進性惡化

中文定稿：逐漸加重或出現明顯型態改變的頭痛，應於當日接受醫療評估，由醫師判斷是否需要神經影像檢查，以排除繼發性病因。若頭痛短時間內迅速惡化，應立即前往急診。

英文定稿：A progressively worsening headache or a headache with a significant change in pattern requires same-day medical evaluation. A physician should determine whether neuroimaging is needed to investigate secondary causes. If the headache worsens rapidly over a short period, seek immediate emergency department evaluation.

急迫程度：當日評估／立即急診。

S7-1d｜頭痛伴清晨嘔吐

中文定稿：頭痛伴新發且原因不明的清晨嘔吐，應於當日接受醫療評估。若同時出現頭痛漸進性惡化或反覆嘔吐，應立即前往急診，以排除顱內壓升高等嚴重病因。若伴急性神經功能缺損或意識改變，應立即撥打 911。

英文定稿：Headache accompanied by new, unexplained morning vomiting requires same-day medical evaluation. If accompanied by progressively worsening headache or repeated vomiting, seek immediate emergency department evaluation to rule out serious causes, including increased intracranial pressure. If acute neurological deficits or altered consciousness occur, call 911 immediately.

急迫程度：當日評估／立即急診／911。

理由：四種警訊的臨床意義及急迫程度不同。尤其是疑似中風，不能只指示安排影像檢查；50 歲及以上新發頭痛則必須考慮巨細胞動脈炎。

來源及支持原文：

1. CDC — Signs and Symptoms of Stroke
https://www.cdc.gov/stroke/signs-symptoms/

“If you think you or someone else is having a stroke, call 9-1-1 right away.”
CDC

2. AAFP — Acute Headache in Adults: A Diagnostic Approach（2022）
https://www.aafp.org/afp/2022/0900/acute-headache-adults

“Consider giant cell arteritis in patients older than 50 years who present with a new or evolving headache.”
AFP

3. MedlinePlus — Headaches: Danger Signs
https://medlineplus.gov/ency/patientinstructions/000424.htm

“Your headache gets worse over 24 hours.”

“You just started getting headaches, especially if you are older than 50.”
danger signs: MedlinePlus Medical Encyclopedia

4. NHS — Headaches
https://www.nhs.uk/symptoms/headaches/

“you or a child has a headache and is being sick (vomiting)” — 列於緊急醫療評估項目。
NHS

5. Cleveland Clinic — Increased Intracranial Pressure
https://my.clevelandclinic.org/health/symptoms/increased-intracranial-pressure-icp

“Increased intracranial pressure is a medical emergency.”
my.clevelandclinic.org

6. ACR/EULAR — 2022 Classification Criteria for Giant Cell Arteritis
https://ard.bmj.com/content/81/12/1647

支持年齡門檻採用 50 歲及以上；但分類標準不得單獨作為診斷標準。
ard.bmj.com

必改（資料庫）：

tdis.tou_tong 第 3 條與 cond.tension_headache,legacy03 同步拆分。

每項獨立設定急迫程度，不再共用「緊急轉診」或「急診轉介」標籤。

刪除一律安排影像學檢查的指示。

多項警訊同時成立時，採最高急迫程度。

建議：上述當日評估門檻屬 AcuTing OS 保守安全分流設計，並非所有來源均逐字規定相同的時間分級。

S7-2｜筋傷：感染紅旗（tdis.jin_shang）

裁定：改字

S7-2a｜紅、腫、熱合併發燒

中文定稿：患處出現紅腫發熱且伴有發燒，應立即前往急診，以排除感染性腱鞘炎、化膿性關節炎或其他嚴重感染。若同時出現新發意識混亂、昏厥或嚴重呼吸困難，應立即撥打 911。

英文定稿：Redness, swelling, and warmth of the affected area accompanied by fever require immediate emergency department evaluation to rule out infectious tenosynovitis, septic arthritis, or other serious infections. If new-onset confusion, fainting, or severe difficulty breathing occurs, call 911 immediately.

急迫程度：立即急診；出現上述全身性危急警訊時升級為 911。

S7-2b｜紅、腫、熱但沒有發燒

中文定稿：患處出現原因不明或持續加重的紅腫發熱，即使沒有發燒，也應於當日接受醫療評估。若伴有穿刺傷或割傷、迅速擴散的紅腫、劇烈疼痛或明顯活動受限，應立即前往急診，以排除深部感染。

英文定稿：Unexplained or worsening redness, swelling, and warmth of the affected area require same-day medical evaluation, even in the absence of fever. If accompanied by a puncture wound or cut, rapidly spreading redness and swelling, severe pain, or markedly restricted movement, seek immediate emergency department evaluation to rule out deep infection.

急迫程度：當日評估／立即急診。

理由：

感染性腱鞘炎可能需要緊急手術。

化膿性關節炎可能造成不可逆的關節損傷。

沒有發燒不能排除上述感染。

將合併發燒者列為立即急診，是針灸門診環境下採取的保守安全分流。

來源及支持原文：

1. MedlinePlus — Tenosynovitis
https://medlineplus.gov/ency/article/001242.htm

“An infected cut to the hands or wrists that causes infectious tenosynovitis is an emergency and may require surgery.”
medlineplus.gov

2. StatPearls — Pyogenic Flexor Tenosynovitis
https://www.ncbi.nlm.nih.gov/books/NBK576414/

“Fever is present in only 17% of affected patients.”
NCBI Bookshelf

3. StatPearls — Septic Arthritis
https://www.ncbi.nlm.nih.gov/books/NBK538176/

“Fever may be present in 40% to 60% of cases but is a nonspecific finding.”
NCBI Bookshelf

4. NHS — Septic Arthritis
https://www.nhs.uk/conditions/septic-arthritis/

“Symptoms of septic arthritis usually develop quickly over a few days and need to be checked straight away.”
NHS

5. CDC — About Sepsis
https://www.cdc.gov/sepsis/about/

“It is a life-threatening medical emergency.”
CDC

必改：

tdis.jin_shang 第 2 條及 cond.de_quervain,legacy01 同步更新。

不得將發燒設定為感染紅旗成立的必要條件。

分開登記急迫程度。

建議：疑似感染時，暫停患處針刺、推拿及其他局部治療，直至醫療評估完成。

S7-3｜筋傷：氟喹諾酮類抗生素相關肌腱損傷

裁定：改字

原文處置過輕，不符合藥品標籤。

S7-3a｜疑似肌腱炎

中文定稿：使用全身性氟喹諾酮類抗生素期間，若出現肌腱疼痛、腫脹或發炎，應立即停止使用該藥物，讓患處休息、避免運動及負重，並立即聯絡開立藥物的醫療團隊，安排當日評估及必要的替代抗生素治療。

英文定稿：If tendon pain, swelling, or inflammation occurs during systemic fluoroquinolone antibiotic treatment, stop using the medication immediately, rest the affected area, avoid exercise and weight-bearing on the affected area, and immediately contact the prescribing healthcare team for same-day evaluation and alternative antibiotic treatment if needed.

急迫程度：立即停用該藥並聯絡醫療團隊；當日醫療評估。

S7-3b｜疑似肌腱斷裂

中文定稿：若出現肌腱部位突然的斷裂聲或彈響感、受傷後立即出現瘀青，或無法活動患處或承重，應立即停止使用仍在使用的氟喹諾酮類抗生素，並立即前往急診。

英文定稿：If a sudden snap or popping sensation in a tendon area, immediate bruising following an injury, or inability to move or bear weight on the affected area occurs, immediately discontinue any ongoing fluoroquinolone antibiotic treatment and seek immediate emergency department evaluation.

急迫程度：立即急診。

理由：氟喹諾酮類抗生素具有肌腱炎及肌腱斷裂的 FDA 黑框警告。這是藥品標籤明確要求立即停藥的特殊情況，不應等待醫師批准後才停止下一劑。

來源及支持原文：

1. DailyMed — CIPRO，Warnings and Precautions 5.2
https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=888dc7f9-ad9c-4c00-8d50-8ddfd9bd27c0

“Discontinue CIPRO immediately if the patient experiences pain, swelling, inflammation or rupture of a tendon.”
dailymed.nlm.nih.gov

2. MedlinePlus — Levofloxacin
https://medlineplus.gov/druginfo/meds/a697040.html

“stop taking levofloxacin, rest, and call your doctor immediately”

“stop taking levofloxacin and get emergency medical treatment”
medlineplus.gov

3. FDA — Fluoroquinolone Safety Labeling Updates
https://www.fda.gov/files/about%20fda/published/Fluoroquinolone-Safety-Labeling-Updates-%28PDF---1.15MB%29.pdf

“Discontinue LEVAQUIN immediately at the first signs or symptoms of any serious adverse reaction.”
fda.gov

必改：

刪除「評估是否停藥」。

改為「立即停藥，並立即聯絡開立藥物的醫療團隊」。

疼痛、腫脹、發炎採 OR 邏輯，不要求同時出現。

限定適用於全身性用藥，不直接套用至所有局部眼用或耳用製劑。

建議：另增用藥史提醒，肌腱損傷亦可能於完成療程後數月內發生。已停藥者不需要再次執行停藥指令，但仍須依症狀接受醫療評估。

S7-4｜浮小麥（herb.fu_xiao_mai）

裁定：改字；原抗腫瘤宣稱不予核准。

S7-4a｜現代藥理及抗腫瘤機轉

中文定稿：目前缺乏足夠可靠的人體臨床證據證實浮小麥具有抗腫瘤療效。麥角生物鹼可由感染穀物的麥角菌等真菌產生，不應視為浮小麥已確立的有效藥用成分。

英文定稿：Reliable human clinical evidence is currently insufficient to establish the antitumor efficacy of Fu Xiao Mai. Ergot alkaloids may be produced by fungi, including Claviceps species that infect cereal grains, and should not be regarded as established active medicinal constituents of Fu Xiao Mai.

S7-4b｜臨床抗腫瘤說明

中文定稿：浮小麥尚無足夠臨床證據支持其用於治療癌症，不得用以取代或延誤標準腫瘤治療。癌症患者如欲使用浮小麥，應先諮詢其腫瘤醫療團隊。

英文定稿：There is insufficient clinical evidence to support the use of Fu Xiao Mai for cancer treatment. It must not replace or delay standard cancer care. Patients with cancer should consult their oncology care team before using Fu Xiao Mai.

S7-4c｜傳統功效與臨床應用

中文定稿：浮小麥屬收澀藥，傳統中醫功效為固表止汗、益氣、退虛熱，主要用於虛證所致的自汗、盜汗及骨蒸潮熱。

英文定稿：Fu Xiao Mai is classified as an astringent herb in traditional Chinese medicine. Its traditional functions are to stabilize the exterior and reduce sweating, replenish qi, and clear deficiency heat. It is traditionally used for deficiency-related spontaneous sweating, night sweating, and bone-steaming tidal fever.

功效標籤定稿：

固表止汗｜Stabilizes the exterior and reduces sweating

益氣｜Replenishes qi

退虛熱｜Clears deficiency heat

急迫程度：不適用。屬藥理錯誤、證據不足及臨床安全內容修正。

理由：

浮小麥是小麥乾癟輕浮的穀粒，並非麥角菌。

麥角胺屬真菌產生的麥角生物鹼；麥角酸則涉及麥角生物鹼的生合成途徑。

不能將真菌來源物質的藥理研究直接歸屬於浮小麥。

宣稱可抑制多種癌症及適用於腫瘤患者，缺乏充分的可靠人體臨床證據。

「健脾和胃、清熱利濕，治泄瀉水腫」不符合浮小麥的主要傳統功效，本次查無足夠直接依據支持保留整句。

來源及支持原文：

1. 馬來西亞衛生部 — TCM Single Herbs Formulary，Fu Xiao Mai
https://www.moh.gov.my/images/04-penerbitan/pekeliling/Surat%20Pekeliling%20KPK%20Bil%202_2026_Formulari_GL.pdf#page=31

“Strengthen superficies to check sweating, replenish Qi, clear Heat.”

“Spontaneous sweating, night sweat; 2. Bone-steaming tidal fever.”
moh.gov.my

2. 台灣衛生福利部新營醫院中藥處方集
https://www.syh.mohw.gov.tw/english/public/download/645/16518193587647.pdf#page=2

「功效：澀歛止汗,養心益氣,退虛熱,利小便」
syh.mohw.gov.tw

注意：部分傳統資料確實記載利小便，但不足以支持原卡的健脾和胃、治療泄瀉水腫等整段宣稱。

3. EFSA — Human and Animal Dietary Exposure to Ergot Alkaloids（2017）
https://efsa.onlinelibrary.wiley.com/doi/pdfdirect/10.2903/j.efsa.2017.4902

“The ergot alkaloids (EAs) are mycotoxins produced by several species of fungi in the genus Claviceps.”
efsa.onlinelibrary.wiley.com

4. NIH／NCI — Popular Diets, Supplements, and Cancer
https://www.cancer.gov/about-cancer/treatment/cam/diets-supplements

“some dietary supplements may be dangerous and change how your cancer treatment works.”
NCI

5. 浮小麥單味藥對所列六種癌症具有確立人體抗腫瘤療效的直接可靠來源：查無。

必改：

機轉說明：刪除原有成分清單及多種癌症抑制宣稱，改用 S7-4a。

臨床說明：刪除「抗腫瘤：浮小麥具有抗腫瘤的作用，適用於腫瘤患者」，改用 S7-4b。

功效清單：刪除「抗腫瘤／Antitumor activity」標籤。

傳統功效：以 S7-4c 取代原有不恰當說明。

所有搜尋索引、反向關聯及癌症推薦結果，均不得繼續將浮小麥標示為抗腫瘤藥。

建議：原始錯誤文字可留在內部版本歷史，供日後稽核，但不應保留於公開臨床內容或推薦邏輯。

S7-5｜水道（ST28）配穴事實修正

裁定：改字

S7-5A｜水道配筋縮

中文定稿：水道（ST28）屬足陽明胃經，位於下腹部，臍中下 3 骨度分寸，前正中線旁開 2 骨度分寸。筋縮（GV8）屬督脈，位於背部正中線，第九胸椎棘突下凹陷處。傳統針灸配穴記載水道可配筋縮用於脊強，但此配穴並非基於兩穴解剖位置鄰近，其現代臨床療效仍缺乏充分證據。

英文定稿：Shuidao (ST28) belongs to the Foot Yangming Stomach Meridian and is located on the lower abdomen, 3 B-cun below the center of the umbilicus and 2 B-cun lateral to the anterior midline. Jinsuo (GV8) belongs to the Governor Vessel and is located on the posterior midline, in the depression below the spinous process of the ninth thoracic vertebra. Traditional acupuncture references describe pairing ST28 with GV8 for spinal stiffness. This combination is not based on anatomical proximity, and its clinical efficacy remains insufficiently established.

必改：刪除筋縮位於小腿內側、與水道鄰近，以及基於兩穴鄰近而舒緩下肢肌肉緊張的全部說明。

原有「配筋縮治脊強」有傳統資料支持，可以保留，但須標明為傳統配穴。

S7-5B｜水道配水分、陰陵泉

中文定稿：水分（CV9）屬任脈，位於上腹部前正中線，臍中上 1 骨度分寸。陰陵泉（SP9）屬足太陰脾經，為合穴、水穴，位於小腿內側，脛骨內側髁下緣與脛骨內側緣之間的凹陷處。三穴分屬胃經、任脈及脾經。此類配穴可見於傳統中醫調理水液代謝的治療思路，但尚無充分證據證實這三穴單獨組合的特定臨床療效。

英文定稿：Shuifen (CV9) belongs to the Conception Vessel and is located on the anterior midline of the upper abdomen, 1 B-cun above the center of the umbilicus. Yinlingquan (SP9) belongs to the Foot Taiyin Spleen Meridian and is its He-Sea and Water point, located in the depression between the inferior border of the medial tibial condyle and the medial border of the tibia. These three points belong to the Stomach Meridian, Conception Vessel, and Spleen Meridian, respectively. Such point combinations reflect traditional Chinese medicine approaches to regulating fluid metabolism, but sufficient evidence has not established the specific clinical efficacy of these three points used alone.

急迫程度：不適用。屬穴位定位、經絡歸屬與證據層級修正。

來源及支持原文：

1. WHO — Standard Acupuncture Point Locations in the Western Pacific Region（2008）

ST28，印刷頁 59：
https://iris.who.int/bitstream/handle/10665/353407/9789290613831-eng.pdf?sequence=1

“2 B-cun lateral to the anterior median line”
iris.who.int

GV8，印刷頁 207：
https://www.medbox.org/index.php/dl/627a4de115110145a1723f64#page=216

“ninth thoracic vertebra (T9)”
medbox.org

CV9，印刷頁 224：
https://www.medbox.org/index.php/dl/627a4de115110145a1723f64#page=233

“1 B-cun superior to the centre of the umbilicus”
medbox.org

SP9，印刷頁 74：
https://iris.who.int/bitstream/handle/10665/353407/9789290613831-eng.pdf#page=83

“medial condyle”
iris.who.int

2. 中國醫藥信息查詢平台 — 水道穴（國家中醫藥管理局名詞術語成果轉化與規範推廣項目審核認證）
https://www.dayi.org.cn/acupuncture/1000426

「配筋縮穴治脊強。」
dayi.org.cn

3. Japanese Journal of Oriental Medicine（1996；47:17–25）
https://www.jstage.jst.go.jp/article/kampomed1982/47/1/47_1_17/_pdf

研究記載包含水道、水分、陰陵泉在內的多穴配方，但屬 10 名患者接受針灸及中藥合併治療的臨床報告。

“did not appear to produce any remarkable change in the leg diameter”
jstage.jst.go.jp

不足以證實上述三穴單獨使用能有效消除水腫。

必改：

GV8：督脈，不是小腿穴位。

CV9：任脈，不是脾經。

SP9：足太陰脾經，不是腎經。

刪除錯誤解剖推論及無直接證據的生理機轉。

建議：配穴資料應將傳統配伍依據與現代臨床療效證據分欄儲存。WHO 定位標準不能用作配穴療效的證明。

S7 最終裁定總表

題號

裁定

核心修正

S7-1

改字

拆分四類紅旗

S7-2

改字

感染急迫程度升級

S7-3

改字

依藥品標籤立即停藥

S7-4

改字

移除抗腫瘤宣稱

S7-5

改字

更正穴位及配穴依據

修復優先順序：

P0 臨床安全：S7-1、S7-2、S7-3、S7-4。

P1 知識正確性：S7-5。

審核限制：此次依送審文字裁定，未直接檢查 repository 完整卡片及登記檔。部分 WHO 官方 PDF 頁面無法直接開啟，GV8 與 CV9 已改用同版 WHO 原著的公開鏡像核對。急迫程度中涉及保守分流的部分，是針對 AcuTing OS 使用環境所作的安全裁定。

S7 五題審核完成。本次僅為內容裁定，不構成入庫、合併 main 或部署授權。
