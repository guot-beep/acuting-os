# AI TEAM HANDOFF — Claude · Codex · SOL 共同工作依據

> **這份是「現況表」,不是歷史紀錄。** 每個 AI 開工前讀、收工時改自己那一段,改完跟著自己的 commit 一起推。
> 歷史細節在 `PROJECT_LOG.md`(新的在上)。舊的單向交接檔(`AI_WORK_HANDOFF.md` Claude→SOL、`CODEX_HANDOFF.md`、
> `ANTIGRAVITY_HANDOFF.md`)保留為歷史,不再更新。規則正本仍是 `docs/AI_CONSTITUTION.md` + 各卡片模板;本檔不新增規則。
>
> 建立:2026-12-02(Ting「TEAM UPDATE — Codex Rejoins AcuTing OS」)。**repo 是公開的:本檔不寫病人姓名、代號、主訴或任何可識別資訊。**

---

## 0. 基準

| 項 | 值 | 怎麼重現 |
|---|---|---|
| 正式主線 | GitHub `main`(唯一) | — |
| 本檔建立時的 main | `9aeed0b2`(Phase A 第二批),本檔自己的 commit 在它之上 | `git log origin/main --oneline -3` |
| 最近一次更新 | 2026-12-02 早上(Claude,Phase A 驗收);更新前 main = `60831419`(CI 4 job 全綠) | 同上 |
| 線上 | https://acuting-os.guotingru.workers.dev(Cloudflare Workers,推 main 自動部署) | `curl -s <站>/js/cloud-mirror.js \| grep -c makeMirror` |
| 病例正本 | Cloudflare D1(通行碼保護,只鎖 `/__clinical/*`;知識庫公開) | — |
| CI | GitHub Actions `validate`(push main 觸發) | `curl -s "https://api.github.com/repos/guot-beep/acuting-os/actions/runs?head_sha=<sha>"` |

## 1. 分工(Ting 2026-12-02 定)

```
                  Ting | Clinical Director
                  臨床需求與產品方向、最終決策
                            ↓
   Claude                 Codex                  SOL
   核心架構 · 臨床功能      洋流美學 · UI/UX        醫學研究 · 策略與驗收
                            ↓
        GitHub · docs/AI_TEAM_HANDOFF.md(本檔)
        共同進度、任務、架構與交接紀錄
                            ↓
        AcuTing OS — Ocean Flow · Clinical Intelligence
```

| 誰 | 負責 | 不碰 |
|---|---|---|
| **Ting** | 臨床需求、產品方向、美感選擇、最終決策、按 confirm() | — |
| **Claude** | 核心系統架構、臨床資料整合、功能整合、Phase A 收尾與驗收、Phase B/C(經 Ting 核准後) | **不做大規模 UI 美學改版**(Ocean Flow 歸 Codex);必要的臨床功能介面照常維護,但動到 §5 共同檔案要在本檔 §5 記一行 |
| **Codex** | Ocean Flow UI/UX:視覺、排版、資訊架構、導覽、響應式、操作效率(三批,見 §3) | 臨床資料結構、醫學內容、D1 schema / `src/**` 儲存邏輯、安全規則與閘門、病人識別規則、`js/clinical-*.js`、`js/cloud-mirror.js`、validators 的判準 |
| **SOL** | 醫學研究、成效量表、辨證 illness scripts、clinical reasoning、能力評估框架、穴位別名與代碼來源研究、產品策略、UI/UX 獨立審查、Claude 與 Codex 交叉驗收、派工規劃 | 不直接推 main |

## 2. 分支 / worktree

| 誰 | 分支 | 位置 | 落地方式 |
|---|---|---|---|
| Claude(本輪) | `claude/phase-a` | 獨立 worktree(session scratchpad 下的 `wt2`) | 驗證後 `git push origin HEAD:main`(Ting 11/20:「一律更新在網路上」) |
| Codex | `codex/ocean-flow-ui`(**已指派;2026-12-02 本檔建立時 origin 上還沒有這支**) | 自己的 worktree,從最新 `origin/main` 開 | 合併前 rebase 到最新 main、對 §5 逐檔比對、跑全套驗證器、附 Before/After 截圖,交 SOL 驗收、Ting 看過再進 main |
| 主 worktree | `C:\Projects\acupuncture-point-app` 目前停在 `codex/pattern-v2`(有別的 session 的未提交檔) | 多個 session 共用 | **不要在這裡 checkout main / stash / reset**;用自己的 worktree |

## 3. 任務狀態

### 已完成(main 上,CI 綠或待確認見 §7)

| 項 | 內容 | commit |
|---|---|---|
| 盤點 | Clinical Learning OS 唯讀盤點與設計報告 | `b047ddff` |
| A1 | 穴位卡「我的病例」反向連結(哪些病例、幾診、成效標記統計,註明「使用紀錄不代表療效」) | `a3f723ed` |
| A2 | 中藥卡「我的病例與筆記」反向連結;方劑卡共用同一個函式 | `a3f723ed` |
| A3 | SOAP 表單存檔時自動補穴位 / 中藥連結(只加不刪、唯一對得上才連) | `a3f723ed` |
| A4 | 寫法正規化第一批:異體字(巿→市)、去「俞」、只取中文名、服法詞(tid/每次/溫水…)不當藥名 | `a3f723ed` |
| A7 | 「補就診日期」面板(列出沒有就診日期的 SOAP,一鍵開編輯器) | `a3f723ed` |
| A6 | 首頁「備份(這台裝置)」磁貼:上次匯出幾天前,≥7 天紅邊;按了即匯出。只算這個瀏覽器的匯出,字面講明 | `9aeed0b2` |
| A5 | 「我的臨床筆記」+「知識缺口」改存病例同一本雲端,本機留副本(`js/cloud-mirror.js`):第一次接上=合併、別台刪的不復活、雲端沒接上不丟字、409 重試、雲端壞掉不覆蓋;雲端鍵 `acuting-my-notes-v1` / `acuting-knowledge-gaps-v1` 進 PROTECTED_KEYS 與 D1 備份腳本 | `9aeed0b2` |

### 進行中

| 項 | 誰 | 狀態 |
|---|---|---|
| Phase A 資料完整性與安全驗收 | Claude | **紀錄已寫**:`docs/audits/PHASE_A_ACCEPTANCE_2026-12-02.md`(A1–A7 每項閘門、條數、瀏覽器驗了什麼、沒驗到什麼、安全面);驗收中補了 A6 的閘門 `test-home-backup-tile`(22 條)。剩線上目視(§7)要 Ting |
| Ocean Flow 第一批(Dashboard、全站導覽、病例詳情、SOAP Editor、Pre-shift) | Codex | 2026-12-02 早上掃描:本機已有 `codex/ocean-flow-ui` worktree(`~/.codex/worktrees/ocean-flow-ui`),從 `60831419` 開出,**零提交、零未提交改動**;origin 上還沒有這支 |

### 尚未開始

| 項 | 誰 | 前提 |
|---|---|---|
| A4 第二批:權威穴位代碼 / 別名對照 | SOL 研究 → Claude 實作 | SOL 交對照來源 |
| Phase B:B1 Clinical Learning Queue、B2 治療前後配對成效、B3 重要病例深入研究框架 | Claude | **Ting 核准**(目前只核准到 Phase A) |
| Phase C:C1 進階檢索與比較、C2 依看診場域的 SOAP 模式、C3 月誌與代表病例關聯 | Claude | **Ting 核准** |
| Ocean Flow 第二批(知識卡、搜尋、閱讀)、第三批(Outreach、月誌、Practice Audit、手機平板) | Codex | 第一批驗收後 |

## 4. 禁止修改範圍(所有 AI)

- 不把真實病人資料(姓名、代號、主訴、出生年月)寫進 git、測試、log;測試一律虛構病例。
- 不改 D1 schema、`src/**` 的儲存 / 認證邏輯、PROTECTED_KEYS 的保護強度、通行碼流程,除非任務明寫且 Ting 核准。
- 不降低任何 validator、ratchet、UI 凍結閘門的要求來解 merge conflict 或讓 CI 變綠。
- 不用整份舊檔覆蓋新版檔(app.js / knowledge.js 被這樣洗掉過);衝突逐段裁定。
- 不把 AI 推測寫成病歷事實;不替 Ting 標 ❤️/★/🌙 或顯示代號。
- 動 `js/**` 的 commit 訊息要寫「修 bug / 修正 / 凍結例外(Ting 日期 原話「…」)」,否則 `validate-ui-freeze` 擋。

## 5. 共同修改檔案(Claude ↔ Codex 撞車風險)

Codex 合併前請對下列檔案跑 `git log <你的分支基底>..origin/main -- <檔>`,把 Claude 新增的區塊保留下來。

| 檔 | Claude 近期加的東西(不要被 UI 改版吃掉) |
|---|---|
| `app.js` | 首頁 `renderHomeQuickGrid`:「今天」格(問 `AcuTingPreshiftUI.todaySummary`)、「備份(這台裝置)」格(`data-home-backup`,點了呼叫 `exportClinicalCases`)、「我的筆記」格的雲端字樣;病例頁 `renderCaseKeyCard`、跳轉列、`case-tag-bar` / `case-analysis` 摺疊;`window.AcuTingCases.usedIn` / `useSectionHtml`;`renderMissingDatePanel`;`autoLinkIndexes` 與 SOAP 存檔自動連結;知識缺口雲端同步(`getKnowledgeGapMirror`,宣告在檔頭 TDZ 區) |
| `index.html` | `js/cloud-mirror.js` 必須在 `js/notes.js` 與 `app.js` 之前;`js/preshift.js`、`js/auto-link.js` 在 `app.js` 前,`js/preshift-ui.js` 最後;病例「更多」選單的 `missingDateBtn`、`autoLinkBtn` 與對應面板 |
| `styles.css` | 「水」主題 tokens(`--ink` `--accent` `--nav-bg`…);`.home-tile--today` `.home-tile--backup.home-tile--warn`;`.case-key*`、`.ps-*`;安全色 `--warn` 只留給安全訊息 |
| `js/knowledge.js` | 方劑卡病例區委派給 `AcuTingCases.useSectionHtml("formula", …, { bare: true })`;中藥卡分頁「我的病例與筆記」 |
| `js/preshift-ui.js` | 「寫今天 SOAP」「打開病例」按鈕、草稿摺疊、`todaySummary` 匯出 |
| `js/notes.js` | 存檔訊息依存放模式(雲端 / 只在這台)寫;雲端模式不出「只存在這個來源」橫幅 —— **文字可以改,判斷不要改** |
| `js/router.js` `js/outreach-ui.js` `js/monthly-journal-ui.js` | Phase A 沒動 |

## 6. 待查證(給 SOL / Ting)

- A4 第二批:穴位別名與權威代碼對照的來源(SOL)。
- 12/04 那批交接匯入裡有 6 項臨床細節待 Ting 確認(出生年、診斷代碼與檢查是否一致、劑量寫法、方劑二選一、舊編號格式)。**細節含病人資訊,只在 Claude session 裡列給 Ting,不寫進 repo。**
- 線上 D1 的知識缺口清單目前是空的(缺口以前只存在各台瀏覽器);各台裝置第一次開新版時才會合併上來。

## 7. 待驗收

| 項 | 驗收方式 | 誰 |
|---|---|---|
| A5 筆記上雲(線上) | Ting 在手機與電腦各開一次網站 → 卡片上的「我的臨床筆記」提示寫「存在雲端」→ 在一台寫一則、另一台重新整理看得到 | Ting(Claude 陪同) |
| A6 備份磁貼(線上) | 首頁看得到「備份(這台裝置)」;按一下會下載病例匯出檔 | Ting |
| `60831419` CI | ✅ 4 job 全綠(174 步 success、1 步依規則 skipped),#61 雲端同步、#118 知識缺口都過 | Claude(已確認) |
| `9aeed0b2` CI | **紅一步**(已由 `60831419` 修好):green validators 第 118 步 `test-knowledge-gap-logging` —— 這支測試從 app.js 抽函式出來跑,沒抽到 A5 新加的 `knowledgeGapKeyOf`(ReferenceError)。功能本身沒壞(線上已部署、本機真瀏覽器驗過),是測試的抽取範圍沒跟上。修正:測試多抽三段 + 加 7 條雲端情境(21 → 28 條),跟本檔同一個 commit 推;推前在本機把整個 green job 全跑一遍 | Claude |
| Phase A 全批 | SOL 交叉驗收(對照 `docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md`) | SOL |

## 8. 最新測試結果(Claude,2026-12-02)

**早上更新**:`60831419` main CI 全綠;新增 `test-home-backup-tile` 22/22(9 種故意弄壞 9/9 抓到);`test-knowledge-gap-logging` 28/28。

**凌晨(`claude/phase-a` @ `9aeed0b2`)**:

`validate-cloud-mirror` 45/45(7 種故意弄壞 7/7 抓到)· `validate-preshift` 143/143 · `validate-auto-link` 38/38 ·
`validate-case-search` PASS · `validate-boot-order` PASS · `test-clinical-handler` 35 · `test-clinical-kv-core` 30 ·
`test-d1-deploy-gate` 32 · `validate-monthly-journal` 51 · `validate-outreach` 63 · render / PHI 類 4 支 PASS ·
`FREEZE_BASE=origin/main validate-ui-freeze` PASS · `check-validation-ratchet` 無退化。
本機 wrangler dev + 真瀏覽器(虛構筆記):舊本機筆記開頁即上雲、卡片存檔寫進 D1、別台刪除不復活、409 自動重試成功、
DELETE 回 405、沒帶 If-Match 回 428、首頁備份格 0/3/8 天三態正確。

## 9. 下一個接手者注意

1. 開工先 `git fetch --all --prune`,看 `git log <你上次的 sha>..origin/main`,別人可能剛推過同一個檔。
1. **推 main 前把 `validate.yml` 的 green validators job 整個在本機跑一遍**,不要只挑「看起來相關」的幾支 ——
   有些測試是從 `app.js` 抽函式出來跑的(例如 `test-knowledge-gap-logging`),你在函式裡多引用一個新名字它就紅
   (2026-12-02 `9aeed0b2` 就是這樣紅的)。做法:把 yml 裡該 job 的每一行 `run: node scripts/…` 依序執行,全部 exit 0 才推。
2. 線上 `main` 隨時被推:數字一律標 `MEASURED TREE: <branch> @ <sha>`。
3. 本機 e2e 用 `wrangler dev --config <e2e 設定> --persist-to <短路徑>`;wrangler 會鎖 `dist/`,重建前先停;瀏覽器加 `?v=N` 破快取。
4. app 裡的原生 `confirm()` 自動化點不到,要 Ting 自己按。
5. Ting 給病例+時間時,要另外產「日期 + HH:MM 代號」的診前排程給她貼上。
6. 回覆 Ting 一律繁體中文。
