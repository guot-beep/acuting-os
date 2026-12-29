#!/usr/bin/env node
/* validate-auto-link.js — js/auto-link.js 的真值表(穴位 / 中藥 / 方劑從 SOAP 自由文字補結構化連結)。
 * 用真的知識庫(index.html 載入的 knowledge 片 + 361 穴 + 董氏索引);病歷文字全是虛構。
 * 守的事:只連真的有、沒退役的卡;一名多卡不連;整味對不到不切半;歷史方 / 未確認處方不連;只加不刪。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const A = require("../js/auto-link.js");
let pass = 0, fail = 0;
const check = (name, ok, detail) => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 500) : ""}`); } };

// ── 真的資料 ──
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const srcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1].split("?")[0]);
const ctx = { window: {} }; ctx.globalThis = ctx.window; vm.createContext(ctx);
for (const s of srcs.filter((s) => s.startsWith("data/generated/knowledge") || s === "data/generated/points_361.js" || s === "data/generated/app_data.js" || s === "data/tung/point_index.js"))
  vm.runInContext(fs.readFileSync(path.join(ROOT, s), "utf8"), ctx);
const K = ctx.window.ACUTING_KNOWLEDGE;
const P361 = ctx.window.ACUTING_POINTS_361;
const p361 = Array.isArray(P361) ? P361 : (P361.records || Object.values(P361));
const tung = (ctx.window.ACUTING_TUNG_INDEX || {}).points || [];
// app 的 points 形狀:{code, nameZh, pinyin}
const points = [...p361.map((p) => ({ code: p.code, nameZh: p.name_zh || p.chinese, pinyin: p.pinyin, review_status: p.review_status })),
  ...tung.map((t) => ({ code: t.code, nameZh: t.name_zh, pinyin: t.pinyin })),
  // 經外奇穴(app_data.js extraPoints,72 個)—— app 的 points 也有;少了它「四神聰」這類測試會是空測
  ...(((ctx.window.ACUTING_APP_DATA || {}).extraPoints) || []).map((p) => ({ code: p.code, nameZh: p.nameZh, pinyin: p.pinyin }))];
check("經外奇穴有載入(≥ 50)", (((ctx.window.ACUTING_APP_DATA || {}).extraPoints) || []).length >= 50);
check("分母合理:361 穴 + 董氏 ≥ 600、方劑 ≥ 200、中藥 ≥ 300", points.length >= 600 && K.formulas.records.length >= 200 && K.herbs.records.length >= 300, { points: points.length });
const pIdx = A.buildPointIndex(points);
const hIdx = A.buildHerbIndex(K.formulas.records, K.herbs.records);

// ── 穴位 ──
const lp = (t) => A.linkPoints(t, pIdx);
check("十四經 + 中文名同一穴只算一次", lp("Set 1: 15 mins\nGB-20 / 風池\nGB-21 / 肩井").codes.join() === "GB20,GB21", lp("GB-20 / 風池\nGB-21 / 肩井"));
const messy = lp("Set 1: 15 mins\nDu23, ST8\nSet 2: 15 mins\nRen 12, 6, ST 28\nSet 3: 15 mins\nLI 4, P6, HT 7\nSet 4: 15 mins\n3 yellows, ST 36, SP 6, Liv 3, UB 40");
check("雜寫法:Du→GV、Ren 12, 6 的 6 → CV6、P6→PC6、Liv 3→LR3、UB→BL;「15 mins」不算", messy.codes.join() === "GV23,ST8,CV12,CV6,ST28,LI4,PC6,HT7,ST36,SP6,LR3,BL40", messy);
check("對不到的(3 yellows)列出來,不猜", messy.unmatched.includes("3 yellows"), messy.unmatched);
const t = lp("ST-36 / 足三里\n77.17 / 天皇穴\n77.21 / 人皇穴\nTB-5\nSJ5");
check("董氏 77.17 → T77.17;TB-5 / SJ5 → TE5", t.codes.join() === "ST36,T77.17,T77.21,TE5", t);
check("董氏用名字也認得(正筋 / 正宗)", lp("Zheng Jin\n正宗").codes.length === 2 || lp("正筋\n正宗").codes.length === 2, [lp("Zheng Jin\n正宗"), lp("正筋\n正宗")]);
check("不存在的代號(GB99)不連、列出來", lp("GB99").codes.length === 0 && lp("GB99").unmatched.length === 1);
check("字母黏著不算(STRESS3、SP6 不會變 P6)", lp("STRESS3").codes.length === 0 && lp("SP6").codes.join() === "SP6");

check("「Set 1 (15 min):」這類標題不算對不到的穴位", ["Set 1 (15 min):\nLI4", "Set 1 — 15 minutes:\nLI4", "Set 3 — Duration not documented:\nLI4", "SP6; Set 2: LI4"].every((x) => lp(x).codes.includes("LI4") && lp(x).unmatched.length === 0));
check("左右 / 括號 / 針數不擋連結", lp("Taiyang (electrostim)").codes.join() === "EX-HN5" && lp("left Da Bai, right Fu Yuan").codes.join() === "T22.04,T11.22" && lp("Dai Mai 3 needles").codes.join() === "GB26" && lp("安眠(雙側)").codes.join() === "EX-HN16", [lp("left Da Bai, right Fu Yuan"), lp("安眠(雙側)")]);
check("婦科 / 婦科穴 = 婦科五穴;同名多穴(腕順)與單字(耳)不猜", lp("婦科").codes.join() === "T11.24" && lp("婦科穴").codes.join() === "T11.24" && lp("腕順").codes.length === 0 && lp("腕順").ambiguous.length === 1 && lp("耳").codes.length === 0);
check("穴名後面接脊椎節段照樣連(華佗夾脊 L3–L5 / C3-C7、十七椎 L5);只有節段的不連", lp("Hua Tuo Jia Ji L3–L5").codes.join() === "EX-B2" && lp("華佗夾脊 C3-C7").codes.join() === "EX-B2" && lp("Shiqizhui L5").codes.join() === "EX-B8" && lp("L4").codes.length === 0 && lp("C6 to T2").codes.length === 0, [lp("Hua Tuo Jia Ji L3–L5"), lp("L4"), lp("C6 to T2")]);
check("拿掉左右後還是沒有這個名字 → 照樣列為對不到", lp("left nowhere point").codes.length === 0 && lp("left nowhere point").unmatched.length === 1);

// ── 中藥 / 方劑 ──

const lh = (x) => A.linkHerbs(x, hIdx);
const h1 = lh("Ge Gen Tang 60, Long Gu 10, Mu Li 10\n3g. Tid. Dissolve with hot water, Shake well before use");
check("方劑 + 單味;劑量、服法不算", h1.formulas.includes("formula.ge_gen_tang") && h1.herbs.length >= 1 && !h1.unmatched.some((u) => /tid|dissolve|shake/i.test(u)), h1);
const h2 = lh("Gui Zhi Tang 40, Si Ni Tang 20 Ma Huang Tang 20, Zhi Chuan Wu 20");
check("沒有逗號、只用劑量隔開的也拆得開", ["formula.gui_zhi_tang", "formula.ma_huang_tang"].every((id) => h2.formulas.includes(id)), h2);
// 2026-12-03:川烏卡的拼音欄是「Zhi Chuan Wu / Chuan Wu」(兩個名字),原本整串當一個名字,含烏頭鹼的藥從沒連到、也沒跟西藥比對過
check("制川烏 / 製川烏 / Chuan Wu 都連到川烏卡", ["Zhi Chuan Wu 20", "製川烏 20", "制川烏", "Chuan Wu 10"].every((x) => lh(x).herbs.join() === "herb.chuan_wu"), lh("製川烏 20"));
check("Zhi Cao Wu 連到草烏卡", lh("Zhi Cao Wu 6").herbs.join() === "herb.cao_wu");
check("藥名不切半(Hei Chuan Wu 不連川烏);「烏頭」兩張卡都有 → 不猜", lh("Hei Chuan Wu 10").herbs.length === 0 && lh("烏頭 10").herbs.length === 0 && lh("烏頭 10").ambiguous.length === 1, lh("烏頭 10"));
check("歷史方(日期開頭)與 For / Repeat 說明行不連", lh("3/14/24 Bai Hu Tang 40\nFor overweight: Fang Ji 20\nRepeat on the most recent visit.").formulas.length === 0 && lh("3/14/24 Bai Hu Tang 40").herbs.length === 0);
check("「not confirmed as issued」整段不連、說明原因", lh("Listed in chart, not confirmed as issued at this visit:\nGui Zhi Tang 40").formulas.length === 0 && /not confirmed/.test(lh("Listed in chart, not confirmed as issued at this visit:\nGui Zhi Tang 40").skipped));
// 2026-12-08:「沒確認這次有開」的各種寫法都不連(之前只認 not confirmed as issued,另 6 診照樣連成那天開的藥)
{
  const UNCONF = [
    "來源未標日期配方:Gui Zhi Tang 20, Bai Shao 20;此欄不代表確認3/03新開藥。",
    "Gui Zhi Tang 20; Niu Xi 20;未核實3/03新開。",
    "Gui Zhi Tang 20, Du Zhong 20 / Undated formula, not confirmed as the 3/03 order.",
    "Gui Zhi Tang 20, Du Zhong 20 / Top undated formula; not verified as ordered on 3/03.",
    "Gui Zhi Tang 20, Du Zhong 20 / Undated source formula, 5g TID, 3/03 status unverified.",
    "Gui Zhi Tang 20, Du Zhong 20 / Undated chart formula, status as 3/03 order unverified.",
    "桂枝湯 20、杜仲 20;該配方的3/03處方狀態未核實。",
    "桂枝湯 20、杜仲 20;是否為3/03開方待核。",
    "桂枝湯 20、杜仲 20;3/03是否續方未核。",
  ];
  const bad = UNCONF.filter((x) => { const r = lh(x); return r.formulas.length || r.herbs.length || !/不確定這次有開/.test(r.skipped); });
  check("「未核實新開」「not verified as … order」「status unverified」等 9 種寫法都不連", bad.length === 0, bad);
  check("不連時原因帶原文片段(回補清單看得到為什麼)", /原文「.*未核實/.test(lh(UNCONF[1]).skipped), lh(UNCONF[1]).skipped);
  const KEEP = ["桂枝湯 20、杜仲 20;劑量單位未核", "Gui Zhi Tang 20, Du Zhong 20 (dose unverified)", "Gui Zhi Tang 20, Du Zhong 20; patient confirmed taking it", "桂枝湯 20、杜仲 20;處方已確認"];
  const lost = KEEP.filter((x) => lh(x).formulas.join() !== "formula.gui_zhi_tang" || lh(x).skipped);
  check("負控:「劑量未核」「dose unverified」「已確認」照樣連(那是有開、只是數字不確定)", lost.length === 0, lost.map((x) => [x, lh(x)]));
  check("中文藥名之間只隔空白 → 一味一項(麥冬 酸棗仁);拼音不切(Suan Zao Ren Tang 還是方劑)", lh("麥冬 酸棗仁").herbs.join() === "herb.suan_zao_ren" && lh("麥冬 酸棗仁").unmatched.join() === "麥冬" && lh("Suan Zao Ren Tang 20").formulas.join() === "formula.suan_zao_ren_tang" && lh("酸棗仁湯 20").formulas.join() === "formula.suan_zao_ren_tang", [lh("麥冬 酸棗仁"), lh("Suan Zao Ren Tang 20")]);
  check("unconfirmedRx 有匯出,半年回顧讀同一條", typeof A.unconfirmedRx === "function" && A.unconfirmedRx("x") === "" && !!A.unconfirmedRx(UNCONF[0]));
}
check("中文方名也認得", lh("桂枝湯").formulas.includes("formula.gui_zhi_tang"), lh("桂枝湯"));
check("對不到的整味列出來(不切半)", lh("Gui Zhi Tang Jia Something 20").formulas.length === 0 && lh("Gui Zhi Tang Jia Something 20").unmatched.length === 1);
check("退役卡不連", (() => { const dep = K.herbs.records.find((r) => r.review_status === "deprecated" && r.pinyin); if (!dep) return true; const r = lh(dep.pinyin); return !r.herbs.includes(dep.id); })());

// ── A4 寫法正規化(2026-12-02)──
check("異體字:風巿 → GB31(單獨出現、沒有代碼也對得到)", lp("風巿").codes.join() === "GB31", lp("風巿"));
check("舊名多「俞」:膏肓俞 → BL43(原名對不到才試)", lp("膏肓俞").codes.join() === "BL43", lp("膏肓俞"));
check("有「俞」的正名照常對:肺俞 → BL13", lp("肺俞").codes.join() === "BL13", lp("肺俞"));
const sishen = points.find((p) => /四神/.test(p.nameZh || ""));
check("別的代碼 + 中文名:「M-HN-1 四神聰」用中文名對(四神聰必須在穴位資料裡)", !!sishen && lp(`M-HN-1 ${sishen.nameZh}`).codes.join() === sishen.code, [sishen, lp(`M-HN-1 ${sishen && sishen.nameZh}`)]);
check("對不到的別名代碼本身不猜(M-UE-48 沒有中文名時不連)", lp("M-UE-48").codes.length === 0);
const noise = lh("Gui Zhi Tang 40, Long Gu 10\n每次 5g,一天三次,熱水溶解,服前搖勻");
check("中文服法用語不算對不到的藥名", noise.unmatched.length === 0 && noise.formulas.includes("formula.gui_zhi_tang"), noise);

// ── 只加不刪 ──
const note = { id: "n1", pointsUsed: "GB-20 / 風池\nLI-4", formulaHerbs: "Gui Zhi Tang 40", acupointLinks: ["HT7"], formulaLinks: ["formula.ge_gen_tang"], herbLinks: [] };
const snap = JSON.stringify(note);
const plan = A.planNote(note, pIdx, hIdx);
check("plan 只列新的", plan.addPoints.join() === "GB20,LI4" && plan.addFormulas.join() === "formula.gui_zhi_tang", plan);
const after = A.applyToNote(note, plan);
check("套用 = 併集:原本的 HT7 / 葛根湯還在", after.acupointLinks.join() === "HT7,GB20,LI4" && after.formulaLinks.join() === "formula.ge_gen_tang,formula.gui_zhi_tang", after);
check("不改輸入、其他欄位不動", JSON.stringify(note) === snap && after.pointsUsed === note.pointsUsed && after.formulaHerbs === note.formulaHerbs);
const twice = A.planNote(after, pIdx, hIdx);
check("再跑一次 → 沒有要加的(冪等)", !twice.addPoints.length && !twice.addFormulas.length && !twice.addHerbs.length);
const cases = [{ id: "c1", soapNotes: [note, { id: "n2", pointsUsed: "", formulaHerbs: "" }] }, { id: "c2", soapNotes: [] }];
const all = A.planAll(cases, pIdx, hIdx);
check("planAll 統計", all.totals.notes === 2 && all.totals.notesChanged === 1 && all.totals.points === 2 && all.totals.formulas === 1, all.totals);
const applied = A.applyAll(cases, all);
check("applyAll:只動有要加的那筆;沒變的病例是同一個物件", applied[0].soapNotes[0].acupointLinks.length === 3 && applied[0].soapNotes[1] === cases[0].soapNotes[1] && applied[1] === cases[1]);

// 句尾的句點不是小數點(2026-12-03:貼上的病歷「BL40, BL65.」最後一穴沒連到)
check("句尾有句點的穴位照樣連", A.linkPoints("LI4, SP6.", pIdx).codes.join() === "LI4,SP6" && A.linkPoints("LI4, SP6.", pIdx).unmatched.length === 0, A.linkPoints("LI4, SP6.", pIdx));
check("小數不是穴位(ST36.5 不連 ST36 也不連 ST3)", A.linkPoints("ST36.5", pIdx).codes.length === 0, A.linkPoints("ST36.5", pIdx));

// ── 接線 ──
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
{
  const prev = { pointsUsed: "ST36 SP6", formulaHerbs: "葛根湯", acupointLinks: ["ST36", "SP6"] };
  const cut = Object.assign({}, prev, { acupointLinks: ["SP6"], formulaLinks: [] });
  const kept = A.applyToNote(cut, A.planNote(cut, pIdx, hIdx, prev));
  check("編輯存檔:手動刪掉的連結不會跑回來", kept.acupointLinks.join() === "SP6" && kept.formulaLinks.length === 0, kept);
  const more = Object.assign({}, cut, { pointsUsed: "ST36 SP6 LI4" });
  check("編輯存檔:這次新寫到的照樣連", A.applyToNote(more, A.planNote(more, pIdx, hIdx, prev)).acupointLinks.join() === "SP6,LI4");
  check("app.js 存檔時有把原本那筆給自動連結", /planNote\(nextNote, soapLinkIx\.pIdx, soapLinkIx\.hIdx, current\)/.test(fs.readFileSync(path.join(ROOT, "app.js"), "utf8")));
}
check("index.html 載入 js/auto-link.js(在 app.js 之前)", srcs.indexOf("js/auto-link.js") > -1 && srcs.indexOf("js/auto-link.js") < srcs.indexOf("app.js"));
check("就診交接寫入時自動補連結", /AcuTingAutoLink[\s\S]{0,400}applyHandoff|applyHandoff[\s\S]{0,1200}AcuTingAutoLink/.test(app));
check("回補工具:先備份、勾核對才套用(不用 confirm)", /autoLinkBackedUp/.test(app) && /autoLinkChecked/.test(app));
// ── Phase A(2026-12-02)接線 ──
check("A3:SOAP 表單存檔也跑自動連結(存的是連結後的那筆)", /const savedNote = soapLinkIx \? soapLinkIx\.A\.applyToNote\(nextNote/.test(app) && /entry\.id === editingSoapId \? savedNote : entry/.test(app) && /\[\.\.\.item\.soapNotes, savedNote\]/.test(app));
check("A1/A2:usedIn 支援穴位 / 方劑 / 中藥", /point: "acupointLinks"/.test(app) && /herb: "herbLinks"/.test(app) && /formula: "formulaLinks"/.test(app));
check("A1:穴位卡兩種版型都掛「我的病例」", (app.match(/useSectionHtml\("point", point\.code, "穴"\)/g) || []).length === 2);
check("「我的病例」一律寫明使用紀錄不代表療效、列出未判定數", /這是使用紀錄,不代表療效/.test(app) && /未判定 \$\{tally\[""\]\}/.test(app));
const kjs = fs.readFileSync(path.join(ROOT, "js/knowledge.js"), "utf8");
check("A2:中藥卡與方劑卡共用同一個「我的病例」區塊", /useSectionHtml\("herb", record\.id, "藥"\)/.test(kjs) && /useSectionHtml\("formula", record\.id, "方", \{ bare: true \}\)/.test(kjs));
check("A7:補就診日期面板只列、只開原本的編輯框,不自己填日期", /function renderMissingDatePanel/.test(app) && /openSoapEditor\(n\)/.test(app) && !/visitDate\s*=\s*localDateISO\(\)[^\n]*renderMissingDatePanel/.test(app));

// ── M 代號對照表(2026-12-11):每一列都要有 repo 內來源,而且來源真的這樣寫 ──
// 卡 = data/acupoints/extra_points.json 該 EX 卡的 pointIdentityZh(穴位線寫的身分宣告);
// pdf = curriculum/acupoints/Techniques 3 points.md 的「## p.N」那一頁(抽取文字,頁碼即 PDF #pN)。
{
  const MT = A.M_CODE_ALIASES, EXCL = A.M_CODE_EXCLUDED;
  const cards = JSON.parse(fs.readFileSync(path.join(ROOT, "data/acupoints/extra_points.json"), "utf8"));
  const byCode = new Map(cards.map((c) => [c.code, c]));
  const M_ANY = /(?<![A-Za-z])M-(HN|UE|LE|BW|CA)-0*(\d{1,3})(?![\dA-Za-z])/g;
  const mIn = (s) => [...String(s || "").matchAll(M_ANY)].map((x) => A.mCodeKey(x[1], x[2]));
  const identity = (c) => [].concat(c.pointIdentityZh || []).join("\n");
  const nomen = (c) => [].concat((c.field_sources || {}).nomenclature || []).join("\n");
  const pdfMd = fs.readFileSync(path.join(ROOT, "curriculum/acupoints/Techniques 3 points.md"), "utf8");
  const pages = new Map();
  const parts = pdfMd.split(/^## p\.(\d+)\s*$/m);   // [頁前, "1", 第1頁, "2", 第2頁, …]
  for (let i = 1; i < parts.length; i += 2) pages.set(Number(parts[i]), parts[i + 1]);

  // 抽到 0 筆 = 量測壞了,不是「全部都對」
  check("M 對照表:分母合理(≥ 20 列;課件抽得到 ≥ 12 頁)", MT.length >= 20 && pages.size >= 12, { rows: MT.length, pages: pages.size });
  check("M 對照表:代號寫法一律不補零、不重複", MT.every((r) => mIn(r.m).join() === r.m) && new Set(MT.map((r) => r.m)).size === MT.length, MT.map((r) => r.m));
  const noCard = [], notSaid = [], noPage = [], noAlias = [], notLoaded = [], clash = [];
  for (const r of MT) {
    for (const ex of r.ex) {
      const c = byCode.get(ex);
      if (!c || c.review_status === "deprecated") { noCard.push(r.m + "→" + ex); continue; }
      if (!mIn(identity(c)).includes(r.m)) notSaid.push(r.m + "→" + ex);
      if (!pIdx.codes.has(ex)) notLoaded.push(ex);
      for (const n of r.names || []) if (!(identity(c) + "\n" + nomen(c)).includes(n)) noAlias.push(r.m + " " + n);
    }
    if (r.pdf !== undefined && !mIn(pages.get(r.pdf)).includes(r.m)) noPage.push(r.m + " #p" + r.pdf);
    // 別名不准撞到別張卡的名字:撞了的話「M-HN-14 / 鼻通」會被當成自相矛盾、或更糟,連錯
    for (const n of r.names || []) { const hit = A.linkPoints(n, pIdx).codes; if (hit.length && !hit.every((c) => r.ex.includes(c))) clash.push(n + "→" + hit.join("|")); }
  }
  check("M 對照表:每個 EX 代號都有卡、沒退役", noCard.length === 0, noCard);
  check("M 對照表:每一列的 EX 卡自己的 pointIdentityZh 寫了這個 M 代號", notSaid.length === 0, notSaid);
  check("M 對照表:標了課件頁的,那一頁真的有這個 M 代號", noPage.length === 0, noPage);
  check("M 對照表:別名寫在那張卡的身分宣告或命名來源裡", noAlias.length === 0, noAlias);
  check("M 對照表:EX 卡有載進 app 的穴位索引(不然連不到)", notLoaded.length === 0, notLoaded);
  check("M 對照表:別名沒有撞到別張卡", clash.length === 0, clash);
  // 反掃:卡上宣告的每個 M 代號,都要在表上(對到這張卡)或在排除清單(寫明理由)。穴位線新增 M 代號時這裡會紅。
  const missing = [];
  let declared = 0;
  for (const c of cards) for (const m of new Set(mIn(identity(c)))) {
    declared++;
    const row = MT.find((r) => r.m === m);
    if (!(row && row.ex.includes(c.code)) && !EXCL[m]) missing.push(c.code + " " + m);
  }
  check("M 對照表反掃:卡上宣告的 M 代號都有列(或寫明排除理由)", declared >= 20 && missing.length === 0, { declared, missing });
  check("M 對照表:排除清單每條都有理由、也真的是卡上宣告過的", Object.entries(EXCL).every(([m, why]) => why.length > 10 && cards.some((c) => mIn(identity(c)).includes(m))));

  // 真的索引:任務的驗收三例 + acu-sets 同一條路
  const S = require("../js/acu-sets.js");
  const done = S.parse("M-HN-06 / 魚腰\nM-HN-09 / 太陽\nM-HN-14 / 鼻通", { index: pIdx, autoLink: A }).sets.flatMap((s) => s.items);
  check("真的索引:M-HN-06 魚腰 / M-HN-09 太陽 / M-HN-14 鼻通 → EX-HN4 / EX-HN5 / EX-HN8", done.map((i) => i.mapped && i.code).join() === "EX-HN4,EX-HN5,EX-HN8", done.map((i) => [i.raw, i.code]));
  // 只寫代號、而且補零(M-HN-06 寫法):每一列都要連到它的卡
  const padded = (m) => m.replace(/-(\d)$/, "-0$1");
  const offRows = MT.filter((r) => r.ex.length === 1 && lp(padded(r.m)).codes.join() !== r.ex[0]).map((r) => [padded(r.m), lp(padded(r.m))]);
  check("真的索引:表上每一列只寫代號(含補零)都連得到(一碼兩卡的除外)", offRows.length === 0, offRows);
  check("真的索引:一碼兩卡(M-HN-20)只寫代號不猜", lp("M-HN-20").codes.length === 0 && lp("M-HN-20").ambiguous.length === 1);
  check("真的索引:沒來源的 M-UE-48 / 肩前 照舊列為對不到", lp("M-UE-48 / 肩前").codes.length === 0 && lp("M-UE-48 / 肩前").unmatched.length === 2, lp("M-UE-48 / 肩前"));
  check("真的索引:肩前(EX-UE18)只能手動選 —— 中文名、拼音、別名、代號都不自動連(SOL 2026-12-29 自動選穴禁止)", ["肩前", "肩前穴", "肩內陵", "Jianqian", "EX-UE18"].every((x) => !lp(x).codes.includes("EX-UE18")) && !pIdx.codes.has("EX-UE18"), ["肩前", "Jianqian", "EX-UE18"].map(lp));
  check("真的索引:代號跟名字對到不同卡 → 不連、列出來", lp("M-HN-06 / 太陽").codes.length === 0 && lp("M-HN-06 / 太陽").ambiguous.length === 1, lp("M-HN-06 / 太陽"));
  check("真的索引:「M 代號 / 另一個代號」兩個都列,不吞掉另一個(畫面上因此不判成單一穴)", (() => { const x = lp("M-HN-06 / ST2"); return x.codes.join() === "EX-HN4,ST2"; })(), lp("M-HN-06 / ST2"));
  check("真的索引:一個 token 裡混經穴與 M 代號,依出現順序都連;沒來源的 M 代號列出來", (() => { const x = lp("ST4 ST6 M-HN-06(Yuyao) M-UE-48(Jianqian)"); return x.codes.join() === "ST4,ST6,EX-HN4" && x.unmatched.includes("M-UE-48"); })(),
    lp("ST4 ST6 M-HN-06(Yuyao) M-UE-48(Jianqian)"));
}

console.log(`validate-auto-link: ${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
