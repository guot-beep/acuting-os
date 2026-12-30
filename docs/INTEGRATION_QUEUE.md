# 統一整合佇列

> 由 `node scripts/build-integration-queue.js` 產生,不要手改;正本是 `data/ingest/review_queue.json`。
> 對照 main `8fb572c3`,更新 2026-12-29。唯一正式整合負責人:Claude Code(Ting 2026-12-25 裁定)。
> **排進佇列不等於核准。** 每一條仍要逐條核准(`data/ingest/approvals/`)才入庫;治理授權不是臨床內容核准。

共 54 包:待整合 26、等交件 0、已入庫 9、已取代 10、研究文件 9。待核准 3828 條、閘門擋下 0 條、退件 38 條、可直接入庫 0 條。

## 合併順序

| 順序 | package | 分支 @ SHA | SOL / 臨床安全 / 架構 | 相依 | 會寫的正式檔 | 待核准 | 現在卡在 |
|---|---|---|---|---|---|---|---|
| 11 | `pregnancy_en_20261223` | main `data/staging/pregnancy_en_20261223/` | partial / pending / approved | — | `data/acupoints/361.json` | 14 | 6 條等 SOL 補裁;BL31–34 的 8 條等 Ting |
| 12 | `sol_s8` | `claude/integration-controller-20261229` `data/staging/sol_s8_20261229/` | approved / approved / pending | — | `data/pathology/condition_canon_shortlist.json`、`data/herbs/herb_canon_shortlist.json`、`data/acupoints/361.json` | 154 | 等 Ting 核准入庫;模擬入庫 187 支檢查 0 失敗 |
| 20 | `package07` | `antigravity/p07-herbal-safety-native-patch-20261221` @ `2491dd49` | in_review / pending / approved | — | `data/herbs/formulas.json`、`data/herbs/herb_canon_shortlist.json`、`data/pharmacology/drugs.json` | 48 | 等 SOL 與 Ting;阿托品重交稿待複審 |
| 30 | `package17` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / approved | `needling_sol_20261229` | `data/acupoints/361.json` | 107 | 題組 N1–N6 已裁;等 needling_sol_20261229 入庫後換現值、重出稿再送 Ting |
| 31 | `package17_batch2` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / approved | `needling_sol_20261229`、`package17` | `data/acupoints/361.json` | 131 | 題組 N1–N6 已裁;等 needling_sol_20261229 入庫後換現值、重出稿再送 Ting |
| 32 | `package17_batch3` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / approved | `needling_sol_20261229`、`package17` | `data/acupoints/361.json`、`data/acupoints/extra_points.json` | 108 | 題組 N1–N6 已裁;等 needling_sol_20261229 入庫後換現值、重出稿再送 Ting |
| 33 | `package17_batch4` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / approved | `needling_sol_20261229`、`package17` | `data/acupoints/361.json`、`data/acupoints/extra_points.json` | 130 | 題組 N1–N6 已裁;等 needling_sol_20261229 入庫後換現值、重出稿再送 Ting |
| 34 | `package17_batch5` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / approved | `needling_sol_20261229`、`package17` | `data/acupoints/361.json` | 91 | 題組 N1–N6 已裁;等 needling_sol_20261229 入庫後換現值、重出稿再送 Ting |
| 35 | `package17_batch6` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / approved | `needling_sol_20261229`、`package17` | `data/acupoints/361.json`、`data/acupoints/extra_points.json` | 119 | 題組 N1–N6 已裁;等 needling_sol_20261229 入庫後換現值、重出稿再送 Ting |
| 40 | `package18_symptoms` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / partial | — | `data/symptoms/symptoms.json` | 151 | SOL 已裁 E1–E5;改好的稿等 SOL 覆審,再送 Ting |
| 41 | `package18_batch2` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / partial | — | `data/symptoms/symptoms.json` | 135 | SOL 已裁 E1–E5;改好的稿等 SOL 覆審,再送 Ting |
| 42 | `package18_batch3` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / partial | — | `data/symptoms/symptoms.json` | 89 | SOL 已裁 E1–E5;改好的稿等 SOL 覆審,再送 Ting |
| 43 | `package18_batch4` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / partial | — | `data/symptoms/symptoms.json` | 93 | SOL 已裁 E1–E5;改好的稿等 SOL 覆審,再送 Ting |
| 44 | `package18_batch5` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / partial | — | `data/symptoms/symptoms.json` | 94 | SOL 已裁 E1–E5;改好的稿等 SOL 覆審,再送 Ting |
| 45 | `package18_batch6` | `claude/sol-e3-fix-20261229` @ `a766620a` | partial / pending / partial | — | `data/symptoms/symptoms.json` | 98 | SOL 已裁 E1–E5;改好的稿等 SOL 覆審,再送 Ting |
| 50 | `package13` | `antigravity/p13-condition-deepening-batch1-20261216` @ `a9dfc8b4` | pending / pending / partial | — | `data/pathology/condition_canon_shortlist.json` | 326 | 等 SOL 與 Ting。codex/condition-safety-b1 有同卡的另一份稿,要先逐欄裁定 |
| 51 | `package13_batch2` | `antigravity/p13-condition-deepening-batch2-20261216` @ `e852ec0e` | pending / pending / partial | `package13` | `data/pathology/condition_canon_shortlist.json` | 229 | 等 SOL 與 Ting |
| 52 | `package13_batch3` | `antigravity/p13-condition-deepening-batch3-20261216` @ `07de4f5f` | pending / pending / partial | `package13` | `data/pathology/condition_canon_shortlist.json` | 224 | 等 SOL 與 Ting |
| 55 | `package21` | `antigravity/p21-clinical-safety-evidence-20261223` @ `226dab08` | partial / pending / pending | `package13`、`package13_batch2`、`package13_batch3`、`needling_sol_20261229` | `data/acupoints/361.json`、`data/pathology/condition_canon_shortlist.json` | 73 | 等 SOL(GV1 題包、紅旗來源)、臨床安全與 Ting |
| 56 | `package21_batch2` | `antigravity/p21-batch2-remaining-red-flags-20261223` @ `2c46f9d0` | partial / pending / pending | `package21` | `data/pathology/condition_canon_shortlist.json`、`data/pathology/red_flag_registry.json` | 177 | 其餘等 SOL |
| 60 | `package12_atomic` | `claude/p12-atomic-staging-20261221` @ `133e2db7` | partial / pending / approved | — | `data/pharmacology/drug_classes.json`、`data/pharmacology/drug_systems.json`、`data/pharmacology/drug_targets.json`、`data/pharmacology/drugs.json` | 307 | 等 SOL 與臨床安全。分類 146 筆先套,藥卡 152 張後套;另要補 152 張的兩份標籤登記 |
| 65 | `package14` | `antigravity/p14-tcm-pattern-deepening-batch1-20261216` @ `15b7bb7d` | pending / pending / partial | — | `data/pathology/pattern_library.json` | 671 | 等 SOL(配穴理由)與 Ting |
| 66 | `package14_batch2` | `antigravity/p14-tcm-pattern-deepening-batch2-20261216` @ `dc857c13` | pending / pending / partial | `package14` | `data/pathology/pattern_library.json` | 299 | 等 SOL(配穴理由)與 Ting |
| 70 | `package20` | `claude/p20-r5-edits-20261229` @ `2cc29d28` | partial / partial / partial | — | `data/acupoints/extra_points.json`、`data/pathology/condition_canon_shortlist.json`、`data/supplements/supplements.json` | 1 | 只剩產前分娩準備等產科審核者 |
| 80 | `package22` | `antigravity/p22-swcs-clinical-integration-20261223` @ `e353b84b` | partial / pending / partial | `package13`、`package13_batch2` | `data/exams/clinical_exams.json`、`data/pathology/condition_canon_shortlist.json` | 36 | 27 條連結排在 P13 後面;9 張延伸卡等 Ting |
| 90 | `package08` | `antigravity/p08-patient-education-research-20261216` @ `e8ea777e` | in_review / pending / partial | `package08_r4_cards` | `data/patient_education/modules.json` | — | Mode B 關閉。SOL 五題定稿與 P23 兩處都已帶入並核過;等 Ting |

## 等交件

| package | 分支 | 允許的檔案 | 說明 |
|---|---|---|---|

## 欄位衝突

- **package13 × package13_batch2 × package22**:6 張病症卡的 sign_symptom_ids 兩包都寫(2 張一樣、4 張不同)。P13 用 fill,只收空欄位 → 先 P13 後 P22。反過來 P13 會被擋。4 張不同的,P13 多出來的症狀要先逐條確認:胸廓出口症候群的頸痛、肩痛、無力,和糖尿病神經病變的無力、足踝痛,P22 審查時因為卡片沒寫到而退過
- **package13_batch2 × main**:攝護腺肥大、勃起功能障礙的 sources 原稿會洗掉 12/24 上線的兩筆針灸出處 → 2026-12-28 已改:保留線上原有的,再加新指引一筆;閘門擋下 0
- **package13(三批) × codex/condition-safety-b1**:12/23 量到 198 條兩份稿;分支落後 main 1,786 個 commit,正式資料檔有衝突 → 不整包併。逐欄選一份,選之前兩邊都不套
- **package12_atomic**:藥卡單獨檢查會擋 111 張(分類 id 還不存在);先套分類就是 0 擋下 → 固定順序:分類 → 藥卡
- **其他待審稿**:33 份 patch、3,780 個不同欄位兩兩比對,同一格被兩包改的只有上面 6 格;另有 21 張卡被兩包改到,但欄位不同 → 照上表順序,一包套完重跑下一包的 check
- **needling_sol_20261229 × package17(六批)**:同一張穴位卡同一格 97 條兩包都改;P17 的 28 條過期 expect 已由主線視窗處理(分支 a766620a:換現值或撤下),現在擋下 0 → 先 needling_sol_20261229,再把這 97 條換現值。main 上的 P17 舊稿不要套,用 a766620a 的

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
| `needling_direction_20261222` main `data/staging/needling_direction_20261222/` | needling_sol_20261229(SOL N1-Q3:SI14 改 0.3–0.6 寸、CV16 改皮下斜刺;原稿不要再套) |
| `bilingual_77_20261229` `claude/integration-controller-20261229` `data/staging/bilingual_77_20261229/` | sol_s8 |
| P07、P13、P14、P17、P18(第 2–6 批)、P21 在 Antigravity 分支上的原始 patch | main 上的修正稿 `data/staging/queue_lift_20261223/`(各包 `claude_lift`)。P07 的中藥那份、P17 第 2 批的緊急更正沒有修正稿,仍用分支上的 |
| P17 分支上的 `p17_urgent_sibling_safety_corrections.patch.json`(現在會被擋 8 條) | main 同名檔 `queue_lift_20261223/`(擋下 0) |
| `data/staging/queue_lift_20261222/` 全部 3 份 | `queue_lift_20261223/` |
| P12 退回的 8 張重交稿(`antigravity/p12-b123-…` 裡的 `p12_atomic_8_rejected_drugs_repaired`,`35b3e82a`) | `package12_atomic` 已讀過並處理;`9f3cb39f` 之後的差異還沒複審 |
| P12 中文安全欄 28 條重交稿與 28 對審查包(`facb34ab`、`387e9213`) | C3 送審包(`c3_live_drug_safety_20261224`,已入庫) |
| P20 `antigravity/p20-board-gap-cards-20261223` @ `b719c5b3` | `claude/p20-r3-fixes-20261224` @ `4e20c086`(包含前者;Antigravity 從這裡接著改) |
| `claude/p20-approved-3-000225`、`-000924`、`-001322` | `claude/p20-approved-3-001757`(已入 main `0674374a`) |
| `claude/p20-r2-edit-list-080722`、`-081101` | `claude/p20-r2-edit-list-081511`(已入 main `0dfc3b2a`) |
| `claude/c9-r4-cards-landing-20261223` @ `960a9aaf` | `claude/sol-c1-verdict-20261224`(兩張新卡已入庫) |
| P20 第三輪與第四輪的各版修正稿分支(`claude/p20-r3-*`、`claude/p20-r4-*`) | 已入 main 的 34 張(`0674374a`、`fc0b0d54`、`15283399`) |
| P21 退件的 ST28 孕期 1 條 | `pregnancy_en_20261223` |
| P22 `exam.spurling_test` | 既有 `exam.cervical_compression`(加別名,不立新卡) |
| main 上 `queue_lift_20261223/` 的 P18 第 2–6 批 | `claude/sol-e3-fix-20261229` @ `a766620a` 的同名檔 |

## 已入庫(不要重複合併)

- `package08_r4_cards`:`89b4416a`
- `c3_live_drug_safety_20261224`:`608e6e20`
- `c2_live_drug_monitoring_20261224`:`608e6e20`
- `sol_safety_20261221`:`4201fd12`、`39448bdb`
- `needling_sol_20261227`:`7d997e7e`、`b36b12fd`
- `sol_e3_20261229`:`7d997e7e`
- `sol_e4_20261229`:`7d997e7e`
- `needling_sol_20261229`:`6df12252`
- `sol_redflags_20261229`:`6df12252`
- P20 三張補充劑(鉀、左旋麩醯胺酸、左旋離胺酸):`0674374a`
- P08 衛教模組 4 個進資料庫,沒有接畫面:`c609e3cb`、`c3366eb4`
- P21 灸法 54 條:線上已有(`03e1d73b`),不採用
- 21 張藥卡風險旗標、carbamazepine 新版標籤:`31d5752c`
- C1 兩張新卡、C2 145 條、C3 85 條就是上面三個已入庫的包;C4、C5 是 P20 第一輪題組,SOL 已裁,後續看 `package20`
- `codex/p11-course-review`:PR 142 已合併(`36a63977`)
- 中藥卡旗標 33 張(SOL 對 59 張的裁定):`d2ff2632`;孕期放寬 8 張 Ting 2026-12-29 裁定不放寬,結案
- 長強灸法、27 穴灸法並列說明:線上已有,派工關閉

## 不在佇列裡的分支

- `codex/condition-safety-b1` @ `5ba07a0c`:跟 P13 重疊,ON_HOLD,見「欄位衝突」
- `codex/p09-global-integration-20261224` @ `7ba99ba6`、`codex/p11-school-study` @ `6032db65`:跟 main 比沒有檔案差異,不用併
- `claude/c8-rev2-rollback-20261224` @ `d13277a7`:退回用,不是候選
- AcuTing Play:不在這次授權範圍
- `claude/supp-three-pairs-20261229` @ `981779c2`:三組補充劑提醒,已上 main
- `claude/sol-e3-fix-20261229` @ `a1333dab`:E1–E5 待審稿與第十八到二十輪交接,主線負責
- `claude/arch-remediation-20261229`:搜尋修正已上 main;`codex/sol-ui-c517` @ `73635d61`:畫面整改,由該視窗負責,動 app.js
- `claude/stability-01-20261229` @ `20159826`:CLAUDE-STABILITY-01,由「系統穩定化」視窗負責;動 app.js、js/clinical-store.js、js/clinical-sqlite-backend.js(病例存檔)。該視窗回報 STATE-03、STATE-04、PRIV-01、SAFE-02 已修,整合視窗還沒驗收;PRIV-02 只有設計稿。上 main 等 Ting

## 研究文件(沒有可入庫的 patch)

`package06`、`package07_batch2`、`package09`、`package10`、`package11`、`package15_16`、`package18_19`、`cross_package_quality_audit`、`package24`
