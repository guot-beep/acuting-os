---
name: acuting-intake
description: 撿 AcuTing OS 的新交付並驗收:列出還沒併進 main 的 claude/ codex/ antigravity/ 分支,逐條判「可落地 / 退回 + 修正單 / 需 Ting 裁定」,最後給 Ting 一份 ≤15 行的中英精簡日報。用在巡檢、「有新東西嗎」「誰推了什麼」「今天要我做什麼」。只讀;落地要 Ting 另外說「落地」。
---

# AcuTing intake(交付驗收)

目標只有一個:**Ting 不用自己去看誰推了什麼**。她只讀最後那份日報,回「落地 <分支>」或不回。

## 規矩

- 全程唯讀。子代理有守門 hook;主 session 在這個 skill 裡也**不 commit、不 push、不改 handoff**。
- 不碰病例、D1、病人資料、`Downloads`。
- 不核准醫學安全內容(劑量、毒性、孕期、交互作用、紅旗)——只能說「來源核得到 / 核不到」,核准是 Ting 與 SOL。
- 數字一律標 `MEASURED TREE: origin/main @ <sha>`,每個數字要能被一行指令重現。

## 步驟

1. **巡檢**:叫 `acuting-github-monitor`。拿到未併入分支表(檔數、HARD/SOFT、合併、CI、同檔碰撞)。
2. **挑要審的**:只審「上次日報之後 head sha 變了」的分支。狀態檔(repo 外):
   `C:/Projects/acuting-orch-state/last-audit.json`(`{ "<branch>": "<sha>" }`);讀不到就全部當新的。
   主 session 在第 5 步之後更新它(這是唯一會寫的檔,而且不在 repo 裡)。
3. **驗收**:每條要審的分支叫一次 `acuting-quality-auditor`(一次一條;HARD > 0 的先審,因為那是要 Ting 決定的)。
   `data/staging/**` 研究包:auditor 用 `scripts/knowledge-ingest.js`(check / preview);package 狀態的正本是
   `data/ingest/review_queue.json`,本 skill **不另建 package 佇列**,日報直接引用它的 blockers 與核准狀態。
4. **判定規則**:
   - HARD > 0 → **需 Ting 裁定**(列出哪個檔、為什麼)
   - CI 紅,或 CI 0 個 run 且與 main 衝突 → **退回**:修正單寫「rebase 到 origin/main <sha>,解這幾個檔」
   - auditor 退回 → **退回**,附逐筆修正單;同包通過的部分列為「可先收」
   - 其餘 → **可落地**
5. **日報**(給 Ting,中英,≤15 行,不要表格以外的長文):

```
AcuTing 日報 YYYY-MM-DD HH:MM · main @ <sha>
可落地 Ready: <分支>(<一句話做了什麼>)… → 回「落地 <分支>」
退回 Returned: <分支>:<一句原因>(修正單已備,見下)
要你決定 Needs you: <分支>:<決定什麼>
撞檔 Overlap: <檔> ← <分支們>(建議順序:…)
下一批 Next: <只列 AI_TEAM_HANDOFF §3 / ANTIGRAVITY_HANDOFF 已寫明 Ting 核准的項目>
```

   沒有任何新交付、也沒有要她決定的事 → 日報只寫一行「無新交付 / nothing new」。
6. **修正單要送得到**(日報之後附上,讓主 session 在 Ting 說「送出」時寫進對應 handoff):
   - Antigravity → `docs/ANTIGRAVITY_HANDOFF.md` 該 Package 段落
   - Codex → `docs/AI_TEAM_HANDOFF.md` 頂端「給 Codex」段(或 PR 上 `@codex fix …`,若 Codex GitHub 整合已設定)
   - SOL → 一個可直接貼上的 code block

## Ting 說「落地 <分支>」之後(不屬於本 skill 的唯讀部分)

由主 session 照既有落地流程做:隔離 worktree、rebase 到最新 origin/main、
`node scripts/check-added-patient-codes.js`、`validate.yml` green job 全跑、`git push origin HEAD:main`、
推完查 Actions API。這一步需要 Ting 明講,排程永遠不自己落地。
