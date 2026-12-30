/* AcuTing OS — AVS v3 引擎(Visit Checkout Integration,2026-08-11 設計文件)
 *
 * 定位:診後摘要(AVS)是「病人照護指示單」,不是 SOAP 摘要、不是診斷證明、
 * 不是申報文件。內部診斷資料(pattern./cond./tdis./safety.)只用於「挑選」
 * 候選建議。
 *
 * checkPatientOutputSafety 擋到什麼程度(2026-09-02 逐項實測後改寫,原文寫的是
 * 「病人可見輸出永遠零診斷資訊(硬擋)」—— 那句話比實作做到的多):
 *   擋得住:BANNED_ID_PREFIXES 的七個 **id 前綴**(pattern./cond./tdis./safety./
 *           modality./metric./avs.)、icd/cpt、patientCode。解碼到定點 + 剝 tag
 *           雙變體掃描,拆字與多層 HTML 實體都繞不過去。
 *   擋不住:**中文診斷詞本身**。實測「本次辨證為肝鬱氣滯、脾陽虛」與
 *           「西醫診斷:胃食道逆流」都回傳 [] 直接放行。
 *           (herb./formula./point./note./case. 等 id 2026-12-23 起也擋得住。)
 * 也就是說:它是「零診斷 **id** 洩漏」的閘門,不是「零診斷 **資訊**」的閘門。
 * 醫師在 checkout 自訂欄(app.js 的 data-avs-custom-text,placeholder 寫著
 * 「病人語言,不放診斷詞與內部代碼」)手打中文證型名,只靠醫師自律,沒有機器把關。
 * 要不要把中文診斷詞也納入(需要詞表,且有誤殺風險 —— 「痧斑」這類正當用語不能擋)
 * 是設計裁定,不在本檔逕自擴充。
 *
 * 所有權:AVS snapshot 掛在 Visit(note.avsSnapshots[]),不掛 Patient/Case。
 *
 * 狀態機(§8):
 *   draft ──finalize──▶ finalized ──(correction)──▶ 新 draft(version+1)
 *                          │                              │finalize
 *                          └──────── superseded ◀─────────┘
 *   同一 Visit 同時最多一個 draft、一個 finalized;superseded 永遠可讀、
 *   永不刪除。finalized 之後本引擎沒有任何改寫它內容的 API —— 修正 = 新版本。
 *
 * 這檔案零 DOM 依賴,node 可直接 require 跑 E2E(scripts/test-avs-checkout.js)。
 * 純函式:所有變更 API 回傳新陣列/新物件,絕不就地改動輸入。
 */
(function (global) {
  "use strict";

  const GENERATOR_VERSION = "avs-v3";

  const AVS_CATEGORIES = ["aftercare", "lifestyle", "diet", "exercise", "special", "herb_caution"];

  /* ---- 共用藥名辨識(C8 Rev 2;SOL 2026-12-23 Q3)-------------------------
   * 抗凝血/抗血小板藥名只有這一份。安全旗標、SOAP 西藥、用藥帳、過敏欄都走這裡(global.AcuTingDrugAlias)。
   * LIBRARY_DRUGS 逐字照 data/pharmacology/drugs.json(10 筆都還是 review_status: draft),回歸測試逐筆比對,藥物庫改了這裡沒改就紅。
   * CANDIDATE_TERMS 是藥物庫沒有的寫法:只用來「認得」,不是藥物卡,也不是已核准資料;來源與地區寫在每一筆。 */
  const BLEEDING_DRUG_CLASSES = {
    "drugclass.vitamin_k_antagonists": "anticoagulant", "drugclass.heparins": "anticoagulant",
    "drugclass.direct_thrombin_inhibitors": "anticoagulant", "drugclass.factor_xa_inhibitors": "anticoagulant",
    "drugclass.cox_antiplatelet": "antiplatelet", "drugclass.p2y12_inhibitors": "antiplatelet"
  };
  const LIBRARY_DRUGS = [
    ["drug.warfarin", "drugclass.vitamin_k_antagonists", "Warfarin", "華法林", ["Coumadin", "Jantoven"]],
    ["drug.heparin", "drugclass.heparins", "Heparin", "肝素", []],
    ["drug.enoxaparin", "drugclass.heparins", "Enoxaparin", "依諾肝素", ["Lovenox"]],
    ["drug.dabigatran", "drugclass.direct_thrombin_inhibitors", "Dabigatran", "達比加群", ["Pradaxa"]],
    ["drug.apixaban", "drugclass.factor_xa_inhibitors", "Apixaban", "阿哌沙班", ["Eliquis"]],
    ["drug.rivaroxaban", "drugclass.factor_xa_inhibitors", "Rivaroxaban", "利伐沙班", ["Xarelto"]],
    ["drug.aspirin", "drugclass.cox_antiplatelet", "Aspirin", "阿斯匹靈", []],
    ["drug.clopidogrel", "drugclass.p2y12_inhibitors", "Clopidogrel", "氯吡格雷", ["Plavix"]],
    ["drug.prasugrel", "drugclass.p2y12_inhibitors", "Prasugrel", "普拉格雷", ["Effient"]],
    ["drug.ticagrelor", "drugclass.p2y12_inhibitors", "Ticagrelor", "替格瑞洛", ["Brilinta"]]
  ];
  const BOTH = ["anticoagulant", "antiplatelet"];
  const CANDIDATE_TERMS = [
    { term: "edoxaban", kind: "drug", classes: ["anticoagulant"], drugIds: [], region: "US/TW", checked: true, source: "RxNorm 1599538;ATC B01AF" },
    { term: "可邁丁", kind: "drug", classes: ["anticoagulant"], drugIds: ["drug.warfarin"], region: "TW", checked: true, source: "衛福部 cp-16-25438:可邁丁錠 Coumadin,衛署藥輸字第020346號" },
    { term: "保栓通", kind: "drug", classes: ["antiplatelet"], drugIds: ["drug.clopidogrel"], region: "TW", checked: true, source: "臺北市立聯合醫院用藥指導單張:保栓通膜衣錠 (Plavix F.C.)" },
    // 「可保栓通」是另一個藥(複方)。不另外列,就會被當成保栓通,漏掉 aspirin
    { term: "可保栓通", kind: "drug", classes: ["antiplatelet"], drugIds: ["drug.clopidogrel", "drug.aspirin"], region: "TW", checked: true, source: "臺北市立聯合醫院仿單:可保栓通膜衣錠 CoPlavix,clopidogrel 75 mg + ASA 100 mg" },
    { term: "阿司匹林", kind: "drug", classes: ["antiplatelet"], drugIds: ["drug.aspirin"], region: "CN", checked: false, source: "Wikidata Q18216 zh-cn 標籤(zh-tw 是阿斯匹靈、zh-hk 是阿士匹靈);未找到官方來源" },
    // 香港寫法(Ting 2026-12-28)。同一個譯名的混寫(亞士匹靈、阿斯匹林…)一起收;台灣、大陸的標準寫法在上面,重疊時照上面那筆
    { term: "阿士匹靈", re: "[阿亞亚][斯士司]匹[靈林]", kind: "drug", classes: ["antiplatelet"], drugIds: ["drug.aspirin"], region: "HK", checked: true, source: "香港醫院管理局新聞稿 122385e 寫「亞士匹靈」(aspirin,Cartia 100 mg);「阿士匹靈」是 Wikidata Q18216 zh-hk 標籤" },
    /* 縮寫(Ting 2026-12-25)。前後不能接英文字母(ASAP、NSAID 不算)。
     * ASA 同形字:5-ASA 是 mesalamine;ASA II / class / PS 是麻醉分級。只排除寫明是那兩種的,單寫「ASA」一律提醒。 */
    { term: "ASA", re: "(?<![a-z0-9])(?<!5\\s?[-\u2010-\u2015\u2212]\\s?)ASA(?![a-z])(?!\\s*[:：(]?\\s*(?:physical status|PS(?![a-z])|class(?:ification)?(?![a-z])|grade|score|I{2,3}(?![a-z])|分級|分级|麻醉))", kind: "drug", classes: ["antiplatelet"], drugIds: ["drug.aspirin"], region: "US/CA", checked: true, source: "MedlinePlus a682878 Aspirin 的 Other names 列 ASA;5-ASA 是 mesalamine(MedlinePlus a688021)" },
    { term: "DOAC", re: "(?<![a-z])DOACs?(?![a-z])", kind: "class", classes: ["anticoagulant"], drugIds: [], region: "", checked: true, source: "PMID 42630602:direct oral anticoagulants (DOACs),含 dabigatran、rivaroxaban、apixaban、edoxaban" },
    { term: "NOAC", re: "(?<![a-z])NOACs?(?![a-z])", kind: "class", classes: ["anticoagulant"], drugIds: [], region: "", checked: true, source: "PMID 40449604:non-vitamin K antagonist oral anticoagulants (NOACs)" },
    { term: "LMWH", re: "(?<![a-z])LMWHs?(?![a-z])", kind: "class", classes: ["anticoagulant"], drugIds: [], region: "", checked: true, source: "PMID 42813213:enoxaparin, a low-molecular-weight heparin (LMWH)" },
    { term: "blood thinner", re: "blood[- ]?thinners?", kind: "umbrella", classes: BOTH, drugIds: [], region: "US", checked: true, source: "MedlinePlus Blood Thinners:包含 anticoagulants 與 antiplatelets" },
    { term: "薄血藥", re: "薄血(?:藥物?|丸)", kind: "umbrella", classes: BOTH, drugIds: [], region: "HK", checked: false, source: "口語;未找到官方定義" },
    { term: "抗凝血藥", re: "anti[- ]?coagul[a-z]*|抗凝(?:血)?(?:藥物?|劑)?", kind: "class", classes: ["anticoagulant"], drugIds: [], region: "", checked: true, source: "類別名稱" },
    { term: "抗血小板藥", re: "anti[- ]?platelet[a-z]*|抗血小板(?:製劑|藥物?|劑)?", kind: "class", classes: ["antiplatelet"], drugIds: [], region: "", checked: true, source: "類別名稱" }
  ];
  /* 舊 id(data/config/medication_alias_map.json)。那份對照把 med.low_dose_aspirin 指到藥物庫沒有的 drug.low_dose_aspirin;成分是 aspirin。 */
  const LEGACY_DRUG_IDS = { "med.enoxaparin": "drug.enoxaparin", "med.low_dose_aspirin": "drug.aspirin", "drug.low_dose_aspirin": "drug.aspirin" };
  const foldDrugText = (s) => String(s || "").replace(/[华达诺剂药灵]/g, (c) => ({ 华: "華", 达: "達", 诺: "諾", 剂: "劑", 药: "藥", 灵: "靈" }[c]));   // 等長替換,位置不變
  const latin = (n) => `(?<![a-z])${n}[a-z]*`;
  const DRUG_TERMS = [
    ...LIBRARY_DRUGS.flatMap(([id, cls, en, zh, brands]) => [en, zh, ...brands].map((term) => ({ term, kind: "drug", classes: [BLEEDING_DRUG_CLASSES[cls]], drugIds: [id], library: true, re: /^[a-z]/i.test(term) ? latin(term) : term }))),
    ...CANDIDATE_TERMS.map((c) => ({ library: false, ...c, re: c.re || (/^[a-z]/i.test(c.term) ? latin(c.term) : c.term) }))
  ].map((t) => ({ ...t, re: new RegExp(t.re, "gi") }));
  /** 文字裡提到哪些抗凝血/抗血小板藥。重疊時取最長(依諾肝素 不會再算成 肝素)。只說「提到」,不說「在吃」。 */
  function findDrugMentions(text) {
    const s = foldDrugText(text), hits = [];
    for (const t of DRUG_TERMS) for (const m of s.matchAll(t.re)) hits.push({ index: m.index, word: m[0], term: t.term, kind: t.kind, classes: t.classes, drugIds: t.drugIds, library: t.library });
    hits.sort((a, b) => b.word.length - a.word.length || a.index - b.index);
    const kept = [];
    for (const h of hits) if (!kept.some((k) => h.index < k.index + k.word.length && k.index < h.index + h.word.length)) kept.push(h);
    return kept.sort((a, b) => a.index - b.index);
  }
  /** 藥物 id → 類別。先看呼叫端給的藥物庫(drugclass_id),再看上面這份表。不是這兩類就回 null。 */
  function drugById(agentId, drugs) {
    const id = LEGACY_DRUG_IDS[agentId] || agentId, rec = (drugs || []).find((d) => d && d.id === id), row = LIBRARY_DRUGS.find((d) => d[0] === id);
    const cls = BLEEDING_DRUG_CLASSES[rec && rec.drugclass_id] || (row && BLEEDING_DRUG_CLASSES[row[1]]);
    return cls ? { kind: "drug", classes: [cls], drugIds: [id], term: (rec && rec.name_en) || (row && row[2]) || id, library: true } : null;
  }
  const drugLabel = (id, drugs) => { const r = (drugs || []).find((d) => d && d.id === id), row = LIBRARY_DRUGS.find((d) => d[0] === id); return r ? [r.name_en, r.name_zh].filter(Boolean).join(" ") : row ? `${row[2]} ${row[3]}` : id; };
  global.AcuTingDrugAlias = { LIBRARY_DRUGS, CANDIDATE_TERMS, BLEEDING_DRUG_CLASSES, LEGACY_DRUG_IDS, findDrugMentions, drugById };

  /* ---- 安全旗標判讀(§2.6;C8 Rev 2,SOL 2026-12-23 Q1/Q2)---------------
   * 規則評估一律 canonical safety.* token 精確比對。已是 safety.* 的字串原樣通過,自由文字在這裡判讀。
   * 每次提到都給 state(怎麼寫的)、reason(為什麼這樣判)、level(要怎麼處理):
   *   L1 = 確認存在(present 且有「正在用」的依據;需要時才用的藥也是 L1)
   *   L2 = 要醫師確認(可能、不知道、沒問、過去、已停、寫法看不懂、資料互相矛盾、只有藥名沒說在不在用)
   *   L0 = 寫明沒有、同字不同義、確認是別人的事
   * **整句都看得懂才准 L0。** 反過來列「哪些字代表其實不算否定」補不完(C7 版漏了「沒有否認懷孕」)。
   * 過敏是另一條線:不等於在吃,但一定另外列出。confirmed 固定 false:文字判讀不是臨床確認,不准拿去寫臨床狀態帳。 */
  const SAFETY_ALIASES = [
    { token: "safety.anticoagulant", drugClass: "anticoagulant", res: [] },   // 藥名走上面的共用辨識
    { token: "safety.antiplatelet", drugClass: "antiplatelet", res: [] },
    { token: "safety.active_chemotherapy", res: [/chemo(?!sis|recept|kine|tax)/i, /化療|化疗/] },
    { token: "safety.active_radiation", res: [/radiat|radiotherapy/i, /放療|放疗|放射治療|放射治疗|電療/] },
    { token: "safety.immunosuppressed", res: [/immunosuppress|immunocompromis/i, /免疫抑制|免疫低下/] },
    { token: "safety.pregnancy", res: [/pregnan/i, /懷孕|怀孕|妊娠|孕期/, /\bhcg\b(?=[^a-z]*(?:positive|\+))|驗孕(?=.{0,2}陽)/i] },
    { token: "safety.bleeding_tendency", res: [/bleeding/i, /出血傾向|易出血/] },
    { token: "safety.pacemaker", res: [/pacemaker/i, /心律調節器|節律器/] },
    { token: "safety.diabetes", res: [/diabet/i, /糖尿病/] }
  ];
  const ONCOLOGY = new Set(["safety.active_chemotherapy", "safety.active_radiation"]);
  const DRUG_TOKENS = new Set(["safety.anticoagulant", "safety.antiplatelet"]);
  const SUBJ = "(?:(?:patient|pt|she|he|they|currently|now|is|are|has|have|does|do|states?|reports?|病人|患者|目前|現在|现在|自述|表示)\\s*)*";
  const NEG_EN = "(?:non[\\s-]*|(?:no|not|denies|denied|without|never)\\s+(?:(?:any|a|an|known|current|currently|history|hx|of|on|take|taking|using|use|been|had|have|the)\\s+)*)";
  const NEG_ZH = "(?:並無|并无|無|无|沒有|没有|沒|没|否認|否认|未曾|未)(?:任何|已知|使用|服用|接受|裝|装|有|過|过)*\\s*";
  const NEG_FULL = new RegExp(`^\\s*${SUBJ}(?:${NEG_EN}|${NEG_ZH})$`, "i");
  const NEG_START = new RegExp(`^\\s*${SUBJ}(?:${NEG_EN}|${NEG_ZH})`, "i");
  const SUBJ_ONLY = new RegExp(`^\\s*${SUBJ}$`, "i");
  const NEG_ANY = /(?:^|[^a-z])(?:no|not|non|deny|denies|denied|without|never|cannot)(?:[^a-z]|$)|n't(?![a-z])|[無无沒没未非]|否認|否认/i;
  const TAIL_OK = /^(?:\s*(?:use|usage|therapy|treatment|medications?|meds|drugs?|agents?|disease|disorders?|tendency|tendencies|history|hx|mellitus|at this time|at present|currently|病史|史|病|症|使用|藥物|药物|藥|药|傾向|倾向))*\s*[.!]?\s*$/i;
  const NEG_AFTER = /^(?:\s*(?:use|history|status|狀況|狀態|病史|史|使用))*\s*(?:[:：]\s*(?:no|none|negative|denied|denies|無|无|沒有|没有|否認|否认|陰性|阴性)|\(\s*[-−]\s*\))\s*[.!]?\s*$/i;
  const NOT_ASSESSED = /\bnot\s+(?:yet\s+)?(?:been\s+)?(?:assessed|asked|screened|evaluated|tested|checked|documented|recorded|reviewed)\b|\bno\b.*\b(?:assessment|test(?:ing|s)?|screen(?:ing)?|information|info|data|records?|documentation|labs?)\b|未(?:做|經|经)?.{0,8}(?:評估|评估|詢問|询问|問|问|檢查|检查|檢驗|检验|測|测|記錄|记录|篩檢|筛检)|(?:無|无|沒有?|没有?).{0,8}(?:評估|评估|檢查|检查|檢驗|检验|資料|资料|紀錄|記錄|记录|問|问)/i;
  const UNKNOWN = /\b(?:unknown|unclear|unsure|uncertain|undetermined|not sure|unable to confirm|forg[eo]ts?|(?:doesn't|can't|cannot) (?:know|recall|remember))\b|不記得|不记得|忘了|忘記|忘记|不詳|不详|不明|不清楚|不知道|不確定|不确定|未知|待確認|待确认|無法|无法/i;
  const SUSPECTED = /[?？]|\b(?:possible|possibly|probable|suspect(?:ed|s)?|may|might|could|maybe|ruled? out|likely)\b|\br\/o\b|疑似|可能|懷疑|怀疑|排除/i;
  const OTHER_PERSON = /\b(?:mother|father|mom|dad|parents?|siblings?|sister|brother|son|daughter|husband|wife|partner|spouse|family|fhx|aunt|uncle|grand(?:mother|father))\b|母親|母亲|父親|父亲|父母|媽|妈|爸|家族|家人|姊|姐|妹|兄|哥哥|弟|先生|太太|丈夫|配偶|兒子|儿子|女兒|女儿|祖父|祖母|外公|外婆|阿公|阿嬤/i;
  /* 整句就是「(病人的)某人 + 在用/有」才算確認是別人的事。「先生、太太」也可能是稱呼病人自己,不列,維持要確認。 */
  const RELATIVE_EN = "(?:mother|father|mom|dad|parents?|siblings?|sister|brother|son|daughter|aunt|uncle|grand(?:mother|father))", SPOUSE_EN = "(?:husband|wife|partner|spouse)";
  const RELATIVE_ZH = "(?:母親|母亲|媽媽|妈妈|父親|父亲|爸爸|父母|姊姊|姐姐|妹妹|哥哥|弟弟|兒子|儿子|女兒|女儿|祖父|祖母|外公|外婆|阿公|阿嬤)", SPOUSE_ZH = "(?:丈夫|配偶)";
  const OTHER_FULL = new RegExp(`^\\s*(?:(?:(?:the\\s+)?(?:patient|pt|client)['’]?s\\s+|(?:her|his|their|maternal|paternal)\\s+)?(?:${RELATIVE_EN}|${SPOUSE_EN})\\s+(?:(?:is|was|has|had|takes|taking|took|on|currently|uses|using|with|a|an|history|hx|of)\\s+)*|(?:(?:(?:病人|患者)的?|其)?(?:${RELATIVE_ZH}|${SPOUSE_ZH})|(?:病人|患者)的(?:先生|太太))(?:目前|現在|现在|正在|長期|长期|曾|有|在|服用|吃|使用|接受|做|患有)*\\s*)$`, "i");
  const PATIENT_MAY_BE = /^\s*(?:mother|mom|媽媽|妈妈|母親|母亲)/i;   // 產後病歷常用 Mom / 媽媽稱呼病人本人;沒寫「病人的」就要確認
  const RELATIVE = new RegExp(`${RELATIVE_EN}|${RELATIVE_ZH}|family|fhx|家族|家人`, "i");
  const HEREDITARY = new Set(["safety.diabetes", "safety.bleeding_tendency"]);   // 血親有,跟病人不能說無關 → 要確認
  const HELD = /\b(?:held|on hold|holding|paused?|break|holiday)\b|暫停|暂停/i;
  const NOT_STOPPED = /\b(?:not|never|without)\s+stop(?:ped|ping)?\b|(?:沒有?|没有?|未|不)\s*停/i;
  const NOT_STARTED = /(?:\bnot|n't|\bnever)\s+(?:yet\s+)?(?:started|begun|begin|start)\b|\b(?:scheduled|planned|upcoming|will (?:start|begin)|to (?:start|begin)|awaiting)\b|尚未|還沒|还没|未開始|未开始|預定|预定|預計|预计|即將|即将|準備|准备|等待/i;
  const RESOLVED = /\b(?:stopped|discontinued|completed|finished|resolved|ended|quit|removed|no longer|any\s?more)\b|\bd\/c\b|\boff\b(?!\s*(?:and|&)\s*on)|已停|停用|停藥|停药|停了|剛停|刚停|不再|結束|结束|完成|做完|移除|拆除|痊癒|痊愈|緩解|缓解/i;
  const RECENT = /\b(?:today|yesterday|recent(?:ly)?|just|this week|last week|(?:\d+|a|one|two|few)\s+(?:days?|weeks?)(?:\s+ago)?)\b|剛|刚|今天|今日|昨|最近|[這这本上]週|[這这本上]周|\d+\s*[天日週周]/i;
  const HISTORICAL = /\b(?:history of|hx|previous(?:ly)?|prior|past|former(?:ly)?|used to|took|(?:was|were|been) (?:on|taking|using|pregnant)|until|s\/p|status post)\b|\bh\/o\b|曾|過去|过去|以前|病史|懷孕史|妊娠史|產後|产后|[吃用做受服]過(?!敏)|[吃用做受服]过(?!敏)/i;
  const STILL_NOW = /\b(?:currently|still|now|since)\b|目前|正在|仍|至今/i;
  const CURRENT_USE = /\b(?:on|takes?|taking|uses?|using|currently|current|daily|bid|qd|qhs|prn|as needed|weekly|started|since|receiving|undergoing|ongoing|active|still|now)\b|服用|使用|正在|目前|現在|现在|持續|持续|每[天日週周晚]|長期|长期|在?吃|注射|進行|进行|接受|中(?=\s*(?:$|[(（.!。]))/i;
  const ADVISED = /\b(?:consider\w*|avoid\w*|advis\w*|recommend\w*|should|refus\w*|declin\w*|discuss\w*|risk of|if|stop)\b|建議|建议|避免|考慮|考虑|打算|拒絕|拒绝|不要|如果|若|禁忌/i;
  const ALLERGY_AFTER = /^\s*[:：(\[=\-–—]*\s*(?:(?:known|severe|mild|moderate|drug|嚴重|严重|輕微|轻微|中度|藥物|药物|會|会|有)\s*)*(?:aller\w*|過敏|过敏)/i;
  /* 前置寫法(SOL S9-1b):「過敏:A、B」「allergic to A and B」「對 A、B 過敏」「(過敏)A」。同一份清單用逗號、頓號、and 接下去;
   * 分號、句號、換行就結束。清單裡只有藥名(可帶反應)才算過敏;夾了別的話(劑量…)→ 範圍不明,請她逐項確認。 */
  const ALLERGY_LEAD = /^\s*[(\[]?\s*(?:(?:known|drug|medication|藥物|药物|對藥物|有)\s*)*(?:allerg(?:y|ies|ic)|過敏|过敏)\s*(?:史|藥物|药物|反應|反应)?\s*(?:to\b|[)\]]\s*[:：]?|[:：=\-–—])\s*/i;
  const ALLERGY_NONE = /^\s*(?:none|no\b|nkda|nka|nil|n\/a|無|无|沒有|没有|否認|否认|[-—]+)/i;
  const REACTION_ONLY = /^(?:[\s():：.–-]|mild|moderate|severe|hives|rash|urticaria|anaphylaxis|swelling|to it|hit|蕁麻疹|荨麻疹|起疹子?|皮疹|紅疹|休克)*$/i;

  const POSITIVE_TEST = /^(?:hcg|驗孕)/i;

  /** 這一句提到哪些安全項目:藥名走共用辨識,其他照 SAFETY_ALIASES。 */
  function mentionsIn(clause) {
    const out = [];
    for (const d of findDrugMentions(clause)) for (const cls of d.classes) for (const id of d.drugIds.length ? d.drugIds : [""]) out.push({ token: "safety." + cls, index: d.index, word: d.word, term: d.term, kind: d.kind, drugId: id });
    for (const a of SAFETY_ALIASES) for (const re of a.res) for (const m of clause.matchAll(new RegExp(re.source, "gi"))) out.push({ token: a.token, index: m.index, word: m[0] });
    return out;
  }

  /* 「no diabetes or hypertension」「no chemo or radiation」:or 兩邊都是認得的名詞,「no」才管到兩邊。不認得的字(regularly…)一律不算。 */
  const PLAIN_NOUN = /^\s*(?:hypertension|htn|high blood pressure|heart disease|cancer|stroke|seizures?|asthma|icd|defibrillator|surgery)\s*[.!]?\s*$/i;
  const isNoun = (t) => PLAIN_NOUN.test(t) || mentionsIn(t).some((x) => !t.slice(0, x.index).trim() && TAIL_OK.test(t.slice(x.index + x.word.length)));
  function negatedList(before, after) {
    const head = before.match(NEG_START), left = head && before.slice(head[0].length).match(/^(.+?)\s+n?or\s+$/i), right = after.match(/^\s+n?or\s+(.+)$/i);
    if (right && !isNoun(right[1])) return false;
    return left ? isNoun(left[1]) && (!!right || TAIL_OK.test(after)) : !!right && NEG_FULL.test(before);
  }

  /** 這個藥名落在哪一種過敏寫法裡。回 null = 不是前置/清單寫法,交給 matchState 其他規則。 */
  function allergyScope(clauses, i, m) {
    const same = (j) => j > 0 && !clauses.strong?.[j], bare = (c, x) => !c.slice(0, x.index).trim() && REACTION_ONLY.test(c.slice(x.index + x.word.length));
    const clause = clauses[i], after = clause.slice(m.index + m.word.length);
    let start = i; while (same(start)) start--;
    let end = i; while (same(end + 1) && end + 1 < clauses.length) end++;
    // ① 前置:往回找同一份清單的開頭
    for (let j = i; j >= start; j--) {
      const lead = clauses[j].match(ALLERGY_LEAD);
      if (!lead) continue;
      const body = clauses[j].slice(lead[0].length);
      if (ALLERGY_NONE.test(body)) return null;                                   // 「過敏:無、阿斯匹靈每日」
      if (j === i && m.index < lead[0].length) return null;
      const between = clauses.slice(j + 1, i).join(" ");
      const own = j === i ? body.slice(0, m.index - lead[0].length) : clause.slice(0, m.index);
      // 清單中途改講用藥(「過敏:阿斯匹靈、目前服用 warfarin」)→ 後面的藥照用藥規則
      if (j < i && CURRENT_USE.test(between + " " + clause)) return null;
      if (/\.\s/.test(between + own) || CURRENT_USE.test(own)) return null;         // 已經換一句了(Allergic to aspirin. Takes warfarin daily.)
      const tail = [after.split(/(?<=\.)\s+/).filter((x, k) => !k || !mentionsIn(x).length).join(" "), ...clauses.slice(i + 1).filter((c) => c.trim() && !mentionsIn(c).length)].join(" ");
      if (CURRENT_USE.test(tail)) return { state: "unknown", reason: "allergy_but_in_use", allergy: true };
      const lonely = j === i ? !own.trim() || /^[^\d]*$/.test(own) && !NEG_ANY.test(own) : !own.trim();
      return lonely && REACTION_ONLY.test(after.split(/\.\s+/)[0]) ? { state: "allergy", reason: "allergy_only", allergy: true } : { state: "unknown", reason: "allergy_scope_unclear", allergy: true };
    }
    if (ALLERGY_AFTER.test(after) || (/[對对]\s*$/.test(clause.slice(0, m.index)) && /過敏|过敏/.test(after))) return null;   // 自己後面就寫了過敏 → 後置規則
    // ② 「對 A、B 過敏」:清單的頭有「對」、尾有「過敏」
    if (bare(clause, m) || /^\s*[對对]\s*$/.test(clause.slice(0, m.index))) {
      for (let j = i + 1; j <= end; j++) {
        const x = mentionsIn(clauses[j])[0];
        if (!x || clauses[j].slice(0, x.index).trim()) break;
        const t = clauses[j].slice(x.index + x.word.length);
        if (ALLERGY_AFTER.test(t)) return /^\s*[對对]/.test(clauses.slice(start, i + 1).find((c) => c.trim()) || "") ? { state: "allergy", reason: "allergy_only", allergy: true } : { state: "unknown", reason: "allergy_scope_unclear", allergy: true };
        if (t.trim()) break;
      }
      // ③ 「阿斯匹靈過敏、warfarin」:不知道過敏管不管到後面
      if (i > start && bare(clause, m) && mentionsIn(clauses[i - 1]).some((x) => ALLERGY_AFTER.test(clauses[i - 1].slice(x.index + x.word.length)) && !NEG_ANY.test(clauses[i - 1]))) return { state: "unknown", reason: "allergy_scope_unclear", allergy: true };
    }
    // ④ 同一句有「過敏」但寫法對不上,又沒寫在用 → 不當成單純的用藥
    if (/過敏|过敏|allerg/i.test(clause) && !CURRENT_USE.test(clause) && !NEG_ANY.test(clause) && !/\b(?:allergic|allergy|allergies)\s+to\s+$/i.test(clause.slice(0, m.index)) && !/[對对]\s*$/.test(clause.slice(0, m.index))) return { state: "unknown", reason: "allergy_scope_unclear", allergy: true };
    return null;
  }

  function matchState(clauses, i, m) {
    const token = m.token, clause = clauses[i], before = clause.slice(0, m.index), word = m.word;
    const after = clause.slice(m.index + word.length).replace(/^(?:[a-z]+|血?[劑剂藥药]物?)/i, "");
    const others = clauses.filter((c, j) => j !== i && c.trim() && mentionsIn(c).every((x) => POSITIVE_TEST.test(x.word)));   // 驗孕陽性不是另一個項目,是反證
    const S = (state, reason, extra) => ({ state, reason, ...extra });
    // 同字不同義、合起來是別的詞
    if (/^radiat/i.test(word) && /^radiat(?:ing|es)\b/i.test(clause.slice(m.index))) return S("unrelated", "pain_radiation");
    if (word === "電療" || (/^radiat/i.test(word) && /pain|ache|numb|tingl|exposure|痛|麻/i.test(clause))) return S("unknown", "ambiguous_term");
    if ((/^妊娠$/.test(word) && /^(?:期)?(?:糖尿病|高血壓|高血压)/.test(after)) || (/^pregnan/i.test(word) && /^[\s-]*induced/i.test(after)) || (/^diabet/i.test(word) && (/insipidus/i.test(after) || /gestational\s*$/i.test(before))) || (/^anti/i.test(word) && /lupus\s*$/i.test(before))) return S("unknown", "compound_term");
    if (POSITIVE_TEST.test(word)) return S("suspected", "positive_test");
    if (NOT_ASSESSED.test(clause)) return S("not_assessed", "not_assessed");
    if (UNKNOWN.test(clause)) return S("unknown", "stated_unknown");
    if (SUSPECTED.test(clause)) return S("suspected", "stated_uncertain");
    // 誰的事
    if (OTHER_PERSON.test(clause)) {
      if (HEREDITARY.has(token) && RELATIVE.test(clause)) return S("other_person", "family_history");
      return OTHER_FULL.test(before) && !PATIENT_MAY_BE.test(before) && TAIL_OK.test(after.replace(/^\s*中/, "")) && !others.length ? S("other_person", "about_someone_else") : S("other_person", "subject_unclear");
    }
    // 過敏:另外列一條,不等於在吃
    const scope = DRUG_TOKENS.has(token) ? allergyScope(clauses, i, m) : null;
    if (scope && scope.state) return S(scope.state, scope.reason, scope.allergy ? { allergy: true } : {});
    const al = after.match(ALLERGY_AFTER), alBefore = /\b(?:allergic|allergy|allergies)\s+to\s+$/i.test(before) || (/[對对]\s*$/.test(before) && /過敏|过敏/.test(after));
    if (al || alBefore) {
      if (NEG_ANY.test(before) || /不(?:會|会)?\s*[對对]\s*$/.test(before)) return S("unknown", "allergy_negated");   // 「沒有 aspirin 過敏」沒說有沒有在吃
      // 句點後面如果在講另一個藥(Allergic to aspirin. Takes warfarin daily.),那句話不是在說這個藥
      const rest = (al ? after.slice(al[0].length) : after.replace(/過敏|过敏/, "")).split(/(?<=\.)\s+/).filter((x, k) => !k || !mentionsIn(x).length).join(" ");
      if (REACTION_ONLY.test(rest) && others.every((c) => REACTION_ONLY.test(c))) return S("allergy", "allergy_only", { allergy: true });
      return S("unknown", CURRENT_USE.test([rest, ...others].join(" ")) ? "allergy_but_in_use" : "allergy_with_other_text", { allergy: true });
    }
    // 停了、還沒開始、暫停
    if (NOT_STOPPED.test(clause)) return S("present", "not_stopped");
    if (HELD.test(clause)) return S("unknown", "temporarily_held");
    if (ONCOLOGY.has(token) && NOT_STARTED.test(clause)) return S("unknown", "not_started");
    if (RESOLVED.test(clause)) return RECENT.test(clause) && DRUG_TOKENS.has(token) ? S("recently_discontinued", "stated_recently_stopped") : S("resolved", "stated_resolved");
    // 否定:整句看得懂才算
    if ((NEG_FULL.test(before) && TAIL_OK.test(after)) || negatedList(before, after) || (SUBJ_ONLY.test(before) && NEG_AFTER.test(after))) {
      // 「no bleeding」只說現在沒流血,不是沒有出血傾向;「無懷孕史」「no known pregnancy」不是現在沒懷孕
      if (token === "safety.bleeding_tendency" && !/tendenc|disorder|history|hx|傾向|倾向|易出血|史/i.test(clause)) return S("unknown", "negation_about_something_else");
      if (token === "safety.pregnancy" && /history|hx|known|史|已知/i.test(clause)) return S("unknown", "negation_about_something_else");
      return others.length ? S("unknown", "negation_with_other_text") : S("absent", "stated_absent");
    }
    if (NEG_ANY.test(before)) return S("unknown", RECENT.test(after) ? "negation_recent_only" : "negation_not_understood");
    if (HISTORICAL.test(clause) && !STILL_NOW.test(clause)) return S("historical", "stated_past");
    if (!before.trim() && clauses.slice(0, i).some((c) => NEG_START.test(c))) return S("unknown", "negation_scope_unclear");   // 「無高血壓、糖尿病」
    // 沒有否定,也不一定就是「有」
    if (/\bnegative\b|陰性|阴性/i.test(clause)) return S("unknown", "negative_result");
    if (ADVISED.test(clause)) return S("unknown", "planned_or_advised");
    if (token === "safety.pregnancy" && /\b(?:trying|hoping|plan\w*|wants?|prevent\w*|after|post)\b|備孕|备孕|試孕|试孕|想懷孕|避孕|計畫|计划/i.test(clause)) return S("unknown", "not_about_now");
    if (token === "safety.diabetes" && /\bpre-?\s?diabet|borderline|前期/i.test(clause)) return S("unknown", "borderline");
    if (m.kind === "umbrella") return S("present", "class_unconfirmed");
    if (token === "safety.bleeding_tendency" && /^bleeding$/i.test(word) && !/tendenc|disorder|easil|傾向|易/i.test(clause)) return S("present", "symptom_not_tendency");
    // 藥名、療程名稱只是出現,不等於正在用
    if ((DRUG_TOKENS.has(token) || ONCOLOGY.has(token) || /suppressant|抑制[劑剂]/i.test(clause)) && !CURRENT_USE.test(clause)) return S("present", "mention_only");
    return S("present", "stated");
  }

  /* 表單提示字教過的舊寫法 → 標準 token。只收提示字裡真的出現過的兩個,不憑空加。 */
  const TOKEN_ALIASES = { "safety.anticoagulant_use": ["safety.anticoagulant", "present"], "safety.possible_pregnancy": ["safety.pregnancy", "suspected"] };
  /* 契約 §4 收下、但還沒有建議規則的 token。認得它們,才不會被文字比對誤接到別的項目(active_heavy_bleeding ≠ bleeding_tendency)。 */
  const CONTRACT_TOKENS = ["safety.active_heavy_bleeding", "safety.post_exertional_malaise", "safety.hormone_sensitive_malignancy", "safety.potassium_restriction_ordered"];
  const PRESENT_BUT_REVIEW = new Set(["mention_only", "class_unconfirmed", "symptom_not_tendency", "status_vs_stop_date", "listed_as_current"]);
  function levelOf(r) {
    if (r.state === "absent" || r.state === "allergy" || r.state === "unrelated") return "L0";
    if (r.state === "other_person") return r.reason === "about_someone_else" ? "L0" : "L2";
    return r.state === "present" && !PRESENT_BUT_REVIEW.has(r.reason) ? "L1" : "L2";
  }

  /** 每一條輸入怎麼判的,給醫師端與測試看。**每條輸入至少回一列**:對不上任何項目的是 token:null / reason:"no_engine_rule",不准默默消失。 */
  function explainSafetyFlags(rawFlags) {
    const rows = [];
    const add = (raw, token, state, reason, extra) => { const r = { raw, token, state, reason, confirmed: false, ...extra }; r.level = token ? levelOf(r) : null; rows.push(r); };
    const readText = (raw, text, forbidSilent) => {
      const pieces = text.normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/[’‘]/g, "'").split(/([,，;；。、\n]|\band\b)/i);
      const clauses = pieces.filter((_, k) => k % 2 === 0);
      clauses.strong = clauses.map((_, k) => k > 0 && /[;；。\n]/.test(pieces[2 * k - 1]));   // 分號、句號、換行 = 換一件事
      let n = 0;
      clauses.forEach((clause, i) => {
        for (const m of mentionsIn(clause)) {
          let r = matchState(clauses, i, m);
          if (forbidSilent && levelOf(r) === "L0") r = { state: "unknown", reason: "unrecognized_token", allergy: r.allergy };
          add(raw, m.token, r.state, r.reason, { term: m.term || "", kind: m.kind || "", drugId: m.drugId || "", ...(r.allergy ? { allergy: true } : {}) }); n++;
        }
      });
      return n;
    };
    for (const raw of rawFlags || []) {
      const s = String(raw || "").trim();
      if (!s) continue;
      const parts = /^safety\./i.test(s) ? s.split(/[\s,，、]+(?=safety\.)/i) : [s];
      for (const p of parts) {
        const t = p.trim().replace(/[,，、]+$/, "").toLowerCase();
        if (!/^safety\./.test(t)) {
          // 選單的「審核提示」id(pregnancy_review):提醒去查,不是說病人有
          const prompt = /^[a-z_]+_(?:review|caution)$/.test(t), before = rows.length;
          if (!readText(s, prompt ? t.replace(/_/g, " ") : p, false)) add(s, null, "unknown", "no_engine_rule");
          else if (prompt) for (const r of rows.slice(before)) { r.state = "unknown"; r.reason = "review_prompt"; r.level = "L2"; }
        } else if (SAFETY_ALIASES.some((a) => a.token === t) || CONTRACT_TOKENS.includes(t)) add(s, t, "present", "canonical_token", { kind: DRUG_TOKENS.has(t) ? "class" : "" });
        else if (Object.prototype.hasOwnProperty.call(TOKEN_ALIASES, t)) add(s, TOKEN_ALIASES[t][0], TOKEN_ALIASES[t][1], "legacy_token", { kind: DRUG_TOKENS.has(TOKEN_ALIASES[t][0]) ? "class" : "" });
        else { add(s, t, "unknown", "unrecognized_token"); readText(s, t.slice(7).replace(/_/g, " "), true); }   // 自創或退役 token:永遠不能解除提醒
      }
    }
    return rows;
  }

  /* 用藥帳 / 本次 SOAP 西藥 → 跟旗標同一種列(SOL Q4)。先看藥物 id 的類別,沒有 id 才看名稱。 */
  function medicationRows(kase, note, drugs) {
    const rows = [];
    const push = (source, raw, hit, state, reason, extra) => {
      for (const cls of hit.classes) for (const id of hit.drugIds.length ? hit.drugIds : [""]) {
        const r = { source, raw, token: "safety." + cls, state, reason, confirmed: false, term: hit.term, kind: hit.kind, drugId: id, ...extra };
        r.level = levelOf(r); rows.push(r);
      }
    };
    for (const e of kase.agentExposures || []) {
      const status = String(e.status || "").trim().toLowerCase(), name = String(e.nameText || ""), byId = drugById(e.agentId, drugs);
      const raw = [name.trim() || (byId ? drugLabel(byId.drugIds[0], drugs) : ""), e.doseText, e.frequencyText].filter(Boolean).join(" "), hits = byId ? [byId] : findDrugMentions(name.normalize("NFKC"));
      const extra = { ...(!name.trim() && byId ? { fromCard: true } : {}), exposureId: e.id || "", status, stopApprox: e.stopApprox || "" };
      for (const h of hits) {
        if (!byId && e.agentId) push("ledger", raw, h, "unknown", "id_name_mismatch", extra);            // 連到別的藥,名稱卻寫抗凝血藥
        else if (h.kind === "umbrella") push("ledger", raw, h, "present", "class_unconfirmed", extra);
        else if ((status === "current" || status === "prn") && e.stopApprox) push("ledger", raw, h, "present", "status_vs_stop_date", { ...extra, contradicts: true });
        else if (status === "current" || status === "prn") push("ledger", raw, h, "present", status === "prn" ? "ledger_prn" : "ledger_current", { ...extra, ...(status === "prn" ? { prn: true } : {}) });
        else if (/^(?:stopped|past|discontinued)$/.test(status)) push("ledger", raw, h, "discontinued", "ledger_stopped", extra);
        else push("ledger", raw, h, "unknown", "ledger_status_unknown", extra);
      }
    }
    for (const id of new Set(note.medicationLinks || [])) { const h = drugById(id, drugs); if (h) push("visit_medication", h.term, h, "present", "visit_medication", {}); }
    return rows;
  }

  /* 病例「目前用藥」文字欄與本次 SOAP「西藥(本次變動)」文字格(Ting 2026-12-28:結帳也要讀)。一行一條,跟旗標同一套判讀(否定、過敏、已停、別人的)。
   * 只收用藥與治療類:這欄常寫用藥原因(for heavy bleeding、避孕),拿去判懷孕或出血傾向會誤報。
   * 只有藥名、沒寫每天或服用中的 → 列「確認」:欄名是目前用藥,但文字沒有日期。沒認出來的行不列「沒有規則」,不然每種藥都會出現。 */
  const MED_TEXT_TOKENS = new Set([...DRUG_TOKENS, ...ONCOLOGY, "safety.immunosuppressed"]);
  function medTextRows(text, mentionReason) {
    const lines = String(text || "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    return explainSafetyFlags(lines).filter((r) => MED_TEXT_TOKENS.has(r.token))
      .map((r) => (r.reason === "mention_only" ? { ...r, reason: mentionReason } : r));
  }

  /* 契約 §4 第 3 點:懷孕、大量出血的「沒有」只在當次就診有效。病例層的旗標沒有日期,所以病例層寫的「not pregnant」
   * 不能一直算數;這次就診(note)也寫了沒有,才算沒有。 */
  const PER_VISIT_TOKENS = new Set(["safety.pregnancy", "safety.active_heavy_bleeding"]);
  const NO_MEDS = /^(?:無|无|沒有|没有|否認|否认|none|no (?:known |current )?(?:meds?|medications?|medicines?)|denies(?: any)? (?:meds?|medications?)|nil|n\/a|[-—]+)(?:用藥|用药|服藥|服药)?[\s。.]*$/i;
  const PAST_STATES = new Set(["historical", "resolved", "recently_discontinued", "discontinued"]);

  /** 把所有來源合成一份判讀(醫師端用,現算、不存檔)。同一個藥只有一項,來源全部留著。
   *  items[]: { key, tokens, label, drugId, level, status, conflict, prn, phase, evidence[] }
   *  offer = 建議照常列出;toConfirm = 只列出、不預設勾(腫瘤治療狀態不明、用藥帳不是使用中)。 */
  function assessSafety({ kase, note, drugs, texts } = {}) {
    kase = kase || {}; note = note || {};
    const tag = (rows, source) => rows.map((r) => ({ ...r, source }));
    const visit = tag(explainSafetyFlags(note.safetyFlagLinks), "visit_flag"), base = tag(explainSafetyFlags(kase.safetyFlags), "case_flag");
    const absentNow = new Set(visit.filter((r) => r.state === "absent").map((r) => r.token));
    for (const r of base) if (r.state === "absent" && PER_VISIT_TOKENS.has(r.token) && !absentNow.has(r.token)) Object.assign(r, { state: "unknown", reason: "absence_expired", level: "L2" });
    const allergyRows = tag(explainSafetyFlags(String(kase.allergies || "").split(/[;；\n]/)), "allergies").filter((r) => r.drugId || r.kind);
    const all = [...visit, ...base, ...medicationRows(kase, note, drugs), ...tag(medTextRows(kase.currentMeds, "listed_as_current"), "current_meds"), ...tag(medTextRows(note.westernMeds, "mention_only"), "visit_meds_text"),
      ...(texts || []).flatMap(([source, t]) => tag(medTextRows(t, "mention_only").filter((r) => DRUG_TOKENS.has(r.token)), source))];   // 診前單多給的欄位(現病史…),只認抗凝血/抗血小板藥
    /* 空白不等於沒有用藥;沒認出來的藥名也不准靜默略過(S9-3)。 */
    const medLines = [kase.currentMeds, note.westernMeds].flatMap((t) => String(t || "").split(/\r?\n|[;；]/)).map((x) => x.trim()).filter((x) => x && !NO_MEDS.test(x));
    const medsMissing = !(kase.agentExposures || []).length && !(note.medicationLinks || []).length && !String(kase.currentMeds || "").trim() && !String(note.westernMeds || "").trim();
    const medsUnread = [...new Set(medLines.filter((x) => !findDrugMentions(x.normalize("NFKC")).length))];

    // 過敏:獨立一條線。過敏欄裡的藥名就算沒寫「過敏」兩個字也算;看得懂的「沒有」才不算
    const allergies = new Map();
    const nameOf = (r) => (r.drugId ? drugLabel(r.drugId, drugs) : r.term || r.raw);
    for (const r of [...all.filter((x) => x.allergy), ...allergyRows.filter((x) => x.allergy || (x.state !== "absent" && x.reason !== "allergy_negated" && x.reason !== "about_someone_else"))]) {
      const key = r.drugId || r.term, a = allergies.get(key) || { key, drugId: r.drugId, label: nameOf(r), evidence: [] };
      if (!a.evidence.some((x) => x.source === r.source && x.raw === r.raw)) a.evidence.push(r);
      allergies.set(key, a);
    }
    for (const r of allergyRows) if (r.reason === "allergy_but_in_use") all.push(r);

    // 同一個藥(或同一個項目)合成一項
    const map = new Map();
    for (const r of all) {
      if (!r.token || r.state === "allergy") continue;
      const isDrug = DRUG_TOKENS.has(r.token), someoneElse = r.reason === "about_someone_else" ? "other:" : "";   // 別人的事自成一項,不併進病人的來源
      const key = someoneElse + (!isDrug ? r.token : r.drugId || (r.kind === "umbrella" ? "umbrella" : r.kind === "drug" ? "term:" + r.term : r.token));
      const it = map.get(key) || { key, tokens: [], drugId: r.drugId || "", kind: isDrug ? r.kind || "class" : "", label: isDrug && r.kind === "drug" ? nameOf(r) : "", evidence: [] };
      if (!it.tokens.includes(r.token)) it.tokens.push(r.token);
      if (!it.evidence.some((x) => x.source === r.source && x.raw === r.raw && x.reason === r.reason && x.exposureId === r.exposureId)) it.evidence.push(r);
      map.set(key, it);
    }
    const items = [...map.values()];
    // 「沒有」涵蓋哪些項目:同一個藥、同一類,或 blood thinner 這種總稱
    const denies = (r, it) => (r.state === "absent" || r.reason === "absence_expired") && (DRUG_TOKENS.has(r.token) ? it.kind && (r.drugId ? r.drugId === it.drugId : r.kind === "drug" ? it.key === "term:" + r.term : r.kind === "umbrella" ? true : it.tokens.includes(r.token)) : it.key === r.token);
    for (const it of items) {
      const yes = it.evidence.filter((r) => r.level === "L1"), review = it.evidence.filter((r) => r.level === "L2");
      const no = all.filter((r) => denies(r, it)), past = it.evidence.filter((r) => PAST_STATES.has(r.state));
      const inUse = yes.length || it.evidence.some((r) => r.contradicts || r.reason === "allergy_but_in_use");
      it.conflict = !!(inUse && (no.length || past.length || it.evidence.some((r) => r.contradicts || r.reason === "allergy_but_in_use")));
      if (it.conflict) for (const r of no) if (!it.evidence.includes(r)) it.evidence.push(r);
      it.level = it.conflict ? "L2" : yes.length ? "L1" : review.length ? "L2" : "L0";
      it.status = (yes[0] || review.find((r) => !PAST_STATES.has(r.state)) || review[0] || it.evidence[0]);
      it.why = it.conflict ? "" : it.status.reason; it.status = it.conflict ? "conflict" : it.status.state;
      it.prn = yes.length > 0 && yes.every((r) => r.prn);
      if (ONCOLOGY.has(it.key)) it.phase = it.level === "L0" ? "none" : it.level === "L1" ? "active" : it.conflict ? "uncertain"
        : review.every((r) => PAST_STATES.has(r.state)) ? "post_treatment" : review.every((r) => r.reason === "not_started" || PAST_STATES.has(r.state)) ? "not_started" : "uncertain";
    }
    for (const a of allergies.values()) a.inUse = items.some((it) => it.level !== "L0" && (a.drugId ? it.drugId === a.drugId : it.key === "term:" + a.key || (!a.drugId && it.evidence.some((r) => r.term && r.term === a.key))) && it.evidence.some((r) => r.level === "L1" || r.reason === "allergy_but_in_use" || r.reason === "listed_as_current" || (r.source === "visit_meds_text" && r.reason === "mention_only")));

    const offer = new Set(), toConfirm = new Set();
    for (const it of items) if (it.level !== "L0") for (const t of it.tokens) {
      if (ONCOLOGY.has(t)) { if (it.level === "L1") offer.add(t); else if (it.phase === "uncertain") toConfirm.add(t); }
      else if (it.level === "L1" || it.conflict || it.evidence.some((r) => r.level === "L2" && r.source !== "ledger")) offer.add(t);
      else toConfirm.add(t);
    }
    for (const t of offer) toConfirm.delete(t);
    return { items, medsMissing, medsUnread, allergies: [...allergies.values()], unresolved: all.filter((r) => !r.token || r.reason === "unrecognized_token" && !SAFETY_ALIASES.some((a) => a.token === r.token)), offer, toConfirm };
  }
  function normalizeSafetyFlags(rawFlags) { return assessSafety({ note: { safetyFlagLinks: rawFlags } }).offer; }

  /* ---- 醫師端文字(只在結帳畫面,不進 snapshot、不進病人文件)--------------
   * 只說「病歷寫了什麼、要確認什麼」。不寫停藥、改藥、劑量或能不能治療。 */
  const TOKEN_ZH = { "safety.anticoagulant": "抗凝血藥", "safety.antiplatelet": "抗血小板藥", "safety.active_chemotherapy": "化療", "safety.active_radiation": "放療", "safety.immunosuppressed": "免疫抑制", "safety.pregnancy": "懷孕", "safety.bleeding_tendency": "出血傾向", "safety.pacemaker": "心律調節器", "safety.diabetes": "糖尿病", "safety.active_heavy_bleeding": "大量出血", "safety.post_exertional_malaise": "活動後不適", "safety.hormone_sensitive_malignancy": "荷爾蒙敏感腫瘤", "safety.potassium_restriction_ordered": "限鉀醫囑" };
  const SOURCE_ZH = { visit_flag: "本次安全旗標", case_flag: "病例安全旗標", ledger: "用藥帳", visit_medication: "本次 SOAP 西藥", current_meds: "目前用藥欄", visit_meds_text: "本次 SOAP 西藥文字", allergies: "過敏欄" };
  const REASON_ZH = {
    stated: "寫明有", not_stopped: "寫明沒有停", canonical_token: "標準旗標", legacy_token: "標準旗標(舊寫法)", ledger_current: "使用中", ledger_prn: "需要時才用", visit_medication: "這次有勾選",
    mention_only: "只有名稱,沒寫是不是正在用", listed_as_current: "列在目前用藥,沒有日期", class_unconfirmed: "只寫總稱,不知道是哪一類、哪個藥", symptom_not_tendency: "寫的是出血,不是出血傾向", status_vs_stop_date: "狀態寫使用中,卻有停用日期",
    stated_uncertain: "寫法不確定", positive_test: "驗孕寫陽性", stated_unknown: "寫明不清楚", not_assessed: "還沒問或還沒查", absence_expired: "病例層寫沒有,但沒有日期;這次還沒確認",
    stated_past: "過去有", stated_resolved: "已停或已結束", stated_recently_stopped: "最近才停", ledger_stopped: "已停用", ledger_status_unknown: "狀態沒填或不明", temporarily_held: "暫停中", not_started: "還沒開始",
    id_name_mismatch: "連結的藥和名稱對不上", family_history: "家人的病史", subject_unclear: "不確定說的是病人還是別人", about_someone_else: "是別人的,不是病人",
    ambiguous_term: "一個詞有兩種意思", compound_term: "合起來是另一個名詞", negative_result: "寫了陰性,沒說清楚", planned_or_advised: "像是建議或打算,不是正在用", not_about_now: "說的不是現在", borderline: "臨界或前期", review_prompt: "選單的審核提示",
    allergy_only: "過敏", allergy_scope_unclear: "過敏紀錄涉及的藥物不明確", allergy_negated: "此紀錄否認對該藥過敏,但未確認用藥狀態", allergy_but_in_use: "寫過敏,又寫在用", allergy_with_other_text: "過敏後面還有看不懂的話",
    negation_with_other_text: "寫沒有,但旁邊還有別的話", negation_not_understood: "否定句看不懂", negation_recent_only: "只說最近沒有", negation_scope_unclear: "不確定「沒有」管到哪裡", negation_about_something_else: "「沒有」說的是別件事",
    stated_absent: "寫明沒有", unrecognized_token: "不認得的旗標代碼", no_engine_rule: "沒有對應的提醒規則", pain_radiation: "疼痛放射,不是放療"
  };
  const PHASE_ZH = { active: "正在接受治療", post_treatment: "已結束或曾接受,不是治療中。血球數、感染、出血等治療後影響是否需要追蹤,請確認;病歷沒有寫病人有這些問題", not_started: "還沒開始,不是治療中。請確認是否已安排", uncertain: "治療狀態不明,請確認是進行中、已結束還是還沒開始" };
  // 英文模式用(Ting 2026-12-29)。只翻介面的話;病歷原文照引,不翻。每個代碼都要有,test-c8-rc-integration.js 會查。
  const TOKEN_EN = { "safety.anticoagulant": "anticoagulant", "safety.antiplatelet": "antiplatelet", "safety.active_chemotherapy": "Chemotherapy", "safety.active_radiation": "Radiation therapy", "safety.immunosuppressed": "Immunosuppression", "safety.pregnancy": "Pregnancy", "safety.bleeding_tendency": "Bleeding tendency", "safety.pacemaker": "Pacemaker", "safety.diabetes": "Diabetes", "safety.active_heavy_bleeding": "Heavy bleeding", "safety.post_exertional_malaise": "Post-exertional malaise", "safety.hormone_sensitive_malignancy": "Hormone-sensitive cancer", "safety.potassium_restriction_ordered": "Potassium restriction order" };
  const SOURCE_EN = { visit_flag: "Safety flag (this visit)", case_flag: "Safety flag (case)", ledger: "Medication ledger", visit_medication: "Western medicine card (this visit's SOAP)", current_meds: "Current medications field", visit_meds_text: "Western medicine text (this visit's SOAP)", allergies: "Allergies field" };
  const REASON_EN = {
    stated: "recorded as present", not_stopped: "recorded as not stopped", canonical_token: "standard flag", legacy_token: "standard flag (older form)", ledger_current: "in use", ledger_prn: "as needed", visit_medication: "selected this visit",
    mention_only: "name only; does not say whether it is in use", listed_as_current: "listed under current medications, with no date", class_unconfirmed: "general term only; type and drug not known", symptom_not_tendency: "describes bleeding, not a bleeding tendency", status_vs_stop_date: "marked in use but has a stop date",
    stated_uncertain: "worded as uncertain", positive_test: "positive pregnancy test recorded", stated_unknown: "recorded as unknown", not_assessed: "not asked or not checked yet", absence_expired: "case record says no, but with no date; not confirmed this visit",
    stated_past: "past history", stated_resolved: "stopped or ended", stated_recently_stopped: "stopped recently", ledger_stopped: "stopped", ledger_status_unknown: "status blank or unclear", temporarily_held: "on hold", not_started: "not started yet",
    id_name_mismatch: "the linked drug does not match the name", family_history: "family history", subject_unclear: "unclear whether this is about the patient or someone else", about_someone_else: "about someone else, not the patient",
    ambiguous_term: "the term has two meanings", compound_term: "part of a different term", negative_result: "recorded as negative, but unclear", planned_or_advised: "looks like advice or a plan, not current use", not_about_now: "not about the present", borderline: "borderline or early stage", review_prompt: "review prompt from the menu",
    allergy_only: "allergy", allergy_scope_unclear: "the medications covered by this allergy record are unclear", allergy_negated: "this record denies an allergy to this medication but does not establish current use", allergy_but_in_use: "recorded as an allergy and also as in use", allergy_with_other_text: "other text after the allergy could not be read",
    negation_with_other_text: "recorded as no, but with other text beside it", negation_not_understood: "the negative wording could not be read", negation_recent_only: "says no only for the recent period", negation_scope_unclear: "unclear what the “no” applies to", negation_about_something_else: "the “no” is about something else",
    stated_absent: "recorded as absent", unrecognized_token: "unrecognized flag code", no_engine_rule: "no matching reminder rule", pain_radiation: "radiating pain, not radiation therapy"
  };
  const PHASE_EN = { active: "treatment under way", post_treatment: "treatment ended or was given in the past; not in active treatment. Please confirm whether later effects such as blood counts, infection or bleeding need follow-up. The record does not say the patient has these problems", not_started: "not started; not in active treatment. Please confirm whether it is scheduled", uncertain: "treatment status unclear. Please confirm whether it is under way, finished or not started" };
  const arr = (v) => (Array.isArray(v) ? v : []);
  const ASK_LAST_DOSE = new Set(["ledger_stopped", "stated_past", "stated_resolved", "stated_recently_stopped", "temporarily_held"]);
  function describeSafetyEn(a) {
    const drug = (label) => String(label || "").replace(/^([^\u3400-\u9fff]*[A-Za-z][^\u3400-\u9fff]*?)\s*[\u3400-\u9fff].*$/, "$1");   // 藥物庫的名稱是「英文 中文」;只有中文名時照留
    const src = (r) => `${SOURCE_EN[r.source] || r.source} “${r.fromCard ? r.raw.replace(drugNameHan, "") : r.raw}”: ${REASON_EN[r.reason] || r.reason}${r.source === "ledger" && r.state === "discontinued" ? ` (stopped: ${r.stopApprox || "date not entered"})` : ""}`;
    const drugNameHan = /\s*[\u3400-\u9fff]+/;   // fromCard:帳上只連藥卡、沒打字,原文那格是系統帶出的「英文 中文」藥名,只去掉中文名,用量照留
    const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const title = (it) => { const cls = it.tokens.map((t) => TOKEN_EN[t] || t).join(" or "); return it.label ? `${drug(it.label)} (${cls})` : upper(cls); };
    const line = (it, tone, lead) => ({ tone, text: `${title(it)}: ${lead}`, sources: it.evidence.map(src) });
    const out = [], known = a.items.filter((it) => it.tokens.some((t) => TOKEN_EN[t]));
    for (const x of a.allergies.filter((y) => y.inUse)) out.push({ tone: "conflict", text: `${drug(x.label)}: Important safety alert: Both allergy and current-use records exist for the same medication. Verify as a priority before making treatment decisions.`, sources: x.evidence.map((r) => `${SOURCE_EN[r.source] || r.source} “${r.raw}”`) });
    for (const it of known.filter((x) => x.conflict)) out.push(line(it, "conflict", "the record is inconsistent; please confirm"));
    for (const it of known.filter((x) => x.level === "L1")) out.push(line(it, "active", it.phase ? PHASE_EN.active : it.kind ? (it.prn ? "used as needed (PRN). Verify current medication status and the time of the last dose" : "in use") : "present"));
    for (const it of known.filter((x) => x.level === "L2" && !x.conflict)) out.push(line(it, "review", it.phase ? PHASE_EN[it.phase] : it.kind && ASK_LAST_DOSE.has(it.why) ? `${REASON_EN[it.why]}. Verify current medication status and the time of the last dose` : `${REASON_EN[it.why] || "unclear wording"}; please confirm`));
    for (const x of a.allergies.filter((y) => !y.inUse)) out.push({ tone: "allergy", text: `${drug(x.label)}: Allergy documented; current use not confirmed.`, sources: x.evidence.map((r) => `${SOURCE_EN[r.source]} “${r.raw}”`) });
    if (a.medsMissing) out.push({ tone: "meds", text: "Medication information is missing; please verify.", sources: ["Medication ledger, current medications and Western medicine fields are all blank"] });
    if (arr(a.medsUnread).length) out.push({ tone: "meds", text: "Unrecognized or unlinked medication records require verification.", sources: a.medsUnread.map((x) => `“${x}”`) });
    if (a.unresolved.length) out.push({ tone: "unresolved", text: "No matching rule, so no reminder will be produced", sources: [...new Set(a.unresolved.map((r) => `${SOURCE_EN[r.source] || ""} “${r.raw}”`))] });
    const inConflict = new Set(known.filter((x) => x.conflict).flatMap((x) => x.evidence));
    for (const it of known.filter((x) => x.level === "L0" && !x.evidence.every((r) => inConflict.has(r)))) out.push(line(it, "cleared", { other_person: "not about the patient; no reminder", unrelated: "same word, different meaning; no reminder" }[it.status] || "recorded as absent; no reminder"));
    return out;
  }
  /** 判讀結果 → 幾行字(預設中文;lang = "en" 給英文模式)。tone: conflict / active / review / allergy / unresolved / cleared */
  function describeSafety(a, lang) {
    if (lang === "en") return describeSafetyEn(a);
    const src = (r) => `${SOURCE_ZH[r.source] || r.source}「${r.raw}」${REASON_ZH[r.reason] || r.reason}${r.source === "ledger" && r.state === "discontinued" ? `(停用時間:${r.stopApprox || "沒填"})` : ""}`;
    const title = (it) => { const cls = it.tokens.map((t) => TOKEN_ZH[t] || t).join("或"); return it.label ? `${it.label}(${cls})` : cls; };
    const line = (it, tone, lead) => ({ tone, text: `${title(it)}:${lead}`, sources: it.evidence.map(src) });
    const out = [], known = a.items.filter((it) => it.tokens.some((t) => TOKEN_ZH[t]));
    for (const x of a.allergies.filter((y) => y.inUse)) out.push({ tone: "conflict", text: `${x.label}:重要安全提醒：同一藥物同時有過敏及目前用藥紀錄。請在治療決策前優先確認。`, sources: x.evidence.map((r) => `${SOURCE_ZH[r.source] || r.source}「${r.raw}」`) });
    for (const it of known.filter((x) => x.conflict)) out.push(line(it, "conflict", "病歷寫法不一致,請確認"));
    for (const it of known.filter((x) => x.level === "L1")) out.push(line(it, "active", it.phase ? PHASE_ZH.active : it.kind ? (it.prn ? "需要時才用(PRN)。請確認目前用藥狀態及最後一次使用時間" : "使用中") : "有"));
    for (const it of known.filter((x) => x.level === "L2" && !x.conflict)) out.push(line(it, "review", it.phase ? PHASE_ZH[it.phase] : it.kind && ASK_LAST_DOSE.has(it.why) ? `${REASON_ZH[it.why]}。請確認目前用藥狀態及最後一次使用時間` : `${REASON_ZH[it.why] || "寫法不明"},請確認`));
    for (const x of a.allergies.filter((y) => !y.inUse)) out.push({ tone: "allergy", text: `${x.label}:有過敏紀錄，尚未確認目前是否使用。`, sources: x.evidence.map((r) => `${SOURCE_ZH[r.source]}「${r.raw}」`) });
    if (a.medsMissing) out.push({ tone: "meds", text: "用藥資料未填寫，請確認。", sources: ["用藥帳、目前用藥、本次西藥三處都是空白"] });
    if (arr(a.medsUnread).length) out.push({ tone: "meds", text: "有未辨識或未連結的藥物紀錄，請確認。", sources: a.medsUnread.map((x) => `「${x}」`) });
    if (a.unresolved.length) out.push({ tone: "unresolved", text: "系統沒有對應規則,不會產生任何提醒", sources: [...new Set(a.unresolved.map((r) => `${SOURCE_ZH[r.source] || ""}「${r.raw}」`))] });
    const inConflict = new Set(known.filter((x) => x.conflict).flatMap((x) => x.evidence));
    for (const it of known.filter((x) => x.level === "L0" && !x.evidence.every((r) => inConflict.has(r)))) out.push(line(it, "cleared", { other_person: "不是病人的,不提醒", unrelated: "同字不同義,不提醒" }[it.status] || "寫明沒有,不提醒"));
    return out;
  }

  /** 沒有用藥列時,中藥注意事項單獨印(Ting 2026-12-23 裁定)。只適用草稿與之後的定稿;
   *  以前的定稿沒有這個記號,重印照舊,一字不變。 */
  const printsHerbCautionAlone = (s) => s.status === "draft" || s.herbCautionStandalone === true;

  /** 草稿缺什麼(只提示,不擋)。勾了中藥注意事項、卻沒有用藥列:可能是用藥漏填。 */
  function draftWarnings(draft) {
    const d = draft || {}, texts = [...(d.renderedAdvice || []).filter((a) => a.selected !== false), ...(d.clinicianAddedAdvice || [])].filter((a) => a.category === "herb_caution" && String(a.text_zh || "").trim()).map((a) => String(a.text_zh).trim());
    const out = texts.length && !(d.medicationInstructionsSnapshot || []).length ? [{ code: "herb_caution_without_medication_rows", message_zh: `這份摘要沒有任何用藥列,這 ${texts.length} 句「中藥注意事項」會單獨印給病人。如果是用藥漏填,請先補。`, message_en: `This summary has no medicine rows, so ${texts.length === 1 ? "this herb caution" : `these ${texts.length} herb cautions`} will print on the patient sheet alone. If a medicine was left out, add it first.`, texts }] : [];
    if (langOf(d) === "en") {   // 英文摘要裡還有中文:用藥帳打的用量、自己加的句子、回診安排不會自動翻
      const han = [...(d.todayCare || []), ...(d.renderedAdvice || []).filter((a) => a.selected !== false).map((a) => a.text_zh), ...(d.medicationInstructionsSnapshot || []).flatMap((r) => [r.name, r.dose, r.freq]), ...(d.clinicianAddedAdvice || []).map((a) => a.text_zh), d.followUpSnapshot].map((t) => String(t || "").trim()).filter((t) => HAN.test(t));
      if (han.length) out.push({ code: "chinese_in_english_summary", message_zh: `這份是英文摘要,但有 ${han.length} 處還是中文,會照原樣印給病人。藥名、用量、頻率請回用藥帳改,再重新產生;其他直接在這裡改。`, message_en: `This summary is in English, but ${han.length === 1 ? "1 item is" : `${han.length} items are`} still in Chinese and will print as is. Change names, doses and frequencies in the medication ledger, then regenerate. Change other text here.`, texts: han });
    }
    return out;
  }

  /* ---- 療法來源解析(§7)------------------------------------------------
   * 1. visit.modalitiesPerformed[](structured,權威)
   * 2. legacy 自由文字推斷(fallback only;draft 會標示,定稿前需醫師確認)
   * 推斷規則承接 v2 CLI,補上 modalities 自由文字欄與推拿/耳針/溫熱。 */
  function inferModalitiesFromText(note) {
    const found = new Set();
    if ((note.acupointLinks || []).length || note.pointsUsed) found.add("modality.acupuncture");
    /* 不讀 note.plan。它的欄位說明是「整體治療計畫、homecare」(index.html),
     * 本質包含**還沒做的事** —— P 欄寫「居家可自行艾灸關元」或「下次考慮加拔罐」,
     * 推斷就會把艾灸/拔罐當成今天做過,印進病人文件的〈今天做了什麼〉。
     * 推斷的目的是補救 legacy note 沒有結構化勾選,來源必須限縮在「已發生」
     * 的欄位:手法、客觀所見、處置自由文字。 */
    const t = [note.technique, note.objective, note.modalities].filter(Boolean).join(" ");
    if (/電針|e-?stim|electro/i.test(t)) found.add("modality.electroacupuncture");
    if (/拔罐|cupping/i.test(t)) found.add("modality.cupping");
    if (/刮痧|gua\s?sha/i.test(t)) found.add("modality.gua_sha");
    if (/放血|點刺|bloodletting/i.test(t)) found.add("modality.bloodletting");
    if (/灸|moxa/i.test(t)) found.add("modality.moxibustion");
    if (/推拿|tui\s?na/i.test(t)) found.add("modality.tui_na");
    if (/耳針|耳穴|auricular/i.test(t)) found.add("modality.auricular_acupuncture");
    if (/TDP|溫熱照射|熱燈/i.test(t)) found.add("modality.tdp_heat_lamp");
    if ((note.formulaLinks || []).length || note.formulaHerbs) found.add("modality.herbal_medicine");
    return found;
  }

  function resolveModalities(note) {
    const structured = (note.modalitiesPerformed || []).filter((id) => /^modality\./.test(String(id)));
    if (structured.length) return { modalityIds: new Set(structured), source: "structured" };
    const inferred = inferModalitiesFromText(note);
    return { modalityIds: inferred, source: inferred.size ? "inferred" : "none" };
  }

  /* ---- 建議媒合(§4 Step 4)---------------------------------------------
   * 回傳 [{rule, matchedTriggers[]}];matchedTriggers 僅供醫師端
   * 「為什麼建議?」展開,絕不進入病人輸出(render 端結構上拿不到它)。
   * triggers.safety 為 canonical token 精確比對;legacy triggers.safetyFlags
   * (自由字串)先過同一個別名正規化再精確比對 —— 不再有子字串誤觸。 */
  function matchAdvice(records, ctx, opts) {
    const out = [];
    for (const rule of records || []) {
      if (rule.active === false) continue;
      const t = rule.triggers || {};
      const hits = [];
      for (const p of t.patterns || []) if (ctx.patterns.has(p)) hits.push(p);
      for (const c of t.conditions || []) if (ctx.conditions.has(c)) hits.push(c);
      for (const m of t.modalities || []) if (ctx.modalityIds.has(m)) hits.push(m);
      const pending = [];   // 只有「待確認」的依據(腫瘤治療狀態不明、用藥帳不是使用中)
      const safety = (tok) => { if (ctx.safety.has(tok)) hits.push(tok); else if (opts && opts.includeUnconfirmed && ctx.safetyToConfirm && ctx.safetyToConfirm.has(tok)) pending.push(tok); };
      for (const s of t.safety || []) safety(s);
      for (const legacy of t.safetyFlags || []) {
        for (const tok of new Set(explainSafetyFlags([legacy]).map((r) => r.token).filter(Boolean))) safety(tok);
      }
      if (t.any_herbs && ctx.hasActiveHerbs) hits.push("any_herbs");
      const mode = String(rule.trigger_mode || "ANY").toUpperCase();
      const declared = (t.patterns || []).length + (t.conditions || []).length + (t.modalities || []).length
        + (t.safety || []).length + (t.safetyFlags || []).length + (t.any_herbs ? 1 : 0);
      const matches = (list) => mode === "ALL" ? (declared > 0 && new Set(list).size >= declared) : list.length > 0;
      // 只有西藥:中藥注意事項照樣列給醫師看,但預設不勾
      const westernOnly = ctx.onlyWesternDrugs === true && hits.length > 0 && hits.every((h) => h === "any_herbs");
      if (matches(hits)) out.push({ rule, matchedTriggers: westernOnly ? ["any_herbs(只有西藥)"] : [...new Set(hits)], ...(westernOnly ? { westernOnly } : {}) });
      else if (pending.length && matches([...hits, ...pending])) out.push({ rule, matchedTriggers: [...new Set([...hits, ...pending.map((t) => `${t}(待確認)`)])], unconfirmedOnly: true });
    }
    return out;
  }

  /* 這一筆「確定是西藥」嗎?只用來決定中藥注意事項要不要預設勾選(Ting 2026-12-25:
   * 只有西藥的病人預設不勾)。看不懂的一律回 false —— 寧可多勾一句讓醫師取消。
   * 用藥帳的類型只有「藥／補」兩種,中藥也可能被記成「藥」,所以只有文字的要再看名稱。 */
  const HERBAL_NAME = /中藥|中药|科中|草藥|草药|[湯汤散丸丹飲饮]|\bherb|\b(?:tang|san|wan|yin)\b/i;
  function isWesternDrugOnly(e) {
    const id = String(e.agentId || "").trim();
    if (id) return /^(?:drug|med)\./.test(id);
    return e.agentType === "drug" && !HERBAL_NAME.test(String(e.nameText || ""));
  }

  /* 從 Visit + Case 結構化資料收集媒合上下文。絕不解析 SOAP 自由文字來
   * 「發明」診斷 —— 只讀已結構化的欄位(§2.5)。 */
  function buildMatchContext(kase, note, opts) {
    const resolved = resolveModalities(note);
    const assessment = assessSafety({ kase, note, drugs: opts && opts.drugs });
    /* 「使用中」用**肯定式**判準,與 clinical-store.getCurrentExposures 同一把尺。
     * 舊版寫成否定式 !/stopped|past/,於是 status 為 'unknown'、""(legacy)、
     * 或任何打錯的值都會被當成使用中 —— 而病人跨 case 總帳與病例的 current
     * 清單用的是肯定式,同一筆資料兩個相反結論,說得比較大聲的那個(病人文件)
     * 還印給了病人。病人文件只印確定使用中的;被排除的由 checkout 明說。 */
    const ledgerMeds = (kase.agentExposures || []).filter((e) => e.status === "current" || e.status === "prn");
    // 2026-08-25(dry run 現場發現:「我有開中藥 我的診後照顧指示裡面沒有
    // 中藥的指示」)——舊版只讀 case 層 agentExposures(獨立的「用藥與補充劑」
    // 對話框),SOAP 表單自己的「方藥 Formula」/「西藥」picker
    // (note.formulaLinks/medicationLinks)完全沒有併進來。醫師在 SOAP 表單
    // 勾了方劑,直覺會預期 AVS 看得到——不知道還要另外開那個獨立對話框
    // 補一筆才會出現。補上:用藥帳裡沒有的、但這次 note.formulaLinks/
    // medicationLinks 有勾選的 id,額外併入,doseText/frequencyText 留空,
    // 劑量與帳本路徑同規則:留空就是留空(見下方 medRows 註解),不生出
    // 「依醫囑」。用藥帳裡已經有的 id(agentId 相符)不重複併入,用藥帳的
    // doseText/frequencyText 優先——那才是真的填過劑量的資料。
    const ledgerAgentIds = new Set(ledgerMeds.map((e) => e.agentId).filter(Boolean));
    const visitOnlyIds = [...new Set([...(note.formulaLinks || []), ...(note.medicationLinks || [])])]
      .filter((id) => id && !ledgerAgentIds.has(id));
    const activeMeds = [
      ...ledgerMeds,
      ...visitOnlyIds.map((id) => ({ agentId: id, nameText: "", doseText: "", frequencyText: "", status: "current" }))
    ];
    return {
      patterns: new Set((note.tcmPatternSelections || []).map((x) => x.patternId)),
      conditions: new Set([...(kase.westernConditions || []), ...(kase.easternDiseases || []), ...(note.westernConditionLinks || []), ...(note.easternDiseaseLinks || [])]),
      modalityIds: resolved.modalityIds,
      modalitySource: resolved.source,
      safety: assessment.offer,
      safetyToConfirm: assessment.toConfirm,
      hasActiveHerbs: activeMeds.length > 0,
      onlyWesternDrugs: activeMeds.length > 0 && activeMeds.every(isWesternDrugOnly) && !resolved.modalityIds.has("modality.herbal_medicine"),
      activeMeds
    };
  }

  function makeId() {
    return `avs.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 8)}`;
  }

  /* ---- 摘要語言(Ting 2026-12-29:病人的診後摘要也要有英文版)-------------
   * 一份摘要一種語言。language 沒寫 = 中文(以前每一份都是),"en" = 英文。
   * text_zh、todayCare、clinic_name_zh 這些欄位放的是「這一份會印的字」,英文版放英文:定稿、更正、重印、
   * 歷史比對與開著舊版網頁的分頁都讀同一格,印出來的內容不會因為版本不同而少一段。
   * 草稿另帶 otherLanguage(另一種語言的字),換語言時對調,改過的字不會不見;定稿時拿掉。 */
  /** 英文摘要上的藥名。方劑印「拼音 (英文名)」:藥瓶上寫的是拼音,只印意譯病人對不起來。 */
  function englishMedName(rec) {
    const en = String(rec.name_en || rec.generic_name_en || "").trim(), py = String(rec.pinyin || rec.name_pinyin || "").trim();
    return py && en && py.toLowerCase() !== en.toLowerCase() ? `${py} (${en})` : py || en;
  }
  const langOf = (s) => (s && s.language === "en" ? "en" : "zh");
  const HAN = /[\u3400-\u9fff]/;
  const PRINT = {
    zh: { html: "zh-Hant", title: "診後照護指示", date: "日期:", version: (v) => `(更正版 v${v})`, today: "今天做了什麼", list: "、", stop: "。", home: "居家照護計畫", meds: "調理品怎麼吃", cols: ["名稱", "用量", "頻率"], special: "特別注意",
      urgent: "什麼情況請盡快與我們聯絡或就醫", urgentItems: ["症狀明顯加重、或出現新的劇烈疼痛", "發燒、持續頭暈、異常出血或瘀腫擴大", "服用調理品後噁心、皮疹或任何過敏反應"],
      next: "下次回診", plan: "回診安排:", practitioner: "醫師:", phone: "預約電話:", footer: "本文件為衛教與照護指示,非診斷證明,不適用於保險申報。如有疑問請聯絡診所。", dot: "　·　", gap: "　", head: (t) => `【${t}】`, bullet: "・", note: "　※ " },
    en: { html: "en", title: "After-Visit Care Instructions", date: "Date: ", version: (v) => `(corrected version v${v})`, today: "What we did today", list: ", ", stop: "", home: "Care at home", meds: "How to take your herbs and supplements", cols: ["Name", "Dose", "How often"], special: "Special precautions",
      urgent: "When to contact us or get medical care as soon as possible", urgentItems: ["Your symptoms clearly get worse, or you have new severe pain", "Fever, ongoing dizziness, unusual bleeding, or bruising or swelling that spreads", "Nausea, a rash or any allergic reaction after taking herbs or supplements"],
      next: "Next visit", plan: "Follow-up plan: ", practitioner: "Practitioner: ", phone: "Appointments: ", footer: "This sheet gives health education and care instructions. It is not proof of a diagnosis and cannot be used for insurance claims. If you have questions, please contact the clinic.", dot: " · ", gap: " | ", head: (t) => t.toUpperCase(), bullet: "- ", note: "  Note: " }
  };
  // 英文版的診所資料:還沒填的(待填、中文)不印,不拿中文佔位字頂替。
  function clinicEn(c) {
    const v = (x) => { const t = String(x || "").trim(); return HAN.test(t) || /^\(.*\)$/.test(t) ? "" : t; };
    return { clinic_name_zh: v(c.clinic_name_en), practitioner_zh: v(c.practitioner_en), phone: v(c.phone), website: v(c.website), address: v(c.address), booking_note_zh: v(c.booking_note_en) };
  }
  /** 換草稿的語言。回傳新草稿,改過的字兩邊都留著。沒有另一種語言的字(更正版、舊草稿)就丟例外,請重新產生。 */
  function setDraftLanguage(draft, language) {
    const want = language === "en" ? "en" : "zh";
    if (draft.status !== "draft") throw new Error("setDraftLanguage: only a draft can change language");
    if (langOf(draft) === want) return draft;
    const o = draft.otherLanguage;
    if (!o || o.language !== want) throw new Error("setDraftLanguage: this draft has no text in the other language; regenerate it first");
    const { language: _drop, otherLanguage: _other, ...rest } = draft, rows = draft.renderedAdvice || [], meds = draft.medicationInstructionsSnapshot || [];
    return { ...rest, ...(want === "en" ? { language: "en" } : {}),
      renderedAdvice: rows.map((a) => ({ ...a, text_zh: o.advice[a.ruleId] ?? a.text_zh })), todayCare: o.todayCare,
      medicationInstructionsSnapshot: meds.map((r, i) => ({ ...r, name: o.medNames[i] || r.name })), clinicProfileSnapshot: o.clinic,
      otherLanguage: { language: langOf(draft), advice: Object.fromEntries(rows.map((a) => [a.ruleId, a.text_zh])), todayCare: draft.todayCare, medNames: meds.map((r) => r.name), clinic: draft.clinicProfileSnapshot } };
  }
  /** 這位病人的摘要預設語言:衛教語言偏好寫英文,或上一份定稿是英文 → 英文;其餘中文。 */
  function defaultLanguage(kase) {
    const asked = String((kase && kase.handoutPreference && kase.handoutPreference.language) || "").trim();
    if (asked) return /^en/i.test(asked) ? "en" : "zh";
    const done = ((kase && kase.soapNotes) || []).flatMap((n) => n.avsSnapshots || []).filter((s) => s.finalizedAt).sort((a, b) => String(b.finalizedAt).localeCompare(String(a.finalizedAt)));
    return langOf(done[0]);
  }

  /* ---- Draft 生成(§4 Step 3-4)----------------------------------------- */
  function buildDraftSnapshot({ kase, note, library, clinic, modalityVocabulary, outcomeMetricDefs, nameOfAgent, nameOfAgentEn, language, now, version, drugs }) {
    const ctx = buildMatchContext(kase, note, { drugs });
    const nameByModality = new Map((modalityVocabulary || []).map((r) => [r.id, r.name_zh]));
    const candidates = matchAdvice(library, ctx, { includeUnconfirmed: true });
    if (typeof nameOfAgent !== "function") nameOfAgent = () => null;
    /* 劑量留空就是留空。舊版寫 `e.doseText || "依醫囑"` —— 劑量欄是選填,
     * 沒填時病人文件會印出「用量:依醫囑」,而資料裡沒有任何醫囑,那四個字
     * 是渲染層生出來的,病歷側同一筆顯示的卻是誠實的「—」。病人拿到的文件
     * 因此比病歷多說了一句話,而且看起來像醫師交代過。缺就缺,由 checkout
     * 提醒醫師回用藥帳補。 */
    const medRowsAll = ctx.activeMeds.map((e) => ({
      nameEn: (typeof nameOfAgentEn === "function" && nameOfAgentEn(e.agentId)) || e.nameText || nameOfAgent(e.agentId) || "",
      name: nameOfAgent(e.agentId) || e.nameText || "",
      dose: e.doseText || "",
      freq: e.frequencyText || ""
    })).filter((r) => r.name), medRows = medRowsAll.map(({ nameEn, ...r }) => r);   // 認不出名字的不印給病人(不印 internal id);checkout 會明說被丟了幾筆
    // 自我觀察題面:此 case 追蹤中的 metric 的病人語言 prompt(≤4,承 v1)。
    const tracked = new Set();
    for (const n of kase.soapNotes || []) for (const m of n.outcomeMetrics || []) tracked.add(m.metricId);
    const prompts = [...tracked]
      .map((id) => (outcomeMetricDefs || []).find((r) => r.id === id))
      .map((def) => def && def.patient_prompt_zh ? def.patient_prompt_zh : null)
      .filter(Boolean).slice(0, 4);
    const enByModality = new Map((modalityVocabulary || []).map((r) => [r.id, r.name_en]));
    const draft = {
      id: makeId(),
      visitId: note.id,
      version: version || 1,
      status: "draft",
      generatedAt: now || new Date().toISOString(),
      finalizedAt: null,
      modalitySource: ctx.modalitySource,
      todayCare: [...ctx.modalityIds].map((id) => nameByModality.get(id) || null).filter(Boolean),
      selectedAdviceRuleIds: candidates.map((c) => c.rule.id),
      // renderedAdvice 在 draft 階段帶 selected 旗標與 matchedTriggers(醫師
      // 端 UI 用);finalize 會剝掉 matchedTriggers、丟棄未勾選項。
      // preselect:false 的規則(如腫瘤治療中注意事項)預設不勾 —— 必須醫師
      // 明確勾選才會進入病人文件;其餘候選預設勾選、仍全數經過 review UI。
      renderedAdvice: candidates.map((c) => ({
        ruleId: c.rule.id,
        category: c.rule.category || "lifestyle",
        text_zh: c.rule.advice_zh || "",
        selected: c.rule.preselect === false || c.unconfirmedOnly || c.westernOnly ? false : true,   // 只有「待確認」依據、或只有西藥時的中藥注意事項,醫師勾了才印
        matchedTriggers: c.matchedTriggers,
        // evidenceType/sourceRefs 是醫師端判斷輔助(這條建議的證據等級與
        // 具名來源),跟 matchedTriggers 同一個命運:draft 階段帶著,
        // finalizeSnapshot 的白名單重建(只留 ruleId/category/text_zh)會
        // 自動剝掉,不會進病人文件也不會進定稿歷史 —— 不需要另外寫剝除邏輯,
        // 那正是白名單而非黑名單的好處。scripts/test-avs-checkout.js 有
        // 對稱斷言確認真的被剝了。
        evidenceType: c.rule.evidence_type || "",
        sourceRefs: Array.isArray(c.rule.source_refs) ? c.rule.source_refs : []
      })),
      clinicianAddedAdvice: [],
      medicationInstructionsSnapshot: medRows,
      // 回診安排刻意「不」預填 note.followUp。SOAP 的「下次計畫」是醫師的內部
      // 盤算(「若入睡仍 >60 分鐘,考慮加梔子豉湯思路」這類),預填等於預設把
      // 它印給病人,只靠醫師記得刪掉 —— 那不是防線。與 preselect:false 同一條
      // 規矩:病人文件裡的每一句話都必須是醫師在 checkout 明確放進去的。
      // checkout UI 仍把內部計畫並排顯示成醫師端參考,並提供一鍵沿用
      // (app.js renderAvsCheckout §5),所以「照抄」只多一次點擊,不多一次打字。
      followUpSnapshot: "",
      patientObservationPromptsSnapshot: prompts,
      clinicProfileSnapshot: {
        clinic_name_zh: (clinic && clinic.clinic_name_zh) || "",
        practitioner_zh: (clinic && clinic.practitioner_zh) || "",
        phone: (clinic && clinic.phone) || "",
        website: (clinic && clinic.website) || "",
        // Phase E additive fields (print header/footer). Snapshots created
        // before this change won't carry these — renderPatientHtml treats
        // them as optional (renders only when present).
        address: (clinic && clinic.address) || "",
        booking_note_zh: (clinic && clinic.booking_note_zh) || ""
      },
      generatorVersion: GENERATOR_VERSION,
      otherLanguage: {
        language: "en",
        advice: Object.fromEntries(candidates.map((c) => [c.rule.id, c.rule.advice_en || c.rule.advice_zh || ""])),
        todayCare: [...ctx.modalityIds].map((id) => enByModality.get(id) || nameByModality.get(id) || null).filter(Boolean),
        medNames: medRowsAll.map((r) => r.nameEn),
        clinic: clinicEn(clinic || {})
      }
    };
    return language === "en" ? setDraftLanguage(draft, "en") : draft;
  }

  /* ---- Snapshot 集合查詢/變更(全部回傳新值,絕不就地改)---------------- */
  const currentDraft = (snapshots) => (snapshots || []).find((s) => s.status === "draft") || null;
  const latestFinalized = (snapshots) => (snapshots || []).find((s) => s.status === "finalized") || null;

  /* 只換 draft;finalized/superseded 一律原樣攜帶(同一參照,零改寫)。 */
  function upsertDraft(snapshots, draft) {
    if (!draft || draft.status !== "draft") throw new Error("upsertDraft: snapshot must have status=draft");
    const kept = (snapshots || []).filter((s) => s.status !== "draft");
    return [...kept, draft];
  }

  /* 定稿(§4 Step 7 / §8):
   *   - 只接受現存 draft;
   *   - 病人文字必須非空(rendered/自訂/todayCare 至少一項)——「空白定稿」拒絕;
   *   - 丟棄未勾選候選、剝除 matchedTriggers/selected(診斷後設資料不落入
   *     歷史文件);
   *   - 既有 finalized → superseded(原物件僅改 status,內容原樣);
   *   - 絕不刪除任何舊 snapshot。 */
  function finalizeSnapshot(snapshots, draftId, now) {
    const list = snapshots || [];
    const draft = list.find((s) => s.id === draftId);
    if (!draft) throw new Error(`finalizeSnapshot: draft ${draftId} not found`);
    if (draft.status !== "draft") throw new Error(`finalizeSnapshot: snapshot ${draftId} is "${draft.status}", only a draft can be finalized`);
    const kept = (draft.renderedAdvice || []).filter((a) => a.selected !== false && String(a.text_zh || "").trim());
    const custom = (draft.clinicianAddedAdvice || []).filter((a) => String(a.text_zh || "").trim());
    if (!kept.length && !custom.length && !(draft.todayCare || []).length) {
      throw new Error("finalizeSnapshot: refusing to finalize an empty AVS (no instructions, no care record)");
    }
    const finalized = {
      ...JSON.parse(JSON.stringify(draft)),   // 深拷貝:定稿後再改草稿物件(education、用藥表),不能連帶改到歷史
      status: "finalized",
      finalizedAt: now || new Date().toISOString(),
      herbCautionStandalone: true,   // 印法記號,見 printsHerbCautionAlone
      selectedAdviceRuleIds: kept.map((a) => a.ruleId).filter(Boolean),
      renderedAdvice: kept.map((a) => ({ ruleId: a.ruleId || "", category: a.category || "lifestyle", text_zh: String(a.text_zh).trim() })),
      clinicianAddedAdvice: custom.map((a) => ({ category: a.category || "lifestyle", text_zh: String(a.text_zh).trim() }))
    };
    delete finalized.otherLanguage;   // 沒印的那一種語言不留在歷史文件裡
    return list.map((s) => {
      if (s.id === draftId) return finalized;
      if (s.status === "finalized") return { ...s, status: "superseded" };
      return s;
    });
  }

  /* 修正流程(§8):從現行 finalized 複製出 version+1 的新 draft。
   * 原 finalized 此刻不動 —— 等新版本定稿那一刻才轉 superseded。 */
  function createCorrectionDraft(snapshots, now) {
    const fin = latestFinalized(snapshots);
    if (!fin) throw new Error("createCorrectionDraft: no finalized AVS to correct");
    if (currentDraft(snapshots)) throw new Error("createCorrectionDraft: a draft already exists — finalize or discard it first");
    return {
      ...JSON.parse(JSON.stringify(fin)),   // 深拷貝:修正草稿的編輯絕不可觸及歷史物件
      id: makeId(),
      version: (Number(fin.version) || 1) + 1,
      status: "draft",
      generatedAt: now || new Date().toISOString(),
      finalizedAt: null,
      renderedAdvice: (fin.renderedAdvice || []).map((a) => ({ ...a, selected: true }))
    };
  }

  /* ---- 病人輸出(§10)---------------------------------------------------- */
  const esc = (s) => String(s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

  /* 病人文件的共用樣式 —— 單一來源。此 CSS 走 window.open + document.write
   * 且 autoPrint 是固定 300ms setTimeout：任何 webfont 請求都會與列印時點
   * 賽跑、可能印出半套字——這裡永遠只用系統字，不准加 webfont。
   * generate-avs.js（CLI v1）與
   * renderPatientHtml（app 端）共用這一份：2026-08-23 色票同步時兩邊
   * 都要手改的教訓（cautionsEn 雙鍵同病根），從此只改這裡。 */
  const SHEET_CSS = `body{font-family:"Microsoft JhengHei","Noto Sans TC",sans-serif;background:#f6f1e7;color:#33291f;margin:0;padding:24px;line-height:1.7}
.sheet{max-width:640px;margin:0 auto;background:#fff;border:1px solid #e5dcc9;border-radius:12px;padding:28px 32px;box-shadow:0 8px 30px rgba(23,33,38,.08)}
.clinic-header{text-align:center;margin-bottom:6px}
.clinic-header .clinic-name{font-family:"Noto Serif TC",serif;font-size:1.2em;color:#16352f}
.clinic-header .clinic-contact{font-size:.82em;color:#786c5c;margin-top:2px}
h1{font-family:"Noto Serif TC",serif;font-size:1.5em;color:#515f3e;border-bottom:2px solid #b98b44;padding-bottom:8px;margin:0 0 4px}
.date{color:#786c5c;font-size:.9em;margin-bottom:16px}
h2{font-family:"Noto Serif TC",serif;font-size:1.05em;color:#16352f;margin:18px 0 6px}
table{width:100%;border-collapse:collapse;font-size:.95em}
td,th{border:1px solid #e5e0d4;padding:6px 10px;text-align:left}
th{background:#f7f3e8}
td.note{font-size:.85em;color:#786c5c}
ul{margin:4px 0;padding-left:20px}
.footer{margin-top:22px;padding-top:10px;border-top:1px dashed #b98b44;font-size:.78em;color:#786c5c}
.footer .booking-note{margin-top:4px}
.version{font-size:.72em;color:#9aa4ab;text-align:right}
@media print{
  @page{size:A4;margin:15mm}
  body{background:#fff;padding:0}
  .sheet{max-width:100%;border:0;border-radius:0;box-shadow:none;padding:0}
  section{break-inside:avoid;page-break-inside:avoid}
  table{page-break-inside:avoid}
  tr{page-break-inside:avoid}
  td,th{border:1px solid #999}
  .footer{break-inside:avoid}
}`;

  function renderPatientHtml(snapshot, opts) {
    const clinic = snapshot.clinicProfileSnapshot || {}, P = PRINT[langOf(snapshot)];
    const visitDate = (opts && opts.visitDate) || "";
    const advice = [...(snapshot.renderedAdvice || []).filter((a) => a.selected !== false), ...(snapshot.clinicianAddedAdvice || [])];
    const byCat = (...cats) => advice.filter((a) => cats.includes(a.category)).map((a) => a.text_zh).filter((t) => String(t || "").trim());
    const ul = (items) => items.length ? `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "";
    const sec = (title, body) => body ? `<section><h2>${title}</h2>${body}</section>` : "";
    const meds = snapshot.medicationInstructionsSnapshot || [];
    const medTable = meds.length
      // 沒記錄的劑量/頻率印「—」,不補任何指示語(見 buildDraftSnapshot 註解)
      ? `<table><tr>${P.cols.map((c) => `<th>${c}</th>`).join("")}</tr>${meds.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.dose) || "—"}</td><td>${esc(r.freq) || "—"}</td></tr>`).join("")}${byCat("herb_caution").map((t) => `<tr><td colspan="3" class="note">${esc(t)}</td></tr>`).join("")}</table>`
      : printsHerbCautionAlone(snapshot) ? ul(byCat("herb_caution")) : "";
    /* 紅旗與自我觀察是兩件事,不能合成一份清單。
     * patientObservationPromptsSnapshot 來自 outcome_metrics 的 patient_prompt_zh
     * ——「上次月經到這次月經開始,間隔大約幾天?」這類**追蹤題目**;
     * 舊版把它併進「什麼情況請盡快與我們聯絡或就醫」,於是病人讀到的是
     * 「出現這個情況請盡快就醫」,語意不對,而且把診所在追蹤病人哪些身心
     * 指標整份印給病人帶走,等於外洩追蹤細節(2026-08-25 dry run,Ting 原話
     * 「這個不用填入,因為那個有洩漏病人太多細節」)。追蹤提示題面只留在
     * 結帳畫面(app.js §6「自我觀察 What to watch」)給醫師參考,
     * 不再出現在病人帶走的文件裡——拿掉,不搬去別的段落。 */
    const urgent = P.urgentItems;
    // 頁首聯絡列:地址/電話有值才印(誠實顯示「(待填」佔位,不特判隱藏——
    // 診所自己決定何時填真實值)。舊 snapshot 沒有 address 鍵時視為空字串。
    const headerContact = [clinic.address, clinic.phone].filter((v) => String(v || "").trim()).map(esc).join(P.dot);
    const bookingNote = String(clinic.booking_note_zh || "").trim();
    return `<!doctype html><html lang="${P.html}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${P.title}</title><style>${SHEET_CSS}</style></head><body><div class="sheet">
<div class="clinic-header">
<div class="clinic-name">${esc(clinic.clinic_name_zh)}</div>
${headerContact ? `<div class="clinic-contact">${headerContact}</div>` : ""}
</div>
<h1>${P.title}</h1>
<div class="date">${P.date}${esc(visitDate)}${Number(snapshot.version) > 1 ? `　<span class="version">${P.version(esc(snapshot.version))}</span>` : ""}</div>
${sec(P.today, (snapshot.todayCare || []).length ? `<p>${snapshot.todayCare.map(esc).join(P.list)}${P.stop}</p>` : "")}
${sec(P.home, ul(byCat("aftercare", "lifestyle", "diet", "exercise")))}
${sec(P.meds, medTable)}
${sec(P.special, ul(byCat("special")))}
${sec(P.urgent, ul(urgent))}
${sec(P.next, snapshot.followUpSnapshot ? `<p>${P.plan}${esc(snapshot.followUpSnapshot)}</p>` : "")}
<div style="margin-top:18px;display:flex;justify-content:space-between;font-size:.9em;align-items:flex-end"><div>${P.practitioner}${esc(clinic.practitioner_zh)}＿＿＿＿＿＿</div><div style="text-align:right;color:#786c5c">${langOf(snapshot) === "en" && !clinic.phone ? "" : `${P.phone}${esc(clinic.phone)}`}<br>${esc(clinic.website)}</div></div>
<div class="footer">${P.footer}${bookingNote ? `<div class="booking-note">${esc(bookingNote)}</div>` : ""}</div>
</div></body></html>`;
  }

  /* 純文字版(2026-08-25,Ting 要求:「出來的表格是直接可以剪貼貼上直接
   * 寄送的」)。內容與 renderPatientHtml 同一份 snapshot、同樣的欄位取捨
   * (todayCare/byCat/medicationInstructionsSnapshot/watch/followUpSnapshot),
   * 只是排版換成 email 純文字慣用的「【小標】+ 條列」,不需要 esc()
   * (純文字沒有 HTML 注入面,不經瀏覽器解析)。checkPatientOutputSafety
   * 對純文字一樣有效 —— findBannedTokens 只是字串掃描,不依賴有沒有 tag。 */
  function renderPatientText(snapshot, opts) {
    const clinic = snapshot.clinicProfileSnapshot || {}, P = PRINT[langOf(snapshot)];
    const visitDate = (opts && opts.visitDate) || "";
    const advice = [...(snapshot.renderedAdvice || []).filter((a) => a.selected !== false), ...(snapshot.clinicianAddedAdvice || [])];
    const byCat = (...cats) => advice.filter((a) => cats.includes(a.category)).map((a) => a.text_zh).filter((t) => String(t || "").trim());
    const meds = snapshot.medicationInstructionsSnapshot || [];
    // 2026-08-25:同 renderPatientHtml 的理由,自我觀察追蹤提示不併入緊急
    // 就醫清單,見上面 renderPatientHtml 裡的完整說明。
    const watch = P.urgentItems;
    const headerContact = [clinic.address, clinic.phone].filter((v) => String(v || "").trim()).join(P.dot);
    const bookingNote = String(clinic.booking_note_zh || "").trim();

    const lines = [];
    const push = (s) => lines.push(s === undefined ? "" : s);
    const section = (title, items) => {
      if (!items || !items.length) return;
      push(P.head(title));
      items.forEach((it) => push(`${P.bullet}${it}`));
      push();
    };

    if (String(clinic.clinic_name_zh || "").trim()) push(clinic.clinic_name_zh);
    if (headerContact) push(headerContact);
    push();
    push(P.title);
    push(`${P.date}${visitDate}${Number(snapshot.version) > 1 ? P.version(snapshot.version) : ""}`);
    push();

    if ((snapshot.todayCare || []).length) {
      push(P.head(P.today));
      push(`${snapshot.todayCare.join(P.list)}${P.stop}`);
      push();
    }

    section(P.home, byCat("aftercare", "lifestyle", "diet", "exercise"));

    if (meds.length) {
      push(P.head(P.meds));
      // 與 HTML 版同一個規則:沒記錄的劑量/頻率印「—」。
      // 少了這個 fallback,純文字版印出來是兩個全形空白,病人看到的是「名稱　　頻率」——
      // 分不出「沒交代劑量」與「這裡本來有字」。同一份 snapshot 的兩個出口不該說不同的話。
      meds.forEach((r) => push(`${P.bullet}${[r.name, r.dose || "—", r.freq || "—"].join(P.gap)}`));
      byCat("herb_caution").forEach((t) => push(`${P.note}${t}`));
      push();
    } else if (printsHerbCautionAlone(snapshot)) section(P.meds, byCat("herb_caution"));

    section(P.special, byCat("special"));
    section(P.urgent, watch);

    if (String(snapshot.followUpSnapshot || "").trim()) {
      push(P.head(P.next));
      push(`${P.plan}${snapshot.followUpSnapshot}`);
      push();
    }

    push(`${P.practitioner}${clinic.practitioner_zh || ""}`);
    if (String(clinic.phone || "").trim()) push(`${P.phone}${clinic.phone}`);
    if (String(clinic.website || "").trim()) push(clinic.website);
    push();
    push(P.footer);
    if (bookingNote) push(bookingNote);

    // 尾端不留多餘空行堆疊:trim 掉開頭/結尾的空字串,中段保留(段落間距)。
    while (lines.length && lines[0] === "") lines.shift();
    while (lines.length && lines[lines.length - 1] === "") lines.pop();
    return lines.join("\n");
  }

  /* 零診斷自檢(§2.2/§12;Codex NO-GO HIGH-3 修復版):
   * 舊版是大小寫敏感的 raw-HTML includes,可被 `PATTERN.`、`icd-10`、
   * HTML-escaped patientCode、跨 tag 拆字繞過。修復 = canonical 掃描器:
   *   1. HTML entity 解碼到定點(擋 &amp;#112; 雙層編碼)再全小寫;
   *   2. 同時掃「原字串」與「剝掉 tag 的 browser-visible 文字」兩個變體
   *      (前者抓藏在屬性裡的,後者抓 pat<b>tern. 拆字);
   *   3. icd/cpt 帶邊界比對(icd-10、ICD10 都中,不誤傷一般詞)。
   * 引擎與 validate-avs-library.js 共用同一把尺(findBannedTokens)。 */
  const BANNED_ID_PREFIXES = ["pattern.", "cond.", "tdis.", "safety.", "modality.", "metric.", "avs."];
  /* 2026-12-23:這些前綴是普通英文字,不能只比「herb.」(「press the point.」會誤擋)。
   * 要後面緊接著 id 才算;剝掉 tag 之後兩句會黏在一起(「point.</p><p>Then」),那個變體再要求長得像 id。 */
  const BANNED_WORD_PREFIXES = ["herb", "formula", "pair", "point", "note", "case", "soap", "drug", "drugclass", "sym", "exam", "rf", "med", "handoff", "edu",
    "ear", "tung", "drugtarget", "supp", "functional", "exposure", "expevt", "adverse_event", "western_condition", "eastern_disease"];
  const WORD_ID = new RegExp(`(?:^|[^a-z0-9_])(${BANNED_WORD_PREFIXES.join("|")})\\.([a-z0-9][a-z0-9_]*)`, "g");

  function canonicalizeForScan(text) {
    let t = String(text || "");
    // Codex retest#2 修復:必須解碼到「真正的定點」,不是「最多 N 次」。
    // render 的 esc() 對 patientCode 多加一層 & 轉義,HTML 側需要的解碼
    // passes 比原始字串多一層;寫死 4 次上限時,含多層 &amp; 的 patientCode
    // 在 HTML 側停在半解碼,與完全解碼的 code 對不上 → 洩漏。每次
    // &amp;→& 都嚴格縮短字串,while 迴圈必然終止;上界取字串長度(每輪至少
    // 消一個字元才可能繼續),純粹是 DoS backstop,正常內容一兩輪就收斂。
    const maxPasses = t.length + 1;
    for (let i = 0; i < maxPasses; i++) {
      const prev = t;
      t = t
        .replace(/&#x([0-9a-f]+);?/gi, (m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return m; } })
        .replace(/&#(\d+);?/g, (m, d) => { try { return String.fromCodePoint(Number(d)); } catch { return m; } })
        .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&apos;|&#39;/gi, "'")
        .replace(/&amp;/gi, "&");
      if (t === prev) break;   // 真定點:再解也不變
    }
    // 看起來一樣、位元不一樣的寫法先收斂:全形字、零寬字元、軟連字號、各種橫線、&period;
    return t.replace(/&period;/gi, ".").replace(/&shy;/gi, "").normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/[\u2010-\u2015\u2212]/g, "-").toLowerCase();
  }

  /* 代號比對。3 個字以內的代號(LI、HT)要獨立成詞,而且不看 tag 名稱:原本 <li>、<html> 會讓每一份文件都被擋下。
   * 長代號另外比一次「拿掉空白與橫線」的寫法(FAKE-0001 = FAKE 0001)。 */
  function hasPatientCode(variant, patientCode) {
    const code = canonicalizeForScan(patientCode || "").trim();
    if (!code) return false;
    if (code.length <= 3) {
      const re = new RegExp("(?:^|[^a-z0-9])" + code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:[^a-z0-9]|$)");
      return re.test(variant.replace(/<\/?[a-z][a-z0-9]*/g, "<"));
    }
    if (variant.includes(code)) return true;
    const squash = (s) => s.replace(/[\s_-]+/g, "");
    return /\d/.test(code) && squash(code).length >= 5 && squash(variant).includes(squash(code));
  }

  function findBannedTokens(text, patientCode) {
    const canon = canonicalizeForScan(text);
    const visible = canon.replace(/<[^>]*>/g, "");   // browser-visible 變體
    const hits = new Set();
    for (const variant of [canon, visible]) {
      for (const p of BANNED_ID_PREFIXES) if (variant.includes(p)) hits.add(p);
      for (const m of variant.matchAll(WORD_ID)) if (variant === canon || /_|^[a-z]{1,3}\d/.test(m[2])) hits.add(m[1] + ".");
      if (/(?:^|[^a-z0-9_])ex\.[a-z]{1,3}\d/.test(variant)) hits.add("ex.");   // 經外奇穴 id;只比「ex.」會誤擋 ex.walking
      if (/(^|[^a-z])icd[^a-z0-9]?\d*/.test(variant)) hits.add("icd");
      if (/(^|[^a-z])cpt([^a-z0-9]|$)/.test(variant)) hits.add("cpt");
      if (variant.includes("[object object]")) hits.add("[object Object]");   // 結構寫壞的欄位印成字串
      if (hasPatientCode(variant, patientCode)) hits.add(String(patientCode).trim());
    }
    return [...hits];
  }

  function checkPatientOutputSafety(html, kase) {
    // 顯示代號(displayCode)是族群字母+姓名縮寫,跟 patientCode 一樣不能印給病人
    return [...new Set([kase && kase.patientCode, kase && kase.displayCode].flatMap((code) => findBannedTokens(html, code)))];
  }

  /* ---- 歷史 append-only 比對器(Codex NO-GO HIGH-1 修復)------------------
   * Merge/import 的唯一認可 AVS 歷史檢查:before 的每一份 finalized/
   * superseded snapshot 都必須在 after 以同 id、同 canonical payload 存在;
   * 唯一合法的欄位變化是 status finalized→superseded(更正定稿的副作用)。
   * draft 可自由替換/消失 —— 草稿不是歷史文件。深層 key 排序後比 JSON,
   * 與 clinical-store 的 exposureHistoryExtends 同哲學:結構相等,零漂移。 */
  function sortKeysDeep(v) {
    if (Array.isArray(v)) return v.map(sortKeysDeep);
    if (v && typeof v === "object") {
      const out = {};
      for (const k of Object.keys(v).sort()) out[k] = sortKeysDeep(v[k]);
      return out;
    }
    return v;
  }

  function canonicalSnapshotPayload(s) {
    const { status, ...rest } = s || {};
    return JSON.stringify(sortKeysDeep(rest));
  }

  function avsHistoryExtends(beforeNote, afterNote) {
    const afterSnaps = (afterNote && afterNote.avsSnapshots) || [];
    // Codex retest 新發現(merge shadow bypass)修復:同 id 重複時,舊版
    // Map 索引只看「最後一筆」,攻擊者放 [改寫版, 原版] 就能讓比對器對著
    // 原版放行,而 find()/latestFinalized 等消費者讀到的是第一筆改寫版 ——
    // 比對器與消費者看的不是同一筆。合法資料永遠不會有重複 id(引擎所有
    // 寫路徑都保證),所以 after 出現任何重複 id 一律直接拒絕。
    const seen = new Set();
    for (const s of afterSnaps) {
      if (seen.has(s.id)) return { ok: false, reason: `duplicate AVS snapshot id ${s.id} in incoming visit (shadow-copy attack or corruption) — refused` };
      seen.add(s.id);
    }
    const history = ((beforeNote && beforeNote.avsSnapshots) || []).filter((s) => s.status === "finalized" || s.status === "superseded");
    const afterById = new Map(afterSnaps.map((s) => [s.id, s]));
    for (const b of history) {
      const a = afterById.get(b.id);
      if (!a) return { ok: false, reason: `${b.status} AVS snapshot ${b.id} missing (history truncated)` };
      const legalStatus = a.status === b.status || (b.status === "finalized" && a.status === "superseded");
      if (!legalStatus) return { ok: false, reason: `AVS snapshot ${b.id}: status "${b.status}" → "${a.status}" is not a legal transition` };
      if (canonicalSnapshotPayload(b) !== canonicalSnapshotPayload(a)) {
        return { ok: false, reason: `AVS snapshot ${b.id} payload rewritten (finalized history is immutable)` };
      }
    }
    return { ok: true };
  }

  /* ---- 歷史不變量(§12,node 驗證器與 E2E 共用;MED-1 補強版)------------
   * Codex NO-GO MED-1:舊版沒驗 id 唯一與合法版本序 —— duplicate id、
   * version -1/1.5、superseded v2 蓋在 finalized v1 之上,全都 ok:true。
   * 補:id 唯一;version 必為 safe integer >= 1;finalized 版本必須嚴格
   * 大於所有 superseded;draft 版本必須嚴格大於現行 finalized。 */
  function checkAvsInvariants(cases) {
    const failures = [];
    for (const c of cases || []) {
      for (const note of c.soapNotes || []) {
        const snaps = note.avsSnapshots || [];
        const drafts = snaps.filter((s) => s.status === "draft");
        const finals = snaps.filter((s) => s.status === "finalized");
        const label = `${c.id}/${note.id}`;
        const ids = new Set();
        for (const s of snaps) {
          if (ids.has(s.id)) failures.push(`${label}/${s.id}: duplicate snapshot id`);
          ids.add(s.id);
          if (!["draft", "finalized", "superseded"].includes(s.status)) failures.push(`${label}/${s.id}: invalid status "${s.status}"`);
          if (s.visitId !== note.id) failures.push(`${label}/${s.id}: visitId "${s.visitId}" does not match owning visit (AVS is Visit-owned)`);
          if (!Number.isSafeInteger(s.version) || s.version < 1) failures.push(`${label}/${s.id}: version ${JSON.stringify(s.version)} must be a safe integer >= 1`);
          if (s.status !== "draft") {
            if (!s.finalizedAt) failures.push(`${label}/${s.id}: ${s.status} without finalizedAt`);
            const text = [...(s.renderedAdvice || []), ...(s.clinicianAddedAdvice || [])].map((a) => a.text_zh).join("").trim();
            if (!text && !(s.todayCare || []).length) failures.push(`${label}/${s.id}: ${s.status} snapshot has no rendered patient text`);
            for (const a of s.renderedAdvice || []) {
              if (a.matchedTriggers) failures.push(`${label}/${s.id}: finalized advice still carries matchedTriggers (diagnostic metadata must not persist past finalize)`);
            }
          }
        }
        if (drafts.length > 1) failures.push(`${label}: ${drafts.length} concurrent drafts (max 1)`);
        if (finals.length > 1) failures.push(`${label}: ${finals.length} concurrent finalized versions (correction must supersede)`);
        const versions = snaps.map((s) => Number(s.version) || 0);
        if (new Set(versions).size !== versions.length) failures.push(`${label}: duplicate snapshot versions`);
        const fin = finals[0];
        if (fin) {
          for (const s of snaps) {
            if (s.status === "superseded" && !(Number(fin.version) > Number(s.version))) {
              failures.push(`${label}: finalized v${fin.version} is not strictly newer than superseded v${s.version}`);
            }
          }
          for (const d of drafts) {
            if (!(Number(d.version) > Number(fin.version))) failures.push(`${label}: draft v${d.version} must be strictly newer than finalized v${fin.version}`);
          }
        }
      }
    }
    return { ok: failures.length === 0, failures };
  }

  global.AcuTingAVS = {
    GENERATOR_VERSION,
    AVS_CATEGORIES,
    SAFETY_CANONICAL_TOKENS: SAFETY_ALIASES.map((a) => a.token),
    normalizeSafetyFlags,
    explainSafetyFlags,
    assessSafety,
    describeSafety,
    SAFETY_TEXT: { zh: { token: TOKEN_ZH, source: SOURCE_ZH, reason: REASON_ZH, phase: PHASE_ZH }, en: { token: TOKEN_EN, source: SOURCE_EN, reason: REASON_EN, phase: PHASE_EN } },
    draftWarnings,
    inferModalitiesFromText,
    resolveModalities,
    matchAdvice,
    buildMatchContext,
    buildDraftSnapshot,
    languageOf: langOf,
    englishMedName,
    setDraftLanguage,
    defaultLanguage,
    currentDraft,
    latestFinalized,
    upsertDraft,
    finalizeSnapshot,
    createCorrectionDraft,
    renderPatientHtml,
    renderPatientText,
    SHEET_CSS,
    canonicalizeForScan,
    findBannedTokens,
    checkPatientOutputSafety,
    avsHistoryExtends,
    checkAvsInvariants
  };
})(typeof window !== "undefined" ? window : globalThis);
