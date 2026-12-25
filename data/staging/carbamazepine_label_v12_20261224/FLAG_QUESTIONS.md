【AcuTing OS｜藥卡「風險旗標」裁定】

背景：病例頁有一個「中西藥交集」提醒。藥卡掛某個旗標、中藥卡也掛同類旗標時，畫面會寫「兩張卡都標了這一類風險」（不宣稱兩者有交互作用、不分嚴重度）。旗標沒掛，畫面就什麼都不顯示，看起來像「查過沒事」。
現況：65 張藥卡有 25 張完全沒有旗標。以下是我從每張卡自己引用的 DailyMed 現行標籤逐一讀原句後列的候選。請只裁「掛／不掛」。

重要發現：你裁定移除 carbamazepine 的低血鉀旗標後，全庫 65 張就沒有任何一張藥卡掛低血鉀，所以 B 組要跟它一起上線。

判準（請先裁這條是否同意）：
R0 只有標籤把該風險寫成「藥物本身在一般使用下會造成」（警告、注意事項或不良反應）才掛；只出現在過量、只因併用他藥、或只是禁忌背景的，不掛。

A. 出血風險 bleeding_risk
A1 diclofenac — "NSAIDs cause an increased risk of serious gastrointestinal (GI) adverse events including bleeding, ulceration, and perforation"
A2 fluoxetine — "Increased Risk of Bleeding"（同類 sertraline、escitalopram 已掛）

B. 低血鉀 electrolyte_hypokalemia（對側是甘草類「假性醛固酮增多症」與「脫水電解質」中藥）
B1 furosemide — "Hypokalemia may develop with Furosemide tablets, especially with ... concomitant use of corticosteroids, ACTH, licorice in large amounts"
B2 hydrochlorothiazide — "Hypokalemia may develop, especially with brisk diuresis ... or after prolonged therapy"
B3 acetazolamide — "may cause electrolyte imbalances, including hyponatremia and hypokalemia"
B4 prednisone — "increased excretion of potassium"（原句主詞是大劑量 hydrocortisone / cortisone）
B5 insulin_glargine — "All insulins, including LANTUS, cause a shift in potassium ... possibly leading to hypokalemia"
B6 albuterol — "may produce significant hypokalemia in some patients"
B7 digoxin — 它不造成低血鉀，但標籤寫 "hypokalemia ... may predispose to digoxin toxicity"。依 R0 不該掛；但甘草合併 digoxin 是重要情境。請裁：掛、不掛，或應另立「低血鉀會加重毒性」旗標。

C. 高血鉀 electrolyte_hyperkalemia
C1 losartan — "Risk of hyperkalemia"
C2 valsartan — 警告 5.4 Hyperkalemia："Some patients with heart failure have developed increases in potassium"
C3 spironolactone — 警告 5.1 Hyperkalemia

D. 心跳過慢 bradycardia
D1 digoxin — "may cause severe sinus bradycardia or sinoatrial block"
D2 diltiazem — "may rarely result in abnormally slow heart rates ... or second- or third-degree AV block"
D3 atenolol — "Bradycardia and heart block can occur ... when beta-blockers are administered with verapamil or diltiazem"（這句講的是併用；單獨使用請你一併查標籤）
D4 carvedilol — "caused bradycardia in about 2% of hypertensive subjects, 9% of subjects with heart failure"
D5 atropine（卡片引用的是眼用製劑標籤）目前「掛著」心跳過慢，但卡片引用的標籤找不到這句，標籤寫的是 "increased heart rate"。請裁：移除？改成 tachycardia？

E. 影響血糖／掩蓋低血糖
E1 insulin_glargine → glucose_effects（低血糖）
E2 levothyroxine → glucose_effects — "may worsen glycemic control"
E3 furosemide → glucose_effects — "Increases in blood glucose ... have been observed"
E4 hydrochlorothiazide → glucose_effects — "Hyperglycemia may occur with thiazide diuretics"
E5 atenolol、E6 carvedilol → masking_hypoglycemia — "may prevent early warning signs of hypoglycemia, such as tachycardia"

F. 鎮靜／頭暈 sedation_dizziness
F1 oxycodone — "profound sedation, respiratory depression"（這句講的是與其他中樞抑制劑併用）
F2 acetazolamide — "drowsiness, fatigue, and myopia, may impair the ability to drive"

G. 姿勢性低血壓 orthostatic_hypotension
G1 oxycodone — "may cause severe hypotension including orthostatic hypotension and syncope in ambulatory patients"
G2 carvedilol — "hypotension and postural hypotension occurred in 9.7%"
G3 hydrochlorothiazide — 不良反應 "orthostatic hypotension"
G4 valsartan — 不良反應表 "Hypotension, postural 2% vs 1%"
G5 losartan、G6 lisinopril、G7 spironolactone、G8 diltiazem — 標籤只寫 symptomatic hypotension，沒有明寫姿勢性。是否掛？

H. 低血鈉：你在 carbamazepine 那題建議新增 electrolyte_hyponatremia。中藥卡目前沒有對應的低血鈉旗標，所以新增後不會產生交集，只會在藥物列顯示。要不要現在新增？若要，除 carbamazepine 外哪些卡應掛？

回覆格式：每個編號一行「A1：掛／不掛／改為…（一句理由）」。不要用表格。有把握不足的請寫「不確定」。出處以上述標籤為準，若你有不同出處請附純文字完整網址。最後列出「我漏掉、你認為必須補的旗標」，只列這 65 張卡裡有標籤依據的。
