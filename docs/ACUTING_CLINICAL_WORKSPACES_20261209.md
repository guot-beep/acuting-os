# Ocean Flow 病例工作區與 PreShift 驗收

- 分支 `codex/preshift-workspace`。起始主線 `342040855c8ab4d594dba4407bf102269ebd4259`。
- 以本機 D1 的 8 個虛構病例驗證，8 筆排程中有 3 筆同為 16:00。附圖含測試環境的既有網址／備份提醒。

| 工作區 | 桌面 1440 | 手機 375 |
|---|---|---|
| 診前單 | [改版前](screenshots/clinical-workspace-20261208/preshift-before-1440.jpg) · [改版後](screenshots/clinical-workspace-20261208/preshift-after-1440.jpg) | [改版前](screenshots/clinical-workspace-20261208/preshift-before-375.jpg) · [改版後](screenshots/clinical-workspace-20261208/preshift-after-375.jpg) |
| 病例 | [改版前](screenshots/clinical-workspace-20261208/cases-before-1440.jpg) · [改版後](screenshots/clinical-workspace-20261208/cases-after-1440.jpg) | [改版前](screenshots/clinical-workspace-20261208/cases-before-375.jpg) · [改版後](screenshots/clinical-workspace-20261208/cases-after-375.jpg) |

[PreShift 768px](screenshots/clinical-workspace-20261208/preshift-after-768.jpg) · [SOAP 時間軸](screenshots/clinical-workspace-20261208/cases-history-1440.jpg)

## UI 與操作

- 病例總覽、歷史 SOAP、臨床學習及心得四區。時間軸由新到舊，展開後保留編輯、結帳、臨床資料與完整原文。病例的用藥交互檢查帶處方來源日期。
- PreShift 從 8 份可見病例摘要縮為班表與 1 份可見摘要。桌面左列，手機選單與上一位／下一位。排程預覽遇到同一代號有多個病例時留待選擇，顯示重複列。今日才可從 PreShift 新建 SOAP，歷史日期可開同日已存的 SOAP。
- `clinical-brief-ui.js` 共用於病例、診前及病人頁各病例摘要。既有用藥與安全規則帶來源呈現。日期取值依就診日，針灸、中藥獨立辨識最近的原記欄位。當日 SOAP 與診前資料分開。歷史診前仍可查看病例層目前欄位，畫面明確標示來源為目前病例。
- 英文＋繁中標題。PreShift 可切標題語言，原文照顯示。無有效日期的 SOAP 從有日期摘要排除，仍可在歷程查看。保留數值 0、原記單位及整段穴位原文。

## Claude 資料格式清單

| 欄位 | 已用的來源 | 待核對及整理 |
|---|---|---|
| 就診與身份 | `visitDate`、既有顯示代號與永久 ID | 可回查來源再補有效日期；PTM 與同一人多病例需人工確認 |
| Provider | `referralOrSupervisorQuestion` 既有明示前綴 | Provider、轉介事項與督導問題日後分欄 |
| 診斷及學習 | `westernConditions`、`tcmPatterns`、`differentialConsidered` | 來源與確認狀態尚不齊全；分開醫師診斷、學生推理、AI 假設 |
| 雙語原文 | SOAP 與病例現有文字 | 缺核對過的英文／繁中對照欄位；混合語句保留原文 |
| 針灸 | `pointsUsed`、`acupointLinks`、處置欄位 | Set、順序、左右側、單組留針、電針配對需原始治療紀錄確認 |
| 方藥 | `formulaHerbs`, `formulaLinks`, `herbLinks`, 既有未開立判準 | 處方是否開立、實際單位、劑量頻次與用藥狀態需具名來源 |
| 進度與問診 | 排程 `done`、原記追蹤事項及既有提示 | `done` 只有原本勾選意思；準備、到診、逐題問答需獨立契約才可保存 |

## 驗證

- Chromium 1440 / 1280 / 768 / 390 / 375，病例與診前單無文件水平溢出。三筆同時段各可選，維持一位顯示。驗證標題切英文後仍保留原文、歷史日期停用新增、同日 SOAP 編輯、排程預覽／套用與今日新 SOAP 正確日期。兩次 SOAP 皆取消編輯；測試在本機只寫排程。
- `validate-preshift: 156 PASS / 0 FAIL`；`validate-interaction-check: 125 PASS / 0 FAIL`；`validate-auto-link: 55 PASS / 0 FAIL`；`validate-prepost: 43 PASS / 0 FAIL`；`test-prepost-ui: 13 passed`；`validate-interactions` 無失敗。
- `build-data`、`build-site`、D1 deploy gate、content-junk、差異檢查通過。棘輪無退步，本機缺 `pdftotext` 因而未量穴位 PDF 錨點。列印展開／復原接線由驗證器覆蓋，完整紙本版面未做人工驗收。
