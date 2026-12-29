# 統一整合佇列

> 由 `node scripts/build-integration-queue.js` 產生,不要手改;正本是 `data/ingest/review_queue.json`。
> 對照 main `1d2c103b`,更新 2026-12-27。唯一正式整合負責人:Claude Code(Ting 2026-12-25 裁定)。
> **排進佇列不等於核准。** 每一條仍要逐條核准(`data/ingest/approvals/`)才入庫;治理授權不是臨床內容核准。

共 47 包:待整合 26、等交件 1、已入庫 4、已取代 8、研究文件 8。待核准 3792 條、閘門擋下 0 條、退件 55 條、可直接入庫 0 條。

## 合併順序

| 順序 | package | 分支 @ SHA | SOL / 臨床安全 / 架構 | 相依 | 會寫的正式檔 | 待核准 | 現在卡在 |
|---|---|---|---|---|---|---|---|
| 10 | `needling_direction_20261222` | main `data/staging/needling_direction_20261222/` | pending / pending / approved | — | `data/acupoints/361.json` | 5 | 等 SOL(題組 N1)。線上英文仍寫可直刺,先處理 |
| 11 | `pregnancy_en_20261223` | main `data/staging/pregnancy_en_20261223/` | pending / pending / approved | — | `data/acupoints/361.json` | 14 | 等 SOL(題組 N5) |
| 20 | `package07` | `antigravity/p07-herbal-safety-native-patch-20261221` @ `2491dd49` | in_review / pending / approved | — | `data/herbs/formulas.json`、`data/herbs/herb_canon_shortlist.json`、`data/pharmacology/drugs.json` | 49 | 等 SOL 與 Ting;阿托品重交稿待複審 |
| 30 | `package17` | `antigravity/p17-b1-native-and-urgent-siblings-20261221` @ `d753ecfc` | pending / pending / approved | `needling_direction_20261222` | `data/acupoints/361.json` | 110 | 等 SOL 與 Ting(題組 N1–N6) |
| 31 | `package17_batch2` | `antigravity/p17-acupoints-high-risk-batch2-20261216` @ `7e284db8` | pending / pending / approved | `package17` | `data/acupoints/361.json` | 132 | 等 SOL 與 Ting(題組 N1–N6);跟第一批有 7 穴重疊,欄位不重複 |
| 32 | `package17_batch3` | `antigravity/p17-acupoints-head-neck-extra-batch3-20261216` @ `ffa70495` | pending / pending / approved | `package17` | `data/acupoints/361.json`、`data/acupoints/extra_points.json` | 110 | 等 SOL 與 Ting(題組 N1–N6) |
| 33 | `package17_batch4` | `antigravity/p17-acupoints-extremities-extra-batch4-20261217` @ `40554dfe` | pending / pending / approved | `package17` | `data/acupoints/361.json`、`data/acupoints/extra_points.json` | 130 | 等 SOL 與 Ting(題組 N1–N6) |
| 34 | `package17_batch5` | `antigravity/p17-acupoints-batch5-20261221` @ `9d59e9e0` | pending / pending / approved | `package17`、`needling_direction_20261222` | `data/acupoints/361.json` | 94 | 等 SOL 與 Ting(題組 N1–N6) |
| 35 | `package17_batch6` | `antigravity/p17-acupoints-batch6-20261221` @ `74b13405` | pending / pending / approved | `package17` | `data/acupoints/361.json`、`data/acupoints/extra_points.json` | 123 | 等 SOL 與 Ting(題組 N1–N6) |
| 40 | `package18_symptoms` | `antigravity/p18-symptom-differential-chains-batch1-20261216` @ `15f67b03` | pending / pending / partial | — | `data/symptoms/symptoms.json` | 151 | 等 SOL(題組 E1–E5)與 Ting |
| 41 | `package18_batch2` | `antigravity/p18-symptom-differential-chains-batch2-20261217` @ `9c276786` | pending / pending / partial | — | `data/symptoms/symptoms.json` | 135 | 等 SOL(題組 E1–E5)與 Ting |
| 42 | `package18_batch3` | `antigravity/p18-symptom-differential-chains-batch3-20261221` @ `9a7f2540` | pending / pending / partial | — | `data/symptoms/symptoms.json` | 89 | 等 SOL(題組 E1–E5)與 Ting |
| 43 | `package18_batch4` | `antigravity/p18-symptom-differential-chains-batch4-20261221` @ `6a399a0b` | pending / pending / partial | — | `data/symptoms/symptoms.json` | 93 | 等 SOL(題組 E1–E5)與 Ting |
| 44 | `package18_batch5` | `antigravity/p18-symptom-differential-chains-batch5-20261221` @ `50a1b412` | pending / pending / partial | — | `data/symptoms/symptoms.json` | 94 | 等 SOL(題組 E1–E5)與 Ting |
| 45 | `package18_batch6` | `antigravity/p18-symptom-differential-chains-batch6-20261221` @ `1f87bcab` | pending / pending / partial | — | `data/symptoms/symptoms.json` | 98 | 等 SOL(題組 E1–E5)與 Ting |
| 50 | `package13` | `antigravity/p13-condition-deepening-batch1-20261216` @ `a9dfc8b4` | pending / pending / partial | — | `data/pathology/condition_canon_shortlist.json` | 326 | 等 SOL 與 Ting。codex/condition-safety-b1 有同卡的另一份稿,要先逐欄裁定 |
| 51 | `package13_batch2` | `antigravity/p13-condition-deepening-batch2-20261216` @ `e852ec0e` | partial / pending / partial | `package13` | `data/pathology/condition_canon_shortlist.json` | 229 | SOL 12/28 覆審第 2 版:12 張雙項核准、15 張再改、1 張暫留。改第 3 版;12 張可先請 Ting 核准 |
| 52 | `package13_batch3` | `antigravity/p13-condition-deepening-batch3-20261216` @ `07de4f5f` | pending / pending / partial | `package13` | `data/pathology/condition_canon_shortlist.json` | 224 | 等 SOL 與 Ting |
| 55 | `package21` | `antigravity/p21-clinical-safety-evidence-20261223` @ `09c54297` | pending / pending / pending | `package13`、`package13_batch2`、`package13_batch3`、`needling_direction_20261222` | `data/acupoints/361.json`、`data/pathology/condition_canon_shortlist.json` | 73 | 等 SOL、臨床安全與 Ting;退件 10 條等 Antigravity |
| 56 | `package21_batch2` | `antigravity/p21-batch2-remaining-red-flags-20261223` @ `9f206897` | pending / pending / pending | `package21` | `data/pathology/condition_canon_shortlist.json`、`data/pathology/red_flag_registry.json` | 177 | 等 SOL、臨床安全與 Ting;登記檔退件 27 條照留「查無官方出處」 |
| 60 | `package12_atomic` | `claude/p12-atomic-staging-20261221` @ `133e2db7` | partial / pending / approved | — | `data/pharmacology/drug_classes.json`、`data/pharmacology/drug_systems.json`、`data/pharmacology/drug_targets.json`、`data/pharmacology/drugs.json` | 307 | 等 SOL 與臨床安全。分類 146 筆先套,藥卡 152 張後套;另要補 152 張的兩份標籤登記 |
| 65 | `package14` | `antigravity/p14-tcm-pattern-deepening-batch1-20261216` @ `15b7bb7d` | pending / pending / partial | — | `data/pathology/pattern_library.json` | 671 | 等 SOL(配穴理由)與 Ting |
| 66 | `package14_batch2` | `antigravity/p14-tcm-pattern-deepening-batch2-20261216` @ `dc857c13` | pending / pending / partial | `package14` | `data/pathology/pattern_library.json` | 299 | 等 SOL(配穴理由)與 Ting |
| 70 | `package20` | `claude/p20-r3-fixes-20261224` @ `4e20c086`(Antigravity 分支 `b719c5b3` 要先快轉到這裡) | partial / partial / partial | — | `data/acupoints/extra_points.json`、`data/pathology/condition_canon_shortlist.json`、`data/supplements/supplements.json` | 32 | 等 Antigravity 照單改 31 張(80 處),再送 SOL 第三輪;臨產準備等產科審核者 |
| 80 | `package22` | `antigravity/p22-swcs-clinical-integration-20261223` @ `65f8f540` | pending / pending / partial | `package13`、`package13_batch2` | `data/exams/clinical_exams.json`、`data/pathology/condition_canon_shortlist.json` | 27 | 27 條連結等架構核准,要排在 P13 後面;10 張擴充卡先修再送 SOL |
| 90 | `package08` | `antigravity/p08-patient-education-research-20261216` @ `1cf9e82f` | in_review / pending / partial | `package08_r4_cards` | `data/patient_education/modules.json` | — | Mode B 關閉。等 Antigravity 帶入 SOL 五題定稿與 P23 兩處小修,再做內容雙審 |

## 等交件

| package | 分支 | 允許的檔案 | 說明 |
|---|---|---|---|
| `package24` | `antigravity/p24-integration-readiness-20261224` | `data/staging/package24/**` | 已登記,Antigravity 可以推 staging。Production Authorization = NOT_GRANTED |

## 欄位衝突

- **package13 × package13_batch2 × package22**:6 張病症卡的 sign_symptom_ids 兩包都寫(2 張一樣、4 張不同)。P13 用 fill,只收空欄位 → 先 P13 後 P22。反過來 P13 會被擋。4 張不同的,P13 多出來的症狀要先逐條確認:胸廓出口症候群的頸痛、肩痛、無力,和糖尿病神經病變的無力、足踝痛,P22 審查時因為卡片沒寫到而退過
- **package13_batch2 × main**:攝護腺肥大、勃起功能障礙的 sources 原稿會洗掉 12/24 上線的兩筆針灸出處 → 2026-12-28 已改:保留線上原有的,再加新指引一筆;閘門擋下 0
- **package13(三批) × codex/condition-safety-b1**:12/23 量到 198 條兩份稿;分支落後 main 1,786 個 commit,正式資料檔有衝突 → 不整包併。逐欄選一份,選之前兩邊都不套
- **package12_atomic**:藥卡單獨檢查會擋 111 張(分類 id 還不存在);先套分類就是 0 擋下 → 固定順序:分類 → 藥卡
- **其他待審稿**:33 份 patch、3,780 個不同欄位兩兩比對,同一格被兩包改的只有上面 6 格;另有 21 張卡被兩包改到,但欄位不同 → 照上表順序,一包套完重跑下一包的 check

## SUPERSEDED(不要再套、不要再併)

| 舊版 | 被誰取代 |
|---|---|
| `package12` `antigravity/p12-b123-native-and-taxonomy-delta-20261221` @ `9f3cb39f` | package12_atomic |
| `package12_batch2` `antigravity/p12-pharmacology-batch2-20261216` @ `346db09f` | package12_atomic |
| `package12_batch3` `antigravity/p12-pharmacology-batch3-20261216` @ `64645459` | package12_atomic |
| `package12_batch4` `antigravity/p12-pharmacology-batch4-20261216` @ `f37061d4` | package12_atomic |
| `package12_batch5` `antigravity/p12-pharmacology-batch5-20261216` @ `def127bb` | package12_atomic |
| `package12_batch6` `antigravity/p12-pharmacology-batch6-20261216` @ `6790070f` | package12_atomic |
| `package12_taxonomy_reconciliation` `antigravity/p12-taxonomy-reconciliation-20261217` @ `e19b7a43` | package12_atomic |
| `package12_main_safety_zh` `antigravity/p12-main65-safety-zh-translation-20261221` @ `387e9213` | c2_live_drug_monitoring_20261224、c3_live_drug_safety_20261224 |
| P07、P13、P14、P17、P18(第 2–6 批)、P21 在 Antigravity 分支上的原始 patch | main 上的修正稿 `data/staging/queue_lift_20261223/`(各包 `claude_lift`)。P07 的中藥那份、P17 第 2 批的緊急更正沒有修正稿,仍用分支上的 |
| P17 分支上的 `p17_urgent_sibling_safety_corrections.patch.json`(現在會被擋 8 條) | main 同名檔 `queue_lift_20261223/`(擋下 0) |
| `data/staging/queue_lift_20261222/` 全部 3 份 | `queue_lift_20261223/` |
| P12 退回的 8 張重交稿(`antigravity/p12-b123-…` 裡的 `p12_atomic_8_rejected_drugs_repaired`,`35b3e82a`) | `package12_atomic` 已讀過並處理;`9f3cb39f` 之後的差異還沒複審 |
| P12 中文安全欄 28 條重交稿與 28 對審查包(`facb34ab`、`387e9213`) | C3 送審包(`c3_live_drug_safety_20261224`,已入庫) |
| P20 `antigravity/p20-board-gap-cards-20261223` @ `b719c5b3` | `claude/p20-r3-fixes-20261224` @ `4e20c086`(包含前者;Antigravity 從這裡接著改) |
| `claude/p20-approved-3-000225`、`-000924`、`-001322` | `claude/p20-approved-3-001757`(已入 main `0674374a`) |
| `claude/p20-r2-edit-list-080722`、`-081101` | `claude/p20-r2-edit-list-081511`(已入 main `0dfc3b2a`) |
| `claude/c9-r4-cards-landing-20261223` @ `960a9aaf` | `claude/sol-c1-verdict-20261224`(兩張新卡已入庫) |

## 已入庫(不要重複合併)

- `package08_r4_cards`:`89b4416a`
- `c3_live_drug_safety_20261224`:`608e6e20`
- `c2_live_drug_monitoring_20261224`:`608e6e20`
- `sol_safety_20261221`:`4201fd12`、`39448bdb`
- P20 三張補充劑(鉀、左旋麩醯胺酸、左旋離胺酸):`0674374a`
- P08 衛教模組 4 個進資料庫,沒有接畫面:`c609e3cb`、`c3366eb4`
- P21 灸法 54 條:線上已有(`03e1d73b`),不採用
- 21 張藥卡風險旗標、carbamazepine 新版標籤:`31d5752c`
- C1 兩張新卡、C2 145 條、C3 85 條就是上面三個已入庫的包;C4、C5 是 P20 第一輪題組,SOL 已裁,後續看 `package20`

## 不在佇列裡的分支

- `codex/condition-safety-b1` @ `5ba07a0c`:跟 P13 重疊,ON_HOLD,見「欄位衝突」
- `codex/p11-course-review` @ `4f4b16d6`:Ting 2026-12-23 說先別併
- `codex/p09-global-integration-20261224` @ `7ba99ba6`、`codex/p11-school-study` @ `6032db65`:跟 main 比沒有檔案差異,不用併
- `claude/herb-flags-questions-20261225` @ `006ac223`:SOL 對 59 張中藥卡旗標的裁定原文,Ting 尚未核准
- `claude/c8-rev2-rollback-20261224` @ `d13277a7`:退回用,不是候選
- AcuTing Play:不在這次授權範圍

## 研究文件(沒有可入庫的 patch)

`package06`、`package07_batch2`、`package09`、`package10`、`package11`、`package15_16`、`package18_19`、`cross_package_quality_audit`
