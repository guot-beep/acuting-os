/* 首頁搜尋排名契約(2026-09-07,包 A;第二輪加了審查 H1/H2/H4/M1/M2/M4 的案例)
 *
 * 比對與排名在 js/search-core.js(直接 require);app.js 只剩把資料交過去的 knowledgeRecords / unifiedSearch /
 * caseDeepText / homeSearchDestination,逐字抽出來跑。資料用**真的** data/generated。契約:
 *   1. 身分命中(id / code / 名字 / 拼音 / 別名;拼音帶不帶空格同義)贏內文命中(功效 / 主治 / 組成 / 標籤 / 位置)。
 *   2. Enter 開的那一筆 = AcuTingSearch.best = 下拉第一列(renderGlobalResults 用同一把尺排分組)。
 *   3. 無命中 → "empty";任何查詢都不會回到「穴位目錄 0 筆」那條舊路。
 *   4. 退役卡不進搜尋;同分時病症/症狀排在穴位前。
 *   5. 索引不改變結果:重用索引與每次重建逐筆相同;換陣列、筆數變了會重建;病例永遠不進索引。
 *
 * 穴位替身:361 經穴(points_361.js)+ 董氏索引(data/tung/point_index.js)+ app_data 的耳穴/頭皮/奇穴,
 * 欄位對應 app.js 的 adapt361Record / tungIndexPoint;不是 loadPoints() 的 947 筆(那條綁 localStorage 與
 * mergeByCode),所以這裡印出替身筆數並要求 ≥ 900 —— 少於這個數表示某個來源沒載到,契約不算數(審查 H4)。
 * 用法:node scripts/test-unified-search.js [--json]
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const appSrc = fs.readFileSync(path.join(root, "app.js"), "utf8");
const { extractFunctions } = require("./lib/extract-app-functions");
const S = require("../js/search-core");
const code = extractFunctions(appSrc, ["knowledgeRecords", "unifiedSearch", "caseDeepText", "homeSearchDestination"]);

/* ---- 真資料(走 repo 唯一的 node 端載入器,不自己解析發射格式)---- */
const { loadKnowledge, loadGeneratedGlobal } = require("./lib/load-knowledge");
const K = loadKnowledge();
const P361 = loadGeneratedGlobal("data/generated/points_361.js", "ACUTING_POINTS_361");
const TUNG = loadGeneratedGlobal("data/tung/point_index.js", "ACUTING_TUNG_INDEX");
const APP = loadGeneratedGlobal("data/generated/app_data.js", "ACUTING_APP_DATA");
if (!K || !P361 || !TUNG || !APP) { console.error("FAIL — 讀不到 data/generated 知識分片 / points_361.js / tung/point_index.js / app_data.js(先跑 node scripts/build-data.js)"); process.exit(1); }
const ctx = {};
vm.createContext(ctx);
ctx.globalThis = ctx;
ctx.window = ctx;
ctx.ACUTING_KNOWLEDGE = K;
require("./lib/attach-knowledge-read.js")(ctx);
ctx.AcuTingSearch = S;
// 穴位替身:只搬搜尋會讀的欄位,對應 app.js adapt361Record / tungIndexPoint 的命名
const std = P361.map((r) => ({
  code: r.code, nameZh: r.chinese || r.code, nameEn: r.english || r.code, pinyin: r.pinyin || r.code,
  meridian: r.meridian_display || r.channel_zh || "", region: r.region || "", location: r.location_zh || "", locationEn: r.location_en || "",
  functions: r.functions_zh || r.functions || [], functionsEn: r.functions_en || [], patterns: r.tcm_pattern_ids || [], patternsEn: r.indications_en || [],
  anatomy: r.anatomy_terms || [], evidence: r.evidence || "", cautions: r.cautions || "",
  actionTagsZh: r.action_tags_zh || [], actionTagsEn: r.action_tags_en || [], diseaseTagsZh: r.disease_tags_zh || [], diseaseTagsEn: r.disease_tags_en || [],
  pointIdentityZh: r.point_identity_zh || [], pointIdentityEn: r.point_identity_en || [], otherNamesZh: r.other_names_zh || ""
}));
const tung = (TUNG.points || []).map((r) => ({
  code: r.code, standardCode: r.display_code || r.code, nameZh: r.name_zh || r.name_en, nameEn: r.name_en, pinyin: r.pinyin || r.name_en,
  meridian: "Master Tung / 董氏奇穴", region: `${r.zone_zh || r.zone_en} · ${r.region_zh || r.region_en}`,
  location: r.location_zh || "", locationEn: r.location_en || "",
  functions: (r.traditional_functions_zh || []).join("、"), functionsEn: (r.traditional_functions_en || []).join(" "),
  patterns: r.indications_zh || [], patternsEn: r.indications_en || [], cautions: (r.contraindications || []).join(" ")
}));
const extras = [...(APP.auricularPoints || []), ...(APP.scalpPoints || []), ...(APP.extraPoints || [])].filter((p) => p && p.code && (p.nameZh || p.name_zh));
const seen = new Set();
ctx.points = [...std, ...tung, ...extras].filter((p) => { if (seen.has(p.code)) return false; seen.add(p.code); return true; });
ctx.clinicalCases = [];
vm.runInContext(code, ctx, { filename: "app.js(extract)" });

/* ---- 契約 ---- */
const SEEDS = [
  // Ting 的 10 個種子
  { q: "LI4", want: { key: "points", id: "LI4" } },
  { q: "合谷", want: { key: "points", id: "LI4" } },
  { q: "黃耆", want: { key: "herbs", id: "herb.huang_qi" }, never: "formula.dang_gui_liu_huang_tang" },
  { q: "Huang Qi", want: { key: "herbs", id: "herb.huang_qi" } },
  { q: "herb.huang_qi", want: { key: "herbs", id: "herb.huang_qi" } },
  { q: "桂枝湯", want: { key: "formulas", id: "formula.gui_zhi_tang" } },
  { q: "formula.gui_zhi_tang", want: { key: "formulas", id: "formula.gui_zhi_tang" } },
  { q: "PCOS", want: { key: "conditions", id: "cond.pcos" } },
  { q: "失眠", want: { key: "conditions", id: "cond.insomnia" }, neverKey: "points" },
  { q: "zzzz_no_match_20260905", want: null },
  // 審查第二輪:拼音帶空格(H1)、董氏顯示代碼與位置文字(H2)、prefix 平手(M1)、退役卡(M2)、英文別名(M4)
  { q: "Tai Chong", want: { key: "points", id: "LR3" } },
  { q: "he gu", want: { key: "points", id: "LI4" }, never: "formula.bai_he_gu_jin_tang" },
  { q: "zu san li", want: { key: "points", id: "ST36" } },
  { q: "T 11.01", want: { key: "points", id: "T11.01" } },
  { q: "第二掌骨", want: { key: "points" } },
  { q: "感冒", want: { key: "conditions", id: "cond.common_cold" }, neverKey: "points" },
  { q: "蘇子", want: { key: null }, never: "herb.su_zi" },
  { q: "Ma Zi Ren", want: { key: "herbs" }, never: "formula.ma_zi_ren_wan" },
  // 證型(2026-09-09):placeholder 承諾的「血虛」要開證型卡,不是內文含它的方
  { q: "血虛", want: { key: "patterns", id: "pattern.blood_deficiency" }, never: "formula.run_chang_wan" },
  { q: "Blood Deficiency", want: { key: "patterns", id: "pattern.blood_deficiency" } },
  // 2026-12-29 SOL 派工 CLAUDE-ARCH-NEXT-01 的搜尋缺口:連字號、舊經絡前綴、補充劑、檢查卡、藥物分類、縮寫
  ...Object.entries({ "LI-4": "LI4", "ST-36": "ST36", "SP-6": "SP6", "GB-21": "GB21", "GV-1": "GV1", "EXUE12": "EX-UE12", "EX UE 12": "EX-UE12",
    "DU1": "GV1", "UB40": "BL40", "Ren 12": "CV12", "Liv 3": "LR3", "liv-3": "LR3", "P6": "PC6", "SJ5": "TE5", "KD 3": "KI3", "LI–4": "LI4", "22.05": "T22.05" })
    .map(([q, id]) => ({ q, want: { key: "points", id } })),
  { q: "LBP", want: { key: "symptoms", id: "sym.low_back_pain" } },
  { q: "HTN", want: { key: "conditions", id: "cond.hypertension" } },
  { q: "CTS", want: { key: "conditions", id: "cond.carpal_tunnel" } },
  { q: "URI", want: { key: "conditions", id: "cond.common_cold" } },
  // 2026-12-30:縮寫標 0 的卡就是 Enter 要開的那張(同一縮寫兩個 0 取前面那張);逐一從表展開,新增縮寫自動有測試
  ...Object.entries({ ...S.ABBREVIATIONS, ...S.PLAIN_TERMS }).filter(([, m]) => Object.values(m).includes(0))
    .map(([q, m]) => { const id = Object.keys(m).find((k) => m[k] === 0); return { q: q.toUpperCase(), want: { key: id.startsWith("sym.") ? "symptoms" : "conditions", id } }; }),
  { q: "can’t sleep", want: { key: "symptoms", id: "sym.insomnia" } },   // 手機鍵盤的彎撇號
  { q: "weight gain", want: { key: "conditions", id: "cond.obesity" } },
  { q: "jaw pain", want: { key: "conditions", id: "cond.tmd" } },
  { q: "高血脂", want: { key: "conditions", id: "cond.dyslipidemia" } },
  { q: "MI", want: { key: "conditions", id: "cond.myocardial_infarction" }, never: "cond.migraine" },
  { q: "HA", want: { key: "symptoms", id: "sym.headache" }, never: "cond.hashimoto" },
  { q: "migraine", want: { key: "conditions", id: "cond.migraine" } },   // 負控:全名不受縮寫影響
  { q: "MAOI", want: { key: "pharmDrugs", id: "drug.phenelzine" } },
  { q: "MAO inhibitor", want: { key: "pharmDrugs", id: "drug.phenelzine" } },
  { q: "SSRI", want: { key: "pharmDrugs" } },
  { q: "heparin", want: { key: "pharmDrugs", id: "drug.heparin" } },   // 分類也叫 Heparins:藥名本身要贏
  { q: "beta blocker", want: { key: "pharmDrugs" } },
  { q: "ACE inhibitor", want: { key: "pharmDrugs" } },
  { q: "魚油", want: null },   // 卡上沒有這個中文名,別名要由資料補,不在搜尋程式裡代填
  { q: "fish oil", want: { key: "supplements" } },
  { q: "5-HTP", want: { key: "supplements" } },
  { q: "melatonin", want: { key: "supplements" } },
  { q: "Spurling", want: { key: "exams", id: "exam.cervical_compression" } },
  { q: "SLR", want: { key: "exams", id: "exam.straight_leg_raise" } },
  { q: "直腿抬高", want: { key: "exams", id: "exam.straight_leg_raise" } }
];
const idOf = (key, rec) => (key === "points" ? rec.code : rec.id);
const rows = [];
let bad = 0;
for (const seed of SEEDS) {
  const res = ctx.unifiedSearch(seed.q);
  const dest = ctx.homeSearchDestination(seed.q);
  const best = S.best(res);
  const totals = res ? Object.fromEntries(Object.entries(res).filter(([, g]) => g.total).map(([k, g]) => [k, `${g.total}@${g.best}`])) : {};
  const got = dest.kind === "open" ? `${dest.key}:${idOf(dest.key, dest.rec)}` : dest.kind;
  const problems = [];
  if (seed.want === null) {
    if (dest.kind !== "empty") problems.push(`應為 empty,得到 ${got}`);
    if (res && Object.values(res).some((g) => g.total)) problems.push("無命中查詢卻有分組有筆數");
  } else {
    if (dest.kind !== "open") problems.push(`應開卡,得到 ${got}`);
    else {
      if (seed.want.key && dest.key !== seed.want.key) problems.push(`應在 ${seed.want.key},得到 ${got}`);
      if (seed.want.id && idOf(dest.key, dest.rec) !== seed.want.id) problems.push(`應開 ${seed.want.id},得到 ${got}`);
      if (seed.never && (dest.rec.id === seed.never || dest.rec.code === seed.never)) problems.push(`開到禁止的 ${seed.never}`);
      if (seed.neverKey && dest.key === seed.neverKey) problems.push(`落到禁止的類別 ${seed.neverKey}`);
      if ((dest.rec.review_status || dest.rec.reviewStatus) === "deprecated") problems.push("開到退役卡");
      // 契約 2:best = 各組 best 的最小值,同分取 GR_GROUP_ORDER 較前者;searchTargetData 拿得到開卡要的鍵
      const minScore = Math.min(...Object.values(res).map((g) => g.best));
      if (best.score !== minScore) problems.push(`best 分數 ${best.score} ≠ 各組最小 ${minScore}`);
      const firstGroupWithMin = S.GROUP_ORDER.find((k) => res[k] && res[k].best === minScore);
      if (best.key !== firstGroupWithMin) problems.push(`同分時應取 ${firstGroupWithMin},得到 ${best.key}`);
      const data = S.targetData(dest.key, dest.rec);
      if (!(data.code || data.id)) problems.push("targetData 沒有 code/id,Enter 開不了");
    }
  }
  if (!["open", "cases", "empty"].includes(dest.kind)) problems.push(`未知的 kind ${dest.kind}`);
  if (problems.length) bad++;
  rows.push({ q: seed.q, got, totals, problems });
}

/* 契約 1 的單元斷言 */
const unit = [
  ["身分 exact", S.scoreRecord("失眠", ["失眠"], []), 0],
  ["內文 exact 要 +3", S.scoreRecord("失眠", ["申脈"], ["失眠", "癲癇"]), 3],
  ["身分 substring 仍贏內文 exact", S.scoreRecord("眠", ["失眠"], ["眠"]), 2],
  ["拼音去空格 exact", S.scoreRecord("tai chong", ["LR3", "太衝", "Great Surge", "Taichong"], []), 0],
  ["顯示代碼去空格 exact", S.scoreRecord("t 11.01", ["T11.01", "T 11.01"], []), 0],
  ["去空格後只是 substring 仍 2 分", S.scoreRecord("he gu", ["Bai He Gu Jin Tang"], []), 2],
  ["都不中 → -1", S.scoreRecord("x", ["失眠"], ["申脈"]), -1],
  ["idSlug:cond.pcos → pcos", S.idSlug("cond.pcos"), "pcos"],
  ["idSlug:formula.gui_zhi_tang → gui zhi tang", S.idSlug("formula.gui_zhi_tang"), "gui zhi tang"],
  ["idSlug:沒有點 → 空字串", S.idSlug("LI4"), ""],
  ["groupOrder 漏登記要丟錯", (() => { try { S.groupOrder("nope"); return "no-throw"; } catch (e) { return "throw"; } })(), "throw"],
  ["病症排在穴位前(同分 tie-break)", S.GROUP_ORDER.indexOf("conditions") < S.GROUP_ORDER.indexOf("points"), true]
];
for (const [label, got, want] of unit) if (got !== want) { bad++; rows.push({ q: `[unit] ${label}`, got: String(got), totals: {}, problems: [`應為 ${want}`] }); }

/* 病症的內文只比對卡上印得出來的字(2026-12-24):以前比對匯入的通用分型,搜「勃起」跳出原發性痛經、五十肩 */
const symName = new Map(K.symptoms.records.map((r) => [r.id, `${r.name_zh || ""} ${r.name_en || ""}`]));
for (const q of ["勃起", "耳鳴", "盜汗", "tinnitus"]) {
  const hits = ctx.unifiedSearch(q).conditions;
  const blind = hits.items.filter((c) => ![c.name_zh, c.name_en, c.id, S.txt(c.aliases_zh), S.txt(c.aliases_en), c.category, c.summary_zh, ...(c.sign_symptom_ids || []).map((id) => symName.get(id))].join(" ").toLowerCase().includes(q));
  if (!hits.total || hits.total > 20 || blind.length) { bad++; rows.push({ q: `[看得到的字] ${q}`, got: `${hits.total} 張`, totals: {}, problems: [blind.length ? `命中但卡上沒這個字:${blind.map((c) => c.id).join("、")}` : "張數不合理(0 張或超過 20 張)"] }); }
}

/* 契約 5:索引。比的是整份結果(每一組的筆數、最佳分數、前幾筆是誰),不是只比第一筆。 */
{
  const fail = (label, why) => { bad++; rows.push({ q: `[索引] ${label}`, got: "", totals: {}, problems: [why] }); };
  const shape = (res) => JSON.stringify(res && Object.entries(res).map(([k, g]) => [k, g.total, g.best === Infinity ? "-" : g.best, g.items.map((r) => idOf(k, r) || r.patientCode)]));
  const queries = [...new Set([...SEEDS.map((s) => s.q), "a", "痛", "氣", "qi", "li", "deficiency", "cond.", "  SP6 ", "warfarin", "脾 胃", "é"])];
  const src = (over = {}) => ({ points: ctx.points, cases: [], records: ctx.knowledgeRecords, ...over });
  let compared = 0;
  for (const q of queries) {
    const reused = shape(S.search(q, src()));
    S.forget();
    if (reused !== shape(S.search(q, src()))) fail(q, "重用索引跟重建的結果不同");
    if (reused !== shape(S.search(q, src()))) fail(q, "同一個索引連搜兩次結果不同");
    compared++;
  }
  if (compared < 20) fail("分母", `只比了 ${compared} 個查詢`);
  const extra = { code: "ZZQX9", nameZh: "索引測試穴" }, count = (over) => S.search("zzqx9", src(over)).points.total;
  if (count() !== 0) fail("前提", "測試用的代號本來就搜得到");
  if (count({ points: [...ctx.points, extra] }) !== 1) fail("換新陣列", "新增的穴位搜不到(索引沒有重建)");
  const grow = [...ctx.points]; count({ points: grow }); grow.push(extra);
  if (count({ points: grow }) !== 1) fail("就地 push", "筆數變了索引沒有重建");
  const cases = [{ patientCode: "FX-OLD", caseTitle: "" }], caseCount = (q) => S.search(q, src({ cases })).cases.total;
  if (caseCount("fx-old") !== 1) fail("病例", "搜不到病例");
  cases[0].patientCode = "FX-NEW";
  if (caseCount("fx-old") !== 0 || caseCount("fx-new") !== 1) fail("病例", "就地改了病例,搜尋還是舊的(病例不准進索引)");
}

/* 契約 2 的畫面那一半:用真資料真的畫出下拉,第一列就是 Enter 開的那一筆。
 * 2026-12-29 搬模組時多剪掉一個 grItem,上面每一條都還是綠的,只有真的畫才會壞。 */
{
  const names = ["grItem", "renderGlobalResults", "modeText", "escapeHtml", "escapeAttribute", "examStarLabel", "examStarMark"];
  const pick = (n) => { const m = appSrc.match(new RegExp(`^function ${n}\\([\\s\\S]*?^}$`, "m")); return m ? m[0] : ""; };
  const missing = names.filter((n) => !pick(n));
  if (missing.length) { bad++; rows.push({ q: "[畫面] 抽取", got: "", totals: {}, problems: [`app.js 找不到 ${missing.join("、")}`] }); }
  else {
    const box = { innerHTML: "", hidden: false, querySelectorAll: () => [], querySelector: () => null };
    Object.assign(ctx, { globalResultsEl: box, contentMode: "bilingual", clearGlobalResults() {} });
    vm.runInContext(names.map(pick).join("\n"), ctx, { filename: "app.js(render)" });
    for (const seed of SEEDS.filter((x) => x.want)) {
      let why = "";
      try {
        ctx.renderGlobalResults(seed.q);
        const first = (box.innerHTML.match(/<button type="button" class="gr-item"[^>]*>/) || [""])[0], dest = ctx.homeSearchDestination(seed.q), id = idOf(dest.key, dest.rec);
        if (!first.includes(`data-kind="${S.KIND_BY_GROUP[dest.key]}"`) || !first.includes(`"${id}"`)) why = `第一列不是 ${id}:${first.slice(0, 120)}`;
      } catch (e) { why = "畫不出來:" + e.message; }
      if (why) { bad++; rows.push({ q: `[畫面] ${seed.q}`, got: "", totals: {}, problems: [why] }); }
    }
  }
}

/* 契約 6:寫法正規化不准配錯(2026-12-29) */
{
  const fail = (label, why) => { bad++; rows.push({ q: `[正規化] ${label}`, got: "", totals: {}, problems: [why] }); };
  const STD_PREFIX = ["LU", "LI", "ST", "SP", "HT", "SI", "BL", "KI", "PC", "TE", "GB", "LR", "GV", "CV"];
  // 跟自動連結說同一件事:它認的舊前綴這裡都要認,而且指到同一條經
  const autoSrc = (fs.readFileSync(path.join(root, "js/auto-link.js"), "utf8").match(/const PREFIX = \{([^}]*)\}/) || [])[1] || "";
  const auto = [...autoSrc.matchAll(/(\w+): "(\w+)"/g)];
  if (auto.length < 5) fail("auto-link PREFIX", `只抽到 ${auto.length} 個`);
  for (const [, from, to] of auto) if (S.POINT_PREFIX[from] !== to) fail(from, `auto-link 說是 ${to},搜尋說是 ${S.POINT_PREFIX[from]}`);
  // 361 個經穴 × 每一種寫法,Enter 都要開到那一個
  let forms = 0;
  for (const p of std) {
    const [, pre, num] = /^([A-Z]+)(\d+)$/.exec(p.code) || [];
    if (!STD_PREFIX.includes(pre)) { fail(p.code, "不認得的經脈前綴"); continue; }
    const pres = [pre, ...Object.keys(S.POINT_PREFIX).filter((k) => S.POINT_PREFIX[k] === pre)];
    for (const x of pres) for (const w of [x + num, `${x}-${num}`, `${x} ${num}`]) { forms++; if (S.pointCode(w) !== p.code) fail(w, `應為 ${p.code},得到 ${S.pointCode(w)}`); }
    const d = ctx.homeSearchDestination(`${pres[pres.length - 1]}-${num}`);
    if (!(d.kind === "open" && d.key === "points" && d.rec.code === p.code)) fail(p.code, "Enter 沒有開到這個穴");
  }
  if (forms < 1500) fail("分母", `只比了 ${forms} 種寫法`);
  // 不該被當成穴位的:維生素、不存在的號碼、夾在句子裡的、血型
  for (const q of ["K1", "H1", "B12", "D3", "LI-99x", "LI4 LV3", "take LI-4", "A1", "T4", "PC", "-4", "LI--"]) if (S.pointCode(q)) fail(q, `不該當成 ${S.pointCode(q)}`);
  if (ctx.homeSearchDestination("LI-99").kind !== "empty") fail("LI-99", "不存在的號碼開了東西");
  // 縮寫指到的卡、分類通稱掛的分類都要存在而且沒退役
  const live = new Set([...K.conditionCanon.records, ...K.symptoms.records].filter((r) => r.review_status !== "deprecated").map((r) => r.id));
  for (const [a, m] of Object.entries({ ...S.ABBREVIATIONS, ...S.PLAIN_TERMS })) for (const id of Object.keys(m)) if (!live.has(id)) fail(a, `指到不存在的 ${id}`);
  // 對照表指到的每一張卡都要在畫面列得出來的那幾筆裡(每組最多 PER_GROUP 筆)
  for (const [a, m] of Object.entries({ ...S.ABBREVIATIONS, ...S.PLAIN_TERMS })) {
    const shown = new Set(Object.values(ctx.unifiedSearch(a)).flatMap((g) => g.items.map((x) => x.id)));
    for (const id of Object.keys(m)) if (!shown.has(id)) fail(a, `${id} 沒有列出來`);
  }
  const classes = new Set(K.pharmDrugClasses.records.map((c) => c.id));
  for (const id of Object.keys(S.CLASS_TERMS)) if (!classes.has(id)) fail(id, "分類不存在");
  // 「不是這一類」的不准混進來
  const drugs = (q) => S.search(q, { points: [], cases: [], records: (k) => k === "pharmDrugs" ? { ...K.pharmDrugs }.records.map((d) => ({ id: d.id, drugclass_id: d.drugclass_id })) : ctx.knowledgeRecords(k) }).pharmDrugs.items.map((d) => d.id);
  if (drugs("nsaid").includes("drug.acetaminophen") || !drugs("nsaid").length) fail("NSAID", drugs("nsaid").join());
  if (drugs("benzodiazepine").includes("drug.zolpidem") || !drugs("benzodiazepine").length) fail("benzodiazepine", drugs("benzodiazepine").join());
  if (drugs("doac").sort().join() !== "drug.apixaban,drug.dabigatran,drug.rivaroxaban") fail("DOAC", drugs("doac").join());
  // 新分組開得了:補充劑小卡每一張都畫得出來,安全提醒全印、有出處,不印劑量
  const card = require("../js/supplement-card.js"), zh = (z) => z, en = (z, e) => e;
  for (const r of K.supplementRecords.records) for (const [t, isEn] of [[zh, false], [en, true]]) {
    const html = card.render(r, t, isEn);
    if ((html.match(/<li>/g) || []).length !== r.key_safety_notes.length || (html.match(/<a href=/g) || []).length !== r.key_safety_notes.length) fail(r.id, "安全提醒或出處沒有全部印出來");
    if (/undefined|null|\[object/.test(html)) fail(r.id, "印出殘骸");
    if (r.typical_dose_range_en && html.includes(r.typical_dose_range_en)) fail(r.id, "印出未審核的劑量");
  }
  if (!/event\.key === "Enter"\) \{ event\.preventDefault\(\); runHomeSearch\(\); \}/.test(appSrc)) fail("Enter", "沒擋預設動作,同一下 Enter 會把剛開的卡按掉");
  for (const [k, needle] of [["exam", "openExam"], ["supplement", "AcuTingSupplementCard"]]) if (!new RegExp(`kind === "${k}"\\) \\{[^}]*${needle}`).test(appSrc)) fail(k, "openSearchTarget 沒有接上這一類");
}

/* 替身分母:少於 900 表示某個穴位來源沒載到 */
if (ctx.points.length < 900) { bad++; rows.push({ q: "[fixture] points", got: String(ctx.points.length), totals: {}, problems: ["穴位替身少於 900 筆(361 + 董氏 + 耳穴/頭皮/奇穴),契約不算數"] }); }

/* 契約 3 的結構斷言:runHomeSearch 本體不再有舊路,且直接開 dest */
const rhs = (appSrc.match(/\nfunction runHomeSearch\(\) \{[\s\S]*?\n\}\n/) || [""])[0];
const stale = rhs.match(/acupointDirectory|findExactPoint|getFilteredPoints/g);
if (!rhs || stale) { bad++; rows.push({ q: "[structure] runHomeSearch", got: stale ? stale.join(",") : "missing", totals: {}, problems: ["runHomeSearch 仍有落穴位目錄的舊路"] }); }
if (rhs && !(/homeSearchDestination\(query\)/.test(rhs) && /openSearchTarget\(/.test(rhs))) { bad++; rows.push({ q: "[structure] runHomeSearch", got: "body", totals: {}, problems: ["runHomeSearch 本體沒有走 homeSearchDestination → openSearchTarget"] }); }

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ pass: bad === 0, points: ctx.points.length, rows }, null, 2));
} else {
  console.log(`首頁搜尋排名契約 — ${SEEDS.length} 個種子查詢(真資料;穴位替身 ${ctx.points.length} 筆 = 361 經穴 ${std.length} + 董氏 ${tung.length} + 其他 ${extras.length},去重後)\n`);
  for (const r of rows) {
    const t = Object.entries(r.totals).map(([k, v]) => `${k}=${v}`).join(" ");
    console.log(`  ${r.problems.length ? "✗" : "✓"} ${r.q.padEnd(26)} → ${r.got.padEnd(34)} ${t}`);
    for (const p of r.problems) console.log(`      ! ${p}`);
  }
  console.log(bad ? `\nFAIL — ${bad} 條不符契約` : `\nPASS — ${SEEDS.length} 個種子查詢 + ${unit.length} 條單元斷言 + 替身分母 + 結構斷言全部符合`);
}
process.exit(bad ? 1 : 0);
