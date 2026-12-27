# SOL 裁定 — drug.carbamazepine(2026-12-24)

模型:ChatGPT 6.2 Sol(High),專案「Acuting os 討論」,對話「藥卡逐題裁定」。題目見 `QUESTIONS.md`。
SOL 結語原文:「本卡以上修改：可入庫（限上述七題依定稿完成、中英文一致、移除錯誤低血鉀旗標並通過驗證後；本次裁定不涵蓋未送審的其他欄位，亦不等同於整卡正式臨床專業簽認）。」

| 題 | 裁定 | 落在哪一欄 |
|---|---|---|
| Q1 FDE/GBFDE 與皮疹停藥 | 修改(必改),定稿照用 | `warnings_en/zh` 新增 |
| Q2 嚴重不良反應 | 核准(必改) | `serious_adverse_effects_en/zh` 新增 |
| Q3 nefazodone 禁忌 | 核准(必改) | `contraindications_en/zh` 新增 |
| Q4 肝功能 | 修改(必改),定稿照用 | `hepatic_considerations_en` 取代。原文「Contraindicated in active severe hepatic disease; baseline and periodic LFTs required.」與標籤不符 |
| Q5 HLA-A*3101 | 修改(必改),定稿照用 | `warnings_en/zh` 新增 |
| Q6 低血鉀旗標 | 移除(必改);低血鈉定稿照用 | `integrative_clinical_flags` 移除、`warnings_en/zh` 新增 |
| Q7 腎功能 | 修改(必改),定稿照用 | `renal_considerations_en` 取代。原文「Monitor renal function and serum sodium; clearance may be altered.」 |

**Claude 核對(DailyMed v12,生效 2026-11-19、發布 2026-11-23)**
- 每題定稿的標籤依據都在 v12 原文找到。SOL 另引的 NIH GARD 與 NHS SPS 兩個網址都是 200。
- 網頁把星號吃掉,SOL 的「HLA-A3101 (HLA-A31:01)」照標籤還原成「HLA-A*3101 (HLA-A*31:01)」。
- 「懷疑 SJS/TEN 或 GBFDE 立即急診」:標籤 WARNINGS 沒寫急診;用藥指南寫皮膚等嚴重症狀要「Get medical help right away」、皮膚反應要立即找醫師。「急診」是 SOL 的措辭,方向一致。
- Q4、Q7 的中文定稿先存在這裡:目前全庫藥卡都沒有 `hepatic_considerations_zh`、`renal_considerations_zh`,屬 P12 中文安全欄的範圍。
- Q7 建議的血鈉監測句未套用:卡片 `monitoring_requirements_en` 已有 serum sodium。
- 移除旗標後「低血鉀」類別沒有任何藥卡,`validate-interaction-check` 會紅,所以要跟旗標補齊(`FLAG_QUESTIONS.md`)一起上線。

Q4 ZH:治療前及治療期間必須定期評估肝功能，尤其是有肝病史的患者。曾有肝臟損傷者，處方前須審慎權衡治療效益與風險。若新出現或惡化的臨床症狀或實驗室檢查結果顯示肝功能異常或肝臟損傷，且依臨床判斷需要停藥，或存在活動性肝病時，應停用 carbamazepine。有肝性紫質症病史者應避免使用本藥。

Q7 ZH:由於曾有腎功能異常的報告，建議於治療前及治療期間定期進行完整尿液檢查及血尿素氮（BUN）檢測。曾有腎臟損傷者，須審慎權衡治療效益與風險。
