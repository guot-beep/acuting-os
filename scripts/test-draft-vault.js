#!/usr/bin/env node
/* test-draft-vault.js — 草稿加密(PRIV-02;js/draft-vault.js + Worker 的 /__clinical/draft-key)。
 * 真的 handler + auth-store(node:sqlite)發鑰匙,真的 WebCrypto,假的 localStorage。全部虛構文字、虛構通行碼。
 * 兩條底線:鎖住之後 localStorage 沒有讀得懂的草稿;沒存完的內容不會不說一聲就消失。
 * 最後一段把原始碼弄壞,同一套檢查必須變紅。 */
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm"), { pathToFileURL } = require("url");
const { createNodeSqliteAdapter } = require("./lib/kv-node-sqlite-adapter.js");
const ROOT = path.join(__dirname, ".."), SRC = fs.readFileSync(path.join(ROOT, "js/draft-vault.js"), "utf8").replace(/\r\n/g, "\n");
const load = (src) => { const m = { exports: {} }; vm.runInNewContext(src, { module: m, TextEncoder, TextDecoder, btoa, atob, Uint8Array, crypto, JSON, Date, Map, Set, Object, Array, String, Promise, Number, Math }); return m.exports; };
const CASE = "acuting-draft-case-v1", SOAP = "acuting-draft-soap-v1", VAULT = "acuting-draft-vault-v1";
const SECRET_TEXT = "虛構主訴甲乙丙", DAY = 86400000;

function disk() {
  const m = new Map(), s = { full: false, map: m, writes: 0, getItem: (k) => (m.has(k) ? m.get(k) : null), removeItem: (k) => { m.delete(k); },
    setItem: (k, v) => { if (s.full) throw Object.assign(new Error("滿"), { name: "QuotaExceededError" }); s.writes++; m.set(k, String(v)); }, text: () => [...m].join("\n") };
  return s;
}
const draft = (context, text, at) => ({ context, savedAt: at || new Date().toISOString(), newId: "case.x", fields: { chiefComplaint: [text] }, base: { chiefComplaint: [""] } });

async function suite(src, server) {
  const V = load(src), out = [], check = (name, ok, detail) => out.push([name, !!ok, detail]);
  const step = async (name, fn) => { try { await fn(); } catch (e) { check(name, false, e.message); } };
  const tab = (s, getKey, now) => { const v = V.make({ storage: s, crypto, now }); return Object.assign(v, { ready: v.seal(getKey) }); };
  const K1 = await server.key("one"), again = await server.key("one"), K2 = await server.key("two");
  const text = (v, kind, c) => v.all(kind)[c] && v.all(kind)[c].fields.chiefComplaint[0];

  await step("往返", async () => {
    const s = disk(), a = tab(s, () => K1); await a.ready;
    const r = await a.put(CASE, draft("case-7", SECRET_TEXT)); check("寫得進去", r.ok && s.getItem(VAULT));
    check("磁碟上搜不到內容、病例 id、欄位名", !/虛構|case-7|chiefComplaint|case\.x/.test(s.text()), s.text().slice(0, 200));
    const b = tab(s, () => again); await b.ready;
    check("重新登入(重新拿鑰匙)逐字還原", JSON.stringify(b.all(CASE)["case-7"]) === JSON.stringify(a.all(CASE)["case-7"]) && text(b, CASE, "case-7") === SECRET_TEXT);
    b.lock(); check("登出:記憶體清空、密文還在", !Object.keys(b.all(CASE)).length && s.getItem(VAULT));
    check("登出之後寫不進去,也不會變明文", !(await b.put(CASE, draft("x", SECRET_TEXT))).ok && !/虛構/.test(s.text()));
    a.remove(CASE, "case-7"); check("存好之後不留", s.getItem(VAULT) === null);
  });
  await step("沒鑰匙", async () => {
    const s = disk(); let online = false, t = Date.now(); const a = tab(s, () => (online ? K1 : null), () => t); await a.ready;
    const r = await a.put(SOAP, draft("c:new", SECRET_TEXT));
    check("拿不到鑰匙:說沒備份、什麼都不寫、內容在記憶體", !r.ok && r.reason === "no-key" && s.writes === 0 && text(a, SOAP, "c:new") === SECRET_TEXT && a.report().unsaved === 1);
    online = true; t += 6000; await a.retry(); check("連上之後補寫", a.report().unsaved === 0 && s.getItem(VAULT) && !/虛構/.test(s.text()));
  });
  await step("剛失敗就重新登入", async () => {
    const s = disk(), t = Date.now(); let online = false, told = 0; const a = tab(s, () => (online ? K1 : null), () => t); await a.ready;   // 時間不動:一直在 5 秒內
    await a.put(SOAP, draft("c:new", SECRET_TEXT)); a.onChange(() => { told = a.report().unsaved === 0 ? told + 1 : told; });
    online = true; await a.retry(); check("5 秒內自動重試不去撞伺服器", a.report().unsaved === 1 && told === 0);
    await a.seal(() => K1); await a.retry(); check("重新登入:立刻拿鑰匙、補寫,並通知畫面", a.report().open && a.report().unsaved === 0 && told > 0 && !/虛構/.test(s.text()));
    s.full = true; await a.put(SOAP, draft("c:new", "空間不夠時打的")); told = 0; s.full = false; await a.retry(); check("有鑰匙、只是剛才寫不進去:補好也通知", a.report().unsaved === 0 && told > 0);
  });
  await step("剛拿到鑰匙", async () => {
    const s = disk(), a = tab(s, () => K1); await a.ready; await a.put(CASE, draft("old", "舊的一份"));
    let online = false, t = Date.now(); const b = tab(s, () => (online ? K1 : null), () => t); await b.ready; await b.put(CASE, draft("new", "鎖著時打的"));
    online = true; t += 6000; await b.retry(); const c = tab(s, () => K1); await c.ready;
    check("鎖著時打的字補寫進去,原本的草稿也還在", text(c, CASE, "old") === "舊的一份" && text(c, CASE, "new") === "鎖著時打的" && text(b, CASE, "old") === "舊的一份");
  });
  await step("連續打字", async () => {
    const s = disk(), a = tab(s, () => K1); await a.ready; let last;
    for (let i = 0; i < 20; i++) last = a.put(CASE, draft("n", "字" + i)); await last;
    const b = tab(s, () => K1); await b.ready; check("連打 20 次:最後一次在磁碟上,只有一份", text(b, CASE, "n") === "字19" && JSON.parse(s.getItem(VAULT)).items.length === 1);
    const p = a.put(CASE, draft("n", "存檔前")); for (let i = 0; i < 6; i++) await null;   // 讓它走到加密中
    a.remove(CASE, "n"); await p; await a.idle(); check("加密到一半就存好了:不會冒出殘影", s.getItem(VAULT) === null);
  });
  await step("兩個分頁", async () => {
    const s = disk(), a = tab(s, () => K1), b = tab(s, () => K1); await a.ready; await b.ready;
    await a.put(CASE, draft("p", "甲")); await b.put(CASE, draft("q", "乙")); await a.reload();
    check("各寫各的都在", text(a, CASE, "q") === "乙" && text(a, CASE, "p") === "甲" && JSON.parse(s.getItem(VAULT)).items.length === 2);
    b.remove(CASE, "q"); await a.reload(); check("別的分頁存好了,這裡也收掉", !a.all(CASE).q);
  });
  await step("超過 12 份", async () => {
    const s = disk(), a = tab(s, () => K1); await a.ready; for (let i = 0; i < 15; i++) await a.put(CASE, draft("c" + i, "第" + i));
    const b = tab(s, () => K1); await b.ready; check("15 份都在,不默默丟掉最舊的", Object.keys(b.all(CASE)).length === 15);
    s.full = true; const r = await a.put(CASE, draft("c99", "空間不夠")); s.full = false;
    const c = tab(s, () => K1); await c.ready; check("空間不夠:說沒存到,別份不犧牲", !r.ok && Object.keys(c.all(CASE)).length === 15 && a.report().unsaved === 1);
  });
  await step("別人的、壞掉的", async () => {
    const s = disk(), a = tab(s, () => K1); await a.ready; await a.put(CASE, draft("p", SECRET_TEXT));
    const b = tab(s, () => K2); await b.ready; const r = b.report();
    check("換一個使用者:只看到份數", r.others === 1 && !r.own.length && !r.unreadable.length);
    await b.put(CASE, draft("mine", "乙的")); const a2 = tab(s, () => K1); await a2.ready; check("別人寫草稿不會動到我的", text(a2, CASE, "p") === SECRET_TEXT && a2.report().others === 1);
    const v = JSON.parse(s.getItem(VAULT)); v.items.forEach((x) => { x.ct = x.ct.slice(0, 8) + (x.ct[8] === "A" ? "B" : "A") + x.ct.slice(9); }); s.setItem(VAULT, JSON.stringify(v));
    const c = tab(s, () => K1); await c.ready; const bad = c.report();
    check("密文壞掉:不當機、不刪、有列出來", bad.unreadable.length === 1 && JSON.parse(s.getItem(VAULT)).items.length === 2);
    c.discard(bad.unreadable[0].id); check("她按了才刪,而且只刪那一份", JSON.parse(s.getItem(VAULT)).items.length === 1 && !c.report().unreadable.length);
  });
  await step("30 天", async () => {
    const s = disk(), at = (n) => new Date(Date.now() - n * DAY).toISOString(), a = tab(s, () => K1); await a.ready;
    for (const n of [1, 24, 45]) await a.put(CASE, draft("d" + n, "放了" + n, at(n)));
    const b = tab(s, () => K1); await b.ready; const left = Object.fromEntries(b.report().own.map((x) => [x.context, x.daysLeft]));
    check("剩幾天算得對;過期的也還在", left.d1 === 29 && left.d24 === 6 && left.d45 === -15 && text(b, CASE, "d45") === "放了45", left);
    b.keep(b.report().own.find((x) => x.context === "d45").id); const c = tab(s, () => K1); await c.ready;
    check("再留 30 天", c.report().own.find((x) => x.context === "d45").daysLeft === 30);
  });
  await step("舊的明文", async () => {
    const s = disk(); s.map.set(CASE, JSON.stringify({ drafts: { new: draft("new", SECRET_TEXT), c2: draft("c2", "虛構第二份") } })); s.map.set(SOAP, JSON.stringify(draft("c:s", "虛構最早格式")));
    const locked = tab(s, null); await locked.ready; check("還沒登入:明文先不動", s.map.has(CASE));
    const a = tab(s, () => K1); await a.ready;
    check("登入後改寫成密文、明文刪掉、內容都在", !s.map.has(CASE) && !s.map.has(SOAP) && !/虛構/.test(s.text()) && text(a, CASE, "new") === SECRET_TEXT && text(a, CASE, "c2") === "虛構第二份" && text(a, SOAP, "c:s") === "虛構最早格式", s.text().slice(0, 200));
    const f = disk(); f.map.set(CASE, JSON.stringify({ drafts: { new: draft("new", SECRET_TEXT) } })); f.full = true; const b = tab(f, () => K1); await b.ready;
    check("加密沒寫成:明文留著並說出來", f.map.has(CASE) && b.report().plainLeft === true);
  });
  return out;
}

(async () => {
  const mod = (f) => import(pathToFileURL(path.join(ROOT, "src", f)).href);
  const { createClinicalHandler } = await mod("clinical-handler.mjs"), { createAuthStore } = await mod("auth-store.mjs"), { createKvCore } = await mod("clinical-kv-core.mjs");
  const db = createNodeSqliteAdapter(path.join(fs.mkdtempSync(path.join(os.tmpdir(), "acuting-vault-")), "t.db")), core = createKvCore(db, {}), store = createAuthStore(db, {}), logs = [];
  let version = 1;
  const handler = (extra) => createClinicalHandler({ core, ensureSchema: () => core.ensureSchema(), draftSecret: () => store.draftSecret(), authConfigured: true, log: (l) => logs.push(l),
    verify: async (t) => (t ? { ok: true, email: t + "@example.test" } : { ok: false, reason: "no_token" }), ...extra });
  const ask = async (h, headers) => { const r = await h(new Request("https://example.test/__clinical/draft-key", { headers })); return { status: r.status, cache: r.headers.get("cache-control"), ...(await r.json()) }; };
  const server = { key: async (who) => { const r = await ask(handler(), { "cf-access-jwt-assertion": who }); return { owner: r.owner, key: r.key }; } };
  let pass = 0, fail = 0;
  const say = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 300) : ""}`); } };

  /* 發鑰匙的端點 */
  const no = await ask(handler(), {}); say("沒登入 → 401,不給鑰匙", no.status === 401 && !no.key);
  const pp = { verifyToken: async (t) => (t === "v" + version ? { ok: true } : { ok: false, reason: t ? "passphrase_rotated" : "no_token" }), setupRequired: async () => false };
  const k1 = await ask(handler({ passphraseAuth: pp }), { "x-acuting-auth": "v1" }); version = 2;
  const stale = await ask(handler({ passphraseAuth: pp }), { "x-acuting-auth": "v1" }), k2 = await ask(handler({ passphraseAuth: pp }), { "x-acuting-auth": "v2" });
  say("換通行碼:舊通行證拿不到,新的拿到同一把(舊草稿打得開)", k1.status === 200 && stale.status === 401 && !stale.key && k2.key === k1.key && k2.owner === k1.owner);
  say("鑰匙 32 位元組、不准快取", Buffer.from(k1.key, "base64").length === 32 && k1.cache === "no-store");
  const one = await server.key("one"), two = await server.key("two"); say("每個身分不同把;標籤看不出是誰", one.key !== two.key && one.owner !== two.owner && !/one|example/.test(one.owner));
  say("來源秘密不是簽通行證那一把", (await store.draftSecret()) !== (await store.tokenSecret()));
  say("沒設來源 → 503", (await ask(handler({ draftSecret: undefined }), { "cf-access-jwt-assertion": "one" })).status === 503);
  say("log 不印鑰匙", logs.some((l) => /draft-key 200/.test(l)) && !logs.some((l) => l.includes(k1.key) || l.includes(one.key)));

  for (const [name, ok, detail] of await suite(SRC, server)) say(name, ok, detail);

  /* 負控:弄壞一處,至少一條要變紅 */
  const breaks = {
    "拿不到鑰匙就寫明文": ['return { ok: false, reason: "no-key" };', 'storage().setItem(entry.kind, JSON.stringify(entry.draft)); return { ok: false, reason: "no-key" };'],
    "編號用原文": ["b64(await cryptoOf().subtle.sign(\"HMAC\", keys.name, enc.encode(nameOf(kind, context)))).slice(0, 22)", "nameOf(kind, context)"],
    "登出不丟內容": ["owner = \"\"; book.clear();", "owner = \"\";"],
    "存好之後又寫回來": ["if (entry.removed) return { ok: true };             //", "//"],
    "打不開就刪": ["bad.push({ id: item.id, at: item.at, kept: item.kept }); continue;", "discard(item.id); continue;"],
    "明文不看結果就刪": ["if (ok && storage().getItem(kind) === raw)", "if (true)"],
    "別人的當成打不開": ["if (item.owner !== owner) { foreign++; continue; }", ""],
    "蓋掉別份": ["writeItems([item, ...readItems().filter((x) => x.id !== item.id)]);", "writeItems([item]);"],
    "登入後還在等 5 秒": ["fetchKey = getKey || null; triedAt = -Infinity;", "fetchKey = getKey || null;"],
    "補寫好了不說": ["if (r.some((x) => x.ok)) changed();", ""],
    "拿到鑰匙不先讀舊的": ["if (!hadKeys) await load();", ""],
  };
  for (const [name, [a, b]] of Object.entries(breaks)) {
    if (SRC.split(a).length !== 2) { say(`負控「${name}」沒有換到東西`, false); continue; }
    say(`負控「${name}」要變紅`, (await suite(SRC.replace(a, () => b), server)).some(([, ok]) => !ok));
  }

  /* 接線:草稿只能走草稿庫 */
  const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8"), html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), at = (f) => html.indexOf(`src="${f}"`);
  say("app.js 不自己把草稿寫進 localStorage", !/localStorage\.setItem\((key|CASE_DRAFT_KEY|SOAP_DRAFT_KEY)/.test(app) && /AcuTingDraftVault\.put\(/.test(app));
  say("載入順序:草稿庫 → 雲端接頭 → 草稿畫面 → app.js", at("js/draft-vault.js") > 0 && at("js/draft-vault.js") < at("js/clinical-sqlite-backend.js") && at("js/clinical-sqlite-backend.js") < at("js/draft-vault-ui.js") && at("js/draft-vault-ui.js") < at("app.js"));
  say("就地登入後重新拿鑰匙再補寫", /setInfo\(\{ authLost: false \}\); backend\.markStale\(\); onChange\(backend\.state\(\)\);\s+if \(vault\) vault\.seal\(draftKeyGetter\(transport\)\)\.then\(\(\) => vault\.retry\(\)\);/.test(fs.readFileSync(path.join(ROOT, "js/clinical-sqlite-backend.js"), "utf8")));
  say("Worker 有給鑰匙來源", /draftSecret: \(\) => createAuthStore\(db, \{\}\)\.draftSecret\(\)/.test(fs.readFileSync(path.join(ROOT, "src/worker.mjs"), "utf8")));
  console.log(`test-draft-vault: ${pass} PASS / ${fail} FAIL`);
  process.exitCode = fail ? 1 : 0;
})().catch((e) => { console.error("FAIL " + (e.stack || e)); process.exitCode = 1; });
