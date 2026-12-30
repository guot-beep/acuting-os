/* search-core.js — 全站搜尋的比對與排名(純函式,零 DOM、不讀 localStorage、不讀語言)。
 *
 * 從 app.js 搬出來的(2026-12-29 架構整改第一刀);排名規則一條都沒改,契約在 scripts/test-unified-search.js。
 * 分工:這裡決定「找到哪些、誰排第一、Enter 開哪一筆」;app.js 決定「畫成什麼樣子、按下去去哪裡」。
 *
 * 索引:以前每打一個字,約 3,000 筆記錄的全部欄位都重新攤平、轉小寫、串接一次。現在第一次搜尋時做一次,之後直接比。
 *   - 索引綁在「那一個陣列物件」上(WeakMap)。app.js 改穴位一律換新陣列(points = points.map(…)),換了就自動重建。
 *   - 筆數變了也重建。**就地改某一筆的欄位、不換陣列,索引不會知道** —— 要那樣寫的人請改成換陣列,或呼叫 forget(list)。
 *   - 病例永遠不進索引:筆數少、隨時在改,而且病人文字不該在別處多留一份。 */
(function (global) {
  "use strict";
  const PER_GROUP = 6;

  // 類別順序只在同分時才有意義;它也是 renderGlobalResults 分組順序的第二把尺。
  // 病症、症狀排在穴位前:打「感冒」是要看感冒這個病,不是董氏「感冒一穴」(兩邊都是 prefix,同分;審查 M1)。
  // 穴位代碼 / 穴名 exact 命中的查詢(LI4、合谷)不受影響,因為那時只有穴位是 0 分。
  // 證型(patterns)排在病症/症狀後、穴位前:「血虛」「肝鬱」這種辨證用語要開證型卡,不是標籤含它的穴位或方。
  const GROUP_ORDER = ["conditions", "symptoms", "patterns", "points", "formulas", "herbs", "cases", "pharmDrugs", "comparisons", "supplements", "exams"];
  const KIND_BY_GROUP = { points: "point", formulas: "formula", herbs: "herb", conditions: "condition", cases: "case", symptoms: "symptom", patterns: "pattern", pharmDrugs: "pharm", comparisons: "comparison", supplements: "supplement", exams: "exam" };
  function groupOrder(key) {
    const order = GROUP_ORDER.indexOf(key);
    if (order < 0) throw new Error(`搜尋:分組 ${key} 沒登記在 GROUP_ORDER`);   // 漏登記會讓下拉第一列和 Enter 開的分岔(審查 M7)
    return order;
  }

  // Fields vary between array and string across datasets; flatten to text safely.
  function txt(v) {
    if (Array.isArray(v)) return v.map((x) => (x && typeof x === "object" ? Object.values(x).join(" ") : x)).join(" ");
    return v == null ? "" : String(v);
  }
  const squash = (s) => String(s || "").toLowerCase().replace(/\s+/g, "");

  /* ---- 穴位代碼的各種寫法 → 本庫代碼(2026-12-29)----
   * 只在「整個查詢就是一個代碼」時才換,不碰一般文字;換出來的代碼不存在就等於沒換。
   * 舊經絡前綴要跟 js/auto-link.js 的 PREFIX 說同一件事(scripts/test-unified-search.js 會對)。
   * 不收單一字母 K、H:「K1」也是維生素 K1,猜錯比找不到糟。P 是心包經的通用舊寫法,照收。 */
  const POINT_PREFIX = { LIV: "LR", LV: "LR", UB: "BL", P: "PC", SJ: "TE", TB: "TE", TW: "TE", TH: "TE", DU: "GV", REN: "CV", RN: "CV", KD: "KI", KID: "KI" };
  const POINT_RE = new RegExp(`^(LU|LI|ST|SP|HT|SI|BL|KI|PC|TE|GB|LR|GV|CV|${Object.keys(POINT_PREFIX).join("|")})[\\s-]*0?(\\d{1,2})$`, "i");
  function pointCode(query) {
    const q = String(query || "").trim().replace(/[\u2010-\u2015\u2212]/g, "-");
    const m = POINT_RE.exec(q);
    if (m) { const p = m[1].toUpperCase(); return (POINT_PREFIX[p] || p) + Number(m[2]); }
    const ex = /^EX[\s-]*(HN|CA|B|UE|LE)[\s-]*0?(\d{1,2})$/i.exec(q);
    return ex ? `EX-${ex[1].toUpperCase()}${Number(ex[2])}` : "";
  }

  /* ---- 臨床縮寫 → 指定的卡 ----  0 = 當成這張卡的名字;1 = 列出來但讓真的叫這個名字的排前面。
   * 整個查詢等於縮寫才算。指到的 id 不存在會讓測試紅。
   * 2026-12-30 補一批:以前 MI 開到偏頭痛、HA 開到橋本氏、RLS 開到珍珠母(只比到字母)。
   * 兩種以上常用意思的縮寫不給 0(AD = 阿茲海默或異位性皮膚炎);太多意思的(CA、GB、LE、LOC、SI)不收。 */
  const ABBREVIATIONS = {
    lbp: { "sym.low_back_pain": 0, "cond.chronic_low_back_pain": 1 },
    htn: { "cond.hypertension": 0 },
    dm: { "cond.t2dm": 0, "cond.type_1_diabetes": 1 },
    dm2: { "cond.t2dm": 0 },
    cts: { "cond.carpal_tunnel": 0 },
    uri: { "cond.common_cold": 0 },
    sob: { "sym.shortness_of_breath": 0 },
    tmj: { "cond.tmd": 1 },
    // 心腦血管
    mi: { "cond.myocardial_infarction": 0 }, ami: { "cond.myocardial_infarction": 0 },
    cva: { "cond.acute_ischemic_stroke": 0, "cond.stroke_rehab": 1 },
    vte: { "cond.deep_vein_thrombosis": 0, "cond.pulmonary_embolism": 0 },
    pad: { "cond.peripheral_arterial_disease": 0 }, pvd: { "cond.peripheral_arterial_disease": 0 },
    hld: { "cond.dyslipidemia": 0 },
    cp: { "sym.chest_pain": 0 }, doe: { "sym.shortness_of_breath": 0 },
    // 神經、精神
    ha: { "sym.headache": 0 }, ad: { "cond.alzheimer_disease": 1, "cond.eczema": 1 }, pd: { "cond.parkinsons": 0 },
    rls: { "cond.restless_legs": 0 }, tn: { "cond.trigeminal_neuralgia": 0 }, phn: { "cond.postherpetic_neuralgia": 0 },
    mdd: { "cond.depression": 0 },
    // 肌肉骨骼、風濕
    djd: { "cond.generalized_osteoarthritis": 0, "cond.knee_osteoarthritis": 1, "cond.hip_osteoarthritis": 1 },
    hnp: { "cond.lumbar_disc_herniation": 0 }, ddd: { "cond.lumbar_disc_herniation": 1 },
    tos: { "cond.thoracic_outlet_syndrome": 0 }, wad: { "cond.whiplash": 0 }, rct: { "cond.rotator_cuff": 0 },
    pfps: { "cond.patellofemoral_pain": 0 }, sle: { "cond.systemic_lupus_erythematosus": 0 },
    fms: { "cond.fibromyalgia": 0 }, fm: { "cond.fibromyalgia": 0 }, cfs: { "cond.chronic_fatigue": 0 },
    // 消化、泌尿、生殖、其他
    pud: { "cond.peptic_ulcer": 0 }, uc: { "cond.ulcerative_colitis": 0 },
    "n/v": { "cond.nausea_vomiting": 0, "sym.nausea": 1 }, "n&v": { "cond.nausea_vomiting": 0, "sym.nausea": 1 },
    uti: { "cond.cystitis": 0, "cond.recurrent_uti": 1, "cond.pyelonephritis": 1 },
    pid: { "cond.acute_pid": 0, "cond.pid_chronic": 1 }, ic: { "cond.interstitial_cystitis": 0 },
    ed: { "cond.erectile_dysfunction": 0, "sym.erectile_dysfunction": 1 }, dub: { "cond.abnormal_uterine_bleeding": 0 },
    dm1: { "cond.type_1_diabetes": 0 }, t1dm: { "cond.type_1_diabetes": 0 },
    hz: { "cond.herpes_zoster": 0 }, ar: { "cond.allergic_rhinitis": 0 }, urti: { "cond.common_cold": 0 },
  };

  /* ---- 病人的說法 → 指定的卡 ----(2026-12-30)規則跟縮寫一樣:整個查詢等於這句話才算,0 = 就是這張卡,1 = 列出來。
   * 只收「卡在、但換個講法就找不到或開錯」的:高血脂以前開到腎病症候群、帕金森開到自律神經失調、痘痘找不到。
   * 這是找卡用的,不是診斷;卡片的名字與別名沒有改。 */
  const PLAIN_TERMS = {
    "胃酸逆流": { "sym.reflux": 0, "cond.gerd": 1 }, "acid reflux": { "sym.reflux": 0, "cond.gerd": 1 },
    "手麻": { "sym.numbness": 0, "cond.carpal_tunnel": 1 }, "腳麻": { "sym.numbness": 0 }, "tingling": { "sym.numbness": 0 },
    "板機指": { "cond.trigger_finger": 0 },
    "痘痘": { "cond.acne": 0 }, "青春痘": { "cond.acne": 0 },
    "疲倦": { "sym.fatigue": 0 }, "can't sleep": { "sym.insomnia": 0, "cond.insomnia": 1 },
    "頻尿": { "sym.urinary_frequency": 0 }, "經血過多": { "sym.heavy_menstrual_bleeding": 0, "cond.menorrhagia": 1 },
    "irregular periods": { "sym.irregular_menses": 0, "cond.irregular_menstruation": 1 },
    "hot flashes": { "sym.hot_flash": 0 }, "hay fever": { "cond.allergic_rhinitis": 0 },
    "ringing in ears": { "sym.tinnitus": 0, "cond.tinnitus": 1 }, "ringing in the ears": { "sym.tinnitus": 0, "cond.tinnitus": 1 },
    "leg cramps": { "sym.muscle_cramp": 0 }, "cold feet": { "sym.cold_extremities": 0 },
    "high blood pressure": { "cond.hypertension": 0 },
    "高血脂": { "cond.dyslipidemia": 0 }, "high cholesterol": { "cond.dyslipidemia": 0, "cond.familial_hypercholesterolemia": 1 },
    "帕金森": { "cond.parkinsons": 0 }, "帕金森氏症": { "cond.parkinsons": 0 },
    "weight gain": { "cond.obesity": 1 }, "jaw pain": { "cond.tmd": 1 },
  };
  // 整個查詢 → { 卡 id: 分數 };手機鍵盤的彎撇號(can’t)當成直的
  function directCards(q) {
    const k = q.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ");
    return Object.hasOwn(ABBREVIATIONS, k) ? ABBREVIATIONS[k] : Object.hasOwn(PLAIN_TERMS, k) ? PLAIN_TERMS[k] : null;
  }

  /* ---- 藥物分類 ----  卡上的分類名、括號裡的縮寫(「…(MAOIs)」)、id 名,加上這幾個卡上沒寫的通稱。
   * 只比開頭,不比中間:「Non-NSAID analgesic」不是 NSAID,「Nonbenzodiazepine」不是 benzodiazepine。 */
  const CLASS_TERMS = {
    "drugclass.beta1_selective_blockers": ["beta blockers", "beta-blockers"],
    "drugclass.nonselective_beta_blockers": ["beta blockers", "beta-blockers"],
    "drugclass.ace_inhibitors": ["ACEI"],
    "drugclass.dhp_ccbs": ["calcium channel blockers", "CCBs"],
    "drugclass.nondhp_ccbs": ["calcium channel blockers", "CCBs"],
    "drugclass.vitamin_k_antagonists": ["anticoagulants", "抗凝血藥"],
    "drugclass.factor_xa_inhibitors": ["anticoagulants", "抗凝血藥"],
    "drugclass.direct_thrombin_inhibitors": ["anticoagulants", "抗凝血藥", "DOACs"],
    "drugclass.heparins": ["anticoagulants", "抗凝血藥"],
    "drugclass.p2y12_inhibitors": ["antiplatelets", "抗血小板藥"],
    "drugclass.cox_antiplatelet": ["antiplatelets", "抗血小板藥"],
    "drugclass.cox2_inhibitors": ["NSAIDs"],
    "drugclass.full_opioid_agonists": ["opioids"],
  };
  function classTerms(c) {
    const names = [c.name_en, c.name_zh].filter(Boolean);
    const inside = names.flatMap((n) => [...n.matchAll(/[(（]([^()（）]+)[)）]/g)].map((m) => m[1]));
    return [...new Set([...names, ...inside, idSlug(c.id), ...(CLASS_TERMS[c.id] || [])].map((s) => s.toLowerCase().replace(/^["“]|["”]$/g, "").trim()))];
  }
  function scoreClass(q, terms) {
    if (!terms || q.length < 3) return -1;
    return terms.some((x) => x.startsWith(q)) ? 1 : -1;   // 最好只給 1:「heparin」要開 heparin 本身,不是同類的 enoxaparin
  }

  // 「cond.pcos」的身分也包括 pcos、「formula.gui_zhi_tang」也包括 gui zhi tang:
  // 第一個點號之後的全部(底線換空白)就是這筆的名字,打 PCOS 應該命中病症卡本身,
  // 而不是標題以 PCOS 開頭的鑑別表。穴位代碼(LI4、T88.07)不走這條:沒有命名空間前綴,回空字串。
  function idSlug(id) {
    const s = String(id || "");
    const dot = s.indexOf(".");
    return dot >= 0 ? s.slice(dot + 1).replace(/_/g, " ") : "";
  }

  /* 一筆記錄先攤成可以直接比的字。joined 用兩個空白串接,跟原本 scoreMatch 一樣。 */
  function hay(fields) {
    const list = fields.filter(Boolean).map((v) => String(v).toLowerCase());
    return { list, joined: list.join("  ") };
  }
  function prepare(identity, body) {
    return { id: hay(identity), sq: hay(identity.filter(Boolean).map(squash)), body: hay(body) };
  }
  function scoreHay(q, h) {
    if (!h.joined.includes(q)) return -1;                    // exact 與 prefix 也一定是 substring,先擋掉大多數
    for (const f of h.list) if (f === q) return 0;           // exact
    for (const f of h.list) if (f.startsWith(q)) return 1;   // prefix
    return 2;                                                // substring
  }
  /* 身分欄 vs 內文欄(2026-09-07,包 A 修正)
   * 以前八類的欄位全丟進同一個比對:「失眠」在申脈的病症標籤裡是 exact,在失眠病症卡的名字裡也是 exact,
   * 兩個 0 分並列,再靠固定的類別順序(穴位第一)決定 Enter 開哪個 —— 於是「失眠」開了申脈、
   * 「黃耆」開了當歸六黃湯(組成含黃耆,方劑排在中藥前)。
   * 身分(id / code / 名字 / 拼音 / 別名)命中永遠要贏內文(功效、主治、組成、標籤)命中:
   * 0–2 給身分,3–5 給內文;同分才看類別順序。 */
  function scorePrepared(q, sq, p) {
    const idScore = scoreHay(q, p.id);
    if (idScore >= 0) return idScore;
    // 拼音帶不帶空格算同一個身分:「tai chong」= Taichong、「he gu」= Hegu、「T 11.01」= T11.01。
    // 舊路 findExactPoint 兩邊都去空白再比;09-07 第一版把舊路砍了卻沒把這條搬過來,
    // 673 個帶空格的穴位拼音查詢從能開變成找不到、59 個開到形近的方/藥(審查 H1)。
    const idSquashed = scoreHay(sq, p.sq);
    if (idSquashed >= 0) return idSquashed;
    const bodyScore = scoreHay(q, p.body);
    return bodyScore >= 0 ? bodyScore + 3 : -1;
  }
  const scoreRecord = (q, identity, body) => scorePrepared(q, squash(q), prepare(identity, body));

  /* 每一類的欄位:第一個函式 = 身分欄,第二個 = 內文欄。
   * 舊穴位目錄(getFilteredPoints)搜得到的欄位這裡都要有,舊路已拿掉,這是唯一的入口(審查 H2):
   * standardCode 是董氏的顯示代碼(「T 11.01」),aliases 是別名陣列;位置/解剖/區域/英文主治/證據/注意 進內文。 */
  const FIELDS = {
    points: [
      (p) => [p.code, p.standardCode, p.nameZh, p.nameEn, p.pinyin, txt(p.otherNamesZh), txt(p.aliases)],   // 別名:「合谷」也是虎口
      (p) => [p.meridian, p.region, p.standardRegion, p.standardZone, p.location, p.locationEn,
        txt(p.functions), txt(p.patterns), txt(p.functionsEn), txt(p.patternsEn), txt(p.anatomy),
        txt(p.actionTagsZh), txt(p.actionTagsEn), txt(p.diseaseTagsZh), txt(p.diseaseTagsEn),
        txt(p.pointIdentityZh), txt(p.pointIdentityEn), p.evidence, p.cautions]],   // 特定穴身分(郄穴)是分類不是名字
    formulas: [
      (f) => [f.name_zh, f.name_en, f.pinyin, f.id, idSlug(f.id), txt(f.aliases_zh)],
      (f) => [f.category_zh, f.category, txt(f.pattern_indications_zh), txt(f.composition)]],
    herbs: [
      (h) => [h.name_zh, h.name_en, h.pinyin, h.id, idSlug(h.id),
        txt(h.aliases_zh),    // variant characters (三稜 -> 三棱) must still find the herb
        txt(h.aliases_en)],   // 「Ma Zi Ren」是火麻仁的英文別名,不該開麻子仁丸(審查 M4)
      (h) => [h.category, txt(h.channels_entered), txt(h.functions_zh || h.functions), txt(h.modern_use_tags),
        // condition tags and indications are what a symptom search actually hits
        // (clicking 腰膝痠痛 on a card searches for it and must find these herbs)
        txt(h.condition_tags_zh), txt(h.condition_tags_en), txt(h.indications_zh),
        txt(h.modern_functions_zh), txt(h.actions_en)]],
    // 內文只比對卡上看得到的字:摘要與症狀標籤。以前比對 tcm_patterns —— 那是匯入的通用分型,卡上不印,
    // 69 張卡共用同樣幾組字,搜「勃起」會跳出原發性痛經、五十肩等 44 張(2026-12-24 修 bug)。
    conditions: [
      (c) => [c.name_zh, c.name_en, c.id, idSlug(c.id), txt(c.aliases_zh), txt(c.aliases_en)],
      (c, symptomNames) => [c.category, c.summary_zh, ...(c.sign_symptom_ids || []).map((id) => symptomNames.get(id))]],
    cases: [
      (c) => [c.patientCode, c.caseTitle],
      (c) => [c.chiefComplaint, txt(c.westernConditions), txt(c.tcmPatterns)]],
    // UI/UX P1#6 (2026-08-23): symptoms / pharm drugs / comparison tables each
    // have their own workspace but were unreachable from the home search —
    // typing 「頭痛」 or a drug name said "not found" while the card existed.
    symptoms: [
      (s) => [s.name_zh, s.name_en, s.pinyin, s.id, idSlug(s.id), txt(s.aliases_zh), txt(s.aliases_en)],
      () => []],
    pharmDrugs: [
      (d) => [d.name_zh, d.name_en, d.id, idSlug(d.id), txt(d.brand_names_en)],
      (d) => [d.mechanism_zh, d.mechanism_en]],
    comparisons: [
      (c) => [c.title_zh, c.title_en, c.id, idSlug(c.id)],
      (c) => [txt(c.compares)]],
    supplements: [
      (s) => [s.name_zh, s.name_en, s.id, idSlug(s.id), txt(s.aliases)],
      (s) => [txt(s.common_forms_en), txt(s.common_forms_zh)]],
    exams: [
      (e) => [e.name_zh, e.name_en, e.id, idSlug(e.id), txt(e.aliases)],
      (e) => [e.region, e.screens_for_en, e.screens_for_zh]],
    // 證型(2026-09-09 修正):搜尋框 placeholder 從 08-11 起就寫「例:血虛」,但證型從來不在搜尋範圍,
    // 「血虛」開的是內文含它的潤腸丸。patternLibrary 是證型大卡(openPattern)讀的那一份;patternRegistry 是 id 權威、
    // 但沒有卡可開,所以搜尋只走 patternLibrary。
    patterns: [
      (p) => [p.name_zh, p.name_en, p.id, idSlug(p.id), txt(p.aliases_zh), txt(p.aliases_en)],
      (p) => [txt(p.key_signs_zh), txt(p.treatment_principle_zh)]],
  };
  // 分組 → 知識庫的集合名。points 與 cases 由呼叫的人給。
  const COLLECTION = { formulas: "formulas", herbs: "herbs", conditions: "conditionCanon", symptoms: "symptoms", pharmDrugs: "pharmDrugs", comparisons: "comparisons", patterns: "patternLibrary", supplements: "supplementRecords", exams: "clinicalExams" };
  const RESULT_KEYS = ["points", "formulas", "herbs", "conditions", "cases", "symptoms", "pharmDrugs", "comparisons", "patterns", "supplements", "exams"];

  let built = new WeakMap();   // 陣列 → { size, deps, rows }
  // 病症要症狀名、西藥要分類名:另一個集合換了,索引也要重建
  const DEPENDS = { conditions: "symptoms", pharmDrugs: "pharmDrugClasses" };
  function buildRows(key, list, deps) {
    const [identity, body] = FIELDS[key];
    const names = key === "conditions" ? new Map(deps.map((s) => [s.id, `${s.name_zh || ""} ${s.name_en || ""}`])) : null;
    const classes = key === "pharmDrugs" ? new Map(deps.map((c) => [c.id, classTerms(c)])) : null;
    const rows = [];
    for (const rec of list) {
      // 退役卡(review_status deprecated)不進搜尋:身分優先之後它們會用自己的名字排到第一名,
      // 列上又長得跟活卡一樣(「蘇子」開了退役的 herb.su_zi;審查 M2)。資料層不濾,這裡濾。
      if (rec && (rec.review_status === "deprecated" || rec.reviewStatus === "deprecated")) continue;
      rows.push({ rec, p: prepare(identity(rec), body(rec, names)), cls: classes && classes.get(rec.drugclass_id) });
    }
    return rows;
  }
  function rowsFor(key, list, deps) {
    if (key === "cases") return buildRows(key, list, deps);
    const hit = built.get(list);
    if (hit && hit.size === list.length && hit.deps === deps) return hit.rows;
    const rows = buildRows(key, list, deps);
    built.set(list, { size: list.length, deps, rows });
    return rows;
  }
  const forget = (list) => { if (list) built.delete(list); else built = new WeakMap(); };

  /** sources = { points, cases, records(集合名) → 陣列 }。空字串回 null。 */
  function search(rawQuery, sources) {
    const q = String(rawQuery || "").trim().toLowerCase();
    if (q.length < 1) return null;
    const sq = squash(q), code = pointCode(q), abbr = directCards(q), out = {};
    for (const key of RESULT_KEYS) {
      const list = key === "points" ? sources.points : key === "cases" ? sources.cases : sources.records(COLLECTION[key]);
      const scored = [];
      for (const row of rowsFor(key, list, DEPENDS[key] ? sources.records(DEPENDS[key]) : null)) {
        // 三條新路只會讓一筆多一個更好的分數,不會讓原本找得到的變少
        const extra = key === "points" ? (code && row.rec.code === code ? 0 : -1)
          : row.cls ? scoreClass(q, row.cls) : abbr && Object.hasOwn(abbr, row.rec.id) ? abbr[row.rec.id] : -1;
        const base = scorePrepared(q, sq, row.p);
        const s = extra < 0 ? base : base < 0 ? extra : Math.min(base, extra);
        if (s >= 0) scored.push({ s, rec: row.rec, direct: !!abbr && Object.hasOwn(abbr, row.rec.id) ? 0 : 1 });
      }
      scored.sort((a, b) => a.s - b.s || a.direct - b.direct);   // 同分:對照表指定的卡在前(不然 AD 的阿茲海默被 ad- 開頭的卡擠出前六筆);其餘保留資料順序
      out[key] = { total: scored.length, best: scored.length ? scored[0].s : Infinity, items: scored.slice(0, PER_GROUP).map((x) => x.rec) };
    }
    return out;
  }

  /* 全站最佳命中:各類別自己最好的那一筆裡分數最低者,同分依 GROUP_ORDER。
   * Enter / 搜尋鈕 / 卡片上的搜尋標籤 都開這一筆,而它就是下拉的第一列
   * (renderGlobalResults 用同一把尺排分組),看到什麼就開什麼。 */
  function best(res) {
    if (!res) return null;
    let top = null;
    for (const key of Object.keys(res)) {
      const g = res[key];
      const order = groupOrder(key);
      if (!g || !g.items.length) continue;
      if (!top || g.best < top.score || (g.best === top.score && order < top.order)) top = { key, order, score: g.best, rec: g.items[0] };
    }
    return top;
  }

  // Enter 開的那一筆要能不經 DOM 直接開(審查 M8):這裡把搜尋記錄轉成 openSearchTarget 要的欄位。
  function targetData(key, rec) {
    if (key === "points") return { code: rec.code };
    if (key === "cases") return { code: rec.patientCode || "" };
    if (key === "symptoms") return { id: rec.id, name: rec.name_zh || rec.name_en || "" };
    return { id: rec.id };
  }

  const api = { PER_GROUP, GROUP_ORDER, KIND_BY_GROUP, groupOrder, txt, idSlug, scoreRecord, search, best, targetData, forget, pointCode, POINT_PREFIX, ABBREVIATIONS, PLAIN_TERMS, CLASS_TERMS };
  global.AcuTingSearch = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
