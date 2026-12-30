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
 *   3. 刪除也要記(deleted),雲端那筆還是「刪的時候看到的那一版」才刪;別台改過就保留。
 *   4. 第一次接上雲端(這台裝置從沒同步過)= 一次性合併:本機每一筆都當待補。覆寫本機之前,原始內容先另存到 <localKey>-before-cloud。
 *      雲端鍵整個不見(重建 / 還原舊備份)也照第一次處理 —— 用本機補回去,絕不因為雲端是空的就清掉本機。
 *   5. 讀不懂雲端那份(壞 JSON / 形狀不對)→ 回報錯誤、不寫雲端,絕不用本機那份蓋掉它。
 *   6. 同一筆兩邊都改過:交給 combine,文字類一律用 keepBoth 兩段都留。2026-12-02 修 bug:原本「時間較新的贏」,
 *      另一台寫的字直接消失、沒有備份。每筆待補記著 base(改的時候是哪一版),雲端還是那一版 = 普通修改,不會重複貼上舊文字。
 *   7. 登出或登入過期(2026-12-30,Ting「照建議做」):本機副本是明文,已經在雲端的就清掉,登入後自動抓回來。
 *      還沒同步的那幾筆不刪(改、刪的標記也留著),由 js/draft-vault-ui.js 說有幾筆。只是斷線、服務掛掉不算登出,不清。
 *
 * 這支只管同步,不管畫面。純函式 reconcile 可在 node 直接測(scripts/validate-cloud-mirror.js)。 */
(function (global) {
  "use strict";

  const stampOf = (stamp, entry) => String((entry && stamp(entry)) || "");

  const SEPARATOR = "\n\n――― 另一台裝置寫的 ―――\n";

  /** 兩邊都改過的文字:兩段都留(新的在前)。一邊已經包含另一邊就用完整的那份。內容是新組出來的就給新時間戳,
   *  不然別台會把它當成自己看過的那一版而蓋掉。f = { text, stamp, created?, union?: [陣列欄位] } */
  function keepBoth(c, l, f, now) {
    const t = (e) => String((e && e[f.text]) || "").trim();
    const [nw, od] = String(l[f.stamp] || "") > String(c[f.stamp] || "") ? [l, c] : [c, l];
    let base = nw, text = t(nw);
    if (t(od) && !t(nw).includes(t(od))) { if (t(od).includes(t(nw))) base = od; text = t(od).includes(t(nw)) ? t(od) : t(nw) + SEPARATOR + t(od); }
    const out = Object.assign({}, base, { [f.text]: text === t(base) ? base[f.text] : text });
    if (f.created && c[f.created] && l[f.created]) out[f.created] = [c[f.created], l[f.created]].sort()[0];
    for (const u of f.union || []) out[u] = [...new Set([...(base[u] || []), ...(nw[u] || []), ...(od[u] || [])])];
    const same = (e) => JSON.stringify(Object.assign({}, e, { [f.created || ""]: 0 })) === JSON.stringify(Object.assign({}, out, { [f.created || ""]: 0 }));
    if (same(c)) return c;
    if (same(l)) return l;
    out[f.stamp] = now || new Date().toISOString();
    return out;
  }

  /** 純函式。cloud/local 都是 { key: entry } 物件。meta = { synced, dirty: {key: {at, base}}, deleted: {key: {at, base}} }(舊版是字串,照收)。 */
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
      if (JSON.stringify(l) === JSON.stringify(c)) continue;
      const base = !firstTime && dirty[k] && typeof dirty[k] === "object" ? String(dirty[k].base || "") : "";
      if (base && base === stampOf(stamp, c)) { out[k] = l; pushed++; continue; }   // 普通修改:雲端還是當時那一版
      if (combine) {
        const m = combine(c, l);
        if (JSON.stringify(m) !== JSON.stringify(c)) { out[k] = m; pushed++; }
      } else if (stampOf(stamp, l) > stampOf(stamp, c)) { out[k] = l; pushed++; }
    }
    for (const k of Object.keys(deleted)) {
      const d = deleted[k];
      const at = stampOf(stamp, out[k]);
      if (out[k] && (d && typeof d === "object" ? at === String(d.base || "") : at <= String(d))) { delete out[k]; removed++; }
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
  const sources = [];   // 每一份鏡像的 getter;登出時要一起處理,所以各檔載入時登記,不等第一次用到
  /** 登出或登入過期。鎖著的 backend(signedOut)是開機時沒有有效通行證;authLost 是開著的時候過期。 */
  function signedOut(b) {
    b = b || global.AcuTingClinicalBackend;
    if (!b) return false;
    if (b.signedOut === true) return true;
    try { return !!(typeof b.state === "function" && b.state().authLost); } catch (_) { return false; }
  }
  const total = (run) => sources.reduce((sum, get) => {
    let r;
    try { const m = get(); if (!m) return sum; r = run(m); } catch (_) { r = { count: 0, unreadable: 1 }; }
    return { count: sum.count + r.count, unreadable: sum.unreadable + r.unreadable };
  }, { count: 0, unreadable: 0 });
  /** 三個都回傳 { count: 還沒同步的筆數, unreadable: 讀不懂所以沒動的份數 }。 */
  const leftAll = () => total((m) => m.left());
  const trimAll = () => total((m) => m.trim());
  const syncAll = () => total((m) => { m.load(); return m.left(); });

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
    let known = {};    // 最後一次跟雲端對過的那一版;本機副本清掉之後,改 / 刪還知道自己是從哪一版改的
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
      if (cloudRaw === null || cloudRaw === undefined || cloudRaw === "") meta.synced = false;   // 雲端鍵不見:用本機補回去,不清本機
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
      if (!meta.synced && loc.raw) {
        // 第一次覆寫本機之前,原始內容另存一份;存不下來就不覆寫(雲端已有合併後的全部內容)
        try { if (storage().getItem(SNAP) === null) storage().setItem(SNAP, loc.raw); }
        catch (_) { return { value: merged, mode: "cloud", error: null, pushed: r.pushed, dropped: r.dropped, removed: r.removed }; }
      }
      try { writeLocal(merged); } catch (_) { /* 本機副本寫不進去不影響雲端正本 */ }
      writeMeta({ synced: true, dirty: {}, deleted: {}, lastSyncAt: new Date().toISOString() });
      known = JSON.parse(JSON.stringify(r.merged));
      if (signedOut(b)) trim();                       // 過期後還在看的分頁:照樣看得到,但不再寫回明文
      result = { value: merged, mode: "cloud", error: null, pushed: r.pushed, dropped: r.dropped, removed: r.removed };
      // backend 寫入成功時鏡像存的就是我們送出去的字串,所以下一次讀到的會是 serialize(merged)。
      last = { cloudRaw: r.cloudChanged ? cfg.serialize(merged) : cloudRaw,
        localRaw: storage().getItem(cfg.localKey), metaRaw: storage().getItem(cfg.metaKey), result };
      return copyOf(result);
    }

    /** 寫:本機先寫並標待補,再同步。changed/deleted 是這次動到的 key。
     *  本機寫不進去 → throw(呼叫端顯示「沒存到」)。雲端沒寫進去 → 不 throw,回傳 mode "cloud-down" + error。 */
    function commit(value, changed, deleted) {
      let prev = {};
      try { prev = cfg.toMap(readLocal().value) || {}; } catch (_) { /* 讀不懂就當沒有上一版:之後會兩份都留 */ }
      const metaBefore = storage().getItem(cfg.metaKey);
      const meta = readMeta();
      const at = new Date().toISOString();
      // 已經待補的保留原本的 base(連改兩次,基準仍是最後一次同步的那一版)
      const mark = (k) => (meta.dirty[k] && typeof meta.dirty[k] === "object" ? { at, base: meta.dirty[k].base } : { at, base: stampOf(cfg.stamp, prev[k] || known[k]) });
      for (const k of changed || []) { meta.dirty[k] = mark(k); delete meta.deleted[k]; }
      for (const k of deleted || []) { meta.deleted[k] = mark(k); delete meta.dirty[k]; }
      // 待補標記一定要先寫成功:標記沒寫進去,新的一筆會被當成「別台刪的」丟掉。配額滿 / 無痕 → throw,什麼都還沒宣稱存到
      storage().setItem(cfg.metaKey, JSON.stringify(meta));
      try { writeLocal(value); }
      catch (e) { if (metaBefore === null) storage().removeItem(cfg.metaKey); else storage().setItem(cfg.metaKey, metaBefore); throw e; }
      last = null;
      let r = load();
      if (r.mode === "cloud-down" && !r.cloudUnreadable && backend()) {
        // 最常見是 409(別的分頁剛寫過):backend 已重抓鏡像,再試一次就會過。
        last = null;
        r = load();
      }
      if (signedOut(backend())) trim();
      return r;
    }

    const SNAP = cfg.localKey + "-before-cloud";
    /** 還沒同步的:從沒同步過 = 本機每一筆;同步過 = 待補與待刪。 */
    function left() {
      const m = readMeta();
      if (m.synced) return { count: Object.keys(m.dirty).length + Object.keys(m.deleted).length, unreadable: 0 };
      try { return { count: Object.keys(cfg.toMap(readLocal().value) || {}).length, unreadable: 0 }; }
      catch (_) { return { count: 0, unreadable: 1 }; }
    }
    /** 規則 7:清掉已經在雲端的本機副本,只留待補的那幾筆。從沒同步過、讀不懂 → 一個字都不動。 */
    function trim() {
      const m = readMeta();
      if (!m.synced) return left();
      let loc;
      try { loc = readLocal(); } catch (_) { return { count: left().count, unreadable: 1 }; }
      const map = cfg.toMap(loc.value) || {}, keep = {};
      for (const k of Object.keys(map)) if (Object.prototype.hasOwnProperty.call(m.dirty, k)) keep[k] = map[k];
      if (Object.keys(keep).length) { if (Object.keys(keep).length < Object.keys(map).length) writeLocal(cfg.fromMap(keep, loc.value)); }
      else if (loc.raw !== null) storage().removeItem(cfg.localKey);
      storage().removeItem(SNAP);
      last = null;
      return left();
    }

    function pending() {
      const m = readMeta();
      return { synced: m.synced, dirty: Object.keys(m.dirty).length, deleted: Object.keys(m.deleted).length, lastSyncAt: m.lastSyncAt };
    }

    return { load, commit, pending, readLocal, left, trim, invalidate: () => { last = null; } };
  }

  global.AcuTingCloudMirror = { reconcile, makeMirror, keepBoth, SEPARATOR, sources, signedOut, leftAll, trimAll, syncAll };
})(typeof window !== "undefined" ? window : globalThis);
