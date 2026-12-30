/* auto-link.js — 從 SOAP 自由文字補「結構化連結」(2026-12-01 Ting:「Auto-link points/herbs」)。
 *
 * 為什麼:她的 83 筆 SOAP 幾乎全是匯入的自由文字 —— 用穴連到穴位卡 1/83、方劑連到方劑卡 4/83。
 * 診務回顧、交互檢查、半年開藥回顧、成效統計全靠這些連結,等於在空資料上跑。
 *
 * 規則(寧可不連,也不要連錯 —— 連錯的穴位/藥會被當成「病歷寫的」):
 *   - 只加不刪:原本的連結一個不動,新的併進去(ledger-pipeline-and-union-writes)。
 *   - 只連知識庫裡真的有、且沒退役的卡。
 *   - 穴位:十四經代號(雜寫法 Liv 3 / P6 / UB 40 / Ren 12, 6 都收)、董氏 77.17 → T77.17、
 *     穴名(中文或拼音)要「整個詞」對到「唯一一個」穴位才算;一名多穴 → 不連、列出來。
 *     奇穴 M 代號(M-HN-06 = EX-HN4)只認有來源的對照表 M_CODE_ALIASES;代號跟同處的名字對到不同卡 → 不連。
 *   - 中藥/方劑:每一味(逗號或劑量數字隔開)要「整個」等於一張卡的名稱才算。
 *     Zhi Chuan Wu 不會被切成 Chuan Wu(炮製與生品是兩回事);對不到的列出來給她看。
 *   - 有日期開頭的歷史方、「For …」「Repeat …」說明行、標明「沒確認這次有開」的處方(unconfirmedRx)→ 不連。
 * 零 DOM、node 可 require;真值表 scripts/validate-auto-link.js。 */
(function (global) {
  "use strict";
  const str = (v) => (v === null || v === undefined ? "" : String(v));
  const arr = (v) => (Array.isArray(v) ? v : []);
  // 拼音比對鍵:去聲調、去空白連字號撇號、小寫
  const compact = (s) => str(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s\-'’·.]+/g, "");
  const zhKey = (s) => str(s).replace(/[\s(（].*$/, "").replace(/穴$/, "").trim();

  // 穴位代碼的換算只有一份:js/point-code.js。沒載到就大聲壞,不要默默少認一半寫法。
  const POINT = global.AcuTingPointCode || (typeof require === "function" ? require("./point-code.js") : null);
  if (!POINT) throw new Error("point-code.js 沒載到,穴位代碼認不出來。請重新整理。");
  const STD_RE = new RegExp(`(?<![A-Za-z])(${POINT.TEXT_PREFIX})\\s?-?(\\d{1,2})(?!\\.?\\d)`, "gi");

  // 只能手動選的穴:EX-UE18 肩前。SOL 2026-12-29 裁定只核准當學習卡(針刺方向與深度、艾灸 HOLD,自動選穴禁止),
  // 所以不進索引:病歷寫「肩前」照樣顯示原文、列為對不到,要連由人在穴位選單自己選。解除要有新的臨床安全裁定。
  const MANUAL_ONLY = new Set(["EX-UE18"]);

  /** points: [{code, nameZh, pinyin, review_status}] —— app.js 的 points(含董氏 T77.17、經外奇穴、耳穴) */
  function buildPointIndex(points) {
    const codes = new Set();
    const byName = new Map();   // key → Set(code)
    const add = (k, code) => { if (!k) return; if (!byName.has(k)) byName.set(k, new Set()); byName.get(k).add(code); };
    for (const p of arr(points)) {
      if (!p || !p.code || p.review_status === "deprecated" || MANUAL_ONLY.has(p.code)) continue;
      codes.add(p.code);
      const zh = str(p.nameZh || p.name_zh);
      add("zh:" + zhKey(zh), p.code);
      if (zh.length >= 4 && /[一二三四五六七八九十]穴$/.test(zh)) add("zh:" + zh.slice(0, -2), p.code);   // 婦科五穴 → 婦科;同名多穴會變成「不確定」
      add("py:" + compact(p.pinyin), p.code);
    }
    return { codes, byName };
  }
  // ── M 代號(O'Connor & Bensky 的奇穴編號)→ 本庫 WHO EX 代號 —— 2026-12-11 ──
  // 病歷寫「M-HN-06 / 魚腰」,卡用 EX-HN4:12/10 匯入試跑有 4/15、1/16 個穴只因代號系統不同而對不到。
  // 每一列都要有 repo 內來源:EX 卡自己的 pointIdentityZh 寫了這個 M 代號;pdf = 課件
  // curriculum/acupoints/Techniques 3 points.pdf#p<頁>(也列這個代號的才填)。
  // scripts/validate-auto-link.js 逐列核對來源真的這樣寫,並反掃卡上宣告的 M 代號沒有漏列。
  // 沒有來源的不列、不猜:M-UE-48 肩前(卡是 EX-UE18,只能手動選,見 MANUAL_ONLY)、M-LE-*(下肢奇穴卡沒寫 M 代號)照舊列為對不到。
  // names = 來源寫在這個 M 代號旁的別名(卡名以外,例 M-HN-14 鼻通 = 上迎香);
  //         只在同一行寫了這個 M 代號時才認,單獨寫「鼻通」不連。
  const M_CODE_ALIASES = [
    { m: "M-HN-1", ex: ["EX-HN1"], pdf: 12 },
    { m: "M-HN-3", ex: ["EX-HN3"], pdf: 8 },
    { m: "M-HN-6", ex: ["EX-HN4"], pdf: 9 },
    { m: "M-HN-8", ex: ["EX-HN7"] },
    { m: "M-HN-9", ex: ["EX-HN5"], pdf: 9 },
    { m: "M-HN-10", ex: ["EX-HN6"] },
    { m: "M-HN-13", ex: ["EX-HN14"] },
    { m: "M-HN-14", ex: ["EX-HN8"], pdf: 9, names: ["鼻通", "Bitong"] },
    { m: "M-HN-18", ex: ["EX-HN19"] },
    { m: "M-HN-20", ex: ["EX-HN12", "EX-HN13"] },   // AD 把金津玉液合成一碼:只寫代號分不出哪一個 → 要靠名字
    { m: "M-HN-30", ex: ["EX-HN15"], names: ["Bailao"] },
    { m: "M-CA-18", ex: ["EX-CA1"], pdf: 13 },
    { m: "M-BW-1", ex: ["EX-B1"] },
    { m: "M-BW-12", ex: ["EX-B3"], names: ["胰俞", "Yishu"] },
    { m: "M-BW-16", ex: ["EX-B4"] },
    { m: "M-BW-24", ex: ["EX-B7"] },
    { m: "M-BW-25", ex: ["EX-B8"], names: ["Shiqizhuixia"] },
    { m: "M-BW-29", ex: ["EX-B9"] },
    { m: "M-BW-35", ex: ["EX-B2"], pdf: 6 },
    { m: "M-UE-1", ex: ["EX-UE11"] },
    { m: "M-UE-9", ex: ["EX-UE10"] },
    { m: "M-UE-15", ex: ["EX-UE5"] },
    { m: "M-UE-16", ex: ["EX-UE4"] },
    { m: "M-UE-22", ex: ["EX-UE9"] },
    { m: "M-UE-24", ex: ["EX-UE8"], names: ["落枕穴", "Luozhen"] },
    { m: "M-UE-29", ex: ["EX-UE2"] },
    { m: "M-UE-46", ex: ["EX-UE1"] },
  ];
  // 卡上提到、但刻意不列的 M 代號(驗證器反掃時,卡上宣告的每個 M 代號都要在上表或這裡)
  const M_CODE_EXCLUDED = {
    "M-BW-17": "EX-B12 坐骨:AD 頁面正文是 N-BW-17,只有搜尋標題顯示 M-BW-17 —— 來源自相矛盾,不連",
  };
  // M-HN-06 ≡ M-HN-6;M-LE-16a 這種子穴不算 M-LE-16(後面不准黏字母或數字)
  const M_RE = /(?<![A-Za-z])M-(HN|UE|LE|BW|CA)-0*(\d{1,3})(?![\dA-Za-z])/gi;
  const M_PAIR = /^M-(HN|UE|LE|BW|CA)-0*(\d{1,3})\s*\/\s*([^,;、，；/]+)$/i;   // 「M-HN-14 / 鼻通 (B)」一行一穴
  const mCodeKey = (sec, num) => `M-${String(sec).toUpperCase()}-${Number(num)}`;
  const M_ROWS = new Map(M_CODE_ALIASES.map((r) => [r.m, r]));

  // 2026-12-02 Phase A4:只做有把握的寫法正規化(代碼系統對照只用上面有來源的表,不在這裡猜)
  //   - 異體字:巿(fú)常被打成 市 的樣子 → 風巿 = 風市
  //   - 舊名多一個「俞」:膏肓俞 = 膏肓(原名對不到時才試)
  //   - 「M-HN-1 四神聰」這種「別的代碼 + 中文名」:拿中文名去對
  const VARIANT_CHARS = [["巿", "市"]];
  function nameKeysOf(token) {
    const t = String(token || "");
    const cjk = (t.match(/[一-鿿]+/g) || []).join("");
    const bases = [t];
    if (cjk && cjk !== t) bases.push(cjk);
    const out = [];
    for (const b of bases) {
      let v = b;
      for (const [from, to] of VARIANT_CHARS) v = v.split(from).join(to);
      out.push(b, v);
      if (/俞$/.test(zhKey(v))) out.push(zhKey(v).replace(/俞$/, ""));
    }
    return [...new Set(out)];
  }
  // 「Set 1 (15 min):」「Set 1 — 15 minutes:」「Set 2: 」都是標題,不是穴位
  const SET_HEAD = /^\s*Set\s*\d+\s*(?:[:：—–]\s*)?(?:[（(]?\s*\d+\s*min(?:ute)?s?\s*[)）]?|duration not documented)?\s*[:：]?\s*/i;
  // 穴名前後的左右、括號、針數;只在原字對不到時才拿掉再試一次
  function bareName(token) {
    return str(token).replace(/[（(][^（）()]*[)）]/g, " ").replace(/[.。]+\s*$/, "").trim()
      .replace(/^(?:(?:left|right|bilateral|bil|master tung)\b\.?|左側?|右側?|雙側)\s*/i, "")
      .replace(/\s*(?:\b(?:left|right|bilateral(?:ly)?|bil|[LRB])\b\.?|\b\d+\s*needles?|左側?|右側?|雙側)\s*$/i, "").trim()
      // 穴名後面的脊椎節段(「Hua Tuo Jia Ji L3–L5」「華佗夾脊 C3-C7」)—— 2026-12-08
      .replace(/\s*\b[CTLS]\d{1,2}\s*(?:(?:[–\-~至到]|to)\s*[CTLS]?\d{1,2})?\s*$/i, "").trim();
  }
  function nameLookup(idx, token) {
    const hit = nameLookup1(idx, token), bare = hit ? "" : bareName(token);
    return hit || (bare && bare !== str(token).trim() ? nameLookup1(idx, bare) : null);
  }
  function nameLookup1(idx, token) {
    for (const t of nameKeysOf(token)) {
      for (const k of ["zh:" + zhKey(t), "py:" + compact(t)]) {
        const hit = idx.byName.get(k);
        if (hit && hit.size === 1) return { code: [...hit][0] };
        if (hit && hit.size > 1) return { ambiguous: [...hit] };
      }
    }
    return null;
  }

  /** → { codes:[...依出現順序], unmatched:[...], ambiguous:[{token, codes}] } */
  function linkPoints(text, idx) {
    const out = [], seen = new Set(), unmatched = [], ambiguous = [];
    const push = (c) => { if (!seen.has(c)) { seen.add(c); out.push(c); } };
    const tryCode = (pre, num) => {
      const canon = POINT.join(pre, num);
      return idx.codes.has(canon) ? canon : null;
    };
    const aliasName = (row, name) => {
      const n = bareName(name) || str(name).trim();
      return !!n && (row.names || []).some((a) => zhKey(a) === zhKey(n) || compact(a) === compact(n));
    };
    // 一個有來源的 M 代號(+ 同一處寫的名字)。名字對到別張卡 = 病歷自相矛盾 → 不連,兩個都列進 ambiguous;
    // 名字對不到任何卡(英文描述、側別)→ 照代號連;一碼多卡(M-HN-20)只寫代號 → 不猜。
    const resolveM = (row, rest, token) => {
      const targets = row.ex.filter((c) => idx.codes.has(c));
      if (!targets.length) { unmatched.push(token); return; }   // 卡退役或不在索引:只連真的有的卡
      const name = str(rest).replace(/[()（）[\]]/g, " ").replace(/\s+/g, " ").trim();
      let byName = [];
      if (name && aliasName(row, name)) byName = targets;
      else if (name) { const n = nameLookup(idx, name); byName = n ? (n.code ? [n.code] : n.ambiguous) : []; }
      const agree = byName.length ? targets.filter((c) => byName.includes(c)) : targets;
      if (agree.length === 1) push(agree[0]);
      else ambiguous.push({ token, codes: [...new Set([...targets, ...byName])] });
    };
    for (const rawLine of str(text).split(/\r?\n/)) {
      const line = rawLine.replace(SET_HEAD, "").trim();
      if (!line) continue;
      // 名字那段有數字(「M-HN-06 / ST2」「… 2 needles」)不走這條:逐 token 判,另一個代號才不會被默默吞掉
      const pair = M_PAIR.exec(line), pairRow = pair && !/\d/.test(pair[3]) && M_ROWS.get(mCodeKey(pair[1], pair[2]));
      if (pairRow) { resolveM(pairRow, pair[3], line); continue; }
      const lineRows = [...line.matchAll(M_RE)].map((x) => M_ROWS.get(mCodeKey(x[1], x[2]))).filter(Boolean);
      let lastPrefix = "";
      for (const tok0 of line.split(/[,;、，；]|\s\/\s|\//)) {
        const tok = tok0.replace(SET_HEAD, "").trim();
        if (!tok) continue;
        const hits = [];
        let m;
        STD_RE.lastIndex = 0;
        while ((m = STD_RE.exec(tok))) hits.push({ at: m.index, std: m });
        M_RE.lastIndex = 0;
        while ((m = M_RE.exec(tok))) hits.push({ at: m.index, mc: m, row: M_ROWS.get(mCodeKey(m[1], m[2])) });
        // 只有一個代號、而且是有來源的 M 代號:「M-HN-1 四神聰」「M-HN-06(Yuyao)」—— 代號跟旁邊的名字一起判
        if (hits.length === 1 && hits[0].row) {
          const h = hits[0];
          resolveM(h.row, tok.slice(0, h.at) + " " + tok.slice(h.at + h.mc[0].length), tok);
          continue;
        }
        // 一個 token 裡有經穴代號或有來源的 M 代號:各自照代號連(依出現順序),沒來源的 M 代號列為對不到
        if (hits.some((h) => h.std || h.row)) {
          for (const h of hits.sort((a, b) => a.at - b.at)) {
            if (h.std) { const c = tryCode(h.std[1], h.std[2]); if (c) { push(c); lastPrefix = h.std[1]; } else unmatched.push(h.std[0]); }
            else if (h.row) resolveM(h.row, "", h.mc[0]);
            else unmatched.push(h.mc[0]);
          }
          continue;
        }
        // 只有沒來源的 M 代號(M-UE-48)→ 往下照舊:拿旁邊的中文名去對(「M-HN-1 四神聰」舊規則),對不到就列出來
        const t = /^(\d{2}\.\d{1,2})(?:\s*\/.*)?$/.exec(tok) || /(?<![\d.])(\d{2}\.\d{1,2})(?!\.?\d)/.exec(tok);
        if (t) { const c = "T" + t[1]; if (idx.codes.has(c)) push(c); else unmatched.push(t[1]); continue; }
        // 「Ren 12, 6」的 6:沿用同一行前一個經絡字首
        if (/^\d{1,2}$/.test(tok) && lastPrefix) { const c = tryCode(lastPrefix, tok); if (c) push(c); else unmatched.push(lastPrefix + " " + tok); continue; }
        const n = nameLookup(idx, tok);
        if (n && n.code) { push(n.code); continue; }
        if (n && n.ambiguous) { ambiguous.push({ token: tok, codes: n.ambiguous }); continue; }
        // 來源寫在 M 代號旁的別名(鼻通 = M-HN-14):同一行寫了那個 M 代號才認
        const ar = lineRows.find((r) => aliasName(r, tok));
        if (ar) { resolveM(ar, "", tok); continue; }
        if (/[A-Za-z一-鿿]/.test(tok)) unmatched.push(tok);
      }
    }
    return { codes: out, unmatched, ambiguous };
  }

  const herbZh = (v) => str(v).trim().replace(/製/g, "制").replace(/痺/g, "痹");   // 異體字:製川烏 = 制川烏
  /** formulas / herbs: ACUTING_KNOWLEDGE.formulas.records / herbs.records */
  function buildHerbIndex(formulas, herbs) {
    const byKey = new Map();   // key → Set("formula.x" | "herb.y")
    const add = (k, id) => { if (!k) return; if (!byKey.has(k)) byKey.set(k, new Set()); byKey.get(k).add(id); };
    for (const r of [...arr(formulas), ...arr(herbs)]) {
      if (!r || !r.id || r.review_status === "deprecated") continue;
      // 「Zhi Chuan Wu / Chuan Wu」是兩個名字(2026-12-03:整串當一個名字,含烏頭鹼的川烏 / 草烏從沒連到過,也就沒跟西藥比對)
      for (const n of [r.pinyin, r.name_en, ...arr(r.aliases_en)]) for (const one of str(n).split(/\s+\/\s+/)) add("py:" + compact(one), r.id);
      for (const n of [r.name_zh, ...arr(r.aliases_zh)]) add("zh:" + herbZh(n), r.id);
    }
    return { byKey };
  }
  // 服法用語不是藥名(2026-12-02 A4:線上 81 項對不到的中藥裡 25 項是「每次、一天三次、熱水溶解…」)
  const NOISE = /\b(tid|bid|qd|qid|tib|dissolve|shake|serving|before use|hot water|each time|times?\/day|between meals|daily)\b|每次|每日|一天|一日|溶解|搖勻|服前|飯前|飯後|餐前|餐後|溫水|熱水|沖服|睡前|空腹/i;
  // 「沒確認這次有開」的寫法 —— 唯一正本,半年開藥回顧(rx-profile.js)也讀這一條。
  // 2026-12-08 修 bug:原本只認「not confirmed as issued」;另 6 診用「未核實X/XX新開」「not verified as a new X/XX order」
  // 「X/XX status unverified」標同一件事,照樣被連成那天開的藥,半年回顧也照算(最近半年 32 張裡 11 張是這種)。
  // 只認「開沒開」的說法;「劑量未核」「單位未記」不算(那些是有開、只是數字不確定)。
  const UNCONFIRMED_RX = [
    /not\s+(?:confirmed|verified)\s+as\b/i,                     // not confirmed as issued / as the X/XX order;not verified as a new … / as ordered
    /\b(?:status|order)\b[^\n.;]{0,40}\bunverified\b/i,         // X/XX status unverified;status as X/XX order unverified
    /(?:未核實?|待核|不代表確認|未確認|不確定)[^。\n]{0,14}(?:新開|續方|開方|開藥|有開|開出|處方狀態)/,
    /(?:新開|續方|開方|開藥|處方狀態)[^。\n]{0,14}(?:未核實?|待核|未確認)/,
  ];
  /** 處方原文 → "" (沒說沒確認)或原因字串(含原文片段,給回補清單看) */
  function unconfirmedRx(text) {
    const t = str(text);
    if (/not confirmed as issued/i.test(t)) return "病歷標明不確定這次有開(not confirmed as issued)";
    for (const re of UNCONFIRMED_RX) { const m = t.match(re); if (m) return `病歷標明不確定這次有開(原文「${m[0].trim().slice(0, 40)}」)`; }
    return "";
  }
  /** → { formulas:[], herbs:[], unmatched:[], ambiguous:[{token, ids}], skipped: "" } */
  function linkHerbs(text, idx) {
    const res = { formulas: [], herbs: [], unmatched: [], ambiguous: [], skipped: "" };
    const t = str(text);
    const why = unconfirmedRx(t);
    if (why) { res.skipped = why; return res; }
    const seen = new Set();
    for (const line of t.split(/\r?\n/)) {
      const l = line.trim();
      if (!l || /^\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(l) || /^(for|repeat)\b/i.test(l) || /:\s*$/.test(l)) continue;
      // 一味一項:逗號 / 頓號 / 劑量數字(含 g)都是分隔
      for (const item0 of l.split(/[,;、，；]|\s\d+(?:\.\d+)?\s*(?:g|gm|grams?)?\b\.?/i)) {
        const item1 = item0.replace(/^\s*\d+(?:\.\d+)?\s*(?:g|gm)?\s*/i, "").replace(/\s+\d+(?:\.\d+)?\s*(?:g|gm)?\s*$/i, "").trim();
        // 中文藥名之間只隔空白(「麥冬 酸棗仁」)→ 一味一項;有拉丁字母的不切(拼音本來就有空白)—— 2026-12-08
        for (const item of /[A-Za-z]/.test(item1) ? [item1] : item1.split(/\s+/)) {
        if (!item || NOISE.test(item) || !/[A-Za-z一-鿿]/.test(item)) continue;
        const hit = idx.byKey.get("py:" + compact(item)) || idx.byKey.get("zh:" + herbZh(item));
        if (!hit) { res.unmatched.push(item); continue; }
        if (hit.size > 1) { res.ambiguous.push({ token: item, ids: [...hit] }); continue; }
        const id = [...hit][0];
        if (seen.has(id)) continue;
        seen.add(id);
        (id.startsWith("formula.") ? res.formulas : res.herbs).push(id);
        }
      }
    }
    return res;
  }

  /** 一筆 SOAP → 要加的連結(只回新的;既有的不算)。不改輸入。 */
  /* prev = 這筆 SOAP 存檔前的樣子(表單編輯時給)。之前的文字就提過的不再自動加 —— 她手動刪掉的連結,
   * 每存一次就跑回來(2026-12-02 修 bug)。沒給 prev(新 SOAP、匯入、回補工具)= 全部照文字連。 */
  function planNote(note, pIdx, hIdx, prev) {
    const p = linkPoints(note && note.pointsUsed, pIdx);
    const h = linkHerbs(note && note.formulaHerbs, hIdx);
    const was = prev ? { p: linkPoints(prev.pointsUsed, pIdx), h: linkHerbs(prev.formulaHerbs, hIdx) } : null;
    const old = new Set(was ? [...was.p.codes, ...was.h.formulas, ...was.h.herbs] : []);
    const have = (k) => new Set([...arr(note && note[k]), ...old]);
    const newOf = (k, list) => { const s = have(k); return list.filter((x) => !s.has(x)); };
    return {
      addPoints: newOf("acupointLinks", p.codes), addFormulas: newOf("formulaLinks", h.formulas), addHerbs: newOf("herbLinks", h.herbs),
      unmatchedPoints: p.unmatched, ambiguousPoints: p.ambiguous, unmatchedHerbs: h.unmatched, ambiguousHerbs: h.ambiguous, herbSkipped: h.skipped,
    };
  }
  /** 併集套用(只加不刪)。回傳新的 note。 */
  function applyToNote(note, plan) {
    const u = (a, b) => [...arr(a), ...arr(b).filter((x) => !arr(a).includes(x))];
    return Object.assign({}, note, {
      acupointLinks: u(note.acupointLinks, plan.addPoints),
      formulaLinks: u(note.formulaLinks, plan.addFormulas),
      herbLinks: u(note.herbLinks, plan.addHerbs),
    });
  }
  /** 全部病例 → {rows:[{caseId, noteId, plan}], totals} ;只列有東西要加或有對不到的 */
  function planAll(cases, pIdx, hIdx) {
    const rows = [];
    const totals = { notes: 0, notesChanged: 0, points: 0, formulas: 0, herbs: 0, unmatched: 0 };
    for (const c of arr(cases)) {
      for (const n of arr(c && c.soapNotes)) {
        totals.notes++;
        const plan = planNote(n, pIdx, hIdx);
        const adds = plan.addPoints.length + plan.addFormulas.length + plan.addHerbs.length;
        const misses = plan.unmatchedPoints.length + plan.unmatchedHerbs.length + plan.ambiguousPoints.length + plan.ambiguousHerbs.length;
        if (adds) totals.notesChanged++;
        totals.points += plan.addPoints.length; totals.formulas += plan.addFormulas.length; totals.herbs += plan.addHerbs.length; totals.unmatched += misses;
        if (adds || misses || plan.herbSkipped) rows.push({ caseId: c.id, noteId: n.id, visitDate: str(n.visitDate), plan });
      }
    }
    return { rows, totals };
  }
  function applyAll(cases, planned) {
    const byNote = new Map(planned.rows.map((r) => [r.caseId + "\u0000" + r.noteId, r.plan]));
    return arr(cases).map((c) => {
      let changed = false;
      const notes = arr(c.soapNotes).map((n) => {
        const p = byNote.get(c.id + "\u0000" + n.id);
        if (!p || !(p.addPoints.length + p.addFormulas.length + p.addHerbs.length)) return n;
        changed = true;
        return applyToNote(n, p);
      });
      return changed ? Object.assign({}, c, { soapNotes: notes }) : c;
    });
  }

  const api = { compact, buildPointIndex, linkPoints, buildHerbIndex, linkHerbs, unconfirmedRx, planNote, applyToNote, planAll, applyAll,
    M_CODE_ALIASES, M_CODE_EXCLUDED, mCodeKey };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingAutoLink = api;
})(typeof window !== "undefined" ? window : globalThis);
