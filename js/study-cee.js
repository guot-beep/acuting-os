/* study-cee.js — 學習中心(#ws/study)裡的入診考頁。由 js/study-hub.js 載入與轉接事件,不是第二個學習中心。
 *
 * 規則:
 *   1. 內容全部現讀原卡(361 穴、經絡、理學檢查、病症、證型)。這裡不存穴名、定位或任何醫學說明。
 *      卡片還沒有欄位、課件有列的清單,在 js/study-course-lists.js,逐列附課件頁碼。
 *   2. 答案只印卡片或課件上寫著的;卡片沒寫的題型不出題。針刺深度不出題,回原卡看(原卡有安全說明)。
 *   3. 沒有連結就寫沒有連結,不為了湊滿 50/50 補關聯。
 *   4. 一次只展開一層。
 *   5. 「已學 / 待複習」只存在這台裝置(localStorage),不寫雲端、不碰病例。讀不懂那份資料時唯讀,不覆蓋。 */
(function (root) {
  "use strict";
  const KEY = "acuting-study-progress-v1";
  const list = v => Array.isArray(v) ? v : v ? [v] : [];
  const live = r => r && r.status !== "retired" && r.review_status !== "deprecated";
  const prefix = code => String(code).replace(/\d+$/, "");
  const YIN = new Set(["LU", "SP", "HT", "KI", "PC", "LR"]);
  const CHANNELS = ["LU", "LI", "ST", "SP", "HT", "SI", "BL", "KI", "PC", "TE", "GB", "LR"];
  const VESSELS = ["Du", "Ren", "Chong", "Dai", "Yangqiao", "Yinqiao", "Yangwei", "Yinwei"];
  const ELEMENTS = { wood: ["木", "Wood"], fire: ["火", "Fire"], earth: ["土", "Earth"], metal: ["金", "Metal"], water: ["水", "Water"] };
  const SHU = ["five_shu.jing_well", "five_shu.ying_spring", "five_shu.shu_stream", "five_shu.jing_river", "five_shu.he_sea"];
  const HUI = ["zang", "fu", "qi", "xue", "jin", "mai", "gu", "sui"].map(k => "influential." + k);

  const REGIONS = {
    head_neck: ["頭頸", "Head & neck"], shoulder: ["肩與上臂", "Shoulder"], elbow: ["肘與前臂", "Elbow"],
    wrist_hand: ["腕與手", "Wrist & hand"], thoracic: ["胸椎與上背", "Thoracic spine"], lumbar: ["腰椎與薦部", "Lumbar spine"],
    hip: ["髖與大腿", "Hip"], knee: ["膝與小腿", "Knee"], ankle_foot: ["踝與足", "Ankle & foot"],
    neuro: ["神經學檢查", "Neurological exam"], chest: ["胸脅", "Chest"], abdomen: ["腹部", "Abdomen"]
  };
  const SWCS = ["head_neck", "shoulder", "elbow", "wrist_hand", "thoracic", "lumbar", "hip", "knee", "ankle_foot", "neuro"];
  const EXAM_REGION = {
    neurologic: "neuro", cranial_nerves: "neuro", cervical: "head_neck", thoracic_outlet: "head_neck", shoulder: "shoulder",
    elbow: "elbow", wrist_hand: "wrist_hand", lumbar: "lumbar", hip_sacroiliac: "hip", knee: "knee", lower_leg: "ankle_foot", ankle_foot: "ankle_foot"
  };
  /* 穴位卡的 region 是中文短詞。逐詞列,不猜;出現沒列過的詞,validate-study-cee 會紅。 */
  const POINT_REGION = {
    head_neck: "眼周 眉部 頭部 後頭 頭頸 頸背 面部 頸部 頸面 耳前 頭面 頸胸交界 項部 頭頂 前頭 鼻部 口唇 口腔 耳周 顳部 耳後 前額",
    shoulder: "肩部 肩胛 上臂 腋窩", elbow: "肘部 前臂", wrist_hand: "腕部 手掌 手指 手部 手背",
    chest: "胸部 胸脅 側胸 胸腹", abdomen: "下腹 腹部 上腹 下腹部 上腹部 側腹", thoracic: "上背 背部",
    lumbar: "腰背 腰部 骶部 會陰骶部 尾骶 會陰 側腰", hip: "臀部 髖臀 骶臀 大腿後側 大腿 髖部 腹股溝",
    knee: "膕上 膕窩 膝後 膝部 膝內側 小腿後側 小腿後外側 小腿 小腿內側",
    ankle_foot: "踝上 踝部 足外側 外踝下方 小趾 足部 足底 足內側 踝後 足背 足趾"
  };
  const REGION_OF = new Map(Object.entries(POINT_REGION).flatMap(([id, words]) => words.split(" ").map(w => [w, id])));
  const pointRegion = p => REGION_OF.get(p.region) || "";

  /* ── 已學 / 待複習 ── */
  function makeProgress(storage) {
    let error = "", memory = {};
    function read() {
      error = "";
      if (!storage) { error = "none"; return memory; }
      let raw;
      try { raw = storage.getItem(KEY); } catch (_) { error = "none"; return memory; }
      if (raw === null) return {};
      try {
        const p = JSON.parse(raw);
        if (p && p.version === 1 && p.items && typeof p.items === "object" && !Array.isArray(p.items)) return p.items;
      } catch (_) { /* 往下走:讀不懂 */ }
      error = "unreadable";
      return {};
    }
    function set(id, state, now) {
      const items = read(); // 每次寫之前重讀,另一個分頁剛記的不會被蓋掉
      if (error === "unreadable") return false;
      const next = { ...items };
      if (state) next[id] = { s: state, t: now || new Date().toISOString(), n: (items[id]?.n || 0) + (state === "review" ? 1 : 0) };
      else delete next[id];
      if (!storage || error) { memory = next; return true; }
      try { storage.setItem(KEY, JSON.stringify({ version: 1, items: next })); return true; }
      catch (_) { memory = next; error = "full"; return false; }
    }
    return { read, set, state: id => read()[id]?.s || "", error: () => { read(); return error; } };
  }

  function create(ctx) {
    const { K, english, text, esc, pair } = ctx;
    const course = root.AcuTingStudyCourse;
    const app = () => root.ACUTING_APP_DATA || {};
    const progress = makeProgress((() => { try { return root.localStorage; } catch (_) { return null; } })());
    const st = { page: "dash", tier: "core", branch: "", node: "", leaf: "", cover: false, shown: new Set(), table: "shu",
      region: "", symptom: "", step: "", ddx: "", family: "", pattern: "", filter: { type: "", channel: "", region: "", due: false }, deck: null };
    let pointMap, itemList, itemMap;

    /* 中文原文沒有英譯時,英文模式照印原文並標出來 */
    const show = (zh, en) => english() ? (en ? esc(en) : zh ? `<small>${esc("Original text: Chinese")}</small> <span lang="zh-Hant">${esc(zh)}</span>` : "") :
      zh ? pair(zh, en) : en ? esc(en) : "";
    const points = () => pointMap || (pointMap = new Map([...(root.ACUTING_POINTS_361 || []), ...(app().extraPoints || [])].filter(live).map(p => [p.code, p])));
    const pz = p => p.chinese || p.nameZh || "", pe = p => p.pinyin || p.nameEn || "";
    const channel = code => list(K.channelsAndCharts).find(c => c.code === code);
    const short = code => { const p = points().get(code + "1"); return p ? [p.channel_zh, p.channel_en.replace(/ Channel$/, "")] : [code, code]; };
    const cats = () => new Map((app().pointCategoryVocabulary?.categories || []).map(c => [c.id, c]));
    const catName = id => { const c = cats().get(id); return c ? [c.label_zh, c.label_en.replace(/ point$/, "")] : [id, id]; };
    const members = id => [...points().values()].filter(p => list(p.point_categories).includes(id)).map(p => p.code);
    const element = (cat, ch) => ELEMENTS[app().pointCategoryVocabulary?.five_shu_element_rule?.[YIN.has(ch) ? "yin_channels" : "yang_channels"]?.[cat.split(".")[1]]];
    const src = s => `${s.file.split("/").pop().replace(/\.md$/, "")} p.${s.page}`;

    function chip(code, note) {
      const p = points().get(code);
      if (!p) return `<span class="cee-chip is-missing">${esc(code)} ${text("（尚無卡片）", "(no card)")}</span>`;
      const label = english() ? `<b>${esc(code)}</b> ${esc(pe(p))}` : `<b>${esc(code)}</b> ${esc(pz(p))} <span lang="en">${esc(pe(p))}</span>`;
      return `<a class="cee-chip" data-school-card="${esc(code)}" data-kind="point" href="#point/${encodeURIComponent(code)}">${label}${note ? `<small>${note}</small>` : ""}</a>`;
    }

    /* 奇經的八脈交會穴:經絡卡 special_points(督、任由對方的配穴反查同一欄) */
    function vesselPoint(code) {
      const own = channel(code)?.special_points;
      const partner = !own?.master_point && list(K.channelsAndCharts).find(c => c.special_points?.paired_channel?.startsWith(code + " "));
      const pick = v => String(v || "").split(" ")[0];
      return partner ? { master: pick(partner.special_points.coupled_point), coupled: pick(partner.special_points.master_point) } :
        own ? { master: pick(own.master_point), coupled: pick(own.coupled_point) } : null;
    }

    /* ── 題庫 ── */
    function build() {
      const out = [], add = item => out.push({ channel: "", region: "", ...item });
      const point = (code) => points().get(code);
      for (const cat of [...SHU, "yuan", "luo", "xi"]) {
        const byChannel = new Map();
        for (const code of members(cat)) byChannel.set(prefix(code), [...(byChannel.get(prefix(code)) || []), code]);
        for (const ch of [...CHANNELS, "GV", "CV"]) if (byChannel.has(ch)) {
          const codes = byChannel.get(ch), [z, e] = short(ch), [cz, ce] = catName(cat), el = SHU.includes(cat) && element(cat, ch);
          add({ id: `cat|${cat}|${ch}`, type: "cat", cat, channel: ch, codes, region: codes.length === 1 ? pointRegion(point(codes[0])) : "",
            q: [`${z}的${cz}`, `${ce} point of the ${e} channel`],
            notes: codes.map(code => {
              const vx = cat === "xi" && course.vesselXi.rows.find(r => r.code === code);
              return vx ? show(vx.vessel[0] + "郄穴", vx.vessel[1] + " xi-cleft") : el ? show(...el) : "";
            }) });
        }
      }
      for (const [cat, field] of [["front_mu", "mu"], ["back_shu", "shu"]]) for (const r of course.muShu.rows)
        add({ id: `cat|${cat}|${r.organ[1]}`, type: "cat", cat, codes: [r[field]], channel: prefix(r[field]), region: pointRegion(point(r[field]) || {}),
          q: [`${r.organ[0]}的${catName(cat)[0]}`, `${catName(cat)[1]} point of the ${r.organ[1]}`], source: src(course.muShu.source) });
      for (const r of course.lowerHe.rows)
        add({ id: `cat|lower_he|${r.organ[1]}`, type: "cat", cat: "lower_he", codes: [r.code], channel: prefix(r.code), region: pointRegion(point(r.code) || {}),
          q: [`${r.organ[0]}的下合穴`, `Lower He-Sea point of the ${r.organ[1]}`], source: src(course.lowerHe.source) });
      for (const cat of HUI) for (const code of members(cat))
        add({ id: `cat|${cat}`, type: "cat", cat: "influential", codes: [code], channel: prefix(code), region: pointRegion(point(code)), q: [`八會穴 · ${catName(cat)[0]}`, catName(cat)[1]] });
      for (const code of VESSELS) {
        const v = vesselPoint(code), c = channel(code);
        if (v && points().has(v.master)) add({ id: `cat|confluent|${code}`, type: "cat", cat: "confluent", codes: [v.master], channel: prefix(v.master), region: pointRegion(point(v.master)),
          q: [`通${c.nameZh}的八脈交會穴`, `Confluent point of the ${c.nameEn}`], notes: [show(`配 ${v.coupled}`, `Coupled with ${v.coupled}`)] });
      }
      for (const r of course.command.rows) add({ id: `course|command|${r.code}`, type: "course", cat: "command", codes: [r.code], channel: prefix(r.code),
        q: [`四總穴 · ${r.area[0]}`, `Command point · ${r.area[1]}`], source: src(r.source) });
      for (const r of course.seas.rows) {
        const same = [...r.codes].sort().join() === [...r.otherCodes].sort().join();
        add({ id: `course|seas|${r.sea[1]}`, type: "course", cat: "seas", codes: r.codes, q: [`四海 · ${r.sea[0]}`, r.sea[1]],
          source: src(course.seas.source) + (same ? " · " + src(course.seas.other) : ""), other: same ? null : { codes: r.otherCodes, source: src(course.seas.other) } });
      }
      for (const r of course.entryExit.rows) {
        const [z, e] = short(r.channel), base = { type: "course", cat: "entry_exit", channel: r.channel };
        add({ ...base, id: `course|entry|${r.channel}`, codes: [r.entry], q: [`${z}的入穴`, `Entry point of the ${e} channel`], source: src(course.entryExit.source) });
        const same = r.exit === r.bookExit;
        add({ ...base, id: `course|exit|${r.channel}`, codes: [r.exit], q: [`${z}的出穴`, `Exit point of the ${e} channel`], source: src(course.entryExit.source),
          other: same ? null : { codes: [r.bookExit], source: src(course.entryExit.other) } });
      }
      add({ id: "course|windows", type: "course", cat: "windows", codes: course.windows.rows.map(r => r.code), q: ["天窗穴（十個）", "Window of the Sky points (ten)"], source: src(course.windows.source) });
      for (const p of root.ACUTING_POINTS_361 || []) if (live(p) && (p.location_zh || p.location_en))
        add({ id: `loc|${p.code}`, type: "loc", channel: prefix(p.code), region: pointRegion(p), codes: [p.code],
          q: [`${p.code} ${pz(p)} 的定位`, `Location of ${p.code} ${pe(p)}`], body: () => `<p>${show(p.location_zh, p.location_en)}</p>` });
      for (const r of ctx.exams()) add({ id: `exam|${r.id}`, type: "exam", region: EXAM_REGION[r.region] || "", exam: r.id,
        q: [`${r.name_zh}：怎麼做？陽性是什麼？`, `${r.name_en}: procedure and positive finding?`], body: () => examBody(r) });
      for (const r of list(K.patternLibrary?.records)) if (live(r) && (list(r.key_signs_zh).length || r.tongue_zh || r.pulse_zh))
        add({ id: `pattern|${r.id}`, type: "pattern", pattern: r.id, q: [`${r.name_zh}：主症、舌脈、治則？`, `${r.name_en}: key signs, tongue, pulse, principle?`], body: () => patternBody(r) });
      return out;
    }
    const row = (zh, en, value) => value ? `<dt>${pair(zh, en)}</dt><dd>${value}</dd>` : "";
    const examBody = r => `<dl class="cee-facts">${row("操作", "Procedure", show(r.procedure_zh, r.procedure_en))}
      ${row("陽性", "Positive", show(r.positive_finding_zh, r.positive_finding_en))}${row("提示", "Suggests", show(r.screens_for_zh, r.screens_for_en))}
      ${row("限制", "Limits", show(r.limitations_zh, r.limitations_en))}${row("注意", "Caution", show(r.cautions_zh, r.cautions_en))}</dl>`;
    const joined = (zh, en) => show(list(zh).join("、"), list(en).join("; "));
    const patternBody = r => `<dl class="cee-facts">${row("主症", "Key signs", joined(r.key_signs_zh, r.key_signs_en))}${row("舌", "Tongue", show(r.tongue_zh, r.tongue_en))}
      ${row("脈", "Pulse", show(r.pulse_zh, r.pulse_en))}${row("治則", "Principle", show(r.treatment_principle_zh, r.treatment_principle_en))}</dl>`;

    const items = () => itemList || (itemMap = new Map((itemList = build()).map(i => [i.id, i])), itemList);
    /* 學習佇列裡 Ting 自己問過、已經有答案的題目:每次現讀,不存副本 */
    const mine = () => { try { return root.AcuTingLearningQueueUI?.answered?.() || []; } catch (_) { return []; } };
    const mineItems = () => mine().map(g => ({ id: `mine|${g.key}`, type: "mine", channel: "", region: "", q: [g.text, ""], body: () => `<p>${show(g.answer, /[\u3400-\u9fff]/.test(g.answer) ? "" : g.answer)}</p>` }));
    const find = id => { items(); return itemMap.get(id) || mineItems().find(i => i.id === id); };

    function answer(item) {
      const codes = codeList => codeList.map((c, i) => chip(c, item.notes?.[i])).join(" ");
      return (item.body ? item.body() : codes(item.codes)) +
        (item.other ? `<p class="cee-differs">${text("另一份課件寫法不同", "Another handout differs")} · ${esc(item.other.source)}<br>${codes(item.other.codes)}</p>` : "") +
        (item.source ? `<small class="cee-src">${text("課件", "Course")} · ${esc(item.source)}</small>` : "");
    }
    function original(item) {
      if (item.exam) return `<button type="button" data-exam="${esc(item.exam)}">${text("看原卡", "Source card")} →</button>`;
      if (item.pattern) return `<button type="button" data-school-card="${esc(item.pattern)}" data-kind="pattern">${text("看原卡", "Source card")} →</button>`;
      if (item.type === "loc") return chip(item.codes[0]);
      if (item.type === "mine") return `<a href="#ws/learn">${text("開學習佇列", "Open learning queue")} →</a>`;
      return "";
    }
    const mark = item => { const s = progress.state(item.id); return `<span class="cee-marks">
      <button type="button" data-cee="learned" data-val="${esc(item.id)}" aria-pressed="${s === "learned"}">✓ ${text("已學", "Learned")}</button>
      <button type="button" data-cee="review" data-val="${esc(item.id)}" aria-pressed="${s === "review"}">↻ ${text("待複習", "Review")}</button></span>`; };
    function rows(group) {
      return `<div class="cee-tools"><button type="button" data-cee="cover" aria-pressed="${st.cover}">${st.cover ? text("顯示全部答案", "Show all answers") : text("遮住答案自測", "Hide answers")}</button>
        <button type="button" data-cee="deal" data-val="${esc(group.map(i => i.id).join("\n"))}">${text("用這組翻卡", "Flashcards from this set")} · ${group.length}</button></div>
        <ul class="cee-rows">${group.map(i => `<li><div class="cee-q">${show(...i.q)}</div>
          <div class="cee-a">${st.cover && !st.shown.has(i.id) ? `<button type="button" data-cee="reveal" data-val="${esc(i.id)}">${text("看答案", "Show answer")}</button>` : answer(i)}</div>${mark(i)}</li>`).join("")}</ul>`;
    }
    const by = test => items().filter(test);
    const count = group => { const all = progress.read(); const n = s => group.filter(i => all[i.id]?.s === s).length; return { all: group.length, learned: n("learned"), review: n("review") }; };
    const tally = group => { const c = count(group); return `${c.all} ${text("題", "items")} · ${text("已學", "Learned")} ${c.learned} · ${text("待複習", "Review")} ${c.review}`; };
    const back = (page, zh, en) => `<button type="button" class="cee-back" data-cee="page" data-val="${page}">← ${text(zh, en)}</button>`;
    const fold = (key, val, label, note, open, body) => `<div class="cee-domain"><button type="button" data-cee="${key}" data-val="${esc(val)}" aria-expanded="${open}"><span>${label}</span><small>${note} ${open ? "−" : "+"}</small></button>${open ? `<div class="cee-detail">${body()}</div>` : ""}</div>`;

    /* ── 總表 ── */
    const domains = () => K.schoolExamScope?.domains || [];
    const domain = id => domains().find(d => d.id === id);
    function dash() {
      const special = by(i => ["cat", "course"].includes(i.type)), due = [...items(), ...mineItems()].filter(i => progress.state(i.id) === "review");
      const ddx = symptomIndex().length, gapText = text("缺口", "Gap");
      const tile = (n, page, zh, en, note, extra = "") => `<button type="button" class="cee-tile" data-cee="page" data-val="${page}"${extra}><small>${n}</small><strong>${pair(zh, en)}</strong><span>${note}</span></button>`;
      const queue = (() => { try { return root.AcuTingLearningQueueUI?.summary?.()?.open; } catch (_) { return null; } })();
      return `<h3>${pair("入診考", "Clinic Entry Exam")}</h3>
        <p class="cee-gap">${pair("依既有課件整理，非學校官方考試範圍。", "Compiled from existing course materials. Not the official school exam scope.")}</p>
        <div class="cee-tiles">
          ${tile(1, "tree", "針灸總覽樹", "Acupuncture", tally(special))}
          ${tile(2, "channels", "經絡與穴位", "Meridians & points", tally(by(i => i.type === "loc")))}
          ${tile(3, "compare", "穴位分類對照", "Point categories", text("五輸、原絡郄、募俞、出入穴對照表", "Side-by-side tables"))}
          ${tile(4, "safety", "潔針與臨床安全", "CNT & clinical safety", `<b>${gapText}</b> ${text("原書未核對", "Manual not verified")}`)}
          <button type="button" class="cee-tile" data-go="browse"><small>5</small><strong>${pair("理學檢查", "Physical examination")}</strong><span>${tally(by(i => i.type === "exam"))}</span></button>
          ${tile(6, "swcs", "西醫臨床 1–3", "SWCS 1–3", text("按身體部位走一遍", "By body region"))}
          ${tile(7, "ddx", "西醫鑑別診斷", "Biomedical differential diagnosis", `${ddx} ${text("個症狀可比較", "symptoms to compare")}`)}
          ${tile(8, "patterns", "中醫證型鑑別", "TCM pattern differentiation", tally(by(i => i.type === "pattern")))}
        </div>
        ${notice()}
        <div class="study-list">
          <h4>${pair("主動回想", "Active recall")}</h4>
          <button type="button" data-cee="due"${due.length ? "" : " disabled"}><span>${pair("複習還不熟的", "Review what I missed")}</span><small>${due.length}</small></button>
          <button type="button" data-cee="page" data-val="cards"><span>${pair("翻卡練習", "Flashcards")}</span><small>${text("選經絡、部位、類別", "By channel, region or topic")} →</small></button>
          <button type="button" data-go="start"><span>${pair("理學檢查選擇題", "Physical exam quiz")}</span><small>5 →</small></button>
          ${mine().length ? `<button type="button" data-cee="mine"><span>${pair("我問過的問題", "Questions I asked")}</span><small>${mine().length} →</small></button>` : ""}
          <a href="#ws/learn"><span>${pair("臨床學習佇列", "Clinical learning queue")}</span><small>${queue ? queue + " " + text("待處理", "open") : ""} →</small></a>
          <button type="button" data-go="topics"><span>${pair("按課件類別看", "By course topic")}</span><small>${domains().length} →</small></button>
        </div>
        <p class="cee-src">${text("國考（NCBAHM）是另一份範圍，在學習總覽。", "NCBAHM board content is a separate scope, listed in the study overview.")}</p>`;
    }
    function notice() {
      const e = progress.error();
      if (e === "unreadable") return `<p class="kv-alert" role="alert">${text("這台裝置上的複習進度讀不懂，先不覆蓋它。這次按的「已學、待複習」不會存。", "Saved study progress on this device could not be read and was left untouched. New marks will not be saved.")}</p>`;
      if (e) return `<p class="cee-gap">${text("這個瀏覽器不能儲存，進度只留到關閉分頁。", "This browser cannot store progress. Marks last until the tab closes.")}</p>`;
      return `<p class="cee-src">${text("進度只存在這台裝置。", "Progress is stored on this device only.")}</p>`;
    }

    /* ── 總覽樹 ── */
    function branches() {
      const cat = id => ({ id, label: catName(id), rows: () => by(i => i.cat === id) });
      const named = (id, zh, en, group) => ({ id, label: [zh, en], rows: () => by(i => i.cat === (group || id)) });
      return [
        { id: "channels", label: ["經絡", "Channels"], nodes: [
          { id: "primary", label: ["十二正經", "Twelve primary channels"], leaves: CHANNELS.map(c => ({ id: c, label: [channel(c).nameZh, channel(c).nameEn] })) },
          { id: "extra", label: ["奇經八脈", "Eight extraordinary vessels"], leaves: VESSELS.map(c => ({ id: c, label: [channel(c).nameZh, channel(c).nameEn] })) } ] },
        { id: "special", label: ["特定穴", "Specific point groups"], nodes: [
          { id: "five_shu", label: ["五輸穴", "Five Shu points"], leaves: SHU.map(cat) }, cat("yuan"), cat("luo"), cat("xi"), cat("front_mu"), cat("back_shu"),
          named("influential", "八會穴", "Eight influential points"), named("confluent", "八脈交會穴", "Eight confluent points"), cat("lower_he") ] },
        { id: "course", label: ["課件另列", "Listed in course handouts"], nodes: [
          named("command", "四總穴", "Four command points"), named("seas", "四海穴", "Points of the four seas"),
          named("entry_exit", "出入穴", "Entry & exit points"), named("windows", "天窗穴", "Window of the Sky points") ] }
      ];
    }
    function channelLeaf(code) {
      const c = channel(code), v = vesselPoint(code);
      const group = VESSELS.includes(code) ? by(i => i.id === `cat|confluent|${code}`) : by(i => i.channel === code && (/^cat\|(five_shu|yuan|luo|xi)/.test(i.id) || i.cat === "entry_exit"));
      return `<p>${esc(code)}${c.clock_time && !v ? " · " + esc(english() ? c.clock_time.replace(/\s*[（(][^)）]*[\u3400-\u9fff][^)）]*[)）]/g, "") : c.clock_time) : ""}</p>
        <button type="button" data-school-card="${esc(code)}" data-kind="channel">${text("看循行與經絡卡", "Pathway & channel card")} →</button>${group.length ? rows(group) : ""}`;
    }
    function tree() {
      const node = n => fold("node", n.id, pair(...n.label), n.leaves ? n.leaves.length : n.rows().length, st.node === n.id, () => n.leaves ?
        n.leaves.map(l => fold("leaf", l.id, pair(...l.label), l.rows ? l.rows().length : "", st.leaf === l.id, () => l.rows ? rows(l.rows()) : channelLeaf(l.id))).join("") : rows(n.rows()));
      return `${back("dash", "入診考", "Clinic Entry Exam")}<h3>${pair("針灸總覽樹", "Acupuncture big picture")}</h3>
        ${branches().map(b => fold("branch", b.id, pair(...b.label), b.nodes.length, st.branch === b.id, () => b.nodes.map(node).join(""))).join("")}`;
    }

    /* ── 對照表 ── */
    const TABLES = {
      shu: { label: ["五輸穴", "Five Shu"], cols: SHU }, source: { label: ["原・絡・郄", "Yuan · Luo · Xi"], cols: ["yuan", "luo", "xi"] },
      organ: { label: ["募・背俞・下合", "Mu · Back-Shu · Lower He"], cols: ["front_mu", "back_shu", "lower_he"] }, flow: { label: ["出入穴", "Entry · Exit"], cols: ["entry", "exit"] }
    };
    function compare() {
      const t = TABLES[st.table], flow = st.table === "flow", organ = st.table === "organ";
      const lines = organ ? course.muShu.rows.map(r => ({ key: r.organ[1], label: r.organ })) : CHANNELS.map(c => ({ key: c, label: short(c) }));
      const id = (col, key) => flow ? `course|${col}|${key}` : `cat|${col}|${key}`;
      const head = col => flow ? (col === "entry" ? pair("入穴", "Entry") : pair("出穴", "Exit")) : pair(...catName(col));
      const cell = (col, key) => {
        items(); const item = itemMap.get(id(col, key));
        if (!item) return `<td>—</td>`;
        if (st.cover && !st.shown.has(item.id)) return `<td><button type="button" data-cee="reveal" data-val="${esc(item.id)}" aria-label="${esc(text(...item.q))}">?</button></td>`;
        return `<td>${[...item.codes, ...(item.other?.codes || [])].map(c => { const p = points().get(c); return `<a data-school-card="${esc(c)}" data-kind="point" href="#point/${encodeURIComponent(c)}"><b>${esc(c)}</b><span>${esc(english() ? pe(p) : pz(p))}</span></a>`; }).join("")}</td>`;
      };
      return `${back("dash", "入診考", "Clinic Entry Exam")}<h3>${pair("穴位分類對照", "Point category comparison")}</h3>
        <div class="cee-groups">${Object.entries(TABLES).map(([k, v]) => `<button type="button" data-cee="table" data-val="${k}" aria-pressed="${st.table === k}">${pair(...v.label)}</button>`).join("")}</div>
        <div class="cee-tools"><button type="button" data-cee="cover" aria-pressed="${st.cover}">${st.cover ? text("顯示全部答案", "Show all answers") : text("遮住答案自測", "Hide answers")}</button></div>
        <div class="cee-scroll" tabindex="0" role="region" aria-label="${text("對照表", "Comparison table")}"><table class="cee-table"><thead><tr><th scope="col">${organ ? pair("臟腑", "Organ") : pair("經", "Channel")}</th>${t.cols.map(c => `<th scope="col">${head(c)}</th>`).join("")}</tr></thead>
        <tbody>${lines.map(l => `<tr><th scope="row">${pair(...l.label)}</th>${t.cols.map(c => cell(c, l.key)).join("")}</tr>`).join("")}</tbody></table></div>
        ${flow ? `<p class="cee-src">${text("同一格有兩個穴，是兩份課件寫法不同。", "Two points in one cell mean the two handouts differ.")} ${esc(src(course.entryExit.source))} · ${esc(src(course.entryExit.other))}</p>` : ""}`;
    }

    /* ── 潔針 ── */
    function safety() {
      const d = domain("cee.cnt_safety");
      return `${back("dash", "入診考", "Clinic Entry Exam")}<h3>${pair("潔針與臨床安全", "CNT & clinical safety")}</h3>
        <p class="cee-gap"><strong>${text("還沒有可以背的內容。", "No study content yet.")}</strong><br>${d?.gap_zh ? show(d.gap_zh, "") : ""}</p>
        <p>${text("這一類要等潔針技術手冊原書核對過才會出題。現在請讀課件原檔。", "Questions will be added after the CNT manual has been checked. Use the course files for now.")}</p>
        ${d ? `<ul>${list(d.course_sources).map(s => `<li>${esc(s.split("/").pop())}</li>`).join("")}</ul>` : ""}
        <p>${text("單一穴位的針刺注意事項在每張穴位卡最上方。", "Needling precautions for each point are at the top of its card.")} <a href="#ws/acu">${text("開穴位", "Open acupoints")} →</a></p>`;
    }

    /* ── 按部位走 SWCS ── */
    const byId = kind => { const m = new Map(list(K[kind]?.records).filter(live).map(r => [r.id, r])); return id => m.get(id); };
    let condOf, symOf;
    const cond = id => (condOf || (condOf = byId("conditionCanon")))(id), sym = id => (symOf || (symOf = byId("symptoms")))(id);
    const condsOf = e => list(e.supports_condition_ids).map(cond).filter(Boolean);
    const symsOf = c => list(c.sign_symptom_ids).map(sym).filter(Boolean);
    const uniq = rowsIn => [...new Map(rowsIn.map(r => [r.id, r])).values()];
    const condLink = c => `<button type="button" data-cond="${esc(c.id)}">${show(c.name_zh, c.name_en)} →</button>`;
    const examLink = e => `<button type="button" data-exam="${esc(e.id)}">${show(e.name_zh, e.name_en)} →</button>`;
    const none = (zh, en) => `<p class="cee-gap">${pair(zh, en)}</p>`;
    /* 走到警訊這一步就是要看警訊,不再多按一次 */
    const openFlags = c => (ctx.api.redFlagsHtml?.(c) || "").replace(/^<details/, "<details open");
    // 張數從卡片現算。延伸卡已上線,但這一頁還沒有教材或測驗(D42:跟 Core 50 分開計)
    const extensionCount = () => list(K.clinicalExams?.records).filter(r => r.tier==="clinical_extension" && live(r)).length;
    function tiers(active="") {
      const exams=ctx.exams(), marks=progress.read(), learned=exams.filter(e=>marks["exam|"+e.id]?.s==="learned").length;
      const unavailable=progress.error()==="unreadable";
      const {answered=0,correct=0}=ctx.quizStats?.() || {};
      const tier=(id,title,stats)=>`<button type="button" data-cee="tier" data-val="${id}" ${active?`aria-pressed="${id===active}"`:""}>
        <strong>${title}</strong>${stats}</button>`;
      return `<div class="cee-tiers" role="group" aria-label="SWCS">
        ${tier("core",pair("核心考試 — 50","Core Examination — 50"),`
          ${unavailable ? `<span>${pair("無法讀取本機進度","Device progress unavailable")}</span>` : `
          <span>${progress.error()?pair("本頁已學","Learned this session"):pair("本機已學","Learned on device")} <b>${learned} / 50 · ${learned*2}%</b></span>
          <progress max="50" value="${learned}" aria-label="${text("核心考試進度","Core examination progress")}"></progress>`}
          <small>${pair("答對／作答","Session correct / answered")} <b>${correct} / ${answered}</b></small>`)}
        ${tier("extension",pair("臨床延伸 — "+extensionCount(),"Clinical Extension — "+extensionCount()),`
          <span>${pair("可從搜尋開啟","Open from search")}</span>
          <small>${pair("本頁暫無教材或測驗","No lessons or quizzes here yet")}</small>`)}
      </div>`;
    }
    function swcs() {
      const exams = ctx.exams(), inRegion = id => exams.filter(e => EXAM_REGION[e.region] === id);
      const title = `<button type="button" class="cee-back" data-cee="page" data-val="dash">← ${pair("入診考","Clinic Entry Exam")}</button>
        <h3>${pair("西醫臨床 1–3", "SWCS 1–3")}</h3>${tiers(st.tier)}`;
      if(st.tier==="extension")return title+`<p class="cee-gap" role="status">${pair("臨床延伸檢查卡已上線，在「搜尋」輸入檢查名稱就能開啟。本頁暫不提供教材或測驗，也不計入核心考試的 50 張。","Clinical Extension cards are available. Search for an exam by name to open its card. This page has no lessons or quizzes for them yet, and they do not count toward the 50 Core cards.")}</p>`;
      const head = title+`
        ${exams.length<50?`<p class="cee-gap" role="status">${pair("可用核心卡","Core cards available")} ${exams.length} / 50</p>`:""}
        <div class="study-actions"><button type="button" data-go="browse">${pair("速查核心卡","Browse core cards")}</button>
        ${ctx.quizStats?.().ready?`<button type="button" data-go="start">${pair("核心自測 5 題","Core quiz · 5 questions")}</button>`:""}</div>
        <div class="cee-regions" role="group" aria-label="${text("身體部位 · Body region", "Body region")}">${SWCS.map(id => `<button type="button" data-cee="region" data-val="${id}" aria-pressed="${st.region === id}">${pair(...REGIONS[id])} · ${inRegion(id).length || pair("缺口", "Gap")}</button>`).join("")}</div>`;
      if (!st.region) return head + `<p>${pair("選擇部位，依序查看症狀、解剖、鑑別、檢查、判讀與警訊。","Choose a region to explore symptoms, anatomy, differential, exams, interpretation and red flags.")}</p>
        <p class="cee-gap">${pair("核心考試採用西醫臨床二的理學檢查卡。西醫臨床一技能和三的檢驗判讀請見國考準備。","Core cards cover SWCS 2. See Board Prep for SWCS 1 skills and SWCS 3 lab interpretation.")}</p>${ctx.courses()}`;
      const all = inRegion(st.region);
      if (!all.length) return head + none("這個部位還沒有理學檢查卡。", "No physical exam cards for this region yet.");
      const allConds = uniq(all.flatMap(condsOf)), symptoms = uniq(allConds.flatMap(symsOf));
      const picked = symptoms.find(s => s.id === st.symptom);
      const conds = allConds.filter(c => !picked || list(c.sign_symptom_ids).includes(picked.id));
      const linked = all.filter(e => condsOf(e).some(c => conds.includes(c))), loose = all.filter(e => !condsOf(e).length);
      const shownExams = picked ? linked : all;
      const steps = [
        ["symptom", "症狀", "Symptom", symptoms.length, () => symptoms.length ? `<p>${pair("選一個症狀，下面各步只留有連結的。", "Pick a symptom to narrow the next steps to linked records.")}</p><div class="cee-groups">${symptoms.map(s => `<button type="button" data-cee="symptom" data-val="${esc(s.id)}" aria-pressed="${picked === s}">${show(s.name_zh, s.name_en)}</button>`).join("")}</div>${picked ? `<button type="button" data-sym="${esc(picked.id)}">${pair("看症狀卡", "Symptom card")} →</button>` : ""}` : none("這個部位的病症卡還沒有連到症狀。", "Condition cards for this region have no linked symptoms.")],
        ["anatomy", "解剖", "Anatomy", pair("缺口", "Gap"), () => none("檢查卡沒有獨立的解剖欄位，解剖資料檔也還是空的。先看每項檢查「提示」的構造。", "Exam cards have no anatomy field, and the anatomy files are still empty. See the structure named under each exam.") + `<ul>${shownExams.map(e => `<li>${show(e.name_zh, e.name_en)} — ${show(e.screens_for_zh, e.screens_for_en)}</li>`).join("")}</ul>`],
        ["ddx", "鑑別", "Differential", conds.length, () => conds.length ? `<p>${pair("只列檢查卡已經連好的病症，不是完整鑑別，也不是診斷。", "Only conditions already linked from exam cards. Not a full differential or a diagnosis.")}</p><ul class="cee-links">${conds.map(c => `<li>${condLink(c)}</li>`).join("")}</ul>` : none("沒有連到病症。", "No linked conditions.")],
        ["exam", "檢查", "Physical exam", shownExams.length, () => `<ul class="cee-links">${shownExams.map(e => `<li>${examLink(e)}${condsOf(e).length ? "" : `<small>${pair("沒有連到病症", "No condition link")}</small>`}</li>`).join("")}</ul>${picked && loose.length ? `<p class="cee-src">${pair("另外", "Another")} ${loose.length} ${pair("張沒有連到病症，取消症狀篩選就看得到。", "exams have no condition link. Clear the symptom to see them.")}</p>` : ""}
          <button type="button" data-cee="deal" data-val="${esc(shownExams.map(e => "exam|" + e.id).join("\n"))}">${pair("用這組翻卡", "Flashcards from this set")} · ${shownExams.length}</button>`],
        ["read", "判讀", "Interpretation", shownExams.length, () => shownExams.map(e => `<details><summary>${show(e.name_zh, e.name_en)}</summary>${examBody(e)}</details>`).join("")],
        ["flags", "警訊", "Red flags", "", () => {
          const act = shownExams.filter(e => e.if_positive), withFlags = conds.map(c => [c, openFlags(c)]);
          return `${act.map(e => `<div class="kv-alert"><strong>${show(e.name_zh, e.name_en)}</strong> ${show(e.if_positive.context_zh, e.if_positive.context_en)}<br>${show(e.if_positive.text_zh, e.if_positive.text_en)}</div>`).join("")}
            ${withFlags.map(([c, html]) => `<div class="cee-flags"><strong>${show(c.name_zh, c.name_en)}</strong>${html || none("這張病症卡還沒有警訊資料。沒有資料不等於安全。", "No red flags entered on this card. Missing data does not mean safe.")}</div>`).join("")}
            ${!act.length && !conds.length ? none("沒有連到警訊。沒有資料不等於安全。", "No linked red flags. Missing data does not mean safe.") : ""}`; }]
      ];
      return `${head}${picked ? `<p class="study-selection cee-picked">${show(picked.name_zh, picked.name_en)} <button type="button" data-cee="symptom" data-val="${esc(picked.id)}">${pair("取消篩選", "Clear")}</button></p>` : ""}
        <div class="cee-steps">${steps.map(([k, zh, en, n, body], i) => fold("step", k, `${i + 1}. ${pair(zh, en)}`, n, st.step === k, body)).join("")}</div>`;
    }

    /* ── 西醫鑑別 ── */
    let ddxIndex;
    function symptomIndex() {
      if (ddxIndex) return ddxIndex;
      const m = new Map();
      for (const c of list(K.conditionCanon?.records).filter(live)) for (const s of symsOf(c)) m.set(s, [...(m.get(s) || []), c]);
      return ddxIndex = [...m].filter(([, cs]) => cs.length > 1).sort((a, b) => b[1].length - a[1].length || a[0].name_en.localeCompare(b[0].name_en));
    }
    function ddx() {
      const index = symptomIndex(), current = index.find(([s]) => s.id === st.ddx);
      return `${back("dash", "入診考", "Clinic Entry Exam")}<h3>${pair("西醫鑑別診斷", "Biomedical differential diagnosis")}</h3>
        <p>${text("選症狀，先自己說出可能的病症，再對答案。只列病症卡已經連好的，不是完整鑑別。", "Choose a symptom, name the possible conditions, then check. Lists only linked cards, not a full differential.")}</p>
        <select id="ceeDdx" aria-label="${text("症狀", "Symptom")}"><option value="">${text("選症狀", "Choose a symptom")}</option>${index.map(([s, cs]) => `<option value="${esc(s.id)}"${s.id === st.ddx ? " selected" : ""}>${esc(english() ? s.name_en : `${s.name_zh} · ${s.name_en}`)} (${cs.length})</option>`).join("")}</select>
        ${current ? (st.shown.has("ddx|" + st.ddx) ? `<button type="button" data-sym="${esc(st.ddx)}">${text("症狀卡：該問什麼", "Symptom card: what to ask")} →</button>
          ${current[1].map(c => `<article class="cee-case"><strong>${show(c.name_zh, c.name_en)}</strong><p>${show(c.summary_zh, c.summary_en)}</p>${openFlags(c) || none("這張病症卡還沒有警訊資料。沒有資料不等於安全。", "No red flags entered on this card. Missing data does not mean safe.")}${condLink(c)}</article>`).join("")}` :
          `<p><button type="button" data-cee="reveal" data-val="ddx|${esc(st.ddx)}">${text("看答案", "Show answer")} · ${current[1].length} ${text("個病症", "conditions")}</button></p>`) : ""}`;
    }

    /* ── 證型 ── */
    function patterns() {
      const names = new Map(list(K.patternFamilyVocabulary?.records).map(f => [f.id, [f.name_zh, f.name_en]]));
      const lib = new Map(list(K.patternLibrary?.records).map(r => [r.id, r])), groups = new Map();
      for (const i of by(x => x.type === "pattern")) { const f = lib.get(i.pattern).pattern_family; groups.set(f, [...(groups.get(f) || []), i]); }
      return `${back("dash", "入診考", "Clinic Entry Exam")}<h3>${pair("中醫證型鑑別", "TCM pattern differentiation")}</h3>
        <p>${text("先回想主症、舌、脈、治則，再展開對答案。", "Recall key signs, tongue, pulse and principle, then open to check.")} <a href="#ws/comparison">${text("看鑑別表", "Comparison tables")} →</a></p>
        ${[...groups].sort((a, b) => b[1].length - a[1].length).map(([f, group]) => fold("family", f, pair(...(names.get(f) || [f, f])), group.length, st.family === f, () =>
          `<div class="cee-tools"><button type="button" data-cee="deal" data-val="${esc(group.map(i => i.id).join("\n"))}">${text("用這組翻卡", "Flashcards from this set")} · ${group.length}</button></div>` +
          group.map(i => fold("pattern", i.pattern, show(lib.get(i.pattern).name_zh, lib.get(i.pattern).name_en), { learned: "✓", review: "↻" }[progress.state(i.id)] || "", st.pattern === i.pattern, () => answer(i) + original(i) + mark(i))).join(""))).join("")}`;
    }

    /* ── 翻卡 ── */
    const TYPES = { cat: ["特定穴", "Point categories"], course: ["四總、四海、出入穴、天窗", "Command, seas, entry & exit, windows"], loc: ["穴位定位", "Point locations"],
      exam: ["理學檢查", "Physical exams"], pattern: ["證型", "TCM patterns"], mine: ["我問過的問題", "Questions I asked"] };
    const pool = () => [...items(), ...mineItems()].filter(i => (!st.filter.type || i.type === st.filter.type) && (!st.filter.channel || i.channel === st.filter.channel) &&
      (!st.filter.region || i.region === st.filter.region) && (!st.filter.due || progress.state(i.id) === "review"));
    function deal(group, size = 10) {
      const all = progress.read(), rank = i => ({ review: 0, learned: 2 })[all[i.id]?.s] ?? 1;
      const cards = group.map(i => [rank(i), (ctx.random || Math.random)(), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, size).map(x => x[2].id);
      st.deck = cards.length ? { cards, at: 0, open: false, known: 0, missed: [], group: group.map(i => i.id) } : null;
      st.page = "cards";
    }
    function cards() {
      const d = st.deck, head = back("dash", "入診考", "Clinic Entry Exam");
      if (d && d.at < d.cards.length) {
        const item = find(d.cards[d.at]);
        return `${head}<div class="cee-card"><p>${d.at + 1} / ${d.cards.length} · ${text(...TYPES[item?.type || "cat"])}</p>
          ${item ? `<h3>${show(...item.q)}</h3>${d.open ? `<div class="cee-answer" role="status" tabindex="-1">${answer(item)}</div>${original(item)}
            <div class="cee-grade"><button type="button" data-cee="again">↻ ${text("還不熟", "Not yet")}</button><button type="button" data-cee="know">✓ ${text("記得", "Got it")}</button></div>` :
            `<button type="button" class="cee-flip" data-cee="flip">${text("看答案", "Show answer")}</button>`}` : `<p>${text("這一題的來源已經不在，跳過。", "The source of this card is gone.")}</p><button type="button" data-cee="skip">${text("下一題", "Next")}</button>`}
          <button type="button" class="cee-stop" data-cee="stop">${text("結束這一輪", "End this round")}</button></div>`;
      }
      if (d) return `${head}<div class="cee-card"><h3>${text("這一輪", "This round")} · ${d.known} / ${d.cards.length}</h3>
        ${d.missed.length ? `<button type="button" data-cee="deal" data-val="${esc(d.missed.join("\n"))}">${text("重練還不熟的", "Repeat missed")} · ${d.missed.length}</button>` : ""}
        <button type="button" data-cee="deal" data-val="${esc(d.group.join("\n"))}">${text("同一組再十題", "Ten more from this set")}</button><button type="button" data-cee="stop">${text("換一組", "Change set")}</button>${notice()}</div>`;
      const group = pool(), select = (key, all, options) => `<label>${text(...all)}<select data-cee-filter="${key}"><option value="">${text("全部", "All")}</option>${options.map(([v, l]) => `<option value="${esc(v)}"${st.filter[key] === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
      const label = v => english() ? v[1] : v.join(" · ");
      return `${head}<h3>${pair("翻卡練習", "Flashcards")}</h3><div class="cee-filters">
        ${select("type", ["類別", "Topic"], Object.entries(TYPES).filter(([k]) => k !== "mine" || mine().length).map(([k, v]) => [k, label(v)]))}
        ${select("channel", ["經絡", "Channel"], [...CHANNELS, "GV", "CV"].map(c => [c, label(short(c))]))}
        ${select("region", ["部位", "Body region"], Object.entries(REGIONS).map(([k, v]) => [k, label(v)]))}
        <label class="cee-check"><input type="checkbox" data-cee-filter="due"${st.filter.due ? " checked" : ""}> ${text("只練待複習", "Review items only")}</label></div>
        <p role="status">${tally(group)}</p>
        <button type="button" class="cee-flip" data-cee="begin"${group.length ? "" : " disabled"}>${group.length ? text("開始", "Start") + " · " + Math.min(10, group.length) : text("這個組合沒有題目", "No cards for this combination")}</button>${notice()}`;
    }

    /* ── 事件 ── */
    const PAGES = { dash, tree, compare, safety, swcs, ddx, patterns, cards };
    const toggle = (key, val) => { st[key] = st[key] === val ? "" : val; };
    function click({ cee: action, val }) {
      const top = { top: true };
      if (action==="tier") {
        st.page="swcs";
        st.tier=val==="extension"?"extension":"core";
        return {focus:'[data-cee="tier"][aria-pressed="true"]'};
      }
      if (action === "page") {
        if(val==="swcs")st.tier="core";
        if (val === "channels") Object.assign(st, { page: "tree", branch: "channels", node: "", leaf: "" });
        else st.page = PAGES[val] ? val : "dash";
        st.shown.clear();
        return top;
      }
      if (action === "branch") { toggle("branch", val); st.node = st.leaf = ""; }
      else if (action === "node") { toggle("node", val); st.leaf = ""; }
      else if (action === "family") { toggle("family", val); st.pattern = ""; }
      else if (["leaf", "step", "pattern", "symptom"].includes(action)) toggle(action, val);
      else if (action === "region") { toggle("region", val); st.symptom = ""; st.step = "symptom"; }
      else if (action === "table") st.table = TABLES[val] ? val : "shu";
      else if (action === "cover") { st.cover = !st.cover; st.shown.clear(); }
      else if (action === "reveal") st.shown.add(val);
      else if (action === "learned" || action === "review") progress.set(val, progress.state(val) === action ? "" : action);
      else if (action === "deal") { deal(val.split("\n").map(find).filter(Boolean)); return top; }
      else if (action === "due") { deal([...items(), ...mineItems()].filter(i => progress.state(i.id) === "review")); return top; }
      else if (action === "mine") { deal(mineItems()); return top; }
      else if (action === "begin") { deal(pool()); return top; }
      else if (action === "stop") { st.deck = null; return top; }
      else if (action === "flip") { st.deck.open = true; return { focus: ".cee-answer" }; }
      else if (["know", "again", "skip"].includes(action)) {
        const d = st.deck, id = d.cards[d.at];
        if (action === "know") { d.known++; progress.set(id, "learned"); }
        if (action === "again") { d.missed.push(id); progress.set(id, "review"); }
        d.at++; d.open = false;
        return top;
      } else return null;
      return { focus: `[data-cee="${action}"][data-val="${root.CSS?.escape ? root.CSS.escape(val || "") : val}"]` };
    }
    function change(target) {
      if (target.id === "ceeDdx") { st.ddx = target.value; st.shown.clear(); return { focus: "#ceeDdx" }; }
      const key = target.dataset?.ceeFilter;
      if (!key) return null;
      st.filter[key] = key === "due" ? target.checked : target.value;
      return { focus: `[data-cee-filter="${key}"]` };
    }
    return { tiers, view: () => `<section class="cee">${PAGES[st.page]()}</section>`, click, change, progress, items, state: st, reset: () => { st.page = "dash"; } };
  }

  root.AcuTingCee = { create, makeProgress, KEY, REGION_OF, EXAM_REGION, SWCS };
})(globalThis);
