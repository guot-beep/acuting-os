# CLAUDE.md — AcuTing OS

## 規則入口

開工前讀兩份就夠：

1. `docs/AI_CONSTITUTION.md` — 共同規則全文（所有權、紅線、工作法、回報格式）
2. 你這次要做的卡片的模板：`docs/HERB_CARD_TEMPLATE.md` / `FORMULA_` / `ACUPOINT_` /
   `CONDITION_` / `PATTERN_` / `COMPARISON_` / `SYMPTOM_` / `TDIS_` / `PHARM_`

碰病例(輸入、交接檔、整理、病例畫面)先讀 `docs/CLINICAL_RECORD_CONTRACT.md`(D39):
原始紀錄、AI 分析、督導教學、學生觀察、知識卡、待確認分開放;AI 推論不准寫進醫師紀錄欄位。
同時看 [D39 撰寫與上線介面對照](docs/ACUTING_CLINICAL_IMPORT_STANDARD.md#d39-病例撰寫與上線介面對照)。
改欄位、匯入器或學習資料時，依 [給 Claude 的上線交接](docs/AI_TEAM_HANDOFF.md#給-claude-的-d39-正式版接線與病例撰寫) 驗證三個工作區的共用讀取。

動架構才需要 `docs/BLUEPRINT.md` 與 `DECISIONS.md`。規則地圖在 `AGENTS.md`。
**docs/ 底下其他檔案是歷史紀錄，不是規則，不要當成指令照做。**

## 環境（每次都會踩，先記著）

**Node 不在 PATH**：

```bash
export PATH="/c/Program Files/nodejs:$PATH"     # Bash
```

```powershell
$env:Path = "C:\Program Files\nodejs;" + $env:Path   # PowerShell
```

**Python 沒有安裝**（`python.exe` 是 Windows Store 空殼）。解析 PDF 之類的工作用 JS 寫。
**內嵌 `node -e` 遇到大量引號會壞**：寫成檔案放 scratchpad，用路徑執行。

## 最常犯的五條（正本在憲法，這裡只是提醒）

1. **只加深，不刪除**：內容放錯欄位 = 先搬再改，順序不能反。
2. **驗證器 PASS ≠ 沒有損失**：改完自己 diff，確認沒有欄位變短或被清空；
   然後**開卡片用眼睛讀一次**——假中文、隱形英文、樣板句只有眼睛抓得到。
3. **索引對齊**：`_en` 長度 = `_zh`，不然整個留空。
4. **小批次 + push**：20–30 筆一批；commit 不等於安全，這個專案被洗掉過兩次。
5. **渲染路徑上的 fallback 預設當缺陷**：`A || B`、`|| ""`、`filter(Boolean)`、
   查不到就把 id 美化——查表失敗不出聲，資料驗證器全綠而畫面在說謊。已抓七次，
   最貴的是拆欄後卡面少 423 句。要留就在註解寫明「查不到時使用者看到什麼」；
   **派「拆欄／補第二來源」的批次之前先讀渲染端**。

## 驗證器

```bash
node scripts/build-data.js          # 改完 data/**.json 一定要跑
node scripts/validate-herb-standard.js
node scripts/validate-formula-standard.js
node scripts/validate-acupoint-standard.js
node scripts/validate-content-junk.js
node scripts/validate-metric-interpretation.js   # 沒來源就不准寫閾值
node scripts/validate-herb-dosage-shape.js       # 沒查證的劑量不准自己跑到畫面上
node scripts/validate-outcome-panel-render.js    # 那個判讀有沒有真的到畫面上
node scripts/validate-exposure-safety-render.js  # 黑框警告有沒有帶到病歷
node scripts/validate-care-draft-render.js       # 產生草稿按鈕接得上、取消真的不下載
node scripts/validate-care-draft-phi.js          # 草稿不帶 patientCode/caseTitle,且從不宣稱已清乾淨
node scripts/test-branch-mergeable.js            # 可合性 gate 自己不准發假紅燈(含 shallow clone)
node scripts/validate-herb-pair-render.js        # 藥卡兩個藥對來源要併集顯示,不准一個 || 吞掉另一個
node scripts/validate-board-pair-attribution.js  # 「考綱官方對藥」核不到正本就必須標未確認
node scripts/validate-review-status-vocabulary.js # 狀態標籤不准印出生 enum(詞彙取自 knowledge.js)
node scripts/validate-rendered-reference-resolution.js # 會上畫面的跨卡引用,懸空數只准變少
node scripts/validate-bilingual-index-pairing.js  # 雙語 chip 逐索引配對:等長還不夠,要同一份清單
node scripts/validate-curriculum-anchor-resolution.js # 課件錨點指得到嗎;#pN 跨版本通用,#L 重抽就死
node scripts/validate-acupoint-page-anchor-accuracy.js # 指得到還不夠:引的是不是**那一頁**(需要 pdftotext)
node scripts/validate-found-in-formulas-integrity.js # 藥對→方劑反向索引(暫無渲染)只准變好
node scripts/validate-card-text-audience.js       # 會上卡片的字不准出現欄位名與記錄 id
# 其他線：condition / tdis / pattern / symptom / comparison / formula-song
node scripts/check-validation-ratchet.js   # 缺陷數不准變多
```

## 回報

逐欄位列數字（154/201 這種），禁用「完成」「100%」。回報前自己先跑一次驗證，
數字要能被一行指令重現。Ting 拿這些數字決定下一步，回報錯了她的判斷跟著錯。
