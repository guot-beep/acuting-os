# C10 上線準備:PR #140 學習中心整合(2026-12-23)

Production Authorization = NOT_GRANTED。沒有併 main、沒有部署、沒有改任何人的分支、沒有碰病例或 D1。

## 結案(2026-12-25)

學習中心已於 2026-12-23 上線(main `bcbc98e0`,Ting 核准),PR #140 已併。以下各節是上線前的紀錄,不再是待辦。

- main `a6ad0b91` 複驗:十項驗收 PASS 46、FAIL 0、INFO 2;校內 17 類中英都看得到(P11 已上線)。
- 正式站未登入點擊(桌機、手機):入口、側選單、GV1/CV14/SI14「來源衝突」都過,寫入 0 次。
- 上線前後全卡比對(`290f89e5` → `bcbc98e0`):2,427 張,雙語安全文字消失 0;英文模式 15 句中文換成英文,逐張確認有印。
- D41 架構已由 Ting 核准(12/24);正式開放給病人仍是 NOT_GRANTED。
- 仍 NOT_TESTED:登入後的正式站、實體手機、實體列印、Board Prep 登入後的頁面。

## 建議

| 對象 | 建議 | 理由 |
|---|---|---|
| PR #140 現在的 HEAD `13f36298` | **NO-GO** | 與 main 衝突,也少了 C5 的後續修正(`24ba3b43`)與 12/23 的安全修正 |
| `claude/study-hub-entry-20261223` `82cb3d09`(C5 `ca5e18fc` + main `db27c59a` + 學習中心入口) | **CONDITIONAL GO** | 程式零衝突;條件見下 |

條件:(1) Codex 照下面的步驟更新 PR #140;(2) 該 SHA 的 CI 綠;(3) Ting 同意上線。學習中心入口已裁定(12/23「改指學習中心」)。

## 衝突:只有日誌,沒有程式

- PR #140 對 main:只有 `PROJECT_LOG.md` 衝突,`app.js` 可自動合併。
- C5 的程式已包含 PR #140 的全部功能。PR #140 多出的 2 個 commit 只動日誌、交接檔與 2 支測試。
- C5 沒有動 `data/`、`src/`、`js/avs.js`、`js/clinical-store.js`、CI 設定。針刺守門 5 個函式與它併入的 main(`cc267d8e`)逐字相同。

## Codex 要做的(已在本機演練)

```
git switch codex/learning-hub
git merge origin/claude/study-hub-entry-20261223
#   PROJECT_LOG.md、docs/AI_TEAM_HANDOFF.md:兩邊都留
#   scripts/validate-preshift-return-ui.js:用併進來的版本
git merge origin/main
#   main 若又前進才有內容;PROJECT_LOG.md 兩邊都留
```

這條分支已含 C5 全部內容與 main 到 `db27c59a` 的安全修正,只多改 `index.html:31` 一個連結(`1971bec4`)。
核對:第一次合併後,`git diff 82cb3d09 -- . ':!PROJECT_LOG.md' ':!docs/AI_TEAM_HANDOFF.md'` 應該是空的。

1. **P09 還沒提交的修改不要混進這次合併。**
2. **兩個 P09 工作樹在改同樣的檔**:`codex/p09-language-consistency`(基準 `13f36298`,沒有 12/23 的安全修正)與 `codex/p09-display-followup`(基準 `ca5e18fc`)都改了 `js/knowledge.js`、`js/learning-queue-ui.js`、`js/monthly-journal-ui.js`。請留一條,建議留後者。
3. 6 支瀏覽器測試沒有接進 CI,CI 綠不代表畫面驗過。

## 十項驗收(`82cb3d09`)

`node scripts/uat-release-readiness.js <工作樹>`:PASS 44、FAIL 0、INFO 3。

| # | 項目 | 結果 |
|---|---|---|
| 1 | 學習中心唯一入口 | 過:頂部「學習」開學習中心(中英、375/1280px),側選單「學習佇列」照舊;改連結之前的版本同一項 7 條失敗 |
| 2 | 國考與入診考分類 | 部分:兩區分開,但入診考只是外連 Board Prep;17 類校內範圍畫面上 0 類(屬 P11) |
| 3 | 考綱篩選 | 中藥 305/305、方劑 181/181 與正本一致;穴位只有學習中心的 ACPL 附錄 28 條(27 條可直達),穴位頁沒有篩選(屬 P11) |
| 4 | 理學檢查卡 | 50/50 逐張開過,中英文都有安全與轉診說明 |
| 5 | 搜尋與返回 | 過;首頁搜尋開的卡要按 2 次 Esc(`app.js:1288`,main 也一樣) |
| 6 | 診前閱讀與查穴返回 | 位移 0px,閱讀狀態保留,虛構病例不變,寫入 0 次 |
| 7 | 中英切換 | 過 |
| 8 | 手機與桌面 | 375/768/1280 無橫向溢出 |
| 9 | 安全警告 | 28/28 穴危險句中英都印;7/7 穴針法矛盾有攔(含 CV14),印出的針法文字與 main `db27c59a` 相同;病症紅旗 511/511 |
| 10 | R4 未開啟 | 過;D41 仍是 PROPOSED |

以下兩段是在 C5 + main `44c442cf` 上量的,`82cb3d09` 沒有重跑全卡比對;它的完整 CI 看 GitHub run 51384684205。

全卡比對 `node scripts/compare-card-text.js <main> <候選>`:2,427 張卡,雙語模式安全文字消失 0 句。英文模式 15 句中文換成英文,已逐張確認。

CI 步驟 177/177 通過(其中 `test-ui-freeze-gate.js` 要在沒有 `FREEZE_BASE` 的環境跑,與 CI 相同)。產生檔重建後沒有差異。Codex 的 6 支瀏覽器測試在 `ca5e18fc` 與 `1971bec4`(併 `db27c59a` 之前)全過。

**NOT_TESTED**:正式站登入與 D1、實體手機、實體列印、正式站速度、Board Prep 登入後的頁面。

## Ting 要裁的

1. ~~學習中心放哪裡~~:已裁定,頂部「學習」改指 `#ws/study`,側選單保留「學習佇列」。
2. **能不能上線。** 條件都滿足之後再問。
3. Public EN 模式要不要隱藏病例數(Codex 提出,見它的 C5 交接)。

## 已知風險(不是這次造成的)

- main 的診後摘要安全旗標:C8 的 181 條虛構案例裡「該提醒卻安靜」是 38 條(原本 5)。Ting 已知情並准先上線,修正稿等 SOL 審。

## 上線前後

1. 併到 main 前重抓 `origin/main`;SHA 變了就重跑兩支腳本。推 main 會自動部署,所以分支 CI 要先綠。
2. 回滾基準:併入前的 main(寫這行時是 `db27c59a`)。這次只有前端,沒有資料或 D1 結構變更,`git revert -m 1 <merge>` 即可。
3. 上線後開正式站看:學習中心、GV1、CV14 與 SI14 的「來源衝突」、診前單查穴返回。
