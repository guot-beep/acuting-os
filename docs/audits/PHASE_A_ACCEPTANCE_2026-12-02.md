# Phase A 驗收紀錄 — 資料完整性與安全(2026-12-02)

**MEASURED TREE: origin/main @ `60831419`**(Phase A 程式在 `a3f723ed` + `9aeed0b2`;`60831419` 只動測試與文件)
**性質:唯讀量測。** 本檔不含任何病人姓名、代號、主訴;所有瀏覽器測試用虛構病例 / 虛構筆記,在本機 `wrangler dev` 的本機 D1 上跑,沒有碰線上病例。
設計依據:`docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md`(`b047ddff`)。核准:Ting 2026-12-02「做 Phase A」。

每一行數字都能用一行指令重現(見各表「重現」欄)。

---

> **更正(2026-12-02 晚上):A5 當時判「通過」是錯的。** 同一張卡在兩台裝置都寫過筆記時,第二台第一次同步會直接蓋掉較舊的那則,沒有備份;
> 雲端鍵不見時本機副本會被清空;舊畫面按儲存會蓋掉別台的字;空間不足時新筆記會消失卻顯示已儲存。線上從 `9aeed0b2` 起就有這個錯。
> 當時的 45 條測試把「較新的贏」當成正確行為,所以全綠。修正與 14 條新情境(換回舊程式會紅)見 PROJECT_LOG 同日條目。
> 線上兩台互看的驗收,等修正部署後再做。

## 1. 結論

| 項 | 程式 | 閘門(CI) | 本機真瀏覽器 | 線上 | 判定 |
|---|---|---|---|---|---|
| A1 穴位卡「我的病例」 | ✅ a3f723ed | ✅ | ✅ 虛構 | ⏳ 待 Ting 看真病例 | **通過(待線上目視)** |
| A2 中藥 / 方劑卡「我的病例」 | ✅ a3f723ed | ✅ | ✅ 虛構 | ⏳ 同上 | **通過(待線上目視)** |
| A3 SOAP 表單存檔自動連結 | ✅ a3f723ed | ✅ | ✅ 虛構 | ⏳ 她下一次存 SOAP 時 | **通過(待線上目視)** |
| A4 寫法正規化第一批 | ✅ a3f723ed | ✅(含負控) | — 純函式,不需要 | ⏳ 未量 | **通過;第二批(權威代碼對照)未做** |
| A5 筆記 / 知識缺口上雲 | ✅ 9aeed0b2 | ✅(含負控) | ✅ 虛構 | ⏳ **兩台裝置互看要 Ting 做** | **通過(待線上兩台驗收)** |
| A6 首頁備份天數 | ✅ 9aeed0b2 | ✅ 驗收時補(本檔同一個 commit) | ✅ 虛構 | ⏳ 待 Ting 看 | **通過(待線上目視)** |
| A7 補就診日期面板 | ✅ a3f723ed | ✅(接線) | ✅ 虛構 | ⏳ 待 Ting 用 | **通過(待線上使用)** |

CI(`60831419`,GitHub Actions run 46852147527):4 個 job 全 success —— change detection 5 步、**no patient data in git 5 步**、
green validators 148 步、defect ratchet 17 步;合計 174 步 success、1 步依規則 skipped、0 失敗。
重現:`curl -s "https://api.github.com/repos/guot-beep/acuting-os/actions/runs?head_sha=60831419…"` → run → `/jobs`。

中間有一次紅:`9aeed0b2` 的 green validators #118 `test-knowledge-gap-logging`(測試從 app.js 抽函式,沒抽到 A5 新名字)。
功能沒壞;`60831419` 修測試並加 7 條雲端情境。原因與新規矩記在 `PROJECT_LOG.md` 與 `docs/AI_TEAM_HANDOFF.md` §9。

## 2. 每一項的閘門與條數

| 項 | 閘門(CI 步驟名) | 條數 | 抓什麼 | 負控 |
|---|---|---|---|---|
| A1 / A2 | `validate-auto-link`(#60)第 32–35 條 | 4 | usedIn 支援穴 / 方 / 藥;穴位卡兩種版型都掛區塊;一律寫「使用紀錄不代表療效」並列出未判定數;中藥卡與方劑卡共用同一個區塊 | — |
| A3 | `validate-auto-link` 第 22–27、31 條 | 7 | 只列新的、套用是併集(原連結還在)、不改其他欄位、冪等;SOAP 表單存檔跑自動連結(存的是連結後那筆) | — |
| A4 | `validate-auto-link` 第 17–21 條 | 5 | 異體字 風巿→GB31;舊名多「俞」膏肓俞→BL43(原名對不到才試);正名照常(肺俞→BL13);別名代碼不猜(M-UE-48);中文服法用語不算藥名 | 換回舊 `auto-link.js` → 新 4 條全紅 |
| A1–A4 共用 | `validate-auto-link` 合計 | **38** | 另含分母合理(361 穴 + 董氏 ≥ 600、方 ≥ 200、藥 ≥ 300)、退役卡不連、歷史方 / 未確認處方不連 | — |
| A5 | `validate-cloud-mirror`(#61) | **45** | 第一次合併、待補才推、非待補=別台刪的、刪除標記、時鐘差不影響判斷、409 重試、雲端壞掉不覆蓋、快取給副本;在 vm 裡跑**真的** `notes.js`;靜態接線(載入順序、雲端鍵前綴、PROTECTED_KEYS、D1 備份腳本) | 7 種故意弄壞 **7/7** 抓到 |
| A5(缺口) | `test-knowledge-gap-logging`(#118) | **28**(原 21 + 雲端 7) | 抽 app.js **真正在跑**的函式:舊缺口合併上雲、兩台共用、次數取大不相加、離線不拋錯且自動補、清空同步 | — |
| A5(伺服器) | `test-clinical-handler` | 35 | PROTECTED_KEYS 的寫入必帶 If-Match、不能 DELETE(既有測試,新鍵沿用同一條規則) | — |
| A6 | `test-home-backup-tile`(驗收時補,進 CI) | **22** | 在 vm 裡跑 app.js **真的** `renderHomeQuickGrid`,時間固定:從沒匯出 / 0 / 3 / 3.5 / 6.9 天不警示、剛好 7.000 / 8 天警示;天數捨去;沒病例不畫;字面寫「這台裝置」(中英);點了呼叫匯出且 preventDefault;匯出後重畫 | 9 種故意弄壞 **9/9** 抓到(門檻改 `>`、改 14、天數改進位 / 四捨五入、門檻用四捨五入、拿掉 preventDefault、拿掉「這台裝置」、沒病例也畫、匯出後不重畫) |
| A7 | `validate-auto-link` 第 36 條 | 1 | 面板只列、只開原本的編輯框,不自己填日期 | — |

重現:`node scripts/validate-auto-link.js`、`node scripts/validate-cloud-mirror.js`、`node scripts/test-knowledge-gap-logging.js`、`node scripts/test-clinical-handler.js`。

## 3. 真瀏覽器驗了什麼(本機 wrangler dev,port 8799,虛構病例 4 筆 / 虛構筆記)

**第一批(a3f723ed)**:表單存檔後穴位 / 方劑 / 中藥連結補上;穴位卡、中藥卡出現「我的病例」並可跳到病例;
「補就診日期」清單列出 → 編輯 → 存檔後從清單消失。

**第二批(9aeed0b2)**:

| 情境 | 結果 |
|---|---|
| 瀏覽器先放一則「舊本機筆記」、清掉同步狀態,重新整理 | 開頁即上雲:D1 revision 1 → 2,出現 `acuting-my-notes-v1`,內容與本機那則一致 |
| 穴位卡寫筆記、按儲存 | 狀態列「已儲存(雲端,手機電腦同一本)」;提示字改成「存在雲端(跟病例同一本、要通行碼),這台裝置留副本」;D1 有這則 |
| 模擬另一台裝置刪掉那則(直接改 D1),這頁再讀 | 這頁也沒有了,本機副本也丟了 —— **沒有復活** |
| 模擬別人剛寫過(revision 前進),這頁存新筆記 | 第一次 409 → 衝突內容備份到 `acuting-my-notes-v1-conflict-backup`(**不是**病例的衝突備份格)→ 自動重試成功 |
| 直接 DELETE 兩個雲端鍵 | 405(不准刪) |
| PUT 不帶 If-Match | 428(先讀再寫) |
| 呼叫兩次記同一個知識缺口 | D1 的 `acuting-knowledge-gaps-v1` 一筆、次數 2 |
| 首頁備份磁貼,上次匯出設成 0 / 3 / 8 天前 | 「今天」/「3 天前」/「8 天前」;只有 8 天那個紅邊紅字 |
| 點備份磁貼 | 呼叫匯出(測試時攔下不真的下載),網址不跳 |

## 4. 沒驗到的(照實列)

1. **線上兩台裝置互看(A5)**:只有 Ting 有通行碼。做法:手機與電腦各開一次網站(兩台舊本機筆記各自合併上雲)→ 在一台卡片寫一則 → 另一台重新整理看得到。**驗收前不能說「手機電腦同一本」已在線上成立。**
2. **線上真病例的 A1 / A2 / A3 / A7 畫面**:本機只有虛構病例。真病例裡穴位寫法多,哪些卡會出現「我的病例」要她目視。
3. **A4 對線上資料的效果沒量**:盤點報告(`b047ddff`)量過「對不到的穴位 103 / 中藥 81(其中 25 個是服法詞)」,那是從她的匯出檔量的;A4 之後的新數字要再拿一次匯出檔才量得到。不拿舊數字推估。
4. ~~A6 沒有專屬閘門~~ → **驗收時已補**:`scripts/test-home-backup-tile.js` 22 條進 CI(見 §2)。驗收當下發現第一版測試抓不到「門檻 `>=` 改成 `>`」—— 測試日期多減了 1 分鐘,剛好 7 天的邊界永遠測不到;改成固定時間後抓得到。紅邊的**顏色**仍只有本機瀏覽器驗過(CSS 不在這支測試範圍)。
5. **知識缺口的入口仍然只有 F12**:A5 讓缺口能上雲、能被 D1 備份腳本帶走,但畫面上還是沒有地方看到清單。要不要做入口屬 Phase B(B1 Clinical Learning Queue)的範圍,不在 Phase A。

## 5. 資料安全面

| 項 | 狀態 | 證據 |
|---|---|---|
| 病人資料不進 git | ✅ | CI job「no patient data in git (DECISIONS D4/D7)」5 步 success;本檔、交接檔、PROJECT_LOG 都只用 SHA、條數與虛構例 |
| 新雲端鍵受保護 | ✅ | `src/clinical-handler.mjs` PROTECTED_KEYS 含 `acuting-my-notes-v1`、`acuting-knowledge-gaps-v1`;本機實測 DELETE 405、缺 If-Match 428 |
| 衝突備份不會蓋掉病例的 | ✅ | 雲端鍵不用 `acuting-clinical-` 前綴(`validate-cloud-mirror` 有一條專門守它,改成病例前綴 → 5 條紅);實測 409 備份落在 `acuting-my-notes-v1-conflict-backup` |
| 雲端那份壞掉不被覆蓋 | ✅ | `validate-cloud-mirror` 兩條 + notes.js 在 vm 裡實跑一條:雲端是壞 JSON 時 setNote 拋錯、雲端位元組不變 |
| 站外備份帶得到新資料 | ✅(程式)/ ⏳(實跑) | `scripts/pull-clinical-from-d1.js` 會另存 `acuting-my-notes-d1-*.json`、`acuting-knowledge-gaps-d1-*.json`;**還沒對線上實跑過**(要她的通行碼環境變數) |
| 「我的病例」不外洩到公開頁 | ✅(設計) | 病例只在通行碼解鎖後載入;`usedIn` 只帶代號、就診序、日期、病例標題、判定,不帶 S/O/A/P 內文;不寫進任何知識卡 JSON(app.js `window.AcuTingCases` 註解,D4/D7) |
| 安全閘門沒被放寬 | ✅ | Phase A 沒改任何既有驗證器的判準;`test-knowledge-gap-logging` 是**加**抽取範圍與情境(21 → 28),原 21 條原樣;ratchet 無退化 |
| UI 凍結聲明 | ✅ | 兩個動到 `js/**` 的 commit 都寫「凍結例外(Ting 2026-12-02 原話「做 Phase A」)」;`validate-ui-freeze` CI 步驟 success |

## 6. 接下來

- **Ting**:§4 第 1–2 點的線上目視(約 5 分鐘)。
- **Claude**:Phase B 等 Ting 核准。
- **SOL**:A4 第二批的權威代碼 / 別名來源;Phase A 交叉驗收可以拿本檔 + 設計報告對。
- **Codex**:`codex/ocean-flow-ui` 已從 `60831419` 開好 worktree,目前零提交;合併前請對 `docs/AI_TEAM_HANDOFF.md` §5 逐檔比對。
