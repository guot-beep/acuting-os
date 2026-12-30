> 2026-12-29 已入庫(Ting「核准,推上 main」)。下面是入庫前的說明。

# needling_sol_20261229（REVIEW_ONLY，Ting 還沒核准）

SOL N1–N6（2026-12-27）的定稿逐字套用。引擎檢查擋下 0。

| 檔案 | 穴 | 條 | 說明 |
|---|---|---|---|
| `b3_high_risk` | 49 | 261 | 胸背、肋間、肩頸、督脈、腹部；GB21 孕期句換成 S3-B1 定稿 |
| `b3_ordinary` | 18 | 124 | 中英統一為課件深度；TE14 注意事項換成 S1-G11-b 定稿 |
| `b3_pregnancy` | 13 | 52 | 孕期句 |
| `b3_four_points` | 4 | 35 | BL21、BL45、ST12、SP12：針法加上同卡其他欄的舊深度（S3-A）。**整份一起入庫**，拆開舊深度會重新印出來 |
| `live_compare_lines` | 9 | 9 | 已入庫的 GV6–8、GB30、GB12、TE16、ST30、SP11、ST1：未核准的對照深度改「不顯示」（S3-A6） |

- 不是 SOL 原字的地方：對側英文注意事項由 Claude 補翻；英文禁止句前加了 `CAUTION:` 標籤（字句不變，讓守門分得出警告與指示）；高風險穴的「【eLotus/AD 對照】」行，深度比定稿深或方向不同的，改成「不顯示」。那些數字現在就被守門遮住，照原文入庫反而會印出來。原文在每條的 `expect`。
- 五份在副本套用（93 穴、481 條、expect 不符 0），CI 清單裡的檢查都過；四穴的舊深度重新露出 0 處。

入庫同一個 commit 要做：
1. `node scripts/build-data.js`、`node scripts/build-point-depth-dossier.js`。
2. 驗證器已先改好,不用再動:`test-point-depth-dossier.js` 對 SI14 等五穴改成「被遮,或指示深度不超過 SOL 裁定」;`validate-acupoint-standard.js` 認得 LR12「針刺方向及深度尚待…審核」。
3. P17 有 97 條同一格要換現值再重出；P21 的 SI14 1 條撤下。

ST12、SP12 的研究段照裁定整段撤下，只留功效主治；原文在每條的 `expect`。這兩穴英文研究欄原本只剩標點與數字，換成那句功效主治的英譯（Claude 譯，SOL 沒看過）。
