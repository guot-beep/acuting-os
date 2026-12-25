# SOL 審核 R4-1:下背痛、頭痛、經痛的病人衛教(2026-12-24)

> **沒有送審。** Ting 2026-12-24「不審 直接過」,直接核准建議版;SOL 與臨床安全都沒有看過。核准紀錄:`data/ingest/approvals/package08_r4_education__1_20261224.json`。下背痛、頭痛的警訊 2026-12-25 又改過,現行文字以 `data/patient_education/modules.json` 為準。以下是當時備好的送審稿,留作底稿與出處紀錄。

這些字都還沒給病人。Production Authorization = NOT_GRANTED。
建議版檔案:`docs/research_packs/R4_EDUCATION_REVIEW_01_PROPOSAL.json`,SHA-256 `074ff619962dd6ce52bec17ea1c028de94e16390a6af1ef226098faf57754e17`。
底稿:Antigravity P08 分支 `1cf9e82f`。使用地點是美國的針灸診所,讀的人是病人。

**你要裁兩件事,分開寫**:醫學內容(MEDICAL)與臨床安全(SAFETY)。每題回一行:
`R4-1-A3:MEDICAL APPROVE;SAFETY REVISE,改成 ……(英文/中文/依據網址)`。選項:APPROVE、REVISE、REJECT、HOLD。
必改與建議分開。依據請給完整網址,只用官方機構、指引或期刊;不引 Mayo。不確定就寫 HOLD,不要猜。
中文也請一起看:意思有沒有跟英文一樣,病人看不看得懂。

「來源原句」是 2026-12-24 從該頁讀到、程式逐字比對過的。ACP、Cochrane、SEEDS 三篇只讀了摘要。

## 共同問題(G)

- **G1** 紅旗、不要、停下來這三欄,底稿一條來源都沒附。建議版改用 NHS 與 MedlinePlus,兩邊分級不同的列在題目裡。美國診所引用 NHS 的分級可以嗎?
- **G2** 分級對應:NHS「999 / A&E」→ 急診;「urgent GP / 111」與 MedlinePlus「right away」→ 當日就醫;其餘 → 一般回診。可以嗎?
- **G3** 三個主題都不寫任何用藥建議,只請病人記錄或回診。可以嗎?
- **G4** 建議版的急診句比底稿長。要不要拆成條列給病人看?
- **G5** 經痛的觸發條件同時含原發性與繼發性痛經,但運動和熱敷的研究都是原發性。繼發性痛經要不要從觸發條件拿掉?

## A. 下背痛(`edu.low_back_pain`)

### R4-1-A1 保持活動(`actions.0`;要先確認 `functional.fallRisk`)

- 底稿:Stay gently active with several short 10-minute flat walks daily as tolerated rather than prolonged bed rest.
- 底稿中文:在可耐受範圍內保持溫和活動，每天進行數次十分鐘平地散步，避免長時間臥床。
- **建議英文**:Keep up your usual activities as much as you can, and take short, easy walks on flat ground. Do not stay in bed for long periods.
- **建議中文**:盡量維持平常的活動，並在平地輕鬆短程散步。不要長時間臥床。
- 來源原句:
  - "stay active and try to continue with your daily activities" — NHS — Back pain
  - "do not stay in bed for long periods of time" — NHS — Back pain
- 請注意:「十分鐘、每天數次」在引用的指引摘要裡找不到,已拿掉。

### R4-1-A2 熱敷(`actions.1`;要先確認 `functional.thermalSensation`)

- 底稿:Apply a cloth-wrapped warm pack to the lower back for 15 to 20 minutes to ease muscle tension if skin sensation is normal.
- 底稿中文:確認皮膚溫覺正常後，以毛巾包裹溫熱敷袋敷於下背部十五至二十分鐘以舒緩肌肉緊繃。
- **建議英文**:If the skin on your lower back feels heat normally, place a warm pack wrapped in a towel on it for 15 to 20 minutes. Do not fall asleep with it on.
- **建議中文**:下背皮膚對冷熱的感覺正常時，把溫熱敷袋用毛巾包好，敷在下背十五到二十分鐘。不要敷著睡著。
- 來源原句:
  - "superficial heat (moderate-quality evidence)" — ACP guideline 2017 (abstract)
  - "use a heat pack (or hot water bottle) wrapped in a tea towel" — NHS — Back pain
  - "Never fall asleep with the heating pad on" — MedlinePlus — Painful menstrual periods
- 請注意:「15–20 分鐘」沒有找到來源;「不要睡著」的原句講的是下腹熱敷。

### R4-1-A3 急診(`defined_red_flags.0`)

- 底稿:Seek emergency care immediately for new bowel or bladder incontinence, urinary retention, numbness in the groin or saddle area, or progressive weakness in both legs.
- 底稿中文:若出現新發大小便失禁、解尿困難、會陰部麻木或雙腿逐漸無力，請立即前往急診。
- **建議英文**:Call 911 or go to the emergency room now if you have back pain and any of these: trouble passing urine, or loss of control of your bladder or bowels; loss of feeling around your genitals or anus; pain, tingling, weakness or numbness in both legs; chest pain; or the pain started after a serious accident.
- **建議中文**:下背痛合併以下任何一項，請立刻打 911 或去急診：解不出尿，或大小便失禁；生殖器或肛門周圍失去感覺；雙腿疼痛、刺麻、無力或麻木；胸痛；或疼痛是在嚴重意外之後開始的。
- 來源原句:
  - "pain, tingling, weakness or numbness in both legs" — NHS — Back pain
  - "a loss of feeling around your genitals or anus" — NHS — Back pain
  - "it started after a serious accident, such as a car accident" — NHS — Back pain
  - "chest pain" — NHS — Back pain
- 請注意:底稿把「明顯外傷」放在當日就醫,NHS 放在急診。

### R4-1-A4 當日就醫(`defined_red_flags.1`)

- 底稿:Seek same-day evaluation for back pain with fever, unexplained chills, or following significant trauma or fall.
- 底稿中文:若下背痛伴隨發燒、畏寒，或發生於明顯外傷或跌倒後，請於當日就醫評估。
- **建議英文**:Get medical care the same day if you have back pain and any of these: fever or chills; new weakness or numbness in one leg; severe pain that started suddenly or is quickly getting worse; pain after a hard blow or fall; blood in your urine or burning when you urinate; or you have had cancer.
- **建議中文**:下背痛合併以下任何一項，請當天就醫：發燒或發冷；單側腿新出現無力或麻木；突然開始的劇痛，或疼痛很快加重；受到重擊或跌倒後疼痛；血尿或解尿灼熱；或曾經得過癌症。
- 來源原句:
  - "Back pain after a severe blow or fall" — MedlinePlus — Low back pain, acute
  - "A history of cancer" — MedlinePlus — Low back pain, acute
  - "Unexplained fever with back pain" — MedlinePlus — Low back pain, acute
  - "Weakness or numbness in your buttocks, thigh, leg, or pelvis" — MedlinePlus — Low back pain, acute
  - "Burning with urination or blood in your urine" — MedlinePlus — Low back pain, acute
  - "severe pain that starts suddenly, or it's getting worse quickly" — NHS — Back pain
- 請注意:單側腿無力「很快加重」要不要升到急診?來源只寫雙腿。

### R4-1-A5 一般回診(`defined_red_flags.2`)

- 底稿:Follow up routinely if pain fails to improve after 2 to 4 weeks or limits walking and work.
- 底稿中文:若二至四週後疼痛未改善或影響行走與工作，請安排常規回診。
- **建議英文**:Make an appointment if the pain lasts longer than 4 weeks, limits your daily activities, is worse at night, or you are losing weight without trying. Also make one if you take steroids or inject drugs.
- **建議中文**:若疼痛超過四週、影響日常活動、夜間更痛，或體重不明原因下降，請安排就診。有使用類固醇或注射藥物者也請就診。
- 來源原句:
  - "This episode of back pain has lasted longer than 4 weeks" — MedlinePlus — Low back pain, acute
  - "You use steroids or inject drugs" — MedlinePlus — Low back pain, acute
  - "is worse at night" — NHS — Back pain
  - "you've lost weight without trying to" — NHS — Back pain
- 請注意:夜間痛:NHS 放一般門診,MedlinePlus 放「right away」。用哪一級?

### R4-1-A6 不要(`contraindications.0`)

- 底稿:Do not apply heat over numb skin, open wounds, or if you have impaired thermal sensation.
- 底稿中文:皮膚麻木、有傷口或溫覺減退時切勿使用熱敷。
- **建議英文**:Do not use heat on numb skin, on open wounds, or where you cannot feel hot and cold normally.
- **建議中文**:皮膚麻木、有傷口，或對冷熱感覺不正常的部位，不要熱敷。
- 來源原句:沒有找到
- 請注意:沒有找到直接來源,屬一般安全常識。可否保留?

### R4-1-A7 不要(`contraindications.1`)

- 底稿:Avoid heavy bending and twisting lifts while acute back pain is active.
- 底稿中文:急性下背痛期間避免彎腰扭轉搬重物。
- **建議英文**:Avoid heavy lifting and twisting your back for the first 6 weeks after the pain began.
- **建議中文**:疼痛開始後的前六週，避免搬重物和扭轉腰部。
- 來源原句:
  - "Do not perform activities that involve heavy lifting or twisting of your back for the first 6 weeks after the pain began" — MedlinePlus — Low back pain, acute

### R4-1-A8 停下來(`stop_conditions.0`)

- 底稿:Stop activity and contact your clinician if pain begins radiating down the leg with numbness or foot weakness.
- 底稿中文:若疼痛開始放射至腿部並伴隨麻木或足部無力，請立即停止活動並聯繫醫師。
- **建議英文**:Stop and get medical care the same day if pain starts to travel below your knee or one leg becomes weak or numb. If both legs are affected, go to the emergency room.
- **建議中文**:若疼痛開始往下延伸到膝蓋以下，或單側腿變得無力、麻木，請停止活動並當天就醫。若雙腿都有症狀，請去急診。
- 來源原句:
  - "Pain traveling down your legs below the knee" — MedlinePlus — Low back pain, acute
- 請注意:底稿只寫「聯繫醫師」,沒有時限,也和急診那條對不起來。

## B. 頭痛與偏頭痛(`edu.headache_migraine`)

### R4-1-B1 頭痛日誌(`actions.0`)

- 底稿:Keep a simple headache diary recording onset time, sleep hours, hydration, meals, and acute medication days to share at follow-up.
- 底稿中文:記錄簡易頭痛日誌（發作時間、睡眠、飲水、飲食與止痛藥使用天數），回診時提供醫師參考。
- **建議英文**:Keep a headache diary. Write down when each headache starts, how you slept, what you ate and drank, and every day you take headache medicine. Bring it to your next visit.
- **建議中文**:寫頭痛日誌：記下每次頭痛開始的時間、睡眠、吃喝了什麼，以及每一個吃止痛藥的日子。下次就診時帶來。
- 來源原句:
  - "Headache diary use improves diagnostic accuracy and treatment monitoring" — SEEDS narrative review 2026 (abstract)
  - "A headache diary can help you identify your headache triggers" — MedlinePlus — Headache

### R4-1-B2 冷敷(`actions.1`;要先確認 `functional.thermalSensation`)

- 底稿:Rest in a quiet, dark room and apply a cloth-wrapped cool compress to the forehead for 15 minutes if skin sensation is intact.
- 底稿中文:確認皮膚溫覺正常後，於安靜昏暗處休息並以毛巾包裹冷敷袋敷於額頭十五分鐘。
- **建議英文**:Rest in a quiet, dark room with a cool cloth on your forehead.
- **建議中文**:在安靜、昏暗的房間休息，額頭敷一條涼毛巾。
- 來源原句:
  - "Rest in a quiet, dark room" — MedlinePlus — Headache
  - "Place a cool cloth on your head" — MedlinePlus — Managing migraines at home
- 請注意:底稿引用的 PMID 43158636 摘要沒有提冷敷,來源換成 MedlinePlus。原句寫「頭上」,沒有指定額頭。「15 分鐘」找不到來源,已拿掉。

### R4-1-B3 按太陽穴(`actions.2`;要先確認 `safety.pregnancy`)

- 底稿:If not pregnant, apply gentle circular finger pressure to the temples for 1 to 2 minutes while breathing slowly.
- 底稿中文:確認非懷孕狀態下，配合緩慢呼吸以指腹輕柔打圈按壓雙側太陽穴一至兩分鐘。
- **建議**:建議整條拿掉。底稿標「已核實」,但 PMID 43158636 摘要沒有提按壓;我另查也沒找到自按太陽穴的直接證據。而且太陽穴痛正是顳動脈炎的警訊位置。若要保留,請給來源。

### R4-1-B4 急診(`defined_red_flags.0`)

- 底稿:Seek emergency care immediately for a sudden thunderclap worst-ever headache, fever with stiff neck, confusion, weakness, slurred speech, or sudden vision loss.
- 底稿中文:若出現突發雷擊般最劇烈頭痛、發燒合併頸部僵硬、意識混亂、肢體無力、言語不清或突發視力喪失，請立即前往急診。
- **建議英文**:Call 911 or go to the emergency room now if you have a headache and any of these: it started suddenly and is extremely painful, or it is the worst headache you have ever had; trouble speaking, walking, keeping your balance or remembering things; weakness or numbness in your face or body; confusion or drowsiness; a seizure; loss of vision; a high fever or stiff neck; a head injury in the last 3 months; or severe pain in one eye with redness.
- **建議中文**:頭痛合併以下任何一項，請立刻打 911 或去急診：突然發生而且極度疼痛，或是這輩子最嚴重的頭痛；說話、走路、平衡或記憶出現困難；臉或身體無力、麻木；意識混亂或嗜睡；癲癇發作；看不見；高燒或脖子僵硬；最近三個月內頭部受過傷；或單眼劇痛而且發紅。
- 來源原句:
  - "it started suddenly and is extremely painful" — NHS — Headaches
  - "has had a seizure (fit)" — NHS — Headaches
  - "are drowsy or confused" — NHS — Headaches
  - "has loss of vision" — NHS — Headaches
  - "has had a head injury within the last 3 months" — NHS — Headaches
  - "the worst ever" — MedlinePlus — Headache
  - "Your headache is severe and just in one eye, with redness in that eye" — MedlinePlus — Headache
- 請注意:底稿缺:癲癇、頭部外傷、單眼紅痛、失去平衡、嗜睡。底稿「雷擊般最劇烈」寫成一項,病人可能以為兩者都要有。單眼紅痛與「最嚴重的頭痛」在 MedlinePlus 是「right away」,這裡放急診,請確認。

### R4-1-B5 當日就醫(`defined_red_flags.1`)

- 底稿:Seek same-day medical evaluation for new temple headache with jaw pain while chewing or scalp tenderness in adults over 50.
- 底稿中文:若五十歲以上成人新發太陽穴頭痛合併咀嚼下頷疼痛或頭皮壓痛，請於當日就醫評估。
- **建議英文**:Get medical care the same day if you have a headache and any of these: jaw pain when you eat, or a sore or tender scalp; you are pregnant or gave birth in the last few weeks; it has been getting worse over 24 hours; you have had cancer or have a weak immune system; or you just started getting headaches and are older than 50.
- **建議中文**:頭痛合併以下任何一項，請當天就醫：吃東西時下顎痛，或頭皮一碰就痛；懷孕中，或最近幾週內生產；二十四小時內持續加重；曾經得過癌症或免疫力低下；或年過五十、最近才開始頭痛。
- 來源原句:
  - "you have a headache and jaw pain when eating or a sore or tender scalp" — NHS — Headaches
  - "you're pregnant or just had a baby" — NHS — Migraine
  - "a severe headache that does not go away with simple painkillers" — NHS — Pre-eclampsia
  - "Your headache gets worse over 24 hours" — MedlinePlus — Headache
  - "You have a history of cancer and develop a new headache" — MedlinePlus — Headache
  - "Your immune system is weakened by disease" — MedlinePlus — Headache
  - "especially if you are older than 50" — MedlinePlus — Headache
- 請注意:底稿缺懷孕與產後。孕期劇烈頭痛要當日還是急診?顳動脈炎要不要保留「五十歲以上」?

### R4-1-B6 一般回診(`defined_red_flags.2`)

- 底稿:Follow up routinely if headaches increase in frequency or require acute pain medication more than 2 days per week.
- 底稿中文:若頭痛頻率增加或每週需使用急性止痛藥超過兩天，請安排回診評估。
- **建議英文**:Make an appointment if your headaches become more frequent, or if you take pain medicine for headaches 3 or more days a week.
- **建議中文**:若頭痛越來越頻繁，或每週有三天或更多天需要吃止痛藥，請安排就診。
- 來源原句:
  - "Talk to your provider if you are taking pain medicines 3 or more days a week" — MedlinePlus — Headache
  - "you regularly get headaches" — NHS — Headaches
- 請注意:底稿「超過兩天」沒有附來源。整數天來說兩種寫法一樣,但請確認措辭。

### R4-1-B7 不要(`contraindications.0`)

- 底稿:Avoid direct ice on bare skin and avoid strong acupressure points if pregnant without clinician approval.
- 底稿中文:切勿將冰塊直接接觸裸露皮膚；懷孕期間未經醫師確認請勿自行強按穴位。
- **建議英文**:Do not put ice directly on your skin.
- **建議中文**:不要把冰塊直接放在皮膚上。
- 來源原句:沒有找到
- 請注意:沒有找到直接來源,屬一般安全常識。按壓那句隨按壓一起拿掉。

### R4-1-B8 停下來(`stop_conditions.0`)

- 底稿:Stop self-care immediately and seek medical care if headache worsens rapidly or any neurological or visual symptom appears.
- 底稿中文:若頭痛迅速加劇或出現任何神經或視力異常症狀，請立即停止居家處置並就醫。
- **建議英文**:Stop home care if the headache quickly gets worse. If you have any of the emergency signs above, call 911 or go to the emergency room now.
- **建議中文**:若頭痛很快加重，請停止居家處理。出現上面任何一項急診警訊時，立刻打 911 或去急診。
- 來源原句:沒有找到
- 請注意:底稿寫「就醫」,但神經與視力症狀在上面屬於急診,時限不一致。頭痛很快加重但沒有急診警訊時,要當日就醫嗎?

## C. 經痛(`edu.dysmenorrhea`)

### R4-1-C1 熱敷(`actions.0`;要先確認 `functional.thermalSensation`、`safety.pregnancy`)

- 底稿:Apply a cloth-wrapped warm heating pad to the lower abdomen for 15 to 20 minutes to ease menstrual cramping if skin sensation is intact.
- 底稿中文:確認皮膚溫覺正常後，以毛巾包裹溫熱敷袋敷於下腹部十五至二十分鐘以舒緩經痛。
- **建議英文**:If the skin on your lower belly feels heat normally, place a heating pad or hot water bottle wrapped in a towel below your belly button for 15 to 20 minutes. Never fall asleep with it on.
- **建議中文**:下腹皮膚對冷熱的感覺正常時，把熱敷墊或熱水袋用毛巾包好，敷在肚臍下方十五到二十分鐘。絕對不要敷著睡著。
- 來源原句:
  - "use a heat pad or hot water bottle wrapped in a tea towel on your tummy" — NHS — Period pain
  - "Apply a heating pad to your lower belly area, below your belly button. Never fall asleep with the heating pad on" — MedlinePlus — Painful menstrual periods
  - "Most women in the community are unlikely to be able to maintain constant heat at 38 to 40 degrees for 8–12 h" — Armour 2019 systematic review (full text)
- 請注意:「15–20 分鐘」沒有來源。試驗用的是約 39–40°C 的發熱貼貼 8–12 小時,不能說這個時間有試驗支持。

### R4-1-C2 運動(`actions.1`)

- 底稿:Engage in regular low-intensity aerobic movement or gentle stretching 3 times per week across your cycle.
- 底稿中文:於整個經期週期中維持每週三次低強度有氧活動或溫和伸展運動。
- **建議英文**:Exercise regularly all month, for example walking, stretching or yoga. In studies, about 45 to 60 minutes, three times a week or more, eased period pain. If you are not used to exercise, start with less.
- **建議中文**:整個月都規律運動，例如散步、伸展或瑜伽。研究中，每次約四十五到六十分鐘、每週三次以上可以減輕經痛。平常沒有運動的人先從少量開始。
- 來源原句:
  - "three times per week or more, regardless of intensity, may provide a clinically significant reduction in menstrual pain intensity" — Cochrane 2019 (abstract)
  - "low-quality evidence" — Cochrane 2019 (abstract)
  - "try some gentle exercise like yoga, swimming, walking or cycling" — NHS — Period pain
- 請注意:底稿標「臨床指引」,其實是系統性回顧、低品質證據,要改成 evidence_informed。「eased」會不會太肯定?底稿沒寫運動時間。「先從少量開始」沒有來源。

### R4-1-C3 急診(`defined_red_flags.0`)

- 底稿:Seek emergency care immediately for severe sudden one-sided pelvic pain, dizziness or fainting, possible pregnancy with bleeding, or high fever with foul-smelling discharge.
- 底稿中文:若出現突發劇烈單側下腹痛、頭暈昏厥、可能懷孕伴隨出血，或高燒合併異味分泌物，請立即前往急診。
- **建議英文**:Call 911 or go to the emergency room now if you have pain in your lower belly and any of these: the pain is sharp, sudden and intense; you feel faint or very dizzy; you are or might be pregnant; you have pain in the tip of your shoulder; you soak through a pad or tampon every hour for 2 to 3 hours in a row; or you have a very high fever.
- **建議中文**:下腹痛合併以下任何一項，請立刻打 911 或去急診：尖銳、突然而且劇烈的疼痛；覺得快昏倒或非常頭暈；懷孕或可能懷孕；肩膀尖端疼痛；連續二到三小時、每小時都濕透一片衛生棉或一個棉條；或發高燒。
- 來源原句:
  - "have a sharp, sudden and intense pain in your lower tummy" — NHS — Pelvic inflammatory disease
  - "feel dizzy or faint" — NHS — Pelvic inflammatory disease
  - "have a very high temperature" — NHS — Pelvic inflammatory disease
  - "pain in the tip of your shoulder" — NHS — Ectopic pregnancy
  - "soaking through a sanitary pad or tampon every hour for 2 to 3 hours in a row" — MedlinePlus — Abnormal uterine bleeding
- 請注意:底稿限定「單側」,會漏掉不分側的急痛。底稿的「出血量暴增」沒有定義多少,這裡補上。單純「可能懷孕+下腹痛」一律急診會不會太重?失血門檻的原句不是寫「去急診」。

### R4-1-C4 當日就醫(`defined_red_flags.1`)

- 底稿:Seek same-day medical evaluation for severe cramps not relieved by usual measures or fever with pelvic tenderness.
- 底稿中文:若劇烈經痛對常規照護完全無效，或合併發燒與骨盆壓痛，請於當日就醫評估。
- **建議英文**:Get medical care the same day if your period pain is severe or worse than usual and painkillers have not helped, or if you have pelvic pain with a fever or foul-smelling discharge.
- **建議中文**:若經痛劇烈或比平常更痛，而且止痛藥沒有效，或骨盆疼痛合併發燒或有異味的分泌物，請當天就醫。
- 來源原句:
  - "your pelvic pain or period pain is severe or worse than usual, and painkillers have not helped" — NHS — Period pain
  - "Fever and pelvic pain" — MedlinePlus — Painful menstrual periods
  - "Increased or foul-smelling vaginal discharge" — MedlinePlus — Painful menstrual periods

### R4-1-C5 一般回診(`defined_red_flags.2`)

- 底稿:Schedule routine gynecologic evaluation if menstrual pain progressively worsens over months or causes missed work or school.
- 底稿中文:若經痛逐月加重或影響上班上學，請安排婦科常規評估。
- **建議英文**:Make an appointment if your periods become more painful, heavier or irregular; the pain stops you doing your usual activities; you have pain during sex or bleeding between periods; you have pain outside your period; or treatment has not helped after 3 months.
- **建議中文**:若月經越來越痛、量變多或不規則；疼痛影響平常活動；性行為時疼痛或非經期出血；非經期也會痛；或治療三個月仍沒有改善，請安排就診。
- 來源原句:
  - "your periods become more painful, heavier or irregular" — NHS — Period pain
  - "you have pain during sex" — NHS — Period pain
  - "you're bleeding between periods" — NHS — Period pain
  - "Treatments do not relieve your pain after 3 months" — MedlinePlus — Painful menstrual periods
  - "Your pain occurs at times other than menstruation" — MedlinePlus — Painful menstrual periods

### R4-1-C6 不要(`contraindications.0`)

- 底稿:Do not apply direct heat over bare skin or if thermal sensation is impaired, and do not delay evaluation if pregnancy is possible.
- 底稿中文:切勿將熱敷直接貼於裸露皮膚或溫覺受損處；若有可能懷孕切勿延誤就醫。
- **建議英文**:Do not put heat directly on bare skin, or anywhere you cannot feel hot and cold normally. If you might be pregnant, do not use heat for the pain. Get medical care first.
- **建議中文**:不要把熱敷直接貼在皮膚上，也不要敷在對冷熱感覺不正常的部位。若可能懷孕，不要用熱敷處理疼痛，請先就醫。
- 來源原句:沒有找到
- 請注意:沒有找到直接來源。懷孕這句是配合系統已設的「先確認沒有懷孕」條件。

### R4-1-C7 停下來(`stop_conditions.0`)

- 底稿:Stop self-care and seek urgent evaluation if pain shifts suddenly to one side or bleeding becomes heavy.
- 底稿中文:若疼痛突然轉為單側劇痛或出血量暴增，請立即停止居家照護並就醫。
- **建議英文**:Stop home care and go to the emergency room if the pain suddenly becomes severe or you soak through a pad or tampon every hour for 2 to 3 hours in a row.
- **建議中文**:若疼痛突然變得劇烈，或連續二到三小時、每小時都濕透一片衛生棉或一個棉條，請停止居家照護並去急診。
- 來源原句:沒有找到
- 請注意:和上面急診那條用同一個門檻。

## 來源網址

- NHS — Back pain:https://www.nhs.uk/conditions/back-pain/
- ACP guideline 2017 (abstract):https://pubmed.ncbi.nlm.nih.gov/28192789/
- MedlinePlus — Painful menstrual periods:https://medlineplus.gov/ency/article/003150.htm
- MedlinePlus — Low back pain, acute:https://medlineplus.gov/ency/article/007425.htm
- SEEDS narrative review 2026 (abstract):https://pubmed.ncbi.nlm.nih.gov/43158636/
- MedlinePlus — Headache:https://medlineplus.gov/ency/article/003024.htm
- MedlinePlus — Managing migraines at home:https://medlineplus.gov/ency/patientinstructions/000420.htm
- NHS — Headaches:https://www.nhs.uk/symptoms/headaches/
- NHS — Migraine:https://www.nhs.uk/conditions/migraine/
- NHS — Pre-eclampsia:https://www.nhs.uk/conditions/pre-eclampsia/
- NHS — Period pain:https://www.nhs.uk/symptoms/period-pain/
- Armour 2019 systematic review (full text):https://pmc.ncbi.nlm.nih.gov/articles/PMC6337810/
- Cochrane 2019 (abstract):https://pubmed.ncbi.nlm.nih.gov/31538328/
- NHS — Pelvic inflammatory disease:https://www.nhs.uk/conditions/pelvic-inflammatory-disease-pid/
- NHS — Ectopic pregnancy:https://www.nhs.uk/conditions/ectopic-pregnancy/
- MedlinePlus — Abnormal uterine bleeding:https://medlineplus.gov/ency/article/000903.htm

## 最後請回

每個主題一行總結:`edu.low_back_pain:MEDICAL ……;SAFETY ……`。只有兩項都 APPROVE、而且文字跟建議版(上面的 SHA)完全相同,才算核准。有任何 REVISE,我們改完會換新的 SHA 再送。
