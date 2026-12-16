# Knowledge Architecture V3｜症狀與比較試行

2026-12-16 · `codex/knowledge-v3` · 基準 `f81dfd8f` · 介面 `4095843a`、`afc31106`

## 從哪裡開始

- [症狀](https://acuting-os.guotingru.workers.dev/#ws/symptom)　輸入「頭痛」或 Cephalalgia，先讀安全區，再開問診、辨證。按證型名稱可讀原卡。開「定位分類」會列出所屬分類，再點其中一項可定位左側或手機分類樹。
- [鑑別](https://acuting-os.guotingru.workers.dev/#ws/comparison)　搜尋失眠，先讀原表主症，再用 A、B 選單換成肺氣虛與肺陰虛。先口述差異，再核對來源卡、舌脈、病機、治則、方穴。原表仍保留所有欄。換成自選組合時，原表不隨之改寫。
- 關聯地圖從一個節點出發。點類別過濾，按分支換中心，按中心名稱進原卡或查看該節點資料。用「上一節點」回到原路徑。例：頭痛 → 證型 → 肝陽上亢 → 方劑 → 中藥。另一條路可從 sym.weakness 經 cond.acute_ischemic_stroke 到 exam.babinski_sign 查看來源與限制。每條邊列出來源 ID 和欄位。這些為資料關係，不能推論個案診斷或療效。
- 跟診可用症狀原話查問診與紅旗，課後循同一條路徑對照證型。病例頁、正式 SOAP、Learning Layer 與匯入閘門原封保留。

## 檢查發現及處理

原先症狀、鑑別兩區一次畫出全部內容。原有雙語配對與安全審查已有資料，紅旗落在長問診和鑑別之後。多個證型連結只是靜態文字。鑑別表的欄位有 9 張表至少填了一格，未填的格子不可自行生成。此次沿用原表、淡色引用與 Claude 的配對判斷，增加單卡閱讀、分類、直接引用與兩欄對讀。病例與課後學習均未引入新的寫入點。

| 工作 | 原路徑 | 新路徑 |
| --- | --- | --- |
| 375 × 900 讀到頭痛紅旗區起點 | 頂端距 3,241 px | 660 px，少 2,581 px，約少 2.9 個視窗高度 |
| 症狀鑑別到證型卡 | 靜態文字，需另開搜尋、輸入、選結果 | 展開辨證、點名稱，按相同計數少 1 步，省去再次輸入 |
| 比較兩張指定證型卡 | 需往返查閱，沒有任選雙欄 | 從證型比較表各選 A、B 一次，原表另外保留 |
| 看完整問診或原表 | 展開於長頁 | 多一次展開，換取安全提示與核心摘要先出現 |
| 病例、學習佇列、考試進度 | 既有入口 | 本批未改動，操作步數無變化 |

步數把一次點擊、一次完整輸入或一次選單選擇各計為一步，滾動距離另計。未對使用者整體工作時間作推算。

## 重現與界線

- 執行 `node scripts/validate-knowledge-explorer.js` 檢查 124/124 症狀、43/43 鑑別（11 證型、32 方劑）及 6,145 對直接關係。分類與卡片分離，同一卡片可跨類，不複製 canonical 記錄。只存分頁內的選卡 ID、展開維度、組別及比較選擇。搜尋詞不寫入儲存。
- `node scripts/build-data.js` 之後 `git diff origin/main -- data` 無差異。另跑 build-site、validate-symptom-standard、validate-comparison-standard、validate-lazy-grid-wiring、validate-interactions、validate-content-junk。內容檢查有主線原有提醒。
- Chromium 以合成資料隔離所有臨床請求。逐卡檢查 124 張安全區、雙語紅旗及 43 張原表格數。30 項主流程、5 項首頁和返回、12 項檢查卡與缺口檢查通過。1440、1280、768、390、375 px 兩頁均無文件橫向溢出，原始寬表仍可在表內水平捲動。
- 1440 px 症狀頁 DOM 11,955 → 469，鑑別頁 3,025 → 640。375 px 鑑別頁寬 535 → 375。1440 px 從已載入首頁換頁至首卡可見，症狀約 2,145 → 563 ms，鑑別約 794 → 443 ms。為隔離環境單次樣本，扣除測試固定等待時間，包含自動化成本，不能等同線上載入速度。
- 另以瀏覽器抽查 Conditions、Pharmacology、Learning、PreShift、Cases、Patients 的入口。Conditions 仍有約 35,860 個元素，應獨立處理。Board App 既有入口留用，尚未進行跨應用進度整合。Package 06 待 Claude 審核，未標作正式考綱。
- 兩張卡未有可用直接關聯，分別是 `sym.facial_redness` 與 `sym.lumbar_soreness`。未解析引用為 `formula.shi_wei_san`、`formula.chen_xiang_san`、`formula.bi_xie_fen_qing_yin`、`formula.wu_bi_shan_yao_wan`、`herb.qing_mu_xiang`。保留缺口，勿改成近似名稱。
- 氣血津液依既有辨證體系與病機閱讀。共同症狀只列同字主症，另列兩個證型同時出現的症狀鑑別。沒有獨立的矛盾與逐項氣血津液標記，保留原表和來源，不自動下結論。外部資料審核與臨床判斷仍由原負責人處理。
