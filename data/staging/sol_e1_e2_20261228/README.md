# SOL E1–E2 修正稿(停藥、神經急症,94 句)

Production Authorization = NOT_GRANTED。這裡只改待審稿,正式資料 0 筆變動。
裁定原文:`docs/research_packs/sol_batches_20261224/SOL_VERDICT_E1_E2.md`。逐句前後對照:`ledger.json`。

- 86 句換成 SOL 定稿(中文逐字,但有 4 句加回具體內容,見下;英文由 Claude 對譯,SOL 沒看過英文)。
- 8 句照原稿:E1-Q4-4、Q4-5、E2-Q1-13、16、24、28、E2-Q3-2、6。
- 改在 `data/staging/queue_lift_20261223/`。P07 中藥、P18 第 1 批本來只在 Antigravity 分支(`2491dd49`、`15f67b03`),已複製進同一資料夾再改;`review_queue.json` 還沒登記這兩份,由佇列負責人登記。
- 10 條會換掉線上現有句子,`deepen` 改成 `correct` 並帶 `expect`(柴胡 2、口齒不清 2、半身不遂 2、口眼歪斜 4)。

## 線上現在就有的句子

`live_stroke_wording.patch.json`:3 張症狀卡 7 句,中英 12 條,只換中風警訊用字,可以單獨核准。其中 2 句(口眼歪斜、口齒不清的紅旗列「立即就醫」)SOL 沒逐句列到,是照 E2-Q1 通則延伸的(item_id 帶 `.ext.`)。
**2026-12-29 已上線(main 77b1e15a)**,P18 第 2 批那 8 條的 `expect` 已重抓。

## 跟「整句取代」不同的地方(2 處)

- E2-Q3-8(真寒假熱,治法欄):保留「破陰回陽,引火歸元,溫陽固脫」,後面接 SOL 定稿。整句取代會讓治法欄沒有治法。
- E2-Q2-9(頸痛):SOL 定稿只講外傷,原句還有「進行性無力/脊髓病變立即轉診」。照 E2-Q2 通則保留成「進行性無力或疑似脊髓病變須立即急診評估」。

## 加回的具體內容(4 項,SOL 已補審)

Ting 2026-12-29:「留著,另外送 SOL 補審」。題目:`docs/research_packs/sol_batches_20261224/K_KEEP_SPECIFICS.md`。
SOL 2026-12-29 補審:K1、K2、K4 APPROVE_WITH_EDITS,K3 APPROVE(原文 `docs/research_packs/sol_batches_20261224/SOL_VERDICT_K.md`)。三句中英共 6 條已換成 SOL 定稿(中英都是 SOL 寫的),K3 照原待審稿。**這是內容裁定,仍要 Ting 核准才可入庫**;帳本 `kept_sol_status` 記裁定結果,`zh_sol`/`en_sol` 是 SOL 原定稿與其英譯。

- E2-Q3-9(真寒假熱):點名白虎湯、黃連解毒湯,寫成「寒涼清熱方」與傳統辨證上的不適用,不是現代醫學絕對禁忌。
- E1-Q1-9(原發性膽汁性膽管炎):點名何首烏、黃藥子、白鮮皮、含吡咯里西啶生物鹼的藥材、卡瓦、綠茶萃取物。
- E1-Q2-4(急性腎損傷):腎毒性草藥與高鉀湯劑。
- E2-Q1-7(HINTS):自發性垂直或純旋轉眼震。

## 套用前要知道

- 「立即急診」在診所裡等於打 911 叫救護車(RCW 18.06.140(2),12/28 已核對條文),不是請病人自己開車去。
- 有 8 條改字後不再含關鍵字,閘門自動把 SOL/臨床安全的要求拿掉(眩暈背景、中風病因、HPA 摘要、多夢問診,各中英)。內容仍是醫學內容,核准時照四道登記。
- HOLD:何首烏孕哺禁忌、柴胡減量、方劑加減規則、褪黑激素過量致惡夢,原主張都已從稿子拿掉。
- 已核對來源:RCW 18.06.140、PMID 15238367、PMID 31455262。其他指引由 SOL 自列,沒有逐一打開。

## 急迫分級用詞對照(E1–E2 實際用字,E3–E5 可照用)

| SOL 代號 | 中文 | 英文 |
|---|---|---|
| EMS_911 | 立即撥打 911 | call 911 immediately |
| ED_IMMEDIATE | 須立即急診(評估) | needs immediate emergency department evaluation / care |
| URGENT_SAME_DAY | 須當日接受醫療評估 | needs same-day medical evaluation |
| (儘速,SOL 沒給代號) | 須儘速接受醫療評估 | needs prompt medical evaluation |
| CRISIS_988 | 可撥打 988 尋求危機支援(無立即人身危險時) | call 988 for crisis support |
| PRESCRIBER_REVIEW | 由開藥醫師評估 | the prescriber evaluates |

中文照 SOL 定稿逐字,不為了統一而改;這張表是給新寫的句子和英文對譯用的。

HOLD 五句(E1-Q2-2、Q3-1、Q3-2、Q3-3、Q4-2):稿子放的是 SOL 給的保守替代文案,不是 HOLD 的原主張;不可標成已核實,核准時要單獨看。

Ting 2026-12-29 逐句核准:「核准這四句」(K1–K4)與「核准這 85 句」(77 句改寫 + 8 句保留原稿),共 89/94,記在 `ledger.json` 的 `ting_sentence_approval`(附中英雜湊;保留句的文字在 `kept_text`)。HOLD 五句**尚未**核准。這是逐句核准,不是整欄入庫核准;同欄其他句子要另外核准,改字就要重問。
