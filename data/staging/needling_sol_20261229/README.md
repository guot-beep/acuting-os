# needling_sol_20261229（REVIEW_ONLY，Ting 還沒核准）

SOL N1–N6（2026-12-27）的定稿逐字套用。引擎檢查擋下 0。

| 檔案 | 穴 | 條 | 說明 |
|---|---|---|---|
| `b3_high_risk` | 49 | 258 | 胸背、肋間、肩頸、督脈、腹部 |
| `b3_ordinary` | 18 | 123 | 中英統一為課件深度 |
| `b3_pregnancy` | 13 | 52 | 孕期句 |
| `b3_wait_other_fields` | 4 | 23 | **不要入庫**：BL21、BL45、ST12、SP12。一入庫守門就解除，配穴欄或研究段的舊深度會重新印出來。等 SOL 裁 S2-A |

- 不是 SOL 原字的地方：對側英文注意事項由 Claude 補翻；英文禁止句前加了 `CAUTION:` 標籤（字句不變，讓守門分得出警告與指示）；高風險穴的「【eLotus/AD 對照】」行，深度比定稿深或方向不同的，改成「不顯示」。那些數字現在就被守門遮住，照原文入庫反而會印出來。原文在每條的 `expect`。
- 前三份在副本套用（80 穴、433 條、expect 不符 0），CI 的 15 支穴位相關檢查都過。

入庫同一個 commit 要做：
1. `node scripts/build-data.js`、`node scripts/build-point-depth-dossier.js`。
2. 驗證器已先改好,不用再動:`test-point-depth-dossier.js` 對 SI14 等五穴改成「被遮,或指示深度不超過 SOL 裁定」;`validate-acupoint-standard.js` 認得 LR12「針刺方向及深度尚待…審核」。
3. P17 有 97 條同一格要換現值再重出；P21 的 SI14 1 條撤下。
