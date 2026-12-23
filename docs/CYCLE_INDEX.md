# 五小時循環:進度索引

> 唯一一份循環進度,每輪只改這張表,不另寫報告。依據:SOL MASTER DISPATCH(2026-12-23,Ting 轉交)。
> 不併 main、不部署、不寫 D1、不碰病例、不核准醫學內容。Production Authorization = NOT_GRANTED。

## 排程

Ting 12/23 核准**五個只跑一次**的本機排程,不會自己延長;跑完由她決定要不要再排。時區 America/Los_Angeles。

| 次 | 時間 | taskId | 結果 |
|---|---|---|---|
| 1 | 12/23 13:35 | `acuting-cycle-1-20261223-1335` | 待跑 |
| 2 | 12/23 18:35 | `acuting-cycle-2-20261223-1835` | 待跑 |
| 3 | 12/23 23:35 | `acuting-cycle-3-20261223-2335` | 待跑 |
| 4 | 12/24 04:35 | `acuting-cycle-4-20261224-0435` | 待跑 |
| 5 | 12/24 09:35 | `acuting-cycle-5-20261224-0935` | 待跑 |

電腦要醒著、Claude app 要開著;app 關著時,下次打開才補跑。

## 各輪

| 輪 | 題目 | 狀態(2026-12-23 早上) | 誰在做 | 下一步 |
|---|---|---|---|---|
| 1 | C8 臨床安全 | 修正稿 `claude/c8-clinical-safety-engine-20261223`;獨立覆核 `claude/c8-independent-review-20261223` @ `71278d51`,發現修正稿不能原樣上 | 等 SOL | SOL 答 Q1–Q5 → 兩份補丁合成一份 → Ting 核准才套 |
| 2 | D40 考綱與入診考 | 別名 23 條已上 main(`d057b88a`) | 沒人占用 | 缺卡清單整理成一包;SWCS、Therapeutics、CNT 對到現有卡,沒來源的標 unresolved |
| 3 | 知識圖譜 | C6、C7 完整性稽核已交(`claude/c6-knowledge-integrity-20261222`、`claude/c7-learning-contract-20261223`) | C6 session 正在做中醫病名卡紅旗 159 張 | 先讀兩份稽核,只補沒查到的;不重做全庫掃描 |
| 4 | 臨床流程 | 診前單、診後匯入已上線 | 沒人占用;畫面歸 Codex | 用虛構病例量「診前到結帳」要點幾下,找出可以少掉的步驟 |
| 5 | 介面與整合 | PR 140 驗收中(`claude/c10-release-readiness-20261223`) | C10 session、Codex | 等它收尾再接英文模式與手機版 |

## 每輪開工先看

1. `git fetch`,看 main、CI、一小時內有推送的分支。那條分支的題目就算有人占用。
2. 5 小時額度用掉 85% 以上就不開新題,只更新這張表。
3. 一輪只做一題,推自己的分支,回來改這張表。
4. 推之前先併最新 `origin/main`。分支落後 main 就會讓 CI 的「可併回 main」那關變紅,跟內容無關。
