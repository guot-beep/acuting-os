/**
 * knowledge.js — renders real records from the knowledge shards
 * (data/generated/knowledge_{core,ref,rx,mm,dx,pat}.js) into the Formula,
 * Condition, Sources, and Quality sections. The shards merge into ONE
 * globalThis.ACUTING_KNOWLEDGE and `const K` below captures it once at eval —
 * every shard <script> must stay ahead of this file in index.html.
 *
 * Source of truth: data/herbs/formulas.json, data/pathology/conditions.json,
 * data/sources/source_registry.json, data/audits/missing_report.json.
 * Edit those, run `node scripts/build-data.js`, refresh.
 */
(function () {
  const K = globalThis.ACUTING_KNOWLEDGE;
  const CONTENT_MODE_KEY = "acuting-content-mode-v1";

  function el(id) { return document.getElementById(id); }

  /* 2026-09-07 包 C(渲染成本):把 4014 行 condition 那條 lazy render 抽成一句共用的。
     實測(docs/audits/RENDER_COST_2026-09-07.md):八個知識分頁的清單全部在開機期
     一起塞進 DOM,不管使用者停在哪一頁都一樣——herb 6,229 + symptom 5,399 +
     comparison 3,017 + formula 2,553 + pharm 801 = 17,999 個節點,佔開機 34,882 的 51.6%,
     而使用者一次只看得到其中一頁。而且這筆帳不是只付一次:router.js 的 activate()
     每次切分頁都要對所有 section 切 hidden,文件越大每一次切換越貴(踩過 condition
     之後回首頁從 277ms 漲到 785ms)。2026-08-12 condition 那條的理由(手機因 DOM
     過重被系統清空頁面)對另外五個分頁一字不差地成立。

     為什麼掛 hashchange 而不是 IntersectionObserver:app.js 的 openGlobalResult
     用 goToSection() → hashchange → requestAnimationFrame 去找卡片(app.js:1417/1465),
     hashchange 的監聽器保證跑在下一個 frame 之前,rAF 才找得到;IntersectionObserver
     是 frame 之後才回呼,會讓那條路變成「按了沒反應」。

     渲染失敗時使用者看到什麼:grid 留空(不是假訊息),而且打開那一頁立刻看得見;
     render() 丟例外時 rendered 不會被設成 true,下次進頁會再試一次(審查 M4)。

     回傳值是「已經畫過才重畫」的函式,給語言切換(acuting:content-mode)用:以前四個 grid 的
     content-mode 監聽器在開機期就掛好,人在首頁按一下 Public EN,五個 grid 全畫回來,
     省下的 17,999 個節點當場回去 73%(審查 M1 實測 16,883 → 30,130)。沒畫過的頁不需要重譯,
     第一次進頁時 render 會讀當下的語言。
     接線由 scripts/validate-lazy-grid-wiring.js 守:樣板留空的容器一定要有這個呼叫,ws 名字一定在 router 的 WORKSPACES 裡。 */
  function renderWhenWorkspaceOpens(ws, render) {
    let rendered = false;
    const run = () => {
      if (rendered) return;
      const active = document.body.dataset.activeWs;
      /* fail-open:index.html 的 section 沒有預設 hidden,是 router.js 執行時才收起來的。
         router.js 沒載到(defer 失敗)時 data-active-ws 從頭到尾不存在、所有 section
         同時攤開,「等切到那一頁」就永遠不會發生 —— 那會變成整頁清單無聲留白。
         這種情況一律照舊全部畫出來,寧可慢也不要騙人。 */
      if (active !== undefined && active !== ws) return;
      try {
        render();
        rendered = true;
      } catch (e) {
        console.error(`AcuTing: ${ws} 清單第一次渲染失敗,下次進頁會重試`, e);
        throw e;
      }
    };
    run();                                        // 開站網址就是那一頁 → 立刻畫
    window.addEventListener("hashchange", run);   // router.js 先跑,activeWs 已經更新
    return () => { if (rendered) render(); };     // 語言切換:畫過的才重畫
  }

  /* 歸經要讀哪一欄(2026-09-07,包 D 審讀 HIGH #1):三個欄位裡只有 channels_zh(288/357 有 field_sources)
     與 tcm_properties.meridian_tropism_zh(77 筆有來源)是有來源的;channels_entered 282 筆一筆來源都沒有
     (source_hint 只寫「Bensky Materia Medica: <分類>」),而且 126 味與 channels_zh 不同 —— 黃耆被寫成歸六經。
     以前表頭先讀 channels_entered、chip 先讀 props,同一張卡兩處講不同的事(31 張)。
     現在表頭 / chip / 清單卡三處同一條鏈:有來源的先,沒有來源的墊底。 */
  function herbChannelsZh(record) {
    const props = (record && record.tcm_properties) || {};
    const pick = [props.meridian_tropism_zh, record && record.channels_zh, record && record.channels_entered]
      .find((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v)));
    return pick || [];
  }
  function isEnglishMode() {
    try {
      return (document.body && document.body.dataset && document.body.dataset.contentMode === "english") || (typeof localStorage !== "undefined" && localStorage && localStorage.getItem(CONTENT_MODE_KEY) === "english");
    } catch (e) {
      return false;
    }
  }
  function modeText(bilingual, english) {
    return isEnglishMode() ? english : bilingual;
  }
  // Keep source text verbatim. Never infer a translation or pair independent lists.
  function originalText(value) {
    return isEnglishMode() && /[\u3400-\u9fff]/.test(value) ? "Original text: Chinese · " + value : value;
  }
  function categoryText(value) {
    if (!isEnglishMode()) return value;
    const parts = value.split(" / ");
    return /[\u3400-\u9fff]/.test(parts[0]) && /^[a-z]/i.test(parts[1] || "") ? parts.slice(1).join(" / ") : originalText(value);
  }
  function displayLabel(zh, en, fallback = "") {
    const cleanZh = String(zh || "").trim();
    const cleanEn = String(en || "").trim();
    if (isEnglishMode()) return originalText(cleanEn || cleanZh || fallback);
    return cleanZh && cleanEn && cleanZh !== cleanEn ? `${cleanZh} \u00B7 ${cleanEn}` : (cleanZh || cleanEn || fallback);
  }
  function applyKnowledgeModeText() {
    const formulaFilter = el("formulaFilter");
    if (formulaFilter) formulaFilter.placeholder = modeText("搜尋方劑、拼音、分類、證型、現代標籤… Search formula, pinyin, category, pattern...", "Search formulas, pinyin, category, patterns, modern tags...");
    const herbFilter = el("herbFilter");
    if (herbFilter) herbFilter.placeholder = modeText("搜尋中藥、拼音、功效、主治、方劑… Search herb, pinyin, action, indication...", "Search herbs, pinyin, actions, indications, formulas...");
    const comparisonFilter = el("comparisonFilter");
    if (comparisonFilter) comparisonFilter.placeholder = modeText("搜尋鑑別表、證型、比較軸… Search comparison, pattern, axis", "Search comparisons, patterns, axes...");
    const conditionFilter = el("conditionFilter");
    const pharmFilter = el("pharmFilter");
    if (pharmFilter) pharmFilter.placeholder = modeText("搜尋藥名、分類、機轉、適應症、記憶法…", "Search drugs, class, mechanism, indications, mnemonics…");
    if (conditionFilter) conditionFilter.placeholder = modeText("搜尋病名、證型、別名、拼音、ICD...", "Search diagnosis names, patterns, aliases, pinyin, ICD...");
    for (const [id, zh, en] of [["formulaFilter","篩選方劑 Filter formulas","Filter formulas"],["herbFilter","篩選中藥 Filter herbs","Filter herbs"],["conditionFilter","篩選病症 Filter conditions","Filter conditions"]]) {
      el(id)?.setAttribute("aria-label", modeText(zh, en));
    }
    for (const [kind, zh, en] of [["formula","方劑分類篩選","Formula categories"],["herb","中藥分類篩選","Herb categories"],["pharm","西藥分類篩選","Drug categories"]]) {
      el(kind+"CatChips")?.setAttribute("aria-label",modeText(zh,en));
    }
  }
  document.addEventListener("acuting:content-mode", applyKnowledgeModeText);
  // 印字的唯一出口:內部代號、欄位名、檔案路徑在這裡換成讀者看得懂的字(js/reader-text.js)。
  // 整個值就是一個代號時不動(那是連結用的 id);沒載入那支就照原文印。
  const READER = typeof window !== "undefined" && window.AcuTingReaderText;
  const readerSource = (text) => (READER ? READER.source(text, { english: contentMode === "english" }) : String(text == null ? "" : text));
  function esc(v) {
    return String(v == null ? "" : typeof READER === "object" ? READER.plain(v) : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function tag(t) { return `<span class="k-tag">${esc(t)}</span>`; }
  function asList(values) {
    if (Array.isArray(values)) return values;
    if (values == null || values === "") return [];
    return [values];
  }

  /* Modern application tags were rendering as raw snake_case keys — common_cold,
     uri, chills_body_ache_context. Those are internal identifiers, not content.
     data/config/modern_application_vocabulary.json maps every tag to a bilingual
     label plus a type, so a tag can be shown properly and routed to the right
     section. Source strings are never renamed (DECISIONS D1); resolution happens
     here at display time, which also collapses the ~18 cough / cough_context
     duplicate pairs onto one concept. */
  const MODERN_VOCAB = (() => {
    const v = K && K.modernApplicationVocabulary;
    const byKey = new Map();
    (v && v.concepts ? v.concepts : []).forEach((c) => {
      byKey.set(c.id, c);
      (c.aliases || []).forEach((a) => byKey.set(a, c));
    });
    return byKey;
  })();

  /* Bidirectional browsing: tap any tag and see everything carrying it.
     Filtering on the concept, not the raw string, is what makes this correct -
     搜尋「感冒」would otherwise miss records tagged uri or chills_body_ache_context,
     since those are aliases of the same concept. Same pattern as the 特定穴
     filter on the point directory. */
  let activeConcept = null;
  const conceptListeners = new Set();
  function setActiveConcept(id) {
    activeConcept = activeConcept === id ? null : id;
    conceptListeners.forEach((fn) => fn());
  }
  function recordHasConcept(tags, conceptId) {
    if (!conceptId) return true;
    return (tags || []).some((t) => resolveModernTag(t).id === conceptId);
  }
  function conceptLabel(id) {
    const c = MODERN_VOCAB.get(id);
    if (!c) return id;
    return displayLabel(c.name_zh, c.name_en, id);
  }
  function activeConceptBar() {
    if (!activeConcept) return "";
    return `<div class="k-active-filter">${esc(modeText("篩選中", "Filtering"))} <strong>${esc(conceptLabel(activeConcept))}</strong>
      <button type="button" data-concept-clear>${esc(modeText("清除 Clear", "Clear"))}</button></div>`;
  }
  document.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-concept-id]");
    if (chip) { setActiveConcept(chip.dataset.conceptId); return; }
    if (e.target.closest("[data-concept-clear]")) { setActiveConcept(null); }
    // 我的病例 row → open that case in the case workspace. app.js owns the store
    // and the navigation; this only asks.
    const caseBtn = e.target.closest("[data-case-open]");
    if (caseBtn && window.AcuTingCases && window.AcuTingCases.open) {
      document.querySelector("[data-detail-close]")?.click();   // same idiom the formula chips use
      window.AcuTingCases.open(caseBtn.dataset.caseOpen);
    }
  });

  function resolveModernTag(raw) {
    const hit = MODERN_VOCAB.get(String(raw));
    if (hit) return hit;
    // Unmapped tag: still never show the raw key. Humanise it and flag it.
    const label = String(raw || "").replace(/_context$/, "").replace(/_/g, " ").trim();
    return { id: String(raw), name_zh: "", name_en: label.charAt(0).toUpperCase() + label.slice(1), type: "unmapped" };
  }

  /* Renders modern tags grouped by type. Conditions and symptoms show; TCM
     patterns are labelled as patterns because they were mis-filed here and are
     not modern applications; internal workflow states never render at all. */
  function modernTagChips(values) {
    const groups = { condition: [], symptom: [], pattern: [], unmapped: [] };
    (values || []).forEach((raw) => {
      const c = resolveModernTag(raw);
      if (c.type === "internal") return;
      (groups[c.type] || groups.unmapped).push(c);
    });
    const dedupe = (arr) => [...new Map(arr.map((c) => [c.id, c])).values()];
    const chip = (c, cls) => {
      const text = displayLabel(c.name_zh, c.name_en, c.id);
      const on = activeConcept === c.id ? " is-active" : "";
      return `<button type="button" class="k-modern-chip ${cls}${on}" data-concept-id="${esc(c.id)}"
        title="顯示所有含此項目的方劑與中藥">${esc(text)}</button>`;
    };
    const block = (labelZh, labelEn, arr, cls) => {
      if (!arr.length) return "";
      return `<div class="k-modern-group"><span class="k-modern-group-label">${esc(labelZh)} <small>${esc(labelEn)}</small></span>${dedupe(arr).map((c) => chip(c, cls)).join("")}</div>`;
    };
    const out = [
      block("現代病名", "Conditions", groups.condition, "is-condition"),
      block("症狀", "Symptoms", groups.symptom, "is-symptom"),
      block("證型", "TCM patterns", groups.pattern, "is-pattern"),
      block("其他", "Other", groups.unmapped, "is-unmapped")
    ].join("");
    return out || '<p class="k-detail-empty">—</p>';
  }

  function modernInlineChips(values, limit = 6) {
    const seen = new Set();
    const chips = [];
    (values || []).forEach((raw) => {
      const c = resolveModernTag(raw);
      if (c.type === "internal" || seen.has(c.id) || chips.length >= limit) return;
      seen.add(c.id);
      const on = activeConcept === c.id ? " is-active" : "";
      chips.push(`<button type="button" class="k-modern-chip is-inline ${c.type ? `is-${esc(c.type)}` : ""}${on}" data-concept-id="${esc(c.id)}">${esc(displayLabel(c.name_zh, c.name_en, c.id))}</button>`);
    });
    return chips.join("");
  }

  const EXTERIOR_CONTEXTS = [
    {
      id: "wind_cold",
      zh: "風寒感冒",
      en: "Wind-Cold cold",
      cls: "is-wind-cold",
      terms: ["風寒", "外感風寒", "寒邪襲表", "寒邪束表", "wind-cold", "wind cold"]
    },
    {
      id: "wind_heat",
      zh: "風熱感冒",
      en: "Wind-Heat cold",
      cls: "is-wind-heat",
      terms: ["風熱", "外感風熱", "溫病初起", "溫熱初起", "wind-heat", "wind heat"]
    },
    {
      id: "summerheat_damp",
      zh: "暑濕感冒",
      en: "Summerheat-Damp cold",
      cls: "is-summerheat-damp",
      terms: ["暑濕", "暑邪", "夏月", "陰暑", "summerheat", "summer heat"]
    },
    {
      id: "exterior_deficiency",
      zh: "表虛感冒",
      en: "Exterior-deficiency",
      cls: "is-exterior-deficiency",
      terms: ["表虛", "營衛不和", "exterior deficiency", "ying-wei"]
    },
    {
      id: "exterior_excess",
      zh: "表實感冒",
      en: "Exterior-excess",
      cls: "is-exterior-excess",
      terms: ["表實", "風寒表實", "exterior excess", "excess exterior"]
    },
    {
      id: "wind_cold_lung",
      zh: "風寒束肺",
      en: "Wind-Cold constraining Lung",
      cls: "is-wind-cold-lung",
      terms: ["風寒束肺", "外寒內飲", "寒飲", "咳吐清稀", "wind-cold cough", "cold-phlegm", "exterior cold with internal", "internal thin fluids"]
    }
  ];

  function recordTextForContext(record) {
    const fields = [
      record.category,
      record.category_zh,
      record.category_en,
      ...(record.condition_tags_zh || []),
      ...(record.condition_tags_en || []),
      ...(record.indications_zh || []),
      ...(record.indications_en || []),
      ...(record.pattern_focus_zh || []),
      ...(record.pattern_focus_en || []),
      ...(record.pattern_indications_zh || []),
      ...(record.pattern_indications_en || []),
      ...(record.syndromes_zh || []),
      ...(record.syndromes_en || [])
    ];
    return fields.filter(Boolean).join(" ").toLowerCase();
  }

  function exteriorContextChips(record) {
    const modern = [
      ...(record.modern_use_tags || []),
      ...(record.modern_clinical_use_tags || [])
    ].map((raw) => resolveModernTag(raw).id);
    const text = recordTextForContext(record);
    const hasColdSearchTag = modern.includes("common_cold") || /感冒|common cold|外感|表證|解表|release exterior/.test(text);
    if (!hasColdSearchTag) return "";
    const matched = EXTERIOR_CONTEXTS.filter((ctx) => ctx.terms.some((term) => text.includes(term.toLowerCase())));
    if (!matched.length) return `<span class="k-pattern-chip is-unspecified">${esc(modeText("感冒類：待辨風寒/風熱", "Cold/URI: pattern unspecified"))}</span>`;
    return matched.map((ctx) => `<span class="k-pattern-chip ${esc(ctx.cls)}">${esc(displayLabel(ctx.zh, ctx.en, ctx.id))}</span>`).join("");
  }
  /* 相關病名與證型 was printing raw ids (pattern.spleen_qi_deficiency). The
     registries already carry bilingual names — the pattern library has 脾氣虛 /
     Spleen Qi Deficiency — they were simply never resolved at display time. */
  const ENTITY_NAMES = (() => {
    const map = new Map();
    const add = (list) => {
      /* 2026-12-16 修 bug:原本取「物件裡第一個陣列」。K.symptoms 的第一個陣列是 policy
         (7 句政策文字),所以 154 張症狀卡從沒進這張表 —— 病症卡上 369 個症狀 chip
         全部走下面 entityLabel 的美化 fallback,只印英文 slug(sym.neck_pain →「Neck pain」)。
         有 records 一律先用 records。 */
      const arr = Array.isArray(list) ? list
        : (list && Array.isArray(list.records)) ? list.records
        : (list && Object.values(list).find(Array.isArray)) || [];
      arr.forEach((r) => { if (r && r.id) map.set(r.id, r); });
    };
    if (K) {
      add(K.patternLibrary);
      add(K.conditionCanon);
      add(K.conditions);
      add(K.tdisRegistry);
      add(K.symptoms);
      /* 2026-08-28 補 formulas / herbs / patternRegistry。
         entityLabel() 查不到就把 id 美化成像樣的名字(`formula.zhen_gan_xi_feng_tang`
         → 「Zhen gan xi feng tang」)—— 不會壞、不會紅燈、看起來還挺正常,
         所以沒人發現證型大卡上 **207 個代表方 chip 印的全是美化 slug 而不是方名**。
         實測補進來之後,264 個 id 裡只剩 12 個查不到,而那 12 個就是真懸空的
         (已由 entityCardExists() 標成 ⚠ 尚無卡)。
         patternRegistry 一併補:D10 說它才是 id 權威,只加 library 會漏掉 registry-only 的。 */
      add(K.formulas);
      add(K.herbs);
      add(K.patternRegistry);
    }
    return map;
  })();

  function entityLabel(id) {
    const r = ENTITY_NAMES.get(id);
    if (r) {
      const zh = r.name_zh || "";
      const en = r.name_en || "";
      return displayLabel(zh, en, id);
    }
    // Unknown id: humanise rather than expose the key.
    return String(id).replace(/^[a-z_]+\./, "").replace(/_/g, " ")
      .replace(/^\w/, (m) => m.toUpperCase());
  }

  function entityKindLabel(id) {
    const p = String(id).split(".")[0];
    return p === "pattern" ? modeText("證型","Pattern") : p === "eastern_disease" ? modeText("中醫病名","TCM disease")
      : p === "western_condition" || p === "cond" ? modeText("西醫病名","Biomedical diagnosis") : "";
  }

  function entityChips(ids) {
    const list = (ids || []).filter(Boolean);
    if (!list.length) return '<p class="k-detail-empty">—</p>';
    return list.map((id) => {
      const kind = entityKindLabel(id);
      return `<span class="k-entity-chip">${kind ? `<small>${esc(kind)}</small>` : ""}${esc(entityLabel(id))}</span>`;
    }).join("");
  }

  /* sym.* chips. An id with no card behind it says so, rather than rendering
     as if a symptom card existed (only 3 sym.* records exist today). */
  const SYMPTOM_IDS = new Set((((K && K.symptoms && K.symptoms.records) || [])).map((r) => r.id));
  function symptomChips(ids) {
    const list = (ids || []).filter(Boolean);
    if (!list.length) return "";
    return list.map((id) => SYMPTOM_IDS.has(id)
      ? `<span class="k-entity-chip"><small>${modeText("症狀", "Symptom")}</small>${esc(entityLabel(id))}</span>`
      : `<span class="k-entity-chip is-unresolved" title="${esc(id)} — ${modeText("尚無症狀卡 / no symptom card yet","No symptom card yet")}"><small>${modeText("症狀", "Symptom")}</small>${esc(entityLabel(id))} ⚠</span>`
    ).join("");
  }

  /* 有沒有那張卡,決定 chip 長什麼樣 —— 沿用上面 symptomChips 的作法。
     為什麼非標不可:entityLabel() 對未知 id 是**把 slug 美化**
     (`formula.shi_wei_san` → 「Shi wei san」),所以不標的話,一個不存在的卡
     會渲染得跟真的一模一樣。2026-08-28 實測證型大卡上:代表方劑 207 個引用有 5 個是這種,
     西醫對應 57 個裡有 7 個。 */
  const FORMULA_CARD_IDS = new Set((((K && K.formulas && K.formulas.records) || [])).map((r) => r.id));
  const CONDITION_CARD_IDS = new Set((((K && K.conditionCanon && K.conditionCanon.records) || [])).map((r) => r.id));
  function entityCardExists(id) {
    const ns = String(id).split(".")[0];
    if (ns === "formula") return FORMULA_CARD_IDS.has(id);
    if (ns === "cond") return CONDITION_CARD_IDS.has(id);
    return true;   // 沒有登記表可查的命名空間不妄下判斷,維持原樣
  }
  function unresolvedChipAttrs(id, whatZh, whatEn) {
    return ` class="k-entity-chip is-unresolved" title="${esc(String(id))} — ${esc(whatZh)} / ${esc(whatEn)}"`;
  }

  /* ⚠ LABEL RESOLVERS — DO NOT let a render-site rewrite drop these calls.
     Raw snake_case keys must NEVER reach the screen. If you rewrite a section
     that shows a comparison_group or safety_flags, keep the resolver call.
     (comparisonGroupLabel was lost once in a merge and shipped raw keys.) */
  const COMPARE_VOCAB = new Map(
    ((K && K.comparisonGroupVocabulary && K.comparisonGroupVocabulary.groups) || []).map((g) => [g.id, g])
  );
  /* 方歌 — the rhymed mnemonic for the formula. Not every formula has one, and
   * Ting asked for it to appear only when we actually have it, so this renders
   * nothing at all rather than a 待補 placeholder. */
  function formulaSongSection(record) {
    const song = usableText(record.formula_song_zh || record.formula_song || record.fang_ge_zh);
    if (!song) return "";
    const note = usableText(record.formula_song_source_zh);
    return `
      <section class="k-detail-block k-formula-song">
        <h3>${modeText("方歌 ","")}<span class="k-detail-en">Mnemonic verse</span></h3>
        <p class="k-song-text">${esc(song).replace(/\n/g, "<br>")}</p>
        ${note ? `<p class="k-detail-note">${esc(note)}</p>` : ""}
      </section>`;
  }

  /* The herb names for the summary tile. Long formulas would overflow it, so
   * past a dozen ingredients the rest collapse into a count — the full list is
   * still rendered in the composition section below. */
  function compositionSummary(composition) {
    const items = Array.isArray(composition) ? composition : [];
    if (!items.length) return "待補";
    const names = items
      .map((item) => item?.herb_zh || item?.pinyin || item?.herb_en)
      .filter(Boolean);
    if (!names.length) return `${items.length} 味`;
    const shown = names.slice(0, 12).join("、");
    return names.length > 12
      ? `${shown} … 共 ${names.length} 味`
      : `${shown}（${names.length} 味）`;
  }

  function comparisonGroupLabel(id) {
    if (!id) return "";
    const g = COMPARE_VOCAB.get(String(id).trim());
    return g ? displayLabel(g.name_zh, g.name_en, id) : String(id).replace(/_/g, " ");
  }

  const SAFETY_VOCAB = new Map(
    ((K && K.safetyFlagVocabulary && K.safetyFlagVocabulary.flags) || []).map((f) => [f.id, f])
  );
  function safetyFlagLabel(flag) {
    const f = SAFETY_VOCAB.get(String(flag).trim());
    return f ? displayLabel(f.name_zh, f.name_en, flag) : String(flag).replace(/_/g, " ");
  }
  function safetyList(flags) {
    return (flags || []).map(safetyFlagLabel);
  }

  /* 藥對. A pair belongs to both herbs and is the unit formulas are built from,
     so it renders on the formula card and on each member herb's card — the
     chain is 方劑 → 藥對 → 單味藥, navigable in every direction.
     Where a formula has no explicit key_pairs yet, pairs whose members are all
     present in its composition are surfaced as candidates and labelled as such,
     so the section is useful before every formula has been curated. */
  const PAIRS = (() => {
    const d = K && K.herbPairs;
    return (d && d.pairs) ? d.pairs : [];
  })();
  const PAIR_RELATIONS = (() => {
    const d = K && K.herbPairRelations;
    const m = new Map();
    ((d && d.relations) || []).forEach((r) => m.set(r.id, r));
    return m;
  })();

  function pairCard(pair, derived) {
    const rel = PAIR_RELATIONS.get(pair.relation);
    const relLabel = rel ? displayLabel(rel.name_zh,rel.name_en) : "";
    const warn = rel && rel.safety_critical;
    const members = (pair.herbs || []).map((id) => {
      const h = herbById.get(id);
      const label = h ? modeText(`${h.name_zh || h.pinyin} · ${h.pinyin || ""}`.trim(), h.pinyin || displayLabel(h.name_zh,h.name_en)) : id.replace(/^herb\./, "");
      return h ? relationButton(h.id, label, "herb") : `<span class="k-static-chip">${esc(READER ? READER.name(id, contentMode === "english") : label)}</span>`;
    }).join('<span class="k-pair-plus">＋</span>');
    return `<article class="k-pair${warn ? " is-warning" : ""}">
      <header>
        <div class="k-pair-members">${members}</div>
        ${relLabel ? `<span class="k-pair-relation${warn ? " is-warning" : ""}">${esc(relLabel)}</span>` : ""}
        ${derived ? '<span class="k-pair-derived">依組成推得 · derived from composition</span>' : ""}
      </header>
      ${/* 這六行過去都用裸真值判斷,於是佔位字(「（待補）」/"(pending)")會被當成內容印出來。
            改走 usableText():它會把佔位字、亂碼、連續問號一律當成空。 */""}
      ${(!isEnglishMode() || !usableText(pair.pair_meaning_en)) && usableText(pair.pair_meaning_zh) ? `<p class="k-pair-meaning">${esc(pair.pair_meaning_zh)}</p>` : ""}
      ${usableText(pair.pair_meaning_en) ? `<p class="k-pair-meaning-en">${esc(pair.pair_meaning_en)}</p>` : ""}
      ${(!isEnglishMode() || !usableText(pair.indication_en)) && usableText(pair.indication_zh) ? `<p class="k-pair-line"><strong>${modeText("主治","Indication")}</strong> ${esc(originalText(pair.indication_zh))}</p>` : ""}
      ${/* 暗欄位接線:216/218 筆有 indication_en,但這張卡過去只讀 _zh ——
            其中 37 筆只有英文,於是主治整行不見,資料明明在庫裡。
            比照上面 pair_meaning 的作法,兩種語言各印一行:不做 fallback
            假裝英文是中文,也不代為翻譯,有什麼就顯示什麼。 */""}
      ${usableText(pair.indication_en) ? `<p class="k-pair-line k-pair-line-en"><strong>Indication</strong> ${esc(pair.indication_en)}</p>` : ""}
      ${usableText(pair.caution_zh) ? `<p class="k-pair-line k-pair-caution"><strong>${modeText("注意","Caution")}</strong> ${esc(originalText(pair.caution_zh))}</p>` : ""}
      ${usableText(pair.teaching_note_zh) ? `<p class="k-pair-line k-pair-teach"><strong>${modeText("學習提示","Study note")}</strong> ${esc(originalText(pair.teaching_note_zh))}</p>` : ""}
    </article>`;
  }

  function formulaPairsSection(record) {
    /* key_pairs 列的 id 有一部分指向不存在的藥對記錄(2026-08-28 實測 25 條引用裡 15 條懸空，
       分佈在 8 張方劑卡)。原本 .filter(Boolean) 把它們**靜默丟掉** —— 讀者看到 3 條裡的 1 條，
       完全不知道另外 2 條曾經被列出來過；黃連解毒湯／導赤散／龍膽瀉肝湯 更是整份被丟光，
       於是那一區改印「依組成推得」的候選清單，看起來像本來就沒策展過。
       失敗必須出聲:解析不到的照樣列出來，說清楚是「引用了尚未建立的藥對記錄」。 */
    /* 這一區有**兩個**策展來源,以前只讀方劑側那一個(2026-09-01 Ting 裁定接線):
         方劑側 record.key_pairs             25 條引用 /   9 張卡  —— 一直有讀
         藥對側 pair.found_in_formulas      274 條引用 / 123 張卡  —— 從來沒讀過
       schema_note 本來就寫著 found_in_formulas 是「so the formula card can show its pairs」，
       但那條線從未接上:120 張卡因此少了 240 條藥對，其中 114 張一條都沒有、
       只能印「依組成推得」的候選,看起來像本來就沒策展過。
       併集而不是二選一(CLAUDE.md 第 5 條);以 pair.id 去重,不然同一條會印兩次。
       接線前先把 21 條「藥對成員不在該方組成裡」的連結處理掉了 ——
       validate-found-in-formulas-integrity 現在把 mismatch/both_missing 鎖在 0。 */
    const wanted = (record.key_pairs || []).filter((id) => typeof id === "string");
    const fromKeyPairs = wanted.map((id) => PAIRS.find((p) => p.id === id)).filter(Boolean);
    const seen = new Set(fromKeyPairs.map((p) => p.id));
    const fromReverse = PAIRS.filter((p) => !seen.has(p.id) && (p.found_in_formulas || []).includes(record.id));
    const explicit = [...fromKeyPairs, ...fromReverse];
    const unresolved = wanted.filter((id) => !PAIRS.some((p) => p.id === id));
    let derived = [];
    if (!explicit.length) {
      const inFormula = new Set((record.composition || []).map((c) =>
        c.herb_id || `herb.${normalizeKey(c.pinyin)}`));
      derived = PAIRS.filter((p) => (p.herbs || []).length && p.herbs.every((h) => inFormula.has(h)));
    }
    const list = explicit.length ? explicit : derived;
    const missingNote = unresolved.length
      ? `<p class="k-pair-note k-pair-missing">${esc(modeText(
          `本方另列了 ${unresolved.length} 條藥對，但那些藥對記錄尚未建立，因此無法顯示內容：${unresolved.join("、")}`,
          `This formula also lists ${unresolved.length} pair(s) whose records do not exist yet, so they cannot be shown: ${unresolved.join(", ")}`
        ))}</p>`
      : "";
    if (!list.length) {
      return missingNote + '<p class="k-detail-empty">此方尚未建立藥對 / No herb pairs recorded for this formula yet.</p>';
    }
    const keyPairsNote = usableText(contentMode === "english" ? (record.key_pairs_note_en || record.key_pairs_note_zh) : (record.key_pairs_note_zh || record.key_pairs_note_en));
    const note = keyPairsNote ? `<p class="k-pair-note">${esc(keyPairsNote)}</p>` : "";
    return note + missingNote + `<div class="k-pair-list">${list.map((p) => pairCard(p, !explicit.length)).join("")}</div>`;
  }

  function herbPairsSection(record, opts) {
    const skip = new Set((opts && opts.skipPairIds) || []);
    const list = PAIRS.filter((p) => (p.herbs || []).includes(record.id) && !skip.has(p.id));
    if (!list.length) {
      // 手寫欄已經印出內容時，這一段沒東西就安靜收場——不要在有內容的區塊底下
      // 再貼一句「尚未建立此藥的藥對」，那是自相矛盾的畫面。
      return (opts && opts.quiet) ? "" : '<p class="k-detail-empty">尚未建立此藥的藥對 / No herb pairs recorded yet.</p>';
    }
    return `<div class="k-pair-list">${list.map((p) => pairCard(p, false)).join("")}</div>`;
  }

  /* 兩個藥對來源合流（2026-08-27）。原本是 `keyPairs || herbPairsSection(record)`：
     手寫 key_pairs 一存在就把結構化藥對區整段蓋掉，36 味卡因此看不到自己 109 條
     藥對記錄（黃耆 11、當歸 7、杜仲 7）；那些記錄帶七情關係、主治、注意與教學提示，
     自由文字沒有。填得越好的卡丟得越多，而且畫面上看不出少了東西。
     改成併集：手寫在上（含 45 條只存在於卡上的考綱官方對藥），結構化藥對接在後面，
     只濾掉藥味完全相同的那幾條。重複判定在 build 期算好（key_pairs_covered_pair_ids），
     這裡只做 filter；build 沒算過的舊 bundle 就退回全列，寧可並列也不吞內容。 */
  function herbPairsBlock(record, authoredHtml) {
    const derivedHtml = herbPairsSection(record, {
      skipPairIds: record.key_pairs_covered_pair_ids || [],
      quiet: !!authoredHtml,
    });
    return authoredHtml ? authoredHtml + derivedHtml : derivedHtml;
  }

  /* The badge printed the raw enum, so 44 formula cards read
     "sourced_cloudtcm_record" and 21 read "sourced_ad_record" at the reader.
     Only the three values the templates define get a label; anything else is
     shown verbatim on purpose — a value nobody defined should look wrong on
     the card rather than be dressed up as if it were a real state. The herb
     line still has 43 such records (validate-formula-standard F14 now blocks
     new ones on the formula side). */
  /* 卡片右上那顆狀態標籤的受控詞彙。**這是唯一的一份**——
     scripts/validate-review-status-vocabulary.js 直接從這裡解析,不另抄一份
     (抄第二份就會有一天不同步,而畫面照樣印得出來,只是印錯)。
     2026-08-28 補 skeleton / skeleton_unreviewed:這兩個是本專案刻意的狀態
     (骨架卡:欄位在、內容待填,C4/T4 安全檢查對它們有專門的 carve-out),
     但這張表沒收,於是 124 筆卡片的狀態格直接印出生 enum 字串
     (tdis 85、supplements 36、condition 3)。是渲染端不認得,不是資料錯,所以補這裡。 */
  const STATUS_LABEL = {
    draft: "草稿 Draft",
    source_checked: "已核對來源 Source checked",
    skeleton: "骨架卡 Skeleton",
    skeleton_unreviewed: "骨架卡・未審 Skeleton, unreviewed",
    deprecated: "已退役 Deprecated"
  };
  function statusPill(status) {
    const key = String(status || "draft");
    const label = STATUS_LABEL[key];
    return `<span class="k-status k-status-${esc(key)}">${esc(label ? modeText(label,label.slice(label.indexOf(" ")+1)) : key)}</span>`;
  }

  if (!K) {
    ["formulaRecords", "herbRecords", "pharmRecords", "comparisonRecords", "conditionRecords", "sourceRegistry", "auditFileStrip"].forEach((id) => {
      const host = el(id);
      if (host) host.innerHTML = '<p class="k-missing">⚠ 知識分片（data/generated/knowledge_*.js）未載入（請確認檔案已同步後 Ctrl+F5）。</p>';
    });
    return;
  }

  const formulas = (K.formulas && K.formulas.records) || [];
  const herbs = (K.herbs && K.herbs.records) || [];
  // 藥理四層。分類/標的/系統各自成表,單藥卡要靠它們把 id 換成名字 ——
  // 少帶一個,卡片上就會出現 drugclass.loop_diuretics 這種字串。
  const pharmDrugs = (K.pharmDrugs && K.pharmDrugs.records) || [];
  const pharmClassById = new Map(((K.pharmDrugClasses && K.pharmDrugClasses.records) || []).map((c) => [c.id, c]));
  const pharmTargetById = new Map(((K.pharmDrugTargets && K.pharmDrugTargets.records) || []).map((t) => [t.id, t]));
  /** 一張藥卡的全部標的記錄(舊卡只有 drugtarget_id;規則在 js/drug-target-query.js)。 */
  const pharmTargetsOf = (d) => window.AcuTingDrugTargets.targetIdsOf(d).map((id) => pharmTargetById.get(id)).filter(Boolean);
  const formulaById = new Map(formulas.map((record) => [record.id, record]));
  const herbById = new Map(herbs.map((record) => [record.id, record]));

  // D40: only an explicit CH appendix match can mark a card. Without the
  // bundle or a match, keep the normal list and omit the exam label.
  const boardNodes = { herb: "CH Appendix A", formula: "CH Appendix C" };
  const boardLists = { herb: new Map(), formula: new Map() };
  const boardRecords = K.boardTags?.records;
  for (const record of Array.isArray(boardRecords) ? boardRecords : []) {
    if (!Array.isArray(record?.tags)) continue;
    const kind = herbById.has(record.id) ? "herb" : formulaById.has(record.id) ? "formula" : null;
    if (!kind) continue;
    const listed = record.tags.find(t => t?.exam === "CH" && t.basis === "appendix_listed"
      && t.node === boardNodes[kind] && typeof t.entry === "string" && t.entry.trim());
    if (listed) boardLists[kind].set(record.id, listed);
  }
  function boardFilter(kind) {
    const list = boardLists[kind];
    if (!list.size) return "";
    // Count cards, not outline entries. North and South Sha Shen share one entry.
    return `<label class="k-board-filter">
      <input type="checkbox" id="${kind}BoardFilter" aria-controls="${kind}Grid">
      <span><span class="i18n-zh">只看考綱</span><span class="i18n-en">NCBAHM ${esc(boardNodes[kind])}</span></span>
      <small>${list.size} <span class="i18n-zh">張卡</span><span class="k-board-unit" lang="en">cards</span></small>
    </label>`;
  }
  function boardMark(kind, id) {
    const tag = boardLists[kind]?.get(id);
    return tag ? `<span class="k-board-mark">NCBAHM ${esc(tag.node)}</span>` : "";
  }

  function normalizeKey(value) {
    return String(value || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  }

  const herbByPinyin = new Map(herbs.map((record) => [normalizeKey(record.pinyin), record]));
  const herbByNameZh = new Map(herbs.map((record) => [record.name_zh, record]));

  // 2026-08-12:\u52A0\u5165\u4F54\u4F4D\u5B57\u4E32\u904E\u6FFE\u3002usableText \u539F\u672C\u53EA\u64CB ?? \u8207 U+FFFD,\u65BC\u662F\u532F\u5165
  // \u7559\u4E0B\u7684\u82F1\u6587\u8349\u7A3F\u6703\u88AB\u7576\u6210\u5167\u5BB9\u6E32\u67D3 \u2014\u2014 herb.zhe_bei_mu \u8207 herb.zhi_ke \u7684
  // \u300C\u6027\u5473\u300D\u6B04\u76EE\u524D\u986F\u793A\u7684\u662F "Draft: warm/cool/bitter/acrid depending on herb;
  // verify individual taste and temperature."\u3002\u90A3\u4E0D\u662F\u5F85\u9A57\u8B49\u7684\u5167\u5BB9,\u90A3\u662F
  // \u300C\u9084\u6C92\u6709\u4EBA\u5BEB\u300D\u7684\u81EA\u767D,\u986F\u793A\u5B83\u6BD4\u7559\u767D\u66F4\u7CDF:\u8B80\u7684\u4EBA\u6703\u4EE5\u70BA\u90A3\u5C31\u662F\u9019\u5473\u85E5\u7684\u6027\u5473\u3002
  // \u9019\u88E1\u53EA\u8A8D\u532F\u5165\u5668\u7522\u751F\u7684\u56FA\u5B9A\u53E5\u578B,\u4E0D\u505A\u6CDB\u7528\u82F1\u6587\u5075\u6E2C \u2014\u2014 \u4E2D\u82F1\u5C0D\u7167\u6B04\u4F4D\u672C\u4F86\u5C31\u6709\u82F1\u6587\u3002
  // \u9328\u9EDE\u4FEE\u6B63(2026-08-12,\u540C\u65E5\u7B2C\u4E8C\u6B21):\u7B2C\u4E00\u7248\u53EA\u7528 ^ \u958B\u982D\u6BD4\u5C0D,\u6F0F\u6389 243 \u500B
  // \u628A\u540C\u4E00\u53E5\u578B\u653E\u5728\u53E5\u4E2D/\u53E5\u5C3E\u7684\u5B57\u4E32,\u4F8B\u5982
  //   "Exterior pattern documentation context only"
  //   "Often studied with qi tonics or blood-moving herbs depending on pattern;
  //    verify against Bensky before source_checked."
  // \u5F8C\u8005\u9010\u5B57\u76F8\u540C\u5730\u51FA\u73FE\u5728\u767D\u828D\u3001\u7576\u6B78\u3001\u719F\u5730\u9EC3\u3001\u963F\u81A0\u4E0A \u2014\u2014 \u56DB\u5473\u4E0D\u540C\u7684\u85E5\u5171\u7528\u4E00\u53E5\u8A71,
  // \u5B9A\u7FA9\u4E0A\u5C31\u4E0D\u662F\u8A72\u85E5\u7684\u5167\u5BB9;\u800C "before source_checked" \u662F\u5167\u90E8\u6D41\u7A0B\u8A3B\u8A18\u5916\u6D29\u3002
  // \u7528\u300C\u6574\u4E32\u7D50\u5C3E\u5373\u8A72\u53E5\u578B\u300D\u800C\u975E\u4EFB\u610F\u4F4D\u7F6E\u6BD4\u5C0D,\u907F\u514D\u8AA4\u50B7\u771F\u7684\u63D0\u5230 verify \u7684\u53E5\u5B50\u3002
  const PLACEHOLDER_RES = [
    /^draft:/i,
    /^review .+ before clinical use\.?$/i,
    /verify against .+ before source_checked\.?$/i,
    /pattern documentation context only\.?$/i,
    /* 2026-09-02:中文佔位字過去不在這張表裡,於是 18 筆藥對的主治欄(值就是
       「（待補）」)被裸真值判斷當成有內容,卡上印出「主治 （待補）」——
       比整行不印更糟:讀者看到一個明確標示「這裡本來該有東西」的空承諾。
       照上面的既有紀律,**只比對整串**,不比對任意位置 ——
       真的在談「待補」兩個字的句子(例如註記裡寫「安全欄待補」)不能被誤殺。 */
    /^[（(]?\s*待補\s*[)）]?$/,
    /^[（(]?\s*pending\s*[)）]?$/i,
  ];
  function usableText(value) {
    const text = String(value || "").trim();
    if (!text || /\?{2,}/.test(text) || text.includes("\uFFFD")) return "";
    if (PLACEHOLDER_RES.some((re) => re.test(text))) return "";
    return text;
  }

  function cleanList(values) {
    // Field shape drifts between sources: tongue_zh/pulse_zh are arrays on 麻黃湯
    // but strings on 桂枝湯 and the 2026-08 舌脈 batch. A string here used to
    // render as empty ("待補") while the content sat in the record — the Dong-point
    // tab broke the same way. Wrap instead of drop.
    const list = Array.isArray(values) ? values : (values ? [values] : []);
    return list.map(usableText).filter(Boolean);
  }

  function doseValue(value, suffix = "g") {
    if (value === 0) return `0${suffix}`;
    if (typeof value === "number") return `${value}${suffix}`;
    const text = usableText(value);
    if (!text) return "待來源核對";
    return /[a-zA-Z克兩錢枚]/.test(text) ? text : `${text}${suffix}`;
  }

  /* A line ending in a colon is a group label, not an item — 人參敗毒散's
     modifications read 「For Wind predominant Bi:」 as its own bullet, level
     with the herbs underneath it. Rendering it as a small heading restores the
     shape the source had, without inventing which additions belong to which
     label (the extraction lost that, and guessing would look complete and be
     made up). */
  function detailList(values, emptyText = "待補 / Content pending source review") {
    const items = cleanList(values);
    if (!items.length) return `<p class="k-detail-empty">${esc(emptyText)}</p>`;
    const html = [];
    let open = false;
    for (const item of items) {
      const text = String(item).trim();
      if (/[:：]$/.test(text) && text.length < 40) {
        if (open) { html.push("</ul>"); open = false; }
        html.push(`<p class="k-list-label">${esc(text.replace(/[:：]$/, ""))}</p>`);
        continue;
      }
      if (!open) { html.push('<ul class="k-detail-list">'); open = true; }
      html.push(`<li>${esc(text)}</li>`);
    }
    if (open) html.push("</ul>");
    return html.join("");
  }

  /* 中英逐條成對 (FORMULA_CARD_TEMPLATE §1 sections 5 and 6). The formula card
     used to show English only, so the curated 中文 layer was invisible — the
     same defect the acupoint card had with point_identity and exam_pearl.
     Falls back to a single-language list when the two do not pair, rather than
     lining up rows that describe different things. */
  function translationStatus(zh, en, safety=false) {
    const z=cleanList(zh), e=cleanList(en);
    const mixed=e.some(v=>/[\u3400-\u9fff]/.test(v));
    if(z.length && e.length && !mixed)return "";
    if(!safety && isEnglishMode() && e.length && !mixed)return "";
    const message=!z.length && !e.length ? modeText("原始欄位無資料 · Source field unavailable","Source field unavailable")
      : mixed ? modeText("英文欄含中文原文 · Includes Chinese source text","Includes Chinese source text")
      : !e.length ? modeText("缺英文譯文 · English translation unavailable","English translation unavailable · Original text: Chinese")
      : modeText("缺中文譯文 · Chinese translation unavailable","Chinese translation unavailable");
    if(!safety)return `<small class="kv-gap">${message}</small> `;
    return `<strong class="k-translation-alert" role="note">${modeText("安全欄位 · Safety","Safety")} — ${message}. ${modeText("請核對原文。 Check the source.","Check the source.")}</strong>`;
  }
  function detailPairedList(zh, en, emptyText = "待補 / Content pending source review") {
    const z = cleanList(zh), e = cleanList(en);
    if (!z.length && !e.length) return `<p class="k-detail-empty">${esc(isEnglishMode() ? "Content pending source review" : emptyText)}</p>`;
    if (isEnglishMode()) {
      const english = e.length ? translationStatus(z,e) + detailList(e, emptyText) : "";
      // Mismatched source lists can include additional contraindications.
      const source = z.length && z.length !== e.length
        ? (e.length ? '<strong class="kv-gap">Original text: Chinese</strong>' : translationStatus(z,e)) + detailList(z, emptyText) : "";
      return english + source;
    }
    if (z.length && e.length && z.length === e.length) {
      return `<ol class="k-paired-list">${z.map((v, i) => {
        const zhStr = (v || "").trim();
        const enStr = (e[i] || "").trim();
        if (zhStr === enStr) {
          return `<li><span class="kp-en">${esc(enStr)}</span></li>`;
        }
        return `<li><span class="kp-zh">${esc(zhStr)}</span><span class="kp-en">${esc(enStr)}</span></li>`;
      }).join("")}</ol>`;
    }
    /* Lists of different lengths are not a broken translation — they are two
       independent lists (a curated 中文 set against American Dragon's full
       English one), which is why they must never be zipped by index. The old
       fallback showed the Chinese and dropped the English entirely, hiding
       content on 108 fields: 桂枝湯 has 3 Chinese contraindications and 4
       English ones, and the 4 were invisible. Show both, separately labelled,
       so nothing is hidden and nothing is falsely paired. */
    if (z.length && e.length) {
      /* The English goes in a drawer, closed. Printing it inline made 大黃牡丹湯
         show one Chinese contraindication above six English ones — the English
         out-weighed the content it was supposed to support, on a Chinese-first
         card. It is one click away and the count is on the label, so nothing is
         hidden and the 中文 leads. */
      return `${detailList(z, emptyText)}
        <details class="k-en-drawer">
          <summary>${esc(`英文來源另有 ${e.length} 條（不逐條對應）`)}</summary>
          ${detailList(e, emptyText)}
        </details>`;
    }
    return translationStatus(z,e) + detailList(z.length ? z : e, emptyText);
  }

  /* Ting 2026-08-07:「這些待補如果你沒東西補 就不要出現」. A card carrying six
     待補 / Pending headings buries the three sections that do have content, and
     a heading with nothing under it is not honest reporting — it is noise. The
     Quality page is where coverage gets counted; the card should show what it
     has. Any section whose whole body is one k-detail-empty placeholder is
     dropped, so this applies to every card without hunting each call site. */
  const isPlaceholderOnly = (html) =>
    !String(html).replace(/<p class="k-detail-empty">[\s\S]*?<\/p>/g, "").trim();

  function detailSection(titleZh, titleEn, content) {
    if (isPlaceholderOnly(content)) return "";
    return `<section class="k-detail-section"><h3>${isEnglishMode() ? esc(titleEn || titleZh) : esc(titleZh) + (titleEn && titleEn !== titleZh ? " <small>" + esc(titleEn) + "</small>" : "")}</h3>${content}</section>`;
  }

  /* 目標存不存在必須在這裡檢查，不能等使用者點下去。
     openKnowledgeDetail() 對「kind 認得、但記錄不存在」是靜默 `return`
     ——2026-08-23 那次修的是另一半（未知 kind 現在會 console.warn），這一半還開著。
     兩者相加的後果是:引用一個不存在的 id 會渲染成**看起來可點、點了完全沒反應的按鈕**，
     標籤還是 formulaLabel() 把 id 美化出來的「Jiao Tai Wan」，看不出那張卡並不存在。
     2026-08-28 稽核時 related_formulas 剛好 0 懸空 —— 那是運氣不是機制。
     查不到就退成靜態 chip 並標「尚未建卡」:缺口要看得見，不要變成死連結。 */
  function relationTargetExists(kind, id) {
    if (kind === "formula") return formulaById.has(id);
    if (kind === "herb") return herbById.has(id);
    if (kind === "pharm") return pharmDrugs.some((d) => d.id === id);
    return false;   // 未知 kind 一律當作不存在:寧可退成靜態,也不要做出點了沒反應的按鈕
  }
  function relationButton(id, label, kind) {
    if (!relationTargetExists(kind, id)) {
      return `<span class="k-relation-chip is-missing" title="${esc(String(id))}">${esc(label)}`
        + `<small>${esc(modeText("尚未建卡", "no card yet"))}</small></span>`;
    }
    return `<button type="button" class="k-relation-chip" data-detail-kind="${esc(kind)}" data-detail-id="${esc(id)}">${esc(label)}</button>`;
  }

  function formulaLabel(id) {
    const record = formulaById.get(id);
    if (record) return displayLabel(record.name_zh, record.pinyin || record.name_en, id);
    return String(id || "").replace(/^formula\./, "").replace(/_/g, " ").replace(/^\w/, (m) => m.toUpperCase());
  }

  function formulaChips(ids) {
    return (ids || []).filter(Boolean)
      .map((id) => `<span class="k-link-chip">${esc(formulaLabel(id))}</span>`)
      .join(" ");
  }

  function sourceLinks(record) {
    const cloudUrl = record.cloudtcm_url;
    const adUrl = record.american_dragon_url;
    let html = '<div class="k-source-citations" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">';

    if (cloudUrl) {
      html += `<a href="${esc(cloudUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 14px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:6px;text-decoration:none;color:#0284c7;font-weight:600;font-size:0.9em;">雲端中醫 CloudTCM ↗</a>`;
    }
    if (adUrl) {
      html += `<a href="${esc(adUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 14px;background:#f0f9ff;border:1px solid #bae6fd;border-radius:6px;text-decoration:none;color:#0284c7;font-weight:600;font-size:0.9em;">American Dragon ↗</a>`;
    }

    const citations = Array.isArray(record.source_citations) ? record.source_citations : [];
    if (citations.length) {
      citations.forEach(raw => {
        /* 元素有兩種形狀:物件 {name,url,scope} 與**純字串**引用
         * (石榴皮的「《中華人民共和國藥典》2020年版一部:石榴皮」)。
         * 字串上 `c.url` / `c.name` 都是 undefined,於是整條被靜靜跳過 ——
         * 22 張卡的引用因此消失,而畫面反而印「來源待補」,把有來源的卡
         * 說成沒有來源。 */
        const c = (typeof raw === "string") ? { name: raw } : (raw || {});
        const isUrl = c.url && /^https?:\/\//.test(c.url) && !/cloudtcm|americandragon/.test(c.url);
        if (isUrl) {
          html += `
            <a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:6px 12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;text-decoration:none;color:#1e293b;font-size:0.85em;">
              <strong style="color:#0284c7;">${esc(c.name)} ↗</strong>
              ${c.scope ? `<span style="color:#64748b;margin-left:4px;">(${esc(c.scope)})</span>` : ""}
            </a>`;
        } else if (c.name && !/cloudtcm|americandragon/i.test(c.name)) {
          html += `
            <div style="display:inline-block;padding:6px 12px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;color:#334155;font-size:0.85em;">
              <strong>${esc(c.name)}</strong>
              ${c.scope ? `<span style="color:#64748b;margin-left:4px;">— ${esc(c.scope)}</span>` : ""}
            </div>`;
        }
      });
    }

    /* One chip per curriculum file+page. field_sources annotates the same page
       many ways ("...#p29（WM 行）"), which used to print the same course file
       three times (Ting: 課件部份就標註一兩個就好,不要重複). */
    const curriculumRefs = [...new Set(Object.values(record.field_sources || {}).flat()
      .filter((v) => typeof v === "string" && v.startsWith("curriculum/"))
      .map((v) => v.split("（")[0].split(" (")[0].split(" →")[0].trim()))]
      .reduce((acc, ref) => {                       // one chip per course FILE
        const file = ref.split("#")[0];
        if (!acc.some((x) => x.split("#")[0] === file)) acc.push(ref);
        return acc;
      }, [])
      .sort((a, b) => (b.includes("materia") ? 1 : 0) - (a.includes("materia") ? 1 : 0))
      .slice(0, 2);
    curriculumRefs.forEach((ref) => {
      const page = (ref.match(/#p(\d+)/) || [])[1];
      // 檔名 = 第一個副檔名之前;後面若是「; 別的書名」就照印,是別的檔案路徑就不印(內部稽核檔不是課件)。
      const cut = ref.match(/^(.*?)\.(?:pdf|csv|xlsx|md|json)\b(.*)$/s), rest = cut ? cut[2].split("#")[0] : "";
      const base = (cut ? cut[1] : ref).split("/").pop().split("#")[0].replace(/_/g, " ") + (/^;/.test(rest) && !/[\/]|\.(?:md|json)\b/.test(rest) ? rest : "");
      if (!base.trim()) return;
      html += `<div style="display:inline-block;padding:6px 12px;background:#f6efdd;border:1px solid #e0d3ae;border-radius:6px;color:#6b5620;font-size:0.85em;">📘 課件 ${esc(base)}${page ? ` p${esc(page)}` : ""}</div>`;
    });
    if (record.safety_review_pending) {
      /* 這個欄位有兩種形狀:14 筆是真的複核筆記(麻黃那筆寫著「區分中醫處方
       * 中的炮製麻黃與美國被禁售的含麻黃鹼膳食補充品」),58 筆是布林 true。
       * 布林走到 esc() 就是逐字印「⏳ true」—— 巴豆卡上真的長那樣。
       * 有筆記就印筆記,沒有就印一句人話。 */
      const srp = record.safety_review_pending;
      const srpText = (typeof srp === "string" && srp.trim())
        ? srp
        : modeText("安全資訊審核中", "Safety review pending");
      html += `<div style="flex-basis:100%;margin-top:6px;color:#92400e;font-size:0.85em;">⏳ ${esc(srpText)}</div>`;
    }

    html += '</div>';
    return html;
  }

  /* Verified direct per-herb source URLs, keyed by herb id and by 中文名. */
  const HERB_URL_MAP = (() => {
    const d = K && K.herbUrlMap;
    const m = new Map();
    ((d && d.entries) || []).forEach((e) => {
      if (e.herb_id) m.set(e.herb_id, e);
      if (e.name_zh) m.set(e.name_zh, e);
    });
    return m;
  })();

  function herbVisualLinks(record) {
    const stored = Array.isArray(record.visual_links)
      ? record.visual_links
      : (Array.isArray(record.visualLinks) ? record.visualLinks : []);
    const exact = stored.filter((link) => link && /^https?:\/\//.test(link.url || ""));
    if (exact.length) return exact;

    /* No Google. The old fallback sent every herb to a site-scoped Google
       search, which does not resolve: CloudTCM pages are /herb/<numeric id>
       and carry no herb name, so a name-based search rarely lands on the
       right record. data/imports/cloudtcm/herb_url_map.json holds verified
       direct URLs. If a herb is not mapped yet, say so plainly rather than
       handing over a link that goes nowhere useful. */
    const mapped = HERB_URL_MAP.get(record.id) || HERB_URL_MAP.get(usableText(record.name_zh));
    if (mapped) {
      return [{
        label_zh: `雲端中醫 · ${mapped.name_zh}`,
        label_en: "CloudTCM herb page",
        source: "CloudTCM",
        url: mapped.page_url,
        link_status: "direct"
      }];
    }
    return [];
  }

  function herbVisualLinksSection(record) {
    const links = herbVisualLinks(record);
    if (!links.length) {
      return `<p class="k-detail-empty">此藥尚未建立直達來源連結。<br>
        <small>No verified direct source link for this herb yet — see data/imports/cloudtcm/herb_url_map.json.</small></p>`;
    }
    return `<div class="k-source-links k-visual-source-links">
      ${links.map((link) => `<a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">
        <strong>${esc(link.label_zh || link.labelZh || "圖像參考")}</strong>
        <small>${esc(link.label_en || link.labelEn || link.source || "Visual reference")}</small>
      </a>`).join("")}
    </div>
    <p class="k-detail-note">外部圖文只作藥材辨識與學習參考；同名藥、炮製品與混淆品仍須核對來源。</p>`;
  }

  function jumpToDetailPanel(dialog, panelId) {
    const panel = Array.from(dialog.querySelectorAll("[data-detail-panel]"))
      .find((item) => item.dataset.detailPanel === panelId);
    if (!panel) return;
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ behavior: "instant", block: "start" });
    const chapters = dialog.querySelector("[data-detail-chapters]");
    if (chapters) chapters.value = panelId;
  }

  function ensureDetailDialog() {
    let dialog = el("knowledgeDetailDialog");
    if (dialog) return dialog;
    dialog = document.createElement("dialog");
    dialog.id = "knowledgeDetailDialog";
    dialog.className = "k-detail-dialog";
    dialog.innerHTML = '<div id="knowledgeDetailContent"></div>';
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
      const closeButton = event.target.closest("[data-detail-close]");
      if (closeButton) {
        dialog.close();
        return;
      }
      const jumpButton = event.target.closest("[data-detail-jump]");
      if (jumpButton) {
        jumpToDetailPanel(dialog, jumpButton.dataset.detailJump);
        return;
      }
      // 換對照方：只重畫雷達圖那一塊，不重開整張卡（重開會把捲軸彈回最上面）
      const partnerChip = event.target.closest("[data-radar-partner]");
      if (partnerChip) {
        const box = partnerChip.closest("[data-radar-for]");
        const rec = box && formulaById.get(box.dataset.radarFor);
        if (rec) box.outerHTML = formulaRadarSection(rec, partnerChip.dataset.radarPartner);
        return;
      }
      const relation = event.target.closest("[data-detail-kind][data-detail-id]");
      if (relation) openKnowledgeDetail(relation.dataset.detailKind, relation.dataset.detailId);
    });
    dialog.addEventListener("change", (event) => {
      if (event.target.matches("[data-detail-chapters]")) jumpToDetailPanel(dialog, event.target.value);
    });
    /* Hover 層。圖上的百分比是算出來的，所以每一點都該說得出它是哪幾味藥
       堆出來的 —— 「解表 56%（15g）｜麻黃 9g、桂枝 6g」。鍵盤與螢幕報讀走
       下面那張表，不用逐點 tab（8 軸 × 2 方 = 16 個停留點太多）。 */
    dialog.addEventListener("mouseover", (event) => {
      const hit = event.target.closest("[data-radar-tip]");
      if (!hit) return;
      const plot = hit.closest(".kr-plot");
      const tip = plot && plot.querySelector(".kr-tip");
      if (!tip) return;
      const box = plot.getBoundingClientRect();
      const dot = hit.getBoundingClientRect();
      tip.textContent = hit.dataset.radarTip;
      tip.hidden = false;
      tip.style.left = Math.round(dot.left + dot.width / 2 - box.left) + "px";
      tip.style.top = Math.round(dot.top - box.top) + "px";
    });
    dialog.addEventListener("mouseout", (event) => {
      if (!event.target.closest("[data-radar-tip]")) return;
      const tip = event.target.closest(".kr-plot")?.querySelector(".kr-tip");
      if (tip) tip.hidden = true;
    });
    document.body.appendChild(dialog);
    return dialog;
  }

  /* The Tier-2 herb sites, in the order Ting set. Each link carries what is
     actually known about it:
       CloudTCM       — verified per-herb page (exact-name match against their
                        public index, recorded in herb_url_map.json)
       American Dragon— URL derived from the pinyin; the page is not confirmed
                        to exist, so it is marked 未驗證
       Atlas          — only an index page is known; there is no per-herb path */
  function herbSourceLinks(record, cloudUrl, adUrl) {
    const a = (url, label, note) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="k-src-link">${esc(label)} ↗</a>${note ? `<small class="k-src-note">${esc(note)}</small>` : ""}`;
    const out = [];
    // herbReferenceUrl falls back through source_urls, which for the 45 herbs
    // with no CloudTCM page can be an American Dragon or NCCIH link. Labelling
    // that "雲端中醫 CloudTCM" claims a source the record does not have, so the
    // label follows the host, not the position in the fallback chain. Only
    // treat it as a generic external link when it is an actual http(s) URL —
    // a curriculum file path (e.g. "curriculum/herbs/...md#L1-L2") reaching
    // here is a caller bug, not a link to render.
    if (cloudUrl && /cloudtcm\.com/i.test(cloudUrl)) out.push(a(cloudUrl, "雲端中醫 CloudTCM"));
    else if (cloudUrl && /^https?:\/\//i.test(cloudUrl) && !/americandragon/i.test(cloudUrl)) out.push(a(cloudUrl, "外部藥材參考"));
    // American Dragon: prefer the dedicated field; most herb records only
    // carry the AD page inside source_citations, so fall back to that.
    const dragonUrl = record.american_dragon_url || adUrl;
    if (dragonUrl) {
      out.push(a(dragonUrl, "American Dragon",
        record.american_dragon_link_status === "derived" ? "未驗證連結" : ""));
    }
    if (record.atlas_url) out.push(a(record.atlas_url, "TCM Herb Atlas", record.atlas_link_status === "index" ? "索引頁" : ""));
    return out.length ? `<span class="k-src-links">${out.join("")}</span>` : "來源待補";
  }

  /* Formula-specific card sections (docs/FORMULA_CARD_TEMPLATE.md §1).
     These exist because a formula is an assembly, not an entity: the 八法 is
     the treatment strategy the outline examines by name (Domain I.B.5), the
     family is what "加減" actually means, and the tongue/pulse is the selection
     signal that tells this formula apart from its neighbours. */
  /* exam_importance is shared boilerplate on 200 of 201 formulas: one sentence
     of exam-outline Domain percentages (169 cards) or "not on the outline" (31),
     identical word for word. Printed at the very top of every card it is pure
     noise — Ting: 「前面還放一堆廢話」— and it pushes the one line that IS
     per-formula (exam_pearl) below the fold. The ★ header already says whether
     the formula is on the board list, which is the only part of that sentence
     that varies. So: print exam_importance only when it is NOT one of the shared
     strings. The data stays (§0); this is a display decision. */
  const SHARED_EXAM_SCOPE = [
    "★ NCBAHM 2026 CH 考綱 Appendix C 官方應試方劑",
    "非 NCBAHM 2026 CH 考綱 Appendix C 列表方劑",
  ];
  function formulaExamBanner(record) {
    const onBoard = boardLists.formula.has(record.id);
    const pearl = usableText(record.exam_pearl);
    const scope = usableText(record.exam_importance);
    const scopeIsShared = scope && SHARED_EXAM_SCOPE.some((s) => scope.startsWith(s));
    const showScope = scope && !scopeIsShared;
    if (!showScope && !pearl) return "";
    const bold = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, '<strong class="k-pearl-key">$1</strong>').replace(/\n/g, "<br>");
    return `<section class="k-exam-banner${onBoard ? " is-board" : ""}">
      <h4>${onBoard ? modeText("★ 考試重點 · NCBAHM 應試方劑","★ NCBAHM exam formula") : modeText("💡 學習提示","💡 Study note")}</h4>
      ${showScope ? `<p class="k-exam-scope">${esc(scope)}</p>` : ""}
      ${pearl ? `<p class="k-exam-pearl">${bold(pearl)}</p>` : ""}
    </section>`;
  }

  /* 症狀與現代對應病名(2026-08-12,A0c 的方劑層第一步)。
   *
   * `symptoms_zh`(206 張)與 `clinical_manifestations_zh`(197 張)先前都沒上過畫面。
   * 兩者**大多是同一份內容的兩種排版** —— 前者是斜線分隔的清單,後者是頓號連成的
   * 散文。兩個都印會變成同一段話講兩次,所以先比對去標點後的內容,一樣就只印清單版
   * (清單好掃,考試時要的是掃)。這是 panel 改寫那次學到的:先數重疊再還原,
   * 否則會 double-print。
   *
   * `modern_diseases_zh` 是現代病名關聯,不是適應症 —— 標題與說明都要講清楚,
   * 不然「心肌梗塞」出現在桂枝湯卡上會被讀成主治。 */
  function formulaSymptomSection(record) {
    // 標點要剝乾淨才比得出「同一份內容的兩種排版」。第一版漏了全形分號「；」——
    // 清單版用「/」分隔、散文版用「；、」分隔,只差那一個字元就判定成不同內容,
    // 於是同一段症狀在我自己的區塊裡印了兩次(224 張裡 120 張)。
    // 用「非中日韓文字與英數一律剝除」而不是逐個列標點,免得下次再漏一個。
    const norm = (s) => String(s || "").replace(/[^一-鿿豈-﫿a-zA-Z0-9]/g, "");
    const list = (contentMode === "english" && cleanList(record.symptoms_en).length)
      ? cleanList(record.symptoms_en) : cleanList(record.symptoms_zh);
    const prose = usableText(contentMode === "english"
      ? (record.clinical_manifestations_en || record.clinical_manifestations_zh)
      : (record.clinical_manifestations_zh || record.clinical_manifestations_en));
    // 只比對兩個新欄位彼此還不夠 —— 實測 224 張裡有 120 張,同一段症狀早就寫在
    // 考試重點的 exam_pearl 裡了,於是新區塊把同一句話在同一張卡上再講一次。
    // 所以要對「這張卡上面已經印過的東西」去重,不是對兄弟欄位去重。
    const priorText = norm([
      usableText(record.exam_pearl), usableText(record.exam_importance),
      cleanList(record.pattern_indications_zh).join(""), cleanList(record.actions_zh).join(""),
    ].filter(Boolean).join(""));
    const already = (s) => s && priorText.includes(norm(s));
    const z=cleanList(record.symptoms_zh), e=cleanList(record.symptoms_en);
    const symptomGap = z.length && e.length && z.length!==e.length ?
      `<details class="k-en-drawer"><summary>${modeText("症狀清單筆數不同，請分開核對 · Lists differ","Symptom lists differ · Original text: Chinese")} (${z.length} / ${e.length})</summary>${detailList(isEnglishMode()?z:e)}</details>` :
      (z.length || e.length ? translationStatus(z,e) : "");
    if (already(list.join("")) || (!list.length && already(prose))) return symptomGap && list.length ? detailSection("症狀表現", "Presenting symptoms", symptomGap) : "";
    const same = list.length && prose && norm(list.join("")) === norm(prose);
    const body = list.length
      ? `<ul>${list.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>${same || !prose ? "" : `<p>${esc(prose)}</p>`}`
      : (prose ? `<p>${esc(prose)}</p>` : "");
    return detailSection("症狀表現", "Presenting symptoms", body ? symptomGap + body : "");
  }

  function formulaModernDiseaseSection(record) {
    /* 2026-09-10 修正:這段只讀 modern_diseases_zh,contentMode 是 english 時 97 張卡照樣印中文病名
       (區塊標題與說明都已是英文,中間的 chip 卻是中文)。照「煎法」「舌/苔/脈」同一規則:
       english → en 有值就用 en,否則退回 zh;雙語模式照舊印 zh。en 是逐項對映的字典譯名(順序同 zh),
       但這裡是 chip 雲、不逐索引配對,所以不要求等長 —— 有就整份印。 */
    const zhList = cleanList(record.modern_diseases_zh), enList = cleanList(record.modern_diseases_en);
    const list = (contentMode === "english" && enList.length) ? enList : zhList;
    if (!list.length) return "";
    return `<section class="k-detail-section">
      <h3>${esc(modeText("現代對應病名（關聯，非主治）", "Modern disease associations (not indications)"))}</h3>
      <p class="k-chip-cloud">${list.map((n) => `<span class="k-tag">${esc(n)}</span>`).join("")}</p>
      <p class="k-meta">${esc(modeText(
        "來自來源網站的關聯清單:代表文獻上曾一起出現,不代表本方主治這些病,仍須辨證。",
        "Association list from the source site: co-occurrence in the literature, not an indication list. Pattern differentiation still applies."))}</p>
    </section>`;
  }

  function formulaGlanceRow(record) {
    /* 八法 is a 中文 field. 94 formulas hold "No single Ba Fa assigned
       mechanically; use the formula-specific actions/pattern and course chapter
       framing." there — a sentence saying no value was assigned, printed in the
       glance row as if it were one. None of those 94 carry a ba_fa_en either,
       so requiring 中文 on the 中文 side drops the cell entirely on them and
       keeps all 91 real 八法 (清法 Qing Fa, 汗法 / 解表法, …). */
    const baFaZh = /[一-鿿]/.test(String(record.ba_fa_zh || "")) ? usableText(record.ba_fa_zh) : "";
    /* 舌/苔/脈(2026-09-09 修正):這三列一直只印 _zh,contentMode 是 english 時照樣是中文 ——
       既有 tongue_en 42 / pulse_en 48 筆從來沒上過畫面(validate-bilingual-render-parity 說的
       「英文側缺口」正是這個形狀:資料有、渲染器沒讀)。照同一區塊「煎法」那列的規則:
       英文模式 en || zh,雙語模式 zh || en;哪一側都沒有就整列不印(下面的 filter)。 */
    const glanceSign = (zhValue, enValue) => {
      const zh = cleanList(zhValue), en = cleanList(enValue);
      const pick = contentMode === "english" ? (en.length ? en : zh) : (zh.length ? zh : en);
      return pick.join(pick === en ? ", " : "、");
    };
    const bits = [
      /* 國考用的英文方名(170 張)。卡片標題印的是拼音「Gui Zhi Tang」,而考卷上
       * 寫的是「Cinnamon Twig Decoction」—— 那個名字先前完全沒上過畫面。 */
      ["國考英文名 Board name", usableText(record.board_name_en)],
      /* 課程分級(187 張,9 個級距)回答「這個方要背到多熟」,與 ★ 考試重點
       * 那條(NCBAHM 考綱分域,回答「考不考」)不同。 */
      ["課程分級 Course level", usableText(record.course_level_en)],
      ["八法 Ba Fa", [baFaZh, usableText(record.ba_fa_en)].filter(Boolean).join(" · ")],
      ["出典 Source", usableText(record.source_classic)],
      ["舌 Tongue", glanceSign(record.tongue_zh, record.tongue_en)],
      // 苔 sat in 171 records and rendered nowhere — the row jumped 舌 → 脈.
      // (本分支曾把苔併進「舌」那一列;採用 main 的獨立列,避免印兩次。)
      ["苔 Coating", glanceSign(record.coating_zh, record.coating_en)],
      ["脈 Pulse", glanceSign(record.pulse_zh, record.pulse_en)],
      ["煎法 Preparation", usableText(contentMode === "english" ? (record.preparation_en || record.preparation_zh) : (record.preparation_zh || record.preparation_en))],
      ["臺灣藥典 TW Pharmacopeia", usableText(record.taiwan_pharmacopeia_zh)]
    ].filter(([, v]) => v);
    if (!bits.length) return "";
    return `<div class="k-formula-glance">${bits.map(([k, v]) =>
      `<div><span class="kfg-k">${esc(uiHeading(k))}</span><span class="kfg-v">${esc(originalText(v))}</span></div>`).join("")}</div>`;
  }

  function formulaFamilySection(record) {
    const fam = Array.isArray(record.formula_family) ? record.formula_family : [];
    if (!fam.length) return "";   // concatenated with formulaCompareSection — see detailSection
    const relationNames = { "加":"Add", "減":"Remove", "倍":"Double", "合方":"Combine", "同類":"Related" };
    const sign = { "加": "＋", "減": "－", "倍": "×", "合方": "＋方", "同類": "≈" };
    return `<ul class="k-family">${fam.map((f) => `
      <li class="k-family__row">
        <span class="kf-rel">${esc(modeText((sign[f.relation] || "") + (f.relation || ""),relationNames[f.relation] || originalText(f.relation || "")))}</span>
        <span class="kf-name">${esc(displayLabel(f.name_zh,formulaById.get(f.formula_id)?.pinyin,f.formula_id))}</span>
        <span class="kf-change">${(f.change || []).map((c) => `<code>${esc(c)}</code>`).join(" ")}</span>
        <span class="kf-ind">${esc(f.indication_zh || "")}</span>
      </li>`).join("")}</ul>`;
  }

  function formulaCompareSection(record) {
    const rows = Array.isArray(record.compare_with) ? record.compare_with : [];
    if (!rows.length) return "";  // concatenated with formulaRadarSection — see detailSection
    return `<ul class="k-fcompare">${rows.map((c) => {
      const other = (c.codes || []).find((x) => x !== record.id) || "";
      return `<li><span class="kfc-axis">${esc(c.axis || "")}</span><span class="kfc-note">${esc(c.note || "")}</span></li>`;
    }).join("")}</ul>`;
  }

  /* ── 功效組成雷達圖 ────────────────────────────────────────────────────
     Ting: 「數縮到 8 根（用八法或功效大類），兩個方疊圖，放在『類方鑑別』那一區」

     CloudTCM 那張圖有 26 根軸，其中 20 根趨近於零。兩個方疊上去，差別被埋在
     一圈噪音裡。8 根軸不是把資訊丟掉，是把差異留下來。

     圖上每一格都是算出來的，不是評出來的：軸長 = 該類藥的煎劑克數 ÷ 全方總克數，
     由 scripts/build-formula-action-profile.js 從組成算好寫進 action_profile，
     hover 就看得到是哪幾味藥撐起這根軸。這裡只負責畫，不做任何判斷。

     刻度依這一對方的最大值收放，圈上直接標出百分比。本來寫死 0–100%，理由是
     「每張圖刻度一樣才能互相比」，但畫出來就知道那是錯的：溫膽湯 vs 二陳湯
     全部落在 7–37%，兩個形狀擠成中心一小團，什麼都看不出來 —— 而它們的差別
     （溫膽湯就是二陳湯加竹茹枳實）正是這張圖唯一該講的事。
     這張圖的工作是比「疊在一起的這兩個方」，不是跨卡片比大小；刻度標在圈上，
     所以收放不會騙人。 */
  const ACTION_AXES = Object.entries((K && K.formulaActionGroups) || {})
    .map(([zh, def]) => ({ zh, en: (def && def.en) || "" }));

  const RADAR = { CX: 180, CY: 158, R: 100, LR: 126 };
  function radarPoint(i, v) {
    const a = (-90 + i * (360 / ACTION_AXES.length)) * Math.PI / 180;
    return [RADAR.CX + Math.cos(a) * RADAR.R * v, RADAR.CY + Math.sin(a) * RADAR.R * v];
  }
  const radarPolygon = (shares) =>
    shares.map((v, i) => radarPoint(i, v).map((n) => n.toFixed(1)).join(",")).join(" ");

  function actionShares(record) {
    const p = record && record.action_profile;
    if (!p || !p.total_g) return null;
    return ACTION_AXES.map((ax) => (p.groups_g[ax.zh] || 0) / p.total_g);
  }

  /* 類方 = 可以疊圖的對象，依「關係有多明確」排序：
       compare_with   已經寫好鑑別要點的一對（最明確，但目前只有 1 筆）
       derived_from / formula_family  加減關係（麻黃湯 ↔ 大青龍湯）
       comparison_group 同一個鑑別群組（115 方有，這是覆蓋率的來源）
     只留真的算得出圖的對象 —— 沒有 action_profile 就疊不上去。 */
  function comparablePartners(record) {
    const ids = [];
    const push = (id) => { if (id && id !== record.id && !ids.includes(id)) ids.push(id); };
    (record.compare_with || []).forEach((c) => (c.codes || []).forEach(push));
    if (record.derived_from) push(record.derived_from.formula_id);
    (record.formula_family || []).forEach((f) => push(f.formula_id));
    if (record.comparison_group) {
      formulas.forEach((f) => { if (f.comparison_group === record.comparison_group) push(f.id); });
    }
    return ids.map((id) => formulaById.get(id)).filter((f) => f && f.action_profile);
  }

  function formulaRadarSection(record, partnerId) {
    const radarName = r => modeText(r.name_zh, r.pinyin || displayLabel(r.name_zh, r.name_en));
    const mine = actionShares(record);
    if (!mine) return "";
    const partners = comparablePartners(record);
    const partner = partners.find((p) => p.id === partnerId) || partners[0] || null;
    const theirs = partner ? actionShares(partner) : null;

    const pct = (v) => Math.round(v * 100);
    const grams = (rec, ax) => (rec.action_profile.groups_g[ax.zh] || 0);
    const herbsOf = (rec, ax) => (rec.action_profile.groups_herbs[ax.zh] || []).join("、");

    // 兩個系列用固定的第 1、2 色位（藍／橘），不是依名次上色 —— 換一個對照方，
    // 本方的顏色不可以跟著變。palette 已用 dataviz 的 validate_palette.js 對
    // #ffffff 面驗過：CVD ΔE 24.7、一般視覺 ΔE 33.6、對比度都過 3:1。
    const series = [
      { rec: record, shares: mine, cls: "s1" },
      ...(partner ? [{ rec: partner, shares: theirs, cls: "s2" }] : [])
    ];

    // 最外圈 = 兩個方的最大值進位到 10%，下限 40%（免得一個很平的方被放大到
    // 看起來像有巨大差異）。scale() 把百分比換算成 0–1 的半徑比例。
    const peak = Math.max(...mine, ...(theirs || [0]));
    const outer = Math.max(0.4, Math.ceil(peak * 10) / 10);
    const scale = (v) => v / outer;

    const rings = [0.25, 0.5, 0.75, 1].map((f) =>
      `<polygon class="kr-ring" points="${radarPolygon(ACTION_AXES.map(() => f))}"/>`).join("");
    const spokes = ACTION_AXES.map((_, i) => {
      const [x, y] = radarPoint(i, 1);
      return `<line class="kr-spoke" x1="${RADAR.CX}" y1="${RADAR.CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
    }).join("");
    /* 刻度標在最外和中間兩圈，靠垂直軸左側（text-anchor=end）—— 本來壓在
       正上方那根軸上，資料線一畫過去就疊在一起看不清。 */
    const ticks = [0.5, 1].map((f) =>
      `<text class="kr-tick" x="${RADAR.CX - 6}" y="${(RADAR.CY - RADAR.R * f + 3).toFixed(1)}"
         text-anchor="end">${Math.round(outer * f * 100)}%</text>`).join("");

    const labels = ACTION_AXES.map((ax, i) => {
      const [x, y] = radarPoint(i, RADAR.LR / RADAR.R);
      const dx = x - RADAR.CX;
      const anchor = dx > 6 ? "start" : dx < -6 ? "end" : "middle";
      return `<text class="kr-axis" x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${anchor}">${esc(modeText(ax.zh, String(i+1)))}</text>`;
    }).join("");

    const shapes = series.map((s) =>
      `<polygon class="kr-area kr-${s.cls}" points="${radarPolygon(s.shares.map(scale))}"/>`).join("");
    // 標記只畫在有值的軸上。零值全部落在圓心，八個點疊成一坨反而看不懂。
    const dots = series.map((s) => s.shares.map((v, i) => {
      if (!v) return "";
      const [x, y] = radarPoint(i, scale(v));
      const ax = ACTION_AXES[i];
      return `<circle class="kr-dot kr-${s.cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/>`
        + `<circle class="kr-hit" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13"
             data-radar-tip="${esc(`${modeText(ax.zh,"")} ${ax.en} · ${radarName(s.rec)} ${pct(v)}%（${grams(s.rec, ax)}g）｜${herbsOf(s.rec, ax)}`)}"/>`;
    }).join("")).join("");

    const legend = series.map((s) =>
      `<span class="kr-key"><i class="kr-sw kr-${s.cls}"></i>${esc(radarName(s.rec))}</span>`).join("");

    const chips = partners.length > 1
      ? `<div class="kr-picker">${partners.map((p) =>
          `<button type="button" class="kr-chip${p.id === (partner && partner.id) ? " is-on" : ""}"
             data-radar-partner="${esc(p.id)}">${esc(radarName(p))}</button>`).join("")}</div>`
      : "";

    // 表格不是備份，是主要的可讀路徑：螢幕報讀、色覺障礙、以及「到底幾克」
    // 都靠它。圖是快速看形狀，數字在這裡。
    const rows = ACTION_AXES.map((ax) => {
      const a = mine[ACTION_AXES.indexOf(ax)];
      const b = theirs ? theirs[ACTION_AXES.indexOf(ax)] : null;
      if (!a && !b) return "";
      const cell = (rec, v) => v
        ? `<td><b>${pct(v)}%</b> <small>${grams(rec, ax)}g · ${esc(herbsOf(rec, ax))}</small></td>`
        : `<td class="kr-nil">—</td>`;
      return `<tr><th scope="row">${esc(modeText(ax.zh,String(ACTION_AXES.indexOf(ax)+1)))}<small>${esc(ax.en)}</small></th>`
        + cell(record, a) + (partner ? cell(partner, b) : "") + "</tr>";
    }).join("");

    const summary = isEnglishMode() ? series.map(s => radarName(s.rec) + " · " + ACTION_AXES.map((ax,i) => (i+1)+" "+ax.en+" "+pct(s.shares[i])+"%").join(", ")).join(" / ") : `${record.name_zh} 功效組成：`
      + ACTION_AXES.map((ax, i) => mine[i] ? `${ax.zh} ${pct(mine[i])}%` : "").filter(Boolean).join("、")
      + (partner ? `；對照 ${partner.name_zh}：`
        + ACTION_AXES.map((ax, i) => theirs[i] ? `${ax.zh} ${pct(theirs[i])}%` : "").filter(Boolean).join("、") : "");

    return `<div class="k-radar" data-radar-for="${esc(record.id)}">
      <div class="kr-head">
        <div class="kr-legend">${legend}</div>
        ${chips}
      </div>
      <div class="kr-plot">
        <svg viewBox="0 0 360 326" role="img" aria-label="${esc(summary)}">
          <g>${rings}${spokes}</g>
          ${ticks}
          ${labels}${shapes}${dots}
        </svg>
        <div class="kr-tip" hidden></div>
      </div>
      <table class="kr-table">
        <caption>${modeText("依煎劑劑量佔比計算，非療效評分。組成裡的食材輔料（粳米等）不計入分母。","Share of decoction weight, excluding food adjuncts. These percentages do not measure efficacy.")}</caption>
        <thead><tr><th scope="col">${modeText("功效大類","Action group")}</th><th scope="col">${esc(radarName(record))}</th>
          ${partner ? `<th scope="col">${esc(radarName(partner))}</th>` : ""}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }

  /* CloudTCM 中文深度層 (chinese_depth_track). 方義 is card contract §1 row 9
     and sat invisible on every formula that carried it (lesson 9 again — the
     2026-08 misfile moves put real content here, so it must render).
     Paragraphs are \n-joined by the move scripts; render as <br>. */
  function formulaDepthSection(record, key, titleZh, titleEn) {
    // fang_yi_en 等英文欄位住在記錄頂層,不在 chinese_depth_track 裡 —— 英文模式
    // 先找頂層的 <key>_en,找不到才退回中文深度層。
    // 名單寫死而不是動態拼字串:動態拼的話,人和驗證器都看不出這個欄位有被讀,
    // validate-bilingual-render-parity.js 會把它報成缺口(它只能做靜態搜尋)。
    const EN_TWIN = { fang_yi_zh: "fang_yi_en", zhu_zhi_zh: "zhu_zhi_en", notes_zh: "notes_en" };
    const enTop = usableText(record[EN_TWIN[key]]);
    const text = (contentMode === "english" && enTop) || usableText((record.chinese_depth_track || {})[key]);
    if (!text) return "";
    return detailSection(titleZh, titleEn, `<p class="k-depth-text">${esc(originalText(text)).replace(/\n/g, "<br>")}</p>`);
  }

  /* 原方 back-link. formula_family lives on the BASE formula, so opening a
     derived one gave no hint it was a modification — which is the single most
     useful thing to know about 大青龍湯. Mirrored by
     scripts/link-formula-family-back.js, never authored twice. */
  /* Hero tile 2: whichever source pages this formula actually has. Styled for
     the hero gradient (translucent fill, light text) rather than reusing the
     bottom panel's white chips, which was why the first attempt was reverted.
     Falls back to the tier only when there is genuinely no link to show, so the
     tile is never empty and never claims a link that isn't there. */
  function heroSourceTile(record) {
    const chip = (url, label) =>
      `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="k-hero-src">${esc(label)} ↗</a>`;
    const links = [];
    if (record.cloudtcm_url) links.push(chip(record.cloudtcm_url, modeText("雲端中醫","CloudTCM")));
    if (record.american_dragon_url) links.push(chip(record.american_dragon_url, "American Dragon"));
    if (!links.length) return ["學習層級 Tier", record.tier || "draft"];
    return ["來源頁面 Source pages", links.join(""), true];
  }

  /* 我的病例 — the visits where Ting actually prescribed this formula.
     A formula card that cannot answer "where have I used this" is a reference
     book; with it, the knowledge layer and the clinical record are one system.
     Only de-identified fields cross over (see window.AcuTingCases): code, visit
     number, date, title, verdict — never S/O/A/P text (DECISIONS D4/D7). */
  /* 療效判定的顯示文字。鍵必須與 app.js 的 OUTCOME_VERDICTS 完全一致 ——
     那是正典,存進病歷的就是這四個值。
     這個常數先前**沒有定義**卻被下面用到,於是 formulaCaseSection 一執行到
     就 ReferenceError。它只在「這個方劑真的被用在某個病例裡」時才會走到
     (前面 rows.length 為 0 會提早 return),所以空資料看起來一切正常,
     一旦真的開始累積病例才會壞 —— 剛好在這個功能開始有價值的時候。 */
  const VERDICT_LABEL = {
    improved: ["改善", "Improved"],
    no_change: ["無變化", "No change"],
    worsened: ["加重", "Worsened"],
    lost_followup: ["失訪", "Lost to follow-up"],
  };

  function formulaCaseSection(record) {
    const api = window.AcuTingCases;
    if (!api || !api.usedIn) return "";
    // 2026-12-02 Phase A:方劑 / 中藥 / 穴位卡共用 app.js 的同一個「我的病例」區塊(含判定分布與「不代表療效」)
    if (api.useSectionHtml) return api.useSectionHtml("formula", record.id, "方", { bare: true });
    const rows = api.usedIn("formula", record.id);
    if (!rows.length) return "";
    const cases = new Set(rows.map((r) => r.caseId));
    return `<p class="k-case-count">${esc(`${cases.size} 個病例 · ${rows.length} 次就診用過本方`)}</p>
      <ul class="k-case-list">${rows.slice(0, 12).map((r) => {
        const v = VERDICT_LABEL[r.verdict];
        return `<li>
          <button type="button" class="k-case-open" data-case-open="${esc(r.caseId)}">
            <span class="kc-code">${esc(r.patientCode || "—")}</span>
            <span class="kc-title">${esc(r.caseTitle || "未命名病例")}</span>
          </button>
          <span class="kc-meta">${esc([r.visitNumber ? `第 ${r.visitNumber} 診` : "", r.date].filter(Boolean).join(" · "))}</span>
          ${v ? `<span class="kc-verdict kc-${esc(r.verdict)}">${esc(modeText(v[0], v[1]))}</span>` : ""}
        </li>`;
      }).join("")}</ul>
      ${rows.length > 12 ? `<p class="k-meta">${esc(`另有 ${rows.length - 12} 次，見病例區`)}</p>` : ""}`;
  }

  function formulaSourceLinks(record) {
    const a = (url, label, note) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="k-src-link"${note ? ` title="${esc(note)}"` : ""} style="margin-right:6px;display:inline-block;padding:2px 8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:4px;color:#0284c7;font-size:0.85em;text-decoration:none;">${esc(label)} ↗</a>`;
    const out = [];
    if (record.cloudtcm_url) {
      // 3 formulas link to a page filed under a different name (理中湯 for
      // 理中丸, 生脈飲 for 生脈散, 八味地黃丸 for 金匱腎氣丸). Say so on the
      // chip — clicking through to a differently-named page otherwise reads
      // like a broken link, and for 金匱腎氣丸 the target really does differ
      // by one herb (肉桂 vs 桂枝), which she needs to know before trusting it.
      const note = usableText(record.cloudtcm_link_note);
      out.push(a(record.cloudtcm_url, "雲端中醫 CloudTCM", note));
      if (note) out.push(`<small class="k-src-note" style="display:block;color:#92400e;font-size:0.78em;margin-top:2px;">※ ${esc(note)}</small>`);
    }
    if (record.american_dragon_url) out.push(a(record.american_dragon_url, "American Dragon"));
    return out.length ? out.join("") : `<span class="k-meta">${esc(record.tier || "draft")}</span>`;
  }

  function formulaDerivedFrom(record) {
    const d = record.derived_from;
    if (!d) return "";
    return `<p class="k-derived-from">原方 <a href="#" data-formula-jump="${esc(d.formula_id)}">${esc(d.name_zh)}</a>
      <span class="kdf-rel">${esc(d.relation || "")}</span>
      ${(d.change || []).map((c) => `<code>${esc(c)}</code>`).join(" ")}
      ${d.indication_zh ? `<span class="kdf-ind">${esc(d.indication_zh)}</span>` : ""}</p>`;
  }

  /* 66d3e72 merged the flat English condition lists (ad_treats_en, and the
     applications_en that carries the same American Dragon list) into the
     現代運用索引 chip cloud. Reprinting them as a section too would show the
     same 24 conditions twice on one tab. This asks the only question that
     matters at render time — is this list already on the card? — instead of
     hardcoding which fields were merged: 7 of the 8 English-only 現代應用 are
     100% covered by the chips, 人參敗毒散 is 0% covered and must still render.
     Nothing is filtered item by item; a list either belongs here whole or was
     absorbed whole, so no half-list of fragments can reach the card. */
  const chipKey = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9一-鿿]/g, "");
  function alreadyShown(list, shownLists) {
    const items = cleanList(list);
    if (!items.length) return false;
    const shown = new Set(shownLists.flatMap((l) => cleanList(l)).map(chipKey));
    if (!shown.size) return false;
    return items.filter((v) => shown.has(chipKey(v))).length / items.length >= 0.8;
  }
  function absorbedByModernIndex(list, record) {
    return alreadyShown(list, [
      record.modern_applications_en || record.treats_en || ((record.english_exam_track || {}).treats_en),
      record.modern_applications_zh || record.treats_zh
    ]);
  }

  /* 現代應用 — what this formula treats today. Kept separate from CloudTCM's
     modern_diseases_zh: that list has 系統性紅斑性狼瘡 and 心肌梗塞 under
     麻黃湯, which is keyword association rather than clinical application. Both
     are shown, each under its own heading and its own source. */
  function formulaModernSection(record) {
    const out = [];
    // Gate on either language, not on 中文 alone: 8 formulas carry
    // applications_en with no applications_zh and 5 carry modern_research_en
    // with no _zh. A zh-only gate leaves that English in the data and off the
    // card — the invisible-English failure this project keeps hitting.
    // detailPairedList already falls back to whichever side exists.
    const app = cleanList(record.applications_zh), appEn = cleanList(record.applications_en);
    // 課件 Chinese prose is never in the chip cloud, so it always renders; a
    // bare English list only renders when the index did not already absorb it.
    if (app.length || (appEn.length && !absorbedByModernIndex(appEn, record))) {
      out.push(detailSection("現代應用", "Modern applications (course notes)", detailPairedList(app, appEn)));
    }
    // American Dragon's TREATS list: 24 English condition names, a different
    // granularity from the Chinese prose above. They used to share
    // applications_zh/_en, where the length mismatch made detailPairedList fall
    // back to Chinese only — the English was in the data and invisible on the
    // card. Its own section, so both actually render.
    const adTreats = cleanList(record.ad_treats_en);
    if (adTreats.length && !absorbedByModernIndex(adTreats, record)) {
      out.push(detailSection("現代應用（American Dragon 清單）", "Conditions treated — American Dragon", detailList(adTreats)));
    }
    // Research sentences are prose, never chips — no absorption check needed.
    const res = cleanList(record.modern_research_zh), resEn = cleanList(record.modern_research_en);
    if (res.length || resEn.length) out.push(detailSection("現代藥理", "Modern research (course notes)", detailPairedList(res, resEn)));
    // modern_diseases_zh is NOT rendered. It is CloudTCM keyword co-occurrence:
    // whatever disease names happened to appear on the same page. That is why
    // 桂枝湯 carried 心肌梗塞, 痲瘋 and 麻疹, and why Ting could not work out what
    // the block was for — there was nothing to work out. It answered no question
    // a reader has, while sitting above 現代應用, which answers the real one.
    //
    // The data stays in the record (§0 — this is a display decision, not a
    // deletion) and the template's §1 row 13b is corrected to match. If a use
    // for it ever appears, it comes back as a deliberate section, not as the
    // loudest thing on the card.
    return out.join("");
  }

  /* Bridge to js/notes.js. Kept as a one-line helper so the herb and formula
     panel builders don't each repeat the display-name assembly. */
  function notesPanel(kind, record) {
    if (!window.AcuTingNotes) return '<p class="k-detail-empty">筆記模組未載入 / Notes module not loaded</p>';
    const name = [usableText(record.name_zh), usableText(record.pinyin) || usableText(record.name_en)]
      .filter(Boolean).join(" ");
    return window.AcuTingNotes.panel(kind, record.id, name || record.id);
  }

  function syndromeHeroSummary(record) {
    const zh = cleanList(record.pattern_indications_zh || record.pattern_tags_zh);
    if (zh.length) {
      const shortItems = zh.map((s) => String(s || "").split("：")[0].split(" - ")[0].split("・")[0].trim()).filter(Boolean);
      const summary = [...new Set(shortItems)].slice(0, 3).join(" · ");
      if (summary.length <= 40) return summary;
      return summary.slice(0, 38) + "…";
    }
    const en = cleanList(record.ad_syndromes_en || record.pattern_indications_en);
    if (en.length) return en.slice(0, 2).join(" · ");
    return comparisonGroupLabel(record.comparison_group) || "—";
  }

  function categoryDisplay(record, fallback) {
    const raw=record.category || record.category_zh || record.category_en || fallback;
    if (!isEnglishMode()) return raw;
    return record.category_en || categoryText(String(raw || ""));
  }
  function herbChannelsEn(record) {
    const en=cleanList(record.tcm_properties?.meridian_tropism_en);
    return (en.length ? en : cleanList(record.channels_en)).join(" / ");
  }
  function herbChannelDisplay(h) {
    const zh = esc(herbChannelsZh(h).join(" / "));
    const en = esc(herbChannelsEn(h));
    if (isEnglishMode()) return en || (zh ? "Original text: Chinese · " + zh : "");
    return [zh, en].filter(Boolean).join(" · ");
  }
  // Only for fixed "中文 English" headings, never for medical prose.
  function uiHeading(label) {
    return modeText(label, label.replace(/^[\u3400-\u9fff]+\s+(?=[A-Za-z])/, ""));
  }
  function detailShell(record, kind, panels) {
    panels = panels.map(p => ({...p, label:uiHeading(p.label)}));
    const boardEntry = boardLists[kind]?.get(record.id)?.entry;
    /* Once detailSection() drops placeholder-only sections, a tab can end up
       with nothing in it — 藥對 on a formula with no recorded pairs. An empty
       tab is worse than a 待補 line, because it reads as a loading bug. The
       notes tab always stays: it is Ting's own layer and starts empty by
       design. */
    panels = (panels || []).filter((p) => p && (p.id === "notes" || String(p.content || "").trim()));
    const eyebrow = kind === "formula" ? "FORMULA STUDY CARD"
      : kind === "pharm" ? "DRUG LABEL CARD"
      : "MATERIA MEDICA STUDY CARD";
    const identity = [record.category || record.category_en, record.tier ? `tier: ${record.tier}` : "", record.id].filter(Boolean).join(" · ");
    const mappedHerb = kind === "herb" ? (HERB_URL_MAP.get(record.id) || HERB_URL_MAP.get(usableText(record.name_zh))) : null;
    // Most herb cards (Codex + Claude batches) never set the dedicated
    // record.cloudtcm_url / record.american_dragon_url fields — those sources
    // only live inside source_citations. Without an http(s) filter here, the
    // "find first citation with a url" fallback below picks whichever came
    // first in the array, which is often a curriculum file path like
    // "curriculum/herbs/...md#L1-L2" (truthy .url, not a real link) — that
    // then got rendered as if it were the herb's external reference link.
    const herbCitations = kind === "herb" ? (record.source_citations || []) : [];
    const citedUrl = (re) => herbCitations.find((source) => source?.url && re.test(source.url))?.url;
    const citedCloudtcmUrl = citedUrl(/cloudtcm\.com/i);
    const citedAmericanDragonUrl = citedUrl(/americandragon\.com/i);
    const preferredCitation = kind === "herb"
      ? herbCitations.find((source) => source?.url && /^https?:\/\//.test(source.url) && /主要外部圖像|圖像與藥材辨識/.test(source.scope || ""))
        || herbCitations.find((source) => source?.url && /^https?:\/\//.test(source.url))
      : null;
    const herbReferenceUrl = mappedHerb?.page_url || record.cloudtcm_url || citedCloudtcmUrl || preferredCitation?.url
      || record.exact_source_url || (record.source_urls || []).find(Boolean) || "";
    const herbReferenceLabel = mappedHerb || record.cloudtcm_url || citedCloudtcmUrl
      ? "雲端中醫 CloudTCM"
      : (preferredCitation?.name || "外部藥材參考 Source");
    const herbDragonUrl = record.american_dragon_url || citedAmericanDragonUrl;
    // 西藥卡不能沿用中藥的 glance row:那三格會在華法林上印出「性味 待補」
    // 「歸經 待補」—— 那不是缺資料,是**這些概念不適用於西藥**。印「待補」等於
    // 暗示遲早會補上,是渲染層在說資料沒說過的話(與假劑量 6~15g 同一種錯)。
    const facts = kind === "pharm"
      ? [
          // 用列表卡已經在用的同一組解析(classLabelOf / drugtarget_id 查表),
          // 不要另外猜欄位名 —— 猜錯就印「待補」,而那會被讀成「這味藥缺資料」。
          ["分類 Class", (() => {
            const c = pharmClassById.get(record.drugclass_id);
            const base = c ? displayLabel(c.name_zh,c.name_en) : "";
            // subclass_en(14 種)比大分類精確:「ACE Inhibitor」之於「降血壓藥」。
            const sub = displayLabel(record.subclass_zh,record.subclass_en);
            return [base, sub].filter(Boolean).join(" · ") || "待補";
          })()],
          ["作用標的 Target", (() => {
            // 多標的藥(drugtarget_ids,2026-12-21 原子化契約)要全部列出;只讀單數欄位會讓第二個標的消失。
            const names = pharmTargetsOf(record).map((t) => modeText(t.name_zh || t.name_en, t.name_en || t.name_zh));
            if (names.length) return names.join(contentMode === "english" ? "; " : "；");
            // 沒有標的時,資料自己解釋了為什麼(「滲透作用不經受體,drugtarget_id
            // 刻意為 null」)。印那句話,比印「待補」誠實 —— 待補暗示總有一天會補。
            return usableText(record.target_note_zh) || usableText(record.target_note_en) || "待補";
          })()],
          ["官方標籤 Label", (() => {
            const title = esc(usableText(record.dailymed_label_title) || usableText(record.medlineplus_title) || "待補");
            const id = record.dailymed_setid;
            if (record.dailymed_url_kind !== "verified_exact" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) return title;
            const url = `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${id}`;
            return record.dailymed_url === url
              ? `<a class="pharm-label-link" href="${url}" target="_blank" rel="noopener noreferrer">${title} ↗</a>`
              : title;
          })(), true],
        ]
      : kind === "formula"
      ? [
          ["分類 Category", categoryDisplay(record,modeText("待補","Not available"))],
          // Ting removed the Tier tile long ago and wants this slot to be the
          // CloudTCM link instead — it is the page she actually opens from a
          // formula card. Falls back to the tier only when no link exists, so
          // the tile is never empty.
          //
          // 2026-08-06: a first attempt to put BOTH links here was reverted for
          // styling — formulaSourceLinks() paints white chips that glare on the
          // #70405d→#a05d7d gradient. The fix is hero-native styling, not
          // dropping the link. 2026-08-07: the tile only ever offered CloudTCM,
          // so the 67 formulas that have an American Dragon page and no CloudTCM
          // one showed "Tier: draft" — a filled link field rendering as nothing.
          heroSourceTile(record),
          // Ting wants the herbs themselves here, not a count — the tile is
          // the first thing she reads on a formula card. Falls back to pinyin
          // when a curriculum ingredient has no Chinese name yet.
          ["組成 Composition", compositionSummary(record.composition)],
          ["主治證型 Syndromes", syndromeHeroSummary(record)]
        ]
      : [
          ["分類 Category", categoryDisplay(record,modeText("待補","Not available"))],
          ["性味 Properties", usableText(record.properties_taste_temp || record.taste_temperature_zh) || "待補"],
          ["歸經 Channels", cleanList(herbChannelsZh(record)).join("、"), false, herbChannelsEn(record)],   // 見 herbChannelsZh
          // All three Tier-2 sites, in Ting's order (CloudTCM → American Dragon
          // → atlas), each labelled by how far it can be trusted. A derived
          // American Dragon URL and an atlas index page are useful links but
          // they are not verified per-herb pages, and the card says so rather
          // than presenting all three as equivalent.
          ["外部參考 Sources", herbSourceLinks(record, herbReferenceUrl, herbDragonUrl), Boolean(herbReferenceUrl || herbDragonUrl || record.atlas_url)]
        ];
    return `
      <div class="k-detail-shell">
        <div class="k-detail-toolbar">
          <span>${esc(kind === "formula" ? modeText("方劑資料庫 / Formula","Formula") : kind === "pharm" ? modeText("西藥資料庫 / Drug label","Drug label") : modeText("中藥資料庫 / Materia Medica","Materia Medica"))}</span>
          <select class="reading-chapters" data-detail-chapters aria-label="${esc(modeText("章節導覽", "Chapters"))}">
            <option value="">${esc(modeText("跳至章節…", "Jump to chapter…"))}</option>
            ${panels.map((panel, index) => `<option value="${esc(panel.id)}">${String(index + 1).padStart(2, "0")} ${esc(panel.label)}</option>`).join("")}
          </select>
          <button type="button" class="k-detail-close" data-detail-close aria-label="${esc(modeText("關閉詳情", "Close details"))}">${esc(modeText("返回列表", "Back to list"))}</button>
        </div>
        <header class="k-detail-hero">
          <div class="k-detail-watermark" aria-hidden="true">${esc((modeText(record.name_zh, record.name_en) || record.pinyin || "?").slice(0, 1))}</div>
          <div class="k-detail-hero-top">
            <div>
              <div class="k-detail-badges"><span>${esc(categoryDisplay(record,kind))}</span>${boardMark(kind, record.id)}</div>
              ${boardEntry ? `<p class="k-detail-eyebrow">${esc(boardEntry)}</p>` : ""}
              ${isEnglishMode() ? `<h2>${esc(displayLabel(record.name_zh,record.name_en,record.pinyin))} <small>${esc(record.pinyin || record.pinyin_toned || "")}</small></h2>
              ${record.pharmaceutical_latin || record.latin_name ? `<p class="k-detail-en k-detail-latin">${esc(record.pharmaceutical_latin || record.latin_name)}</p>` : ""}` : kind === "formula" ? `<h2>${esc(record.name_zh || record.pinyin)} <small>${esc(record.pinyin)}</small></h2><p class="k-detail-en">${esc(record.name_en)}</p>` : `
              <h2>${esc(record.name_zh || record.name_en)} <small>${esc(record.pinyin || record.pinyin_toned || "")} · ${esc(record.name_en || "")}</small></h2>
              ${(record.pharmaceutical_latin || record.latin_name) ? `<p class="k-detail-en k-detail-latin">${esc(record.pharmaceutical_latin || record.latin_name)}</p>` : ""}
              `}
            </div>
          <div class="k-detail-header-actions">
            ${statusPill(record.review_status)}
          </div>
          </div>
          <div class="k-detail-fact-grid">
            ${facts.map(([label, value, isRawHtml, englishValue]) => {
              const text = englishValue === undefined ? originalText(value) : displayLabel(value, englishValue);
              return `<article><span>${esc(uiHeading(label))}</span><strong>${isRawHtml ? value : esc(!text || value === "待補" ? modeText("待補","Not available") : text)}</strong></article>`;
            }).join("")}
          </div>
        </header>
        <div class="k-review-banner"><strong>Draft · source review pending</strong><span>${modeText("私人學習參考，不是醫療建議；現代病名關聯仍需辨證與來源核對。","Private study reference only. This is not medical advice. Check sources and differentiate patterns before using biomedical associations.")}</span></div>
        <div class="k-detail-study-layout">
          <main class="k-detail-panels">
            ${panels.map((panel) => `<section class="k-detail-panel" id="knowledge-section-${panel.id}" data-detail-panel="${panel.id}" tabindex="-1"><h2>${esc(panel.label)}</h2>${panel.content}</section>`).join("")}
          </main>
          <aside class="k-detail-sidebar" aria-label="${modeText("學習卡快速導覽","Study card navigation")}">
            <section class="k-detail-sidebar-box">
              <h3>${modeText("快速導覽","Quick navigation")}</h3>
              ${panels.map((panel, index) => `<button type="button" data-detail-jump="${panel.id}"><span>${String(index + 1).padStart(2, "0")}</span>${esc(panel.label)}</button>`).join("")}
            </section>
            <section class="k-detail-sidebar-box k-detail-review-box">
              <h3>${modeText("資料狀態","Review status")}</h3>
              <p>${statusPill(record.review_status)}</p>
              <small>${modeText("內容需依教材、機構資料庫與 Ting 課件逐欄核對。","Check each field against textbooks, institutional databases and Ting’s course materials.")}</small>
              ${window.AcuTingReview ? window.AcuTingReview.strip(kind, record.id, record.review_status) : ""}
            </section>
          </aside>
        </div>
      </div>`;
  }

  function formulaPanels(record) {
    const exam = record.english_exam_track || {};
    const actions = cleanList(record.actions_en).length ? record.actions_en : (cleanList(exam.actions_en).length ? exam.actions_en : []);
    const indications = cleanList(record.pattern_indications_en).length ? record.pattern_indications_en : (cleanList(exam.pattern_indications_en).length ? exam.pattern_indications_en : []);
    const modifications = cleanList(exam.modifications_en).length ? exam.modifications_en : record.modifications_en;
    /* 濃縮藥粉 only exists on a handful of formulas — 45 of 1,610 composition
       rows — so on every other card it printed 待來源核對 down a whole column.
       Same call Ting already made on 原典用量: the field stays in the data, the
       column only appears on cards that have a value in it. */
    const showGranule = (record.composition || []).some(
      (i) => usableText(i.granule_reference_g) || usableText(i.granule_dose_g));
    const composition = (record.composition || []).map((item) => {
      /* herb_id 先(2026-12-15):組成表的 herb_id 是結構化的身分,名字比對只是退路。
         只認名字時,製附子/制附子(herb.fu_zi,卡名「附子」)這類炮製寫法連不到卡,
         沙參、茜草根、旱蓮草還會連到已退役的卡。實測 1653 列:連到卡 1512 → 1652。 */
      const herb = item.herb_id ? herbById.get(item.herb_id) : (item.pinyin && herbByPinyin.get(normalizeKey(item.pinyin))) || (item.herb_zh && herbByNameZh.get(usableText(item.herb_zh))) || (item.herbZh && herbByNameZh.get(usableText(item.herbZh)));
      const label = [!isEnglishMode() && usableText(item.herb_zh), usableText(item.pinyin), usableText(item.herb_en)].filter(Boolean).join(" • ") || originalText(item.herb_zh) || "Composition item pending";
      const role = displayLabel(usableText(item.role_zh),usableText(item.role_en));
      // 原典用量 dropped from the table on Ting's call (「原典用量不用，全部
      // 用生藥煎劑就好」). Only 22 of 201 formulas carry one and the rest
      // printed a column of 待補. The field is NOT deleted from the data —
      // §0 — it simply no longer occupies a column on the card.
      const decoctionDose = doseValue(item.decoction_reference_g || item.decoction_dose_g || item.dose_range);
      /* D29 基準標示(2026-08-27):這一欄的數字混裝過至少三種互不可比的基準。
         至寶丹雄黃 30g 是**整批製方量**(成品每丸 3g、一次一丸),而單味藥典
         上限是 0.05–0.1g —— 不標基準,同一格數字就是 300 倍的誤讀。A3 查證
         推翻了「劑量錯很多倍」的原判:錯的是欄位語意不是數字,所以修法是
         把基準說出來,不是改數字。
         只有標過 dose_basis 的列才顯示標籤 —— 340 列 ≥30g 裡目前只有 3 列
         有來源支持,其餘留空是誠實的(D29:沒有來源就不標)。 */
      const BASIS_LABEL = {
        formula_batch_amount: "整批製方量",
        per_unit_exposure: "成品單位量",
        adult_daily_herb_dose: "單味日劑量",
        classical_text_amount: "古籍原文量",
        raw_material_equivalent: "原料等價量",
      };
      const basisTag = item.dose_basis && BASIS_LABEL[item.dose_basis]
        ? `<small class="k-dose-basis" title="${esc(String(item.dose_basis_note_zh || ""))}">${esc(BASIS_LABEL[item.dose_basis])}</small>`
        : (item.dose_basis_status === "malformed"
          ? `<small class="k-dose-basis k-dose-basis-warn" title="${esc(String(item.dose_basis_note_zh || ""))}">基準未定</small>`
          : "");
      const granuleDose = doseValue(item.granule_reference_g || item.granule_dose_g);
      const granuleContext = [usableText(item.granule_concentration_ratio), usableText(item.granule_brand)].filter(Boolean).join(" · ");
      // What this herb does IN THIS FORMULA (Ting: 加上每一味要在這個方劑的功效, 中文就好).
      // Distinct from the herb's own 功效 on its card - 杏仁 alone descends Lung qi;
      // 杏仁 in 麻黃湯 is the 佐 that pairs one-down against Ma Huang's one-up.
      // in_formula_zh comes first: it is the short, curated line rescued from
      // pattern_indications_zh by fix-formula-misfiled-composition.js, and it
      // is more useful here than elucidation_zh's several paragraphs.
      const zhReason = cleanList(item.in_formula_zh || item.role_reason_zh || item.function_in_formula_zh || item.role_note_zh || item.elucidation_zh).join("； ");
      const enReason = cleanList(item.in_formula_en || item.actions_en).join("; ");
      let roleReasonHtml = "";
      if (isEnglishMode() && cleanList(item.in_formula_en).length && enReason) {
        roleReasonHtml = esc(originalText(enReason));
      } else if (zhReason && enReason && zhReason !== enReason) {
        roleReasonHtml = `${esc(zhReason)}<br><small class="k-en" style="color:var(--text-muted, #71717a); display:block; margin-top:4px; line-height:1.4; font-weight:normal;">${esc(enReason)}</small>`;
      } else {
        roleReasonHtml = esc(zhReason || enReason);
      }
      return `<tr>
        <th scope="row"><div>${herb ? relationButton(herb.id, label, "herb") : `<span>${esc(label)}</span>`}${role ? `<small>${esc(role)}</small>` : ""}
          ${!herb && item.herb_id ? `<small class="kv-missing">${modeText("未找到引用的藥材卡，不代換。 Herb card unavailable. No substitution.", "Herb card unavailable. No substitution.")} ${esc(item.herb_id)}</small>` : ""}</div></th>
        <td class="k-dose-role">${roleReasonHtml ? roleReasonHtml : '<span class="k-detail-empty">—</span>'}</td>
        <td>${esc(decoctionDose)}${basisTag}</td>
        ${showGranule ? `<td><strong>${esc(granuleDose)}</strong>${granuleContext ? `<small>${esc(granuleContext)}</small>` : ""}</td>` : ""}
      </tr>`;
    }).join("");
    const relatedFormulas = (record.related_formulas || []).map((id) => relationButton(id, formulaLabel(id), "formula")).join("");
    /* 區塊 15 的兩條連結線走同一個 chip 區:related_conditions(病證)與
       tcm_pattern_ids(證候,derive-formula-pattern-links.js 接的線)。早期資料把
       pattern.* 塞在 related_conditions 裡,所以要去重,不然同一證型印兩顆。 */
    const relatedLinkIds = [...new Set([
      ...(record.related_conditions || []),
      ...(record.tcm_pattern_ids || []),
    ])];
    const relatedConditions = entityChips(relatedLinkIds);
    /* 現代運用索引 read only modern_clinical_use_tags, which is null on most
       formulas — so the section rendered "—" while the record was actually
       carrying 感冒 / Common Cold and 營衛不和 / Ying-Wei Disharmony in
       condition_tags_* and pattern_tags_*. The bilingual tag layer existed and
       nothing rendered it (template lesson 9, and lesson 2's warning that the
       tag layer dies silently because the card still looks fine).
       Pairs are index-aligned per §2; a zh with no en shows the zh alone rather
       than a half-translation. */
    /* A 中文 side carrying no letter, digit or CJK character is not Chinese —
       it is what a translation pass left behind after emptying a parenthetical:
       麻黃湯 holds "( )" against "Rheumatoid arthritis (inflammation intense but
       short)", and 85 chips across 58 formulas print that way. Treated as absent
       so the chip shows the English alone; nothing is dropped, because "( )" says
       nothing. The 中文 still needs restoring in data/**, which is another line's
       work — this only stops the card printing the artifact. */
    const contentlessZh = (s) => !/[\p{L}\p{N}]/u.test(String(s || ""));
    const bilingualTagItems = (zhList, enList, kindZh, kindEn) => {
      const zh = cleanList(zhList), en = cleanList(enList);
      if (!zh.length && !en.length) return [];
      const maxLen = Math.max(zh.length, en.length);
      const items = [];
      for (let i = 0; i < maxLen; i++) {
        const raw = (zh[i] || "").trim();
        const z = contentlessZh(raw) ? "" : raw;
        const e = (en[i] || "").trim();
        const label = displayLabel(z, e);
        if (!label) continue;
        items.push({ label, search: z || e, kindZh, kindEn });
      }
      return items;
    };
    const treatsZh = cleanList(record.modern_applications_zh || record.treats_zh);
    const treatsEn = cleanList(record.modern_applications_en || record.treats_en || exam.treats_en);

    /* The same tag reaching the cloud from two source fields printed twice:
       桂枝湯 showed 感冒 · Common Cold beside 感冒 · Common cold, differing only
       in case — 126 such chips across 71 formulas. Dedupe on the whole label, so
       發熱 · Fever and 發熱 · Puerperal fever both survive: they share a 中文 word
       but are different conditions, and 白虎湯 carries seven such fevers. Curated
       condition/pattern tags are added first, so they win over the treats copy. */
    const modernItems = [];
    const seenChip = new Set();
    for (const it of [
      ...bilingualTagItems(record.condition_tags_zh, record.condition_tags_en, "病證", "condition"),
      ...bilingualTagItems(record.pattern_tags_zh, record.pattern_tags_en, "證型", "pattern"),
      ...bilingualTagItems(treatsZh, treatsEn, "現代運用", "condition")
    ]) {
      const key = it.label.toLowerCase().replace(/\s+/g, " ");
      if (seenChip.has(key)) continue;
      seenChip.add(key);
      modernItems.push(it);
    }
    const allModernChips = modernItems.map((it) =>
      `<button type="button" class="k-modern-chip k-chip-${it.kindEn}" data-search-term="${esc(it.search)}"
          title="${esc(modeText(it.kindZh + " — 點擊全站搜尋","Search across workspaces"))}">${esc(it.label)}</button>`).join("");
    // Count what the cloud actually shows. It was summed from the raw array
    // lengths, so the drawer label over-counted by every chip deduped away.
    const totalModernCount = modernItems.length;

    let modernIndexHtml = '<p class="k-detail-empty">待補</p>';
    if (allModernChips) {
      if (totalModernCount > 8) {
        modernIndexHtml = `<details class="k-chip-drawer" open>
          <summary class="k-chip-drawer-summary">
            <span>${modeText(`現代運用標籤雲（共 ${totalModernCount} 項，點擊可折疊/展開）`,`Modern applications (${totalModernCount})`)}</span>
            <span class="k-chip-toggle-icon"></span>
          </summary>
          <div class="k-chip-drawer-body">
            <div class="k-chip-cloud">${allModernChips}</div>
          </div>
        </details>`;
      } else {
        modernIndexHtml = `<div class="k-chip-cloud">${allModernChips}</div>`;
      }
    }

    /* American Dragon 證型 sat under 主治證型 as its own subhead until 66d3e72
       rewrote this panel. Restoring it verbatim would double-print: on 202 of
       the 212 formulas that carry ad_syndromes_en it is the same list as
       pattern_indications_en, already paired with the 中文 line right above.
       Ten formulas carry something genuinely different — 桂枝湯 Chest Bi,
       理中丸 Colon Cold, 六一散 summer-heat — and those are the ones that were
       lost. Same 80% test as the modern index, one shared helper. */
    const adSyndromes = cleanList(record.ad_syndromes_en);
    const adSyndromesBlock = (adSyndromes.length && !alreadyShown(adSyndromes, [indications, record.pattern_indications_en]))
      ? `<h4 class="k-subhead">${modeText("American Dragon 證型 Syndromes","American Dragon syndromes")}</h4>${detailList(adSyndromes)}`
      : "";

    const safety = [...new Set([...(record.safety_flags || []), ...(record.herb_drug_cautions || [])])];
    /* 這一區的標題一直是「禁忌與注意事項」,但它只印得出其中一項:
     * `contraindications_zh || cautions_zh` 是**二選一**,禁忌非空時注意事項
     * 整段短路掉;而 `cautions_en` 從來沒有被任何一行讀過。
     *
     * 在 A1(a) 把「禁忌/注意」按方向拆成兩個欄位之前,這個缺陷是隱形的 ——
     * 兩欄裝著同一份文字,印哪一欄都一樣。拆開之後它立刻變成資料層做對了、
     * 畫面卻少一半:150 句被歸進 cautions_* 的安全文字當場離開卡面,包括
     * 麻黃湯「高血壓者慎用」「孕婦慎用」、補陽還五湯與抗凝血劑併用的出血風險。
     *
     * 改成兩個都印,各自帶小標。舊卡上兩欄仍有逐字複本(尚未遷移的 63 張),
     * 重複的要擋掉,不然同一份清單會印兩次。
     *
     * 但**去重要逐項做,不能整塊做**。第一版寫成
     *   alreadyShown(cautionsZh, [contraZh]) || alreadyShown(cautionsEn, [contraEn])
     * —— 任一語言側 80% 重複就把**整個**注意事項區(兩種語言一起)藏掉。
     * 於是 A1 的孤兒回填一落地,24 句立刻在 18 張卡上重新消失:五苓散英文側
     * 88% 重複,把中文側 4 句獨有的一起帶走(「不宜長期服用」在裡面);
     * 補陽還五湯英文側 100% 重複,把與抗凝血劑併用的出血風險整段帶走。
     * 這跟它要修的 `||` 是同一種病 —— 用整塊的判斷處理逐項的事實。
     *
     * 規則:**併集,但先扣掉已經印過的那幾條**。兩側等長時整列一起留或一起丟,
     * 才不會把逐索引配對打散(detailPairedList 只在等長時配對)。
     *
     * 已知代價:等長時只要有一半不是重複,整列就留下,於是另一半會印第二次 ——
     * 全庫 41 處,清一色是「英文那句在禁忌區出現過、中文那句是新的」
     * (麻黃湯 "Use only for short periods of time."、涼膈散 "Weak patients.")。
     * 不改成逐語言獨立過濾,是因為那會讓兩側長度變成**巧合相等**而內容錯位 ——
     * 那正是同一天在 modern_pharmacology 修掉的錯配 bug。
     * 取捨很清楚:**同一句印兩次是雜訊,少印一句是安全問題**。 */
    const contraindicationsZh = cleanList(record.contraindications_zh);
    const contraindicationsEn = cleanList(record.contraindications_en || exam.contraindications_en);
    const rawCautionsZh = cleanList(record.cautions_zh);
    const rawCautionsEn = cleanList(record.cautions_en);
    const shownZh = new Set(contraindicationsZh.map(chipKey));
    const shownEn = new Set(contraindicationsEn.map(chipKey));
    const { zh: cautionsZh, en: cautionsEn } = (() => {
      if (rawCautionsZh.length && rawCautionsEn.length && rawCautionsZh.length === rawCautionsEn.length) {
        const keep = rawCautionsZh.map((v, i) =>
          !(shownZh.has(chipKey(v)) && shownEn.has(chipKey(rawCautionsEn[i]))));
        return { zh: rawCautionsZh.filter((_, i) => keep[i]), en: rawCautionsEn.filter((_, i) => keep[i]) };
      }
      return {
        zh: rawCautionsZh.filter((v) => !shownZh.has(chipKey(v))),
        en: rawCautionsEn.filter((v) => !shownEn.has(chipKey(v))),
      };
    })();
    const contraHasContent = contraindicationsZh.length || contraindicationsEn.length;
    const cautionsHasContent = cautionsZh.length || cautionsEn.length;
    const contraHtml = (contraHasContent || cautionsHasContent)
      ? `${contraHasContent ? `${cautionsHasContent ? `<h4 class="k-subhead">${modeText("禁忌 Contraindications","Contraindications")}</h4>` : ""}${detailPairedList(contraindicationsZh, contraindicationsEn)}` : ""}` +
        `${cautionsHasContent ? `<h4 class="k-subhead">${modeText("注意事項 Cautions","Cautions")}</h4>${detailPairedList(cautionsZh, cautionsEn)}` : ""}`
      : detailList(safetyList(safety));

    return [
      { id: "core", label: "考試核心 Exam Core", content: `${formulaExamBanner(record)}${formulaSongSection(record)}${formulaDerivedFrom(record)}${formulaGlanceRow(record)}<div class="k-detail-columns">${detailSection("功用", "Actions", detailPairedList(record.actions_zh, actions))}${detailSection("主治證型", "Pattern indications", detailPairedList(record.pattern_indications_zh, indications) + adSyndromesBlock)}${formulaSymptomSection(record)}${detailSection("常見加減與鑑別", "Modifications & differentiation", detailPairedList(record.modifications_zh, modifications) + (cleanList(record.ad_modifications_en).length ? `<h4 class="k-subhead">${modeText("American Dragon 加減","American Dragon modifications")}</h4>${detailList(record.ad_modifications_en)}` : ""))}${detailSection("方劑群組", "Comparison group", usableText(record.comparison_group) ? `<p>${esc(comparisonGroupLabel(record.comparison_group))}</p>` : "")}</div>${formulaDepthSection(record, "fang_yi_zh", "方義 為什麼這樣配", "Formula rationale (CloudTCM source notes)")}${detailSection("方劑家族 加減變化", "Base formula → what changed → what it treats", formulaFamilySection(record))}${detailSection("類方鑑別", "How this differs from its neighbours", formulaRadarSection(record) + formulaCompareSection(record))}` },
      { id: "composition", label: "組成中藥 Composition", content: detailSection("組成與君臣佐使 · 方劑分析", "Roles, actions and reference doses · Select an herb to open its card", composition ? `${record.composition_suspect ? `<p class="k-comp-suspect">⚠️ ${modeText("這個方的組成只有一味，而且那一味就是方名的開頭 —— 很可能是匯入時被截斷，<strong>不要當成完整組成</strong>。待由課件補齊。","The only ingredient listed matches the start of the formula name. The import may be truncated. <strong>Do not treat this as the full composition.</strong> Check course materials.")}</p>` : ""}<div class="k-dose-table-wrap"><table class="k-dose-table"><thead><tr><th>${modeText("中藥 Herb","Herb")}</th><th>${modeText("本方功效","Role in formula")}</th><th>${modeText("生藥煎劑參考 g","Decoction reference (g)")}</th>${showGranule ? `<th>${modeText("濃縮藥粉參考 g","Granule reference (g)")}</th>` : ""}</tr></thead><tbody>${composition}</tbody></table></div>${(() => { const a = usableText(contentMode === "english" ? (record.administration_en || record.administration_zh) : (record.administration_zh || record.administration_en)); return a ? `<p class="k-admin">${modeText("服法 Administration：","Administration: ")}${esc(a)}</p>` : ""; })()}${(() => {
        /* 服法補充(9 張)。這九張的 administration_zh 是空的,所以先前畫面上
         * 完全沒有服法 —— 而桂枝湯那條正是考試會問的
         * 「服後啜熱稀粥一升以助藥力,溫覆取微似汗,不可令大汗淋漓」。 */
        const n = usableText(contentMode === "english"
          ? (record.dose_adjustment_note_en || record.dose_adjustment_note_zh)
          : (record.dose_adjustment_note_zh || record.dose_adjustment_note_en));
        return n ? `<p class="k-admin">${esc(modeText("服法補充 Administration note：", "Administration note: "))}${esc(n)}</p>` : "";
      })()}${showGranule ? `<p class="k-dose-caution">${modeText("濃縮藥粉克數受廠牌、濃縮倍率、劑型與處方情境影響；必須保留來源，不由生藥克數自動換算。","Granule weights depend on manufacturer, concentration, dosage form and prescribing context. Retain the source. Do not convert automatically from raw herb weights.")}</p>` : ""}` : `<p class="k-detail-empty">組成待補 / Composition pending</p>${record.composition_cleared_note ? `<p class="k-comp-suspect">⚠️ 原本這裡有一筆「組成」，其實是方名去掉劑型後綴被當成藥材（例：瀉心湯 → 瀉心），已清除。真正的組成待由課件補齊。</p>` : ""}`) },
      { id: "pairs", label: "藥對 Herb pairs", content: detailSection("藥對與配伍意義", "Herb pairs and why they are paired", formulaPairsSection(record)) },
      { id: "clinical", label: "臨床理解 Clinical", content: `${formulaHdiSection(record)}${detailSection("我的病例", "Visits where I prescribed this", formulaCaseSection(record))}${formulaDepthSection(record, "zhu_zhi_zh", "主治深度 病機展開", "Indication depth (CloudTCM source notes)")}${formulaDepthSection(record, "notes_zh", "源流與臨床筆記", "History & clinical notes (CloudTCM source notes)")}${formulaModernSection(record)}${detailSection("現代藥理（逐味）", "Modern pharmacology, herb by herb", (() => {
        // pharmacology_zh(42 張)是「這個方裡每一味現代藥理上做什麼」——
        // 與 modern_research 的整方研究不同,先前完全沒上過畫面。
        const t = usableText(record.pharmacology_zh);
        return t ? `<p class="k-depth-text">${esc(t).replace(/\n/g, "<br>")}</p>` : "";
      })())}${detailSection("體質傾向", "Constitutional types", (() => {
        // 英文側一起接:只接中文會被 bilingual-render-parity 擋下 —— 那道 gate
        // 就是為了防止「補了中文、英文讀者又少一塊」再發生一次。
        const list = (contentMode === "english" && cleanList(record.constitutional_types_en).length)
          ? cleanList(record.constitutional_types_en) : cleanList(record.constitutional_types_zh);
        const note = usableText(contentMode === "english"
          ? (record.constitutional_note_en || record.constitutional_note_zh)
          : (record.constitutional_note_zh || record.constitutional_note_en));
        if (!list.length && !note) return "";
        return `${list.length ? `<p class="k-chip-cloud">${list.map((x) => `<span class="k-tag">${esc(x)}</span>`).join("")}</p>` : ""}${note ? `<p class="k-meta">${esc(note)}</p>` : ""}`;
      })())}${formulaModernDiseaseSection(record)}${detailSection("現代運用索引", "Modern applications · Select a tag to search", modernIndexHtml)}${detailSection("相關病名與證型", "Related conditions and patterns", relatedLinkIds.length ? `<div class="k-chip-cloud">${relatedConditions}</div>` : "")}${detailSection("相關方劑", "Compare, differentiate, continue studying", relatedFormulas ? `<div class="k-chip-cloud">${relatedFormulas}</div>` : '<p class="k-detail-empty">待補</p>')}${detailSection("學習備註", "Study context", (usableText(record.clinical_use_note) ? `<p>${esc(usableText(record.clinical_use_note))}</p>` : "<p class=\"k-detail-empty\">-</p>"))}` },
      { id: "safety", label: "安全與來源 Safety", content: `${detailSection("⚠️ 禁忌與注意事項", "Contraindications & Cautions", contraHtml)}${detailSection("來源", "Sources", sourceLinks(record))}` },
      // 我的臨床筆記 — her own layer, deliberately its own tab so it is never
      // confused with sourced content (see js/notes.js header).
      { id: "notes", label: "我的筆記 My Notes", content: notesPanel("formula", record) }
    ];
  }

  /* Herb-name linkifier. Ting: 推薦配伍中藥 建議可以加上中英文標籤跟連接.
     Any 中藥 named inside an indication line or a 對藥 becomes a clickable
     bilingual chip that opens that herb's card (the dialog already delegates
     [data-detail-kind][data-detail-id] clicks). Longest names match first so
     懷牛膝 wins over 牛膝; a herb never links to itself. */
  const HERB_NAME_INDEX = (() => {
    const m = new Map();
    ((K.herbs && K.herbs.records) || []).forEach((h) => {
      if (h.name_zh) m.set(h.name_zh, h);
      (h.aliases_zh || []).forEach((a) => { if (a && !m.has(a)) m.set(a, h); });
    });
    return m;
  })();
  const HERB_NAME_RE = (() => {
    const names = [...HERB_NAME_INDEX.keys()].filter((n) => n.length >= 2)
      .sort((a, b) => b.length - a.length)
      .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    return names.length ? new RegExp(names.join("|"), "g") : null;
  })();
  function herbChipHtml(h, label) {
    const sub = [h.pinyin, h.name_en].filter(Boolean).join(" · ");
    return `<button type="button" class="k-herb-link" data-detail-kind="herb" data-detail-id="${esc(h.id)}"` +
      ` title="${esc(sub)}">${esc(label)}<small>${esc(h.pinyin || h.name_en || "")}</small></button>`;
  }
  function linkifyHerbs(text, selfId) {
    const safe = esc(text);
    if (!HERB_NAME_RE) return safe;
    return safe.replace(HERB_NAME_RE, (name) => {
      const h = HERB_NAME_INDEX.get(name);
      if (!h || h.id === selfId) return name;
      return herbChipHtml(h, name);
    });
  }

  /* 西藥詳卡(2026-08-12)。
   *
   * 這顆按鈕先前是壞的:`openKnowledgeDetail` 只認得 formula 與 herb,pharm 查不到
   * 記錄就靜靜 return —— 按鈕在、按了什麼都不會發生。**按了沒反應比沒有按鈕更糟**,
   * 它讀起來像「我查過了,沒有更多」。
   *
   * 顯示的欄位全部來自官方藥品標籤(DailyMed / MedlinePlus),而且已經有
   * `validate-pharm-standard.js` 的 §0 閘門在守:安全欄位沒有 verified_exact 的
   * 官方來源就不准存在。所以這裡不是「把沒人覆核的內容放上畫面」——
   * 與方劑那 26 段抓取來的效益宣稱(A0b)剛好相反,那批仍然全部隱藏。
   *
   * 排序照臨床急迫性,不照資料表順序:黑框警告 → 禁忌 → 警語 → 嚴重不良反應 →
   * 孕哺 → 交互作用。59 種藥裡 25 種有黑框警告,先前一種都沒顯示過。 */
  function pharmPanels(record) {
    const pair = (zh, en) => detailPairedList(zh, en, "");
    const has = (...keys) => keys.some((k) => {
      const v = record[k];
      return Array.isArray(v) ? v.length : usableText(v);
    });
    /* 沒有黑框警告時,如果卡片自己查證過,要說出來。
     * 肝素那條寫著:「本標籤**沒有**黑框警告 —— 已查證,不是漏查。低分子量肝素
     * (依諾肝素)反而有脊椎血腫黑框,兩者不同,不要互相套用。」
     * 一片空白有兩種意思 ——「查過,沒有」與「沒人查」—— 而它們的臨床後果相反。
     * 既然黑框警告現在很顯眼,它的**缺席**就同樣需要解釋。 */
    const checkedNote = pair(record.boxed_warning_checked_note_zh, record.boxed_warning_checked_note_en);
    const boxed = has("boxed_warning_zh", "boxed_warning_en")
      ? `<div class="k-boxed-warning">${modeText("⚠️ 黑框警告 BOXED WARNING（FDA 最高級別）", "⚠️ BOXED WARNING (FDA's most serious)")}
           ${pair(record.boxed_warning_zh, record.boxed_warning_en)}</div>`
      // 來源文字用 **沒有** 強調關鍵詞,而 pair() 會原樣 escape,畫面上就變成
      // 字面的星號。這裡只把成對的 ** 轉成粗體 —— escape 已經先做完,所以轉的是
      // 我們自己輸出的標記,不是把來源文字當 HTML 解析。
      /* 修 bug(2026-09-06,凍結例外 D32):pair() 兩欄皆空回的是 `<p class="k-detail-empty"></p>`(truthy),
       * 所以之前只要沒有黑框,就印一個空的「黑框警告:已查證」標題 —— 33/59 張卡對沒人查過的藥宣稱查過。
       * 「查過沒有」與「沒人查」臨床後果相反,標題只能在真的有註記時出現。 */
      : (has("boxed_warning_checked_note_zh", "boxed_warning_checked_note_en")
          ? `<div class="k-boxed-checked"><strong>${esc(modeText("黑框警告:已查證", "Boxed warning: checked"))}</strong>${
              checkedNote.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")}</div>`
          : "");
    /* 針刺註記排在黑框警告之後、其他一切之前(2026-08-12)。
     * 20 種藥帶 `acupuncture_note_zh`,先前完全沒上過畫面 —— 而它回答的是
     * 「這個病人現在能不能扎」。華法林那條寫著:標籤禁忌明列「有無法控制出血
     * 風險的操作」,已涵蓋侵入性針刺;必須先確認 INR 與最近抽血日期;標籤沒給
     * 針刺的數值門檻,**不要自行設一個**。
     * 對一個坐在治療床邊的執業者,這是全庫最切身的一句話,不該排在藥理後面。 */
    const acuNote = pair(record.acupuncture_note_zh, record.acupuncture_note_en);
    // 同上一個修正:pair() 空值 truthy,標題不能靠它判斷有沒有內容(2026-09-06)
    const acuBlock = has("acupuncture_note_zh", "acupuncture_note_en")
      ? `<div class="k-acu-note"><strong>${esc(modeText("🪡 針刺相關 —— 這個病人能不能扎", "🪡 Needling — can this patient be needled"))}</strong>${acuNote}</div>`
      : "";

    const gradedRows = Array.isArray(record.drug_interactions_graded) ? record.drug_interactions_graded : [];
    /* 修 bug(2026-12-23,安全,凍結例外):12 種藥把後果寫在 interaction_en,這裡只讀 effect_*,
     * 於是只印藥名 —— phenelzine 印「SSRIs」,沒印「Potentially fatal Serotonin Syndrome」。沒有中文的照印英文原文。 */
    const gradedEffect = (g) => modeText(g.effect_zh || g.effect_en || g.interaction_en, g.effect_en || g.interaction_en || g.effect_zh);
    const graded = gradedRows.length
      ? `<ul>${gradedRows.filter((g) => g && (g.with_label_zh || g.with_label_en)).map((g) => {
          const who = modeText(g.with_label_zh || g.with_label_en, g.with_label_en || g.with_label_zh);
          const eff = gradedEffect(g);
          const sev = g.severity || g.grade || "";
          return `<li><strong>${esc(who)}</strong>${sev ? ` <span class="k-tag">${esc(sev)}</span>` : ""}${eff ? ` — ${esc(eff)}` : ""}</li>`;
        }).join("")}</ul>`
      : "";

    const safety = [
      boxed,
      acuBlock,
      detailSection("禁忌", "Contraindications", pair(record.contraindications_zh, record.contraindications_en)),
      detailSection(...((record.herb_drug_interactions_graded || []).some((g) => g && (g.sources || []).some((s) => !/^dailymed:/.test(s))) ? ["與中藥、補充劑的交互作用", "Herb and supplement interactions"] : (record.herb_drug_interactions_graded || []).length ? ["與中藥的交互作用（標籤指名者）", "Herb-drug interactions named on the label"] : ["與中藥的交互作用", "Herb-drug interactions"]), (() => {
        // 只有逐味分級的那幾張是標籤點名的;自由註記不一定,標題不替它宣稱。
        // herb_drug_interactions_graded(8 種藥)逐味列出標籤點名的中藥 ——
        // 對一個中西醫並用的診所,這是這張卡最直接的用途,先前完全沒上過畫面。
        const rows = Array.isArray(record.herb_drug_interactions_graded) ? record.herb_drug_interactions_graded : [];
        const list = rows.filter((g) => g && (g.with_label_zh || g.with_label_en)).map((g) => {
          const who = modeText(g.with_label_zh || g.with_label_en, g.with_label_en || g.with_label_zh);
          const eff = gradedEffect(g);
          return `<li><strong>${esc(who)}</strong>${g.severity ? ` <span class="k-tag">${esc(g.severity)}</span>` : ""}${eff ? ` — ${esc(eff)}` : ""}</li>`;
        }).join("");
        return (list ? `<ul>${list}</ul>` : "") + pair(record.herb_drug_interaction_note_zh, record.herb_drug_interaction_note_en);
      })()),
      detailSection("仿單外使用", "Off-label use", (() => {
        // off_label_zh 的措辭很小心(「本標籤並未核准此適應症…資料來自停經後乳癌
        // 族群,並非生育年齡不孕症患者」)。這種界線敘述正是不該被藏起來的那種。
        const uses = cleanList(contentMode === "english" ? (record.common_offlabel_uses_en || record.common_offlabel_uses_zh) : (record.common_offlabel_uses_zh || record.common_offlabel_uses_en));
        return (uses.length ? `<p class="k-chip-cloud">${uses.map((u) => `<span class="k-tag">${esc(u)}</span>`).join("")}</p>` : "")
          + pair(record.off_label_zh, record.off_label_en);
      })()),
      detailSection("監測補充", "Monitoring note", pair(record.monitoring_note_zh, record.monitoring_note_en)),
      /* 病人可能會在意但不是醫學禁忌的事:肝素是豬源,穆斯林、猶太教與素食病人
       * 可能有非醫療考量。問診時主動提,比病人事後才發現好。 */
      detailSection("文化與信仰考量", "Cultural considerations", pair(record.cultural_note_zh, record.cultural_note_en)),
      // 同一分子兩種臨床角色(阿斯匹靈低劑量抗血小板 / 高劑量 NSAID)。
      // 資料自己說了「不要合併成一句」—— 那就給它自己的一行。
      detailSection("雙重角色", "Dual clinical role", pair(record.dual_role_note_zh, record.dual_role_note_en)),
      detailSection("分級藥物交互作用", "Graded drug interactions", graded),
      detailSection("監測需求", "Monitoring requirements", pair(record.monitoring_requirements_zh, record.monitoring_requirements_en)),
      /* 腎/肝功能不全的劑量考量,與過量。這三項先前都沒上過畫面,而它們正是
       * 「這個病人的身體處理得掉這個藥嗎」—— 對照針刺註記回答的「能不能扎」,
       * 是同一類臨床判斷,所以放在安全頁而不是藥理頁。 */
      detailSection("腎功能考量", "Renal considerations", pair(record.renal_considerations_zh, record.renal_considerations_en)),
      detailSection("肝功能考量", "Hepatic considerations", pair(record.hepatic_considerations_zh, record.hepatic_considerations_en)),
      detailSection("過量", "Overdose", pair(record.overdose_zh, record.overdose_en)),
      detailSection("警語與注意事項", "Warnings & precautions", translationStatus(record.warnings_zh,record.warnings_en,true) + pair(record.warnings_zh, record.warnings_en)),
      detailSection("嚴重不良反應", "Serious adverse effects", pair(record.serious_adverse_effects_zh, record.serious_adverse_effects_en)),
      detailSection("常見不良反應", "Adverse effects", pair(record.adverse_effects_zh, record.adverse_effects_en)),
      detailSection("懷孕與哺乳", "Pregnancy & lactation", pair(record.pregnancy_lactation_zh, record.pregnancy_lactation_en)),
      detailSection("藥物交互作用", "Drug interactions", pair(record.drug_interactions_zh, record.drug_interactions_en)),
    ].join("");
    // 藥動學是 object,不是文字欄位 —— 逐鍵取出,鍵名照臨床順序而不是資料順序。
    const pk = record.pharmacokinetics && typeof record.pharmacokinetics === "object" ? record.pharmacokinetics : null;
    const pkRows = pk
      ? [["起效與作用時間", "Onset & duration", pk.onset_duration_zh || pk.onset_duration_en],
         ["代謝", "Metabolism", pk.metabolism_zh || pk.metabolism_en],
         ["排除", "Elimination", pk.elimination_zh || pk.elimination_en],
         ["半衰期", "Half-life", pk.half_life_zh || pk.half_life_en]]
          .filter(([, , v]) => usableText(v))
          .map(([zh, en, v]) => `<p><strong>${esc(modeText(zh, en))}</strong> ${esc(usableText(v))}</p>`).join("")
      : "";

    const pharmacology = [
      detailSection("藥動學", "Pharmacokinetics", pkRows),
      detailSection("作用機轉", "Mechanism of action", pair(record.mechanism_zh, record.mechanism_en)),
      detailSection("藥效學摘要", "Pharmacodynamics", pair(record.pharmacodynamics_summary_zh, record.pharmacodynamics_summary_en)),
      detailSection("生理作用", "Physiologic effect", pair(record.physiologic_effect_zh, record.physiologic_effect_en)),
      detailSection("作用部位", "Site of action", pair(record.site_of_action_zh, record.site_of_action_en)),
      detailSection("適應症", "Indications", pair(record.indications_zh, record.indications_en)),
      // 口訣與原型定位:列表卡只印英文口訣,中文那條(15 種藥)沒地方去。
      detailSection("國考重點", "Board high-yield", pair(record.board_high_yield_zh, record.board_high_yield_en)),
      detailSection("記憶口訣", "Mnemonic", pair(record.mnemonic_zh, record.mnemonic_en)),
      detailSection("原型藥定位", "Prototype association", pair(record.classic_association_zh, record.classic_association_en)),
    ].join("");
    // 中西醫關聯是本庫自己寫的,不是官方標籤 —— 與上面兩區分開放,標明出處性質。
    const integrative = [
      detailSection("與中醫的關聯（本庫註記，非官方標籤）", "TCM relation (this library's note, not label text)",
        pair(record.tcm_relation_note_zh, record.tcm_relation_note_en)),
    ].join("");
    return [
      { id: "safety", label: modeText("安全 Safety", "Safety"), content: safety },
      { id: "pharmacology", label: modeText("藥理 Pharmacology", "Pharmacology"), content: pharmacology },
      { id: "integrative", label: modeText("中西醫 Integrative", "Integrative"), content: integrative },
    ];
  }

  /* 現代藥理詳解(2026-08-12,A0c 中藥層)。
   *
   * `modern_functions_detail_zh` 有 197 張卡帶值,從來沒上過畫面。它與已經在顯示的
   * `modern_pharmacology` chip 不同:chip 只有標籤(「發汗作用」),這裡是那個標籤
   * 底下的逐條機轉分析(「麻黃鹼促進汗腺分泌…」)。也就是說,畫面先前只給了標題,
   * 內文一直躺在資料裡。
   *
   * 用 <details> 收合:單一藥材的分析可以到數千字,攤開會把卡片其他部分擠掉,
   * 但它是有來源的內容,不該因為長就不給。收合的是篇幅,不是資訊。 */
  function herbModernDetailSection(record) {
    const rows = (contentMode === "english" && Array.isArray(record.modern_functions_detail_en) && record.modern_functions_detail_en.length)
      ? record.modern_functions_detail_en
      : record.modern_functions_detail_zh;
    if (!Array.isArray(rows) || !rows.length) return "";
    const items = rows.filter((r) => r && (r.tag || r.analysis_zh)).map((r) => {
      const body = usableText(r.analysis_zh);
      if (!body) return "";
      // 資料裡是 markdown 風格的粗體與編號,原樣 escape 後只把換行轉成段落 ——
      // 不解析 markdown(那會把來源文字重新詮釋),只讓它讀得下去。
      const html = esc(body).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>");
      return `<details class="k-herb-mechanism"><summary>${esc(r.tag || modeText("機轉", "Mechanism"))}</summary><p>${html}</p></details>`;
    }).join("");
    if (!items) return "";
    return detailSection("現代藥理 逐條機轉", `Modern pharmacology — mechanism by mechanism (${rows.length})`, items);
  }

  /* 中西藥交互作用(2026-08-12)。
   *
   * 這個欄位過去從來沒有被渲染過(A0b)。逐條審完 26 段之後,規則是:
   * **只顯示 `data/quality/formula_hdi_review.json` 標記 render_eligible 的條目**。
   * 目前只有 1 段合格 —— 小柴胡湯與干擾素的間質性肺炎禁忌,它講的是危害而且有
   * PubMed / LiverTox 文獻。其餘 25 段講的是「本方減輕西藥不良反應」且無來源,
   * 留在資料裡但不上畫面(寧缺勿造)。
   *
   * 雜湊也在這裡再驗一次,不是只信 JSON 的旗標:審查是對**當時那句話**的判斷,
   * 有人改了字卻沒重審,這裡就不顯示。驗證器擋 CI,這一層擋畫面 —— 兩道都要,
   * 因為 CI 綠燈不代表使用者手上那份 bundle 是同一份。 */
  function formulaHdiSection(record) {
    const review = (K.formulaHdiReview && K.formulaHdiReview.entries) || {};
    const en = record.herb_drug_interactions_en || [];
    const zh = record.herb_drug_interactions_zh || [];
    const rows = [];
    en.forEach((text, i) => {
      const entry = review[`${record.id}#${i}`];
      if (!entry || entry.render_eligible !== true) return;
      // 雜湊比對在 build 時做(瀏覽器沒有同步 sha1),build-data 會把通過比對的
      // 原文放進 verified_texts。這裡比對原文本身 —— 保證同一件事:
      // 顯示的字必須就是被審過的那句話,不是後來被改掉的版本。
      const verified = (K.formulaHdiReview && K.formulaHdiReview.verified_texts) || [];
      if (!verified.includes(String(text).trim())) return;
      const zhText = usableText(zh[i]);
      rows.push(`<li>${zhText ? `<strong>${esc(zhText)}</strong><br>` : ""}${esc(String(text).trim())}</li>`);
    });
    if (!rows.length) return "";
    const srcs = (record.herb_drug_interaction_sources || []).filter((u) => /^https?:/.test(u));
    return `<section class="k-detail-section k-hdi-section">
      <h3>${esc(modeText("⚠️ 與西藥的交互作用", "⚠️ Herb-drug interactions"))}</h3>
      <ul>${rows.join("")}</ul>
      ${srcs.length ? `<p class="k-meta">${srcs.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//, "").slice(0, 46))}</a>`).join(" · ")}</p>` : ""}
    </section>`;
  }

  // 劑量顯示規則在 js/herb-dose.js;那支沒載到時退回原本的行為(只顯示已整理的那一欄)
  function herbDoseDisplay(record, curated) {
    const D = typeof window !== "undefined" ? window.AcuTingHerbDose : null;
    if (D && typeof D.displayDose === "function") return D.displayDose(record);
    return { kind: curated ? "curated" : "none", text: curated || "", source: "", sourceUrl: "", reason: "" };
  }

  function herbPanels(record) {
    const exam = record.english_exam_track || {};
    const props = record.tcm_properties || {};
    const dose = record.dosage_g || {};
    const safety = record.safety_info || {};
    const visual = record.visual_reference || {};
    
    const tradFunctions = cleanList(record.functions_zh).length
      ? cleanList(record.functions_zh)
      : cleanList(record.traditional_functions_zh);
    const modernPharm = cleanList(record.modern_pharmacology_zh).length
      ? cleanList(record.modern_pharmacology_zh)
      : cleanList(record.modern_functions_zh);
    const actionsEn = cleanList(record.actions_en);
    const indicationsZh = cleanList(record.indications_zh);
    const indicationsEn = cleanList(record.indications_en);
    /* Same alignment rule as actionsAligned above: only pair by index when the
       two arrays actually correspond 1:1. This section used to render
       indications_zh only and silently drop a fully-populated, index-aligned
       indications_en — the record had bilingual content but the card only
       ever showed the Chinese half. */
    const indicationsAligned = indicationsEn.length === indicationsZh.length && indicationsZh.length > 0;
    const condTags = cleanList(record.condition_tags_zh);
    const CONDITION_TAG_EN_MAP = {
      "經閉": "Amenorrhea",
      "痛經": "Dysmenorrhea",
      "產後惡露腹痛": "Postpartum Abdominal Pain",
      "跌打損傷": "Traumatic Injury",
      "癥瘕積聚": "Abdominal Masses",
      "腸燥便秘": "Dry Constipation",
      "肺癰": "Lung Abscess",
      "腸癰": "Intestinal Abscess",
      "久咳失音": "Chronic Cough & Lost Voice",
      "聲音嘶啞": "Hoarseness / Loss of Voice",
      "咽喉腫痛": "Sore Throat",
      "久瀉久痢": "Chronic Diarrhea & Dysentery",
      "脫肛": "Prolapse of Rectum",
      "便血": "Blood in Stool",
      "崩漏": "Uterine Bleeding",
      "下痢滑脫": "Unremitting Diarrhea",
      "瘡瘍不斂": "Non-healing Sores",
      "久咳虛喘": "Chronic Deficiency Cough & Wheeze",
      "自汗盜汗": "Spontaneous & Night Sweating",
      "津傷口渴": "Fluid Damage & Thirst",
      "遺精尿頻": "Spermatorrhea & Polyuria",
      "心悸失眠": "Palpitations & Insomnia",
      "久咳少痰": "Chronic Dry Cough",
      "虛熱消渴": "Deficiency Heat Wasting & Thirst",
      "蛔厥腹痛": "Roundworm Abdominal Pain",
      "膽道蛔蟲": "Biliary Ascariasis",
      "五更瀉": "5 AM / Daybreak Diarrhea",
      "脾胃虛寒久瀉": "SP Deficiency Cold Diarrhea",
      "脘腹冷痛": "Cold Abdominal Pain",
      "晨瀉": "Daybreak Diarrhea"
    };

    /* Only pair 功效 with actions_en when the two arrays are index-aligned. On
       older records actions_en is an independent English action list of a
       different length, and pairing it by index printed the WRONG English on
       every tag after the first gap. Unaligned -> Chinese tags stand alone and
       the English actions render in their own section below. */
    const actionsAligned = actionsEn.length === tradFunctions.length && tradFunctions.length > 0;
    const bilingualFunctions = tradFunctions.map((zh, i) => {
      const en = actionsAligned ? (actionsEn[i] || "") : "";
      if (isEnglishMode()) return tag(originalText(en || zh));
      return en ? `<span class="k-chip" style="background:#ecfdf5;color:#047857;font-weight:500;padding:4px 10px;margin:3px;border-radius:6px;display:inline-block;">${esc(zh)} <small style="opacity:0.85;margin-left:4px;font-weight:normal;color:#065f46;">(${esc(en)})</small></span>` : tag(zh);
    }).join("");

    /* Bilingual tag chips. English comes from the record's own index-aligned
       `_en` array first (the standard), then the shared fallback map. A tag
       with no English still renders — missing English is a gap to fill, not a
       reason to hide content. */
    const bilingualChips = (zhList, enList, css, fallbackMap) => zhList.map((zh, i) => {
      const en = (enList && enList[i]) || (fallbackMap && fallbackMap[zh]) || "";
      if (!en || isEnglishMode()) return `<span class="k-chip" style="${css}">${esc(originalText(en || zh))}</span>`;
      return `<span class="k-chip" style="${css}">${esc(zh)} <small style="opacity:0.85;margin-left:4px;font-weight:normal;">(${esc(en)})</small></span>`;
    }).join("");

    /* Condition tags search the whole site. They mostly do NOT match a
       condition record 1:1 (水腫/泄瀉/痰飲 are symptoms, not canon entries), so
       a direct link would be dead most of the time; a search always resolves
       and shows every herb / formula / condition carrying that term. */
    const condEn = cleanList(record.condition_tags_en);
    const bilingualCondTags = condTags.map((zh, i) => {
      const en = (condEn.length === condTags.length && condEn[i]) || CONDITION_TAG_EN_MAP[zh] || "";
      return `<button type="button" class="k-cond-tag" data-search-term="${esc(zh)}" title="${esc(modeText(`搜尋「${zh}」相關內容`,"Search related content"))}">` +
        `${esc(displayLabel(zh,en))}</button>`;
    }).join("");
    /* bilingualChips 是**逐索引**配對的,所以英文那一側必須是「同一份清單的翻譯」。
     * 兩條各自不夠的護欄,合起來才擋得住:
     *   (1) 長度要相符 —— 不然「第 1 項中文」會配上「第 1 項不相干的英文」;
     *   (2) 來源欄位要相同 —— 長度相符**不代表**同源。原本允許
     *       modern_pharmacology_zh 湊 modern_functions_en,11 張卡剛好一樣長
     *       就配了進去,而那是兩份不同的清單、順序也不同:
     *         香薷「發汗與退熱作用」→ "Increases gastric acid secretion"
     *         石膏「顯著解熱作用」  → "Hypoglycemic activity"
     *         蒼耳子「降血糖作用」  → "Analgesic activity"
     * 印錯的翻譯比沒有翻譯糟,而長度檢查永遠抓不到 (2) 這種錯。
     * 那 11 張因此少了英文 chip,但中文本身就自帶英文括號
     * (「降血糖作用 (Hypoglycemic Effect - Atractyloside)」),資訊沒有損失。 */
    const usingPharmZh = cleanList(record.modern_pharmacology_zh).length > 0;
    const modernPharmEn = (() => {
      const sameSource = usingPharmZh
        ? cleanList(record.modern_pharmacology_en)
        : cleanList(record.modern_functions_en);
      return sameSource.length === modernPharm.length ? sameSource : [];
    })();
    const bilingualModernPharm = bilingualChips(
      modernPharm,
      modernPharmEn,
      "background:#e0f2fe;color:#0369a1;padding:4px 10px;margin:3px;border-radius:6px;display:inline-block;"
    );
    
    const relatedFormulas = (record.related_formulas || []).map((id) => relationButton(id, formulaLabel(id), "formula")).join("");
    const keyPairs = (record.key_pairs || []).map((p) => {
      if (typeof p === "string") return `<div class="k-pair-item"><strong>${linkifyHerbs(p, record.id)}</strong></div>`;
      const zh = p.rationale_zh || p.rationale || "";
      const en = p.rationale_en || "";
      return `<div class="k-pair-item" style="margin-bottom:8px;padding:8px 12px;background:#f8fafc;border-left:3px solid #0284c7;border-radius:4px;">
        <strong>${linkifyHerbs(p.pair || "", record.id)}</strong>
        ${zh ? `<p style="margin:4px 0 0 0;font-size:0.92em;color:#334155;">${linkifyHerbs(zh, record.id)}</p>` : ""}
        ${en ? `<p style="margin:2px 0 0 0;font-size:0.88em;color:#64748b;">${esc(en)}</p>` : ""}
      </div>`;
    }).join("");
    
    /* Safety text lives in safety_info on newer records but at the top level on
       CloudTCM-sourced ones; read both or the panel renders empty. English is
       paired in when the record carries it (Safety deepening from CloudTCM /
       American Dragon is a later pass — see HERB_RECORD_STANDARD §5).
     *
     * 2026-10-22 修正 —— 舊版 pairEn 有兩個缺陷,實測 360 味非退役中藥裡
     * 58 個欄位中招、96 句英文安全文字從來沒上過畫面:
     *
     *   (1) **中英各自獨立挑來源**。兩行分別問「safety_info 有沒有」,所以可能
     *       中文取自 safety_info、英文取自記錄頂層 —— 那是兩份不同的清單,卻被
     *       逐索引硬配成「中文（英文）」。31 味如此。
     *       滑石 cautions:中文是「布包煎」的煎服提示,括號裡配上
     *       「Contraindicated in Spleen deficiency with weak Qi」,兩件事無關。
     *   (2) **逐索引配對沒有等長護欄**。en 比 zh 長時,尾巴整段被 map 丟掉
     *       (zh 1 / en 12 就只印得出 1 句),zh 比 en 長時後面的中文配到空字串。
     *       川芎 contraindications:「孕婦慎用（Contraindicated with heavy
     *       menstrual bleeding.）」—— 配錯對象。
     *
     * 錯的翻譯比沒有翻譯糟,看不見的禁忌又比兩者都糟。所以規則是:
     *   - 來源各自挑(維持舊的 fallback,免得把本來看得到的內容弄不見),
     *     但**只有兩側來自同一層、且等長**時才逐索引配對 —— 那才保證是
     *     「同一份清單的兩個語言版本」,也正是 validate-bilingual-index-pairing
     *     對方劑卡守的那條規則(R2:要嘛等長,要嘛留空,不准跨欄位湊);
     *   - 其餘情況分開印:中文一份、英文一份,**一句都不丟、一句都不配**。
     * 中藥卡先前沒有對應的閘門,本批補 scripts/validate-herb-safety-pairing.js。 */
    const safetyWarnings = {};
    const safetyList = (field) => {
      const zhSrc = cleanList(safety[`${field}_zh`]).length ? safety : record;
      const enSrc = cleanList(safety[`${field}_en`]).length ? safety : record;
      const zh = cleanList(zhSrc[`${field}_zh`]);
      const en = cleanList(enSrc[`${field}_en`]);
      safetyWarnings[field] = translationStatus(zh,en,true);
      // 同一層 + 等長 = 同一份清單的兩個語言版本,逐索引配對是安全的(輸出與舊版逐字相同)
      if (zhSrc === enSrc && zh.length && zh.length === en.length) {
        if (isEnglishMode()) return en;
        return zh.map((z, i) => `${z}（${en[i]}）`);
      }
      return [...zh, ...en];
    };
    const contraList = safetyList("contraindications");
    const cautionList = safetyList("cautions");
    /* 2026-12-28 修 bug:safety_info 有值時,記錄頂層的同名清單整份不顯示 —— 38 張卡因此
       少印禁忌/慎用(川芎的「出血性疾病患者禁用」、車前子的「孕婦慎用」)。
       兩份說法可能不同(延胡索一份寫慎用、一份寫禁用),所以不混進主清單、不替讀者選邊,
       另列一段並標明。已經印過的句子不重複印。 */
    const shadowedSafety = (rec, field, shownTexts) => {
      const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => String(x == null ? "" : x).trim()).filter(Boolean);
      const norm = (x) => x.replace(/[\s，。；、：:,.;（）()]/g, "");
      const info = rec.safety_info || {};
      const shown = shownTexts.map((x) => norm(String(x || "")));
      const out = [];
      for (const key of [field + "_zh", field + "_en"]) {
        if (!list(info[key]).length) continue; // 沒被蓋掉,主清單已經印了
        for (const item of list(rec[key])) {
          const parts = item.split(/[；;。]/).map(norm).filter(Boolean);
          if (!parts.every((p) => shown.some((s) => s.includes(p)))) out.push(item);
        }
      }
      return out;
    };
    const safetyShown = [...contraList, ...cautionList, safety.toxicity_zh, safety.toxicity_en];
    const shadowedBlock = (field) => {
      const items = shadowedSafety(record, field, safetyShown);
      return items.length ? `<p class="k-dose-note" style="margin:8px 0 2px;"><strong>${modeText("本卡另一份記載(與上列可能重複或不同,尚未統一)","Also recorded on this card (may overlap or differ; not yet reconciled)")}</strong></p><ul class="k-detail-list">${items.map((v) => `<li>${linkifyHerbs(v, record.id)}</li>`).join("")}</ul>` : "";
    };

    return [
      { 
        id: "core", 
        label: "考試與傳統核心 Exam Core", 
        content: `
          ${record.exam_importance ? `<p class="k-exam-badge" style="color:#d97706;font-weight:bold;margin-bottom:8px;">${esc(record.exam_importance)}</p>` : ""}
          ${record.exam_pearl ? `<div style="background:#f0fdf4;border-left:4px solid #16a34a;padding:8px 12px;margin:8px 0;border-radius:4px;color:#14532d;font-size:0.95em;"><strong>${modeText("💡 考試重點 Exam Pearl:","💡 Exam pearl:")}</strong> ${esc(record.exam_pearl)}</div>` : ""}
          <div class="k-detail-columns">
            ${detailSection("性味", "Properties & Temp", `<p><strong>${esc(props.four_natures_zh || usableText(record.properties_taste_temp || record.taste_temperature_zh) || "待補")}</strong> · ${esc(Array.isArray(props.five_flavors_zh) ? props.five_flavors_zh.join("、") : "")}</p>`)}
            ${/* channels_en 有 87 張卡帶值,先前一次都沒被讀過 —— 英文模式的讀者
                  看到的是中文歸經。與 E3(361 穴的 cautions_en)同一種缺陷:
                  同一張卡上,英文讀者拿到的比中文讀者少,而畫面沒說。 */ ""}
            ${detailSection("歸經", "Channels entered", detailList(
              contentMode === "english"
                ? (cleanList(record.channels_en).length ? record.channels_en : herbChannelsZh(record))
                : herbChannelsZh(record)))}
            ${/* 2026-08-12 紅線 4:此處原本是 `dose.standard_daily_g || "6~15g"`。
                  358 張中藥卡有 200 張沒有 standard_daily_g,於是全部被填上編造的
                  「6~15g」—— 其中 17 張標記有毒:雄黃卡自身寫「內服 0.05–0.1g,
                  入丸散用」卻顯示 6~15g(300 倍),硃砂 150 倍,細辛卡自身寫
                  「絕不可超過 5g」而畫面蓋過它。劑量寧可留白。
                  刻意「不」自動改讀 record.dosage:那個欄位含「食療用量範圍」,
                  在 77 張卡上食療上限高於藥用上限,盲撈會顯示更危險的數字。
                  154 張卡的真實上限確實在那裡,接上去需要先定形狀公約(見
                  docs/TING_DECISION_QUEUE.md B3)。*/ ""}
            ${/* 2026-11-12 修 bug:145 張卡顯示「待補」,而資料裡有帶出處的藥用範圍。
                  顯示什麼由 js/herb-dose.js 的 displayDose 決定(純函式,閘門 D6 對每一張卡跑):
                  既有的 dose.standard_daily_g 優先;否則只在「單一筆、有出處、沒有任何旗標、不是有毒藥」時
                  顯示來源原文並標明是單一來源的參考範圍;食療用量永遠不顯示;被扣住的照實寫原因。
                  這裡仍然不直接讀劑量暗欄位 —— 模組沒載到就退回原本的行為(只讀 dose.standard_daily_g)。 */ ""}
            ${detailSection("常用劑量", "Standard & Granule Dose", (() => {
              const dd = herbDoseDisplay(record, dose.standard_daily_g);
              const main = dd.kind === "reference"
                ? `${esc(dd.text)}<br><small class="k-dose-note">${modeText("參考範圍 · 來源","Reference range · Source")} ${dd.sourceUrl ? `<a href="${esc(dd.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(dd.source)}</a>` : esc(dd.source)}(單一來源,未經藥典核對)</small>`
                : dd.kind === "held"
                  ? `${modeText("待補","Pending")}<br><small class="k-dose-note">${modeText("資料裡有數字,但暫不顯示:","Dose withheld: ")}${esc(originalText(dd.reason))}</small>`
                  : esc(dd.text || "待補");
              return `<p><strong>${modeText("生藥日服量：","Daily raw herb dose: ")}</strong>${main}</p>${dose.granule_dose_g ? `<p><strong>${modeText("濃縮藥粉 (5:1)：","Concentrated powder (5:1): ")}</strong>${esc(dose.granule_dose_g)}</p>` : ""}`;
            })())}
            ${detailSection("使用部位", "Part used", (() => {
              const zh=usableText(props.part_used_zh) || usableText(record.part_used_zh), en=usableText(record.part_used_en);
              return translationStatus(zh,en) + (zh||en ? `<p>${esc(displayLabel(zh,en))}</p>` : "");
            })())}
          </div>
          ${detailSection("功效 (Actions)", "Traditional actions", `<div class="k-chip-cloud">${bilingualFunctions}${actionsAligned ? "" : actionsEn.map((a) => `<span class="k-chip" style="background:#ecfdf5;color:#047857;padding:4px 10px;margin:3px;border-radius:6px;display:inline-block;">${esc(a)}</span>`).join("")}</div>`)}
          ${(record.pao_zhi_notes_zh || record.pao_zhi_notes_en) ? detailSection("炮製作用 (Pao Zhi)", "Processing and clinical differences (see sources below)", (() => {
            /* 這個欄位有兩種形狀:79 筆字串 + 26 筆**陣列**(一種炮製法一條)。
             * 陣列走到 esc() 會被逗號黏成一長句 —— 半夏的四種炮製法擠成一段,
             * 而「生半夏:毒性強,只供外用,不得內服」被埋在句尾。
             * 陣列就分條列,那本來就是它被寫成陣列的理由。 */
            const v = (contentMode === "english" && usableText(record.pao_zhi_notes_en))
              || record.pao_zhi_notes_zh || usableText(record.pao_zhi_notes_en);
            const box = "background:#fef3c7;color:#92400e;padding:8px 12px;border-radius:6px;font-size:0.92em;margin-top:6px;";
            if (Array.isArray(v)) {
              const items = v.filter((x) => String(x || "").trim());
              if (!items.length) return "";
              return `<ul style="${box}margin-left:0;padding-left:26px;">${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
            }
            return `<p style="${box}">${esc(v)}</p>`;
          })()) : ""}
          ${modernPharm.length ? detailSection("現代藥理 (Modern Pharmacology)", "Pharmacological effects", `<div class="k-chip-cloud">${bilingualModernPharm}</div>`) : ""}
          ${herbModernDetailSection(record)}
        ` 
      },
      { 
        id: "clinical", 
        label: "主治與症狀 Indications", 
        content: `
          ${detailSection("主治症狀與病機", "Indications · Select a paired herb to open its card", indicationsZh.length ? `<ul class="k-detail-list">${indicationsZh.map((zh, i) => {
            const en = indicationsAligned ? indicationsEn[i] : "";
            if (isEnglishMode() && en) return `<li>${esc(originalText(en))}</li>`;
            if (isEnglishMode()) return `<li><strong class="kv-gap">Original text: Chinese</strong> ${linkifyHerbs(zh, record.id)}</li>`;
            return `<li>${linkifyHerbs(zh, record.id)}${en ? `<br><small style="color:#64748b;">${esc(en)}</small>` : ""}</li>`;
          }).join("")}</ul>${!indicationsAligned && indicationsEn.length ? `<div class="k-detail-list" style="margin-top:6px;color:#64748b;font-size:0.92em;">${indicationsEn.map((v) => `<p>${esc(v)}</p>`).join("")}</div>` : ""}` : (indicationsEn.length ? `<ul class="k-detail-list">${indicationsEn.map((v) => `<li>${esc(v)}</li>`).join("")}</ul>` : '<p class="k-detail-empty">待補 / Content pending source review</p>'))}
          ${record.key_indications_en && record.key_indications_en.length ? detailSection("重點主治 (Key Indications)", "Key indications for exams (see sources below)", detailList(record.key_indications_en)) : ""}
          ${detailSection("病名與症狀索引標籤", "Common Condition Tags", `<div class="k-chip-cloud">${bilingualCondTags}</div>`)}
          ${detailSection("相關經典方劑", "Classical Formulas containing this herb", relatedFormulas ? `<div class="k-chip-cloud">${relatedFormulas}</div>` : '<p class="k-detail-empty">待補</p>')}
        ` 
      },
      { 
        id: "pairing", 
        label: "對藥與古文 Pairing & Classics", 
        content: `
          ${detailSection("經典對藥 (Herb Pairs)", "Key pairings and rationale", herbPairsBlock(record, keyPairs))}
          ${/* Keep the classical text and translation together. Arrays retain line breaks. */ ""}
          ${(() => {
            const flat = (v) => (Array.isArray(v)
              ? v.filter((x) => String(x || "").trim()).join("\n")
              : String(v || ""));
            const zh = flat(record.classical_text_zh);
            const en = flat(record.classical_text_en);
            if (!zh && !en) return "";
            const brZh = linkifyHerbs(zh, record.id).replace(/\n/g, "<br>");
            const brEn = en ? esc(en).replace(/\n/g, "<br>") : "";
            return detailSection("古籍原文 (Classical Text)", "Materia medica text and translation",
              `<blockquote class="k-classic">${brZh}${brEn && en !== zh ? `<span class="k-classic-en">${brEn}</span>` : ""}</blockquote>`);
          })()}
          ${/* clinical_use_note_zh 是**另一則**筆記,不是 clinical_use_note 的中文版:
                9 張卡兩者都有,而內容重疊為 0。前者是「學習辨識」,後者記的是
                「課件與 American Dragon 的寫法差在哪」—— 對照來源時要用的正是後者。
                兩則都印,但分開標題,免得讀的人以為是同一段被重複貼上。 */ ""}
          ${detailSection("學習筆記", "Study context", (usableText(record.clinical_use_note) ? `<p>${esc(usableText(record.clinical_use_note))}</p>` : "<p class=\"k-detail-empty\">-</p>"))}
          ${/* 分類註記(1 味):「教科書多歸外用藥,本庫無該分類,故歸入驅蟲藥」。
                讀的人拿著課本對不上分類時,這句話是答案 —— 不寫,他會以為卡片錯了。 */ ""}
          ${detailSection("分類說明", "Why this category", (() => {
            const n = usableText(contentMode === "english" ? (record.category_note_en || record.category_note_zh) : (record.category_note_zh || record.category_note_en));
            return n ? `<p class="k-meta">${esc(n)}</p>` : "";
          })())}
          ${detailSection("其他英文名", "Other English names", (() => {
            // alt_english_names(5 味):Semen Persicae / Persica Seed / Peach Pit。
            // 查資料時看到的是哪一個名字不一定,列出來才對得起來。
            const list = cleanList(record.alt_english_names);
            return list.length ? `<p class="k-chip-cloud">${list.map((n) => `<span class="k-tag">${esc(n)}</span>`).join("")}</p>` : "";
          })())}
          ${detailSection("來源寫法對照", "How the sources differ", (() => {
            const n = usableText(contentMode === "english"
              ? (record.clinical_use_note_en || record.clinical_use_note_zh)
              : (record.clinical_use_note_zh || record.clinical_use_note_en));
            return n ? `<p class="k-depth-text">${esc(n).replace(/\n/g, "<br>")}</p>` : "";
          })())}
        ` 
      },
      { 
        id: "safety", 
        label: "毒性安全與來源 Safety & Sources", 
        content: `
          ${safety.toxicity_zh || safety.toxicity_en ? detailSection("毒性說明 (Toxicity)", "Toxicity review", translationStatus(safety.toxicity_zh,safety.toxicity_en,true) + detailPairedList(safety.toxicity_zh,safety.toxicity_en)) : ""}
          ${detailSection("禁忌症 (Contraindications)", "Strict contraindications", safetyWarnings.contraindications + (contraList.length ? `<ul class="k-detail-list">${contraList.map((v) => `<li>${linkifyHerbs(v, record.id)}</li>`).join("")}</ul>${shadowedBlock("contraindications")}` : ""))}
          ${detailSection("慎用與副作用 (Cautions & Interactions)", "Cautions, pregnancy and drug interactions · Select an herb to open its card", safetyWarnings.cautions + (cautionList.length ? `<ul class="k-detail-list">${cautionList.map((v) => `<li>${linkifyHerbs(v, record.id)}</li>`).join("")}</ul>${shadowedBlock("cautions")}` : ""))}
          ${detailSection("權威來源引用與圖像連結 (Sources & References)", "Referenced sources & external visual links", sourceLinks(record))}
        `
      },
      // 我的臨床筆記 — her own layer, deliberately its own tab so it is never
      // confused with sourced content (see js/notes.js header).
      { id: "notes", label: "我的病例與筆記 My cases & notes", content: `${window.AcuTingCases && window.AcuTingCases.useSectionHtml ? window.AcuTingCases.useSectionHtml("herb", record.id, "藥") : ""}${notesPanel("herb", record)}` }
    ];
  }

  function openKnowledgeDetail(kind, id) {
    // pharm 先前不在這裡,所以「查看西藥卡」按鈕按了靜靜什麼都不做。
    // 2026-08-23:未知 kind 原本靜默 fallback 到 herb 查表——日後照現有
    // pattern 幫病症/症狀加關聯按鈕,會做出按了沒反應、console 也無跡可循
    // 的死連結。改成明確分派,未知 kind 出聲。
    const record = kind === "formula" ? formulaById.get(id)
      : kind === "pharm" ? pharmDrugs.find((d) => d.id === id)
      : kind === "herb" ? herbById.get(id)
      : (console.warn(`openKnowledgeDetail: unsupported kind "${kind}" (id=${id})`), null);
    // kind 認得但記錄不存在,以前是靜默 return —— 按鈕按了什麼都不發生,console 也沒痕跡。
    // relationButton() 現在會把這種目標退成靜態 chip,理論上到不了這裡;
    // 但別的地方(k-herb-link、k-open-detail…)也會產生這種按鈕,所以留一道會出聲的網。
    if (!record) {
      console.warn(`openKnowledgeDetail: no ${kind} record for id="${id}" —— 這顆按鈕是死連結,發它的地方應該先檢查目標存不存在`);
      const notice=document.createElement("p");
      notice.className="kv-missing"; notice.setAttribute("role","status"); notice.tabIndex=-1;
      notice.textContent=modeText("無法開啟引用卡片，未代換。 Card unavailable. No substitution.","Card unavailable. No substitution.");
      const host=document.querySelector("dialog[open]") || document.querySelector("main") || document.body;
      host.querySelector(":scope > .kv-missing")?.remove();
      host.prepend(notice); notice.focus();
      return false;
    }
    const dialog = ensureDetailDialog();
    dialog.setAttribute("aria-label", modeText("知識卡詳情","Knowledge card details"));
    const panels = kind === "formula" ? formulaPanels(record)
      : kind === "pharm" ? pharmPanels(record)
      : herbPanels(record);
    el("knowledgeDetailContent").innerHTML = detailShell(record, kind, panels);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  /* Category filter chips — the single category system (herb-atlas look).
     One chip per category with a small round 圖示 (first 中文 char), a count,
     and a one-line description under the row for the active category.
     Raw category labels are inconsistent in the data ("清熱劑" vs
     "清熱劑 / Clear Heat"), which used to split one category into two chips;
     labels are merged by 中文 name unless they carry genuinely different
     English subcategories (herb 解表藥 Warm vs Cool Acrid stay separate).
     Chips drive the existing hidden <select>; merged chips filter via a
     "||"-joined value that the grid updaters split. */
  function categoryModeLabel(raw) {
    const text = String(raw || "").trim();
    const zh = text.split("/")[0].trim();
    const en = text.split("/").slice(1).join("/").trim();
    return displayLabel(zh, en, text);
  }

  function categorySummaryLabel(value, emptyLabel = modeText("全部 All", "All")) {
    if (!value) return emptyLabel;
    return String(value).split("||").map(categoryModeLabel).join(" / ");
  }

  function buildCategoryChips(containerId, selectId, records, categoryFn, updateFn, descMap) {
    const container = el(containerId);
    const select = el(selectId);
    if (!container || !select) return;

    // Pharmacology labels can contain slashes within either language (e.g. COX-1/COX-2).
    const splitLabel = raw => String(raw).split(containerId === "pharmCatChips" ? " / " : "/");
    const zhOf = (raw) => splitLabel(raw)[0].trim();
    const enOf = (raw) => splitLabel(raw).slice(1).join("/").trim();

    const counts = new Map();
    records.forEach((r) => { const c = categoryFn(r); if (c) counts.set(c, (counts.get(c) || 0) + 1); });

    // group raw labels by 中文 name; merge when English suffixes don't disagree
    const groups = new Map();
    for (const raw of counts.keys()) {
      const zh = zhOf(raw);
      if (!groups.has(zh)) groups.set(zh, []);
      groups.get(zh).push(raw);
    }
    const chips = [];
    for (const [zh, raws] of groups) {
      const ens = [...new Set(raws.map(enOf).filter(Boolean))];
      if (ens.length <= 1) {
        chips.push({
          value: raws.join("||"),
          zh, en: ens[0] || "",
          count: raws.reduce((s, r) => s + counts.get(r), 0)
        });
      } else {
        raws.forEach((raw) => chips.push({ value: raw, zh, en: enOf(raw), count: counts.get(raw) }));
      }
    }
    chips.sort((a, b) => b.count - a.count || a.zh.localeCompare(b.zh));

    // merged "a||b" values need a real <option> or select.value assignment is dropped
    chips.forEach((c) => {
      if (c.value.includes("||") && ![...select.options].some((o) => o.value === c.value)) {
        const o = document.createElement("option");
        o.value = c.value; o.textContent = c.zh;
        select.appendChild(o);
      }
    });

    const chipHtml = (value, zh, en, n, active) => {
      const main = isEnglishMode() ? (en || zh) : zh;
      const sub = isEnglishMode() ? "" : en;
      return `<button type="button" class="cat-chip${active ? " active" : ""}" data-cat="${esc(value)}">
        <span class="cat-chip__ico" aria-hidden="true">${esc(main.charAt(0))}</span>
        <span class="cat-chip__t">${esc(main)}${sub ? `<small>${esc(sub)}</small>` : ""}</span>
        <span class="cat-chip__n">${n}</span>
      </button>`;
    };
    const render = () => {
      const cur = select.value;
      const active = chips.find((c) => c.value === cur);
      /* 子分類沿用母分類的說明。方劑分類有「解表劑－辛溫解表」這種兩層標籤,
         母分類「解表劑」表裡有說明、子分類沒有,於是那 5 個 chip 選起來下面一片空白。
         與其為每個子分類再手寫一條(而且以後每多一個子分類就再缺一次),
         不如取「－」之前那一段回退 —— 用的是既有的說明,不新增內容,也自動涵蓋未來的子分類。 */
      const descOf = (zh) => {
        if (!descMap || !zh) return "";
        if (descMap[zh]) return descMap[zh];
        const parent = String(zh).split(/[－—-]/)[0].trim();
        return (parent && parent !== zh && descMap[parent]) ? descMap[parent] : "";
      };
      const desc = active ? descOf(active.zh) : "";
      container.innerHTML =
        chipHtml("", "全部", "All", records.length, !cur)
        + chips.map((c) => chipHtml(c.value, c.zh, c.en, c.count, cur === c.value)).join("")
        + (desc ? `<p class="cat-desc">${esc(displayLabel(active.zh, active.en, active.zh))} — ${esc(desc)}</p>` : "");
    };
    render();
    document.addEventListener("acuting:content-mode", render);
    select.addEventListener("change", render);
    container.addEventListener("click", (event) => {
      const b = event.target.closest(".cat-chip");
      if (!b) return;
      select.value = b.dataset.cat;
      updateFn();
      render();
    });
    select.classList.add("is-chip-hidden");
  }

  // One-line 解釋 per formula category (shown under the chips when selected).
  const FORMULA_CATEGORY_DESC = {
    "解表劑": "外感表證：風寒、風熱、表虛表實。Wind-cold, wind-heat, early exterior patterns.",
    "清熱劑": "裡熱：熱毒、濕熱、血熱、虛熱。Heat, fire toxin, damp-heat, blood heat, deficiency heat.",
    "和解劑": "少陽、肝脾不和、寒熱錯雜。Shaoyang, liver-spleen disharmony, mixed hot-cold.",
    "溫裡劑": "裡寒、陽虛、寒痛、亡陽欲脫。Interior cold, yang deficiency, cold pain, collapse patterns.",
    "補益劑": "氣血陰陽精之虛損。Qi, blood, yin, yang, essence, chronic deficiency.",
    "理氣劑": "氣滯、氣逆、情志不暢。Qi stagnation, rebellious qi, emotional constraint.",
    "理血劑": "血瘀、出血、經痛、癥瘕。Blood stasis, bleeding, menstrual pain, masses.",
    "祛濕劑": "水濕、水腫、淋證、風濕。Dampness, edema, urinary difficulty, wind-damp.",
    "祛痰劑": "痰濕、痰熱、咳嗽、眩暈。Phlegm-damp, phlegm-heat, cough, dizziness.",
    "化痰劑": "痰濕、痰熱、咳嗽、瘰癧。Phlegm patterns: cough, nodules, dizziness.",
    "安神劑": "失眠、心悸、煩躁不安。Insomnia, palpitations, restlessness.",
    "治風劑": "內風、外風：抽搐、眩暈、中風。Internal/external wind: tremor, dizziness, spasms.",
    "消食劑": "食積、脹滿、噯腐吞酸。Food stagnation, bloating, reflux.",
    "固澀劑": "滑脫不禁：自汗、遺精、久瀉、帶下。Leakage: sweat, essence, chronic diarrhea, discharge.",
    "瀉下劑": "便祕、積滯、水飲內停。Constipation, accumulation, retained fluids.",
    "開竅劑": "神昏竅閉：熱閉、寒閉。Blocked orifices: loss of consciousness patterns.",
    "治燥劑": "外燥、內燥：肺燥、腸燥。Dryness of lung and intestines.",
    "驅蟲劑": "腸道蟲積。Intestinal parasites.",
    "癰瘍劑": "瘡瘍腫毒、內癰。Sores, abscesses, toxic swellings.",
    /* 「未分類」不是治法分類。原值是「未分類 / 考點與補充劑」——「考點與補充劑」批次匯入時
       共用的暫用標籤。逐首看過:補肺湯、大補陰丸、丹參飲、葛根黃芩黃連湯、防風通聖散…
       都是各有明確治法歸屬的經典方,只是治法分類欄還沒指派。
       它是本庫排第六大的 chip(2026-08-28 實測 17 首),沉默地混在治法分類中間
       會讓人以為那也是一種治法。說清楚它是什麼。 */
    "未分類": "這不是治法分類 —— 是「考點與補充劑」批次匯入時共用的暫用標籤,這些方的治法分類尚未指派(例如補肺湯、大補陰丸、丹參飲各自都有明確歸屬)。Not a treatment category: a placeholder from the exam-points/supplementary import batch; these formulas' treatment categories have not been assigned yet.",
    /* 子分類(解表劑－辛溫解表 這種兩層標籤)不在這裡逐一列 ——
       render 時取「－」之前的母分類回退,見 buildCategoryChips 的 descOf()。 */
  };

  // ---- Formulas ------------------------------------------------------------
  const formulaHost = el("formulaRecords");
  if (formulaHost) {
    const records = formulas;
    if (records.length > 24) {
      const hasContent = (f) => [
        f.actions_en,
        f.actions_zh,
        f.functions_zh,
        f.effect_zh,
        f.composition,
        f.composition_zh,
        f.pattern_indications_en,
        f.pattern_indications_zh,
        f.indications_zh,
        f.syndromes_zh,
        f.contraindications_en,
        f.contraindications_zh,
        f.cautions_zh
      ].some((value) => Array.isArray(value) ? value.length > 0 : Boolean(value));
      /* category_zh 要進這條 fallback 鏈。2026-08-28 實測:10 首方劑沒有 `category`
         但 `category_zh` 寫得好好的(大青龍湯 解表劑、當歸芍藥散 理血劑、羚角鉤藤飲 治風劑…),
         因為這裡沒讀它,它們全被丟進「uncategorized」那顆 chip —— 資料有分類,是畫面漏讀。
         擺在 `category` 之後:既有以 `category` 為準的行為一個字不動,只補沒有 `category` 的那些。 */
      const categoryLabel = (f) => f.category || f.category_zh || f.category_en || f.category_id || "uncategorized";
      const categories = [...new Set(records.map(categoryLabel).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      const renderEnhanced = (list) => list.map((f) => {
        const contentReady = hasContent(f);
        const meta = [
          categoryDisplay(f,categoryLabel(f)),
          f.tier ? `tier: ${f.tier}` : "",
          /* raw snake_case 不上畫面(§LABEL RESOLVERS):列表卡也要走 resolver,
             detail 頁本來就解析,漏的是這裡。 */
          f.comparison_group ? `group: ${comparisonGroupLabel(f.comparison_group)}` : ""
        ].filter(Boolean).join(" · ");
        const searchTags = (f.modern_clinical_use_tags || []).slice(0, 5);
        const exteriorChips = exteriorContextChips(f);
        if (!contentReady) {
          return `
            <article class="k-row k-formula-skeleton" data-record-id="${esc(f.id)}">
              <div>
                <strong>${isEnglishMode() ? esc(f.pinyin || f.name_en || originalText(f.name_zh)) : `${esc(f.name_zh)} <small>${esc(f.pinyin)}</small>`}</strong>
                <p class="k-en">${esc(f.name_en)}</p>
                <p class="k-meta">${boardMark("formula", f.id)}${esc(meta)} · draft content pending</p>
              </div>
              <div class="k-row-side">
                ${statusPill(f.review_status)}
                <p class="k-tags">${modernInlineChips(searchTags, 5)}${exteriorChips}</p>
                <button type="button" class="k-open-detail" data-detail-kind="formula" data-detail-id="${esc(f.id)}">${esc(modeText("查看方劑卡", "Open formula card"))}</button>
              </div>
            </article>`;
        }
        return `
          <article class="k-card" data-record-id="${esc(f.id)}">
            <header>
              <strong>${isEnglishMode() ? esc(f.pinyin || f.name_en || originalText(f.name_zh)) : `${esc(f.name_zh)} <small>${esc(f.pinyin)}</small>`}</strong>
              ${statusPill(f.review_status)}
            </header>
            <p class="k-en">${esc(f.name_en)}</p>
            <p class="k-meta">${boardMark("formula", f.id)}${esc(meta)}</p>
            <p class="k-tags">${cleanList(f.pattern_focus_en).slice(0, 3).map(tag).join("")}${modernInlineChips(searchTags, 5)}${exteriorChips}</p>
            ${cleanList(f.safety_flags).length ? `<p class="k-flags">! ${cleanList(f.safety_flags).map(safetyFlagLabel).map(esc).join(" · ")}</p>` : ""}
            <button type="button" class="k-open-detail" data-detail-kind="formula" data-detail-id="${esc(f.id)}">${esc(modeText("查看方劑卡", "Open formula card"))}</button>
          </article>`;
      }).join("");

      const box = document.createElement("div");
      box.innerHTML = `
        <div class="k-toolbar k-toolbar--single">
          <input type="search" id="formulaFilter" aria-label="${esc(modeText("篩選方劑 Filter formulas", "Filter formulas"))}" placeholder="${esc(modeText("搜尋方劑、拼音、分類、證型、現代標籤… Search formula, pinyin, category, pattern...", "Search formulas, pinyin, category, patterns, modern tags..."))}" class="k-filter" />
        </div>
        ${boardFilter("formula")}
        <details class="k-category-drawer">
          <summary>
            <span><span class="i18n-zh">分類篩選 </span><span class="i18n-en">Category filters</span></span>
            <small id="formulaCategorySummary">${esc(modeText("全部 All", "All"))} · ${records.length}</small>
          </summary>
          <select id="formulaCategoryFilter" class="k-filter">
            <option value="">All categories</option>
            ${categories.map((category) => `<option value="${esc(category)}">${esc(category)}</option>`).join("")}
          </select>
          <div class="cat-chips" id="formulaCatChips" aria-label="方劑分類篩選"></div>
        </details>
        <div class="k-grid" id="formulaGrid"></div>`;   /* 內容由 renderWhenWorkspaceOpens 補,見檔頭 */
      formulaHost.appendChild(box);

      const updateFormulaGrid = () => {
        const q = el("formulaFilter").value.trim().toLowerCase();
        const category = el("formulaCategoryFilter").value;
        const boardOnly = el("formulaBoardFilter")?.checked;
        // 修 bug(D32 凍結例外,同 09-05 中藥 functions_zh 那條):索引了 category 與 category_en 卻漏 category_zh,
        // 使用者打「解表劑」只搜得到 category 剛好是中文的卡。搜尋結果變多,畫面不變。
        const hit = records.filter((f) => {
          if (boardOnly && !boardLists.formula.has(f.id)) return false;
          if (!recordHasConcept(f.modern_clinical_use_tags, activeConcept)) return false;
          const categoryHit = !category || category.split("||").includes(categoryLabel(f));
          const text = [
            f.id,
            f.name_zh,
            f.name_en,
            f.pinyin,
            f.category,
            f.category_en,
            f.category_zh,
            f.comparison_group,
            ...(f.study_tags || []),
            ...(f.modern_clinical_use_tags || [])
          ].join(" ").toLowerCase();
          return categoryHit && (!q || text.includes(q));
        });
        const bar = activeConceptBar();
        const summary = el("formulaCategorySummary");
        if (summary) summary.textContent = `${categorySummaryLabel(category)} · ${hit.length}`;
        el("formulaGrid").innerHTML = bar + (renderEnhanced(hit) || '<p class="k-missing">沒有符合的方劑 / No matching formulas.</p>');
      };
      el("formulaFilter").addEventListener("input", updateFormulaGrid);
      el("formulaBoardFilter")?.addEventListener("change", updateFormulaGrid);
      el("formulaCategoryFilter").addEventListener("change", updateFormulaGrid);
      buildCategoryChips("formulaCatChips", "formulaCategoryFilter", records, categoryLabel, updateFormulaGrid, FORMULA_CATEGORY_DESC);

      /* Make the 方劑分類 cards bidirectional (Ting: 這邊的按鈕都不是雙向的).
         The cards were static display only. Now clicking one (解表, 清熱, …)
         sets the category filter to the matching full category and scrolls to
         the results, so every category — not just one — browses its formulas. */
      const categoryPanel = el("formulaCategories");
      if (categoryPanel) {
        categoryPanel.querySelectorAll(".formula-category-card").forEach((card) => {
          const badge = card.querySelector("span")?.textContent.trim() || "";
          const match = categories.find((c) => String(c).startsWith(badge));
          if (!match) return;
          card.classList.add("is-clickable");
          card.setAttribute("role", "button");
          card.setAttribute("tabindex", "0");
          const go = () => {
            el("formulaCategoryFilter").value = match;
            updateFormulaGrid();
            el("formulaGrid")?.scrollIntoView({ behavior: "smooth", block: "start" });
          };
          card.addEventListener("click", go);
          card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
        });
      }
      // re-run when a tag is tapped anywhere, including from inside a detail card
      conceptListeners.add(() => {
        updateFormulaGrid();
        if (activeConcept) {
          document.querySelector("[data-detail-close]")?.click();
          el("formulaGrid")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
      formulaHost.addEventListener("click", (event) => {
        const button = event.target.closest('[data-detail-kind="formula"][data-detail-id]');
        if (button) openKnowledgeDetail("formula", button.dataset.detailId);
      });
      /* 第一次進 #ws/formula 才畫 223 張卡。updateFormulaGrid 的空查詢輸出
         與原本開機期那一行完全相同(activeConcept 開站是 null,activeConceptBar() 回 "")。 */
      document.addEventListener("acuting:content-mode", renderWhenWorkspaceOpens("formula", updateFormulaGrid));   // 畫過才隨語言重畫
    } else {
    const render = (list) => list.map((f) => `
      <article class="k-card">
        <header>
          <strong>${isEnglishMode() ? esc(f.pinyin || f.name_en || originalText(f.name_zh)) : `${esc(f.name_zh)} <small>${esc(f.pinyin)}</small>`}</strong>
          ${statusPill(f.review_status)}
        </header>
        <p class="k-en">${esc(f.name_en)}</p>
        <p class="k-meta">${boardMark("formula", f.id)}${esc(f.category_en)}</p>
        <p class="k-tags">${cleanList(f.pattern_focus_en).map(tag).join("")}</p>
        ${cleanList(f.safety_flags).length ? `<p class="k-flags">⚠ ${cleanList(f.safety_flags).map(safetyFlagLabel).map(esc).join(" · ")}</p>` : ""}
      </article>`).join("");

    const box = document.createElement("div");
    box.innerHTML = `
      <div class="mini-heading">
        <strong>Formula Records / 方劑草稿（${records.length}）</strong>
        <span>來源：data/herbs/formulas.json · 全部為 draft，尚未 source-checked，不可作臨床依據。</span>
      </div>
      <input type="search" id="formulaFilter" aria-label="${esc(modeText("篩選方劑 Filter formulas", "Filter formulas"))}" placeholder="篩選方名 / pinyin / category…" class="k-filter" />
      <div class="k-grid" id="formulaGrid">${render(records)}</div>`;
    formulaHost.appendChild(box);

    el("formulaFilter").addEventListener("input", (e) => {
      const q = e.target.value.trim().toLowerCase();
      const hit = q
        ? records.filter((f) =>
            [f.name_zh, f.name_en, f.pinyin, f.category_en, ...(f.study_tags || [])]
              .join(" ").toLowerCase().includes(q))
        : records;
      el("formulaGrid").innerHTML = render(hit) || '<p class="k-missing">沒有符合的方劑。</p>';
    });
  }

    }

  // ---- Herbs ---------------------------------------------------------------
  const herbHost = el("herbRecords");
  if (herbHost) {
    const herbCategory = (h) => h.category || "uncategorized";
    const categories = [...new Set(herbs.map(herbCategory).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const renderHerbs = (list) => list.map((h) => {
      const formulaLinks = (h.related_formulas || []).slice(0, 5);
      const modernTags = (h.modern_use_tags || []).slice(0, 5);
      const safetyFlags = (h.safety_flags || []).slice(0, 4);
      const exteriorChips = exteriorContextChips(h);
      return `
        <article class="k-card k-herb-card" data-record-id="${esc(h.id)}">
          <header>
            <strong>${esc(modeText(h.name_zh, h.pinyin || h.name_en || originalText(h.name_zh)))} ${isEnglishMode() ? "" : `<small>${esc(h.pinyin)}</small>`}</strong>
            ${statusPill(h.review_status)}
          </header>
          <p class="k-en">${esc(h.name_en)}</p>
          <p class="k-meta">${boardMark("herb", h.id)}${esc(categoryDisplay(h,herbCategory(h)))}</p>
          <p class="k-meta">${herbChannelDisplay(h)}</p>
          <p class="k-tags">${modernInlineChips(modernTags, 5)}${exteriorChips}</p>
          ${formulaLinks.length ? `<p class="k-meta">${esc(modeText("相關方劑：", "Related formulas:"))} ${formulaChips(formulaLinks)}</p>` : ""}
          ${safetyFlags.length ? `<p class="k-flags">${esc(modeText("審核：", "Review:"))} ${safetyFlags.map(safetyFlagLabel).map(esc).join(" · ")}</p>` : ""}
          <p class="k-meta">${esc(modeText("草稿 · 來源待審 · 學習參考", "draft · source review pending · study reference only"))}</p>
          <button type="button" class="k-open-detail" data-detail-kind="herb" data-detail-id="${esc(h.id)}">${esc(modeText("查看中藥卡", "Open herb card"))}</button>
        </article>`;
    }).join("");

    herbHost.innerHTML = `
      <div class="k-toolbar k-toolbar--single">
        <input type="search" id="herbFilter" aria-label="${esc(modeText("篩選中藥 Filter herbs", "Filter herbs"))}" placeholder="${esc(modeText("搜尋中藥、拼音、功效、主治、方劑… Search herb, pinyin, action, indication...", "Search herbs, pinyin, actions, indications, formulas..."))}" class="k-filter" />
      </div>
      ${boardFilter("herb")}
      <details class="k-category-drawer">
        <summary>
          <span><span class="i18n-zh">分類篩選 </span><span class="i18n-en">Category filters</span></span>
          <small id="herbCategorySummary">${esc(modeText("全部 All", "All"))} · ${herbs.length}</small>
        </summary>
        <select id="herbCategoryFilter" class="k-filter">
          <option value="">All categories</option>
          ${categories.map((category) => `<option value="${esc(category)}">${esc(category)}</option>`).join("")}
        </select>
        <div class="cat-chips" id="herbCatChips" aria-label="中藥分類篩選"></div>
      </details>
      <div class="k-grid" id="herbGrid"></div>`;   /* 內容由 renderWhenWorkspaceOpens 補,見檔頭 */

    const updateHerbGrid = () => {
      const q = el("herbFilter").value.trim().toLowerCase();
      const category = el("herbCategoryFilter").value;
      const boardOnly = el("herbBoardFilter")?.checked;
      const hit = herbs.filter((h) => {
        if (boardOnly && !boardLists.herb.has(h.id)) return false;
        if (!recordHasConcept(h.modern_use_tags, activeConcept)) return false;
        const categoryHit = !category || category.split("||").includes(herbCategory(h));
        const text = [
          h.id,
          h.name_zh,
          h.name_en,
          h.pinyin,
          h.category,
          h.category_zh,
          // 卡上看得到的經要搜得到:三個歸經欄位聯集(審查 M4:黃芩卡顯示脾經、搜「脾經」找不到;搜「心經」卻找到舊值)
          ...(h.channels_entered || []), ...(h.channels_zh || []), ...(((h.tcm_properties || {}).meridian_tropism_zh) || []),
          // functions 與 functions_zh 是同一件事的兩種語言;159/360 味藥只有 _zh,
          // 之前只索引 functions,那 159 味用「活血」「養陰」這種功效關鍵字搜不到。
          // 修 bug(D32 凍結例外):搜尋結果變多,畫面不變。
          ...(h.functions || []),
          ...(h.functions_zh || []),
          ...(h.functions_en || []),
          ...(h.related_formulas || []),
          ...(h.safety_flags || []),
          ...(h.modern_use_tags || [])
        ].join(" ").toLowerCase();
        return categoryHit && (!q || text.includes(q));
      });
      const summary = el("herbCategorySummary");
      if (summary) summary.textContent = `${categorySummaryLabel(category)} · ${hit.length}`;
      el("herbGrid").innerHTML = activeConceptBar() + (renderHerbs(hit) || '<p class="k-missing">沒有符合的中藥 / No matching herbs.</p>');
    };
    conceptListeners.add(updateHerbGrid);
    el("herbFilter").addEventListener("input", updateHerbGrid);
    el("herbBoardFilter")?.addEventListener("change", updateHerbGrid);
    el("herbCategoryFilter").addEventListener("change", updateHerbGrid);
    buildCategoryChips("herbCatChips", "herbCategoryFilter", herbs, herbCategory, updateHerbGrid);
    herbHost.addEventListener("click", (event) => {
      const button = event.target.closest('[data-detail-kind="herb"][data-detail-id]');
      if (button) openKnowledgeDetail("herb", button.dataset.detailId);
    });
    document.addEventListener("acuting:content-mode", renderWhenWorkspaceOpens("herb", updateHerbGrid));   // 366 張,開機期最大的知識 grid;畫過才隨語言重畫
  }

  // ---- Pharmacology --------------------------------------------------------
  // Same shape as the herb list on purpose: search box, category drawer, chips.
  // The category axis is the drug class, since that is how the course teaches
  // it and how the board asks about it.
  const pharmHost = el("pharmRecords");
  if (pharmHost) {
    /* Returns the combined "中文 / English" form rather than one language.
     * buildCategoryChips splits on "/" to build a bilingual chip, the way
     * formula categories already work (補益劑 / Tonify). Returning modeText()
     * here gave it a single language frozen at render time, so the chips
     * stayed Chinese while the rest of the page switched to English. */
    const classLabelOf = (d) => {
      const c = pharmClassById.get(d.drugclass_id);
      if (!c) return d.drugclass_id || "uncategorized";
      const zh = c.name_zh || "";
      const en = c.name_en || "";
      return zh && en ? `${zh} / ${en}` : (zh || en);
    };
    const classNameOf = classLabelOf;
    const classes = [...new Set(pharmDrugs.map(classNameOf).filter(Boolean))].sort((a, b) => a.localeCompare(b));

    const renderPharm = (list) => list.map((d) => {
      const targets = pharmTargetsOf(d);
      // A gap_note is the honest state of a field nobody could source yet, so
      // it is shown rather than hidden — the card should not read as complete.
      const gap = modeText(usableText(d.gap_note_zh) || usableText(d.gap_note_en), usableText(d.gap_note_en) || usableText(d.gap_note_zh));
      const answer = `
          <p class="k-meta">${esc(modeText(classNameOf(d),pharmClassById.get(d.drugclass_id)?.name_en || classNameOf(d)))}${d.suffix_en ? ` · <code>${esc(d.suffix_en)}</code>` : ""}</p>
          ${targets.length ? `<p class="k-meta">${esc(modeText("作用標的：", "Target: "))}${esc(targets.map((t) => modeText(t.name_zh || t.name_en, t.name_en || t.name_zh)).join(contentMode === "english" ? "; " : "；"))}</p>` : ""}
          ${usableText(d.mechanism_zh) || usableText(d.mechanism_en) ? `<p class="k-meta">${esc(modeText(d.mechanism_zh || d.mechanism_en, d.mechanism_en || d.mechanism_zh))}</p>` : ""}
          ${d.mnemonic_en ? `<p class="k-tags"><span class="k-chip k-chip--mnemonic">${esc(d.mnemonic_en)}</span></p>` : ""}`;
      return `
        <article class="k-card k-pharm-card" data-record-id="${esc(d.id)}">
          <header>
            <strong>${esc(displayLabel(d.name_zh,d.name_en,d.id))}</strong>
            ${statusPill(d.review_status)}
          </header>
          ${d.brand_names_en && d.brand_names_en.length ? `<p class="k-en">${esc(d.brand_names_en.join(" / "))}</p>` : ""}
          ${el("pharmRecall").checked ? `<details class="pharm-answer">
            <summary>${esc(modeText("揭示分類與藥理 · Reveal", "Reveal class and pharmacology"))}</summary>
            ${answer}
          </details>` : answer}
          ${d.exam_trap_zh || d.exam_trap_en ? `<p class="k-flags">⚠️ ${esc(modeText(d.exam_trap_zh || d.exam_trap_en, d.exam_trap_en || d.exam_trap_zh))}</p>` : ""}
          ${gap ? `<p class="k-meta k-pharm-gap">${isEnglishMode() && !usableText(d.gap_note_en) ? '<strong>⚠ English gap note unavailable. Review the original before relying on this card.</strong> ' : ""}${esc(originalText(gap))}</p>` : ""}
          <p class="k-meta">${esc(modeText("草稿 · 禁忌與交互作用引用官方標籤", "draft · contraindications and interactions cite the official label"))}</p>
          <button type="button" class="k-open-detail" data-detail-kind="pharm" data-detail-id="${esc(d.id)}">${esc(modeText("查看西藥卡", "Open drug card"))}</button>
        </article>`;
    }).join("");

    pharmHost.innerHTML = `
      <div class="k-toolbar k-toolbar--single pharm-tools">
        <label class="pharm-recall">
          <input type="checkbox" id="pharmRecall" aria-controls="pharmGrid" />
          <span><span class="i18n-zh">遮住答案自測 </span><span class="i18n-en">Self-test</span></span>
        </label>
        <input type="search" id="pharmFilter" aria-label="${esc(modeText("搜尋西藥 Search drugs", "Search drugs"))}" data-mode-aria-label data-bilingual-aria-label="搜尋西藥 Search drugs" data-english-aria-label="Search drugs" placeholder="${esc(modeText("搜尋藥名、分類、機轉、適應症、記憶法…", "Search drugs, class, mechanism, indications, mnemonics…"))}" class="k-filter" />
      </div>
      <details class="k-category-drawer">
        <summary>
          <span><span class="i18n-zh">分類篩選 </span><span class="i18n-en">Category filters</span></span>
          <small id="pharmCategorySummary">${esc(modeText("全部 All", "All"))} · ${pharmDrugs.length}</small>
        </summary>
        <select id="pharmCategoryFilter" class="k-filter">
          <option value="">All classes</option>
          ${classes.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
        </select>
        <div class="cat-chips" id="pharmCatChips" aria-label="西藥分類篩選"></div>
      </details>
      <div class="k-grid" id="pharmGrid"></div>`;   /* 內容由 renderWhenWorkspaceOpens 補,見檔頭 */

    const updatePharmGrid = () => {
      const q = el("pharmFilter").value.trim().toLowerCase();
      const category = el("pharmCategoryFilter").value;
      const hit = pharmDrugs.filter((d) => {
        const categoryHit = !category || category.split("||").includes(classNameOf(d));
        const text = [
          d.id, d.name_zh, d.name_en, d.suffix_en, d.rxnorm_rxcui,
          classNameOf(d), d.mechanism_zh, d.mechanism_en, d.mnemonic_en,
          ...asList(d.brand_names_en),
          ...asList(d.indications_zh), ...asList(d.indications_en),
          ...asList(d.contraindications_zh), ...asList(d.adverse_effects_zh)
        ].filter(Boolean).join(" ").toLowerCase();
        return categoryHit && (!q || text.includes(q));
      });
      const summary = el("pharmCategorySummary");
      if (summary) summary.textContent = `${categorySummaryLabel(category)} · ${hit.length}`;
      el("pharmGrid").innerHTML = renderPharm(hit) || `<p class="k-missing">${modeText("沒有符合的西藥 / No matching drugs.","No matching drugs.")}</p>`;
    };
    el("pharmFilter").addEventListener("input", updatePharmGrid);
    el("pharmRecall").addEventListener("change", updatePharmGrid);
    el("pharmCategoryFilter").addEventListener("change", updatePharmGrid);
    buildCategoryChips("pharmCatChips", "pharmCategoryFilter", pharmDrugs, classNameOf, updatePharmGrid);
    pharmHost.addEventListener("click", (event) => {
      const button = event.target.closest('[data-detail-kind="pharm"][data-detail-id]');
      if (button) openKnowledgeDetail("pharm", button.dataset.detailId);
    });
    document.addEventListener("acuting:content-mode", renderWhenWorkspaceOpens("pharm", updatePharmGrid));   // 畫過才隨語言重畫
  }

  // ---- Comparisons ---------------------------------------------------------
  // Keep the source cards and safety text accessible if the optional explorer
  // script was blocked or a cached page only loaded knowledge.js.
  function mountReader(options, rows) {
    if (globalThis.AcuTingExplorer) return globalThis.AcuTingExplorer.mount(options);
    const { input, host, search, render } = options;
    const refresh = () => {
      const q = String(input.value || "").trim().toLowerCase();
      const hits = q ? rows.filter(r => search(r).toLowerCase().includes(q)) : rows;
      host.innerHTML = render(hits) || '<p class="k-missing">查無資料 / No matches</p>';
    };
    input.addEventListener("input", refresh);
    return refresh;
  }
  const comparisonHost = el("comparisonRecords");
  if (comparisonHost) {
    const comparisons = (K.comparisons && K.comparisons.records) || [];
    const patternLabels = new Map();
    const addPatternLabel = (record) => {
      if (!record || !record.id) return;
      patternLabels.set(record.id, [record.name_zh, record.name_en, record.id].filter(Boolean).join(" / "));
    };
    (((K.patternLibrary || {}).records) || []).forEach(addPatternLabel);
    (((K.conditions || {}).tcm_patterns) || []).forEach(addPatternLabel);
    // formula_comparison 的 compares 是 formula.* id——之前落到 patternLabel 的
    // fallback,欄頭直接印裸 id。方劑名也要能解析。
    const formulaById = new Map((((K.formulas || {}).records) || []).map((f) => [f.id, f]));
    formulaById.forEach((f, id) => {
      patternLabels.set(id, [f.name_zh, f.pinyin || f.name_en].filter(Boolean).join(" / "));
    });
    const patternLabel = (id) => patternLabels.get(id) || id;
    const patternById = new Map((((K.patternLibrary || {}).records) || []).map((r) => [r.id, r]));

    /* 卡源自動列（2026-08-24）:cells 是 Ting 專屬(模板 §0),但 32 張方劑表
       空殼多年——渲染層直接引用各方劑/證型「本卡」欄位補上淡色參考格,
       資料檔一字不動、非鑑別點、逐格可溯源到該卡。Ting 填了的格永遠優先。 */
    const AUTO_DIM_FORMULA = {
      "組成差異": (f) => (f.composition || [])
        .filter((c) => !c.is_alternate)
        .map((c) => (c.name_zh || c.herb_zh || "") + (c.role_zh ? "(" + c.role_zh + ")" : ""))
        .filter(Boolean).join("、"),
      "功效側重": (f) => (f.actions_zh || []).join(";"),
      "主治": (f) => (f.pattern_indications_zh || []).join(";"),
      "舌": (f) => String(f.tongue_zh || "").trim(),
      "脈": (f) => String(f.pulse_zh || "").trim(),
    };
    const AUTO_DIM_PATTERN = {
      "Chief pattern cue / 主辨證線索": (r) => (r.key_signs_zh || []).join("、"),
      "Treatment principle / 治法": (r) => String(r.treatment_principle_zh || "").trim(),
    };
    const autoCell = (record, compareId, dimension) => {
      if (record.type === "formula_comparison") {
        const f = formulaById.get(compareId);
        const fn = AUTO_DIM_FORMULA[dimension];
        if (!f || !fn) return "";
        if (dimension === "辨證要點") return "";
        let text = fn(f) || "";
        return text;
      }
      const pr = patternById.get(compareId);
      const fn = AUTO_DIM_PATTERN[dimension];
      return pr && fn ? (fn(pr) || "") : "";
    };
    // 方劑卡自帶的鑑別句(differentiator_zh):只在對象也在同一張表時引用
    const cardDifferentiators = (record, compareId) => {
      if (record.type !== "formula_comparison") return "";
      const f = formulaById.get(compareId);
      const peers = new Set(record.compares || []);
      return ((f && f.comparisons) || [])
        .filter((c) => c && peers.has(c.with) && String(c.differentiator_zh || "").trim())
        .map((c) => "vs " + (c.name_zh || c.with) + ":" + c.differentiator_zh)
        .join("\n");
    };
    const conditionLabels = new Map();
    (((K.conditions || {}).records) || []).forEach((record) => {
      if (!record || !record.id) return;
      conditionLabels.set(record.id, [record.name_zh, record.name_en, record.id].filter(Boolean).join(" / "));
    });
    const conditionLabel = (id) => conditionLabels.get(id) || id || "";
    const cellStats = (record) => {
      const compares = record.compares || [];
      const dimensions = record.dimensions || [];
      const total = compares.length * dimensions.length;
      const filled = compares.reduce((sum, id) => {
        const row = (record.cells || {})[id] || {};
        // 與 cellText 同一把尺(usableText)。原本這裡用裸 trim,而 cellText 改用
        // usableText 之後,放佔位字的格子會被統計算成「已填」卻在畫面上是空的。
        // 今天實測差 0 格(906 格 / 已填 150),所以這是防它日後各走各的。
        return sum + dimensions.filter((dimension) => usableText(row[dimension])).length;
      }, 0);
      return { filled, total };
    };
    const comparisonTotals = comparisons.reduce((totals, record) => {
      const stats = cellStats(record);
      totals.filled += stats.filled;
      totals.total += stats.total;
      if (stats.filled === 0) totals.emptyTables += 1;
      if (stats.filled > 0 && stats.filled < stats.total) totals.partialTables += 1;
      if (stats.total > 0 && stats.filled === stats.total) totals.completeTables += 1;
      return totals;
    }, { filled: 0, total: 0, emptyTables: 0, partialTables: 0, completeTables: 0 });
    const pendingCells = Math.max(0, comparisonTotals.total - comparisonTotals.filled);
    const cellText = (record, compareId, dimension) => {
      // usableText 而不是 trim 真值:格子裡若放的是「（待補）」這種佔位字,
      // 它不是內容,不該擋掉下面的自動彙整、也不該印出來。
      const owned = usableText(((record.cells || {})[compareId] || {})[dimension]);
      if (owned) return esc(originalText(owned));
      const auto = usableText(autoCell(record, compareId, dimension));
      const diff = dimension === "辨證要點" ? cardDifferentiators(record, compareId) : "";
      if (auto || diff) {
        const body = [auto, diff].filter(Boolean).map((t) => esc(originalText(t))).join("<br>");
        return '<span class="k-cell-auto" title="卡片引用:自動彙整自本卡欄位,非鑑別點">' + body + "</span>";
      }
      /* 這裡原本印「待 Ting 填寫」——把內部工作分派印給讀卡的人看,而且是寫死在
         渲染器裡的,改資料改不掉。空格就顯示成空格;「還剩幾格沒填」這個資訊
         上方的統計列已經有了(filled/total 與「N 完成·N 部分·N 空」)。 */
      return '<span class="k-empty-cell" title="這一格尚未填寫">—</span>';
    };
    const renderComparisons = (list) => list.map((record) => {
      const compares = record.compares || [];
      const dimensions = record.dimensions || [];
      const stats = cellStats(record);
      const sourceLabel = record.source_condition_id ? conditionLabel(record.source_condition_id) : "";
      /* data-record-id:首頁搜尋開鑑別表(app.js openSearchTarget "comparison")靠這個屬性
         scrollIntoView + gr-flash。以前只有這一種卡沒印它(herb/formula/pharm/symptom/pattern/condition 都有),
         搜尋結果點了只落在鑑別區頂端,43 張表哪一張看不出來(RENDER_COST_2026-09-07 §7-1)。 */
      return `
        <article class="k-card k-comparison-card" data-record-id="${esc(record.id)}">
          <header>
            <strong>${esc(displayLabel(record.title_zh, record.title_en, record.id))}</strong>
            ${statusPill(record.review_status || record.status)}
          </header>
          <small class="kv-caption">${esc(record.id)} · ${esc(record.authored_by || "owner")}</small>
          <div class="k-comparison-meta-row">
            ${sourceLabel ? `<span class="k-link-chip">source: ${esc(sourceLabel)}</span>` : ""}
            <span class="k-fill-chip">${stats.filled}/${stats.total} cells filled</span>
          </div>
          <div class="k-comparison-scroll">
            <table class="k-comparison-table">
              <thead>
                <tr>
                  <th>Axis</th>
                  ${compares.map((id) => `<th>${esc(patternLabel(id))}</th>`).join("")}
                </tr>
              </thead>
              <tbody>
                ${dimensions.map((dimension) => `
                  <tr>
                    <th>${esc(originalText(dimension))}</th>
                    ${compares.map((id) => `<td>${cellText(record, id, dimension)}</td>`).join("")}
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
          <p class="k-meta k-auto-legend">${modeText("淡色格=卡片引用(自動彙整自各方劑/證型本卡,非鑑別點);鑑別點僅 Ting 填寫(模板 §0)", "Shaded cells quote source cards. Only Ting supplies distinguishing features.")}</p>
          ${record.notes_zh ? `<p class="k-meta">${esc(displayLabel(record.notes_zh,record.notes_en))}</p>` : ""}
        </article>`;
    }).join("");

    // Fill-progress numbers belong on the Quality page, not the study page
    // (Ting: 這應該在品質裡面出現). The lookup page keeps only search + tables.
    const cmpStatEl = el("healthComparisonCells");
    if (cmpStatEl) cmpStatEl.textContent = `${comparisonTotals.filled}/${comparisonTotals.filled + pendingCells}`;
    const cmpTablesEl = el("healthComparisonTables");
    if (cmpTablesEl) cmpTablesEl.textContent = `${comparisonTotals.completeTables} 完成 · ${comparisonTotals.partialTables} 部分 · ${comparisonTotals.emptyTables} 空`;

    comparisonHost.innerHTML = `
      <input type="search" id="comparisonFilter" placeholder="${esc(modeText("搜尋鑑別表、證型、比較軸… Search comparison, pattern, axis", "Search comparisons, patterns, axes..."))}" class="k-filter" />
      <div class="k-grid k-grid-wide" id="comparisonGrid"></div>`;   /* 內容由 renderWhenWorkspaceOpens 補,見檔頭 */

    let comparisonReader;
    const updateComparisonGrid = () => {
      comparisonReader ||= mountReader({
        K, kind: "comparison", host: el("comparisonGrid"), input: el("comparisonFilter"),
        render: renderComparisons, esc, english: isEnglishMode,
        search: r => [r.id, r.title_zh, r.title_en, r.authored_by, r.status, r.review_status,
          r.source_condition_id, conditionLabel(r.source_condition_id), ...(r.compares || []),
          ...(r.compares || []).map(patternLabel), ...(r.dimensions || []), JSON.stringify(r.cells)].join(" ")
      }, comparisons);
      comparisonReader();
    };
    const refreshComparisons = renderWhenWorkspaceOpens("comparison", updateComparisonGrid);
    document.addEventListener("acuting:content-mode", refreshComparisons);
  }

  // ---- Conditions ----------------------------------------------------------
  // Rebuilt 2026-08-05 (28575cc + 0b9eaf4): three diagnostic namespaces, one
  // search surface; CloudTCM is an import layer, not a namespace (D11), so its
  // pages attach to the cards they describe instead of keeping a parallel
  // classification. The 8/6 bl-refinement merge resolved this file to the
  // pre-rebuild side and silently brought the old tab back — restored 8/7.
  /* 症狀卡(2026-08-12,A0c 症狀層)。
   *
   * 這一層 102 筆記錄先前**完全沒有畫面入口** —— 不是欄位沒接,是整層沒有 UI。
   * 而裡面放的正是診間會用到的東西:
   *   patient_words   病人自己怎麼講(「一跳一跳的」「像被箍住」)
   *   inquiry         要問哪幾個面向,每個面向附「為什麼要問」
   *   differentiation 同一個症狀怎麼分證型,附鑑別點,並連到證型卡
   *
   * 排版順序照問診順序,不照資料表順序:先聽病人怎麼講 → 再問 → 再鑑別。
   * 病人原話放最前面是刻意的:那是診間第一個接觸到的東西,也是最難從書上背到的。 */
  const symptomHost = el("symptomRecords");
  if (symptomHost) {
    const symptoms = (K.symptoms && K.symptoms.records) || [];
    /* 2026-12-16 修 bug(Ting:「這個沒有中英文」)。資料 122/124 張的定義、病人原話、問診、鑑別、紅旗都有中英兩份,
       而且逐條長度相同(鑑別連指向的證型 id 都逐條一致)。舊的 pickLang 在預設的雙語模式只印中文、英文模式只印英文 ——
       英文那份在預設模式從來沒上過畫面;紅旗(122 張都有)更是整段沒有渲染。
       現在:雙語模式中英並列(kp-zh / kp-en,同方劑卡 detailPairedList 的寫法);英文模式只印英文,沒有英文才退回中文。
       逐條配對只在兩邊等長時做(鑑別另外要求同一條指向同一組證型);不等長就中英各印一份,不硬配。 */
    const english = () => isEnglishMode();
    const has = (v) => typeof v === "string" ? v.trim() !== "" : Array.isArray(v) ? v.length > 0 : !!v;
    // 一段文字:雙語模式兩行並列;只有一邊就印那一邊(查不到時使用者看到的是單一語言,不是空白)
    const biText = (zh, en) => {
      const z = String(zh || "").trim(), e = String(en || "").trim();
      if (english()) return e ? esc(originalText(e)) : z ? `<strong lang="en">English translation unavailable. Original text: Chinese.</strong> <span lang="zh-Hant">${esc(z)}</span>` : "";
      if (z && e && z !== e) return `<span class="kp-zh">${esc(z)}</span><span class="kp-en">${esc(e)}</span>`;
      return esc(z || e);
    };
    // 兩份清單:等長(且 same(i) 為真)才逐條配;否則中文一份、英文一份
    const biRows = (zhRows, enRows, rowHtml, same) => {
      const z = Array.isArray(zhRows) ? zhRows.filter(Boolean) : [], e = Array.isArray(enRows) ? enRows.filter(Boolean) : [];
      if (english()) {
        if (e.length === z.length && e.length) return e.map(r => `<li>${rowHtml(r, null)}</li>`).join("");
        const translated = e.map(r => `<li>${rowHtml(r, null)}</li>`).join("");
        return translated + (z.length ? `<li><details open><summary>English translation incomplete. Review original entries. Original text: Chinese.</summary><ul lang="zh-Hant">${z.map(r=>`<li>${rowHtml(r,null)}</li>`).join("")}</ul></details></li>` : "");
      }
      if (z.length && e.length && z.length === e.length && z.every((r, i) => !same || same(r, e[i]))) {
        return z.map((r, i) => `<li>${rowHtml(r, e[i])}</li>`).join("");
      }
      return [...z.map((r) => `<li>${rowHtml(r, null)}</li>`), ...e.map((r) => `<li class="kp-en">${rowHtml(r, null)}</li>`)].join("");
    };
    const count = (zh, en) => Math.max(Array.isArray(zh) ? zh.length : 0, Array.isArray(en) ? en.length : 0);

    const inquiryBlock = (s) => {
      const n = count(s.inquiry_zh, s.inquiry_en);
      if (!n) return "";
      const line = (r) => r && (r.dimension || r.why) ? `<strong>${esc(r.dimension || "")}</strong>${r.why ? ` — ${esc(r.why)}` : ""}` : "";
      const items = biRows(s.inquiry_zh, s.inquiry_en, (r, en) => en ? `<span class="kp-zh">${line(r)}</span><span class="kp-en">${line(en)}</span>` : line(r));
      return items ? `<div class="k-symptom-block"><strong>${esc(modeText(`問診面向 Inquiry（${n}）`, `Inquiry dimensions (${n})`))}</strong><ul>${items}</ul></div>` : "";
    };

    // points_to 是 pattern id;能解析出名字就連過去,解析不到就照實說「尚無證型卡」,
    // 不要默默印 id ——「pattern.liver_yang_rising」對讀的人沒有意義。
    // entityLabel 是模組層的解析器(conditionPatternLabel 是條件區塊裡的 const,在這裡不在作用域、也還沒初始化)。
    const patternChips = (ids) => (ids || []).map((pid) => {
      const label = entityLabel(pid);
      return label && label !== pid
        ? (globalThis.ACUTING_KNOWLEDGE_API?.hasRecord?.("pattern", pid)
          ? `<button type="button" data-kv="open" value="${esc(pid)}">${esc(label)}</button>`
          : `<span class="k-entity-chip">${esc(label)}</span>`)
        : `<span class="k-entity-chip is-unresolved" title="${esc(pid)}">${esc(modeText("尚無證型卡", "no pattern card"))}</span>`;
    }).join("");
    const diffBlock = (s) => {
      const n = count(s.differentiation_zh, s.differentiation_en);
      if (!n) return "";
      const samePatterns = (a, b) => JSON.stringify((a && a.points_to) || []) === JSON.stringify((b && b.points_to) || []);
      const items = biRows(s.differentiation_zh, s.differentiation_en, (r, en) => {
        if (!r || !r.variant) return "";
        const head = en ? `<span class="kp-zh"><strong>${esc(r.variant)}</strong></span><span class="kp-en"><strong>${esc(en.variant || "")}</strong></span>` : `<strong>${esc(r.variant)}</strong>`;
        const detail = en ? biText(r.distinguishing, en.distinguishing) : esc(r.distinguishing || "");
        return `${head} ${patternChips(r.points_to)}${r.distinguishing || (en && en.distinguishing) ? `<br><small>${detail}</small>` : ""}`;
      }, samePatterns);
      return items ? `<div class="k-symptom-block"><strong>${esc(modeText(`辨證鑑別 Differentiation（${n}）`, `Differentiation (${n})`))}</strong><ul class="k-symptom-diff">${items}</ul></div>` : "";
    };

    // 安全審查:資料一直有,舊版完全沒印 —— 安全內容不能只活在資料裡。
    // 模板 §6.6 的兩層:red_flags_zh/en = 本症特有紅旗(118 張);safety_flags = 引用共用安全規則(95 張、24 種)。
    // 沒有特有紅旗的卡也要說出審查結論:「查過沒有」與「還沒查」在畫面上不能都是一片空白。
    const FLAG_VOCAB = new Map((((K.safetyFlagVocabulary || {}).flags) || []).map((f) => [f.id, f]));
    // 詞彙表查不到的 id:使用者看到「未登錄的安全規則」(不印 id;validate-card-text-audience 不准卡上出現記錄 id)
    const flagChips = (ids) => (ids || []).map((id) => {
      const f = FLAG_VOCAB.get(id);
      return f ? `<span class="k-entity-chip">${esc(displayLabel(f.name_zh, f.name_en, ""))}</span>`
        : `<span class="k-entity-chip is-unresolved">${esc(modeText("未登錄的安全規則", "unregistered safety flag"))}</span>`;
    }).join("");
    const SAFETY_NOTE = {
      no_specific_red_flags_identified: ["查過,沒有本症特有的紅旗", "Reviewed: no red flags specific to this symptom"],
      shared_flags_linked: ["由下列共用安全規則涵蓋", "Covered by the shared safety flags below"],
      needs_safety_review: ["安全審查尚未完成 —— 不代表沒有紅旗", "Safety review not done yet — this does not mean there are no red flags"],
    };
    const safetyBlock = (s) => {
      const n = count(s.red_flags_zh, s.red_flags_en);
      const items = n ? biRows(s.red_flags_zh, s.red_flags_en, (r, en) => en ? biText(r, en) : esc(r)) : "";
      const note = !n && SAFETY_NOTE[s.safety_review_status] ? `<p>${biText(...SAFETY_NOTE[s.safety_review_status])}</p>` : "";
      const shared = (s.safety_flags || []).length ? `<p class="k-tags">${esc(modeText("共用安全規則 Shared safety flags:", "Shared safety flags:"))} ${flagChips(s.safety_flags)}</p>` : "";
      if (!items && !note && !shared) return "";
      const title = n ? modeText(`紅旗徵象 Red flags（${n}）`, `Red flags (${n})`) : modeText("安全審查 Safety review", "Safety review");
      return `<div class="k-symptom-block k-symptom-redflags"><strong>${esc(title)}</strong>${items ? `<ul>${items}</ul>` : ""}${note}${shared}</div>`;
    };

    const renderSymptoms = (list) => list.map((s) => {
      const words = has(s.patient_words_zh) || has(s.patient_words_en) ? biText(usableText(s.patient_words_zh), usableText(s.patient_words_en)) : "";
      const def = has(s.definition_zh) || has(s.definition_en) ? biText(usableText(s.definition_zh), usableText(s.definition_en)) : "";
      const aliases = english() ? (s.aliases_en || []) : [...(s.aliases_zh || []), ...(s.aliases_en || [])];
      const metrics = (s.supporting_measurements || []).map((m) => `<span class="k-tag">${esc(entityLabel(m) || m)}</span>`).join("");
      return `<article class="k-card k-symptom-card" data-record-id="${esc(s.id)}">
        <header><strong>${esc(english() ? (s.name_en || s.name_zh || "") : (s.name_zh || ""))} <small>${esc(english() ? "" : (s.name_en || ""))}</small></strong></header>
        ${def ? `<p class="k-symptom-def">${def}</p>` : ""}
        ${safetyBlock(s)}
        ${words ? `<p class="k-symptom-words">${esc(modeText("病人這樣講 Patients say:", "Patients say: "))}${words}</p>` : ""}
        ${aliases.length ? `<p class="k-symptom-aliases"><small>${esc(modeText("別名 Also called:", "Also called:"))} ${esc(aliases.join(" · "))}</small></p>` : ""}
        ${count(s.inquiry_zh,s.inquiry_en) ? `<details><summary>${esc(modeText("問診 · Inquiry", "Inquiry"))}</summary>${inquiryBlock(s)}</details>` : ""}
        ${count(s.differentiation_zh,s.differentiation_en) ? `<details><summary>${esc(modeText("辨證鑑別 · Differentiation", "Differentiation"))}</summary>${diffBlock(s)}</details>` : ""}
        <small class="kv-caption">${esc(s.id)}${s.primary_mode ? ` · ${esc(s.primary_mode)}` : ""}</small>
        ${metrics ? `<p class="k-tags">${esc(modeText("可追蹤指標 Trackable metrics:", "Trackable metrics: "))}${metrics}</p>` : ""}
        ${(s.safety_review_sources || []).length ? `<details class="k-condition-related"><summary>${esc(modeText("安全覆核來源 Safety review sources", "Safety review sources"))}</summary><ul>${(s.safety_review_sources || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}
      </article>`;
    }).join("");

    let symptomReader;
    const updateSymptoms = () => {
      symptomReader ||= mountReader({
        K, kind: "symptom", host: symptomHost, input: el("symptomFilter"),
        render: renderSymptoms, esc, english: isEnglishMode,
        search: s => JSON.stringify([s.name_zh, s.name_en, s.aliases_zh, s.aliases_en, s.pinyin,
          s.patient_words_zh, s.patient_words_en, s.id, s.definition_zh, s.definition_en])
      }, symptoms);
      symptomReader();
    };
    const rerenderSymptoms = renderWhenWorkspaceOpens("symptom", updateSymptoms);
    document.addEventListener("acuting:content-mode", rerenderSymptoms);   // 畫過才隨語言重畫
  }

  // The Antigravity pattern big-card (modal + preview renderer) is kept: that
  // is what the 8/6 merge was trying to preserve.
  const condHost = el("conditionRecords");
  if (condHost) {
    const conds = (K.conditionCanon && K.conditionCanon.records) || [];
    const tdisRecords = (K.tdisRegistry && K.tdisRegistry.records) || [];
    // Deprecated patterns (retired duplicate-import records, D16) stay in
    // pattern_library.json (D6 forbids hard delete) but are not a canonical
    // Pattern card: excluded here from the rendered count, search results,
    // classification buckets and "Awaiting classification". Their Chinese/
    // English names remain resolvable via ENTITY_NAMES (line ~245) and the
    // comparison-table patternLabels (line ~1930), which still read the full,
    // unfiltered K.patternLibrary.records — so any historical reference to a
    // retired id still displays a name instead of a raw id; it is simply never
    // offered as something to browse or search into.
    const patternRecords = ((K.patternLibrary && K.patternLibrary.records) || [])
      .filter((p) => p.review_status !== "deprecated");
    const patternRecordById = new Map(patternRecords.map((pattern) => [pattern.id, pattern]));
    const conditionPatternLabel = (id, en) => {
      const pattern = patternRecordById.get(id);
      return pattern
        ? (en ? pattern.name_en || originalText(pattern.name_zh) : [pattern.name_zh, pattern.name_en].filter(Boolean).join(" / "))
        : id;
    };

    const cloudCounts = (K.cloudtcmRefMap && K.cloudtcmRefMap.counts) || {};
    const cloudNote = () => modeText(
      `雲端中醫 ${cloudCounts.source_entries || 0} 筆已融入：${cloudCounts.matched_to_canonical || 0} 筆的來源頁掛在上方對應的卡片上；${cloudCounts.symptom_seed_for_sym || 0} 筆其實是症狀，成為 sym.* 症狀軸的種子；${cloudCounts.disease_gap_for_cond || 0} 筆是尚未建卡的西醫病名。它不再有自己的分類。`,
      `CloudTCM's ${cloudCounts.source_entries || 0} entries are dissolved: ${cloudCounts.matched_to_canonical || 0} source pages now sit on the matching cards above; ${cloudCounts.symptom_seed_for_sym || 0} were symptoms and seeded the sym.* axis; ${cloudCounts.disease_gap_for_cond || 0} are biomedical conditions not yet carded. It no longer has a classification of its own.`
    );

    // Grouping vocabularies (D14 part 1 for each namespace).
    const condCategories = (K.conditionCategoryVocabulary && K.conditionCategoryVocabulary.categories) || [];
    const condCategoryById = new Map(condCategories.map((c) => [c.id, c]));
    const tdisTaxonomy = (K.tcmDiseaseTaxonomy && K.tcmDiseaseTaxonomy.categories) || [];
    const patternFamilies = (K.patternFamilyVocabulary && K.patternFamilyVocabulary.records) || [];
    const patternFamilyById = new Map(patternFamilies.map((family) => [family.id, family]));

    const firstNonEmptyList = (...candidates) => {
      for (const candidate of candidates) {
        const values = asList(candidate).filter((value) => value !== null && value !== undefined && String(value).trim());
        if (values.length) return values;
      }
      return [];
    };

    const patternFamilyLabel = (pattern, isEn) => {
      const familyId = pattern.pattern_family || pattern.pattern_category || "";
      const family = patternFamilyById.get(familyId);
      if (!family) return familyId;
      return isEn
        ? (family.name_en || family.name_zh || familyId)
        : (family.name_zh || family.name_en || familyId);
    };

    const patternEightPrincipleLabels = (pattern, isEn) => {
      const valueLabels = {
        interior: ["裏", "Interior"],
        exterior: ["表", "Exterior"],
        cold: ["寒", "Cold"],
        heat: ["熱", "Heat"],
        neutral: ["寒熱未定", "Cold/Heat undetermined"],
        deficiency: ["虛", "Deficiency"],
        excess: ["實", "Excess"],
        mixed: ["虛實夾雜", "Mixed Deficiency and Excess"],
        yin: ["陰", "Yin"],
        yang: ["陽", "Yang"]
      };
      const principles = pattern.eight_principles || {};
      /* 八綱的鍵名有**兩套**:110 筆用 cold_heat / deficiency_excess,
       * 17 筆用倒過來的 heat_cold / excess_deficiency。這一段只讀前者,
       * 於是那 17 張證型卡的寒熱與虛實兩軸整個消失 —— 腎陽虛的 meta 列
       * 只印「裏 · 陽」,病名裡的「虛」字在它自己的八綱標籤上不見了。
       * 兩套都讀;哪一套是正解是資料層的收斂題(已列待裁),但畫面上
       * 不該因為鍵名寫法不同就少兩軸。 */
      const axis = (...names) => {
        for (const n of names) if (principles[n]) return principles[n];
        return undefined;
      };
      return [
        axis("interior_exterior", "exterior_interior"),
        axis("cold_heat", "heat_cold"),
        axis("deficiency_excess", "excess_deficiency"),
        axis("yin_yang", "yang_yin")
      ].filter(Boolean).map((value) => {
        const labels = valueLabels[value];
        return labels ? labels[isEn ? 1 : 0] : value;
      });
    };

    const patternSourceReference = (source) => {
      const value = String(source || "").trim();
      if (!value) return "";
      if (/^https?:\/\//i.test(value)) {
        return `<a href="${esc(value)}" target="_blank" rel="noopener noreferrer">${esc(value)}</a>`;
      }
      return `<span>${esc(value)}</span>`;
    };

    const patternFieldSourceLabel = (field, isEn) => {
      const labels = {
        identity: ["身分", "Identity"],
        mechanism: ["病機", "Pathomechanism"],
        common_causes: ["常見病因", "Common causes"],
        progression: ["演變", "Progression"],
        key_signs: ["主症", "Key signs"],
        supporting_signs: ["兼症", "Supporting signs"],
        differentiation: ["鑑別", "Differentiation"],
        treatment_principle: ["治則", "Treatment principle"],
        tongue: ["舌象", "Tongue"],
        pulse: ["脈象", "Pulse"]
      };
      const pair = labels[field];
      return pair ? pair[isEn ? 1 : 0] : field.replaceAll("_", " ");
    };

    // CloudTCM keeps no classification of its own (Ting 2026-08-06). Its exact
    // source pages and diagrams attach to whichever canonical record they
    // describe. The 129 symptom entries seeded data/config/symptom_taxonomy.json
    // instead — they were never diseases, which is why only 20 of 190 matched a
    // disease record.
    const cloudRefs = (K.cloudtcmRefMap && K.cloudtcmRefMap.refs) || {};
    const cloudRefBlock = (recordId) => {
      const list = cloudRefs[recordId] || [];
      if (!list.length) return "";
      return `<div class="k-source-links k-condition-source-links">${list.map((r) => `
        <a href="${esc(r.source_url)}" target="_blank" rel="noopener noreferrer">
          <strong>${modeText("雲端中醫","CloudTCM")} · ${esc(originalText(r.name_zh))}</strong>
          <small>${esc(r.name_en_draft || "CloudTCM source page")}</small>
        </a>`).join("")}</div>`;
    };

    // A record with no red flags is NOT hidden. The old gate filtered the grid
    // to the records that had them, so the rest were invisible — search 眩暈 in
    // clinic, get nothing, conclude it does not exist. Labelling the gap is
    // honest; hiding it makes the gap itself invisible. Unflagged records sort
    // last inside their group and carry a warning badge.
    const hasRedFlags = (r) => asList(r.red_flags_zh).length > 0 || asList(r.red_flags_en).length > 0;
    const noFlagBadge = () => `<span class="k-pill k-pill-warn" title="${esc(modeText("尚未填入安全警訊","Red flags have not been entered"))}">⚠ ${esc(modeText("尚無安全警訊資料","Red flags not entered"))}</span>`;

    /* A+ Clinical Safety View (2026-08-09). Structured red-flag rows joined
       from the bundled registry at render time (D13). Membership and ORDER
       come from the runtime resolver's red_flag_record_ids — never re-scanned
       here. A row whose id does not resolve, or whose wording does not align
       with the runtime strings, renders as plain text: a warning can never
       disappear or gain invented metadata because a join failed. No
       provenance/status is shown at this layer — not_found is admin
       semantics, and a record without a tier simply has no badge. Tier labels
       come ONLY from the registry's tier_vocabulary (the en badge trims the
       vocabulary string at its own dash/paren; no second label dictionary). */
    const RF_BY_ID = new Map(((K.redFlagRegistry && K.redFlagRegistry.records) || []).map((r) => [r.id, r]));
    const RF_TIER_VOCAB = (K.redFlagRegistry && K.redFlagRegistry.tier_vocabulary) || {};
    const RF_TIER_CLASS = { emergency_referral: "is-tier-emergency", urgent_referral: "is-tier-urgent", routine_referral: "is-tier-routine" };
    /* red_flags_zh/_en 有**兩種形狀**,而這一區原本只認得字串:
     *   字串  1389 筆
     *   物件   519 筆 {finding, urgency_level, recommended_action, rationale, source}
     * 物件走到 esc() 就變成 "[object Object]" —— 508 張條件卡裡有 **137 張**
     * 的急症紅旗印的是那串字,而且標題還正確地數出「Red flags (3)」,
     * 等於告訴人「有三條」然後一條都讀不到。受影響的包括子宮外孕、
     * 子癲前症、異常子宮出血 —— 全庫風險最高的那幾張轉診卡。
     * (2026-09-01 實測確認;先前所有驗證器全綠,因為它們檢查資料不檢查畫面。)
     *
     * 物件形狀其實比字串形狀資訊更多,所以修法不是「把物件轉成字串就好」,
     * 而是把它多出來的東西用出來:finding → 建議動作 進正文,
     * urgency_level 進分級標籤,rationale/source 進 title(滑過去看得到)。 */
    const RF_URGENCY_LABEL = {
      emergency: { zh: "立即急診", en: "Emergency" },
      urgent: { zh: "緊急轉診", en: "Urgent" },
      same_day: { zh: "當日處理", en: "Same day" },
      routine: { zh: "常規轉診", en: "Routine" },
    };
    const RF_URGENCY_CLASS = {
      emergency: "is-tier-emergency", urgent: "is-tier-urgent",
      same_day: "is-tier-urgent", routine: "is-tier-routine",
    };
    const isRfObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
    const rfText = (v) => {
      if (!isRfObject(v)) return String(v || "");
      return [v.finding, v.recommended_action].filter(Boolean).join(" → ");
    };
    const rfTitle = (v) => (isRfObject(v)
      ? [v.rationale, v.source ? `${modeText("來源","Source")}: ${v.source}` : ""].filter(Boolean).join(" · ") : "");

    /* 病名卡有 113 條紅旗的 source 寫的是內部出處(「reused from data/pathology/… entity cond.x (rf.x.y)」)。
     * 檔案路徑與記錄 id 不是給讀卡的人看的:換成那張卡的病名,後面另寫的外部出處(NIDDK、MedlinePlus)照留。
     * 有路徑卻抓不到卡片 id:提示裡不印來源,紅旗文字照印。抓到 id 卻查不到病名:entityLabel 會美化 id ——
     * 今天引用到的 48 張卡都查得到,由 scripts/test-tdis-red-flag-render.js 守。 */
    const rfForReader = (v) => {
      const s = isRfObject(v) ? String(v.source || "") : "";
      if (!/\bdata\/[a-z_]+\//.test(s)) return v;
      const cards = [...new Set(s.match(/\b(?:cond|tdis)\.[a-z0-9_]+/g) || [])].map((id) => entityLabel(id)).join(modeText("、", ", "));
      const original = (s.match(/(?:original evidence |\/ (?=MedlinePlus))(.+)$/) || [])[1];
      return { ...v, source: [cards && modeText(`沿用卡片「${cards}」的紅旗`, `carried over from the card: ${cards}`), original].filter(Boolean).join(" · ") };
    };

    /* 紅旗的來源欄自己寫著還沒查證(「… flag for Ting to source-check」)的,清單開頭要講 ——
     * 不然沒查證的紅旗跟查證過的看起來一樣可信。病症卡、病名卡都走這裡。只看這張卡的 field_sources,
     * 不列名單:來源補成正式出處,這一行就自己消失。
     * 有一行開頭就列出可以核對的出處(課件檔、「單位: 篇名」、PMC/NBK 編號)、待查的只是另外補上的一般醫學知識
     * (established … knowledge)的,寫「部分」。「Searched / Checked curriculum/ …」是找過、沒找到,不算出處。
     * 認不出來的一律當整份沒查證。 */
    const rfSourceNote = (r) => {
      const note = Object.entries(r.field_sources || {}).filter(([k]) => /^red_flags/.test(k)).flatMap(([, v]) => asList(v)).join("\n");
      if (!/source-check\b/i.test(note)) return "";
      const partial = /\bestablished\b/i.test(note) && note.split("\n").some((s) =>
        !/^(?:searched|checked)\b/i.test(s) && /^(?:curriculum\/\S|[^:—;(]+: \S|[^—;(]*\b(?:PMC|NBK)\d)/.test(s));
      return `<p><span class="k-pill-warn">${esc(partial
        ? modeText("部分紅旗來源尚未查證", "Some red flag sources not yet verified")
        : modeText("紅旗來源尚未查證", "Red flag source not yet verified"))}</span></p>`;
    };

    /* 單一條紅旗:登記檔(red_flag_registry)記著找過官方來源、沒找到(not_found、evidence 是空的),這一條後面要講。
     * 後來在白名單以外找到出處的(non_whitelist_evidence)不標。卡片來源欄列了學會文件的也照標:
     * 2026-12-23 逐份打開核對過,那些文件沒有把這一條寫完整(Ting 核准)。
     * 只在登記檔那一條跟卡片這一條對得上(aligned)時才用 —— 對不上就不印,紅旗文字照印。 */
    const rfNoSource = (f) => f.provenance_status === "not_found" && !asList(f.evidence).length && !asList(f.non_whitelist_evidence).length;

    const redFlagRows = (c) => {
      const zh = asList(c.red_flags_zh).map(rfForReader), en = asList(c.red_flags_en).map(rfForReader), ids = asList(c.red_flag_record_ids);
      const n = Math.max(zh.length, en.length);
      if (!n) return "";
      const rows = [];
      for (let i = 0; i < n; i++) {
        const zhText = rfText(zh[i]), enText = rfText(en[i]);
        const text = modeText(zhText || enText, enText || zhText);
        const f = RF_BY_ID.get(ids[i]);
        // 物件永遠不會等於 registry 的 trigger 字串,所以 aligned 自然為 false ——
        // 那是對的:沒有對齊就不該掛 registry 的分級。
        const aligned = f && (f.trigger_zh === zh[i] || (en[i] && f.trigger_en === en[i]));
        // registry 沒對上時,用紅旗自己帶的 urgency_level(物件形狀才有)。這一欄有兩套詞彙(待裁 C4):
        // 病症卡寫 urgent,病名卡有 10 條寫 registry 的 urgent_referral / routine_referral —— 兩套都認,
        // 不然分級標籤會靜靜消失。兩套都查不到:不印標籤,紅旗文字照印。
        const u = isRfObject(zh[i]) ? zh[i].urgency_level : (isRfObject(en[i]) ? en[i].urgency_level : null);
        const tier = aligned && f.tier ? f.tier : u;
        const v = RF_TIER_VOCAB[tier] || null;
        const badge = v
          ? `<span class="k-red-flag-tier ${RF_TIER_CLASS[tier] || ""}">${esc(modeText(v.zh, String(v.en || "").split(/[—(]/)[0].trim()))}</span>`
          : (u && RF_URGENCY_LABEL[u]
            ? `<span class="k-red-flag-tier ${RF_URGENCY_CLASS[u] || ""}">${esc(modeText(RF_URGENCY_LABEL[u].zh, RF_URGENCY_LABEL[u].en))}</span>`
            : "");
        const why = isEnglishMode() ? rfTitle(en[i]) || rfTitle(zh[i]) : rfTitle(zh[i]) || rfTitle(en[i]);
        const missing = isEnglishMode() && !enText && zhText;
        const warningText = missing ? `<strong lang="en">English safety translation unavailable. Review the original. Original text: Chinese.</strong> <span lang="zh-Hant">${esc(zhText)}</span>`
          : esc(text) + (!isEnglishMode() && zhText && enText && zhText !== enText ? `<span class="kp-en" lang="en">${esc(enText)}</span>` : "");
        rows.push(`<li class="k-red-flag-item">${badge}<span class="k-red-flag-text"${why ? ` title="${esc(why)}"` : ""}>⚠ ${warningText}${aligned && rfNoSource(f) ? ` <span class="k-pill-warn">${esc(modeText("查無官方出處", "No official source found"))}</span>` : ""}</span></li>`);
      }
      return `<details class="k-condition-flags"><summary>${esc(modeText(`安全警訊 / Red flags (${n})`, `Red flags (${n})`))}</summary>${rfSourceNote(c)}<ul class="k-red-flag-list">${rows.join("")}</ul></details>`;
    };

    // `sources` (docs/CONDITION_CARD_TEMPLATE.md §3.4) is the canonical field —
    // a flat array of strings in one of three shapes: a bare URL, "Label: URL"
    // (or "Label — URL"), or a plain-text citation with no URL at all (e.g. an
    // NCBAHM outline anchor). `source_links` was never populated on any
    // condition record (dead read, always []) and is dropped here.
    const conditionSources = (record) => {
      const entries = asList(record.sources)
        .map((entry) => String(entry == null ? "" : entry).trim())
        .filter(Boolean);
      if (!entries.length) return "";
      const rendered = entries.map((entry) => {
        const match = entry.match(/https?:\/\/\S+/);
        if (!match) return `<span class="k-source-text">${esc(readerSource(entry))}</span>`;
        const url = match[0];
        const before = entry.slice(0, match.index).replace(/[:\-–—]\s*$/, "").trim();
        const after = entry.slice(match.index + url.length).trim();
        const label = readerSource([before, after].filter(Boolean).join(" ")) || url;
        return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
      }).join("");
      return `<div class="k-source-links k-condition-source-links">${rendered}</div>`;
    };

    window.addEventListener("hashchange", () => {
      const overlay=document.getElementById("patternDetailModalOverlay");
      if(overlay?.classList.contains("is-open") && overlay.dataset.originHash!==location.hash) overlay.classList.remove("is-open");
    });
    let patternLangMode = isEnglishMode() ? "en" : "zh";

    function openPatternBigCardModal(p, langMode = patternLangMode) {
      let modal = document.getElementById("patternDetailModalOverlay");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "patternDetailModalOverlay";
        modal.className = "k-modal-overlay";
        document.body.appendChild(modal);
      }

      if (!modal.contains(document.activeElement)) modal.returnFocus=document.activeElement;
      modal.dataset.originHash=location.hash;
      const isEn = langMode === "en";
      const manifests = isEn
        ? firstNonEmptyList(p.key_manifestations_en, p.key_signs_en, p.key_manifestations_zh, p.key_signs_zh)
        : firstNonEmptyList(p.key_manifestations_zh, p.key_signs_zh, p.key_manifestations_en, p.key_signs_en);

      const supportingSigns = isEn
        ? firstNonEmptyList(p.supporting_signs_en, p.supporting_signs_zh)
        : firstNonEmptyList(p.supporting_signs_zh, p.supporting_signs_en);

      const tongueText = isEn
        ? (p.tongue_preview?.en || p.tongue_en || p.tongue || p.tongue_zh || "—")
        : (p.tongue_preview?.zh || p.tongue_zh || p.tongue || p.tongue_en || "—");

      const pulseText = isEn
        ? (p.pulse_preview?.en || p.pulse_en || p.pulse || p.pulse_zh || "—")
        : (p.pulse_preview?.zh || p.pulse_zh || p.pulse || p.pulse_en || "—");

      const summaryText = isEn
        ? (p.short_summary_en || p.mechanism_en || p.short_summary_zh || p.mechanism_zh || "")
        : (p.short_summary_zh || p.mechanism_zh || p.short_summary_en || p.mechanism_en || "");

      const commonCausesText = isEn
        ? (p.common_causes_en || p.etiology_en || p.common_causes_zh || p.etiology_zh || "")
        : (p.common_causes_zh || p.etiology_zh || p.common_causes_en || p.etiology_en || "");

      const progressionText = isEn
        ? (p.progression_en || p.progression_zh || "")
        : (p.progression_zh || p.progression_en || "");

      const diffText = isEn
        ? (p.differentiation_preview_en || p.differentiation_preview_zh || "")
        : (p.differentiation_preview_zh || p.differentiation_preview_en || "");

      const principleText = isEn
        ? (p.treatment_principle_en || p.treatment_principle_zh || "")
        : (p.treatment_principle_zh || p.treatment_principle_en || "");

      // 標本與治療安全(P14 欄位契約 2026-12-21,PATTERN_CARD_TEMPLATE §4.7)
      const ROOT_BRANCH = { root: ["標本：本", "Root (ben)"], branch: ["標本：標", "Branch (biao)"], both: ["標本：標本兼見", "Root and branch"] };
      const treatmentSafety = [
        ["禁忌", "Contraindications", p.contraindications_zh, p.contraindications_en],
        ["慎用", "Cautions", p.cautions_zh, p.cautions_en],
        ["誤治後果", "If mistreated", p.mistreatment_consequence_zh, p.mistreatment_consequence_en],
      ].map(([zh, en, a, b]) => [isEn ? en : zh, (isEn ? firstNonEmptyList(b, a) : firstNonEmptyList(a, b)).map(usableText).filter(Boolean)]).filter(([, rows]) => rows.length);

      const formulas = firstNonEmptyList(p.primary_formula_ids, p.typical_formulas);
      const points = firstNonEmptyList(p.primary_acupoint_ids, p.typical_points);
      const conditions = firstNonEmptyList(p.related_biomedical_condition_ids);
      const aliases = isEn
        ? firstNonEmptyList(p.aliases_en, p.aliases_zh)
        : firstNonEmptyList(p.aliases_zh, p.aliases_en);
      const eightPrinciples = patternEightPrincipleLabels(p, isEn);
      const structuredDifferentials = asList(p.differential_patterns).filter((item) => item && item.pattern_id);
      const sourceList = firstNonEmptyList(p.sources, p.source_ids);
      const fieldSourceRows = Object.entries(p.field_sources || {})
        .map(([field, values]) => [field, asList(values).filter(Boolean)])
        .filter(([, values]) => values.length);

      modal.innerHTML = `
        <div class="k-big-card" role="dialog" aria-modal="true">
          <button type="button" class="k-big-card-close" id="patternModalCloseBtn" aria-label="Close">&times;</button>

          <!-- Big Card Top Bar & Language Switcher -->
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.8rem; border-bottom: 1px solid #e5dccb; padding-bottom: 0.6rem;">
            <div id="bigCardLangSwitcher" class="k-cloud-disease-categories" style="margin: 0;">
              <button type="button" class="${!isEn ? 'is-active' : ''}" data-modal-lang="zh">${isEn ? "Chinese card" : "🇹🇼 中文大卡"}</button>
              <button type="button" class="${isEn ? 'is-active' : ''}" data-modal-lang="en">🇺🇸 English Card</button>
            </div>
            ${/* 2026-08-28:這裡原本是手寫的一份 pill —— class 寫死 k-status-draft、
                  文字直接印 review_status 原值。結果證型大卡上 151 顆標籤印的是小寫
                  「draft」而不是「草稿 Draft」，而且不管實際狀態是什麼都套草稿的樣式。
                  手抄第二份就是這樣跟本尊分岔的(D13)。改回叫 statusPill()。 */""}
            ${statusPill(p.review_status || p.status)}
          </div>

          <div class="k-big-card-header">
            <h2 class="k-big-card-title" id="patternBigCardTitle">${isEn ? esc(p.name_en || originalText(p.name_zh)) : esc(p.name_zh)} <small>${isEn ? "" : esc(p.name_en)} ${p.pinyin ? `(${esc(p.pinyin)})` : ""}</small></h2>
            <p class="k-meta">ID: <code>${esc(p.id)}</code>${patternFamilyLabel(p, isEn) ? ` · ${esc(patternFamilyLabel(p, isEn))}` : ""}${ROOT_BRANCH[p.root_or_branch] ? ` · ${esc(ROOT_BRANCH[p.root_or_branch][isEn ? 1 : 0])}` : ""}${eightPrinciples.length ? ` · ${eightPrinciples.map(esc).join(" · ")}` : ""}</p>
            ${aliases.length ? `<p class="k-tags"><strong>${isEn ? "Aliases:" : "別名："}</strong> ${aliases.map((alias) => `<span class="k-tag">${esc(alias)}</span>`).join("")}</p>` : ""}
          </div>

          <!-- 1. 病因與病理機轉 -->
          <div class="k-big-card-section">
            <h3>${isEn ? "1. Etiology & Pathomechanism" : "1. 病因與病理機轉 Etiology & Pathomechanism"}</h3>
            ${summaryText ? `<p><strong>${isEn ? "[Pathomechanism]" : "【核心病機】"}</strong> ${esc(summaryText)}</p>` : ""}
            ${commonCausesText ? `<p><strong>${isEn ? "[Common Causes]" : "【常見病因】"}</strong> ${esc(commonCausesText)}</p>` : ""}
            ${progressionText ? `<p><strong>${isEn ? "[Progression]" : "【演變】"}</strong> ${esc(progressionText)}</p>` : ""}
          </div>

          <!-- 2. 系統化臨床表現 -->
          <div class="k-big-card-section">
            <h3>${isEn ? "2. Clinical Manifestations" : "2. 系統化臨床表現 Clinical Manifestations"}</h3>
            ${manifests.length ? `<p><strong>${isEn ? "【Key Signs & Symptoms】" : "【主症表現 Key Signs】"}</strong> ${manifests.map(m => esc(m)).join(" · ")}</p>` : ""}
            ${supportingSigns.length ? `<p><strong>${isEn ? "【Supporting Signs】" : "【兼症 Supporting Signs】"}</strong> ${supportingSigns.map(m => esc(m)).join(" · ")}</p>` : ""}
            <ul>
              <li><strong>${isEn ? "Tongue" : "舌象 Tongue"}：</strong> ${esc(tongueText)}</li>
              <li><strong>${isEn ? "Pulse" : "脈象 Pulse"}：</strong> ${esc(pulseText)}</li>
            </ul>
          </div>

          <!-- 3. 辨證要點與國考考點 -->
          ${(diffText || structuredDifferentials.length || principleText || p.exam_pearls_zh) ? `
            <div class="k-big-card-section">
              <h3>${isEn ? "3. Differential & Treatment Principles" : "3. 辨證要點與國考考點 Differential & Exam Pearls"}</h3>
              ${diffText ? `<p><strong>${isEn ? "[Differentiation]" : "【辨證要點】"}</strong> ${esc(diffText)}</p>` : ""}
              ${structuredDifferentials.length ? `<div class="k-pattern-differentials">
                ${structuredDifferentials.map((item) => {
                  const distinguishing = isEn
                    ? (item.distinguishing_en || item.distinguishing_zh || "")
                    : (item.distinguishing_zh || item.distinguishing_en || "");
                  const tongueDifference = isEn
                    ? (item.tongue_difference_en || item.tongue_difference_zh || "")
                    : (item.tongue_difference_zh || item.tongue_difference_en || "");
                  const pulseDifference = isEn
                    ? (item.pulse_difference_en || item.pulse_difference_zh || "")
                    : (item.pulse_difference_zh || item.pulse_difference_en || "");
                  return `<article class="k-condition-related">
                    <strong>${esc(conditionPatternLabel(item.pattern_id, isEn))}</strong>
                    ${distinguishing ? `<p>${esc(distinguishing)}</p>` : ""}
                    ${tongueDifference ? `<p><strong>${isEn ? "Tongue:" : "舌象："}</strong> ${esc(tongueDifference)}</p>` : ""}
                    ${pulseDifference ? `<p><strong>${isEn ? "Pulse:" : "脈象："}</strong> ${esc(pulseDifference)}</p>` : ""}
                    ${item.source ? `<small>${isEn ? "Source:" : "來源："} ${patternSourceReference(item.source)}</small>` : ""}
                  </article>`;
                }).join("")}
              </div>` : ""}
              ${principleText ? `<p><strong>${isEn ? "[Treatment Principle]" : "【治則治法】"}</strong> ${esc(principleText)}</p>` : ""}
              ${(!isEn && p.exam_pearls_zh) ? `<p><strong>💡 考點提示：</strong> ${esc(p.exam_pearls_zh)}</p>` : ""}
            </div>
          ` : ""}

          <!-- 4. 代表方藥與針灸處方 -->
          ${(formulas.length || points.length || conditions.length) ? `
            <div class="k-big-card-section">
              <h3>${isEn ? "4. Primary Treatment & Links" : "4. 代表方藥與針灸處方 Primary Treatment & Links"}</h3>
              ${formulas.length ? `<p><strong>💊 ${isEn ? "Primary Formulas:" : "代表方劑："}</strong> ${formulas.map(id => entityCardExists(id)
                  ? `<a href="#formulaSection" class="k-entity-chip" data-pattern-ref="formula" data-pattern-id="${esc(id)}">💊 ${esc(entityLabel(id))}</a>`
                  /* 卡不存在就不要給連結:那個 <a> 會關掉大卡、跳到方劑列表,而那張方在列表裡也找不到。 */
                  : `<span${unresolvedChipAttrs(id, "尚無方劑卡", "no formula card yet")}>💊 ${esc(entityLabel(id))} <small class="kv-missing">${modeText("未找到引用的方劑卡，不代換。 Formula card unavailable. No substitution.", "Formula card unavailable. No substitution.")}</small></span>`
                ).join(" ")}</p>` : ""}
              ${points.length ? `<p><strong>📌 ${isEn ? "Acupuncture Points:" : "針灸配穴："}</strong> ${points.map(code => `<a href="#point/${esc(code)}" class="k-entity-chip" onclick="document.getElementById('patternDetailModalOverlay').classList.remove('is-open')">📌 ${esc(code)}</a>`).join(" ")}</p>` : ""}
              ${/* 配穴理由(63 張證型卡有,先前完全沒上過畫面)。
                    卡片原本只列出穴位代碼 —— 讀的人看得到「取什麼」,看不到「為什麼」。
                    而國考問的是為什麼,診間要判斷的也是為什麼:
                    「氣海、關元培補元氣;足三里健運脾胃、後天化氣之源;脾俞助運化以資氣生。」
                    這一句比那串代碼有用得多,所以緊接在代碼下面,不另開區塊。 */ ""}
              ${(() => {
                const why = isEn ? (p.point_rationale_en || p.point_rationale_zh)
                                 : (p.point_rationale_zh || p.point_rationale_en);
                const t = usableText(why);
                return t ? `<p class="k-point-rationale"><strong>${isEn ? "Why these points:" : "配穴理由："}</strong> ${esc(t)}</p>` : "";
              })()}
              ${conditions.length ? `<p><strong>🏥 ${isEn ? "Biomedical Mapping:" : "西醫對應："}</strong> ${conditions.map(id => entityCardExists(id)
                  ? `<a href="#conditionGraph" class="k-tag" data-pattern-ref="condition" data-pattern-id="${esc(id)}">${esc(entityLabel(id))}</a>`
                  : `<span${unresolvedChipAttrs(id, "尚無病症卡", "no condition card yet")}>${esc(entityLabel(id))} ⚠</span>`
                ).join(" ")}</p>` : ""}
            </div>
          ` : ""}

          ${treatmentSafety.length ? `
            <div class="k-big-card-section" data-pattern-treatment-safety>
              <h3>${isEn ? "Treatment Safety" : "治療禁忌與誤治 Treatment Safety"}</h3>
              ${treatmentSafety.map(([label, rows]) => `<p><strong>${esc(label)}${isEn ? ":" : "："}</strong> ${rows.map(esc).join(isEn ? "; " : "；")}</p>`).join("")}
            </div>
          ` : ""}

          <!-- 5. 急症紅旗 (如有) -->
          ${p.red_flags_zh?.length ? `
            <div class="k-big-card-section">
              <h3>${isEn ? "5. Safety red flags" : "5. 急症紅旗 Safety Red Flags"}</h3>
              <div class="k-red-flag-box">
                ${/* 同一個兩種形狀的問題(見 redFlagRows 上方):證型卡目前沒有
                     物件形狀的紅旗,但兩邊用同一個資料欄位,哪天有了就會在這裡
                     印出 [object Object]。一行的事,現在就擋掉。 */ ""}
                <strong>🚨 ${isEn ? "Red flags · Original text: Chinese" : "急症紅旗："}</strong> ${p.red_flags_zh.map((v) => esc(v && typeof v === "object" ? [v.finding, v.recommended_action].filter(Boolean).join(" → ") : String(v || ""))).join(" · ")}
              </div>
            </div>
          ` : ""}

          <!-- 6. 出處標註：只顯示卡片實際保存的 provenance，不製造預設來源。 -->
          ${(sourceList.length || fieldSourceRows.length) ? `<div class="k-big-card-section">
            <h3>${isEn ? "6. Sources & Provenance" : "6. 資料來源 Sources & Provenance"}</h3>
            ${sourceList.length ? `<ul class="k-source-links">${sourceList.map((source) => `<li>${patternSourceReference(source)}</li>`).join("")}</ul>` : ""}
            ${fieldSourceRows.length ? `<details class="k-condition-flags">
              <summary>${isEn ? "Field-level provenance" : "逐欄來源"} (${fieldSourceRows.length})</summary>
              ${fieldSourceRows.map(([field, values]) => `<p><strong>${esc(patternFieldSourceLabel(field, isEn))}：</strong> ${values.map(patternSourceReference).join(" · ")}</p>`).join("")}
            </details>` : ""}
          </div>` : ""}
        </div>
      `;
      if (isEn) {
        for (const block of modal.querySelectorAll(".k-big-card-section p,.k-big-card-section li,.k-tags,.k-condition-related small")) {
          if (/[\u3400-\u9fff]/.test(block.textContent) && !block.textContent.includes("Original text: Chinese")) {
            const marker = document.createElement("small");
            marker.className = "pattern-source-language";
            marker.textContent = "Includes Chinese source text · ";
            block.prepend(marker);
          }
        }
      }
      modal.classList.add("is-open");
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "patternBigCardTitle");
      modal.tabIndex=-1;
      modal.focus({preventScroll:true});

      // Bind language switcher inside Big Card Modal
      document.getElementById("bigCardLangSwitcher")?.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-modal-lang]");
        if (!btn) return;
        const newLang = btn.dataset.modalLang;
        openPatternBigCardModal(p, newLang);
      });

      const close = () => {
        modal.classList.remove("is-open");
        if (modal.dataset.originHash===location.hash && modal.returnFocus?.isConnected) modal.returnFocus.focus({preventScroll:true});
      };
      document.getElementById("patternModalCloseBtn").onclick=close;
      modal.onclick=e=>{
        const link=e.target.closest("[data-pattern-ref]");
        if(link) {
          e.preventDefault();
          const {patternRef:kind,patternId:id}=link.dataset;
          modal.classList.remove("is-open");
          if(kind==="formula") globalThis.ACUTING_KNOWLEDGE_API?.openDetail?.(kind,id);
          else if(kind==="condition") globalThis.ACUTING_KNOWLEDGE_API?.openConditionPreview?.(id);
        } else if(e.target===modal) close();
      };
      modal.onkeydown=e=>{
        if(e.key==="Escape"){e.preventDefault();e.stopPropagation();close();return;}
        if(e.key!=="Tab")return;
        const stops=[...modal.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')]
          .filter(n=>!n.disabled && n.tabIndex>=0 && n.getClientRects().length && !n.closest('[hidden],[inert]'));
        if(!stops.length){e.preventDefault();modal.focus({preventScroll:true});return;}
        const first=stops[0],last=stops[stops.length-1],active=document.activeElement;
        if(e.shiftKey && (active===first || active===modal)){
          e.preventDefault();last.focus();
        }else if(!e.shiftKey && (active===last || active===modal)){
          e.preventDefault();first.focus();
        }
      };

    }

    const renderPatternCard = (p, langMode = patternLangMode) => {
      const isEn = langMode === "en";
      const manifests = isEn
        ? firstNonEmptyList(p.key_manifestations_en, p.key_signs_en, p.key_manifestations_zh, p.key_signs_zh)
        : firstNonEmptyList(p.key_manifestations_zh, p.key_signs_zh, p.key_manifestations_en, p.key_signs_en);

      const tongueText = isEn
        ? (p.tongue_preview?.en || p.tongue_en || p.tongue || p.tongue_zh || "—")
        : (p.tongue_preview?.zh || p.tongue_zh || p.tongue || p.tongue_en || "—");

      const pulseText = isEn
        ? (p.pulse_preview?.en || p.pulse_en || p.pulse || p.pulse_zh || "—")
        : (p.pulse_preview?.zh || p.pulse_zh || p.pulse || p.pulse_en || "—");

      return `
        <article class="k-card k-pattern-card" data-record-id="${esc(p.id)}">
          <header>
            <strong>${isEn ? esc(p.name_en || originalText(p.name_zh)) : esc(p.name_zh)} <small>${isEn ? "" : esc(p.name_en)}</small></strong>
            ${/* 2026-08-28:這裡原本是手寫的一份 pill —— class 寫死 k-status-draft、
                  文字直接印 review_status 原值。結果證型大卡上 151 顆標籤印的是小寫
                  「draft」而不是「草稿 Draft」，而且不管實際狀態是什麼都套草稿的樣式。
                  手抄第二份就是這樣跟本尊分岔的(D13)。改回叫 statusPill()。 */""}
            ${statusPill(p.review_status || p.status)}
          </header>
          ${manifests.length ? `
            <div class="k-pattern-manifestations">
              <strong class="k-subhead">${isEn ? "Key Manifestations" : "核心症狀與辨徵 Key Manifestations"}</strong>
              <div class="k-tags">
                ${manifests.map((item) => `<span class="k-tag k-tag-manifestation">${esc(item)}</span>`).join("")}
              </div>
            </div>
          ` : ""}
          <div class="k-pattern-tp-grid">
            <div class="k-tp-item">
              <strong>${isEn ? "Tongue" : "舌象 Tongue"}</strong>
              <p>${esc(tongueText)}</p>
            </div>
            <div class="k-tp-item">
              <strong>${isEn ? "Pulse" : "脈象 Pulse"}</strong>
              <p>${esc(pulseText)}</p>
            </div>
          </div>
          ${asList(p.key_signs_ids).length ? `<p class="k-tags">${symptomChips(asList(p.key_signs_ids))}</p>` : ""}
          <div class="k-reading-action">
            <button type="button" class="k-entity-chip" data-open-big-pattern="${esc(p.id)}">
              ${isEn ? "Read pattern &rarr;" : "Read pattern · 閱讀證型 &rarr;"}
            </button>
          </div>
        </article>`;
    };

    // Preview card renderers — one shape per namespace, same shell.
    // 兩軸 maturity 的第二軸上畫面。`review_status` 回答「欄位補到哪」,
    // 這個回答「內容經人讀過沒有、讀出什麼」。兩者不同:92 張 full_detail 卡
    // 全部欄位齊備,其中 8 張帶未修復的安全缺陷(孕期卡的處方是樣板的合谷＋
    // 三陰交、自行停藥敘事等),在畫面上與乾淨的卡長得一模一樣。
    // 只標記不隱藏:內容已由 eyes-on 那幾輪搬走,留下的是「這張卡別當臨床依據」。
    const QUALITY_LABEL = {
      SAFETY_HOLD: ["⚠️ 安全暫扣 · 有未修復的安全缺陷,不可作為臨床依據", "SAFETY HOLD — unrepaired safety defect; not a clinical reference"],
      DEFECT: ["內容審查:發現缺陷,尚未修復", "Reviewed: defects found, not yet repaired"],
      MINOR: ["內容審查:有小問題", "Reviewed: minor issues"],
      CLEAN: ["內容審查:通過", "Reviewed: clean"],
    };
    const contentQualityBanner = (id) => {
      const overlay = (K.contentQuality && K.contentQuality.records) || {};
      const entry = overlay[id];
      if (!entry || !QUALITY_LABEL[entry.quality]) return "";
      // CLEAN/MINOR 不佔畫面 —— 讀的人要知道的是「哪張不能信」,不是每張都貼標籤。
      if (entry.quality === "CLEAN" || entry.quality === "MINOR") return "";
      const [zh, en] = QUALITY_LABEL[entry.quality];
      return `<p class="k-quality-banner k-quality-${esc(entry.quality.toLowerCase())}">${esc(modeText(zh, en))}${
        entry.evidence ? ` <small>${esc(readerSource(entry.evidence))}</small>` : ""
      }</p>`;
    };
    /* 條件卡的西醫欄位與針灸範圍(2026-08-12,A0c 條件層)。
     *
     * 這幾欄先前完全沒上過畫面:western_pathology(213)、western_context(190)、
     * acupuncture_scope(184)、risk_factors(183)、summary_en(190)。
     *
     * `acupuncture_scope` 是其中對診所最重要的一個,而且它不是自由文字而是結構:
     *   can_treat / precautions / co_management / evidence / source
     * 也就是「這個病針灸能做到哪裡、什麼情況不能碰、要跟哪一科共管」。
     * 上線前掃描抓到 4 筆 can_treat 與 precautions **內容對調**(肺栓塞、心肌梗塞、
     * TIA),已在資料層搬回原位 —— 把急症排除文字印在「可以治療」標題下,
     * 會讓臨床做出相反的決定。
     *
     * precautions 用警示樣式且排在 can_treat 前面:讀的人要先知道什麼不能碰。
     * 長段落(西醫病理/脈絡)收在 <details> 裡,免得把卡片撐爆 —— 但預設收合的是
     * 敘述性內容,安全相關的一律攤開。 */
    /* 標題的第二道判斷(2026-12-25 修 bug,Ting 核准):句子先講限制,標題就是限制。
     * canIsExclusion 只認得十幾個固定說法,「針灸無法治療或縮小動脈瘤」「不可用於急性產後出血」
     * 「疑似GCA屬於轉診」都漏掉,照樣印在「針灸可作為」底下(中文 108 張、英文 131 張)。
     * 比的是先後,不是有沒有否定字:「可作為輔助照護,不可取代藥物」先講用途,標題不變;
     * 「無進行性缺損者,可作為…」的「無」是條件,所以不認單獨的「無、非、未」。 */
    const SCOPE_LIMIT = /嚴禁|不(?:能|可|得|應|宜|建議|適[用合]|屬|以針|治療|作為|取代|具)|避免|無(?:法|證據|實證|直接|明確|任何|足夠|高品質|已建立|公認|適用|角色|矯正|治療)|沒有(?:直接|治療|效)|未查得|未找到|並非|非(?:本病主要|針灸)|屬於轉診|可能傷及|\b(?:cannot|(?:do|does) not|not(?! a reason)|no(?! treatment)|none|never|avoid|insufficient|is a referral|(?:can|may) (?:injure|puncture))\b/i;
    const SCOPE_ROLE = /(?:^|[^不])可(?!能傷及|逆|疑)|輔助|支持|偶用於|改善眼位|\badjunct|\bsupport|\b(?:may|can|could) (?!not\b|injure|puncture)|\bhelp(?:s|ing)?\b|\b(?:commonly|occasionally|often) used\b|\breport some\b/i;
    const opensWithLimit = (t) => {
      const limit = t.search(SCOPE_LIMIT), role = t.search(SCOPE_ROLE);
      return limit >= 0 && (role < 0 || limit < role);
    };
    const scopeBlock = (c) => {
      const s = (contentMode === "english" ? c.acupuncture_scope_en : c.acupuncture_scope_zh)
        || c.acupuncture_scope_zh || c.acupuncture_scope_en;
      if (!s || typeof s !== "object") return "";
      const row = (label, val, cls) => usableText(val)
        ? `<p class="${cls}"><strong>${esc(label)}</strong> ${esc(usableText(val))}</p>` : "";
      /* can_treat 不一定是「可以做什麼」。全庫有一批卡(闌尾炎、腸阻塞、馬尾症候群、
       * 子宮外孕、急性 PE…)在這一欄寫的是「不適用」「不屬針灸處置範圍」——
       * 那是正確的寫法。但固定印「針灸可作為」當標題,就會變成
       * 「針灸可作為:疑似急性PE不屬於常規針灸處置範圍」,標題與內容互相打架,
       * 而打架的方向剛好是危險的那一邊。標題跟著內容走,不要假設欄位語氣。 */
      const canText = usableText(s.can_treat);
      const canIsExclusion = /不適用|不屬|不得|絕不應|不應以|須立即|not applicable|outside (routine|the scope)|should never|is an emergency|requires emergency/i.test(canText);
      const canIsLimit = canIsExclusion || opensWithLimit(canText);
      // 這類句子後半常接「至多可輔助…」,英文印 Out of scope 會變成另一種相反,所以分開。
      const limitEn = canIsExclusion ? "⚠️ Out of scope" : "⚠️ Acupuncture scope limits";
      const body = [
        row(modeText("⚠️ 不可單獨處理 / 注意", "⚠️ Precautions"), s.precautions, "k-scope-precaution"),
        row(canIsLimit ? modeText("⚠️ 針灸範圍限制", limitEn)
                       : modeText("針灸可作為", "Acupuncture may serve as"),
            s.can_treat, canIsLimit ? "k-scope-precaution" : "k-scope-can"),
        row(modeText("共同照護", "Co-management"), s.co_management, "k-scope-co"),
      ].join("");
      if (!body) return "";
      /* note 先前沒有被讀 —— 而它正是放證據等級與出處的地方。
       * 我自己差點重蹈覆轍:把 Cochrane 的引用與「HG 專屬證據不足」寫進 note,
       * 寫完才發現畫面不讀這個欄位,等於寫進一個看不見的抽屜。 */
      const note = usableText(s.note);
      /* 沒有來源也要說出來(2026-12-24 Ting 核准):以前空著就整行不印,讀的人分不出「沒查過」和「漏印」。 */
      return `<div class="k-condition-scope"><strong>${esc(modeText("針灸範圍 Scope", "Acupuncture scope"))}</strong>
        ${body}
        ${note ? `<p class="k-scope-note">${esc(note)}</p>` : ""}
        <small class="k-scope-source">${esc(modeText("來源:", "Source: "))}${esc(usableText(s.source) ? readerSource(usableText(s.source)) : modeText("未載明", "not recorded"))}</small></div>`;
    };

    const riskBlock = (c) => {
      const list = (contentMode === "english" ? c.risk_factors_en : c.risk_factors_zh) || c.risk_factors_zh || [];
      if (!Array.isArray(list) || !list.length) return "";
      const items = list.filter((x) => x && x.factor).map((x) => {
        const dir = x.direction === "decreases" ? "↓" : "↑";
        const mod = x.modifiable === true ? modeText("可介入", "modifiable") : x.modifiable === false ? modeText("不可改變", "fixed") : "";
        return `<li>${esc(dir)} ${esc(originalText(x.factor))}${mod ? ` <small>(${esc(mod)})</small>` : ""}</li>`;
      });
      if (!items.length) return "";
      return `<details class="k-condition-related"><summary>${esc(modeText(`風險因子（${items.length}）`, `Risk factors (${items.length})`))}</summary><ul>${items.join("")}</ul></details>`;
    };

    /* 治療清單(2026-08-12)。146 張卡有 herb_formulas、131 張有 acupoint_protocols,
     * 先前都沒上過畫面。但這批的品質是兩極的:方劑數中位數是 3(策展過的),
     * 而 **60 張帶 20 方以上、最多 50 方** —— 那是匯入時整頁傾倒下來的清單,
     * 不是處方。心衰卡那 50 方裡就有含麻黃的半夏麻黃湯。
     *
     * 所以不是「顯示或不顯示」,是**分開處理**:
     *   < 20 筆 → 照常列出(策展過的規模)
     *   ≥ 20 筆 → 只給數量與一句實話,不列清單。列出 50 個方名會讀成處方建議,
     *             而它不是;把它藏起來又等於假裝資料不存在。
     * 門檻 20 是實測出來的分界(中位數 3 vs 傾倒 20–50),不是憑感覺選的。 */
    const DUMP_THRESHOLD = 20;

    /* acupoint_protocol_evidence(2026-08-14,模板 §3 / 驗證器 C14)。
     *
     * 20 筆以下的穴位清單原本就是一排裸標籤,沒有任何附註 —— 也就是說
     * 「某一個試驗的固定方案、certainty not_graded、指引說證據不足」
     * 與「這個病的標準處方」在畫面上長得一模一樣。B3 的 PTSD 就是這樣:
     * 13 個穴全部來自一個 combat-PTSD sham RCT,而 VA/DoD 2023 明講證據不足。
     *
     * 所以有穴位就必須先印出它的等級。這一段是那個欄位存在的唯一理由。
     * 沒有穴位但查過的卡也要印 —— 「查過、結論是不建處方」與「沒人查過」
     * 必須分得出來。 */
    const PROTOCOL_STATUS_LABEL = {
      supported: ["證據支持", "Supported", "#065f46", "#d1fae5"],
      limited: ["證據有限", "Limited evidence", "#92400e", "#fef3c7"],
      symptom_only: ["僅症狀輔助", "Symptom relief only", "#92400e", "#fef3c7"],
      adjunct_only: ["僅支持輔助既有治療", "Adjunct to existing care only", "#92400e", "#fef3c7"],
      postoperative_only: ["僅術後證據", "Postoperative evidence only", "#92400e", "#fef3c7"],
      not_supported: ["現有證據不支持", "Not supported", "#991b1b", "#fee2e2"],
      no_source: ["查無合格來源", "No qualifying source", "#991b1b", "#fee2e2"],
      /* unassessed 不是一個證據等級,是「沒有等級」。它必須跟查證過的狀態長得
         明顯不同 —— 用最重的配色,因為讀的人最可能誤把這種卡當成處方。 */
      unassessed: ["⚠ 來源未經評估 —— 不是處方建議", "⚠ Not assessed — not a prescription", "#7c2d12", "#ffedd5"],
    };
    /* 批次專屬的安全清單。加新批次時在這裡加一列,不要讓它只存在資料裡。 */
    const SAFETY_LISTS = [
      /* 前兩條是 2026-08-21 補的。它們原本被落庫腳本整個丟掉(93 條),
         修好之後如果不畫出來,就只是把暗欄位從交付檔搬進資料庫而已。
         卡片自己的 red_flags_zh 另有區塊;這裡是**本次查證新收集、帶出處**的那些。 */
      ["condition_specific_cautions_zh", "本病專屬注意事項（查證來源）", "Condition-specific cautions (sourced)"],
      ["referral_red_flags_zh", "轉診與急症門檻（查證來源）", "Referral and emergency thresholds (sourced)"],
      ["sensory_loss_safety_zh", "感覺缺失時的針刺／施灸安全", "Needling and heat safety with sensory loss"],
      ["local_needling_contraindications_zh", "患部局部施術禁忌", "Local needling contraindications"],
    ];
    /* 資料裡的 **重點** 印成粗體,不印星號。只吃已經 esc() 過的字。 */
    const boldMarks = (escaped) => { return escaped.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>"); };
    const protocolEvidenceBlock = (c) => {
      const ev = c && c.acupoint_protocol_evidence;
      if (!ev || !ev.protocol_status) return "";
      const L = PROTOCOL_STATUS_LABEL[ev.protocol_status];
      if (!L) return "";
      const [zh, en, fg, bg] = L;
      const sourceLine = value => /[\u3400-\u9fff]/.test(value) ? modeText(value, "Original text: Chinese · " + value) : value;
      const noteZh = usableText(ev.evidence_note_zh), noteEn = usableText(ev.evidence_note_en);
      const note = contentMode === "english" && noteEn ? "" : noteZh;      // 英文模式有譯文就不再印中文
      const rationale = contentMode === "english"
        ? (usableText(ev.point_rationale_en) || usableText(ev.point_rationale_zh))
        : usableText(ev.point_rationale_zh);
      const srcs = Array.isArray(ev.sources) ? ev.sources : [];
      const conflict = ev.scope_conflict_note;
      return `<div class="k-protocol-evidence" style="background:${bg};color:${fg};padding:8px 12px;border-radius:6px;margin:6px 0;font-size:0.92em;">
        <strong>${esc(modeText(zh, en))}</strong>
        ${rationale ? `<p style="margin:4px 0 0;">${esc(sourceLine(rationale))}</p>` : ""}
        ${note ? `<p style="margin:4px 0 0;">${boldMarks(esc(sourceLine(note)))}</p>` : ""}
        ${noteEn && noteEn !== note ? `<p lang="en" style="margin:4px 0 0;">${boldMarks(esc(sourceLine(noteEn)))}</p>` : ""}
        ${conflict ? `<p style="margin:4px 0 0;"><strong>${esc(modeText("與現有卡片說法衝突", "Conflicts with the existing card"))}：</strong>${esc(
            sourceLine([conflict.existing_says, conflict.source_says].filter(Boolean).join(" ／ ")))}</p>` : ""}
        ${/* 批次專屬的安全欄位。B5 的感覺缺失施灸安全、B8 的患部局部針刺禁忌 ——
              收集它們的整個理由就是要讓施術者看到,存進資料卻不畫出來等於沒收集。 */ ""}
        ${SAFETY_LISTS.map(([field, zh, en]) => {
          const zhRows = Array.isArray(ev[field]) ? ev[field] : [];
          if (!zhRows.length) return "";
          /* 英文模式:英文清單要跟中文逐行對得上、每行都有字才用;少一行就整份印中文原文,不讓警告少一條。 */
          const enRows = ev[field.replace(/_zh$/, "_en")];
          const filled = (x) => usableText(typeof x === "string" ? x : x && x.text);
          const rows = contentMode === "english" && Array.isArray(enRows) && enRows.length === zhRows.length && enRows.every(filled) ? enRows : zhRows;
          return `<div style="margin:6px 0 0;padding:6px 10px;background:rgba(0,0,0,.05);border-radius:5px;">
            <strong>${esc(modeText(zh, en))}</strong>
            <ul style="margin:4px 0 0;padding-left:1.1em;">${rows.map((x) =>
              `<li>${esc(sourceLine(typeof x === "string" ? x : (x.text || "")))}</li>`).join("")}</ul>
          </div>`;
        }).join("")}
        ${srcs.length ? `<p class="k-meta" style="margin:6px 0 0;">${esc(modeText("來源", "Sources"))}（${srcs.length}）：${
            srcs.map((s) => esc([s.citation, s.pmid_or_doi].filter(Boolean).join(" · ").slice(0, 120))).join("<br>")}</p>` : ""}
      </div>`;
    };

    /* 英文模式的穴位標籤:卡上只存中文名+代號,拼音由穴位庫查。
     * 代號與穴名都對得上才用;對不上就回空字串,由呼叫端照印原文,不猜。
     * 八髎是四穴合稱、阿是穴沒有代號,穴位庫都沒有單獨一筆,所以寫在這裡。 */
    let tagPinyinByCode = null;
    const pointTagPinyin = (p) => {
      if (p.name_zh === "八髎" && p.code === "BL31,32,33,34") return "Baliao";
      if (p.name_zh === "阿是穴" && p.code === "ASHI") return "Ashi";
      if (!tagPinyinByCode) {
        tagPinyinByCode = new Map([...(window.ACUTING_APP_DATA?.extraPoints || []), ...(window.ACUTING_POINTS_361 || [])]
          .map((r) => [r.code, r]));
      }
      const hit = tagPinyinByCode.get(p.code);
      const names = String(hit?.chinese || hit?.nameZh || "").split(/[（）()]/).map((n) => n.trim()).filter(Boolean);
      return hit && names.includes(p.name_zh) && !/[\u3400-\u9fff]/.test(hit.pinyin || "") ? hit.pinyin || "" : "";
    };

    const treatmentBlock = (c) => {
      const formulas = Array.isArray(c.herb_formulas) ? c.herb_formulas : [];
      const points = Array.isArray(c.acupoint_protocols) ? c.acupoint_protocols : [];
      /* 沒有穴位也可能查過。5 張 B3 卡的結論就是「查過,不建處方」——
         那與「沒人查過」必須分得出來,所以證據區塊要照印。 */
      if (!formulas.length && !points.length) return protocolEvidenceBlock(c);
      const dumpNote = (n, whatZh, whatEn) =>
        `<p class="k-meta">${esc(modeText(
          `${whatZh} ${n} 筆 —— 這是來源網站整頁匯入的清單,不是本卡的處方建議,未經辨證篩選,因此不逐筆列出。`,
          `${whatEn}: ${n} entries — a whole-page import from the source site, not this card's prescription and not filtered by pattern, so they are not listed.`))}</p>`;
      const fBlock = !formulas.length ? ""
        : formulas.length >= DUMP_THRESHOLD ? dumpNote(formulas.length, "匯入方劑", "Imported formulas")
        : `<p><strong>${esc(modeText("方劑", "Formulas"))}</strong> ${formulas.map((f) =>
            `<span class="k-tag">${esc(typeof f === "string" ? originalText(f) : displayLabel(f.name_zh, f.name_en))}</span>`).join("")}</p>`;
      /* F-07 的共用樣板:足三里＋合谷＋三陰交＋中脘。全庫還有 67 張卡帶著它,
       * 而且都在 20 筆門檻以下,所以會照常列出 —— 讀的人會以為月經過多、閉經、
       * 骨盆腔發炎與經前不悅症共用同一組穴,那是假的。它是匯入時的預設值,
       * 不是任何一個病的處方。逐張重建需要逐病找來源,不是顯示層能解決的;
       * 顯示層能做的是**不要讓它假裝成處方**。 */
      const pointKey = points.map((p) => (typeof p === "string" ? p : `${p.name_zh || ""}${p.code || ""}`)).join("|");
      const isSharedTemplate = points.length <= 5
        && /足三里/.test(pointKey) && /合谷/.test(pointKey) && /三陰交/.test(pointKey) && /中脘/.test(pointKey);
      const pBlock = !points.length ? ""
        : points.length >= DUMP_THRESHOLD ? dumpNote(points.length, "匯入穴位", "Imported points")
        : isSharedTemplate ? `<p class="k-meta">${esc(modeText(
            "穴位欄目前是匯入時的共用預設組(足三里／合谷／三陰交／中脘),全庫 67 張卡相同 —— 不是本病專屬處方,不可照用。",
            "The point field currently holds the shared import default (ST36/LI4/SP6/CV12), identical on 67 cards — not a protocol for this condition."))}</p>`
        : `${protocolEvidenceBlock(c)}<p><strong>${esc(modeText("穴位", "Points"))}</strong> ${points.map((p) => {
            const code = typeof p === "string" ? p : (p.code || "");
            const pinyin = isEnglishMode() && typeof p !== "string" ? pointTagPinyin(p) : "";
            if (pinyin) return `<span class="k-tag">${esc(code === "ASHI" ? pinyin : `${pinyin} ${code}`)}</span>`;
            const name = typeof p === "string" ? "" : displayLabel(p.name_zh, p.name_en);
            return `<span class="k-tag">${esc([name, originalText(code)].filter(Boolean).join(" "))}</span>`;
          }).join("")}</p>`;
      if (!fBlock && !pBlock) return "";
      return `<div class="k-condition-related"><strong>${esc(modeText("記錄的治療內容", "Recorded treatment content"))}</strong>${fBlock}${pBlock}</div>`;
    };

    /* 「這一欄是空的」有兩種意思:沒人填過,或是**填過但內容不安全,已被移出**。
     * 兩者的臨床後果相反,而畫面上長得一模一樣 —— 與肝素卡「已查證沒有黑框警告」
     * 同一個道理。全庫 129 張卡有 import_artifacts 搬移紀錄,其中 57 張該欄位
     * 現在是空的:例如胎位不正卡的處方(原本是樣板的合谷＋三陰交,孕期禁忌組合)、
     * PCOS 的病因(3,500 字會員自行停藥敘事)。
     * 讀的人有權知道那個空白是清理的結果,不是還沒做。 */
    const removedBlock = (c) => {
      /* import_artifacts 在資料裡有兩種形狀:
       *   {field, text, reason, archived_at}        ← 範本 §3.5.5 寫的
       *   {original_field, text, reason, moved_at}  ← 較早的批次
       * 只讀 field 會漏掉後者 —— 而胎位不正卡正是後者,也就是這個提示最該出現的
       * 那一張(它的處方欄被清空,原本是孕期禁忌的合谷＋三陰交組合)。
       * 兩種都讀,並在下面把形狀不一致回報給 Ting。
     *
     * 2026-08-24 修正:field 有時是點狀路徑(如 "acupuncture_scope_zh.note",
     * 20 張卡都是這個名字),但 c[fieldOf(a)] 是平面查找,永遠讀不到巢狀物件
     * 裡的值 —— 等於這 20 張卡不管 note 欄位實際有沒有內容都會被判定成
     * 「空」。查過 cond.menorrhagia 的樣本:note 欄位其實有完整的證據說明,
     * 不是空的,是這支函式沒查對地方。改用 getPath 逐層解析點狀路徑。 */
      const fieldOf = (a) => (a && (a.field || a.original_field)) || "";
      const getPath = (obj, keyPath) => keyPath.split(".").reduce(
        (o, k) => (o && typeof o === "object" ? o[k] : undefined), obj
      );
      const arts = (c.import_artifacts || []).filter((a) => fieldOf(a) && !String(getPath(c, fieldOf(a)) || "").trim());
      if (!arts.length) return "";
      const LABEL = {
        western_pathology_zh: "西醫病理", western_pathology_en: "西醫病理(英)",
        etiology_zh: "病因", etiology_en: "病因(英)",
        acupoint_protocols: "針灸處方", herb_formulas: "方劑", aliases_zh: "別名",
        /* 2026-12-16:Package 05 把 69 張卡共用的「氣血不和證／臟腑虛弱證」樣板封存,
         * 這是 tcm_patterns 第一次出現在封存紀錄裡。沒有這一行,下面的
         * `LABEL[...] || fieldOf(a)` 會把欄位名 tcm_patterns 原樣印在 69 張卡上。 */
        tcm_patterns: "辨證分型",
        classical_references_zh: "古籍引文", classical_references_en: "古籍引文(英)",
        "acupuncture_scope_zh.note": "針灸範圍備註", "acupuncture_scope_en.note": "針灸範圍備註(英)",
      };
      const rows = arts.map((a) => {
        const name = LABEL[fieldOf(a)] || fieldOf(a);
        const why = usableText(contentMode === "english" ? (a.reason_en || a.reason) : a.reason);
        return `<li><strong>${esc(name)}</strong>${why ? `<br><small>${esc(why)}</small>` : ""}</li>`;
      }).join("");
      return `<details class="k-removed-note"><summary>${esc(modeText(
        `⚠️ 這張卡有 ${arts.length} 個欄位是空的,因為原本的內容被移出了（不是尚未填寫）`,
        `⚠️ ${arts.length} field(s) on this card are empty because their content was removed, not because nobody filled them in`))}</summary><ul>${rows}</ul></details>`;
    };

    const longTextBlock = (c, labelZh, labelEn, zhKey, enKey) => {
      const text = usableText(contentMode === "english" ? (c[enKey] || c[zhKey]) : (c[zhKey] || c[enKey]));
      if (!text) return "";
      return `<details class="k-condition-related"><summary>${esc(modeText(labelZh, labelEn))}</summary><p>${boldMarks(esc(originalText(text))).replace(/\n/g, "<br>")}</p></details>`;
    };

    /* 名稱歷史(D38 第 8 點):病名會改(PCOS → PMOS,Lancet 2026-05-12),代碼不改。
       正本是 name_history;每一列都畫出狀態、日期與出處連結。沒有出處的列照畫,但標「⊘ 沒有來源」——
       不靜默丟掉(validate-name-history.js 本來就不准沒來源的列進庫,這裡是第二道)。 */
    const sourceLabel = (url) => {
      const m = String(url || "").match(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d+)/);
      if (m) return `PubMed ${m[1]}`;
      try { return new URL(url).hostname.replace(/^www\./, ""); } catch (_) { return ""; }
    };
    const sourceAnchor = (url) => (/^https?:\/\//.test(String(url || ""))
      ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(sourceLabel(url))} ↗</a>`
      : `<span class="k-muted">${esc(modeText("⊘ 沒有來源", "⊘ no source"))}</span>`);
    const nameHistoryBlock = (c) => {
      const rows = asList(c.name_history).filter((h) => h && h.name_en);
      if (!rows.length) return "";
      const li = rows.map((h) => {
        const when = h.status === "preferred"
          ? modeText(`現行共識名稱${h.from ? `(${h.from} 起)` : ""}`, `Current consensus name${h.from ? ` (since ${h.from})` : ""}`)
          : modeText(`舊稱${h.until ? `(至 ${h.until})` : ""}`, `Former name${h.until ? ` (until ${h.until})` : ""}`);
        const extra = asList(h.corroborating_sources).map(sourceAnchor).join(" · ");
        const zh = h.name_zh ? ` ${h.name_zh}` : "";
        return `<li><strong>${esc(when)}</strong>:${esc(h.name_en)}${esc(zh)} · ${sourceAnchor(h.source)}${extra ? ` · ${extra}` : ""}</li>`;
      }).join("");
      return `<div class="k-name-history"><p class="k-meta">${esc(modeText("名稱歷史", "Name history"))}</p><ul>${li}</ul></div>`;
    };

    const renderConditions = (list) => list.map((c) => {
      const relatedSymptoms = asList(c.related_tcm_symptoms).map((item) =>
        tag(displayLabel(item.name_zh,item.name_en))
      ).join("");
      const symptomIds = asList(c.sign_symptom_ids);
      /* aliases_en 在 bundle 裡併進了 name_history 的名字(build-data.js,為了搜尋)。那些名字由下面的
         「名稱歷史」區塊帶日期與出處畫出來,這裡不再當別名 chip 重複印一次;只濾掉完全相同的字串。 */
      const historyNames = new Set(asList(c.name_history).map((h) => h && h.name_en).filter(Boolean));
      const aliases = [...asList(c.aliases_zh), ...asList(c.aliases_en).filter((a) => !historyNames.has(a))];
      const flags = asList(c.red_flags_zh);
      return `
        <article class="k-card k-condition-card" data-record-id="${esc(c.id)}">
          <header><strong>${esc(displayLabel(c.name_zh,c.name_en))}</strong>${statusPill(c.review_status)}${hasRedFlags(c) ? "" : noFlagBadge()}</header>
          ${contentQualityBanner(c.id)}
          ${redFlagRows(c)}
          ${scopeBlock(c)}
          ${/* summary_en 有 190 張卡帶值,先前一次都沒被讀過 —— 英文模式的讀者
                在摘要這一行看到的是中文。這是本輪補的最後一個、也是最大的一個
                英文缺口。 */ ""}
          ${(() => {
            // 不用症狀區塊那個 pickLang:它是別的 if 區塊裡的 const,在這裡
            // 不在作用域(和 conditionPatternLabel 同一個坑)。就地判斷。
            const s = usableText(contentMode === "english"
              ? (c.summary_en || c.summary_zh)
              : (c.summary_zh || c.summary_en));
            return s ? `<p>${esc(displayLabel(usableText(c.summary_zh),usableText(c.summary_en)))}</p>` : "";
          })()}
          ${symptomIds.length ? `<div class="k-condition-related"><strong>${modeText("症狀 Symptoms","Symptoms")}</strong><p class="k-tags">${symptomChips(symptomIds)}</p></div>` : ""}
          ${relatedSymptoms ? `<div class="k-condition-related"><strong>${modeText("相關中醫症狀 Related TCM symptoms","Related TCM symptoms")}</strong><p class="k-tags">${relatedSymptoms}</p><small>${modeText("相關概念，不代表一對一診斷對照。","Related concepts, without one-to-one diagnostic equivalence.")}</small></div>` : ""}
          ${asList(c.related_eastern_diseases).length ? `<p class="k-tags">${entityChips(c.related_eastern_diseases)}</p>` : ""}
${treatmentBlock(c)}
          ${riskBlock(c)}
          ${longTextBlock(c, "西醫病理 Western pathology", "Western pathology", "western_pathology_zh", "western_pathology_en")}
          ${longTextBlock(c, "西醫脈絡 Western context", "Western context", "western_context_zh", "western_context_en")}
          ${/* 古籍引文(40 張)。收合而不是攤開:單則可到 1900 字,而且是文言文,
                攤開會蓋掉卡片上其他所有東西。它是有出處的原文,不該因為長而不給。 */ ""}
          ${longTextBlock(c, "古籍引文 Classical references", "Classical references", "classical_references_zh", "classical_references_en")}
          ${removedBlock(c)}
          <details class="k-reading-support"><summary>${modeText("名稱、代碼與來源", "Names, identifiers and sources")}</summary>
            <p class="k-meta">${esc(c.id)} · ICD hint ${esc(c.icd_hint || "—")}</p>
            ${aliases.length ? `<p class="k-tags">${aliases.map(tag).join("")}</p>` : ""}${nameHistoryBlock(c)}
            ${conditionSources(c)}${cloudRefBlock(c.id)}
          </details>
        </article>`;
    }).join("");

    const renderTdis = (list) => list.map((t) => `
      <article class="k-card k-condition-card" data-record-id="${esc(t.id)}">
        <header><strong>${esc(displayLabel(t.name_zh,t.name_en))}</strong>${statusPill(t.review_status)}${hasRedFlags(t) ? "" : noFlagBadge()}</header>
        ${redFlagRows(t)}
        <p class="k-meta">${esc(t.id)}${t.pinyin ? ` · ${esc(t.pinyin)}` : ""}${t.classical_source ? ` · ${esc(originalText(t.classical_source))}` : ""}</p>
        ${t.definition_zh || t.definition_en ? `<p>${esc(displayLabel(t.definition_zh,t.definition_en))}</p>` : ""}
        ${asList(t.key_manifestation_ids).length ? `<p class="k-tags">${symptomChips(asList(t.key_manifestation_ids))}</p>` : ""}
        ${asList(t.related_patterns).length ? `<p class="k-tags">${entityChips(t.related_patterns)}</p>` : ""}${cloudRefBlock(t.id)}
      </article>`).join("");

    const renderPatterns = (list) => list.map((p) => renderPatternCard(p, patternLangMode)).join("");

    // Group renderer shared by all three namespaces: one <details> per bucket,
    // count in the summary, safety-incomplete records sorted last inside it.
    const renderGroups = (buckets, renderer) => buckets
      .filter((b) => b.items.length)
      .map((b) => `
        <details class="k-dx-group" open>
          <summary>${esc(displayLabel(b.label_zh,b.label_en))} <b>${b.items.length}</b>${b.gap ? ` <span class="k-dx-gap">⚠ ${b.gap}</span>` : ""}</summary>
          <div class="k-grid k-grid-wide">${renderer(b.items)}</div>
        </details>`).join("");

    const bySafetyThenName = (a, b) => (hasRedFlags(b) - hasRedFlags(a))
      || String(a.name_zh || "").localeCompare(String(b.name_zh || ""), "zh-Hant");

    const condBuckets = () => {
      const seen = new Set();
      const buckets = condCategories.map((cat) => {
        const items = conds.filter((c) => c.category === cat.id).sort(bySafetyThenName);
        items.forEach((c) => seen.add(c.id));
        const missing = items.filter((c) => !hasRedFlags(c)).length;
        return { label_zh: cat.name_zh || cat.id, label_en: cat.name_en || "", items, gap: missing ? modeText(`${missing} 缺安全警訊`,`${missing} missing red flags`) : "" };
      });
      const rest = conds.filter((c) => !seen.has(c.id)).sort(bySafetyThenName);
      // 未分類桶的缺數跟其他桶同一把尺——寫死 "" 的話,無警訊卡恰好全落
      // 這桶時(2026-08-27 三張 D23 骨架卡就是),桶標題會漏報缺口。
      if (rest.length) buckets.push({ label_zh: "未分類", label_en: "Uncategorised", items: rest, gap: (n => n ? modeText(`${n} 缺安全警訊`,`${n} missing red flags`) : "")(rest.filter((c) => !hasRedFlags(c)).length) });
      return buckets;
    };

    const tdisBuckets = () => {
      const seen = new Set();
      const buckets = [];
      tdisTaxonomy.forEach((cat) => (cat.children || []).forEach((leaf) => {
        const items = tdisRecords.filter((t) => t.taxonomy_id === leaf.id).sort(bySafetyThenName);
        items.forEach((t) => seen.add(t.id));
        const missing = items.filter((t) => !hasRedFlags(t)).length;
        buckets.push({
          label_zh: `${cat.name_zh}·${leaf.name_zh}`, label_en: leaf.name_en || "",
          items, gap: missing ? modeText(`${missing} 缺安全警訊`,`${missing} missing red flags`) : "",
        });
      }));
      const rest = tdisRecords.filter((t) => !seen.has(t.id)).sort(bySafetyThenName);
      if (rest.length) {
        buckets.push({
          label_zh: "待分類", label_en: "Awaiting classification",
          items: rest, gap: modeText(`${rest.length} 筆仍用舊的 classical_source_hint`,`${rest.length} use legacy classification`),
        });
      }
      return buckets;
    };

    const patternBuckets = () => {
      const seen = new Set();
      const buckets = patternFamilies.map((f) => {
        const items = patternRecords.filter((p) => p.pattern_family === f.id).sort(bySafetyThenName);
        items.forEach((p) => seen.add(p.id));
        return { label_zh: f.name_zh, label_en: f.name_en || "", items, gap: "" };
      });
      const rest = patternRecords.filter((p) => !seen.has(p.id)).sort(bySafetyThenName);
      if (rest.length) {
        buckets.push({
          label_zh: "待分類", label_en: "Awaiting classification",
          items: rest, gap: modeText(`${rest.length} 筆尚未指定辨證體系`,`${rest.length} have no pattern family`),
        });
      }
      return buckets;
    };

    // One search box across all three namespaces, one type filter. The user
    // searches 眩暈 once — she should not have to know whether it is filed as a
    // 西醫病名, a 中醫病名 or a 證型 to find it. (Two search boxes and two
    // category bars on one page is what made this tab confusing.)
    let activeDxType = "all";
    // C2 preview is opt-in through the local preview URL. Normal routes keep
    // the current renderer until the proposed navigation has been accepted.
    const dxPreview = typeof location !== "undefined" && new URLSearchParams(location.search).get("preview")==="condition";
    let selectedDxId = "";
    let dxResults = new Map();
    const dxRenderers = {cond: renderConditions, tdis: renderTdis, pattern: renderPatterns};
    const dxSearchText = record => [
      record.id, record.name_zh, record.name_en, record.pinyin, record.icd_hint,
      ...asList(record.aliases_zh), ...asList(record.aliases_en),
      ...asList(record.key_signs_zh), ...asList(record.key_signs_en), ...asList(record.key_manifestations_zh),
      ...asList(record.key_manifestations_en),
      ...asList(record.supporting_signs_zh), ...asList(record.supporting_signs_en),
      record.mechanism_zh, record.mechanism_en, record.common_causes_zh, record.common_causes_en,
      record.progression_zh, record.progression_en, record.tongue_zh, record.tongue_en, record.pulse_zh, record.pulse_en,
      record.treatment_principle_zh, record.treatment_principle_en,
      ...asList(record.differential_patterns).flatMap((item) => [
        item && item.pattern_id,
        item && item.distinguishing_zh,
        item && item.distinguishing_en
      ]),
      ...asList(record.related_tcm_symptoms).flatMap((i) => [i.name_zh, i.name_en]),
    ].filter(Boolean).join(" ").toLowerCase();
    const dxWords = new WeakMap();
    const dxMatches = (record,q) => {
      if(!q)return true;
      if(!dxWords.has(record))dxWords.set(record,dxSearchText(record));
      return dxWords.get(record).includes(q);
    };

    function previewDx(sections, q) {
      const grid = el("conditionGrid");
      const hits = sections.flatMap(s=>s.hits.map(r=>({r,key:s.key})));
      dxResults = new Map(hits.map(h=>[h.r.id,h]));
      const selected = hits.find(h=>h.r.id===selectedDxId) || hits[0];
      selectedDxId = selected?.r.id || "";
      const name = r => displayLabel(r.name_zh,r.name_en,r.pinyin || modeText("名稱待補","Name unavailable"));
      const leaf = (r) => `<button type="button" data-dx-pick="${esc(r.id)}"${r.id===selectedDxId?' aria-current="true"':""}>${esc(name(r))}${hasRedFlags(r)?"":'<span aria-label="'+esc(modeText("安全警訊未登錄","Red flags not entered"))+'"> ⚠</span>'}</button>`;
      const branches = sections.filter(s=>s.hits.length).map(s=>`<details ${s.hits.some(r=>r.id===selectedDxId)||q?"open":""}><summary>${esc(modeText(s.zh,s.en))} · ${s.hits.length}</summary>
        ${s.buckets.filter(b=>b.items.length).map(b=>`<details ${b.items.some(r=>r.id===selectedDxId)||q?"open":""}><summary>${esc(displayLabel(b.label_zh,b.label_en))} · ${b.items.length}</summary>${b.items.map(leaf).join("")}</details>`).join("")}</details>`).join("");
      grid.innerHTML = `<div class="dx-reader kv-layout">
        <details class="kv-index" ${matchMedia("(min-width:851px)").matches?"open":""}>
          <summary>${esc(modeText("分類與搜尋結果","Browse results"))} · ${hits.length}</summary><nav>${branches}</nav>
        </details><div class="kv-page">${selected ? `<div class="dx-reader-picker"><label>${esc(modeText("選擇診斷","Choose diagnosis"))}<select data-dx-select>${hits.map(({r})=>`<option value="${esc(r.id)}" ${r.id===selectedDxId?"selected":""}>${esc(name(r))}</option>`).join("")}</select></label></div>${dxRenderers[selected.key]([selected.r])}`: `<p class="k-missing">${esc(modeText("找不到相符診斷","No matching diagnosis."))}</p>`}</div></div>`;
      const card = grid.querySelector(".kv-page article");
      card?.querySelector(".k-condition-flags")?.setAttribute("open","");
    }

    const renderDx = () => {
      const q = String(el("conditionFilter")?.value || "").trim().toLowerCase();
      const pick = (list) => list.filter((r) => dxMatches(r, q));
      const sections = [];
      if (activeDxType === "all" || activeDxType === "cond") {
        const hits = pick(conds);
        const buckets = condBuckets().map(b=>({...b,items:b.items.filter(r=>dxMatches(r,q))}));
        sections.push({ key: "cond", zh: "西醫病名", en: "Biomedical conditions", n: hits.length, hits,buckets,
          html: dxPreview ? "" : renderGroups(buckets, renderConditions) });
      }
      if (activeDxType === "all" || activeDxType === "tdis") {
        const hits = pick(tdisRecords);
        const buckets = tdisBuckets().map(b=>({...b,items:b.items.filter(r=>dxMatches(r,q))}));
        sections.push({ key: "tdis", zh: "中醫病名", en: "TCM diseases", n: hits.length,hits,buckets,
          html: dxPreview ? "" : renderGroups(buckets, renderTdis) });
      }
      if (activeDxType === "all" || activeDxType === "pattern") {
        const hits = pick(patternRecords);
        const buckets = patternBuckets().map(b=>({...b,items:b.items.filter(r=>dxMatches(r,q))}));
        sections.push({ key: "pattern", zh: "證型", en: "TCM patterns", n: hits.length,hits,buckets,
          html: dxPreview ? "" : renderGroups(buckets, renderPatterns) });
      }
      const body = sections.filter((s) => s.n).map((s) => `
        <section class="k-dx-section">
          <div class="mini-heading"><strong>${esc(modeText(s.zh,s.en))} ${isEnglishMode() ? "" : `<small>${esc(s.en)}</small>`} <b>${s.n}</b></strong></div>
          ${s.html}
        </section>`).join("");
      if(dxPreview) {
        try { previewDx(sections,q); }
        catch (error) {
          console.warn("Diagnosis reader unavailable. Restoring original cards.",error);
          el("conditionGrid").innerHTML=sections.map(s=>renderGroups(s.buckets,dxRenderers[s.key])).join("");
        }
      }
      else el("conditionGrid").innerHTML = body || `<p class="k-missing">${esc(modeText("找不到相符診斷 / No matching diagnosis.","No matching diagnosis."))}</p>`;
      el("dxTypeBar")?.querySelectorAll("[data-dx-type]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.dxType === activeDxType);
      });
    };

    const condMissingFlags = conds.filter((c) => !hasRedFlags(c)).length;
    condHost.innerHTML = `
      <div class="mini-heading">
        <strong>${esc(modeText(`診斷 / Diagnosis（西醫病名 ${conds.length} · 中醫病名 ${tdisRecords.length} · 證型 ${patternRecords.length}）`, `Diagnosis (${conds.length} biomedical · ${tdisRecords.length} TCM diseases · ${patternRecords.length} patterns)`))}</strong>
        <span>${esc(modeText(`三種是不同的實體，不是同義詞：一病多證、同證異病。中西醫名稱是相關映射，不是一對一翻譯。目前 ${condMissingFlags} 筆西醫病名尚無安全警訊，已標示但未隱藏。`, `Three distinct entity types, not synonyms. Biomedical and TCM names are related mappings, never one-to-one. ${condMissingFlags} biomedical conditions still have no red flags — flagged, not hidden.`))}</span>
      </div>
      <div id="dxTypeBar" class="k-dx-types" aria-label="${esc(modeText("診斷類型", "Diagnosis type"))}">
        <button type="button" class="is-active" data-dx-type="all">${esc(modeText("全部 · All", "All"))}</button>
        <button type="button" data-dx-type="cond">${esc(modeText("西醫病名", "Biomedical"))} ${conds.length}</button>
        <button type="button" data-dx-type="tdis">${esc(modeText("中醫病名", "TCM disease"))} ${tdisRecords.length}</button>
        <button type="button" data-dx-type="pattern">${esc(modeText("證型", "Pattern"))} ${patternRecords.length}</button>
      </div>
      <input type="search" id="conditionFilter" aria-label="${esc(modeText("篩選病症 Filter conditions", "Filter conditions"))}" placeholder="${esc(modeText("搜尋病名、證型、別名、拼音、ICD...", "Search diagnosis names, patterns, aliases, pinyin, ICD..."))}" class="k-filter" />
      <div id="conditionGrid"></div>
        <p class="k-meta" data-dx-cloud-note>${esc(cloudNote())}</p>`;

    el("conditionFilter").addEventListener("input", renderDx);
    if (dxPreview) {
      condHost.closest("section[data-workspace]").classList.add("dx-preview-section","kv-section");
      const desktop=window.matchMedia?.("(min-width:851px)");
      desktop?.addEventListener?.("change",event=>{
        const index=el("conditionGrid").querySelector(".kv-index");
        if(index) index.open=event.matches;
      });
      // Prepare the search index only after the reader opens, outside its first paint.
      const warmIndex=()=>{
        if(!el("conditionGrid").querySelector(".dx-reader"))return;
        for(const r of [...conds,...tdisRecords,...patternRecords])if(!dxWords.has(r))dxWords.set(r,dxSearchText(r));
      };
      el("conditionFilter").addEventListener("focus",warmIndex,{once:true});
      if(window.requestIdleCallback){
        const queue=()=>{if(location.hash==="#ws/condition")window.requestIdleCallback(warmIndex);};
        window.addEventListener("hashchange",queue);
        queue();
      }
      const select = id => {
        const grid=el("conditionGrid"), result=dxResults.get(id);
        const picker=grid.querySelector("[data-dx-select]"), card=grid.querySelector(".kv-page article");
        if(!result || !picker || !card)return;
        selectedDxId=id;
        // Keep the index, open categories, selection control and its keyboard focus.
        // Use the full renderer whenever the current card is not a single article.
        const template=document.createElement("template");
        template.innerHTML=dxRenderers[result.key]([result.r]);
        if(template.content.childElementCount===1 && template.content.firstElementChild.matches("article")){
          card.replaceWith(template.content);
          grid.querySelector(".kv-page .k-condition-flags")?.setAttribute("open","");
          picker.value=id;
          grid.querySelector("[data-dx-pick][aria-current]")?.removeAttribute("aria-current");
          const pick=grid.querySelector('[data-dx-pick="'+CSS.escape(id)+'"]');
          pick?.setAttribute("aria-current","true");
          for(let parent=pick?.closest("details");parent && !parent.matches(".kv-index");parent=parent.parentElement.closest("details"))parent.open=true;
          if(!desktop?.matches)grid.querySelector(".kv-index").open=false;
        }else renderDx();
        const target=grid.querySelector("[data-dx-select]");
        target?.focus({preventScroll:true});
        if(target && (target.getBoundingClientRect().top<100||target.getBoundingClientRect().bottom>innerHeight))target.scrollIntoView({block:"center"});
      };
      el("conditionGrid").addEventListener("click",e=>{
        const pick=e.target.closest("[data-dx-pick]");
        if(pick)select(pick.dataset.dxPick);
      });
      el("conditionGrid").addEventListener("change",e=>{if(e.target.matches("[data-dx-select]")) select(e.target.value);});
      window.addEventListener("beforeprint",()=>{el("conditionGrid").querySelectorAll(".kv-page details").forEach(d=>{d.dataset.dxWasOpen=String(d.open);d.open=true;});});
      window.addEventListener("afterprint",()=>{el("conditionGrid").querySelectorAll("[data-dx-was-open]").forEach(d=>{d.open=d.dataset.dxWasOpen==="true";delete d.dataset.dxWasOpen;});});
    }
    el("dxTypeBar").addEventListener("click", (event) => {
      const button = event.target.closest("[data-dx-type]");
      if (!button) return;
      activeDxType = button.dataset.dxType;
      renderDx();
    });
    condHost.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-open-big-pattern]");
      if (!btn) return;
      const found = patternRecordById.get(btn.dataset.openBigPattern);
      if (found) openPatternBigCardModal(found, patternLangMode);
    });

    /* 讓 app.js 也能開證型大卡。
       起因:診務回顧的知識缺口列出「肝氣鬱結 · 2 診 · draft」,但沒有對外的
       入口可以開那張卡,所以那一列只能是純文字 —— 迴圈少了最後一步。

       同時提供 hasRecord:**「看起來可以點」和「真的開得起來」不是同一件事。**
       patternRecords 排除了 deprecated,而缺口清單是從 patternLibrary /
       patternRegistry / tcmPatternCanon 三個區塊找的 —— 只在 registry 裡的
       證型會通過缺口那關,卻在這裡查無此人。呼叫端要先問得到答案,才不會
       畫出一顆按了沒反應的按鈕。 */
    {
      const API = (globalThis.ACUTING_KNOWLEDGE_API = globalThis.ACUTING_KNOWLEDGE_API || {});
      // 每個區塊登記自己的解析器,而不是各自定義 hasRecord —— 兩個
      // Object.assign 都放 hasRecord 的話,後載入的會把前一個整個蓋掉。
      API._resolvers = API._resolvers || {};
      API._resolvers.pattern = (id) => patternRecordById.has(id);
      if(dxPreview) API.openConditionPreview = id => {
        if(!conds.some(r=>r.id===id) && !tdisRecords.some(r=>r.id===id)) return false;
        const activate = () => {activeDxType="all";el("conditionFilter").value=id;selectedDxId=id;renderDx();};
        if(location.hash==="#ws/condition") activate();
        else {window.addEventListener("hashchange",activate,{once:true});location.hash="ws/condition";}
        return true;
      };
      API.hasRecord = API.hasRecord || ((kind, id) => {
        const fn = API._resolvers[kind];
        return typeof fn === "function" ? !!fn(String(id || "")) : false;
      });
      API.redFlagsHtml = redFlagRows; // 學習中心共用同一份警訊畫法(分級、未查證標示都在裡面)
      API.openPattern = (id) => {
        const found = patternRecordById.get(String(id || ""));
        if (!found) return false;
        openPatternBigCardModal(found, patternLangMode);
        return true;
      };
    }

    // 2026-08-12 lazy render(Ting 回報手機版西藥/condition常壞):condition是全站
    // 最重的分頁——西醫病名505+中醫病名+證型全部攤開,實測19,430個DOM節點/978KB。
    // 舊寫法開站就跟其他7個分頁一起同步塞進DOM,桌機不痛不癢,手機常因此長時間卡死
    // 或被系統判定記憶體過重把頁面清空,使用者看到的就是「這個分頁壞了」——不是單次
    // 資料錯誤,是結構性問題,每次手機開站都會踩到。改成只在真的切到這個分頁時才算
    // 第一次,之後停留在分頁內的filter/type切換仍走原本的renderDx,不受影響。
    // 2026-09-07 包 C:改走檔頭的 renderWhenWorkspaceOpens —— 同一個機制以前有兩套,這套沒有
    // fail-open(router.js 沒載到時 condition 整層無聲留白),現在只剩一份實作(審查 M2)。
    const refreshDx = renderWhenWorkspaceOpens("condition", renderDx);
    const updateDxLanguage = () => {
      const heading = condHost.querySelector(":scope > .mini-heading");
      heading.querySelector("strong").textContent = modeText(`診斷 / Diagnosis（西醫病名 ${conds.length} · 中醫病名 ${tdisRecords.length} · 證型 ${patternRecords.length}）`, `Diagnosis (${conds.length} biomedical · ${tdisRecords.length} TCM diseases · ${patternRecords.length} patterns)`);
      heading.querySelector("span").textContent = modeText(`三種是不同的實體，不是同義詞：一病多證、同證異病。中西醫名稱是相關映射，不是一對一翻譯。目前 ${condMissingFlags} 筆西醫病名尚無安全警訊，已標示但未隱藏。`, `Three distinct entity types. Biomedical and TCM names have many-to-many mappings. ${condMissingFlags} biomedical conditions lack red flags and carry a warning.`);
      const bar = el("dxTypeBar");
      bar.setAttribute("aria-label", modeText("診斷類型","Diagnosis type"));
      for (const [key, zh, en, n] of [["all","全部 · All","All",null],["cond","西醫病名","Biomedical",conds.length],["tdis","中醫病名","TCM disease",tdisRecords.length],["pattern","證型","Pattern",patternRecords.length]]) {
        bar.querySelector(`[data-dx-type="${key}"]`).textContent = modeText(zh,en) + (n == null ? "" : ` ${n}`);
      }
      patternLangMode = isEnglishMode() ? "en" : "zh";
      condHost.querySelector("[data-dx-cloud-note]").textContent = cloudNote();
      refreshDx();
    };
    document.addEventListener("acuting:content-mode", updateDxLanguage);
  }

  // ---- Source registry -------------------------------------------------------
  const srcHost = el("sourceRegistry");
  function renderSourceRegistry() {
    if (!srcHost) return;
    const sources = (K.sources && K.sources.sources) || [];
    srcHost.innerHTML = `
      <div class="mini-heading">
        <strong>${esc(modeText(`Source Registry / 來源登記（${sources.length}）`, `Source Registry (${sources.length})`))}</strong>
        <span>${esc(modeText("來源：data/sources/source_registry.json · authority 5 = 最高權威。", "Source: data/sources/source_registry.json · authority 5 = highest authority."))}</span>
      </div>
      <div class="k-grid k-grid-wide">
        ${sources.map((s) => {
          // 36 of the 43 registry entries carry a url that nothing rendered, so
          // the page Ting browses these sites from listed their names and made
          // her go find them herself. The title is the link when there is one;
          // the rest say so rather than looking identical to a dead title.
          const url = s.url || "";
          const title = url
            ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="k-src-title">${esc(originalText(s.name))} ↗</a>`
            : `<strong>${esc(originalText(s.name))}</strong>`;
          const host = url ? (() => { try { return new URL(url).host.replace(/^www\./, ""); } catch { return ""; } })() : "";
          return `
          <article class="k-card${url ? " has-link" : ""}">
            <header>${title}<span class="k-status">${"★".repeat(s.authority || 0)}</span></header>
            <p class="k-meta">${esc(s.source_group || "")} · ${esc(s.layer || "")} · ${esc(s.access_type || "")}</p>
            ${host ? `<p class="k-src-host">${esc(host)}</p>` : `<p class="k-src-host is-none">${modeText("無線上連結（紙本／付費資料庫）","No online link (print or subscription source)")}</p>`}
            <p class="k-tags">${(s.primary_use || []).slice(0, 5).map(originalText).map(tag).join("")}</p>
          </article>`;
        }).join("")}
      </div>`;
  }

  // ---- Quality: audit file summary -------------------------------------------
  const auditHost = el("auditFileStrip");
  function renderAuditSummary() {
    if (!auditHost) return;
    // 分片後單鍵缺席不准把整個 IIFE 炸掉（openDetail 註冊在檔尾，這裡 throw
    // 會讓全站搜尋開卡靜默失效）——與其他 K.* 讀取同款防衛。
    const a = K.audit || {};
    const worst = Object.entries(a.channels || {})
      .filter(([, v]) => v.missing_count > 0)
      .sort((x, y) => y[1].missing_count - x[1].missing_count)
      .slice(0, 6)
      .map(([ch, v]) => `${ch} ${modeText("缺","missing")} ${v.missing_count}`)
      .join(" · ");
    auditHost.innerHTML = `
      <div class="mini-heading">
        <strong>${modeText("Audit File / 缺漏稽核","Audit file")} (${esc(a.generated_on || "")})</strong>
        <span>${modeText("來源","Source")} · data/audits/missing_report.json</span>
      </div>
      <p class="k-meta">${modeText("標準經穴","Standard points")} ${a.total_present}/${a.total_expected} · ${modeText("缺","Missing")} ${a.total_missing}. ${esc(worst)}</p>
      <p class="k-meta">${modeText("建議下一批","Next batch")} · ${esc(a.next_recommended_batch || "—")}</p>`;
  }
  renderSourceRegistry();
  renderAuditSummary();
  document.addEventListener("acuting:content-mode", renderSourceRegistry);
  document.addEventListener("acuting:content-mode", renderAuditSummary);

  // Expose the formula/herb study-card opener so unified search (app.js) can
  // open the exact card the user clicked, rather than dumping them in a section.
  {
    const API = (globalThis.ACUTING_KNOWLEDGE_API = globalThis.ACUTING_KNOWLEDGE_API || {});
    API.openDetail = openKnowledgeDetail;
    // Study hub shares the card filter's exact D40 matches, not a second index.
    API.studyCount = kind => boardLists[kind]?.size;
    API.openStudyList = kind => {
      const recall = kind === "pharm";
      if (!recall && !boardLists[kind]?.size) return;
      const toggle = el(recall ? "pharmRecall" : kind + "BoardFilter");
      if (!toggle) return;
      el(kind + "Filter").value = "";
      el(kind + "CategoryFilter").value = "";
      toggle.checked = true;
      if (!recall && activeConcept) setActiveConcept(activeConcept);
      // On first visit the hash router renders the grid with these filters.
      if (el(kind + "Grid").childElementCount || el(kind + "Grid").textContent.trim()) {
        el(kind + "CategoryFilter").dispatchEvent(new Event("change"));
      }
      location.hash = "#ws/" + kind;
    };
    API.openExam = id => {
      const r = K.clinicalExams?.records?.find(row => row.id === id);
      if (r) globalThis.AcuTingExplorer?.referenceDialog("exam", r, K, esc, isEnglishMode);
    };
    // 登記這三種的「查得到嗎」。openDetail 對查不到的 id 是靜靜 return,
    // 呼叫端沒有這個就無法在畫按鈕之前先知道按了會不會有反應。
    API._resolvers = API._resolvers || {};
    API._resolvers.formula = (id) => formulaById.has(id);
    API._resolvers.herb = (id) => herbById.has(id);
    API._resolvers.pharm = (id) => pharmDrugs.some((d) => d && d.id === id);
    API.hasRecord = API.hasRecord || ((kind, id) => {
      const fn = API._resolvers[kind];
      return typeof fn === "function" ? !!fn(String(id || "")) : false;
    });
  }
})();
