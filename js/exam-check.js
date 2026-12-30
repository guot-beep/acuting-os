/* exam-check.js — 西醫檢查建議 × 紅旗組合 × 轉診依據的純函式層(D38 第 1 期,Ting 2026-11-25「Approve D38」)。
 *
 * 零 DOM、node 可直接 require;真值表 scripts/validate-exam-render.js。
 * 畫面:app.js 的 SOAP「西醫檢查」區、紅旗框、轉診決定;js/preshift.js 診前單「本次要問」。
 *
 * 資料:ACUTING_KNOWLEDGE.clinicalExams(data/exams/clinical_exams.json)、
 *       ACUTING_KNOWLEDGE.redFlagPatterns(data/pathology/red_flag_patterns.json)、
 *       conditionCanon(cond.sign_symptom_ids)、symptoms(名稱/別名做文字比對)。
 *
 * 設計 §6:建議清單全部用推的(主訴 sym → 有這個 sym 的 cond → 支持這些 cond 的 exam),
 * 不存「主訴 → 檢查」清單。這是建議,不是必做;沒做不會出警告。
 *
 * 查不到時使用者看到什麼(每一種都明說,不靜默):
 *   if_positive 是 null               → TEXT.referralUnverified
 *   if_positive 有、action_tier 是 null → TEXT.tierNotStated(照樣列來源寫的下一步)
 *   檢查 id 在知識庫找不到              → TEXT.unknownExam + 原 id
 *   來源 id 在 sources 表找不到         → TEXT.unknownSource + 原 id(驗證器也擋)
 *   文字比對命中                        → 一律標「文字提到」+ 原句片段,由醫師判斷
 */
(function (global) {
  "use strict";

  const str = (v) => (v === null || v === undefined ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  const recs = (K, key) => arr(K && K[key] && K[key].records);

  const TEXT = {
    referralUnverified: "轉診條件未查證:這張檢查卡的來源沒有寫陽性之後怎麼做",
    tierNotStated: "分級:來源沒有寫轉介時效,不代填",
    unknownExam: "⊘ 知識庫找不到這個檢查",
    unknownSource: "⊘ 來源表找不到",
    viaText: "文字提到",
    viaLink: "症狀卡",
    notDiagnosis: "陽性不是診斷;下面只列來源寫的下一步。",
    rfpNotDiagnosis: "這是「該停下來想一想」的組合,不是診斷;下面只列來源寫的處置。",
    noSuggestion: "這些症狀卡還沒有連到任何檢查卡 —— 可以從下面「加一項檢查」手動加。",
  };

  const RESULTS = ["", "positive", "negative", "equivocal", "not_done"];
  const SIDES = ["", "L", "R", "B"];
  const SIDE_LABELS = { "": "—", L: "左", R: "右", B: "雙側" };
  const DECISIONS = ["", "referred", "asked_preceptor", "not_now"];
  const DECISION_LABELS = {
    "": "還沒決定",
    referred: "已轉診",
    asked_preceptor: "已問 preceptor",
    not_now: "暫不轉(寫原因)",
  };

  function examFile(K) { return (K && K.clinicalExams) || { records: [], sources: {} }; }
  function patternFile(K) { return (K && K.redFlagPatterns) || { records: [], sources: {} }; }
  function examById(K, id) { return recs(K, "clinicalExams").find((e) => e.id === id) || null; }
  function patternById(K, id) { return recs(K, "redFlagPatterns").find((p) => p.id === id) || null; }

  function isRetired(rec) {
    if (!rec) return true;
    return rec.deprecated === true || rec.status === "deprecated" || rec.review_status === "deprecated" || !!rec.replaced_by;
  }

  function resultLabel(K, result) {
    const v = examFile(K).result_vocabulary || {};
    return (v[str(result)] && v[str(result)].zh) || str(result);
  }
  function tierLabel(K, tier) {
    const v = examFile(K).action_tier_vocabulary || {};
    return tier && v[tier] ? v[tier].zh : "";
  }

  function resolveSource(file, srcId) {
    const s = (file && file.sources && file.sources[srcId]) || null;
    if (!s) return { id: srcId, missing: true, label: `${TEXT.unknownSource} ${srcId}`, url: "" };
    return { id: srcId, missing: false, label: [s.org, s.title].filter(Boolean).join(" · "), url: str(s.url), updated: str(s.updated), retrieved_at: str(s.retrieved_at) };
  }

  // ---- 文字比對(跟診前單同一種作法:標「文字提到」並附原句) ----------------------
  /* 否定句判讀(ARCH-P1-06)。同一支函式也餵紅旗,所以兩種錯不對稱:
   * 多提示一項檢查只是吵,把真症狀當成「沒有」會漏掉紅旗。
   * → 整串看得懂是「否定 + 並列症狀」才算否定,看不懂一律照樣提示。
   * 刻意不當否定詞:rule out / r/o / 排除(還在懷疑,不是沒有)、no new / 不只。 */
  const HARD_STOP = /[.;!?。；！？\n\r]/;
  // 強否定詞後面一定接症狀清單;弱否定詞(無/沒/no)後面常是別的話(無汗、沒胃口、no relief)。
  const STRONG = "\\b(?:denies|denied|deny|denying|negative\\s+for|free\\s+of|absence\\s+of)\\b\\s*[:：]?|否認|否认|未見|未见|不伴有?|無伴有?";
  const WEAK = "\\b(?:no|without)\\b|(?:並|并)?(?<!有)(?:沒有|没有)|(?:並|并)?(?<![有四])[無无](?![力法汗名意論论奈緣缘故比])|(?<!有)[沒没](?!有)";
  const NEXT_ONLY = "\\bnot\\b|(?<![動动])不(?!伴)";          // 只否定緊接的那個詞,不往後延伸
  const CUES = new RegExp(`(${STRONG})|(${WEAK})|(${NEXT_ONLY})`, "ig");
  const DOUBLE_NEG = /(?:\b(?:not|cannot|never|no\s+longer)|n['’]t)\s+(?:\w+\s+)?$|(?:不|非|無法|无法|沒有|没有|沒|没|未|不能|不是)\s*$/i;
  const PIVOT = /\b(?:but|however|except|although|though|yet|still|only|just|other\s+than|besides|apart\s+from|aside\s+from|reports?|endorses?|complain\w*|presents?|has|have|had|is|are|was|were|notes|admits|now|currently|patient|pt)\b|但|不過|不过|惟|然而|仍|除了|除外|只|僅|仅|卻|却|反而|而且|且|伴|出現|出现|主訴|主诉|合併|合并|患者|本人|目前|今日|有/i;
  const SEP = /\s*(?:(?:[,，、\/&]|\b(?:and|or|nor)\b|[或與与及和])\s*)+/gi;
  const OR = /\b(?:or|nor)\b|或/i;
  const MOD = "any|significant|obvious|acute|associated|unilateral|bilateral|left|right|upper|lower|extremity|extremities|limb|leg|arm|hand|foot|facial|calf|任何|明顯|明显|急性|的|上肢|下肢|四肢|肢體|肢体|單側|单侧|雙側|双侧|左側?|左侧|右側?|右侧";
  const MOD_WEAK = new RegExp(`^(?:\\s|${MOD})*$`, "i");
  const MOD_STRONG = new RegExp(`^(?:\\s|${MOD}|severe|嚴重|严重)*$`, "i");
  const SIDE_FIRST = /^\s*(?:left|right|左|右)/i;
  // 清單前面每一項都要是認得的症狀名,後面的才跟著算否定(「否認用藥、胸痛」「未見好轉、胸痛」不算)。
  const ITEM = /(?:pain|aches?|headaches?|swelling|weakness|numbness|tingling|fevers?|chills|nausea|vomiting|diarrhea|dizziness|vertigo|tinnitus|hearing loss|vision loss|diplopia|shortness of breath|dyspnea|cough|rash|bleeding|hematochezia|melena|weight loss|dysarthria|dysphagia|ataxia|constipation|obstipation|facial droop|incontinence|edema|palpitations?|syncope|痛|麻|麻木|腫|肿|腫脹|肿胀|水腫|水肿|無力|无力|發燒|发烧|發熱|发热|畏寒|惡寒|恶寒|噁心|恶心|嘔吐|呕吐|腹瀉|腹泻|頭暈|头晕|眩暈|眩晕|耳鳴|耳鸣|咳嗽|便血|血便|出血|呼吸困難|呼吸困难|心悸)$/i;
  // 外傷跟頸痛等配對就是紅旗,「無外傷、頸痛」含糊 → 只有明寫「或」的清單才讓外傷帶著後面一起否定。
  const TRAUMA = /(?:trauma|injury|外傷|外伤)$/i;
  // 清單後段帶著病程或變化 → 那是在描述現在的症狀,不是在列「沒有」。
  const ONGOING = /\bx\s*\d|\b(?:for|since|when|while|after|worse\w*|started|began|today|yesterday|ongoing|constant|persistent|present|daily)\b|\d+\s*(?:d|days?|wks?|weeks?|mos?|months?|hrs?|hours?)\b|[一二兩两三四五六七八九十半幾几數数\d]+\s*(?:天|日|週|周|個?月|个月|年|小時|小时)|\bsevere\b|明顯|明显|劇烈|剧烈|嚴重|严重|加重|加劇|加剧|變嚴重|变严重|持續|持续|反覆|反复|昨|今|剛|刚|開始|开始/i;
  const POST_NEG = /^\s*(?:[(（]\s*[-−–]\s*[)）]|[(（]?(?:陰性|阴性)[)）]?|[:：]\s*(?:none|no|negative|denied|無|无|沒有|没有|否認|否认|陰性|阴性)|(?<=\s)(?:negative|absent|denied))(?=\s*(?:[,，、\/]|$|(?:and|or)\b))/i;
  const PLUS = /[(（]\s*\+\s*[)）]/;
  const FAMILY_HEAD = /^\s*(?:family\s+history\b|fhx?\b|家族(?:病)?史)/i;
  const RELATIVE = /\b(?:father|mother|brother|sister|parents?|grand\w+|aunt|uncle)\b|父|母|兄|弟|姊|姐|妹|祖|family\s+history\s+of/i;
  const YEARS_AGO = /\b\d+\s+years?\s+ago\b|[一二兩两三四五六七八九十幾几數数\d]+\s*年前/i;
  const RESOLVED = /(?<!not\s|never\s|not\sfully\s|never\sfully\s)\b(?:fully\s+)?resolved\b|(?<![未沒没不])(?:已|完全)(?:經|经)?(?:痊癒|痊愈|恢復|恢复|緩解|缓解)/i;
  const ACTIVE = /\b(?:current\w*|now|flar\w*|worse\w*|active|again|recur\w*|today|still|ongoing|since)\b|今|目前|現在|现在|加重|復發|复发|又|再|仍|近日|最近/i;

  // t[start..end) 這個詞在原文裡是不是被說成「沒有」(或只屬於家人/多年前已好)
  function isNegated(t, start, end) {
    let from = start, to = end;
    while (from > 0 && start - from < 400 && !HARD_STOP.test(t[from - 1])) from--;   // 上限只防長文變慢;超過就當看不懂
    while (to < t.length && to - end < 400 && !HARD_STOP.test(t[to])) to++;
    const pre = t.slice(from, start), post = t.slice(end, to), clause = t.slice(from, to);
    if (POST_NEG.test(post) && !PLUS.test(clause)) return true;

    if (FAMILY_HEAD.test(clause) && RELATIVE.test(pre.split(/[,，]/).pop()) && !/\b(?:patient|pt)\b|患者|病人|本人/i.test(clause) && !ONGOING.test(post)) return true;
    const phrase = pre.split(/[,，]/).pop() + t.slice(start, end) + post.split(/[,，]/)[0];   // 這個詞所在的那一小段
    if (YEARS_AGO.test(phrase) && RESOLVED.test(post) && !ACTIVE.test(clause)) return true;

    let cue = null, m;
    CUES.lastIndex = 0;
    while ((m = CUES.exec(pre))) cue = { at: m.index, end: m.index + m[0].length, strong: !!m[1], nextOnly: !!m[3], en: /[a-z]/i.test(m[0]) };
    if (!cue || (start - from >= 400 && cue.at < 20) || DOUBLE_NEG.test(pre.slice(0, cue.at))) return false;
    const body = pre.slice(cue.end);
    if (cue.nextOnly) return !body.trim();
    if (PIVOT.test(body)) return false;

    const items = body.split(new RegExp(SEP.source, "gi")), seps = body.match(SEP) || [];
    const own = items.pop();
    if (!(cue.strong ? MOD_STRONG : MOD_WEAK).test(own)) return false;
    if (!items.length) return true;                                    // 否定詞直接接這個症狀
    if (!items.every((x) => ITEM.test(x.trim()) || TRAUMA.test(x.trim()))) return false;

    // 同一串清單後面還剩什麼:到轉折或下一個否定詞為止
    let rest = post;
    for (const re of [PIVOT, new RegExp(CUES.source, "i")]) { const x = rest.search(re); if (x >= 0) rest = rest.slice(0, x); }
    const tail = rest.replace(new RegExp("(?:" + SEP.source + ")$", "i"), "");
    const all = seps.concat(tail.match(SEP) || []);
    const endsWithOr = OR.test(all[all.length - 1]);                  // 「A, B, or C」整串才算;「A or B, C」的 C 是另一件事
    if (!endsWithOr && items.some((x) => TRAUMA.test(x.trim()))) return false;
    if (!cue.strong && seps.some((x) => /\band\b|&|[與与及和]/i.test(x))) return false;   // 「無發燒及胸痛」含糊
    if (!seps.some((x) => /[,，]/.test(x))) return !ONGOING.test(rest.split(/[,，]/)[0]);
    // 逗號最含糊(「無胸痛,左小腿腫」是一有一無):要以「或」收尾,或英文 denies 用逗號列了三項以上,才當成同一串
    if (ONGOING.test(rest)) return false;
    if (SIDE_FIRST.test(own) && !OR.test(seps[seps.length - 1])) return false;
    return endsWithOr || (cue.strong && cue.en && all.length >= 2 && !all.some((x) => OR.test(x)));
  }

  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  function textHits(text, terms) {
    const t = str(text);
    if (!t) return [];
    const hits = [];
    for (const term of arr(terms)) {
      const raw = str(term).trim();
      if (!raw) continue;
      const ascii = /^[\x00-\x7f]+$/.test(raw);
      const re = ascii ? new RegExp(`\\b${escRe(raw)}\\b`, "ig") : new RegExp(escRe(raw), "g");
      let m;
      while ((m = re.exec(t))) {
        if (isNegated(t, m.index, m.index + m[0].length)) continue;
        const start = Math.max(0, m.index - 12);
        const end = Math.min(t.length, m.index + m[0].length + 12);
        hits.push({ term: raw, snippet: (start > 0 ? "…" : "") + t.slice(start, end).replace(/\s+/g, " ") + (end < t.length ? "…" : "") });
        break;
      }
      if (hits.length) break;
    }
    return hits;
  }

  // 症狀卡名稱/別名出現在文字裡 → 當作「文字提到」的 sym(建議用;不寫回表單)
  function symIdsFromText(K, text) {
    const out = [];
    for (const s of recs(K, "symptoms")) {
      const terms = [s.name_zh, ...arr(s.aliases_zh)].filter((x) => str(x).length >= 2);
      const termsEn = [s.name_en, ...arr(s.aliases_en)].filter((x) => str(x).length >= 4);
      const h = textHits(text, terms.concat(termsEn));
      if (h.length) out.push({ symId: s.id, via: "text", snippet: h[0].snippet, term: h[0].term });
    }
    return out;
  }

  // ---- 建議檢查:sym → cond(sign_symptom_ids)→ exam(supports_condition_ids) ----------
  function suggestExams(K, { symIds = [], text = "" } = {}) {
    const exams = recs(K, "clinicalExams").filter((e) => !isRetired(e));
    const conds = recs(K, "conditionCanon");
    const symName = (id) => { const s = recs(K, "symptoms").find((x) => x.id === id); return s ? s.name_zh : id; };
    const linked = arr(symIds).map((id) => ({ symId: id, via: "link" }));
    const linkedSet = new Set(linked.map((x) => x.symId));
    const fromText = symIdsFromText(K, text).filter((x) => !linkedSet.has(x.symId));
    const triggers = linked.concat(fromText);
    const groups = [];
    for (const c of conds) {
      if (isRetired(c)) continue;
      const via = triggers.filter((t) => arr(c.sign_symptom_ids).includes(t.symId));
      if (!via.length) continue;
      const ex = exams.filter((e) => arr(e.supports_condition_ids).includes(c.id));
      if (!ex.length) continue;
      groups.push({
        condId: c.id,
        condName: str(c.name_zh) || c.id,
        via: via.map((v) => ({ ...v, symName: symName(v.symId) })),
        exams: ex,
      });
    }
    return { groups, triggerCount: triggers.length };
  }

  // ---- 紅旗組合 -------------------------------------------------------------------
  function matchGroup(g, symSet, text) {
    const sym = arr(g.any_of_sym).find((id) => symSet.has(id));
    if (sym) return { matched: true, via: "link", evidence: sym };
    const h = textHits(text, g.any_of_text);
    if (h.length) return { matched: true, via: "text", evidence: h[0].snippet, term: h[0].term };
    return { matched: false };
  }

  function matchPatterns(K, { symIds = [], text = "" } = {}) {
    const symSet = new Set(arr(symIds));
    const hits = [];
    for (const p of recs(K, "redFlagPatterns")) {
      if (isRetired(p)) continue;
      const groups = arr(p.requires_all).map((g) => ({ key: g.key, label_zh: g.label_zh, note_zh: str(g.note_zh), confirm_zh: g.confirm_zh, prompts_partial: !!g.prompts_partial, ...matchGroup(g, symSet, text) }));
      const n = groups.filter((g) => g.matched).length;
      if (!n) continue;
      if (n === groups.length) hits.push({ pattern: p, status: "full", groups });
      else if (groups.some((g) => g.matched && g.prompts_partial)) hits.push({ pattern: p, status: "partial", groups });
    }
    const order = { emergency_referral: 0, urgent_referral: 1, routine_referral: 2 };
    hits.sort((a, b) => (a.status === b.status ? 0 : a.status === "full" ? -1 : 1) || (order[a.pattern.tier] ?? 9) - (order[b.pattern.tier] ?? 9));
    return hits;
  }

  // ---- 轉診依據:陽性檢查 + 完整命中的紅旗組合 ---------------------------------------
  function referralItems(K, { examFindings = [], patternHits = [] } = {}) {
    const items = [];
    const ef = examFile(K);
    for (const f of arr(examFindings)) {
      if (str(f.result) !== "positive") continue;
      const e = f.examId ? examById(K, f.examId) : null;
      if (!e) {
        items.push({ kind: "exam", id: str(f.examId), name: str(f.nameText) || str(f.examId), side: str(f.side), unknown: !!f.examId, unverified: true, tier: null, text: f.examId ? `${TEXT.unknownExam}:${f.examId}` : TEXT.referralUnverified, sources: [] });
        continue;
      }
      const ip = e.if_positive;
      items.push({
        kind: "exam",
        id: e.id,
        name: e.name_zh,
        side: str(f.side),
        unverified: !ip,
        tier: ip ? ip.action_tier || null : null,
        context: ip ? str(ip.context_zh) : "",
        text: ip ? str(ip.text_zh) : TEXT.referralUnverified,
        sources: ip ? arr(ip.sources).map((s) => resolveSource(ef, s)) : [],
      });
    }
    const pf = patternFile(K);
    for (const h of arr(patternHits)) {
      if (h.status !== "full") continue;
      const p = h.pattern;
      items.push({
        kind: "rfp",
        id: p.id,
        name: p.name_zh,
        unverified: false,
        tier: p.tier || null,
        suspect: arr(p.suspect_condition_ids).map((id) => { const c = recs(K, "conditionCanon").find((x) => x.id === id); return c ? c.name_zh : id; }).concat(p.suspect_text_zh ? [p.suspect_text_zh] : []),
        text: str(p.action_zh),
        sources: arr(p.sources).map((s) => resolveSource(pf, s)),
        groups: h.groups,
      });
    }
    return items;
  }

  // 診前單「本次要問」:上一診陽性但轉診決定還空著;上一診紅旗只命中一半(要確認的問題)。
  function previsitQuestions(K, note) {
    const out = [];
    if (!note) return out;
    const findings = arr(note.examFindings);
    const decision = (note.referralDecision && str(note.referralDecision.status)) || "";
    for (const f of findings) {
      if (str(f.result) !== "positive") continue;
      const e = f.examId ? examById(K, f.examId) : null;
      const name = e ? e.name_zh : (str(f.nameText) || str(f.examId));
      if (!decision) out.push({ kind: "exam_positive_undecided", text: `上次 ${name}${f.side ? `(${SIDE_LABELS[f.side] || f.side})` : ""} 陽性 → 轉診決定還沒記:轉了嗎?`, examId: str(f.examId) });
    }
    if (decision === "not_now") out.push({ kind: "referral_not_now", text: `上次轉診決定是「暫不轉」${note.referralDecision.reasonText ? `(${note.referralDecision.reasonText})` : ""} —— 這次要再評估嗎?` });
    const hits = matchPatterns(K, { symIds: arr(note.symptomLinks), text: [note.subjective, note.objective].map(str).join("\n") });
    for (const h of hits) {
      if (h.status === "full") {
        if (!decision) out.push({ kind: "rfp_full_undecided", text: `上次紀錄符合紅旗組合「${h.pattern.name_zh}」,轉診決定還沒記。`, patternId: h.pattern.id });
        continue;
      }
      const ask = h.groups.filter((g) => !g.matched).map((g) => g.confirm_zh).filter(Boolean);
      if (ask.length) out.push({ kind: "rfp_partial", text: `確認(紅旗「${h.pattern.name_zh}」只符合一半):${ask.join(" ")}`, patternId: h.pattern.id });
    }
    return out;
  }

  function normalizeFinding(f) {
    if (!f || typeof f !== "object") return null;
    const examId = str(f.examId).trim();
    const nameText = str(f.nameText).trim();
    if (!examId && !nameText) return null;
    return {
      id: str(f.id),
      examId,
      nameText,
      result: RESULTS.includes(str(f.result)) ? str(f.result) : "",
      side: SIDES.includes(str(f.side)) ? str(f.side) : "",
      note: str(f.note).trim(),
    };
  }

  function normalizeDecision(d) {
    const v = d && typeof d === "object" ? d : {};
    return {
      status: DECISIONS.includes(str(v.status)) ? str(v.status) : "",
      reasonText: str(v.reasonText).trim(),
      basisIds: arr(v.basisIds).map(str).filter(Boolean),
      decidedAt: str(v.decidedAt),
    };
  }

  const api = {
    TEXT, RESULTS, SIDES, SIDE_LABELS, DECISIONS, DECISION_LABELS,
    examById, patternById, isRetired, resultLabel, tierLabel, resolveSource,
    isNegated, textHits, symIdsFromText, suggestExams, matchPatterns, referralItems, previsitQuestions,
    normalizeFinding, normalizeDecision,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingExamCheck = api;
})(typeof window !== "undefined" ? window : globalThis);
