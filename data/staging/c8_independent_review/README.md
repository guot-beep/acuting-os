# C8 修正稿獨立覆核

> REVIEW_ONLY,Production Authorization = NOT_GRANTED。虛構句子,沒有讀病例、沒有連 D1,`js/avs.js` 沒有動。
> 疊在 `claude/c8-clinical-safety-engine-20261223` @ `3ef84809` 上,C8 的檔案沒有改。

```
node scripts/review-c8-independent.js                  # 三個版本,跟 results.json 一致 → PASS(約 10 秒)
node scripts/test-c8-clinical-safety.js --matrix       # C8 自己的 181 條,已重現:73 / 78 / 181
```

## 結論

**C8 修正稿不能原樣上。** 它自己的 181 條是 0 漏報,換一個人出題,50 句漏 21 句,其中 3 句現在的 main 會提醒、套上去反而安靜。
加上 `avs_r1_on_c8.patch`(先套 C8,再套這份)之後剩 6 句,都卡在同一個要 SOL 裁的問題。

| | 現在的 main | C8 | C8 + 本補丁 |
|---|---|---|---|
| 漏報(該提醒卻安靜) | 26/50 | 21/50 | 6/50 |
| 其中 main 會提醒、變安靜 | — | **3** | 0 |
| 多提醒 | 9/33 | 6/33 | 5/33 |
| 知識庫代碼沒被病人輸出擋下 | 570/2,993 | 432/2,993 | 265/2,993 |
| 一般句子被誤擋 | 443/64,468 | 443 | 444 |
| C8 的 181 條(只算診後摘要那部分的失敗) | — | 0 | 0 |
| `test-avs-checkout` | 169/0 | — | 169/0 |

- 這 50 句是讀過 C8 程式後專門找洞出的,比例**不代表**實際病歷的漏報率,只證明洞存在。
- 多出來的 1 句誤擋是後台說明文字(`life.*`),不是病人文件。剩下 265 個沒擋的代碼,204 個是 `cloudtcm.`:擋它會誤擋網址 cloudtcm.com,所以沒加。

## 補丁改了什麼(16 行)

1. 「未服用糖尿病藥物」「糖尿病藥物:無」否定的是藥,不是病 → 照樣提醒。適用糖尿病、懷孕、出血傾向、心律調節器。
2. 「radiating therapy for breast cancer」不再當成疼痛放射。
3. 全形字與零寬字元先轉成一般字再判讀(「ｗａｒｆａｒｉｎ」原本比對不到)。
4. 「aspirin allergy - hives」不再多提醒。
5. 病人輸出多擋 9 種代碼前綴。

沒有新增藥名、臨床規則或建議文字。

## 要 SOL 裁

**Q5(接在 C8 的 Q1–Q4 之後)**:表單用分號切成一筆一筆。「not pregnant, hCG positive」(逗號)會提醒,「not pregnant; hCG positive」(分號)不會,因為每一筆各自判讀。
- A. 同一欄有任何一筆看不懂的文字,「沒有」就不算數。照規則推算漏報 6 → 0(還沒實作、沒量過),但「not pregnant; needle phobia」也會多提醒。
- B. 維持各筆獨立,接受這 6 種寫法會安靜。
- C. 在畫面上把兩筆並排給醫師看,由醫師決定(要 Codex 做)。

Claude 建議 A:多一條提醒可以取消,少一條沒有人會發現。

## 現在 main 的 38 條漏報,逐條原因

SOL 列的「交互作用」類:38 條裡 0 條。另外出 4 句,main 漏 1 句(no warfarin interaction concerns),C8 漏 0 句。

| 原因 | 條數 | 說明 | 句子 |
|---|---|---|---|
| 停藥 | 1 | 「not on」緊貼就當成沒有,沒看後面的 anymore(剛停或已停要醫師判斷) | not on warfarin anymore |
| 沒評估、沒資料 | 3 | 否定的是「評估／資料」,不是病人有沒有 | 無懷孕評估<br>沒有糖尿病資料<br>no bleeding risk assessment |
| 雙重否定、沒說 | 6 | 只看最靠近的一個否定詞,前面還有一個否定沒看到 | 沒有否認懷孕<br>不否認服用抗凝血劑<br>並非沒有懷孕<br>never denied pregnancy<br>not without bleeding tendency<br>病人沒有說有沒有懷孕 |
| 有在用、用得不規則 | 3 | 後面的補充把意思翻過來,清單沒列到這些寫法 | not taking warfarin as prescribed<br>not taking aspirin regularly<br>no aspirin for 3 days |
| 不確定、待查 | 4 | 有疑問或還沒發生,被當成確定沒有 | she is not pregnant, right?<br>not pregnant (LMP 12/1)<br>否認懷孕可能<br>尚未化療 |
| 否定的是別的事 | 8 | 否定詞管的是過敏、病史、禁忌,不是這個藥或狀態 | Allergies: no - on warfarin<br>無病史目前服用抗凝血劑<br>no bleeding<br>無懷孕史<br>無抗凝血劑使用禁忌<br>no aspirin sensitivity<br>no aspirin allergy<br>無 aspirin 過敏 |
| 旁邊那句矛盾 | 4 | 逐句判讀,不看隔壁那句 | not taking warfarin, held for surgery<br>not pregnant, hCG positive<br>備孕中,目前未懷孕<br>「沒有」+「,其他見上次紀錄」 |
| 過敏蓋過用藥 | 3 | 看到過敏就停,後面寫仍在吃也不管 | aspirin allergy but takes it daily<br>aspirin allergy (mild), still taking it<br>「沒有」+「as of last visit」 |
| 後面有看不懂的字 | 4 | 看不懂的補充被略過,照樣當成沒有 | 「沒有」+「per husband」<br>「沒有」+「(see note)」<br>「沒有」+「這週」<br>「沒有」+「— xyz」 |
| 代碼與時效 | 2 | 自創代碼被當成否定;懷孕的「沒有」沒有期限 | 自創 token safety.no_anticoagulant 不能解除同一條的抗凝血提醒<br>病例層的「not pregnant」不能一直算數(契約 §4 第 3 點) |
| **合計** | **38** | | |

## 回復方法

還沒上線,不用回復。若之後套用:`git apply -R avs_r1_on_c8.patch`,再 `git apply -R avs_c8_on_c7.patch`。
