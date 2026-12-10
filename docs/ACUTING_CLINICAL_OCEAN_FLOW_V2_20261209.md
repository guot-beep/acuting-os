# AcuTing OS Clinical Intelligence 與 Ocean Flow 2.0

2026-12-09。初始基底 `origin/main` 為 `027b358150baf8e2358a21bc019f29a566c3e825`。`codex/preshift-workspace` 與基底一致。基底比舊 `codex/ocean-flow-ui` 多 8 個提交。先前失敗的 PresShift CI `48340777785` 是舊檢查尋找舊接線位置。修改後的相同發布 SHA 在分支 CI `48341279327` 通過。

分支 `codex/clinical-ocean-flow-v2`，獨立 worktree。送驗前已 rebase 至 `0851949f71f1e07e075134feace88ebe11a2f9dc` 並整合班表一分鐘安全複習、速查安全順序、原記分數與別名去重。程式提交 `f15c4216`（共用摘要、SOAP、匯入）、`b295cdeb`（Phase C1/C3）、`ad86a5ec`（最近用穴置頂、知識／義診／查找）。本機虛構預覽 `http://127.0.0.1:8809/#ws/preshift`。

| 工作區 | 基底 | 本批 |
|---|---|---|
| Cases / Patients / PreShift | 已有共用摘要，警示上方只有數量，用穴在中段 | 警示來源原文與最近針灸直接可見。病例、診前各有「最近用穴」捷徑。快速、臨床、完整三層，同一個資料投影。 |
| SOAP | 同一張表、獨立草稿、前後測；上次用穴只列連結 | Preceptor 跟診與 Bastyr 檢查捷徑。上方保留最近用穴原文且能一鍵跳到本次用穴。義診維持既有入口。 |
| 就診交接 | 現有配對、備份、追加 SOAP 及確認規則 | [共用匯入標準](ACUTING_CLINICAL_IMPORT_STANDARD.md)，既有預覽加核對計數、原始欄位摺疊。 |
| 回顧 | 半年方藥已排除未確認開立 | 顯示排除數。診務回顧明確標示日期範圍和統計母數。 |
| Phase C | C1/C2/C3 資料層 | 6 類篩選、同診／任一條件、場域、2–4 病例對照。C2 用既有場域開合。月誌將候選依現有規則排序，病例可回到已選月份。 |
| 知識與學習 | 已有首頁學習佇列計數、病例連結和病例學習分區 | 沿用入口。搜尋結果分組加標題層級；病症卡的安全與適用範圍先讀，名稱、代碼與來源可展開；證型閱讀入口統一。 |
| 義診 | 既有場次、分級與病例 | 維持分級、處置、反應、轉介可見，有紀錄的反思可展開；手機開病例操作區至少 44 px。 |

## 畫面與實際操作

- [改版前 1440](screenshots/clinical-workspace-20261208/preshift-after-1440.jpg) · [改版前 375](screenshots/clinical-workspace-20261208/preshift-after-375.jpg) · [新版最近用穴 1440](screenshots/clinical-ocean-v2/acupuncture-1440.jpg) · [比較表 1440](screenshots/clinical-ocean-v2/compare-1440.jpg)。另有本機手機取證圖。
- 既有 8 位虛構病例。1440／768／375 下診前摘要皆無頁面橫向溢出。病例與診前各按 1 次「最近用穴」即可把區塊帶到手機可視範圍。
- 能在 0 次展開下看到原記穴位與組別。處置細節 1 次展開。每日日期截止仍分隔歷史與當日，方藥日期獨立選擇。SOAP 的「填本次用穴」1 次操作，焦點到 `pointsUsed`。Bastyr 打開檢查及診斷／安全旗標，跟診打開快捷入口。兩個 SOAP 驗證均取消，沒有儲存。
- `LI4, ST36` 同診查找命中 8 個虛構病例，選 2 筆後顯示 2 個對照欄。375 px 比較表以自身容器橫向移動，頁面沒有溢出。
- 在獨立本機 D1 選了一筆虛構月誌代表病例並從病例返回該月。375 px 建立一場虛構義診並看見新場次，無頁面溢出。開啟診務回顧與病症工作區確認呈現。
- `build-site` 53、54 檔歷史報告以 54 檔基底為準。本批 54 → 55 檔，工具顯示 32.0 MB。變更的 runtime 資產合計約增 13.6 KB 原始位元組。未量冷啟動延遲，也未計時宣稱 30 秒目標已達。

## 測試及未解

- `validate-preshift: 180 PASS / 0 FAIL`、`validate-phase-c: 83 PASS / 0 FAIL`、`validate-exam-render: 74 PASS / 0 FAIL`、`validate-interaction-check: 125 PASS / 0 FAIL`、`validate-auto-link: 55 PASS / 0 FAIL`、`validate-monthly-journal: 51 pass, 0 fail`、`validate-outreach: 63 pass, 0 fail`、`test-keep-typing: 33 PASS / 0 FAIL`、`test-rx-profile: 66 passed, 0 failed`。
- 既有匯入規則、搜尋排名、紅旗接線、D12 資料契約、不帶非處置欄的 carry-forward 和互動檢查通過。棘輪與 PHI 依現有流程。公開截圖使用虛構案例。
- 相同病例混寫在療程或計畫原文而無用穴欄時，需回原始 SOAP 查證。此版不把計畫或隨意提到的穴位視為已施作。獨立 Provider、左右側、針灸 Set、電針配對、完整雙語欄、舌形及舌下、用藥現況與劑量頻率的 schema 仍由 Claude 擬契約。歷史無日期保留在完整紀錄。
- 現有匯入預覽尚未提供逐欄最終寫入差異與批次未連卡比較。病例比較先呈現有紀錄的頻次與原記判定，數值指標的首末及測量部位尚未整合到比較表。未做人工紙本分頁與真正跨裝置瀏覽器測試，未做整站無障礙或全量英文驗收。

## 部署前

1. 確認此分支完整 CI 與病患資料檢查。再 fetch 確認基底，保留期間新進主線的 Claude 工作。
2. Ting 查看虛構預覽，確認手機上最近針灸捷徑、警示原文、SOAP 用穴焦點及來源資料。
3. Ting 核准本次合併後，沿用既有 Cloudflare Worker 交付。比對正式靜態檔案 SHA-256，確認匿名病例入口仍要求驗證。

## TCM First v2 · D39 Phase B

基準為 `618009ed`，改版前比較用獨立分支的 `ef3f8b5e`。三個介面以相同虛構病例比較。瀏覽器測試封鎖所有寫入請求與外站資源。

| 區域 | 改動 |
|---|---|
| 中醫診斷 | 預設顯示原記辨證與日期。病例層病名和當次證型各自標示。學習來源的可能證型、質性判斷與辨證引註另列，支持、反證及缺少資料可直接展開。 |
| 治療思路 | 病歷有寫才顯示原記治則、病機及日期。原記計畫與醫囑可展開。AI 病機與治則歸學習區並顯示來源，保留舊有原文。 |
| 西醫診斷 | 病例診斷與就診連結可直接看。原記 SOAP 評估保留為原文，未記載結構化診斷時給一行說明。 |
| 實際配穴與方藥 | 使用 D39 解析器逐組顯示日期、醫師、明確記載的時間與側別。保留未對應穴位、董氏、阿是、耳穴、跨組同穴及完整原文。方藥獨立按日期選取，保留未確認開立狀態。 |
| 三個工作區 | PreShift 保留安全優先並分開歷史與所選日實際 SOAP。Cases 的完整紀錄直達訪視時間軸，無效日期另列。Patients 預先打開近期相關病例摘要，最近就診只採已到日期且有效的 SOAP。Clinical Learning、My Notes 及原本的編輯與同步流程保留。 |

瀏覽器以 Chromium 驗證 28 項，檢查 1440、1280、768、390、375 px、英語／繁中／雙語標題、鍵盤焦點、精確 SOAP 日期及印出整天八位。正式 SOAP、D1 綱要及資料層變更 0。Playwright 在本機預覽注入 D39 虛構學習資料；Claude 的正式學習讀取介面與匯入往返仍待整合。原有學習佇列與正式紀錄照既有資料層讀取。

本機 `validate-preshift` 185，`validate-acu-sets` 38，`validate-exam-render` 74，`validate-interaction-check` 125，`validate-phase-c` 83，`test-keep-typing` 33，均零失敗。臨床資料契約凍結 35 表／390 欄吻合；defect ratchet 已量測層無回歸，本機缺 `pdftotext`，穴位卡頁碼層未量。程式及交接在 `codex/clinical-ocean-flow-v2`，本批未部署正式站。
