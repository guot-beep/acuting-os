#!/usr/bin/env node
"use strict";
/**
 * audit-c6-safety.js — 跨欄位、跨語言、跨卡的安全矛盾**候選**(唯讀)。
 *
 * 這支不判斷醫學對錯。每一條都是 verdict:"candidate_unresolved",要人讀過才算發現。
 * 不重做的:禁針卻有刺深、經絡歸屬(report-acupoint-contradictions.js);中英刺深/刺向(validate-acupoint-source-conflicts.js);
 *   藥性自相矛盾(report-herb-caution-conflicts.js);待審 patch 的中英訊號(claude/c7-ingest-safety 的 bilingual-safety-lint)。
 *
 * 用法:node scripts/audit-c6-safety.js [--json] [--out <檔>] [--no-tickets] [--worklist <RULE>]
 */
const L = require("./audit-c6-lib.js");

/* ---- 穴位 ---- */
const HAZARD = /氣胸|傷及肺|肺臟|肺尖|肺部|內臟|心臟|心、肺|肝脾|大血管|動脈|眼球|眼眶|眶|延髓|脊髓|胸腔|腹腔|肋間隙|pneumothorax|lung|pleura|artery|eyeball|orbit|spinal cord|medulla|intercostal/i;
const depthRanges = (s) => [...String(s).matchAll(/(\d+(?:\.\d+)?)\s*[–\-~～至]\s*(\d+(?:\.\d+)?)\s*(?:cun|寸|吋|inch)/gi)].map((m) => [Number(m[1]), Number(m[2])]);
/** 英文模式實際印的安全相關欄位(app.js needlingArticle + 特定穴標籤 + 考點)。 */
const EN_ON_SCREEN = ["acumethod_en", "cautions_en", "contraindications_en", "point_identity_en", "exam_pearl_en"];
const ZH_ON_SCREEN = ["acumethod_zh", "contraindications", "cautions_zh", "cautions", "danger", "point_identity_zh", "exam_pearl"];
/** 同一個安全概念在兩種語言的說法。zh 要是「禁止」才算,單純提到孕期不算。 */
const CONCEPTS = [
  { id: "pregnancy_forbidden", zh: /孕婦?[^。\n,,;;]{0,8}(?:禁|嚴禁|不宜|忌)|(?:禁|忌)[^。\n]{0,4}孕/, en: /pregnan/i, reviewer: "SOL(產科/針灸安全)" },
  { id: "pneumothorax", zh: /氣胸|刺傷肺|傷及肺|肺臟|肺尖/, en: /pneumothorax|lung|pleura/i, reviewer: "SOL(針刺安全)" },
  { id: "artery", zh: /避開[^。\n]{0,8}動脈|傷及[^。\n]{0,6}動脈|刺傷[^。\n]{0,6}動脈/, en: /arter|vascular|\bvessels\b|carotid|femoral|subclavian/i, reviewer: "SOL(針刺安全)" },
  { id: "eye", zh: /眼球|眼眶附近|眶內/, en: /eyeball|orbit|ocular|globe/i, reviewer: "SOL(針刺安全)" },
  { id: "cord_brainstem", zh: /延髓|脊髓/, en: /medulla|spinal cord|brain\s?stem/i, reviewer: "SOL(針刺安全)" },
  { id: "bladder", zh: /排空膀胱|膀胱充盈/, en: /(?:empty|full|urinary) (?:the )?bladder|bladder (?:puncture|prior|before|is full)/i, reviewer: "SOL(針刺安全)" },
];
/** 直接跑 app.js 的真函式(同 test-withheld-depth 的作法),不另寫一份判斷。抽不到就丟錯。 */
function loadDepthGuard() {
  const src = require("fs").readFileSync(require("path").join(L.ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
  const m = src.match(/\nfunction needlingDepthConflict\([^)]*\) \{[\s\S]*?\n\}\n/);
  if (!m) throw new Error("app.js 找不到 needlingDepthConflict");
  const fn = new Function(`${m[0]}; return needlingDepthConflict;`)();
  const list = (v) => (Array.isArray(v) ? v : typeof v === "string" ? v.split("\n") : []);
  return (r) => fn({ acumethodZh: r.acumethod_zh || "", acumethodEn: r.acumethod_en || "", techniqueNotes: typeof r.needling === "string" ? r.needling : L.textOf(r.needling), cautions: [...list(r.contraindications), ...list(r.cautions_zh), ...list(r.cautions), ...list(r.danger)].join("\n") });
}
function auditPointSafety(points, guard = loadDepthGuard()) {
  const out = [];
  for (const r of points) {
    if (L.isDeprecated(r)) continue; const id = L.idOf(r);
    const pick = (fs) => fs.map((f) => [f, L.textOf(r[f])]).filter((x) => x[1]);
    const zh = pick(ZH_ON_SCREEN), en = pick(EN_ON_SCREEN);
    const zhAll = zh.map((x) => x[1]).join("\n"), enAll = en.map((x) => x[1]).join("\n");
    for (const c of CONCEPTS) {
      const z = zh.find((x) => c.zh.test(x[1])), e = en.find((x) => c.en.test(x[1]));
      // 「胸背部穴位…」是整條經共用的條件句,講的不是這一穴
      if (z && !c.en.test(enAll)) {
        const line = z[1].split(/[。\n]/).find((s) => c.zh.test(s)) || "";
        if (/胸背部穴位|背部穴位|本經位於/.test(line)) continue;
        out.push({ rule: "SAFETY_MISSING_EN", severity: "high", collection: "acupoints", record_id: id, field: z[0], discriminator: c.id, message_zh: `中文有「${c.id}」警告,英文模式會印的五個欄位都沒有`, extra: detail(r, z[0], line, "cautions_en", L.clip(L.textOf(r.cautions_en) || "(空)"), "英文模式的卡片看不到這條警告", c.reviewer) });
      } else if (e && !c.zh.test(zhAll) && !/孕|肺|動脈|血管|眼|髓|膀胱/.test(zhAll)) {
        out.push({ rule: "SAFETY_MISSING_ZH", severity: "medium", collection: "acupoints", record_id: id, field: e[0], discriminator: c.id, message_zh: `英文有「${c.id}」警告,中文模式沒有`, extra: detail(r, e[0], e[1].split(/(?<=[.!])\s/).find((s) => c.en.test(s)) || "", "contraindications", L.clip(L.textOf(r.contraindications) || "(空)"), "中文模式的卡片看不到這條警告", c.reviewer) });
      }
    }
    // 守門的洞:needlingDepthConflict 用「中文最大值」跟英文比。中文欄自己並列兩份來源時,最大值就等於英文值,守門不觸發。
    const zr = depthRanges([L.textOf(r.needling), L.textOf(r.acumethod_zh)].join("\n")), er = depthRanges(L.textOf(r.acumethod_en));
    if (zr.length && er.length) {
      const zMax = Math.max(...zr.map((x) => x[1])), zMinMax = Math.min(...zr.map((x) => x[1])), eMax = Math.max(...er.map((x) => x[1]));
      const context = [L.textOf(r.location_zh), L.textOf(r.location_en), zhAll, enAll].join("\n");
      const chest = /肋間隙|intercostal|氣胸|pneumothorax|肺尖|鎖骨|clavicle/i.test(context);
      const g = guard(r); const withheld = g && !g.endsWith("-soft"); // 已經被守門藏起來的不算
      if (!withheld && eMax - zMinMax >= 0.25 && eMax <= zMax + 0.05 && HAZARD.test(context))
        out.push({ rule: "DEPTH_GUARD_BYPASS", severity: chest ? "high" : "medium", collection: "acupoints", record_id: id, field: "acumethod_zh", message_zh: `中文欄並列兩種深度上限(${zMinMax} 與 ${zMax} 寸),英文只寫較深的 ${eMax};現行守門取中文最大值,所以不會攔`, extra: { region_class: chest ? "chest_or_lung_apex" : "vessel_or_organ", ...detail(r, "acumethod_zh", L.clip(L.textOf(r.acumethod_zh), 220), "acumethod_en", L.clip(L.textOf(r.acumethod_en), 160), "是:中文頂端格印較淺、內文兩個都印;英文只印較深", "SOL(針刺安全)") } });
    }
  }
  return out;
}
function detail(r, path, current, otherPath, conflicting, onScreen, reviewer) {
  const fs_ = r.field_sources || {}; const src = fs_[path] || fs_[path.replace(/_(zh|en)$/, "")] || r.sources || null;
  return { exact_field_path: path, current_content: L.clip(current, 240), conflicting_field_path: otherPath, conflicting_content: L.clip(conflicting, 240), on_screen: onScreen, evidence_status: L.isEmpty(src) ? "no_field_source" : "field_source_listed_not_reverified", source_locator: L.isEmpty(src) ? null : L.clip(JSON.stringify(src), 240), suggested_reviewer: reviewer, verdict: "candidate_unresolved" };
}

/** 散文裡「X 穴為 Y 經原穴」跟特定穴名單對不對得上。名單是考試標準封閉集合,對不上就是可查證的事實問題。 */
const ROLE = { 原穴: "yuan", 絡穴: "luo", 郄穴: "xi", 郗穴: "xi", 井穴: "five_shu.jing_well", 滎穴: "five_shu.ying_spring", 合穴: "five_shu.he_sea", 募穴: "front_mu", 背俞穴: "back_shu" };
function auditRoleClaims(points) {
  const byName = new Map(points.map((p) => [String(p.name_zh || p.chinese), p])); const out = [];
  const variants = { 太溪: "太谿", 陽溪: "陽谿", 後溪: "後谿", 俠溪: "俠谿" };
  const CH = ["大腸", "小腸", "心包", "三焦", "膀胱", "肺", "胃", "脾", "心", "腎", "膽", "肝", "任", "督", "腸"];
  const re = new RegExp(`([\\u4e00-\\u9fff]{2,3})穴?(?:為|是|乃|屬)(?:[手足](?:太陽|陽明|少陽|太陰|少陰|厥陰))?([\\u4e00-\\u9fff]{1,2}經)?(?:之|的)?(${Object.keys(ROLE).join("|")})`, "g");
  for (const r of points) for (const f of ["clinical_pearls", "exam_pearl", "combine_points_zh"]) {
    const seen = new Set();
    for (const [p, s] of L.strings(r[f], f)) for (const m of s.matchAll(re)) {
      let name = m[1]; let t = byName.get(name) || byName.get(variants[name]);
      if (!t && name.length === 3) t = byName.get(name.slice(1)) || byName.get(variants[name.slice(1)]);
      if (!t) continue;
      const said = m[2] ? CH.find((c) => m[2].replace(/[經脈]/g, "").endsWith(c)) : null;
      if (m[2] && !said) continue; // 「面部經絡穴」「陽明經」這類不是經名,不判
      const cats = t.point_categories || []; const cat = ROLE[m[3]];
      const roleOk = cats.includes(cat) || (cat === "five_shu.he_sea" && cats.includes("lower_he"));
      const chOk = !said || String(t.channel_zh).replace(/[經脈]/g, "").endsWith(said) || cat === "back_shu" || cat === "front_mu";
      const key = `${t.code}|${m[3]}|${m[2] || ""}`;
      if ((roleOk && chOk) || seen.has(key)) continue; seen.add(key);
      out.push({ rule: "ROLE_CLAIM_WRONG", severity: "medium", collection: "acupoints", record_id: L.idOf(r), field: f, discriminator: key, message_zh: `內文說「${m[0]}」,但 ${t.code} ${t.name_zh} 的卡是${t.channel_zh}、特定穴分類 ${cats.join("、") || "無"}`, extra: { ...detail(r, p, s.slice(Math.max(0, m.index - 20), m.index + 60), `acupoints.${t.code}.point_categories`, cats.join("、") || "(無)", f === "exam_pearl" ? "是(考點)" : "是(中文模式的配穴與臨床段)", "Ting / 課件核對"), wrong_part: roleOk ? "channel" : "role" } });
    }
  }
  return out;
}

/* ---- 相反詞 ---- 只有「一側只有 A 極、另一側只有 B 極」才列;兩極都出現代表在講對照,不列。 */
const POLES = [
  { id: "increase_decrease", a: [/增加|升高|增高|上升|增強|延長/, /\b(?:increas\w*|elevat\w*|higher|rise\w*|rising|enhanc\w*|potentiat\w*|prolong\w*)\b/i], b: [/減少|降低|下降|減弱|減低|縮短/, /\b(?:decreas\w*|reduc\w*|lower(?:s|ed|ing)|diminish\w*|declin\w*|shorten\w*|drop\w*|fall(?:s|ing)?|low(?:er)? (?:blood|levels?))\b/i] },
  { id: "positive_negative", a: [/陽性/, /\bpositive\b/i], b: [/陰性/, /\bnegative\b/i] },
  { id: "sensitivity_specificity", a: [/敏感度|敏感性/, /\bsensitiv\w*/i], b: [/特異度|特異性/, /\bspecificity\b/i] },
  { id: "medial_lateral", a: [/內側/, /\bmedial\w*/i], b: [/外側/, /\blateral\w*/i] },
  { id: "hot_cold", a: [/熱敷|溫熱療/, /\bheat (?:pack|therapy)\b/i], b: [/冰敷|冷敷/, /\b(?:ice|cold) (?:pack|therapy)\b/i] },
  { id: "flex_extend", a: [/屈曲/, /\bflex\w*/i], b: [/伸直|伸展/, /\b(?:exten\w+|straight\w*)\b/i] },
  { id: "internal_external", a: [/內旋/, /\binternal(?:ly)? rotat\w*/i], b: [/外旋/, /\bexternal(?:ly)? rotat\w*/i] },
  { id: "adduct_abduct", a: [/內收/, /\badduct\w*/i], b: [/外展/, /\babduct\w*/i] },
];
function polarity(zh, en) {
  const hits = [];
  // 「免疫(功能)低下」「lower abdomen」是名詞不是方向;否定句「無法降低」交給人看,不在這裡判
  zh = String(zh).replace(/免疫(?:功能)?(?:低下|下降|抑制)/g, "免疫不全"); en = String(en).replace(/\blower (?:right|left|back|limbs?|abdom\w*|extremit\w*|legs?|jiao|burner|urinary|respiratory|GI|sternal|quadrant)\b/gi, "");
  for (const p of POLES) {
    const za = p.a[0].test(zh), zb = p.b[0].test(zh), ea = p.a[1].test(en), eb = p.b[1].test(en);
    if (za && !zb && eb && !ea) hits.push({ id: p.id, zh: "A", en: "B" });
    else if (zb && !za && ea && !eb) hits.push({ id: p.id, zh: "B", en: "A" });
  }
  return hits;
}
const numbersOf = (s) => new Set((String(s).normalize("NFKC").match(/\d+(?:\.\d+)?/g) || []).map((n) => String(Number(n))));
function* pairsOf(r) {
  for (const k of Object.keys(r)) {
    const e = /_zh$/.test(k) ? k.replace(/_zh$/, "_en") : /Zh$/.test(k) ? k.replace(/Zh$/, "En") : null;
    if (!e || L.isEmpty(r[k]) || L.isEmpty(r[e]) || /note|source|song|classical|artifact|western_context|exam_|review/.test(k)) continue;
    const z = r[k], n = r[e];
    if (Array.isArray(z) && Array.isArray(n)) { if (z.length === n.length) for (let i = 0; i < z.length; i++) yield [`${k}[${i}]`, L.textOf(z[i]), L.textOf(n[i]), e]; }
    else yield [k, L.textOf(z), L.textOf(n), e];
  }
}
/** 照抄一對巢狀 {x_zh, x_en}(理學檢查 accuracy / if_positive)。 */
function* allPairs(r) {
  yield* pairsOf(r);
  for (const k of ["accuracy", "if_positive", "safety_info"]) if (r[k] && typeof r[k] === "object") for (const p of pairsOf(r[k])) yield [`${k}.${p[0]}`, p[1], p[2], p[3]];
}
const EMERG_ZH = /急診|立即就醫|立即送醫|撥打|救護車|急救/, EMERG_EN = /\b(?:emergenc\w*|911|999|112|ambulance|immediate(?:ly)?|urgent\w*|right away|at once|A&E|ED)\b/i;
const EMERG_EN_HARD = /\b(?:call 911|emergency (?:care|department|room|services|evaluation|referral)|ambulance)\b/i, EMERG_ZH_ANY = /急|立即|立刻|馬上|盡速|儘速|就醫|轉診|送醫|轉介/;
/** 中醫病名卡只印 renderTdis 讀到的欄位。直接看那段程式讀了哪些 t.<欄位>,接線之後這裡會自己變。 */
function tdisFieldsOnCard(src) {
  const at = src.indexOf("const renderTdis ="); if (at < 0) throw new Error("js/knowledge.js 找不到 renderTdis");
  const body = src.slice(at, src.indexOf("const renderPatterns", at)); const f = new Set([...body.matchAll(/\bt\.(\w+)/g)].map((m) => m[1]));
  if (/redFlagRows\(|redFlagsBlock\(/.test(body)) { f.add("red_flags_zh"); f.add("red_flags_en"); }
  return f;
}
function auditTdisHidden(tdis, onCard) {
  const watch = ["red_flags_zh", "red_flags_en", "treatment_principle_zh", "pathomechanism_zh", "etiology_zh", "key_manifestations_zh"]; const out = [];
  for (const k of watch) { const ids = tdis.filter((r) => !L.isDeprecated(r) && !L.isEmpty(r[k])).map(L.idOf); if (!ids.length || onCard.has(k)) continue; const flag = /red_flags/.test(k); const r = tdis.find((x) => L.idOf(x) === ids[0]);
    out.push({ rule: "FIELD_NOT_ON_CARD", severity: flag ? "high" : "low", collection: "tcm_diseases", record_id: `(${ids.length} 張)`, field: k, message_zh: `${ids.length} 張中醫病名卡有 ${k},卡片沒有印${flag ? ";而且因為有值,「⚠ 無安全警訊」標記也不出現" : ""}`, extra: { ...detail(r, k, L.textOf(r[k]), "js/knowledge.js renderTdis", "沒有讀這個欄位", "否", flag ? "Ting(接線或撤下);接線由 Claude/Codex" : "Codex"), affected_count: ids.length } }); }
  return out;
}
function auditBilingualMeaning(cols, onCard = new Set()) {
  const out = [];
  for (const coll of ["conditions", "tcm_diseases", "symptoms", "exams", "drugs", "drug_classes", "herbs", "formulas", "red_flags", "patterns"]) {
    if (!cols[coll]) continue;
    for (const r of cols[coll].records) {
      if (L.isDeprecated(r)) continue; const id = L.idOf(r);
      for (const [p, zh, en, ek] of allPairs(r)) {
        const safety = L.REGISTRY.SAFETY_FIELD_RE.test(p) || coll === "red_flags" || coll === "exams";
        const mk = (rule, severity, disc, msg) => out.push({ rule, severity, collection: coll, record_id: id, field: p, discriminator: disc, message_zh: msg, extra: detail(r, p, zh, ek, en, coll === "tcm_diseases" && !onCard.has(p.split(/[.[]/)[0]) ? "否:中醫病名卡目前不印這個欄位;一接線就會出現" : "是(欄位有上卡)", coll === "drugs" || coll === "herbs" || coll === "formulas" ? "SOL(藥物安全)" : "SOL") });
        if (zh.length < 420) for (const h of polarity(zh, en)) mk("POLARITY", safety ? "high" : "medium", h.id, `中英兩側方向相反的候選:${h.id}`);
        // 119 是臺灣號碼。Ting 在美國執業,英文側都寫 911;988 也是美國專線,同一句混寫就更明顯
        if (/(?<![\d.])119(?!\d)/.test(zh)) mk("EMERGENCY_NUMBER", "high", "119", `中文寫撥打 119(臺灣號碼)${/911/.test(en) ? ",英文同一句寫 911" : ""}${/988/.test(zh) ? ";同句又寫 988(美國專線)" : ""}`);
        else if (safety && zh.length < 420) {
          const a = numbersOf(zh), b = numbersOf(en); const za = [...a].filter((x) => !b.has(x)), ea = [...b].filter((x) => !a.has(x));
          if (za.length && ea.length) mk("NUMBER_MISMATCH", "medium", `${za.sort().join(",")}|${ea.sort().join(",")}`, `安全欄位兩側數字不同:中文 ${za.join("、")} ／ 英文 ${ea.join("、")}`);
        }
        if (/red_flag|trigger|if_positive/.test(p)) {
          if (EMERG_ZH.test(zh) && !EMERG_EN.test(en)) mk("URGENCY_ONE_SIDED", "high", "zh", "中文要急診/立即就醫,英文沒有");
          else if (EMERG_EN_HARD.test(en) && !EMERG_ZH_ANY.test(zh)) mk("URGENCY_ONE_SIDED", "high", "en", "英文要急診,中文沒有");
        }
      }
    }
  }
  return out;
}

/* ---- 中藥、方劑 ---- */
const HERB_CONCEPTS = [
  { id: "pregnancy", zh: /孕|妊娠/, en: /pregnan|gestation/i },
  { id: "lactation", zh: /哺乳/, en: /lactat|breast-?feed|nursing/i },
  { id: "bleeding_anticoagulant", zh: /抗凝|華法林|抗血小板/, en: /anticoag|warfarin|antiplatelet|coumadin/i, zhLoose: /出血|凝血|抗凝|華法林|血小板|活血/, enLoose: /anticoag|warfarin|platelet|coumadin|bleed|hemorr?hag|clotting|coagula/i },
  { id: "liver", zh: /肝功能|肝毒|肝損|肝病|肝炎/, en: /hepato|hepatic|liver (?:function|disease|injur|damage|toxic|impair|failure)/i, zhLoose: /肝/, enLoose: /hepat|liver/i },
  { id: "kidney", zh: /腎功能|腎毒|腎損|腎病|腎衰|腎炎/, en: /renal|nephro|kidney (?:function|disease|injur|damage|toxic|impair|failure)/i, zhLoose: /腎/, enLoose: /renal|kidney|nephr/i },
  { id: "toxic", zh: /有毒|大毒|小毒|中毒/, en: /\b(?:toxic|poison\w*|toxicity)\b/i, zhLoose: /毒/, enLoose: /toxi|poison/i },
];
const HERB_SAFETY = { zh: ["contraindications_zh", "cautions_zh", "herb_drug_interactions_zh"], en: ["contraindications_en", "cautions_en", "herb_drug_interactions_en"] };
function auditHerbs(cols) {
  const out = [];
  for (const coll of ["herbs", "formulas"]) for (const r of (cols[coll] || { records: [] }).records) {
    if (L.isDeprecated(r)) continue; const id = L.idOf(r);
    const info = r.safety_info && typeof r.safety_info === "object" ? r.safety_info : {};
    const side = (s) => { const t = HERB_SAFETY[s].map((f) => L.textOf(r[f])).join("\n"); const i = Object.entries(info).filter(([k]) => k.endsWith(`_${s}`)).map(([, v]) => L.textOf(v)).join("\n"); return `${t}\n${i}`; };
    const zh = side("zh"), en = side("en");
    for (const c of HERB_CONCEPTS) {
      const z = c.zh.test(zh) && !(c.enLoose || c.en).test(en), e = c.en.test(en) && !(c.zhLoose || c.zh).test(zh); if (z === e) continue;
      const src = z ? zh : en, re = z ? c.zh : c.en;
      out.push({ rule: z ? "SAFETY_MISSING_EN" : "SAFETY_MISSING_ZH", severity: "medium", collection: coll, record_id: id, field: "safety_fields", discriminator: c.id, message_zh: `安全概念「${c.id}」只有${z ? "中" : "英"}文有`, extra: detail(r, z ? "cautions_zh/contraindications_zh" : "cautions_en/contraindications_en", src.split(/[。\n]/).find((s) => re.test(s)) || "", z ? "cautions_en/contraindications_en" : "cautions_zh/contraindications_zh", L.clip(z ? en : zh, 200) || "(空)", "是(安全區塊)", "SOL(藥物安全)") });
    }
    // 毒性旗標有、安全文字完全沒提
    if (coll === "herbs" && [].concat(r.safety_flags || []).some((f) => /toxic/i.test(f)) && !/毒/.test(zh + L.textOf(r.tcm_properties) + L.textOf(r.properties_taste_temp)))
      out.push({ rule: "TOXIC_FLAG_NO_TEXT", severity: "medium", collection: coll, record_id: id, field: "safety_flags", message_zh: "有毒性旗標,中文安全欄位沒寫到毒", extra: detail(r, "safety_flags", JSON.stringify(r.safety_flags), "cautions_zh", L.clip(zh, 200) || "(空)", "旗標是查詢用;文字是(安全區塊)", "SOL(藥物安全)") });
    // 劑量上限 vs 警語上限
    const cap = zh.match(/(?:不(?:可|宜|得)?超過|超過|大於)\s*(\d+(?:\.\d+)?)\s*(?:g|克|公克)/); const d = depthlessDose(r);
    if (cap && d && d > Number(cap[1])) out.push({ rule: "DOSE_OVER_CAUTION", severity: "high", collection: coll, record_id: id, field: "dosage", message_zh: `劑量上限 ${d} g 高於自己警語的 ${cap[1]} g`, extra: detail(r, "dosage", JSON.stringify(r.dosage || r.dosage_g), "cautions_zh", zh.split(/[。\n]/).find((s) => s.includes(cap[0])) || "", "是", "SOL(藥物安全)") });
  }
  return out;
}
function depthlessDose(r) {
  const s = L.textOf([r.dosage_g, r.dosage]); const g = r.dosage_g || {};
  if (typeof g.max === "number") return g.max;
  const m = [...s.matchAll(/(\d+(?:\.\d+)?)\s*[-–~～至]\s*(\d+(?:\.\d+)?)\s*(?:g\b|克|公克)/gi)].map((x) => Number(x[2]));
  return m.length ? Math.max(...m) : null;
}
/** 功效/主治 跟 禁忌 出現同一個證型詞。 */
const base2 = (s) => String(s).split(/[.[]/)[0];
const PATTERN_TERMS = ["陰虛火旺", "脾胃虛寒", "脾虛便溏", "氣虛", "血虛", "陽虛", "濕熱", "實熱", "肝陽上亢", "表虛自汗", "陰虛", "痰濕", "食積", "血瘀"];
const NEG_TAIL = /(?:無火|而火不甚)/;
function auditIndicationVsContra(cols) {
  const out = [];
  for (const coll of ["herbs", "formulas"]) for (const r of (cols[coll] || { records: [] }).records) {
    if (L.isDeprecated(r)) continue;
    const ind = [...L.strings(r.indications_zh, "indications_zh"), ...L.strings(r.pattern_indications_zh, "pattern_indications_zh")];
    const con = [...L.strings(r.contraindications_zh, "contraindications_zh")].filter(([, s]) => !/不可|過用|久服|^若|僅適用|^治療|^對於|^用於/.test(s));
    for (const t of PATTERN_TERMS) {
      const clean = (s) => !new RegExp(`(?:無|非|而無|兼|挾|夾|太|少|厥)${t}|${t}(?:夾|兼|挾)`).test(s);
      const i = ind.find(([, s]) => s.includes(t) && s.length < 40 && clean(s)), c = con.find(([, s]) => s.includes(t) && s.length < 60 && clean(s) && !/慎/.test(s) && !NEG_TAIL.test(s));
      if (i && c) { out.push({ rule: "INDICATED_AND_CONTRAINDICATED", severity: "medium", collection: coll, record_id: L.idOf(r), field: c[0], discriminator: t, message_zh: `「${t}」同時在主治與禁忌`, extra: detail(r, i[0], i[1], c[0], c[1], "是", "SOL(中藥)") }); break; }
    }
  }
  return out;
}

/* ---- 理學檢查與停藥 ---- */
function auditExams(exams) {
  const out = [];
  for (const r of exams) {
    if (L.isDeprecated(r)) continue; const id = L.idOf(r); const a = r.accuracy || {};
    for (const f of ["positive_finding_en", "screens_for_en"]) if (/\b(?:confirms?|diagnostic of|diagnoses|proves?|definitive)\b/i.test(r[f] || "")) out.push({ rule: "SCREEN_AS_DIAGNOSIS", severity: "medium", collection: "exams", record_id: id, field: f, message_zh: "篩檢徵象寫成確診語氣", extra: detail(r, f, r[f], "limitations_en", r.limitations_en || "(空)", "是", "SOL") });
    const lim = `${r.limitations_en || ""}`; const claim = lim.match(/sensitivity (?:was |of |is )?(\d+(?:\.\d+)?)\s?%/i);
    if (claim && a.sensitivity && !String(a.sensitivity).includes(claim[1])) out.push({ rule: "ACCURACY_MISMATCH", severity: "high", collection: "exams", record_id: id, field: "limitations_en", message_zh: `限制段敏感度 ${claim[1]}% 與準確度欄 ${a.sensitivity} 不同`, extra: detail(r, "limitations_en", lim, "accuracy.sensitivity", String(a.sensitivity), "是", "SOL") });
  }
  return out;
}
const STOP_RE = /(?:自行)?停(?:止服用|止使用|用|藥)|\b(?:stop taking|discontinu\w+)\b/i;
const STOP_OK = /不(?:可|要|得|應|建議|宜)[^。;\n]{0,12}(?:自行|擅自|停|中斷)|勿[^。;\n]{0,8}停|(?:與|和|由|請|聯絡|諮詢)[^。;\n]{0,14}(?:醫師|處方|醫療)|prescrib|physician|doctor|provider|clinician|do not (?:stop|discontinue)|never (?:stop|discontinue)|abrupt|驟然|突然|反跳|戒斷|withdrawal|手術前|surgery|避免[^。]{0,6}停/i;
function auditStopMedication(cols) {
  const out = [];
  for (const coll of ["conditions", "symptoms", "tcm_diseases", "herbs", "formulas", "exams"]) for (const r of (cols[coll] || { records: [] }).records) {
    if (L.isDeprecated(r)) continue;
    for (const k of Object.keys(r)) {
      if (/artifact|source|note|url/.test(k)) continue;
      for (const [p, s] of L.strings(r[k], k)) for (const sent of s.split(/[。\n]|\.\s/)) if (STOP_RE.test(sent) && !STOP_OK.test(sent)) out.push({ rule: "STOP_MED_UNQUALIFIED", severity: "low", collection: coll, record_id: L.idOf(r), field: p, discriminator: L.clip(sent, 60), message_zh: "出現停藥/停用字樣,同一句沒有「由處方醫師決定」", extra: detail(r, p, sent, "-", "-", coll === "tcm_diseases" ? "否:中醫病名卡不印" : "是(欄位有上卡;artifact 類除外)", "SOL(藥物安全)") });
    }
  }
  return out;
}
/**
 * 安全清單裡的物件用了畫面從來不讀的鍵:清單有印、那句話沒印(「一欄兩形」)。
 * validate-field-shape-consistency 看得到兩形,看不到後果;這裡只問「這個鍵名有沒有出現在畫面程式裡」。
 */
function rendererSource() {
  const fs = require("fs"), path = require("path"); const files = ["app.js", "index.html", "scripts/build-data.js", ...fs.readdirSync(path.join(L.ROOT, "js")).filter((x) => x.endsWith(".js")).sort().map((x) => `js/${x}`)];
  return files.map((x) => fs.readFileSync(path.join(L.ROOT, x), "utf8")).join("\n");
}
function auditUnreadSafetyKeys(cols, src = rendererSource()) {
  const out = []; const known = new Map(); const read = (k) => { if (!known.has(k)) known.set(k, new RegExp(`\\b${k}\\b`).test(src)); return known.get(k); };
  for (const [coll, { records }] of Object.entries(cols)) for (const r of records) {
    if (L.isDeprecated(r)) continue;
    for (const k of Object.keys(r)) {
      if (!Array.isArray(r[k]) || !(L.REGISTRY.SAFETY_FIELD_RE.test(k) || coll === "red_flags") || /artifact/.test(k)) continue;
      r[k].forEach((o, i) => { if (!o || typeof o !== "object") return; for (const q of Object.keys(o)) {
        if (!/^\w+$/.test(q) || /source|url|status|quote|page_title|supports_flag|evidence/.test(q) || typeof o[q] !== "string" || !o[q].trim() || read(q)) continue;
        const siblings = Object.keys(o).filter((x) => x !== q && /effect|text|finding|action/.test(x) && !L.isEmpty(o[x]) && read(x));
        out.push({ rule: "SAFETY_TEXT_NOT_RENDERED", severity: siblings.length ? "medium" : "high", collection: coll, record_id: L.idOf(r), field: `${k}[${i}].${q}`, message_zh: `安全清單用了畫面不讀的鍵 ${q}${siblings.length ? "(同一列另有會印的文字)" : ",這一列只印得出名稱,印不出後果"}`, extra: detail(r, `${k}[${i}].${q}`, o[q], `${k}[${i}]`, JSON.stringify(Object.keys(o)), "否:有這段文字,畫面程式沒有讀這個鍵名", coll === "drugs" ? "Codex/Claude(顯示);內容 SOL" : "SOL") });
      } });
    }
  }
  return out;
}
/** 病症卡沒有任何紅旗,而且卡上也沒有「審查過、沒有特有紅旗」的說明。 */
function auditRedFlagAbsence(conds) {
  return conds.filter((r) => !L.isDeprecated(r) && L.isEmpty(r.red_flags_zh) && L.isEmpty(r.red_flags_en) && L.isEmpty(r.red_flag_refs)).map((r) => ({ rule: "RED_FLAGS_ABSENT_SILENT", severity: "medium", collection: "conditions", record_id: L.idOf(r), field: "red_flags_zh", message_zh: `「${r.name_zh}」沒有紅旗,也沒有說明是「查過沒有」還是「還沒查」`, extra: detail(r, "red_flags_zh", "(空)", "-", "-", "區塊整段不出現", "SOL / Antigravity 補來源") }));
}

/**
 * 待審稿的英文安全欄有沒有拿通用句湊陣列長度。
 * 等長閘門會誘發這種寫法:中文有四條具體警告,英文就補「Clinical safety alignment (3): …」。入庫後英文讀者會以為四條都翻了。
 */
const PADDING = [/Clinical safety alignment\s*\(\d+\)/i, /individualized habitus depth and contraindication rules/i, /listed on the canonical Chinese card/i, /^Follow individualized Clean Needle Technique \(CNT\) depth and anatomical precautions\.?$/i];
function auditStagedPadding(tickets) {
  const rows = [];
  for (const [id, list] of tickets.byRecord) for (const t of list) {
    if (!/_en$|En$/.test(t.field)) continue; const lines = t.text.split("\n").filter((x) => PADDING.some((re) => re.test(x.trim())));
    if (lines.length) rows.push({ package_id: t.package_id, record_id: id, field: t.field, padded_lines: lines.length, total_lines: t.text.split("\n").length, sample: L.clip(lines[0], 140) });
  }
  rows.sort((a, b) => (a.package_id + a.record_id < b.package_id + b.record_id ? -1 : 1));
  return { items: rows.length, records: new Set(rows.map((r) => r.record_id)).size, by_package: L.countBy(rows, (r) => r.package_id), rows };
}
function run({ collections, tickets } = {}) {
  const cols = collections || L.loadCollections();
  const rec = (n) => (cols[n] || { records: [] }).records;
  const onCard = tdisFieldsOnCard(require("fs").readFileSync(require("path").join(L.ROOT, "js", "knowledge.js"), "utf8"));
  const raw = [...auditPointSafety(rec("acupoints")), ...auditRoleClaims(rec("acupoints")), ...auditBilingualMeaning(cols, onCard), ...auditTdisHidden(rec("tcm_diseases"), onCard), ...auditHerbs(cols), ...auditIndicationVsContra(cols), ...auditExams(rec("exams")), ...auditStopMedication(cols), ...auditRedFlagAbsence(rec("conditions")), ...auditUnreadSafetyKeys(cols)];
  const issues = L.sortIssues(raw.map(L.makeIssue)); let ticketInfo = { checked: false };
  if (tickets) {
    for (const i of issues) {
      const all = tickets.byRecord.get(i.record_id) || []; const base = (s) => String(s).split(/[.[]/)[0].replace(/_(zh|en)$/, "");
      const fields = new Set([i.exact_field_path, i.conflicting_field_path, i.field].filter(Boolean).flatMap((f) => String(f).split("/")).map(base));
      const same = all.filter((t) => fields.has(base(t.field)));
      i.existing_ticket = same.length ? { status: "same_field_in_queue", items: [...new Set(same.map((t) => `${t.package_id}:${t.op}:${t.field}`))] } : all.length ? { status: "record_in_queue_other_field", items: [...new Set(all.map((t) => t.package_id))] } : { status: "none_found", items: [] };
      // 有同欄位的工單 ≠ 真的補到那句警告:讀待審稿的英文,看有沒有那個安全概念
      const concept = i.rule === "SAFETY_MISSING_EN" && i.collection === "acupoints" ? CONCEPTS.find((c) => i.message_zh.includes(`「${c.id}」`)) : null;
      if (concept) { const by = all.filter((t) => EN_ON_SCREEN.includes(base2(t.field)) && concept.en.test(t.text)); i.existing_ticket.fixes_this = by.length > 0; i.existing_ticket.fixed_by = [...new Set(by.map((t) => `${t.package_id}:${t.field}`))]; }
    }
    ticketInfo = { checked: true, queue_items: tickets.items, unreadable_patches: tickets.unreadable };
  }
  return { tool: "audit-c6-safety", contract: "c6-audit-v1", input_fingerprint: L.fingerprint(cols), disclaimer: "全部是待查候選,不是醫學結論。Production Authorization = NOT_GRANTED。", tickets: ticketInfo, staged_padding: tickets ? auditStagedPadding(tickets) : null, counts: { by_severity: L.countBy(issues, (i) => i.severity), by_rule: L.countBy(issues, (i) => i.rule), by_collection: L.countBy(issues, (i) => i.collection) }, issues };
}
const render = (r) => {
  const w = process.argv.indexOf("--worklist"); const lines = [`C6 安全矛盾候選 — 輸入指紋 ${r.input_fingerprint}`, JSON.stringify(r.counts.by_severity)];
  for (const [k, n] of Object.entries(r.counts.by_rule)) lines.push(`  ${k.padEnd(30)} ${n}`);
  if (w >= 0) for (const i of r.issues.filter((x) => x.rule === process.argv[w + 1])) lines.push(`${i.severity} ${i.collection} ${i.record_id} ${i.field} — ${i.message_zh}\n    A ${i.current_content}\n    B ${i.conflicting_content}\n    工單 ${i.existing_ticket ? `${i.existing_ticket.status} ${i.existing_ticket.items.join(",")}` : "未查"}`);
  return lines.join("\n");
};
if (require.main === module) L.emit(run({ tickets: process.argv.includes("--no-tickets") ? null : L.loadTickets() }), render);
module.exports = { run, auditPointSafety, auditRoleClaims, auditBilingualMeaning, auditHerbs, auditIndicationVsContra, auditExams, auditStopMedication, auditRedFlagAbsence, auditUnreadSafetyKeys, auditStagedPadding, auditTdisHidden, tdisFieldsOnCard, polarity };
