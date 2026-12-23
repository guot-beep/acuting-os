# C6 交接 — 知識完整性、臨床準備度、學習效率

REVIEW_ONLY。Production Authorization = NOT_GRANTED。正式資料、畫面、病例 0 筆變動;沒有併 main、沒有部署。
數字都是「資料或畫面的狀態」,不是臨床核准,也不代表 Ting 已經學會。

## 晨間總結

| 項 | 內容 |
|---|---|
| 時間 | 開始 2026-12-23 01:05:30 PST(準時);結束 2026-12-23 01:58 PST。約一小時,比 180 分鐘預算早:五條工作線都做到交付,剩下的缺口要先等裁定 |
| 基準 | `origin/main` @ `8396f9d1`(結束前重新 fetch,沒有變) |
| 分支 | `claude/c6-knowledge-integrity-20261222`;遠端 HEAD 用 `git ls-remote origin claude/c6-knowledge-integrity-20261222` 看 |
| 重跑 | `node scripts/audit-c6-build.js --check`(數字一致才 exit 0) |

**最該先看的五件(P0)**

1. **英文模式看不到「孕婦禁針」:12 穴**(BL67、CV2–CV5、LI11、ST25–ST30)。ST26–ST29 連待審稿都沒有。
2. **藥卡交互作用只印藥名:12 種藥**。例:phenelzine 只印「SSRIs」,沒印「可能致命的血清素症候群」。改一行渲染就能修。
3. **胸部、肺尖穴位英文只印較深的刺深:16 穴**(KI22–27、SP17–20、ST18、GB21–24、TE15)。線上守門攔不到,因為它拿中文的最大值去比。
4. **英文模式看不到氣胸警告:9 穴**。SP17、SP18 還沒有人做。C7 剛交的 SI14、GB22、GB23 候選稿也還沒寫到氣胸。
5. **中醫病名卡 159 張的紅旗都沒印**,連「⚠ 無安全警訊」標記也不見。8/31 就在等 Ting 裁(C3)。

**新發現和已知的區別**:第 5 件是舊案;第 1、3、4 件的一部分在 2026-08-12 的 `docs/research_packs/ACUPOINT_EYESON_01.md` 報過(當時只看 30 穴)。
英文配穴只剩標點(359/361)、「TCM Action」標籤、通用考點句也是那份早就報過、到現在沒修的。每一條的出處寫在 `priority_actions.json` 的 `new_or_known`。

**完全新的**:守門攔不到深度、12 種藥的後果沒印、中文紅旗寫 119、奇經八脈英文寫有「經別、經筋」、坐骨神經痛帶不出檢查、防風主治與禁忌互相打架、出入穴沒有名單。

## 要誰決定

| 誰 | 要做的事 |
|---|---|
| **Ting** | ① C3:中醫病名卡的紅旗要不要接上畫面(建議接;接之前先把 119 改成 911)。② 英文殘骸先改成顯示中文原文,可以嗎?(建議可以)③ 學校 Clinic Entry Exam 官方範圍檔(目前一律標 `SCHOOL_SCOPE_NOT_VERIFIED`) |
| **SOL** | P0-1 孕期用哪個強度(中文寫禁針;課件 REN-2~REN-7 寫「不可深刺、後期不可直刺」)。P0-3 的 14 穴深度(GB22、GB23 已在 C7 候選稿)。P0-4 氣胸句。P1-7 防風。P13 那 17 張沒有紅旗的卡先審 |

## 下一輪派工

| 誰 | 工作 |
|---|---|
| Claude 主線 | P0-2 渲染端加讀 `interaction_en`(修 bug,加行為測試);守門改成「中文任一來源的上限低於英文就攔」;knowledge-ingest 補一句湊數句型(P1-0 還漏 13 條);出入穴、四海、四總、天窗加進特定穴分類 |
| Codex | 英文殘骸與經絡空話退回中文原文(判準:`audit-c6-lib.js` 的 `isHollowEnglish`);C3 核准後接紅旗;`clinical_pathway_coverage.json` 可以直接讀來做圖譜的「斷點」提示 |
| Antigravity | P17 湊數的 78 條逐條重譯;ST26–29、SP17、SP18 英文警告;119 → 911(18 條);特定穴講錯的 30 個穴;`sym.radiating_leg_pain` 連 4 張病症卡;11 條檢查連結(P2-9,扣掉 2 條部位不對的) |

## 交付

| 檔 | 內容 |
|---|---|
| `audit_results.json` | 完整性 + 安全候選全部條目、逐欄位六分類、待審稿湊數清單、人工讀過的結論 |
| `clinical_pathway_coverage.json` | 15 個主題 × 13 段;13 條「正文點名檢查卻沒連」 |
| `learning_coverage.json` | 特定穴、經絡、西醫、可用性,20 個學習缺口(已知的標 `duplicate_of`) |
| `priority_actions.json` | P0–P3,含負責人、相依、需要的核准、重複工作線 |

工具:`audit-c6-integrity.js`、`audit-c6-safety.js`、`audit-c6-pathways.js`、`audit-c6-learning.js`、`audit-c6-build.js`(共用 `audit-c6-lib.js`),測試 `test-c6-audits.js`。
加 `--worklist <RULE>` 看清單。唯讀、不連網、沒有接 CI。

掃描範圍:登記表 18 個集合 2,668 筆,加打包檔裡沒登記的經絡、耳穴、頭皮針、補充劑(只查樣板句)。

## 驗證

程式與四個 JSON 的 commit 是 `171cc187`(之後只加這份文件),輸出原文:

```text
PASS test-c6-audits: 70 通過 / 0 失敗
validate-content-junk: PASS — no scraped header tokens, no encoding anomalies in _zh fields.
check-validation-ratchet: PASS — no regressions.
validate-ui-freeze: PASS — 本分支沒有動到 UI 檔。
check-branch-mergeable: PASS — origin/main(8396f9d1)已在 HEAD 的歷史裡
check-delivery-scope(@c1478799): HARD 0 / SOFT 0  可乾淨合併
```

- `validate.yml` 裡的 163 條 node 指令在本機跑過,163/163 exit 0。`build-site.js`、`build-content-quality-overlay.js` 沒在本機跑,由 GitHub CI 跑。
- GitHub CI 在 `171cc187`:success。
- `build-data.js` 重建後 `data/generated/**` 沒有差異。`git diff --check` 乾淨。

## 沒做到、要小心的

- 每條規則讀了多少、幾條成立,寫在 `audit_results.json` 的 `manual_review`。全部仍標 `candidate_unresolved`。極性相反(升高/降低)11 條讀過都是誤報;長段落只讀前 240 字。完整性清單沒有逐條讀。
- 開瀏覽器確認的只有:ST28、KI23、CV3、phenelzine、衝脈、胸痺。其他是用渲染程式推的。
- 深度與孕期只比對「兩邊寫的不一樣」,沒有判斷哪邊對。課件出處只核了 KI22–27、GB21–24、CV2–5。
- 完整性的 318 張「沒有關聯」裡,133 張經穴、72 張奇穴本來就多半靠分類找,不是缺陷。
- 沒有寫 `AI_TEAM_HANDOFF.md`、`PROJECT_LOG.md`:C7 同時在改。下面這段請主線貼上。

### 給 PROJECT_LOG / AI_TEAM_HANDOFF 的一段

> 2026-12-23 Claude C6(REVIEW_ONLY,分支 `claude/c6-knowledge-integrity-20261222`):五支唯讀稽核 + 正反例測試。P0 五件:英文缺孕期禁針 12 穴、藥卡交互後果沒印 12 藥、胸部刺深守門攔不到 16 穴、英文缺氣胸 9 穴、中醫病名卡紅旗沒印 159 張(舊案 C3)。清單 `data/staging/c6_knowledge_integrity/priority_actions.json`。
