# SOL E3 修正稿(心肺、過敏、感染)

只改待審稿,正式資料 0 筆變動,Production Authorization = NOT_GRANTED。
裁定原文:`docs/research_packs/sol_batches_20261224/SOL_VERDICT_E3_E5.md`。逐句前後對照:`ledger.json`。

- 59 句:56 句換成 SOL 定稿(中文逐字;英文由 Claude 對譯,SOL 沒看過),3 句照原稿(E3-Q1-5、Q3-1、Q3-7,SOL 沒有另改)。
- 改在 `data/staging/queue_lift_20261223/`,接在 E1–E2 修正之後。E4 見 `data/staging/sol_e4_20261229/`,E5 見 `data/staging/sol_e5_20261229/`。
- 8 條會換掉線上現有句子,`deepen` 改成 `correct` 並帶 `expect`(喘鳴、冷汗、蕁麻疹、寒戰,各中英)。
- P18 第 2 批口眼歪斜、口齒不清、半身不遂 8 條的 `expect` 已重抓到 main `77b1e15a`。

## 線上現在就有的句子

`live_airway_sepsis_wording.patch.json`:4 張症狀卡 16 條,把「立即就醫/立即轉診」改成撥打 911,可以單獨核准。
8 條是 SOL 逐句裁定的;`.ext.` 8 條是紅旗列,照 E3 通則延伸,SOL 沒有逐句看過。
先套它的話,P18 第 1、2、6 批對應條目的 `expect` 要重抓。

## 照裁定會少掉的內容

- E3-Q1-16(奔豚氣):孕期 SP4 強刺激與腹部深刺限制從這句拿掉。SOL 列 HOLD,要轉針刺題組裁定;裁定前不要當成「可以刺」。
- E3-Q1-2(化療嘔吐):不再提低血鉀合併 5-HT3 止吐藥的 QT 延長。
- E3-Q1-13(肺腎氣虛):不再提「上實下虛、標本兼顧」。
- E3-Q1-28(新冠後):不再提短時低刺激、起立緩慢。
- E3-Q1-26、Q3-3、Q3-12、Q3-16:不再點名會厭炎、齒源性膿瘍、CK、血培養等檢查或病名。

## 套用前要知道

- 本批沒有逐一打開 SOL 引用的指引;證據以 SOL 自列為準。
- 用詞對照沿用 `data/staging/sol_e1_e2_20261228/README.md` 最後一節。
