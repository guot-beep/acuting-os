# C8 臨床安全判斷引擎:回歸測試與待審修正

> 2026-12-24 Ting「不等SOL擬自行決定」:SOL 最終驗收的三題改由 Claude 裁定(見「要裁定」),通過後落 main。全部虛構資料,沒有讀病例、沒有連 D1。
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

## 整合候選版(RC,2026-12-23)

分支 `claude/c8-rev2-rc-20261223`,從 main `fb32753b` 開出,**三份 patch 已實際套用**,一份一個 commit。2026-12-24 併入 main `7dcc3e3e` 後重驗。

| commit | 內容 | 原始 commit(審核分支) |
|---|---|---|
| `46a29fa2` | `js/avs.js` = main + `avs_c8_rev2.patch` | `2d9c69d6` → `83de3590` |
| `d4254850` | `app.js` = main + `checkout_c8_rev2_ui.patch` | `2d9c69d6` → `83de3590`(`c6ce6195` 只改行號) |
| `a9ee79a0` | `js/preshift.js` = main + `preshift_c8_rev2.patch` | `c6ce6195` |
| `4f3e4c55` | `scripts/generate-avs.js`:命令列改走網站同一條路 | 新增,SOL RC 第 8 點 |

```
node scripts/test-c8-rc-integration.js      # 71/71:命令列=網站、SOL 裁定、紙本說法、舊定稿重印、退回相容
node scripts/test-c8-rev2-safety.js --tree  # 234/234,量工作樹裡真的檔案
```

- **CI 測試改了一條預期**(`ci_contract_rc.patch`,2026-12-24 核准並套用):`test-avs-checkout.js` 的「no longer on chemo」依 SOL Q2 改驗新語意,舊寫法留在清單;整合測試(現在 71 條)接進 CI。
- **原 181 條有一條改了範圍**:「正式站沒有載入衛教契約」原本掃整個 `js/`,D41 的原型進 main 後就會紅。改看 `index.html` 真的載入的檔案,已登記在 `rev2_contract.json`。
- **舊定稿重印**:內容逐字不變。但「能不能印」的檢查變了:舊定稿文字裡如果夾了顯示代號或 `ear.` 這類代碼,以前會印,現在會擋;代號是 `LI` 這種短代號的,以前每份都擋,現在會印。
- **命令列產生器 v1 → v2**:27 個虛構病例,v1 沒有一個跟網站相同(腫瘤段照印、狀態不明的藥照印、劑量沒填印「依醫囑」、SOAP 開的方不印、追蹤題目照印);v2 27/27 逐字相同。「近況小結」不再自成一段,改列在「居家照護計畫」。
- **退回**:照順序 revert 四個程式 commit 就回到 main 的檔案。唯一差別:RC 上線期間定稿、而且沒有用藥列的那幾份,退回後重印會少掉單獨印的注意事項(資料不會壞)。
- 原 181 條量工作樹是 162/181:7 條在契約裡,另 12 條屬於 R4 衛教契約(`contract_c8_on_c7.patch`),不在這次範圍。

## Rev 2(SOL 2026-12-23 裁定後)

SOL 審的是 `3ef84809`,裁定 APPROVED FOR STAGING REVISION ONLY。Rev 2 取代 `avs_c8_on_c7.patch`(留著供比對,原 181 條與 baseline 一字未改)。

| 檔案 | 內容 |
|---|---|
| `avs_c8_rev2.patch` | `js/avs.js`:L1/L2/L0 狀態層、共用藥名對照 `AcuTingDrugAlias`、用藥帳連動、腫瘤治療階段、Q5 單獨印。套在 main 上 |
| `checkout_c8_rev2_ui.patch` | `app.js`:結帳畫面的「安全確認(僅醫師端)」區、用藥漏填提示。**兩份要一起落地**,只套引擎的話醫師看不到要確認的項目 |
| `preshift_c8_rev2.patch` | `js/preshift.js`:診前單改用同一份藥名對照,只加不減。要跟引擎那份一起落地;單獨套只剩舊字典 |
| `scripts/test-c8-rev2-safety.js` | Rev 2 測試 233 條,並重跑原 181 條與 C7 的 169 條 |
| `rev2_contract.json` | 版本化契約:SOL Q2 改變了哪 7 條舊測試的預期,逐條寫原因與取代它的新測試 |
| `rev2_expected.json`、`rev2_heldout.json` | 結果紀錄;引擎定稿後才寫的 141 句 |

```
node scripts/test-c8-rev2-safety.js        # 233/233,且結果跟紀錄一致 → PASS
node scripts/test-c8-clinical-safety.js --matrix   # 原 181 條的三個版本沒變 → PASS
```

### 四項統計(同一套 147 條虛構案例)

| | C7 落地前 | 現在的 main | Rev 1 | Rev 2 |
|---|---|---|---|---|
| false negative(該提醒卻安靜) | 40 | 51 | 42 | 0 |
| false positive(不該提醒卻提醒) | 19 | 9 | 6 | 0 |
| incorrect active(錯標成使用中) | 84 | 63 | 30 | 0 |
| review required(要醫師確認) | 0 | 0 | 39 | 81 |

案例與引擎是同一個人寫的,0 會偏樂觀。引擎定稿後才寫、先標答案再量的句子:

| Rev 2 | 句數 | 漏報 | 誤報 | 錯標成使用中 | 給得太低(L1 只給 L2) |
|---|---|---|---|---|---|
| round1 第一次量 | 77 | 0 | 5 | 5 | 2 |
| round2(round1 修完後寫,沒再為它調) | 64 | 0 | 0 | 3 | 0 |

round2 的 3 句:「father and patient both on warfarin」「下個月要開始吃抗凝血藥」、用藥帳名稱寫「warfarin (stopped?)」但狀態選使用中。三句都是多提醒,沒有少提醒。

### 5 → 38 重算

落地前漏 5 條;C7 修好 4 條、留下 1 條(`safety.no_anticoagulant`)、新增 37 條,共 38 條。Rev 2:38 條裡 37 條恢復提醒;
「尚未化療」依 SOL Q2 不再算治療中,改成醫師端確認。原 181 條現在是 175 條通過,差的 6 條全部在契約裡;C7 的 169 條差 1 條(「no longer on chemo」),也在契約裡。

### 醫師端 vs 病人紙本(節錄,全表由測試印出)

| 病歷寫法 | 醫師端 | main 紙本 | Rev 2 紙本 |
|---|---|---|---|
| 用藥帳 warfarin 使用中、aspirin 需要時用 | 使用中 | 不印 | 抗凝血段預設勾選 |
| 用藥帳 warfarin 已停或狀態不明 | 要確認 | 不印 | 列出、不勾 |
| 旗標寫沒有、用藥帳使用中 | 資料矛盾 | 不印 | 預設勾選 |
| not taking warfarin as prescribed | 要確認 | 不印 | 預設勾選 |
| 只有 aspirin 過敏 | 過敏(獨立一行) | 不印 | 不印 |
| 病人的媽媽吃 warfarin | 不提醒 | **會印** | 不印 |
| no longer on chemo | 要確認(已結束) | 列出、不勾 | 不列 |

醫師端文字只在畫面上現算,不存進草稿、定稿或病人文件。沒有停藥、改藥、調劑量或禁止治療的字句。沒有新增病人衛教文字。

### 藥名來源

`LIBRARY_DRUGS` 是 `data/pharmacology/drugs.json` 的鏡像,有測試比對,藥物庫改了而這裡沒改就會紅。藥物庫這 10 筆仍是 `review_status: draft`。
英文通用名與 9 個商品名用 NLM RxNorm(07-Dec-2026 版)核對。**沒有新增藥物卡**。

| 候選詞 | 對到 | 地區 | 來源 | 查證 |
|---|---|---|---|---|
| edoxaban | 抗凝血(庫裡沒有這張卡) | US/TW | RxNorm、ATC B01AF | 有 |
| 可邁丁 | warfarin | TW | [衛福部](https://www.mohw.gov.tw/cp-16-25438-1.html)(舊新聞稿,許可證現況未查) | 有 |
| 華法林 | warfarin | HK/CN | [香港醫院管理局](https://www.ha.org.hk/hadf/Content/uploads/docs/eGOLcFArB5505364.pdf) | 有 |
| 保栓通 | clopidogrel | TW | [臺北市立聯合醫院](https://www-ws.gov.taipei/001/Upload/446/relfile/22055/9101903/73e8ea80-d83d-47cd-9936-6f46b07a0886.pdf) | 有 |
| 可保栓通(SOL 沒列) | clopidogrel + aspirin 複方 | TW | [臺北市立聯合醫院](https://www-ws.gov.taipei/001/Upload/446/relfile/40522/7414976/f27225aa-530c-485f-b93c-c2c56befc4cd.pdf) | 有;不加會被讀成保栓通而漏掉 aspirin |
| blood thinner(s) | 兩類都可能,不指定藥物 | US | [MedlinePlus](https://medlineplus.gov/bloodthinners.html) | 有 |
| 阿司匹林 | aspirin | CN | 只有 Wikidata 標籤 | **沒有官方來源** |
| 薄血藥 | 兩類都可能,不指定藥物 | HK | 口語 | **沒有官方來源** |

2026-12-25 起認得 ASA、DOAC、NOAC、LMWH(來源寫在 `js/avs.js` 每一筆);5-ASA、ASA II/class/PS 不算阿斯匹靈。還不認得:阿士匹靈(香港寫法)。

### Q5:沒有用藥列時的中藥注意事項(Ting 2026-12-23 裁定 A:照樣印)

- main 的行為:勾了「中藥注意事項」、但沒有任何用藥列,紙本不會印那幾句,也沒有提示。
- Rev 2:HTML 與純文字都單獨印在原有的「調理品怎麼吃」標題下,沒有新增病人文字。
- **只適用新的定稿**:定稿時蓋記號 `herbCautionStandalone`,草稿與有記號的定稿才單獨印。舊定稿沒有記號,重印與 main 逐字相同;從舊定稿建更正版,新版會印、舊版不變。
- 畫面仍提示「沒有任何用藥列,可能是用藥漏填」。定稿前不再多問一次,因為那幾句已經不會遺失。
- 命令列產生器有自己的版面,這次沒改,沒有用藥列時仍不印。

### 診前單改用同一份藥名對照(Ting 2026-12-23 准)

| 會警示抗凝血 / 出血風險 | main | Rev 2 |
|---|---|---|
| 「目前用藥」欄打藥名(英、中、商品名) | 12/29 | 29/29 |
| 用藥帳只打藥名、沒選藥卡 | **0/29** | 29/29 |
| 其他寫法(可邁丁、保栓通、blood thinner…) | 3/8 | 8/8 |
| 用藥帳選藥卡 | 10/10 | 10/10 |

- **只加不減**:248 種寫法 × 6 種欄位組合(1,488 組),抗凝血提醒的等級沒有一組變低;懷孕、癌症等其他提醒逐字不變。
- **main 的漏洞,一起補**:過敏欄寫 warfarin,或旗標寫「no anticoagulants」「not on warfarin」時,「目前用藥」裡正在吃的抗凝血藥不會被提醒。
- 新認得的藥名若寫成過敏,只標「?」並寫明可能是過敏。穴位注意事項也跟著認。
- 用藥帳打字的警示寫明「藥名比對,沒有藥卡旗標,請核對」。**選藥卡仍然比較好**:藥卡會多帶針刺注意事項與 INR 提醒,打藥名只有一行警示。
- 沒有處理:上次 SOAP「西藥」欄選的藥(main 與 Rev 2 的診前單都不看);用藥帳狀態是已停或不明的藥。

### 順帶量到、這次沒動

- **命令列產生器** `scripts/generate-avs.js` 不理會「預設不勾」:虛構的「化療中」病例跑一次,main 與 Rev 2 都會直接印出腫瘤治療段。
- 病人只有西藥、沒有中藥時,「請依本次提供的方式使用中藥或營養品」2026-12-25 起預設不勾(仍列出);有補充劑、方藥或看不出類型時維持預設勾。
- 病例的「目前用藥」自由文字欄引擎沒有讀。

## Rev 1 紀錄:Before / After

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
| Ting | 短代號改成「獨立成詞才擋」、顯示代號列入禁印 | **已裁定:同意**(2026-12-23);Rev 2 已含 |
| SOL Q1 | 哪些狀態可以不提醒(提案:只有 absent / allergy / unrelated;historical、resolved、other_person 等照樣提醒) | **已裁**:三層 L1/L2/L0,見 Rev 2 |
| SOL Q2 | 化療、放療已結束,還要不要列出「腫瘤治療中」(預設不勾)。`js/avs.js` 檔頭 §6.2 寫只有進行中才算,C7 測試要求「no longer on chemo」仍要列 | **已裁**:分成治療中、已結束、狀態不明,見 Rev 2 |
| SOL Q3 | 藥名詞彙。`data/pharmacology/drugs.json` 有 10 種抗凝血/抗血小板藥,引擎認得英文名 8/10(缺 enoxaparin、prasugrel)、**中文名 0/10**、商品名 4/9(缺 Jantoven、Lovenox、Pradaxa、Effient、Brilinta)。庫裡沒有、也不認得的:edoxaban、可邁丁、保栓通、blood thinner、薄血藥 | **已裁**:准擴充,見 Rev 2 |
| SOL Q4 | 用藥帳有 warfarin(current/prn),抗凝血提醒不會出現;引擎只讀安全旗標欄。要接的話可用藥物庫的 `drugclass_id` 判斷 | **已裁**:P0,見 Rev 2 |
| Ting | 沒有用藥列時,勾選的「中藥注意事項」不會印給病人 | **已裁定 A:照樣印,只適用新的定稿**(2026-12-23);Rev 2 已含 |
| Ting | 「要確認」的抗凝血寫法(例如 not taking warfarin as prescribed),病人紙本那段要不要預設勾選 | **已裁定:維持預設勾選**,醫師可取消(2026-12-23);Rev 2 已是這樣 |
| Ting | 診前單改用同一份藥名對照 | **已裁定:准**(2026-12-23);`preshift_c8_rev2.patch` |
| SOL | 命令列產生器跟網站用同一套判讀 | **已裁定:修**(2026-12-23 RC 第 8 點);RC 已含 |
| Claude(Ting 12/24 授權) | `ci_contract_rc.patch`(改既有 CI 測試的一條預期,並接上整合測試(現在 71 條)) | **核准,已套用**:舊寫法留在清單,登記過的改驗新語意 |
| Claude(Ting 12/24 授權) | 「曾用 warfarin」寫在旗標時預設勾選、用藥帳標已停時預設不勾,要不要統一 | **不統一,維持現狀**:旗標是自由文字,看不出停多久,寧可多印;用藥帳「已停」是醫師明確選的狀態,列在醫師端確認即可 |
| Claude(Ting 12/24 授權) | RC 是否通過最終驗收 | **通過的條件**:併入最新 main 後完整 CI 全過、畫面重看過 |
| Ting | 病人只有西藥時,「請依本次提供的方式使用中藥或營養品」仍預設勾選,要不要改 | **Ting 2026-12-25「改成不勾」**;已改 |

## 剩餘風險

- 中文診斷詞(肝鬱氣滯、胃食道逆流)與病例標題仍不會被輸出閘門擋下。
- 文字判讀只看單句,錯字、縮寫、其他語言會落到「照樣提醒」或「沒有對應規則」。
- 翻譯的 `reviewed_at` 寫未來日期仍會放行。
- 定稿時,草稿上多出來的欄位會一起存進歷史(不會印出來)。
