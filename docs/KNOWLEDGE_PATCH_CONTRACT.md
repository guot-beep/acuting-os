# 知識批次契約 — `acuting-knowledge-patch-v1`

研究包(Antigravity、SOL)要進正式知識庫，一律交成這個格式。Claude 用同一支引擎
`scripts/knowledge-ingest.js` 檢查與落庫，**不再為單一研究包寫 importer**。
憲法與各卡片模板照舊適用；這份只規定「怎麼交」。

## 一、放哪裡

`data/staging/<package_id>/<任意名>.patch.json`，跟 `master_manifest.json` 放同一個資料夾。
manifest 照舊寫範圍、分母與來源說明。之後**不需要**每包自己寫 `run_*_tests.mjs`：
自我檢查用下面第五節的指令就夠了。

## 二、格式

```json
{
  "contract": "acuting-knowledge-patch-v1",
  "package_id": "package15",
  "batch": "batch1",
  "branch": "antigravity/p15-...",
  "base_main_sha": "<開工時的 origin/main>",
  "scope": "一句話說這批做什麼",
  "items": [
    { "item_id": "package15.batch1.cond.trigger_finger.etiology_en",
      "op": "fill",
      "record_id": "cond.trigger_finger",
      "field": "etiology_en",
      "value": "Repetitive forceful gripping ...",
      "sources": [{ "type": "pubmed", "id": "39716186", "locator": "BMC Musculoskelet Disord 2024" }] }
  ]
}
```

- `record_id` 只寫 id，不寫檔名。引擎會依前綴找到集合：`herb.` `formula.` `cond.` `pattern.` `tdis.`
  `sym.` `drug.` `drugclass.` `exam.` `cmp.` `rf.` `ex.`、穴位代碼。
- `item_id` 在整包裡不能重複，建議用 `<package>.<batch>.<record>.<field>`。
- 有些集合的中文欄沒有 `_zh` 尾碼：穴位 `cautions`/`cautionsEn`、`needling`/`needlingEn`、`contraindications`/`contraindications_en`。
  照原本欄位交，不要自創 `contraindications_zh`。
- 安全清單欄（禁忌、慎用）交陣列，不交長字串。
- 西藥引用標籤：`setid` 要是**這個成分自己的**標籤，不能拿複方的；說法要在引用的那一節真的找得到。
- 中英兩個欄位各交一條（`etiology_en` 一條、`etiology_zh` 一條）。只交一邊的會被擋。

## 三、op 種類

| op | 用在 | 規則 |
|---|---|---|
| `fill` | 補空欄 | 現況必須是空的；有內容就擋，不會覆寫 |
| `deepen` | 加深既有欄位 | 新值不能比舊值短，清單不能少掉原有項目；要寫 `reason`；**要 Ting 核准** |
| `correct` | 修正錯誤 | 一定要帶 `expect`（改的是哪個舊值）和 `reason`；**要 Ting 核准** |
| `add_record` | 新卡 | 帶整筆 `record`，`review_status` 必須是 `"draft"`，不准有 `_staged_*` 欄位；重名會被擋 |
| `add_relation` | 加關聯 | `value` 是 id 陣列，只加不刪；指不到或指向退役 id 會被擋 |
| `source_update` | 補出處 | 例如 `field: "field_sources.etiology_en"`，只加不刪 |

任何 op 都可以帶 `expect`。如果 main 在你開工之後被別人改過，這一條就會被擋成 `conflict`，
不會蓋掉別人的修改。

## 四、一定會被擋的

- 沒有 `sources`，或來源寫 AI（`antigravity`、`gemini`、`model` 這類）。
- 安全欄位（劑量、毒性、禁忌、慎用、孕期、交互作用、紅旗、刺深）沒有具名來源。
  具名來源指 PubMed、DailyMed、藥典、教材頁碼、指引這類查得到的出處。
- 安全欄位也包含：穴位 `danger`、`needling`、`acumethod`；西藥 `monitoring_*`、`renal_*`、`hepatic_*`、`overdose_*`；
  證型 `mistreatment_*`（2026-12-21 補上）；裡面含「注意事項」的物件欄位，例如 `acupuncture_scope`（2026-12-22 補上）；
  任何欄位的正文出現急症、禁忌、停藥這類指示，中英成對一起算（2026-12-22 補上，詞表 `SAFETY_TEXT_RE`）。
- 正文夾帶開發註記（`internal_note_in_content`，2026-12-22 補上）：檔名、「待建錄」、理學檢查 id（`exam.xxx`）、課號（`SWCS2`）寫在 manifest 或連結欄，不寫進會印到卡片的欄位。
  2026-12-23 起也擋查證過程與自評（`efetch`、`P18 Batch 3`、`Research pack rating`、「研究包標示」、「待 SOL」）和改稿說明（「已修正原「直刺…」」、「危險舊文」）：這些寫在條目的 `author_note`。改稿說明會把舊深度又印回卡上。
- 中英結構不同（`bilingual_structure_mismatch`，2026-12-23）：同一列的 `direction`、`modifiable`、數字與連結 id，中英必須一樣。
- 樣板句（`template_sentence`，2026-12-23）：物件欄位裡同一句貼在 5 張以上的卡。寫這張卡自己的內容，沒有就留空並說明。
- 壞句（`broken_text`，2026-12-23）：`undefined`、「。。」、「（，」、句尾「 .」這類。退件要刪掉某個字時，整句重寫，不要只挖掉那個字。
- 替代句（`placeholder_line`，2026-12-23）：「請遵照規範」「aligned to cautions_zh[1]」「listed on the canonical Chinese card」這類只湊行數、沒寫內容的句子。逐行翻出對側那一句。中文側的「詳見英文條目」「遵循正典英文卡片」也算。
- 寸數比針法深（`depth_deeper_than_card`，2026-12-24）：穴位警告新寫的進針寸數，不能比同一張卡的中文針法深。深度只寫在針法欄；針法真的要改，就在同一包附課件頁碼一起改。
- 欄位在那個集合裡**從來沒人用過**：新欄位要先由 Claude 登記到 `data/ingest/field_extensions.json`。
- 指向退役記錄或退役 id。引擎會附上建議的正名，但不會自動改指。
- 想改 `id`、`code`、`review_status`。
- `_zh` 欄位裡出現英文句子，或 `_en` 欄位裡出現中文。正式卡原本就有、一字沒改的行（例：灸法說明引的課本英文原句）不重判。
- 形狀跟正式庫不同（`shape_mismatch`，2026-12-22 補上）：正式庫每一條都有的鍵，新條目也要有；正式庫是物件，就不能交字串。
  例：風險因子要 `factor`、`direction`、`modifiable`、`source`；問診面向要 `dimension`、`why`。一段文字換成一串文字可以。
- 固定詞彙的欄位自創值（`value_not_in_vocabulary`）：針灸範圍的 `evidence` 只收五種，見 `scripts/lib/knowledge-collections.js`。

### 檢驗與檢查(package06 Track E、package18_19;2026-12-22 定)

分兩種,不混在一起:

- **檢查技能**(SWCS1 的 15 組:生命徵象、頭頸、眼、耳、鼻、口咽、肺、心、皮膚)= 人做的檢查 → `exams` 集合,`op: add_record`,id `exam.*`,
  欄位照現有 50 張;`curriculum_refs: ["swcs1_lab#N"]`。已有同一項檢查的卡就用 `deepen`,不建第二張。
  **`tier` 必填(D42,2026-12-29)**:`core_exam` 只有 SWCS2 Lab 那 50 張(`curriculum_refs` 寫 `swcs2_lab#N`),不再增加;
  `clinical_extension` 的 `curriculum_refs` 要是空陣列 `[]`。`swcs1_lab#N` 那 15 組還沒定層,驗證器現在不收,交件前先問 Claude。
- **檢驗**(SWCS3 的 9 類 + package18_19 的 24 項)= 送驗的項目 → 新集合 `data/exams/lab_tests.json`,id `lab.*`。一項檢驗一張,
  「CBC」這種組合用 `panel_member_ids` 指到各項。兩包重複的項目只交一張。
  欄位:`name_en/zh`、`abbreviations[]`、`specimen`、`unit`、`purpose_en/zh`、`high_causes_en/zh[]`、`low_causes_en/zh[]`、`confounders_en/zh[]`、
  `range_caveat_en/zh`、`urgent_referral_en/zh[]`、`related_condition_ids[]`、`curriculum_refs[]`、`field_sources`。
- **數字**(參考值、危急值)沒有逐條出處就不寫;一律註明以該實驗室的報告區間為準。
- `lab.*` 整個集合列為安全層:SOL 與臨床安全都要核准。集合在第一批核准時才登記,現在先交 staging。影像 11 項另案,先不轉。

## 五、交件前自己先跑

```bash
node scripts/knowledge-ingest.js check data/staging/<package>/<name>.patch.json
```

這一包要靠另一包先落（例如新藥卡引用新分類）時，加 `--assume <前置包.patch.json>` 模擬前置已在庫；
同一個分類 id 只准一包定義。

你這邊看到的都會是 `needs_approval`，這是正常的：核准只能由 Claude 依 Ting 或 SOL 的原話登記。
要修的是 `blocked`。研究包裡自己寫的「已核准」「production authorized」，引擎一律不採信。

## 六、之後由 Claude 做（給 Antigravity 參考）

1. 核准登記在 `data/ingest/approvals/<package>__<batch>.json`。高風險條目要 SOL 與臨床安全兩個核准，
   `deepen` / `correct` 要 Ting 核准。
2. 執行 `apply --approvals ... --build`。只寫 ready 的條目，其他的繼續隔離，不用整包一起過。
   重跑不會重複寫入。每次寫入會留下 `data/ingest/audit/` 稽核檔，`rollback <稽核檔>` 可以逐條還原。
3. 每個研究包的狀態記在 `data/ingest/review_queue.json`。
