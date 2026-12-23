# C8 臨床安全判斷引擎:回歸測試與待審修正

> REVIEW_ONLY,Production Authorization = NOT_GRANTED。全部虛構資料,沒有讀病例、沒有連 D1。
> C8 **沒有動** `js/avs.js` 與衛教契約,修正只以 patch 形式放在這裡。
>
> **2026-12-23 更新**:Ting 裁定「C7 先單獨落地」,`c7-avs-safety` 已併入 main(`44c442cf`)。
> `avs_c8_on_c7.patch` 可以直接套在現在的 main 上;`contract_c8_on_c7.patch` 還要先有 `c7-r4-integrity`(未併)。

| 檔案 | 內容 |
|---|---|
| `scripts/test-c8-clinical-safety.js` | 181 條回歸測試,可量 main、C7、提案三個版本 |
| `avs_c8_on_c7.patch` | `js/avs.js` 的修正,套在 main 上(`js/avs.js` 與 `f1284d9c` 逐字相同) |
| `contract_c8_on_c7.patch` | 衛教契約的修正(含它的測試一行),套在 `claude/c7-r4-integrity-20261223` @ `e44ba1cb` 上 |
| `expected_results.json` | 三個版本逐條的失敗清單與待裁現況 |

```
node scripts/test-c8-clinical-safety.js --matrix             # 三個版本跟紀錄一致 → PASS
node scripts/test-c8-clinical-safety.js                      # 量目前工作樹;還沒套 patch 就會 FAIL,這是對的
node scripts/test-c8-clinical-safety.js --target=proposal    # 提案
```

這支測試**沒有接進 CI**:接了 main 會立刻變紅。修正落地的同一個 commit 再接。

## Before / After

| | C7 落地前的 main `cc267d8e` | C7 兩條都套上 | C7 + C8 提案 |
|---|---|---|---|
| 通過 | 73/181 | 78/181 | 181/181 |
| 漏報(該提醒卻安靜) | 5 | **38** | 0 |
| 誤報 | 13 | 6 | 0 |
| 分不出狀態 | 48 | 25 | 0 |
| 輸入默默消失 | 8 | 7 | 0 |
| 洩漏(病人輸出、翻譯、外部 prompt) | 26 | 20 | 0 |
| 正常文件被誤擋 | 3 | 3 | 0 |
| 契約該擋沒擋 | 5 | 4 | 0 |

**現在的 main(`44c442cf`)是 77/181**:只落地了 `c7-avs-safety`,契約分支 `c7-r4-integrity` 沒有,所以跟中間那欄只差「契約該擋沒擋」仍是 5。
不帶參數跑一次就會看到。

案例和提案是同一個人寫的,181/181 會偏樂觀。比較公平的是「保留句」:提案寫完後才加的 61 句、沒有回頭調。33 句該提醒的,C7 漏 7、提案漏 0;
28 句確定沒有的,C7 多提醒 10、提案多提醒 9。

## 重現的缺陷

1. **C7 版把「漏報」從 5 條變成 38 條。** 它用清單列出「哪些否定不算數」,清單補不完。「沒有否認懷孕」「not taking warfarin as prescribed」「no aspirin for 3 days」
   「aspirin allergy but takes it daily」「not pregnant, hCG positive」都變成不提醒;C7 之前的 main 會提醒。
   **對紙本的影響**:新增的 37 條裡,13 條是懷孕與糖尿病,建議庫本來就沒有對應文字,印出來沒有差別;
   另外 24 條裡,23 條會少印「抗凝血/出血」那一段;1 條(「尚未化療」)只是少列一個「腫瘤治療中」的建議,那段預設不勾、醫師勾了才印。
   `avs_advice_library.json` 只有這兩條規則讀安全旗標。
2. `safety.anticoagulant_use`、`safety.possible_pregnancy`(SOAP 表單提示字)在 main 對不上任何規則。C7 已修,提案保留。
3. 契約帳本新的一列「有」若 key 寫成 `safety.anticoagulant_use`、`抗凝血劑`、`drug.warfarin`,會被忽略,舊的「沒有」照樣放行。main 與 C7 都有。
4. 「pain radiating to left leg」被當成放射治療中。main 與 C7 都有。
5. C7 把 `safety.active_heavy_bleeding` 接到 `bleeding_tendency`,契約 §4 寫明兩者不等。
6. 契約 §4 說懷孕的「沒有」只在當次就診有效;C7 讓病例層一句「not pregnant」一直有效。
7. 病人輸出放行:`ear.` `tung.` `ex.` `exposure.` `drugtarget.` `functional.` 代碼、全形字、零寬字元、`&period;`、換寫法的病人代號、顯示代號、`[object Object]`。
8. 病人代號是 `LI`、`HT`、`CL` 這種短代號時,每一份摘要都會被擋(比對到 `<li>`、`<html>`、`class`)。
9. 審過的翻譯多塞一個 `contraindications:99`,內容會直接進 Mode B 海報 prompt。Mode B 的「預設關」只寫在文件,程式沒有擋。

## 提案怎麼判

- **整句都看得懂,才准說「沒有」或「過敏」**;其他一律照樣提醒。寧可多提醒一次。
- 每次提到都給一個狀態:present / suspected / unknown / not_assessed / historical / resolved / other_person / absent / allergy / unrelated。只有最後三種不提醒。
- 自由文字的結果固定 `confirmed: false`,不能寫進臨床狀態帳。
- 每條輸入至少回一列;對不上的標 `no_engine_rule` 或 `unrecognized_token`。**目前沒有畫面顯示它**,要 Codex 接。
- 沒有新增臨床規則、藥名或建議文字。

## Token 盤點

| 來源 | 現況 |
|---|---|
| 引擎標準 token 9 個 | 與契約 `EXISTING_SAFETY_KEYS` 一致。`pregnancy`、`pacemaker`、`diabetes` 三個沒有任何建議規則 |
| 契約新收 4 個 | main 與 C7 引擎不認得;提案認得,但還沒有建議規則 |
| 契約退役 5 個 | main 與 C7 當成正常 token 收下;提案標 `unrecognized_token` |
| SOAP 提示字 2 個 | main 對不上;C7 與提案對得上 |
| SOAP 旗標選單 15 個(`formula_safety_flags.json`) | 4 個對得上;11 個沒有對應項目(高血壓、心臟、鎮靜藥、腎、肝、紅旗等),選了 AVS 不會有反應 |

## 要裁定

| 誰 | 問題 | 現況 |
|---|---|---|
| Ting | C7 的 `c7-avs-safety` 要不要等 C8 patch 一起落地 | **已裁定:C7 先單獨落地**(2026-12-23) |
| Ting | 短代號改成「獨立成詞才擋」、顯示代號列入禁印 | 提案已含 |
| SOL Q1 | 哪些狀態可以不提醒(提案:只有 absent / allergy / unrelated;historical、resolved、other_person 等照樣提醒) | 提案已含 |
| SOL Q2 | 化療、放療已結束,還要不要列出「腫瘤治療中」(預設不勾)。`js/avs.js` 檔頭 §6.2 寫只有進行中才算,C7 測試要求「no longer on chemo」仍要列 | 提案照 C7,仍列出 |
| SOL Q3 | 藥名詞彙。`data/pharmacology/drugs.json` 有 10 種抗凝血/抗血小板藥,引擎認得英文名 8/10(缺 enoxaparin、prasugrel)、**中文名 0/10**、商品名 4/9(缺 Jantoven、Lovenox、Pradaxa、Effient、Brilinta)。庫裡沒有、也不認得的:edoxaban、可邁丁、保栓通、blood thinner、薄血藥 | 沒加,要核准詞彙 |
| SOL Q4 | 用藥帳有 warfarin(current/prn),抗凝血提醒不會出現;引擎只讀安全旗標欄。要接的話可用藥物庫的 `drugclass_id` 判斷 | 沒改,屬新規則 |
| Ting | 沒有用藥列時,勾選的「中藥注意事項」不會印給病人,也沒有警告 | 沒改:會動到舊定稿的重印內容 |

## 剩餘風險

- 中文診斷詞(肝鬱氣滯、胃食道逆流)與病例標題仍不會被輸出閘門擋下。
- 文字判讀只看單句,錯字、縮寫、其他語言會落到「照樣提醒」或「沒有對應規則」。
- 翻譯的 `reviewed_at` 寫未來日期仍會放行。
- 定稿時,草稿上多出來的欄位會一起存進歷史(不會印出來)。
