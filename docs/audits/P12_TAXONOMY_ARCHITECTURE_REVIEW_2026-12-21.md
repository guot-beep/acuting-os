# P12 分類法架構審查 — `package12_taxonomy_reconciliation`(2026-12-21 Claude)

Ting 2026-12-21:「做 package12_taxonomy_reconciliation 的架構審查」。

**這是架構審查,不是醫學核准,也不是研究驗收。** 三件事不混為一談:
本文只回答「這批 id 進得了這個資料庫嗎、進來之後查得動嗎」,不回答「這些藥理分類在醫學上對不對」。
本次**沒有**寫任何 `data/ingest/approvals/`、**沒有**跑 `knowledge-ingest apply`、**沒有**動 canonical 資料。

**MEASURED TREE:** `origin/main` = `7bbb3d73`;受審分支 `antigravity/p12-taxonomy-reconciliation-20261217` @ `e19b7a43`。
對照分支 `antigravity/p12-b123-native-and-taxonomy-delta-20261221` @ `65956856`(12/21 新推,下稱 delta)。

---

## 結論

**機械與結構層:通過。** 70 條零瑕疵。
**契約層:兩件要先裁定,裁定前不建議 apply。** 一件是複合 `drugtarget` 的語意契約(影響 22 條),
一件是跨來源的真重複(1 條)。

---

## 一、機械與結構(全部通過)

| 檢查 | 結果 |
|---|---|
| id 命名合 `^(drugclass\|drugtarget\|drugsystem)\.[a-z0-9_]+$` | **70/70** |
| 與知識庫既有 id 碰撞(`add_record` 撞既有 = 覆蓋) | **0**(既有 id 總數 2,563) |
| 記錄形狀(`id` / `name_en` / `name_zh` 必填、`record.id` 與 `record_id` 一致、op 全為 `add_record`) | **0 問題** |
| `review_status` | 70/70 皆 `draft`(正確:尚未核准) |
| 與 `main` 合併 | 乾淨 |
| 越界(動到 `data/staging/` 以外) | 0 |

## 二、與 delta 的關係:互補,不是重複

12/21 推上來的 delta 分支帶了三份分類法 patch(part1 30 / part2 30 / part3 24,共 **84** 條)。
工單問「避免重複 taxonomy」,實測答案是:

- **recon 70 與 delta 84 的 id 重疊 = 0。** 兩份是互補的,不是同一批東西的兩個版本。

而且三個來源**剛好完整分割** 161 味藥的需求,沒有缺口也沒有重複:

| 來源 | 條數 |
|---|---:|
| 正式庫既有 | 64 |
| recon | 70 |
| delta | 84 |
| **合計** | **218** |
| 161 味藥引用的相異 taxonomy id | **218** |
| 兩份 patch 都沒宣告、正式庫也沒有的 | **0** |

(161 = batch1 25 + batch2 25 + batch3 28 + batch4 28 + batch5 28 + batch6 27,實測 `add_record` 161 筆。)

**上一份報告(`92f699b8`)說「recon 是 B5/B6 的單一前置」—— 那句話仍然成立,但不完整。**
它只涵蓋 B5/B6;B1/B2/B3 的前置是 delta,當時那條分支還沒推上來。完整的前置關係是:

```
既有 64 ────────────────┐
recon 70 ──→ 解開 B4/B5/B6 ├──→ 161 味藥全部可解
delta 84 ──→ 解開 B1/B2/B3 ┘
```

真正會撞重複的是另一組:**B5 與 B6 各自帶的 `taxonomy_prerequisites`(47 / 33 條)被 recon 的 70 條取代**,
三份都套會撞重複定義。這一層已寫進 `review_queue.json` 的 `superseded_patches`。

## 三、要裁定的第一件:複合 `drugtarget` 的語意契約

這是本次審查最重要的發現,而且 id 層級看不出來 —— 不撞號,但概念重疊。

**新進來的 `drugtarget` 有 22/70 是複合的**(去掉括號內容之後,名稱仍用 `and` / `&` 串起兩個以上不同標的),
**而正式庫既有 40 個裡只有 1 個**(`drugtarget.dopamine_receptors`「Dopamine Receptors & Precursors」)。
31% 對 3%,慣例偏移十倍。

判準說明:括號內的斜線不算複合 —— `PCSK9`(Proprotein Convertase Subtilisin/Kexin Type 9)、
`Influenza A/B Neuraminidase`、`(SUR1/KATP)` 都是單一標的的全名。第一版判準沒排除括號,
把這些算進去得到 43%,是假數字。

**為什麼這件事要裁定,而不是我自己決定。** `drugtarget` 這個欄位存在的理由是回答查詢
(「哪些藥作用在毒蕈鹼受體」)。複合 id 會讓查詢漏掉:

- 既有有 `drugtarget.muscarinic_receptors`(原子)。新進來有 `drugtarget.histamine_h1_muscarinic`(複合)。
  照毒蕈鹼查,**後者底下的藥查不到**。
- `NET` 散在 4 個 id(`dat_net_vmat2`、`dat_net`、`mu_opioid_and_sert_net`、`sert_net`)。
- `serotonin` 散在 6 個、`adrenergic` 散在 5 個。
- 全部算下來,**34 個標的縮寫散落在多個 id 裡**。

這正是本庫記過的那種缺陷:結構化欄位是用來回答問題的,問錯答案比查不到糟
(`structured-flags-answer-queries-not-screens`)。

**兩條路,請 Ting 裁:**

- **(甲)`drugtarget` 維持原子** —— 一個 id 一個分子標的,一味藥引用多個。
  查詢完整。代價:22 條要拆,161 味藥的 `drugtarget` 引用要跟著改,工作量落在 Antigravity。
- **(乙)允許複合** —— 契約文件要寫明「`drugtarget` 是這味藥的標的集合,不保證可逐標的查詢」,
  並且既有那 40 個原子 id 與新的複合 id 會長期並存。不用改資料,代價是查詢能力。

**我的架構建議是(甲)**,理由就是上面那條:欄位的用途是查詢。但這會改到 161 味藥的交件內容,
屬於範圍與時程的取捨,不是我該自己決定的。

## 四、要裁定的第二件:一條跨來源真重複

```
drugtarget.osteoclast_fpps              (recon)   「Osteoclast Farnesyl Pyrophosphate Synthase (FPPS)」
drugtarget.osteoclast_fpp_synthase      (delta3)  「Osteoclast Farnesyl Pyrophosphate (FPP) Synthase」
```

同一個酵素,兩個 id。兩份都套就會有兩筆指同一件事的記錄。**套用前要選一個。**
(另外四組掃出來的候選經逐條看過**不是**重複:`pcsk9_inhibitors` 對 `rankl_inhibitors` 只是都叫
「Inhibitor Monoclonal Antibodies」;`first_gen` 對 `second_gen` 抗組織胺本來就該分開;
`dat_net_vmat2` 對 `dat_net`、`penicillin_binding_proteins` 對 `..._beta_lactamase` 是範圍包含關係,
屬於第三節那條複合契約的一部分,不是單純重複。)

## 五、套用順序(裁定之後)

1. 先裁第三節的複合契約與第四節的重複。
2. `package12_taxonomy_reconciliation`(70)與 delta 三份(84)可同批套,**彼此不衝突**。
3. B5/B6 自帶的 `taxonomy_prerequisites` **不套**(被 recon 取代)。
4. 分類法落地後,161 味藥的 `unknown_id_reference` 應歸零 —— 套用前重跑 `check` 確認,不要假設。
5. 161 味藥本身仍待 SOL 醫學證據與臨床安全核准,**與本文無關**。

## 六、本文沒做的事

- 沒有核准任何一條(`data/ingest/approvals/` 一個字都沒寫)。架構閘門在第三、四節裁定之前不該放行。
- 沒有判斷這些藥理分類在醫學上是否正確 —— 那是 SOL 與臨床安全的事。
- 沒有改 recon 或 delta 的任何內容。
- 沒有動 canonical 資料、病例、D1 設定。

量測腳本在 scratchpad(`p12_taxonomy_arch.js`、`p12_synonym_check.js`),對同一組 ref 可重跑重現。
