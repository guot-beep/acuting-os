# C3 回問:32 條已照你的裁定做成修正稿,這 7 點請再裁一次

狀態:32 條(79 個欄位)已照定稿做好,入庫預檢 0 擋下、正式西藥檢查 0 阻擋,尚未上線。下面是我照定稿組卡、再對標籤原文時發現的 7 個問題。請自己開標籤核對。

輸出格式,每題一行:
`C3-F編號|裁定:APPROVE 或 REVISE 或 HOLD|理由一句|EN 定稿|ZH 定稿`

## F1 heparin 禁忌:「嚴重血小板減少」要不要保留
- 你的 C3-Q7-1 定稿沒有這一項。
- 卡片自己的標籤 https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=9ea0a519-dc7c-42e3-939e-2a7c80eedd25 的 Highlights「CONTRAINDICATIONS」列有「Severe thrombocytopenia (4)」。
- 我暫時的做法:保留這一項,再加上你要的 HIT/HITT 病史。
- 請裁:保留(APPROVE)或拿掉。

## F2 phenelzine 選擇性手術的寫法
- 你的定稿:「Elective surgery and anesthesia require advance coordination with the prescribing clinician.」
- 標籤 https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=fa041652-fdde-4794-a8d2-279dd309e075 CONTRAINDICATIONS 寫的是:服用者不應接受需全身麻醉的選擇性手術;不應使用古柯鹼或含交感神經作用血管收縮劑的局部麻醉;選擇性手術前至少 10 天停用。
- 我建議 EN:Elective surgery requiring general anesthesia; cocaine or local anesthesia containing sympathomimetic vasoconstrictors. Discontinue phenelzine at least 10 days before elective surgery, under the prescribing clinician's supervision.
- 我建議 ZH:需全身麻醉的選擇性手術;古柯鹼或含交感神經作用血管收縮劑的局部麻醉。選擇性手術前至少 10 天停用苯乙肼,並由處方醫師監督停藥。

## F3 phenelzine 線上警語的停藥間隔方向不清楚(P0 候選)
- 線上 warnings EN:「Serotonin Syndrome & Washout: 14-day washout period required before starting another antidepressant (5 weeks for fluoxetine).」
- 線上 warnings ZH:「血清素症候群與洗脫期:換用其他抗憂鬱藥前須嚴格遵守 14 天洗脫期(Fluoxetine 須 5 週)。」
- 標籤:停用 fluoxetine 後至少 5 週才能開始 phenelzine;停用 phenelzine 後至少 14 天才能開始 fluoxetine 或其他血清素藥物。現在的寫法會讓人以為從 phenelzine 換到 fluoxetine 要等 5 週,也沒寫真正危險的那個方向。
- 我建議 EN:Serotonin syndrome & washout: wait at least 14 days after stopping phenelzine before starting another antidepressant, a serotonergic drug, or buspirone, and at least 14 days after stopping another MAO inhibitor before starting phenelzine. After stopping fluoxetine, wait at least 5 weeks before starting phenelzine.
- 我建議 ZH:血清素症候群與停藥間隔:停用苯乙肼後至少 14 天,才能開始其他抗憂鬱藥、血清素作用藥物或 Buspirone;停用其他 MAO 抑制劑後至少 14 天,才能開始苯乙肼。停用 Fluoxetine 後至少 5 週,才能開始苯乙肼。

## F4 phenytoin、diltiazem 只屬於針劑的禁忌
- 你要求移到獨立注射劑型,不得刪除。庫裡目前沒有這兩張針劑卡。
- 我暫時的做法:留在同一張卡的禁忌欄最後一項,開頭標明「Injection only/僅限注射劑」,並補上針劑標籤來源(phenytoin sodium injection setid 6922f32f-8bed-4c09-8103-27987bcbd104 §4;diltiazem injection setid bba03666-ff4f-4bf6-fa92-78e1ec2d9073)。
- phenytoin:Injection only: sinus bradycardia, sinoatrial block, second- or third-degree AV block, or Adams-Stokes syndrome / 僅限注射劑:竇性心搏過緩、竇房阻滯、二度或三度房室傳導阻滯,或 Adams-Stokes 症候群
- diltiazem:Injection only: IV diltiazem given together with, or within a few hours of, an IV beta-blocker / 僅限注射劑:靜脈 Diltiazem 與靜脈 β 阻斷劑同時或數小時內併用
- 請裁:建立針劑卡之前,這樣標示可不可以。

## F5 atropine:整張卡的適應症是針劑,掛的標籤卻是 1% 眼藥水
- 線上適應症:嚴重心搏過緩、有機磷/毒蕈鹼蕈類中毒解毒、術前減少分泌物。全部是注射劑用途。
- 線上標籤:setid a116af5c-ba4c-408c-9a02-4bc33772aa8d(1% 眼用滴劑)。線上禁忌「對 atropine 或任何成分過敏」來自眼用標籤。
- 現行注射劑標籤 https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=6acb3f07-9e32-4ad0-8336-e2f33d55b127 (Henry Schein,2026-10-28):§1 適應症與卡片一致;§4 Contraindications: None;§5.1 可能引起過敏性休克;§5.2 缺血性心臟病總劑量限 2–3 mg(最多 0.03–0.04 mg/kg);§8.1 孕婦資料不足以判斷風險,但未治療的嚴重毒蕈鹼症狀對母胎有風險。
- 我建議:這張卡改掛注射劑標籤,眼用內容另開一張。改掛後:
  - 懷孕哺乳 EN:Available data in pregnant women are insufficient to define a drug-associated risk. Untreated severe or life-threatening muscarinic effects carry risks for mother and fetus. Trace amounts have been reported in human milk after oral intake; no data after injection. / ZH:孕婦資料不足,無法判斷藥物相關風險;嚴重或危及生命的毒蕈鹼作用若未治療,對孕婦與胎兒都有風險。口服後母乳中曾測得微量,注射後則沒有資料。
  - 腎功能 EN:The injection label provides no renal dosing recommendation; 13–50% of the dose is excreted unchanged in urine. / ZH:注射劑標籤沒有腎功能劑量建議;13–50% 以原型由尿液排出。
  - 肝功能 EN:The injection label provides no hepatic dosing recommendation; much of the drug is broken down in the liver. / ZH:注射劑標籤沒有肝功能劑量建議;大部分藥物在肝臟分解。
  - 禁忌 EN:None listed in the injection label. Atropine may cause anaphylaxis; do not give to patients with a previous serious hypersensitivity reaction unless a life-threatening indication outweighs the risk. / ZH:注射劑標籤未列禁忌。Atropine 可能引起過敏性休克;曾有嚴重過敏反應者不應使用,除非危及生命的適應症利大於弊。
- 請裁:改掛注射劑標籤(APPROVE)或其他做法,並逐條給定稿。

## F6 rivaroxaban:卡片掛的是 2.5 mg 學名藥標籤
- 線上適應症:非瓣膜性心房顫動、DVT/PE 治療、髖膝關節置換術後預防。
- 線上標籤 setid 481b7802-5093-43e7-bbd9-1532197eb6e6(Micro Labs)只涵蓋 2.5 mg,用於 CAD/PAD,不支持上面三項。
- 我建議:改掛 XARELTO 完整標籤 setid 10db92f9-2300-4a80-836b-673e1ae91610,並逐欄重新核對。你的 C3-Q2-1 定稿就是依這份標籤。
- 另外,線上原文的「Renally cleared (~36% unchanged)」在你的定稿裡不見了,XARELTO 標籤 §12.3 支持(約 36% 以原型由尿液排出)。我建議移到 pharmacokinetics 欄保留:EN「About 36% of the dose is excreted unchanged in urine.」/ ZH「約 36% 以原型由尿液排出。」
- 請裁:可不可以改掛,以及這句可不可以保留。

## F7 warfarin 孕期:要不要補回胚胎病變的細節
- 線上原文有「fetal warfarin syndrome, nasal hypoplasia, and CNS anomalies」,你的定稿改成「congenital malformations」,考試常考的細節就不見了。
- 標籤 §8.1:第一孕期暴露約 5% 後代出現先天畸形;warfarin embryopathy 特徵為鼻骨發育不全(可伴點狀骨骺)與生長遲滯,另有中樞神經與眼部異常。
- 我建議在定稿後加一句 EN:Warfarin embryopathy features nasal hypoplasia, with or without stippled epiphyses, and growth retardation; central nervous system and eye abnormalities have also been reported.
- ZH:華法林胚胎病變的特徵為鼻骨發育不全(可伴點狀骨骺)與生長遲滯,也有中樞神經與眼部異常的報告。
