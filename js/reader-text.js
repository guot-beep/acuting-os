/* reader-text.js — 卡片印字之前,把內部代號、欄位名、檔案路徑換成讀卡的人看得懂的說法(2026-12-24)。
 *
 * 為什麼有這一支:資料裡的說明是寫給維護者看的,會夾 `formula.sheng_ma_ge_gen_tang`、`off_label_en`、
 * `data/pathology/pattern_library.json`。12/24 逐卡讀畫面,約 130 張卡把這些字原樣印出來。
 * 只換「認得」的字:查得到卡名的代號、下表列出的欄位名與路徑。不認得的原樣留著,不猜。
 * 網址不碰。資料檔一個字都沒改;真值表在 scripts/test-reader-text.js。
 */
(function (global) {
  "use strict";
  const KINDS = "herb|formula|pattern|cond|sym|exam|drugclass|drugtarget|drug|tdis|cmp|metric|supp|pair";
  const FIELDS = {
    contraindications: ["禁忌", "contraindications"], cautions: ["注意事項", "cautions"], off_label: ["仿單外使用", "off-label use"],
    drug_interactions: ["藥物交互作用", "drug interactions"], herb_drug_interactions_graded: ["中西藥交互作用分級", "graded herb–drug interactions"],
    pregnancy_lactation: ["孕期與哺乳", "pregnancy and lactation"], source_classic: ["古籍出處", "classical source"], key_signs: ["主要徵象", "key signs"],
    safety_flags: ["安全標記", "safety flags"], safety_flag: ["安全標記", "safety flag"], historical_ingredients_omitted: ["歷史藥材", "omitted historical ingredients"],
    drugtarget_id: ["藥物標的", "drug target"], card_grade: ["卡片完整度", "card grade"], red_flags: ["紅旗", "red flags"], red_flag_note: ["紅旗說明", "red-flag note"],
    definition: ["定義", "Definition"], inquiry: ["問診", "Inquiry"], differentiation: ["鑑別", "Differentiation"], supporting_measurements: ["療效指標", "Measurements"],
    clinical_attributes: ["臨床特徵", "Clinical attributes"], taxonomy_ids: ["分類", "Category"], observation_modes: ["觀察方式", "Observation"], patient_words: ["病人說法", "Patient wording"],
    safety_review_status: ["安全審查", "Safety review"], safety_review_sources: ["安全審查來源", "Safety review sources"], pattern_library: ["證型卡", "pattern cards"], outcome_metrics: ["療效指標", "outcome measures"],
    symptom_taxonomy: ["症狀分類", "symptom categories"], etiology: ["病因", "etiology"], western_pathology: ["西醫病理", "biomedical pathology"], classical_references: ["古籍引文", "classical references"],
    acupoint_protocols: ["針灸處方", "acupuncture protocols"], herb_formulas: ["方劑", "formulas"], tcm_patterns: ["辨證分型", "TCM patterns"], role: ["角色", "role"],
    quality: ["性質", "Quality"], timing: ["時間", "Timing"], laterality: ["左右側", "Laterality"], location: ["部位", "Location"], tradition: ["體系", "Tradition"], aliases: ["別名", "Aliases"], primary_mode: ["主要觀察方式", "Primary observation"],
    protocol_status: ["查證狀態", "evidence status"], import_artifacts: ["封存紀錄", "archive record"], field_sources: ["逐欄出處", "per-field sources"],
    related_eastern_diseases: ["相關中醫病名", "related TCM diseases"], related_eastern_disease: ["相關中醫病名", "related TCM disease"], acupuncture_scope: ["針灸範圍", "acupuncture scope"],
    acupoint_code_normalization: ["代碼改寫紀錄", "code-change record"], co_management: ["共同照護", "co-management"], supports_condition_ids: ["支持的病症", "supported conditions"],
    acupoints: ["穴位", "acupoints"], can_treat: ["可治範圍", "can treat"], herb_id: ["藥材連結", "herb link"], herb: ["藥名", "herb name"], name: ["名稱", "name"],
    // 研究分級:跟旁邊沒有底線的「low」同一種寫法,不另外翻譯
    active_control: ["active control", "active control"], not_graded: ["not graded", "not graded"], very_low: ["very low", "very low"], not_supported: ["not supported", "not supported"],
  };
  const FLAGS = { species_confusion_aristolochic_acid_risk: ["品種混淆與馬兜鈴酸風險", "species confusion / aristolochic acid risk"] };
  const HAN = /[\u3400-\u9fff]/;
  const URL_RE = /(https?:\/\/[^\s)）】」]+)/;
  const SNAKE = /(^|[^A-Za-z0-9_.\/#-])([a-z]{2,}(?:_[a-z0-9]+)+)(?![A-Za-z0-9_.\/-]*[A-Za-z0-9_])/g;
  const ID_SRC = "(?:" + KINDS + ")\\.[a-z][a-z0-9_]*[a-z0-9]";
  const NEEDS = new RegExp("\\bcurriculum\\/|[a-z]_[a-z0-9]|\\b" + ID_SRC + "|\\b(?:data|docs|scripts|curriculum)\\/|\\brepo\\b");

  function buildIndex(K) {
    const m = new Map();
    const add = (list) => (Array.isArray(list) ? list : []).forEach((r) => {
      if (!r || typeof r.id !== "string") return;
      const zh = r.name_zh || r.title_zh || r.label_zh || "", en = r.name_en || r.title_en || r.label_en || r.generic_name_en || "";
      if (!m.has(r.id) && (zh || en)) m.set(r.id, { zh: String(zh || en), en: String(en || zh), pinyin: String(r.pinyin || "") });
    });
    for (const k of Object.keys(K || {})) { const c = K[k]; if (c && typeof c === "object") for (const p of ["records", "pairs", "metrics", "flags", "categories"]) add(c[p]); }
    return m;
  }
  let cached = null, cachedFor = null;
  function index() {
    const K = global.ACUTING_KNOWLEDGE;
    if (!K) return new Map();
    if (cachedFor !== K) { cached = buildIndex(K); cachedFor = K; }
    return cached;
  }
  const squash = (s) => String(s || "").toLowerCase().replace(/[\s'’-]+/g, "");
  const spaced = (id) => id.slice(id.indexOf(".") + 1).split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

  function fieldLabel(name, zh, names) {
    const key = String(name).replace(/_(zh|en)$/, ""), i = zh ? 0 : 1;
    if (FIELDS[key]) return FIELDS[key][i];
    if (FLAGS[key]) return FLAGS[key][i];
    const flag = names.get(key) || names.get("cond." + key);
    return flag ? (zh ? flag.zh : flag.en) : "";
  }

  // 卡名後面的「（文件情境）」是分類用的註記,寫在句子裡沒有意義;英文句裡的方與藥用拼音。
  function nameFor(id, zh, names) {
    const r = names.get(id);
    if (!r) return spaced(id);
    if (!zh && r.pinyin && /^(?:herb|formula)\./.test(id)) return r.pinyin;
    return (zh ? r.zh : r.en).replace(/[（(]文件情境[）)]$/, "");
  }

  function plainPart(part, zh, names) {
    const i = zh ? 0 : 1, nameOf = (id) => nameFor(id, zh, names), put = (t) => t ? "\u0001" + t + "\u0002" : "";
    let s = part.replace(new RegExp("`(" + ID_SRC + "|[a-z]+(?:_[a-z0-9]+)+)`", "g"), "$1");
    // 檔案路徑
    const whole = s.trim().match(/^curriculum\/(?:[^\/;；]+\/)*([^\/;；]+)\.(?:md|pdf|txt)$/);
    if (whole) return (zh ? "課件 " : "Course notes ") + whole[1].replace(/_/g, " ");
    s = s.replace(/\bcurriculum\/board\/\s*/g, zh ? "考綱資料夾" : "the exam-outline folder ").replace(/\bcurriculum\/[\w-]+\s+(?=(?:GI )?(?:課程講義|course ))/g, "");
    s = s.replace(/\bcurriculum\/(?:[\w-]+\/)*([^\s\/;；,，)）]+?)\.(?:md|pdf|txt)\b/g, (x, f) => (zh ? "課件 " : "Course notes ") + f.replace(/_/g, " "))
      .replace(/\bdata\/research_staging\/[\w.-]+\.json(?:\s*\(?CR-\d+\)?)?(?:\s*(?:—\s*)?sym\.[a-z_]+)?/g, ["內部研究整理", "internal research notes"][i])
      .replace(/\bdata\/(?:[\w-]+\/)*([a-z_]+)\.json\b/g, (x, f) => fieldLabel(f, zh, names) || x)
      .replace(/([^\w\/.]|^)((?:pattern_library|outcome_metrics|symptom_taxonomy))\.json\b/g, (x, a, f) => a + fieldLabel(f, zh, names));
    // 內部規格與稽核檔:括號裡的「流程見 …」與句尾的「Scan: …」整段拿掉,其餘換成說明
    s = s.replace(/[（(]流程見\s*docs\/[\w.\/-]+[）)]/g, "").replace(/\s*Scan: docs\/[\w.\/-]+\.md\.?/g, "")
      .replace(/\bCONDITION_CARD_TEMPLATE(?:\.md)?(?:\s*§[\d.]*\d)?/g, ["病症卡撰寫規範", "the condition-card writing standard"][i])
      .replace(/\bdocs\/(?:[\w-]+\/)*[\w-]+\.md\b/g, ["內部稽核紀錄", "internal audit record"][i])
      .replace(/\b([a-z]+(?:_[a-z]+)*)_(?:en\/zh|zh\/en)\b/g, "$1_zh")
      .replace(/\b([a-z]+(?:_[a-z]+)+)\.([a-z]+(?:_[a-z]+)*)\b/g, (x, a, b) => { const p = fieldLabel(a, zh, names), q = fieldLabel(b, zh, names); return p && q ? p + (zh ? "的" : " / ") + q : x; });
    if (zh) s = s.replace(/(本\s*)?\brepo\b\s*/g, "本系統");
    // 括號裡只有代號:前面已經寫了卡名就拿掉整個括號,沒寫就換成卡名
    s = s.replace(new RegExp("\\s*([（(])(?:see\\s+|見\\s*)?(" + ID_SRC + ")([）)])", "g"), (x, a, id, b, at, whole) => {
      const r = names.get(id), before = squash(whole.slice(Math.max(0, at - 60), at));
      if (r && [r.zh, r.en, r.pinyin, nameOf(id)].some((n) => n && (before.endsWith(squash(n)) || before.endsWith(squash(n).replace(/[（(].*$/, ""))))) return "";
      return x.replace(id, () => put(nameOf(id)));
    });
    // 「心脾兩虛 / Heart & Spleen Dual Deficiency / pattern.xxx」:名稱後面再接一次代號,拿掉
    s = s.replace(new RegExp("\\s*[\\/·]\\s*(" + ID_SRC + ")\\s*$"), (x, id, at, whole) => {
      const r = names.get(id), before = squash(whole.slice(Math.max(0, at - 80), at));
      return r && [r.zh, r.en, r.pinyin].some((n) => n && before.endsWith(squash(n))) ? "" : x;
    });
    // 代號後面緊接括號寫了名稱:「cond.ibd（發炎性腸道疾病）」只留名稱
    s = s.replace(new RegExp("\\b(" + ID_SRC + ")\\s*[（(〔]([^（()）〔〕]{2,60})[）)〕]", "g"), (x, id, inner) => {
      const r = names.get(id);
      if (!r) return x;
      const a = squash(inner), hit = [r.zh, r.en, r.pinyin, nameOf(id)].some((n) => n && (a.includes(squash(n)) || squash(n).includes(a)));
      return hit ? put(inner) : put(nameOf(id)) + x.slice(id.length);
    });
    s = s.replace(new RegExp("\\b" + ID_SRC + "(?![a-z0-9_]|\\.[a-z0-9])", "g"), (id) => put(nameOf(id)));
    s = s.replace(SNAKE, (x, pre, name) => { const l = fieldLabel(name, zh, names); return l ? pre + put(l) : x; });
    // 代號兩邊原本的空格是給英文代號用的,換成中文就收掉
    return s.replace(/([\u3400-\u9fff]) \u0001(?=[\u3400-\u9fff])/g, "$1").replace(/([\u3400-\u9fff])\u0002 (?=[\u3400-\u9fff])/g, "$1").replace(/[\u0001\u0002]/g, "");
  }

  /** 給卡片正文用。整個值就是一個代號或欄位名時不動:那是拿去查卡的,不是印的。 */
  function plain(value, opts) {
    const text = String(value == null ? "" : value);
    if (!NEEDS.test(text) || !/[\s\u3400-\u9fff]/.test(text.trim())) return text;
    const names = (opts && opts.names) || index(), zh = HAN.test(text.replace(URL_RE, ""));
    return text.split(URL_RE).map((p, i) => (i % 2 ? p : plainPart(p, zh, names))).join("");
  }
  /** 「來源」清單用:同上,再拿掉維護者自己的註記(批次編號、「既有,未新增」)。 */
  function source(value, opts) {
    const text = String(value == null ? "" : value), names = (opts && opts.names) || index();
    const ledger = text.match(/^COND_FULLDETAIL_EYESON_0*(\d+)\.md:(\d+)$/);
    if (ledger) return opts && opts.english ? `Internal review batch ${ledger[1]}, line ${ledger[2]}` : `內部審查紀錄第 ${ledger[1]} 批,第 ${ledger[2]} 行`;
    const said = /^curriculum\/[^;；]+$/.test(text) ? plainPart(text, !(opts && opts.english), names) : plain(text, opts);
    return said.replace(/[（(](?:既有|現有)[，,]?\s*未新增[^）)]*[）)]/g, "").replace(/\s*\(?\bCR-\d+\b\)?\s*/g, " ").replace(/^\s+|\s+$/g, "").replace(/ {2,}/g, " ");
  }
  /** 只有一個代號要印成名稱時用(例如還沒建卡的藥材標籤)。 */
  function name(id, english, opts) {
    const r = ((opts && opts.names) || index()).get(id);
    return r ? nameFor(id, !english, (opts && opts.names) || index()) : /\./.test(String(id)) ? spaced(String(id)) : String(id);
  }
  /** 欄位名本身要當標題印時用:「differentiation_zh/en 胃火」→「鑑別 胃火」。不認得就原樣回傳。 */
  function label(key, english, opts) {
    const names = (opts && opts.names) || new Map(), m = String(key).match(/^([a-z_]+?)(?:_zh\/en|_zh|_en)?(?:([.\/ ])(.*))?$/);
    if (!m) return String(key);
    const head = fieldLabel(m[1], !english, names);
    if (!head) return String(key);
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const tail = m[3] ? m[3].split("/").map((t) => fieldLabel(t, !english, names) || t).join("／") : "";
    return tail ? cap(head) + " " + tail : cap(head);
  }

  const api = { plain, source, name, label, buildIndex, FIELDS };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingReaderText = api;
})(typeof window !== "undefined" ? window : globalThis);
