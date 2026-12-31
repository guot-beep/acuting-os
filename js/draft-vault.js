/* draft-vault.js — 沒存完的病例 / SOAP 草稿放哪裡(PRIV-02,Ting 2026-12-29 核准;設計:docs/PRIV02_DRAFT_SAFETY_DESIGN_2026-12-29.md)。
 *
 * 兩條底線:鎖住之後,這台裝置上不留讀得懂的草稿;沒存完的內容不會不說一聲就消失。
 *   sealed  有病例服務(雲端):AES-GCM 加密後才寫進 localStorage。鑰匙由 Worker 發給通過認證的瀏覽器,只在記憶體。
 *           拿不到鑰匙 → 草稿只留在記憶體,put() 回 ok:false,由畫面說「現在沒有備份」。絕不退回明文。
 *   plain   沒有病例服務(本機開檔):病例本身就是明文 localStorage,草稿照舊寫在旁邊。
 *
 * 讀是同步的(all):解開的草稿放在記憶體;寫是非同步的(put 回 Promise),同一個分頁排隊寫。
 * 新的儲存鍵:還開著的舊版網頁不認得密文,共用同一格會把整份蓋掉。
 * 密文外面只露出:編號(HMAC,看不出是哪個病例)、時間、擁有者標籤。刪除一律由呼叫端(她按過)決定,這裡不自動清。 */
(function (global) {
  "use strict";
  const VAULT_KEY = "acuting-draft-vault-v1";
  const LEGACY_KEYS = ["acuting-draft-case-v1", "acuting-draft-soap-v1"];
  const KEEP_DAYS = 30, WARN_DAYS = 7, DAY = 86400000;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = (buf) => { let s = ""; for (const b of new Uint8Array(buf)) s += String.fromCharCode(b); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  function make(env) {
    const storage = () => env.storage || global.localStorage;
    const cryptoOf = () => env.crypto || global.crypto;
    const now = env.now || (() => Date.now());
    let mode = "plain", fetchKey = null, keys = null, owner = "", triedAt = -Infinity;
    let unreadable = [], others = 0, plainLeft = false, tail = Promise.resolve();
    const book = new Map();            // kind|context → { kind, context, draft, id, at, kept, ver, saved, removed }
    const listeners = [];
    const nameOf = (kind, context) => `${kind}|${context}`;
    const changed = () => listeners.forEach((f) => { try { f(); } catch (_) { /* 畫面壞了不能害存草稿 */ } });
    const queue = (job) => { const p = tail.then(job); tail = p.catch(() => {}); return p; };

    /* ---- 磁碟 ---- */
    function readItems() {
      try { const v = JSON.parse(storage().getItem(VAULT_KEY) || "null"); return v && Array.isArray(v.items) ? v.items : []; } catch (_) { return []; }
    }
    function writeItems(items) {
      if (items.length) storage().setItem(VAULT_KEY, JSON.stringify({ v: 1, items })); else storage().removeItem(VAULT_KEY);
    }
    function legacyDrafts(kind) {
      try {
        const p = JSON.parse(storage().getItem(kind) || "null");
        if (p && p.fields) return { [p.context]: p };      // 最早的格式:只有一格
        return (p && p.drafts) || {};
      } catch (_) { return {}; }
    }

    /* ---- 鑰匙 ---- */
    async function ensureKeys() {
      if (keys) return true;
      if (!fetchKey || now() - triedAt < 5000) return false;
      triedAt = now();
      let r = null;
      try { r = fetchKey(); } catch (_) { r = null; }
      const subtle = cryptoOf() && cryptoOf().subtle;
      if (!r || !r.key || !subtle) return false;
      try {
        const root = await subtle.importKey("raw", unb64(r.key), "HKDF", false, ["deriveKey"]);
        const from = (info) => ({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc.encode(info) });
        keys = {
          seal: await subtle.deriveKey(from("draft-seal"), root, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]),
          name: await subtle.deriveKey(from("draft-name"), root, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"]),
        };
        owner = String(r.owner || "");
        return true;
      } catch (_) { keys = null; return false; }
    }
    const idFor = async (kind, context) => b64(await cryptoOf().subtle.sign("HMAC", keys.name, enc.encode(nameOf(kind, context)))).slice(0, 22);
    async function seal(entry) {
      const iv = cryptoOf().getRandomValues(new Uint8Array(12));
      const ct = await cryptoOf().subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(entry.id) }, keys.seal, enc.encode(JSON.stringify({ kind: entry.kind, draft: entry.draft })));
      return { id: entry.id, owner, at: entry.at, ...(entry.kept ? { kept: entry.kept } : {}), iv: b64(iv), ct: b64(ct) };
    }
    async function unseal(item) {
      const raw = await cryptoOf().subtle.decrypt({ name: "AES-GCM", iv: unb64(item.iv), additionalData: enc.encode(item.id) }, keys.seal, unb64(item.ct));
      return JSON.parse(dec.decode(raw));
    }

    /* ---- 寫 ---- */
    async function flush(entry) {
      if (entry.removed || entry.saved) return { ok: true };
      const hadKeys = !!keys;
      if (!(await ensureKeys())) return { ok: false, reason: "no-key" };
      if (!hadKeys) await load();                           // 剛拿到鑰匙:先讀磁碟上的,才不會不知道有舊草稿
      try {
        entry.id = entry.id || await idFor(entry.kind, entry.context);
        const ver = entry.ver, item = await seal(entry);
        if (entry.removed) return { ok: true };             // 加密到一半她存好或捨棄了
        writeItems([item, ...readItems().filter((x) => x.id !== item.id)]);
        if (entry.ver === ver) entry.saved = true;          // 中途又打字:後面還排著一次
        return { ok: true };
      } catch (e) { return { ok: false, reason: (e && e.name) || "Error" }; }
    }
    function put(kind, draft) {
      if (mode === "plain") {
        try { storage().setItem(kind, JSON.stringify({ drafts: { ...legacyDrafts(kind), [draft.context]: draft } })); return Promise.resolve({ ok: true }); }
        catch (e) { return Promise.resolve({ ok: false, reason: (e && e.name) || "Error" }); }
      }
      const name = nameOf(kind, draft.context);
      const entry = book.get(name) || { kind, context: draft.context, ver: 0 };
      Object.assign(entry, { draft, at: draft.savedAt, kept: undefined, ver: entry.ver + 1, saved: false });
      book.set(name, entry);
      return queue(() => flush(entry));
    }
    function remove(kind, context) {
      if (mode === "plain") {
        try {
          const rest = legacyDrafts(kind); delete rest[context];
          if (Object.keys(rest).length) storage().setItem(kind, JSON.stringify({ drafts: rest })); else storage().removeItem(kind);
        } catch (_) { /* 盡力而為 */ }
        return;
      }
      const entry = book.get(nameOf(kind, context));
      if (!entry) return;
      entry.removed = true;
      book.delete(nameOf(kind, context));
      if (entry.id) discard(entry.id); else changed();
    }
    /** 刪掉一份(含打不開的)。只有她按過才會走到這裡。 */
    function discard(id) {
      for (const [name, e] of book) if (e.id === id) { e.removed = true; book.delete(name); }
      unreadable = unreadable.filter((x) => x.id !== id);
      try { writeItems(readItems().filter((x) => x.id !== id)); } catch (_) { /* 變短不會超出空間 */ }
      changed();
    }
    /** 再留 30 天。 */
    function keep(id) {
      const kept = new Date(now()).toISOString();
      for (const e of book.values()) if (e.id === id) e.kept = kept;
      unreadable.forEach((x) => { if (x.id === id) x.kept = kept; });
      writeItems(readItems().map((x) => (x.id === id ? { ...x, kept } : x)));
      changed();
    }

    /* ---- 讀 ---- */
    async function load() {
      if (!keys) return;
      for (let round = 0; round < 5; round++) {
        const raw = storage().getItem(VAULT_KEY), items = readItems(), bad = [], seen = new Set();
        let foreign = 0;
        for (const item of items) {
          if (item.owner !== owner) { foreign++; continue; }
          let v;
          try { v = await unseal(item); if (!v.draft || !v.draft.fields) throw new Error("shape"); }
          catch (_) { bad.push({ id: item.id, at: item.at, kept: item.kept }); continue; }
          const name = nameOf(v.kind, v.draft.context), mine = book.get(name);
          seen.add(name);
          if (mine && (!mine.saved || String(mine.at) > String(item.at))) continue;   // 這個分頁有更新的
          if (storage().getItem(VAULT_KEY) !== raw) break;                              // 解密途中磁碟變了,下一輪重來
          book.set(name, { kind: v.kind, context: v.draft.context, draft: v.draft, id: item.id, at: item.at, kept: item.kept, ver: 0, saved: true });
        }
        if (storage().getItem(VAULT_KEY) !== raw) continue;
        for (const [name, e] of book) if (e.saved && !seen.has(name)) book.delete(name);   // 別的分頁存好或捨棄了
        unreadable = bad; others = foreign;
        break;
      }
      await adoptPlain();
      changed();
    }
    /** 舊的明文草稿改寫成密文;讀回來解得開、內容一樣,才刪明文。 */
    async function adoptPlain() {
      plainLeft = false;
      for (const kind of LEGACY_KEYS) {
        const raw = storage().getItem(kind);
        if (raw === null) continue;
        let ok = true;
        for (const [context, d] of Object.entries(legacyDrafts(kind))) {
          if (!d || !d.fields) continue;
          const name = nameOf(kind, context), mine = book.get(name);
          if (mine && String(mine.at) >= String(d.savedAt || "")) continue;
          const entry = { kind, context, draft: { ...d, context }, at: d.savedAt || new Date(now()).toISOString(), ver: 1, saved: false };
          book.set(name, entry);
          ok = (await flush(entry)).ok && ok;
          try {
            const back = readItems().find((x) => x.id === entry.id);
            ok = ok && !!back && (entry.removed || JSON.stringify((await unseal(back)).draft) === JSON.stringify(entry.draft));
          } catch (_) { ok = false; }
        }
        if (ok && storage().getItem(kind) === raw) storage().removeItem(kind); else plainLeft = true;
      }
    }

    return {
      /** 這份網頁有病例服務:從此只寫密文。getKey 是同步的,回 { owner, key } 或 null;沒登入就不給。 */
      seal(getKey) { mode = "sealed"; fetchKey = getKey || null; triedAt = -Infinity; return queue(async () => { if (await ensureKeys()) await load(); }); },
      put, remove, discard, keep,
      all(kind) {
        if (mode === "plain") return legacyDrafts(kind);
        return Object.fromEntries([...book.values()].filter((e) => e.kind === kind).map((e) => [e.context, e.draft]));
      },
      /** 沒寫成的再試一次。 */
      retry() {
        const left = [...book.values()].filter((e) => !e.saved);
        return Promise.all(left.map((e) => queue(() => flush(e)))).then((r) => { if (r.some((x) => x.ok)) changed(); return r; });   // 補寫成了要說,畫面才收得掉警告
      },
      reload: () => queue(load),
      idle: () => tail,
      /** 登出:丟掉鑰匙與解開的內容。 */
      lock() { keys = null; fetchKey = null; owner = ""; book.clear(); unreadable = []; others = 0; changed(); },
      report() {
        const left = (e) => KEEP_DAYS - Math.floor((now() - Math.max(Date.parse(e.at) || 0, Date.parse(e.kept) || 0)) / DAY);
        const own = mode === "plain" ? [] : [...book.values()].map((e) => ({ id: e.id, kind: e.kind, context: e.context, draft: e.draft, at: e.at, daysLeft: left(e), saved: e.saved }));
        return { mode, open: !!keys, own, unreadable: unreadable.map((e) => ({ ...e, daysLeft: left(e) })), others, plainLeft, unsaved: own.filter((e) => !e.saved).length };
      },
      onChange: (f) => { listeners.push(f); },
      get owner() { return owner; },
    };
  }

  const api = { make, VAULT_KEY, LEGACY_KEYS, KEEP_DAYS, WARN_DAYS };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  const vault = make({});
  global.AcuTingDraftVault = Object.assign(vault, { VAULT_KEY, LEGACY_KEYS, KEEP_DAYS, WARN_DAYS });
  // 別的分頁寫了草稿、存好了、或舊版網頁又寫了明文
  global.addEventListener("storage", (e) => { if (e.key === VAULT_KEY || LEGACY_KEYS.includes(e.key)) vault.reload(); });
  global.addEventListener("pagehide", () => { vault.retry(); });
  global.document.addEventListener("visibilitychange", () => { if (global.document.visibilityState === "hidden") vault.retry(); });
})(typeof window !== "undefined" ? window : globalThis);
