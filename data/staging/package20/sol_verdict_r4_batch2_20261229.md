# SOL 第四輪裁定原文 batch2(2026-12-29,對 2298f927)

對話 6b3367fc-95d4-83e8-b30f-ac733770e8c8;以下逐字取自頁面文字。裁定不是入庫核准檔。

---

SOL 正式裁定｜Package 20 第四輪複審・第二批

Commit： 2298f927
審核範圍： 6 張卡片
審核依據： R3 正式裁定原文、R4 完整修改欄位前後對照及相關醫學文獻。

R3 必改完成
11/11
A、B 雙項通過
6/6
本輪新增必改
0

上一輪 11 項必改均已正確落實。本輪未發現需要再次退修的實質內容錯誤或新增臨床安全問題。ex.ue18 維持非操作性學習卡的限定核准。

01｜cond.measles — 麻疹

Revision 5

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0 項

R3 必改核對

項目

結果

1.1 癲癇發作翻譯及不典型表現

PASS

1.2 急症與普通隔離流程分流

PASS

western_context 口罩條件同步

PASS

acupuncture_scope 口罩條件同步

PASS

裁定理由

已正確區分 seizures 與 epilepsy。

Emergency 和 Urgent 的適用情況不再重疊。

醫用口罩須以患者能安全耐受、不妨礙呼吸與急救為前提。

AIIR、N95、接收機構預先通知、房間空置時間及立即通報流程均已保留。

CDC 感染控制指引支持上述隔離及轉送措施。
CDC
+3

必改：無。

非必改建議： 無新增建議。

來源：

https://www.cdc.gov/infection-control/hcp/measles/index.html

https://www.cdc.gov/measles/hcp/clinical-overview/index.html

https://www.cdc.gov/epilepsy/first-aid-for-seizures/

https://doh.wa.gov/public-health-provider-resources/notifiable-conditions/measles

02｜cond.implanted_devices — 體內植入裝置與醫美處置安全

Revision 5

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0 項

R3 必改核對

項目

結果

2.1 人工關節感染操作風險與 direction 語意

PASS

2.2 CNT 電針安全限制

PASS

2.3 醫美血管阻塞紅旗

PASS

2.4 敗血症及 EMS 啟動條件

PASS

額外修改裁定

① 電針限制：正確。

重新查閱 CCAHM CNT Manual 第七版、2026 年 5 月更新版、印刷頁 47，確認卡片正確反映兩個安全層級：

Critical：植入式心臟電子裝置患者避免軀幹電針。

Strongly Recommended：心律調節器及其他電子植入裝置患者避免任何部位的電針。

專科評估不得被解讀為自動解除上述安全限制。
ccahm.org

② 醫美注射警訊：正確。

FDA 使用 unusual pain，並未要求疼痛必須達到劇烈程度。western_context 與 red_flags 的同步修改適當。
FDA

③ BOTOX Cosmetic 仿單名稱：正確。

已確認所附 PDF 為 BOTOX Cosmetic（onabotulinumtoxinA）2024 年 10 月修訂版，且包含毒素遠端擴散的黑框警告。
accessdata.fda.gov
+1

④ 敗血症：正確。

已區分當日緊急醫療評估、立即醫療評估與 EMS（911）處置，CDC Sepsis 也已加入 red_flags 的 field_sources。
CDC

⑤ 乳房植入物及人工關節其他段落：

本次呈現的未修改段落與新警告沒有衝突，可以保留。

必改：無。

非必改建議

co_management 的特殊電針評估句，未來可再次補上「不得解除 CNT 安全限制」，方便該欄位被單獨顯示時閱讀。目前 precautions 已清楚說明，不因此扣留。

來源：

https://www.ccahm.org/Document.asp?DocID=10950

https://pubmed.ncbi.nlm.nih.gov/42077234/

https://www.fda.gov/medical-devices/aesthetic-cosmetic-devices/dermal-fillers-soft-tissue-fillers

https://www.accessdata.fda.gov/drugsatfda_docs/Label/2024/103000s5316s5319s5323s5326s5331lbl.pdf

https://www.cdc.gov/sepsis/about/index.html

03｜ex.ue18 — 肩前（肩內陵）

Revision 4

A 內容：APPROVE

B 臨床安全：APPROVE（僅限非操作性學習卡）

必改：0 項

R3 必改核對

項目

結果

3.1 中文體表定位

PASS

英文 upper end 定位

PASS

field_sources 定位文獻登記

PASS

不提供未核實針刺操作方法

PASS

重新核對結果：

NCBAHM 2026 ACPL Appendix A 確實列出 Jianqian/Jianneiling。

Legge 2017 第 3 頁支持 Jianneiling 的體表定位。

JCM 1987 的搜尋索引明確支持腋前皺襞上端的定位。
ncbahm.org
+2

將定位文獻僅登記於內部 field_sources，不放入前端操作連結，符合上一輪裁定。

正式功能權限

功能

裁定

考綱識別

APPROVE

體表定位

APPROVE

安全警訊教育

APPROVE

針刺方向、深度

HOLD

艾灸操作

HOLD

自動選穴

禁止

臨床配穴處方

禁止

必改：無。

非必改建議： 可在內部 field_sources 補存 JCM 原始網址及存取限制紀錄，方便日後追溯。

來源：

https://www.ncbahm.org/wp-content/uploads/pdf/NCBAHM_ACPL_Exam_Content_Outline-w-Bibliography_Jan_2026.pdf

https://www.chinesemedicineeducation.com/wp-content/uploads/2018/02/LEGGE-2017-Upper-Limb-NOTES.pdf#page=3

https://cnmstudent.com/_library/jcm_79_07/files/article/24-3.pdf#page=3

註：JCM 原始 PDF 本次仍跳轉登入頁，定位文字透過搜尋索引核對，並非全文驗證。

不得因本次雙項 APPROVE 而解除既有操作安全鎖定。

04｜supp.guarana — 瓜拿納

Revision 4

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0 項

R3 必改核對

項目

結果

6.1 咖啡因毒性及停止攝取範圍

PASS

6.2 認知效益與證據層級

PASS

裁定理由

已將急症警訊正確翻譯為癲癇發作。

停止攝取的指示已限於瓜拿納及自行使用的咖啡因飲品與補充品，不再可能被廣泛解讀為自行停用處方藥。

2023 年統合分析顯示部分認知任務反應時間有小幅改善，但不足以證明與等量咖啡因的效果相同。修訂後的證據摘要正確。
mdpi.com
+2

必改：無。

非必改建議： 未來可在 lithium 注意事項區分日常咖啡因攝取調整與急性中毒時的緊急處置。目前兩者並無實質矛盾。

來源：

https://medlineplus.gov/druginfo/natural/935.html

https://pubmed.ncbi.nlm.nih.gov/36678305/

https://www.mdpi.com/2072-6643/15/2/434

https://www.poison.org/articles/caffeine

https://www.poison.org/first-aid-for-poisonings

05｜supp.five_htp — 五羥色胺酸（5-HTP）

Revision 4

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0 項

R3 必改核對

項目

結果

10.1 血清素症候群急症警訊

PASS

裁定理由

中文癲癇發作與英文 seizures 一致。

「可能提示血清素症候群」沒有將單一症狀直接視為確診。

立即急診評估的急迫程度已保留。

Carbidopa、鎮靜藥物、呼吸抑制、嗜酸性白血球增多－肌痛症候群及手術前注意事項未因修改而出現矛盾。
medlineplus.gov
+1

必改：無。

非必改建議： 未來醫學術語標準化時，可將 clonus 明確標註為「陣攣（clonus）」，與 myoclonus 區別，方便學習 Hunter 診斷準則。不影響本次核准。

來源：

https://medlineplus.gov/druginfo/natural/794.html

https://medlineplus.gov/ency/article/007272.htm

06｜supp.yohimbine — 育亨賓

Revision 4

A 內容：APPROVE

B 臨床安全：APPROVE

必改：0 項

R3 必改核對

項目

結果

11.1 兩處 seizures 翻譯

PASS

停用補充品及緊急處置

PASS

裁定理由

兩處中文均已正確修改為癲癇發作。

急症停用指示明確限於 yohimbe 補充品。

相關心血管及神經精神不良反應符合 NCCIH 安全資訊。

MAOI、TCA、心血管藥物及孕期、哺乳期注意事項未受到修改影響。

新增 Poison Control 來源合理。
NCCIH
+1

必改：無。

非必改建議： 無新增建議。

來源：

https://www.nccih.nih.gov/health/yohimbe

https://pubmed.ncbi.nlm.nih.gov/20442348/

https://www.poison.org/first-aid-for-poisonings

第四輪正式裁定總表

卡片 ID

A 內容

B 臨床安全

必改數

cond.measles

APPROVE

APPROVE

0

cond.implanted_devices

APPROVE

APPROVE

0

ex.ue18

APPROVE

APPROVE¹

0

supp.guarana

APPROVE

APPROVE

0

supp.five_htp

APPROVE

APPROVE

0

supp.yohimbine

APPROVE

APPROVE

0

合計

6/6

6/6

0

¹ 僅限非操作性學習卡。

Claude Code 正式交接

內容複審結案，不需要 R5。 六張卡片可進入既有入庫驗證程序。

後續執行要求：

維持 ex.ue18 臨床操作安全鎖定。

驗證中英文內容、來源映射及緊急警訊的實際呈現。

非必改建議不得列為入庫阻擋項目。

保留既有臨床簽認及 production authorization 程序。

審核限制： 本輪完整閱讀兩份附件，審核範圍為所提供的完整修改欄位，並承接 R3 對未修改內容的裁定；未直接檢查 Git repository、完整卡片 JSON、manifest 或實際前端安全鎖定程式。本次內容及安全裁定不等同於持照臨床專業人員的正式簽認或 production 部署授權。

SOL R4 Batch 2：COMPLETE。

