#!/usr/bin/env node
/* 病症卡的「針灸範圍」一定要說清楚來源,兩種語言模式都要。
 * 起因(2026-12-24):436 張有針灸範圍的卡,221 張沒有來源也沒說沒有;151 張印著 NIDDK、CDC 這類機構名,
 * 打開原文卻一個字都沒提針灸 —— 讀的人會以為是機構替針灸背書。Ting 核准:標「疾病資料,原文未提針灸」,
 * 資料裡有記的印出來,什麼都沒記的印「未載明」。
 *
 * 跑的是整支 js/knowledge.js + 正式 bundle,期望值取自來源檔 condition_canon_shortlist.json。
 *   S1 張數大於 0(抓到 0 = 測試失明)          S2 每張有針灸範圍的卡剛好一行來源,不空、不是 undefined
 *   S3 來源檔有寫的,整句都在畫面上             S4 來源檔沒寫的印「未載明」;有寫的不准印「未載明」
 *   S5 標了「未提針灸」的卡,中英兩邊要一起標    S6 梅尼爾氏症卡要印出 NIDCD「沒有證據顯示有效」那句
 *   S7 來源不准只寫分級名(guideline、course …):2026-12-24 有 3 張卡只印「guideline」,看不出是哪一份文件
 *   S8 標題不准跟內文相反(2026-12-25):「針灸可作為」底下不准接「針灸無法…」「不可用於…」或轉診句;
 *      先講用途的句子也不准被標成限制。判準與程式的規則分開寫:逐句讀過的例子 + 只看開頭幾個字的檢查。
 *   S10 英文模式的穴位標籤印「Danzhong CV17」,不印「Original text: Chinese · 膻中 CV17」(2026-12-28)
 *   S9 整張卡不准印出 ** 記號(2026-12-25,40 張);有英文說明的卡,英文模式不准再印那段中文
 * 負控:拿掉「未載明」、整行不印、不分語言,每一種都要被抓到。
 *
 * 用法:node scripts/test-scope-source-render.js */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const READER = require("../js/reader-text.js");
const K = require("./lib/load-knowledge.js").loadKnowledge();
if (!K) { console.error("FAIL 知識分片載入失敗 —— 先跑 node scripts/build-data.js"); process.exit(1); }
const POINT_LIB = {};                                       // 穴位庫:跟正式頁面載入同樣兩個檔
{ const box = vm.createContext({}); for (const f of ["app_data", "points_361"]) vm.runInContext(fs.readFileSync(path.join(ROOT, `data/generated/${f}.js`), "utf8"), box);
  Object.assign(POINT_LIB, { ACUTING_APP_DATA: box.ACUTING_APP_DATA, ACUTING_POINTS_361: box.ACUTING_POINTS_361 }); }
const SRC = fs.readFileSync(path.join(ROOT, "js/knowledge.js"), "utf8").replace(/\r\n/g, "\n");
const records = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pathology/condition_canon_shortlist.json"), "utf8")).records
  .filter((r) => r.acupuncture_scope_zh && typeof r.acupuncture_scope_zh === "object");
const MODES = { bilingual: { key: "acupuncture_scope_zh", head: "來源:", none: "未載明" }, english: { key: "acupuncture_scope_en", head: "Source:", none: "not recorded" } };

function stub() {
  return {
    innerHTML: "", textContent: "", value: "", placeholder: "", style: {}, dataset: {}, options: [], children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, append() {}, insertAdjacentHTML() {},
    querySelector() { return null; }, querySelectorAll() { return []; }, closest() { return null; }, remove() {},
  };
}
const rendered = new Map();                                 // 同一份程式、同一種語言只畫一次
function cardsIn(source, mode) {
  const key = mode + source;
  if (!rendered.has(key)) rendered.set(key, renderCards(source, mode));
  return rendered.get(key);
}
function renderCards(source, mode) {
  const hosts = {}, body = stub();
  Object.assign(body.dataset, { activeWs: "condition", contentMode: mode });
  const document = { body, addEventListener() {}, dispatchEvent() {}, createElement: stub, getElementById: (id) => (hosts[id] ||= stub()), querySelector: () => null, querySelectorAll: () => [] };
  const localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  const window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, location: { hash: "#ws/condition" }, localStorage,
    AcuTingDrugTargets: require("../js/drug-target-query.js"), AcuTingReaderText: READER, ...POINT_LIB };
  vm.runInContext(source, vm.createContext({ document, window, localStorage, console, setTimeout, clearTimeout, contentMode: mode, ACUTING_KNOWLEDGE: K }), { filename: "js/knowledge.js" });
  const cards = new Map();
  for (const m of hosts.conditionGrid.innerHTML.matchAll(/<article [^>]*data-record-id="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)) cards.set(m[1], m[2]);
  return cards;
}
const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const squash = (s) => String(s).replace(/\s+/g, " ").trim();
const filled = (v) => typeof v === "string" && !!v.trim();

function audit(source) {
  const bad = { S2: [], S3: [], S4: [] }, seen = { sourced: 0, none: 0 };
  for (const [mode, M] of Object.entries(MODES)) {
    const cards = cardsIn(source, mode);
    for (const r of records) {
      const lines = [...(cards.get(r.id) || "").matchAll(/<small class="k-scope-source">([\s\S]*?)<\/small>/g)].map((m) => text(m[1]));
      const line = lines[0] || "", at = `${r.id}/${mode}`, want = (r[M.key] || {}).source;
      if (lines.length !== 1 || !line.startsWith(M.head) || !line.slice(M.head.length).trim() || /undefined|null|\[object/.test(line)) { bad.S2.push(at); continue; }
      const said = line.slice(M.head.length).trim();
      if (filled(want)) { seen.sourced++; if (said !== squash(READER.plain(READER.source(want, { english: mode === "english" })))) bad.S3.push(at); if (said === M.none) bad.S4.push(at); }
      else { seen.none++; if (said !== M.none) bad.S4.push(at); }
    }
  }
  return { bad, seen };
}

const LIMIT_CARDS = ["postpartum_hemorrhage", "aneurysm", "upper_gi_bleeding", "aortic_dissection", "giant_cell_arteritis", "pneumothorax", "type_1_diabetes", "bladder_stones", "dementia", "leukemia", "appendicitis", "breast_lump"];
const ROLE_CARDS = ["menieres", "chronic_low_back_pain", "lumbar_disc_herniation", "knee_osteoarthritis", "globus_pharyngitis", "celiac_disease", "occipital_neuralgia", "renal_cyst", "asthma", "hiv_infection"];
const HEAD = { bilingual: { can: "針灸可作為", limit: ["⚠️ 針灸範圍限制"], neg: /^(?:針灸|針刺)?(?:並|亦|尚|目前)?(?:不|無|非|未|沒有|避免|禁)/ },
  english: { can: "Acupuncture may serve as", limit: ["⚠️ Out of scope", "⚠️ Acupuncture scope limits"], neg: /^(?:acupuncture )?(?:cannot|does not|do not|should not|must not|has no|is not|not|no|none|never|avoid)\b/i } };
function headings(source) {
  const bad = []; let limits = 0, cans = 0;
  for (const [mode, H] of Object.entries(HEAD)) {
    const cards = cardsIn(source, mode);
    for (const r of records) {
      const raw = squash((r[MODES[mode].key] || {}).can_treat || ""); if (!raw) continue;
      const rows = [...(cards.get(r.id) || "").matchAll(/<p class="k-scope-(?:can|precaution)"><strong>([\s\S]*?)<\/strong>([\s\S]*?)<\/p>/g)].map((m) => [text(m[1]), text(m[2])]);
      const hit = rows.filter(([h]) => h === H.can || H.limit.includes(h)), at = `${r.id}/${mode}`, id = r.id.slice(5);
      if (hit.length !== 1) { bad.push(at); continue; }
      const isCan = hit[0][0] === H.can; if (isCan) cans++; else limits++;
      if ((isCan && (H.neg.test(hit[0][1]) || LIMIT_CARDS.includes(id))) || (!isCan && ROLE_CARDS.includes(id))) bad.push(at);
      if (mode === "english" && id === "dementia" && hit[0][0] === "⚠️ Out of scope") bad.push(at);
    }
  }
  return { bad, limits, cans };
}

/* S10:英文模式的穴位標籤要印拼音+代號。期望值由穴位庫的原始檔另外算,不讀渲染器自己的查表。 */
const TAG_FIXED = { "八髎 BL31,32,33,34": "Baliao BL31,32,33,34", "阿是穴 ASHI": "Ashi" };
function pointTags(source) {
  const lib = new Map([...POINT_LIB.ACUTING_APP_DATA.extraPoints, ...POINT_LIB.ACUTING_POINTS_361].map((p) => [p.code, p]));
  const bad = [], zhBad = []; let tags = 0, shown = 0;
  const tagsOf = (html, head) => { const m = html.match(new RegExp(`<strong>${head}</strong> ((?:<span class="k-tag">[^<]*</span>)+)`)); return m ? [...m[1].matchAll(/>([^<]*)<\/span>/g)].map((x) => x[1]) : null; };
  const en = cardsIn(source, "english"), zh = cardsIn(source, "bilingual");
  for (const r of all) {
    const want = r.acupoint_protocols || [], got = tagsOf(en.get(r.id) || "", "Points"), gotZh = tagsOf(zh.get(r.id) || "", "穴位");
    if (!got !== !gotZh) bad.push(r.id);
    if (!got || !gotZh) continue;
    shown++;
    if (got.length !== want.length) bad.push(r.id);
    want.forEach((p, i) => {
      tags++; const key = `${p.name_zh} ${p.code}`, hit = lib.get(p.code), name = hit && (hit.chinese || hit.nameZh);
      const expect = TAG_FIXED[key] || (hit && (name === p.name_zh || name.includes(`（${p.name_zh}）`)) ? `${hit.pinyin} ${p.code}` : `Original text: Chinese · ${key}`);
      if (got[i] !== expect || /[\u3400-\u9fff]/.test(got[i])) bad.push(`${r.id}:${got[i]}`);
      if (!(gotZh[i] || "").includes(p.name_zh)) zhBad.push(`${r.id}:${gotZh[i]}`);
    });
  }
  return { bad, zhBad, tags, shown };
}

let fail = 0;
const ok = (cond, msg) => { console.log(`${cond ? "  ok  " : "  FAIL"} ${msg}`); if (!cond) fail++; };
const few = (list) => (list.length ? `:${list.slice(0, 5).join("、")}` : "");
const { bad, seen } = audit(SRC), unsourced = records.filter((r) => !filled(r.acupuncture_scope_zh.source));
ok(records.length > 0 && seen.sourced > 0, `S1 有針灸範圍的 ${records.length} 張,有來源 ${seen.sourced / 2}、未載明 ${seen.none / 2}`);
ok(!bad.S2.length, `S2 每張剛好一行來源,不合的 ${bad.S2.length}${few(bad.S2)}`);
ok(!bad.S3.length, `S3 來源檔寫的整句都在畫面上,不合的 ${bad.S3.length}${few(bad.S3)}`);
ok(!bad.S4.length, `S4 「未載明」只出現在沒有來源的卡,不合的 ${bad.S4.length}${few(bad.S4)}`);
const zhSaid = (r) => /未提針灸/.test(r.acupuncture_scope_zh.source || ""), enSaid = (r) => /(?:does not|do not|no) mention (?:of )?acupuncture/.test((r.acupuncture_scope_en || {}).source || "");
const oneSided = records.filter((r) => zhSaid(r) !== enSaid(r));
ok(records.some(zhSaid) && !oneSided.length, `S5 標「未提針灸」的 ${records.filter(zhSaid).length} 張中英一致,不一致 ${oneSided.length}${few(oneSided.map((r) => r.id))}`);
const NIDCD = { bilingual: "NIDCD 指出：目前沒有證據顯示針灸或穴位按壓對梅尼爾氏症有效", english: "NIDCD states there is no evidence that acupuncture or acupressure is effective" };
ok(Object.keys(MODES).every((m) => text(cardsIn(SRC, m).get("cond.menieres") || "").includes(NIDCD[m])), "S6 梅尼爾氏症卡兩種語言都印出 NIDCD 的結論");
const bareGrade = (list) => list.filter((r) => ["zh", "en"].some((l) => /^(?:guideline|course|clinical_judgment|label_derived|unknown)$/i.test(String((r["acupuncture_scope_" + l] || {}).source || "").trim()))).map((r) => r.id);
const bare = bareGrade(records);
ok(!bare.length, `S7 來源只寫分級名的 ${bare.length}${few(bare)}`);
ok(bareGrade([{ id: "x", acupuncture_scope_zh: { source: "guideline" } }, { id: "y", acupuncture_scope_en: { source: " Course " } }, { id: "z", acupuncture_scope_zh: { source: "ACP guideline 2017" } }]).join() === "x,y", "負控:只寫 guideline / Course 的抓到,寫出文件名的不誤抓");

const cut = (from, to) => { const out = SRC.replace(from, to); if (out === SRC) throw new Error(`負控沒有改到程式,測試無效:${from}`); return out; };
const N1 = audit(cut('modeText("未載明", "not recorded")', '""')).bad.S2.length;
ok(unsourced.length === 0 || N1 === unsourced.length * 2, `負控:拿掉「未載明」,${unsourced.length} 張 × 2 全部抓到(抓到 ${N1})`);
const N2 = audit(cut(/<small class="k-scope-source">[^\n]*<\/small>/, "")).bad.S2.length;
ok(N2 === records.length * 2, `負控:整行不印,${records.length} 張 × 2 全部抓到(抓到 ${N2})`);
const N3 = audit(cut('contentMode === "english" ? c.acupuncture_scope_en : c.acupuncture_scope_zh', "c.acupuncture_scope_zh")).bad.S3.length;
ok(N3 > 0, `負控:英文模式印成中文來源,抓到 ${N3}`);

const H = headings(SRC), known = new Set(records.map((r) => r.id.slice(5)));
ok([...LIMIT_CARDS, ...ROLE_CARDS].every((id) => known.has(id)), "S8 逐句讀過的例子都還在庫裡(不在 = 測試失明)");
ok(H.limits > 0 && H.cans > 0 && !H.bad.length, `S8 標題跟著內文走:可作為 ${H.cans}、範圍限制 ${H.limits}(兩種語言合計),相反的 ${H.bad.length}${few(H.bad)}`);
const N4 = headings(cut("canIsExclusion || opensWithLimit(canText)", "canIsExclusion")).bad.length;
ok(N4 > 100, `負控:拿掉「先講限制」的判斷,抓到 ${N4}`);
const N5 = headings(cut("canIsExclusion || opensWithLimit(canText)", "true")).bad.length;
ok(N5 === ROLE_CARDS.length * 2, `負控:全部標成限制,抓到 ${N5}`);
const N6 = headings(cut('"⚠️ Acupuncture scope limits"', '"⚠️ Out of scope"')).bad.length;
ok(N6 === 1, `負控:「至多可輔助」的卡印成 Out of scope,抓到 ${N6}`);

const all = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pathology/condition_canon_shortlist.json"), "utf8")).records;
const translated = all.filter((r) => filled((r.acupoint_protocol_evidence || {}).evidence_note_en)).map((r) => r.id);
function marks(source) {
  const stars = [], chinese = [];
  let shown = 0;
  for (const mode of Object.keys(MODES)) for (const [id, html] of cardsIn(source, mode)) {
    if (html.includes("**")) stars.push(`${id}/${mode}`);
    if (mode === "english" && translated.includes(id)) { if (/No one has checked the evidence/.test(html)) shown++; if (/沒有人逐穴查證/.test(html)) chinese.push(id); }
  }
  return { stars, chinese, shown };
}
const S9 = marks(SRC);
ok(S9.shown > 0 && !S9.stars.length && !S9.chinese.length, `S9 英文說明印出 ${S9.shown} 張,印出 ** 的 ${S9.stars.length}${few(S9.stars)},英文模式仍印中文的 ${S9.chinese.length}${few(S9.chinese)}`);
const N7 = marks(cut('.replace(/\\*\\*([^*]+)\\*\\*/g, "<strong>$1</strong>"); };', "; };")).stars.length;
ok(N7 > 0, `負控:不轉粗體,抓到 ${N7}`);
const N8 = marks(cut('contentMode === "english" && noteEn ? "" : noteZh', "noteZh")).chinese.length;
ok(N8 === S9.shown, `負控:英文模式照印中文,抓到 ${N8}`);

const S10 = pointTags(SRC);
ok(S10.tags > 0 && !S10.bad.length && !S10.zhBad.length, `S10 ${S10.shown} 張 ${S10.tags} 個穴位標籤,英文模式印拼音加代號,不合的 ${S10.bad.length}${few(S10.bad)};雙語模式仍印中文穴名,不合的 ${S10.zhBad.length}${few(S10.zhBad)}`);
const N9 = pointTags(cut('isEnglishMode() && typeof p !== "string" ? pointTagPinyin(p) : ""', '""')).bad.length;
ok(N9 === S10.tags, `負控:不查拼音,${S10.tags} 個全部抓到(抓到 ${N9})`);
const real = POINT_LIB.ACUTING_POINTS_361.find((p) => p.code === "CV17"), kept = real.chinese;
real.chinese = "別的穴"; rendered.clear();
const swapped = [...cardsIn(SRC, "english").values()].join("");
real.chinese = kept; rendered.clear();
ok(swapped.includes("Original text: Chinese · 膻中 CV17") && !swapped.includes("Danzhong CV17"), "負控:代號對到別的穴名時保留原文,不硬配拼音");

console.log(fail ? `FAIL test-scope-source-render: ${fail}` : "PASS test-scope-source-render"); process.exit(fail ? 1 : 0);
