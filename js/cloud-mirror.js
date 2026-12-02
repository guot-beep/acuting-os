/* AcuTing OS — cloud-mirror.js:把「只存在這台瀏覽器」的小資料搬到病例同一本雲端,本機留副本。
 *
 * 為什麼(Phase A5,Ting 2026-12-02「做 Phase A」;設計見 docs/CLINICAL_LEARNING_OS_REVIEW_20261202.md):
 *   「我的臨床筆記」(穴/藥/方卡上的心得)與「知識缺口」原本只存在 localStorage ——
 *   手機寫的電腦看不到,清快取就沒了。病例早已在雲端 D1(AcuTingClinicalBackend),
 *   這裡讓這兩份走同一個 readKey/writeKey、同一個通行碼。
 *
 * 規則(每一條都對應一個會掉資料的情境):
 *   1. 本機先寫、再寫雲端。雲端寫不進去(沒登入、409、斷線)時,本機那份標成「待補」(dirty),
 *      下一次讀到雲端時自動補上去。所以雲端沒接上不會讓她寫的字消失。
 *   2. 「本機有、雲端沒有」的一筆,只有在它是待補時才推上去;否則代表別台裝置刪掉了,本機跟著丟。
 *      判斷靠「待補」清單,不靠時間戳比大小 —— 手機和電腦的時鐘差幾分鐘,就會讓刪掉的筆記復活。
 *   3. 刪除也要記(deleted),雲端那筆沒比刪除時間新才刪;不記的話,雲端寫失敗後下一次同步會把它帶回來。
 *   4. 第一次接上雲端(這台裝置從沒同步過)= 一次性合併:本機每一筆都當待補,雲端有較新的就留雲端的。
 *   5. 讀不懂雲端那份(壞 JSON / 形狀不對)→ 回報錯誤、不寫雲端,絕不用本機那份蓋掉它。
 *   6. 同一筆兩邊都改過:時間較新的贏(可以給 combine 自訂,例如知識缺口的次數取大的)。
 *
 * 這支只管同步,不管畫面。純函式 reconcile 可在 node 直接測(scripts/validate-cloud-mirror.js)。 */
(function (global) {
  "use strict";

  const stampOf = (stamp, entry) => String((entry && stamp(entry)) || "");

  /** 純函式。cloud/local 都是 { key: entry } 物件。meta = { synced, dirty: {key: iso}, deleted: {key: iso} }。 */
  function reconcile(cloud, local, meta, opts) {
    cloud = cloud || {}; local = local || {}; meta = meta || {};
    const stamp = (opts && opts.stamp) || ((e) => e && e.updated_at);
    const combine = opts && opts.combine;
    const firstTime = !meta.synced;
    const dirty = meta.dirty || {};
    const deleted = meta.deleted || {};
    const out = Object.assign({}, cloud);
    let pushed = 0, dropped = 0, removed = 0;
    for (const k of Object.keys(local)) {
      const l = local[k], c = cloud[k];
      const isDirty = firstTime || Object.prototype.hasOwnProperty.call(dirty, k);
      if (!c) {
        if (isDirty) { out[k] = l; pushed++; } else dropped++;
        continue;
      }
      if (!isDirty) continue;                                   // 沒動過的本機副本:雲端為準
      if (combine) {
        const m = combine(c, l);
        if (JSON.stringify(m) !== JSON.stringify(c)) { out[k] = m; pushed++; }
      } else if (stampOf(stamp, l) > stampOf(stamp, c)) { out[k] = l; pushed++; }
    }
    for (const k of Object.keys(deleted)) {
      if (out[k] && stampOf(stamp, out[k]) <= String(deleted[k])) { delete out[k]; removed++; }
    }
    return { merged: out, cloudChanged: pushed + removed > 0, pushed, dropped, removed };
  }

  /* cfg:
   *   cloudKey   雲端鍵(不要用 acuting-clinical- 開頭:那個前綴的 409 備份會落在病例的衝突備份格)
   *   localKey   本機副本鍵(沿用原本的 localStorage 鍵,舊資料就是第一次合併的來源)
   *   metaKey    本機同步狀態鍵
   *   parse(raw) → value(壞了就 throw)   serialize(value) → string
   *   toMap(value) → {key: entry}         fromMap(map, baseValue) → value
   *   stamp(entry) → iso                  combine(cloudEntry, localEntry) → entry(可省)
   *   backend() → AcuTingClinicalBackend 或 null;storage() → localStorage */
  function makeMirror(cfg) {
    const storage = cfg.storage || (() => global.localStorage);
    const backend = cfg.backend || (() => {
      const b = global.AcuTingClinicalBackend;
      return b && typeof b.readKey === "function" && typeof b.writeKey === "function" ? b : null;
    });

    function readMeta() {
      try {
        const m = JSON.parse(storage().getItem(cfg.metaKey) || "null");
        if (m && typeof m === "object") return { synced: !!m.synced, dirty: m.dirty || {}, deleted: m.deleted || {}, lastSyncAt: m.lastSyncAt || null };
      } catch (_) { /* 壞掉 = 當成從沒同步過:下一次是合併,不會丟資料(方向安全) */ }
      return { synced: false, dirty: {}, deleted: {}, lastSyncAt: null };
    }
    function writeMeta(m) { try { storage().setItem(cfg.metaKey, JSON.stringify(m)); } catch (_) { /* 寫不進去 = 下次多推一次,不丟 */ } }

    function readLocal() {
      const raw = storage().getItem(cfg.localKey);
      if (raw === null || raw === "") return { value: cfg.parse(null), raw: null };
      return { value: cfg.parse(raw), raw };            // 壞了讓 parse throw,呼叫端決定唯讀
    }
    function writeLocal(value) { storage().setItem(cfg.localKey, cfg.serialize(value)); }

    const copyOf = (r) => Object.assign({}, r, { value: JSON.parse(JSON.stringify(r.value)) });
    let last = null;   // { cloudRaw, localRaw, metaRaw, result } —— 同樣的輸入不重算

    /** 讀 + 同步。回傳 { value, mode, error }:
     *   mode "local"      沒有雲端服務(純本機)
     *   mode "cloud"      雲端讀到了,本機已與雲端一致(或待補已推上去)
     *   mode "cloud-down" 有雲端服務但讀不到 / 寫不進去:value 是本機副本,待補留著
     *   error            給畫面看的原因(cloud-down 或雲端那份讀不懂) */
    function load() {
      const loc = readLocal();
      const b = backend();
      if (!b) return { value: loc.value, mode: "local", error: null };
      let cloudRaw;
      try { cloudRaw = b.readKey(cfg.cloudKey); }
      catch (e) { return { value: loc.value, mode: "cloud-down", error: "雲端讀不到(" + String((e && e.message) || e).split("\n")[0] + ")" }; }
      const metaRaw = storage().getItem(cfg.metaKey);
      if (last && last.cloudRaw === cloudRaw && last.localRaw === loc.raw && last.metaRaw === metaRaw) return copyOf(last.result);   // 呼叫端會改 value,快取要給副本
      let cloudValue;
      try { cloudValue = cfg.parse(cloudRaw); }
      catch (e) {
        return { value: loc.value, mode: "cloud-down", error: "雲端那份讀不懂(" + String((e && e.message) || e) + "),不會覆蓋它", cloudUnreadable: true };
      }
      const meta = readMeta();
      const r = reconcile(cfg.toMap(cloudValue), cfg.toMap(loc.value), meta, { stamp: cfg.stamp, combine: cfg.combine });
      const merged = cfg.fromMap(r.merged, cloudValue);
      let result;
      if (r.cloudChanged) {
        try {
          b.writeKey(cfg.cloudKey, cfg.serialize(merged));
        } catch (e) {
          // 推不上去:本機保留原狀與待補清單,下一次再試。畫面看到的是合併後的樣子(本機的字沒丟)。
          result = { value: merged, mode: "cloud-down", error: "雲端沒存到(" + String((e && e.message) || e).split("\n")[0] + "),這台裝置留著副本,下次自動補上" };
          return result;
        }
      }
      try { writeLocal(merged); } catch (_) { /* 本機副本寫不進去不影響雲端正本 */ }
      writeMeta({ synced: true, dirty: {}, deleted: {}, lastSyncAt: new Date().toISOString() });
      result = { value: merged, mode: "cloud", error: null, pushed: r.pushed, dropped: r.dropped, removed: r.removed };
      // backend 寫入成功時鏡像存的就是我們送出去的字串,所以下一次讀到的會是 serialize(merged)。
      last = { cloudRaw: r.cloudChanged ? cfg.serialize(merged) : cloudRaw,
        localRaw: storage().getItem(cfg.localKey), metaRaw: storage().getItem(cfg.metaKey), result };
      return copyOf(result);
    }

    /** 寫:本機先寫並標待補,再同步。changed/deleted 是這次動到的 key。
     *  本機寫不進去 → throw(呼叫端顯示「沒存到」)。雲端沒寫進去 → 不 throw,回傳 mode "cloud-down" + error。 */
    function commit(value, changed, deleted) {
      writeLocal(value);                                   // 配額滿 / 無痕 → throw,一個字都還沒宣稱存到
      const meta = readMeta();
      const now = new Date().toISOString();
      for (const k of changed || []) { meta.dirty[k] = now; delete meta.deleted[k]; }
      for (const k of deleted || []) { meta.deleted[k] = now; delete meta.dirty[k]; }
      writeMeta(meta);
      last = null;
      let r = load();
      if (r.mode === "cloud-down" && !r.cloudUnreadable && backend()) {
        // 最常見是 409(別的分頁剛寫過):backend 已重抓鏡像,再試一次就會過。
        last = null;
        r = load();
      }
      return r;
    }

    function pending() {
      const m = readMeta();
      return { synced: m.synced, dirty: Object.keys(m.dirty).length, deleted: Object.keys(m.deleted).length, lastSyncAt: m.lastSyncAt };
    }

    return { load, commit, pending, readLocal, invalidate: () => { last = null; } };
  }

  global.AcuTingCloudMirror = { reconcile, makeMirror };
})(typeof window !== "undefined" ? window : globalThis);
