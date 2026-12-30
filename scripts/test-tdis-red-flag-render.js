#!/usr/bin/env node
/* 中醫病名卡(診斷頁「中醫病名」)要印出每張卡自己的急症紅旗,兩種語言模式都要。
 * 起因(2026-12-23):renderTdis 從來沒印 red_flags_*,只在「沒有紅旗」時掛標記 —— 159 張卡的紅旗有資料、
 * 畫面上卻看不到,也看不出來有。資料驗證器全綠,因為它們不看畫面。
 *
 * 跑的是整支 js/knowledge.js + 正式 bundle:按下「中醫病名」,再讀 conditionGrid 的 HTML,不是複製品。
 * 期望值取自來源檔 data/pathology/tdis_registry.json,所以「來源 → bundle → 畫面」哪一段斷了都會紅。
 *   F1 張數、紅旗句數大於 0(抓到 0 = 測試失明,算失敗)   F2 每一條紅旗的完整句子都在畫面上
 *   F3 沒有 [object Object] / undefined                    F4 有急迫等級的都印得出標籤,不是裸 enum
 *   F5 沒有紅旗的卡才掛標記,有紅旗的不掛                  F6 正文與滑過去的提示都沒有檔案路徑、記錄 id
 *   F7 沒有一條寫「119」(使用者在美國,要打 911;原有 15 張,Ting 2026-12-23 核准改字)
 *   F8 來源欄自稱沒查證的卡,清單開頭要寫「紅旗來源尚未查證」(只有補寫部分待查的寫「部分」);其他卡不准有。
 *      這一條連病症卡一起查:兩種卡走同一個 redFlagRows(病症卡 111 張,Ting 2026-12-23 核准)
 *   F9 病症卡:登記檔記著「找過官方來源、沒找到」的那一條紅旗,後面要寫「查無官方出處」(37 條,Ting 2026-12-23 核准);
 *      有出處的(含白名單以外補上的 non_whitelist_evidence)、登記檔位置對不上的,都不准標
 * 負控在最後:拿掉渲染、弄壞物件形狀、拿掉標籤查表、拿掉來源改寫、把 911 換回 119、拿掉來源標示、
 * 拿掉標示的判斷、把「部分」當整份、把整份當「部分」,每一種都要被抓到。
 *
 * 用法:node scripts/test-tdis-red-flag-render.js */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const MODES = ["bilingual", "english"];

const K = require("./lib/load-knowledge.js").loadKnowledge();
if (!K) { console.error("FAIL 知識分片載入失敗 —— 先跑 node scripts/build-data.js"); process.exit(1); }
const SRC = fs.readFileSync(path.join(ROOT, "js/knowledge.js"), "utf8").replace(/\r\n/g, "\n");
const records = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pathology/tdis_registry.json"), "utf8")).records;

/* ---- 最小 DOM:任何 id 第一次被問到就給一個空殼(作法同 validate-condition-sources.js) ---- */
function stub() {
  return {
    innerHTML: "", textContent: "", value: "", placeholder: "", style: {}, dataset: {}, options: [], children: [], listeners: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener(type, fn) { this.listeners[type] = fn; }, removeEventListener() {},
    setAttribute() {}, getAttribute() { return null; }, appendChild() {}, append() {}, insertAdjacentHTML() {},
    querySelector() { return null; }, querySelectorAll() { return []; }, closest() { return null; }, remove() {},
  };
}
/** 用指定語言開診斷頁,回傳 cards(類型):按下那個類型的按鈕(不給 = 剛打開的「全部」),讀出 { 卡片 id → 那張卡的 HTML }。 */
function openDx(source, mode) {
  const hosts = {}, body = stub();
  Object.assign(body.dataset, { activeWs: "condition", contentMode: mode });   // 其他分頁不畫,省時間
  const document = {
    body, addEventListener() {}, dispatchEvent() {}, createElement: stub,
    getElementById: (id) => (hosts[id] ||= stub()), querySelector: () => null, querySelectorAll: () => [],
  };
  const localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  const window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, location: { hash: "#ws/condition" }, localStorage,
    AcuTingDrugTargets: require("../js/drug-target-query.js") };
  const ctx = vm.createContext({ document, window, localStorage, console, setTimeout, clearTimeout, contentMode: mode, ACUTING_KNOWLEDGE: K });
  vm.runInContext(source, ctx, { filename: "js/knowledge.js" });
  return (type) => {
    if (type) hosts.dxTypeBar.listeners.click({ target: { closest: () => ({ dataset: { dxType: type } }) } });
    const cards = new Map();
    for (const m of hosts.conditionGrid.innerHTML.matchAll(/<article [^>]*data-record-id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) {
      if (cards.has(m[1])) throw new Error(`${m[1]} 在畫面上出現兩次`);
      cards.set(m[1], m[2]);
    }
    return cards;
  };
}

const unesc = (h) => h.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const plain = (h) => unesc(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const squash = (s) => String(s).replace(/\s+/g, " ").trim();
const flagsOf = (r, mode) => (mode === "english" ? r.red_flags_en : r.red_flags_zh) || [];
const isObj = (v) => !!v && typeof v === "object";
const sentences = (v) => (isObj(v) ? [v.finding, v.recommended_action] : [v]).map(squash);
const nameOf = new Map([...K.conditionCanon.records, ...records].map((r) => [r.id, r]));
const INTERNAL = /\bdata\/[a-z_]+\/|\.json\b|\b(?:rf|cond|tdis|sym|pattern)\.[a-z0-9_]+/;

/* F8 的期望值不抄渲染端的規則。要不要標:另一套詞彙(not … verified / unverified / source-check / 未查證)。
 * 每一行都只是承認沒查、或「找過課件、沒找到」的卡,不准寫「部分」—— 那會讓沒查過的看起來像查過一半。 */
const noteOf = (r) => Object.entries(r.field_sources || {}).filter(([k]) => /red_flag/.test(k)).flatMap(([, v]) => v).join("\n");
const isOpen = (r) => /\bnot\b[^.;]{0,40}\bverified\b|unverified|source-check\b|未查證|待查/i.test(noteOf(r));
const onlyAdmits = (r) => noteOf(r).split("\n").every((s) => /^(?:established|clinical judgment|searched|checked|curriculum\/ )/i.test(s));
const LABEL = {
  bilingual: { all: "紅旗來源尚未查證", part: "部分紅旗來源尚未查證", none: "" },
  english: { all: "Red flag source not yet verified", part: "Some red flag sources not yet verified", none: "" },
};
/* 來源欄的每一種寫法放一張假卡(只在這支測試的記憶體裡),該標什麼是 2026-12-23 逐張讀過 194 張真卡後人工定的。
 * 不點名真卡:真卡的來源補好之後標示本來就該消失,測試不該因此變紅。 */
const SHAPES = [
  ["all", "established biomedical knowledge, not source-verified — flag for Ting to source-check"],
  ["all", "Clinical judgment based on established complications (growth) — established biomedical knowledge, not source-verified — flag for Ting to source-check"],
  ["all", "established biomedical knowledge (overlap is documented in StatPearls NBK537274), not individually source-verified line by line — flag for Ting to source-check"],
  ["all", "Some Doctor's Note: Why This Is an Emergency (retrieved 2026-08) — flagged for Ting to source-check against AUA guideline"],
  ["all", "Clinic One / Clinic Two comparison of two injuries (night pain); established biomedical knowledge for the DVT flag — flag for Ting to source-check"],
  ["all", "Searched curriculum/ for 癰/abscess: no dedicated red-flag content found. Flags below are established clinical knowledge, not curriculum or whitelist-verified — flag for Ting to source-check"],
  ["all", "established clinical knowledge, not curriculum or whitelist-verified — flag for Ting to source-check; curriculum/conditions/STY.DOC#p1 was checked and does not itself state these red flags"],
  ["part", ["StatPearls: Lung Abscess (NBK555920)", "established biomedical knowledge (empyema) — not source-verified, flag for Ting to source-check"]],
  ["part", ["established biomedical knowledge (acute exacerbation) — not source-verified, flag for Ting to source-check", "NORD: Alpha-1 Antitrypsin Deficiency — liver disease association"]],
  ["part", "StatPearls NBK470299 (red flags: trauma, fever); established biomedical knowledge for the septic flag — flag for Ting to source-check"],
  ["part", "curriculum/conditions/2 Dizziness.docx#p22 (\"When to refer to ER\": double vision), elaborated with established clinical knowledge — flag for Ting to source-check the added elaboration"],
  ["none", "StatPearls: Lung Abscess (NBK555920, retrieved 2026-08)"],
  ["none", undefined],
].map(([kind, note], i) => ({ kind, id: `cond.label_shape_${i}`, name_zh: `測試 ${i}`, name_en: `Test ${i}`, red_flags_zh: ["紅旗"], red_flags_en: ["flag"], field_sources: { red_flags_zh: note, red_flags_en: note } }));
const conditions = [...K.conditionCanon.records];
K.conditionCanon.records.push(...SHAPES);
const kindOf = new Map(SHAPES.map((r) => [r.id, r.kind]));

/* F9 的期望值從來源檔算:用紅旗文字去登記檔找同一張卡的記錄,不看位置,跟渲染端走不同的路。 */
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pathology/red_flag_registry.json"), "utf8")).records;
const NO_SOURCE = { bilingual: "查無官方出處", english: "No official source found" };
const isEmpty = (f) => ![...(f.evidence || []), ...(f.non_whitelist_evidence || [])].some((e) => e.source_url);
const recordFor = (r, text) => registry.find((f) => f.entity_id === r.id && f.trigger_zh === text);
const lacksSource = (r) => (r.red_flags_zh || []).map((v) => { const f = !isObj(v) && recordFor(r, v); return !!f && isEmpty(f); });
const URL1 = [{ source_url: "https://example.org/a", quote_en: "quote" }];
const FLAG_CASES = [   // [說明, 該不該標, 登記檔的 evidence, 改寫卡片, 白名單以外的出處]
  ["登記檔沒找到、卡片也沒列", true, [], {}],
  ["登記檔有出處", false, URL1, {}],
  ["卡片來源欄列了學會文件、登記檔沒找到", true, [], { field_sources: { red_flags_zh: ["AAOS — Sprained Ankle"] } }],
  ["登記檔的位置對不上", false, [], { red_flags_zh: ["別的紅旗"], red_flags_en: ["another flag"] }],
  ["紅旗自己帶出處", false, [], { red_flags_zh: [{ finding: "紅旗", source: "NIDDK" }], red_flags_en: [{ finding: "flag", source: "NIDDK" }] }],
  ["沒有登記檔記錄", false, null, {}],
  ["白名單以外補了出處", false, [], {}, URL1],
].map(([why, want, evidence, over, extra], i) => {
  const id = `cond.flag_case_${i}`, rf = `rf.flag_case_${i}`;
  if (evidence) K.redFlagRegistry.records.push({ id: rf, entity_id: id, trigger_zh: "紅旗", trigger_en: "flag", provenance_status: evidence.length ? "sourced" : "not_found", evidence, ...(extra && { non_whitelist_evidence: extra }) });
  return { why, want, id, name_zh: `條 ${i}`, name_en: `Case ${i}`, red_flags_zh: ["紅旗"], red_flags_en: ["flag"], red_flag_record_ids: [rf], ...over };
});
K.conditionCanon.records.push(...FLAG_CASES);
const caseOf = new Map(FLAG_CASES.map((r) => [r.id, r.want]));

/** F9:兩種卡、兩種模式,逐條看後面有沒有標、該不該標。 */
function auditNoSource(source) {
  const bad = [], seen = { marked: 0, plain: 0 };
  for (const mode of MODES) {
    const cards = openDx(source, mode)();
    for (const r of [...records, ...conditions, ...FLAG_CASES]) {
      const html = cards.get(r.id) || "", rows = [...html.matchAll(/<li class="k-red-flag-item">([\s\S]*?)<\/li>/g)].map((m) => plain(m[1]));
      const want = caseOf.has(r.id) ? [caseOf.get(r.id)] : lacksSource(r);
      if (rows.length !== flagsOf(r, mode).length) { bad.push(`${r.id}/${mode} 印 ${rows.length} 條`); continue; }
      rows.forEach((text, i) => {
        const got = text.endsWith(NO_SOURCE[mode]);
        if (got !== !!want[i] || MODES.some((m) => m !== mode && text.includes(NO_SOURCE[m]))) bad.push(`${r.id}/${mode}[${i}]`);
        if (!caseOf.has(r.id)) seen[got ? "marked" : "plain"]++;
      });
    }
  }
  return { bad, seen };
}

/** F8:兩種卡、兩種模式,清單開頭那一行對不對。seen 數的是畫面上實際印出來的。 */
function auditLabel(source) {
  const bad = [], seen = { tdis: { all: 0, part: 0, none: 0 }, cond: { all: 0, part: 0, none: 0 } };
  for (const mode of MODES) {
    const cards = openDx(source, mode)(), { all, part } = LABEL[mode];
    for (const r of [...records, ...conditions, ...SHAPES]) {
      const html = cards.get(r.id), has = flagsOf(r, mode).length > 0;
      if (html === undefined) { bad.push(`${r.id}/${mode} 不在畫面上`); continue; }
      const lead = plain((html.match(/<details class="k-condition-flags"><summary>[\s\S]*?<\/summary>([\s\S]*?)<ul class="k-red-flag-list">/) || ["", ""])[1]);
      const want = kindOf.has(r.id) ? [LABEL[mode][kindOf.get(r.id)]] : !has || !isOpen(r) ? [""] : onlyAdmits(r) ? [all] : [all, part];
      const stray = !lead && (html.includes(all) || html.includes(part));
      if (!want.includes(lead) || stray) bad.push(`${r.id}/${mode} 印「${lead}」應為「${want.join("」或「")}」`);
      if (has && !kindOf.has(r.id)) seen[r.id.split(".")[0]][lead === all ? "all" : lead === part ? "part" : "none"]++;
    }
  }
  return { bad, seen };
}

/** 一次把兩種模式的缺陷列出來;每一條都帶「哪張卡/哪個模式/第幾條」。 */
function audit(source) {
  const bad = { F1: [], F2: [], F3: [], F4: [], F5: [], F6: [] }, seen = { cards: 0, flagged: 0, rows: 0, tiers: 0, reworded: 0 };
  for (const mode of MODES) {
    const cards = openDx(source, mode)("tdis");
    if (cards.size !== records.length) bad.F1.push(`${mode}: 畫面 ${cards.size} 張,資料 ${records.length} 張`);
    for (const r of records) {
      const html = cards.get(r.id), at = `${r.id}/${mode}`;
      if (html === undefined) { bad.F1.push(`${at} 不在畫面上`); continue; }
      seen.cards++;
      const want = flagsOf(r, mode), header = (html.match(/<header>[\s\S]*?<\/header>/) || [""])[0];
      const rows = [...html.matchAll(/<li class="k-red-flag-item">([\s\S]*?)<\/li>/g)].map((m) => m[1]);
      if (/\[object Object\]|\bundefined\b/.test(html)) bad.F3.push(at);
      if (/k-pill-warn/.test(header) !== (want.length === 0)) bad.F5.push(at);
      if (want.length && !/<details class="k-condition-flags">/.test(html)) { bad.F2.push(`${at} 整塊紅旗沒有印(${want.length} 條)`); continue; }
      if (rows.length !== want.length) { bad.F2.push(`${at} 印 ${rows.length} 條,資料 ${want.length} 條`); continue; }
      if (want.length) seen.flagged++;
      want.forEach((v, i) => {
        const row = rows[i], text = plain(row), hover = unesc((row.match(/ title="([^"]*)"/) || ["", ""])[1]);
        seen.rows++;
        if (!sentences(v).every((s) => s && text.includes(s))) bad.F2.push(`${at}[${i}]`);
        const leaks = INTERNAL.test(text) || INTERNAL.test(hover);
        if (leaks) bad.F6.push(`${at}[${i}]`);
        if (!isObj(v)) return;
        const label = plain((row.match(/<span class="k-red-flag-tier [^"]*">([\s\S]*?)<\/span>/) || ["", ""])[1]);
        if (!v.urgency_level) return;
        seen.tiers++;
        if (!label || /_/.test(label) || label === v.urgency_level || /[一-鿿]/.test(label) !== (mode !== "english")) bad.F4.push(`${at}[${i}] ${v.urgency_level} → 「${label}」`);
        // 來源寫內部路徑的,提示要改印那張卡的病名(查不到病名時 entityLabel 會美化 id,這裡就會紅)
        if (!INTERNAL.test(v.source)) return;
        seen.reworded++;
        if (leaks) return;
        const refs = [...new Set(String(v.source).match(/\b(?:cond|tdis)\.[a-z0-9_]+/g) || [])].map((id) => nameOf.get(id));
        if (!refs.length || !refs.every((x) => x && hover.includes(mode === "english" ? x.name_en : x.name_zh))) bad.F6.push(`${at}[${i}] 提示沒有寫出來源卡的病名`);
      });
    }
  }
  return { bad, seen };
}

let fail = 0;
const ok = (c, m) => { if (!c) fail++; console.log(`${c ? "ok  " : "FAIL"} ${m}`); };
const few = (list) => (list.length ? `:${list.slice(0, 6).join(" ")}${list.length > 6 ? ` …共 ${list.length}` : ""}` : "");

const flagged = records.filter((r) => flagsOf(r, "bilingual").length), none = records.filter((r) => !flagsOf(r, "bilingual").length && !flagsOf(r, "english").length);
const nRows = flagged.reduce((n, r) => n + flagsOf(r, "bilingual").length, 0), objCards = flagged.filter((r) => flagsOf(r, "bilingual").some(isObj));
const { bad, seen } = audit(SRC);
ok(records.length > 0 && nRows > 0 && seen.cards === records.length * 2 && !bad.F1.length, `F1 病名卡 ${records.length} 張 × 2 種模式都在畫面上,紅旗 ${nRows} 條(0 = 測試失明)${few(bad.F1)}`);
ok(seen.flagged === flagged.length * 2 && seen.rows === nRows * 2 && !bad.F2.length, `F2 有紅旗的 ${flagged.length} 張(物件 ${objCards.length}、字串 ${flagged.length - objCards.length}),每一條在兩種模式都印出完整句子,漏 ${bad.F2.length}${few(bad.F2)}`);
ok(!bad.F3.length, `F3 沒有 [object Object] / undefined,出現 ${bad.F3.length}${few(bad.F3)}`);
ok(seen.tiers > 0 && !bad.F4.length, `F4 有急迫等級的 ${seen.tiers / 2} 條都印得出標籤,漏 ${bad.F4.length}${few(bad.F4)}`);
ok(none.length > 0 && !bad.F5.length, `F5 沒有紅旗的 ${none.length} 張(${none.map((r) => r.id).join(" ")})掛「無安全警訊」標記,其他卡不掛,不符 ${bad.F5.length}${few(bad.F5)}`);
ok(seen.reworded > 0 && !bad.F6.length, `F6 卡上(含提示)沒有檔案路徑與記錄 id;來源是內部紀錄的 ${seen.reworded / 2} 條改印那張卡的病名,漏 ${bad.F6.length}${few(bad.F6)}`);
const telling = (list, n) => list.filter((r) => MODES.some((m) => flagsOf(r, m).some((v) => sentences(v).some((s) => new RegExp(`(?<!\\d)${n}(?!\\d)`).test(s))))).map((r) => r.id);
const n119 = telling(records, 119), n911 = telling(records, 911);
ok(n911.length > 0 && !n119.length, `F7 紅旗寫「911」的 ${n911.length} 張,寫「119」的 ${n119.length} 張(美國要打 911,一張都不准有)${few(n119)}`);

const label = auditLabel(SRC), n = label.seen, shapes = (k) => SHAPES.filter((r) => r.kind === k).length;
const live = [...records, ...conditions].filter((r) => flagsOf(r, "bilingual").length), open = live.filter(isOpen);
ok(conditions.length > 0 && !label.bad.length, `F8 來源欄自稱沒查證的卡,清單開頭都有標:病名卡整份 ${n.tdis.all / 2}、部分 ${n.tdis.part / 2},病症卡整份 ${n.cond.all / 2}、部分 ${n.cond.part / 2};其餘 ${(n.tdis.none + n.cond.none) / 2} 張不標;${SHAPES.length} 種寫法的判定都對,不符 ${label.bad.length}${few(label.bad)}`);

const nosrc = auditNoSource(SRC), lacking = conditions.filter((r) => lacksSource(r).some(Boolean)), added = registry.filter((f) => f.provenance_status === "not_found" && (f.non_whitelist_evidence || []).length);
const count = (list) => list.reduce((s, r) => s + lacksSource(r).filter(Boolean).length, 0);
ok(registry.length > 0 && nosrc.seen.plain > 0 && nosrc.seen.marked === count(lacking) * 2 && !nosrc.bad.length, `F9 登記檔查無官方出處的 ${count(lacking)} 條(${lacking.length} 張病症卡)後面都有標,其餘 ${nosrc.seen.plain / 2} 條不標(含白名單以外補了出處的 ${added.length} 條);${FLAG_CASES.length} 種情形的判定都對,不符 ${nosrc.bad.length}${few(nosrc.bad)}`);

// ---- 負控:每一種都要真的改到程式,而且數字要對得上 ----
const cut = (from, to) => { const out = SRC.replace(from, to); if (out === SRC) throw new Error(`負控沒有改到程式,測試無效:${from}`); return out; };
const broken = (from, to) => audit(cut(from, to)).bad, mislabel = (from, to) => auditLabel(cut(from, to)).bad.length;
const N1 = broken(/(const renderTdis = [\s\S]*?)\n\s*\$\{redFlagRows\(t\)\}/, "$1");
ok(N1.F2.length === flagged.length * 2, `負控:拿掉病名卡的紅旗渲染,${flagged.length} 張 × 2 全部抓到(抓到 ${N1.F2.length})`);
const N2 = broken("if (!isRfObject(v)) return String(v || \"\");", "return String(v || \"\");");
ok(N2.F3.length === objCards.length * 2, `負控:不認物件形狀,${objCards.length} 張 × 2 抓到 [object Object](抓到 ${N2.F3.length})`);
const registryStyle = flagged.flatMap((r) => flagsOf(r, "bilingual")).filter((v) => isObj(v) && /_referral$/.test(v.urgency_level)).length;
const N3 = broken("const tier = aligned && f.tier ? f.tier : u;", "const tier = aligned && f.tier ? f.tier : null;");
ok(registryStyle > 0 && N3.F4.length === registryStyle * 2, `負控:不認 *_referral 這套詞彙,${registryStyle} 條 × 2 少掉標籤(抓到 ${N3.F4.length})`);
const N4 = broken("if (!/\\bdata\\/[a-z_]+\\//.test(s)) return v;", "return v;");
ok(N4.F6.length === seen.reworded, `負控:不改寫來源,${seen.reworded / 2} 條 × 2 的提示漏出路徑與 id(抓到 ${N4.F6.length})`);
const N5 = telling(JSON.parse(JSON.stringify(records).replace(/(?<!\d)911(?!\d)/g, "119")), 119);
ok(N5.length === n911.length, `負控:把 911 換回 119,${n911.length} 張全部抓到(抓到 ${N5.length})`);
const N6 = mislabel("</summary>${rfSourceNote(c)}<ul", "</summary><ul"), nOpen = open.length + shapes("all") + shapes("part");
ok(N6 === nOpen * 2, `負控:拿掉來源標示,${nOpen} 張(含假卡)× 2 全部抓到(抓到 ${N6})`);
const N7 = mislabel('if (!/source-check\\b/i.test(note)) return "";', ""), nNone = live.length - open.length + shapes("none");
ok(N7 === nNone * 2, `負控:拿掉判斷、每張都標,不該標的 ${nNone} 張 × 2 抓到(抓到 ${N7})`);
const N8 = mislabel("const partial = ", "const partial = false && ");
ok(N8 === shapes("part") * 2, `負控:把「部分」當整份,${shapes("part")} 種寫法 × 2 抓到(抓到 ${N8})`);
const N9 = mislabel("const partial = ", "const partial = true || "), nAdmit = open.filter(onlyAdmits).length + shapes("all");
ok(N9 === nAdmit * 2, `負控:把整份當「部分」,只承認沒查的 ${nAdmit} 張 × 2 抓到(抓到 ${N9})`);

const wrongMark = (from, to) => auditNoSource(cut(from, to)).bad.length, yes = FLAG_CASES.filter((r) => r.want).length;
const N10 = wrongMark("${aligned && rfNoSource(f) ?", "${false ?");
ok(N10 === (count(lacking) + yes) * 2, `負控:拿掉「查無官方出處」,${count(lacking) + yes} 條(含假卡)× 2 全部抓到(抓到 ${N10})`);
const N11 = wrongMark(" && !asList(f.non_whitelist_evidence).length", "");
ok(N11 === (added.length + 1) * 2, `負控:不看白名單以外補的出處,${added.length + 1} 條 × 2 抓到(抓到 ${N11})`);
const N12 = wrongMark("${aligned && rfNoSource(f) ?", "${f && rfNoSource(f) ?");
ok(N12 > 0, `負控:位置對不上也標,抓到 ${N12}`);

console.log(fail ? `FAIL test-tdis-red-flag-render: ${fail}` : "PASS test-tdis-red-flag-render"); process.exit(fail ? 1 : 0);
