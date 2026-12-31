/* acu-sets.js — 針灸分組解析器(D39;docs/CLINICAL_RECORD_CONTRACT.md §4)。純函式:不碰 DOM、不碰儲存。
 *
 * 用途:SOAP 的 pointsUsed 是實際治療的正本(原文)。這支把原文解析成「畫面用的視圖」:
 *   parse(text, opts) → { grouped, sets:[{ index, label, minutes, minutesNote, items:[{ raw, text, code, nameZh, side, system, mapped }] }],
 *                         counts:{ sets, items, mapped, unmapped } }
 *
 * 規則(每條對一個會出事的情境):
 *   1. **原文永不改寫。** 解析結果只用來畫畫面與產生連結,從不寫回 pointsUsed;每個項目都帶 raw(原文那一段)。
 *   2. **對不到的照樣回傳。** 耳穴、影像取穴、阿是穴、描述性寫法 → mapped:false,畫面照樣顯示原文,不推成穴位。
 *   3. **分鐘數不是穴位。** 「Set 1: 15 mins」的 15 mins 是組別留針時間;「Duration not documented」記成 minutesNote。
 *   4. **側別只認括號。** (L) (R) (B) (Bilateral) (左) (右) (雙側);沒寫就是空字串 = 未記載,不推定。
 *   5. **散文不切。** 一行若不是一串穴位(例「Two Ashi points … , without electrical stimulation.」),整行當一個項目。
 *   6. 舊格式也吃:「Set 1 (15 min):」「Set 1 — Duration not documented:」「第1組 15 分:A、B;第2組 …」(含【…】前綴)、
 *      沒分組的逗號清單(整串放進 index 0 的未分組)。
 * 穴位代號由 js/auto-link.js 的 linkPoints 判定(同一套對照,不另抄);沒給 opts.index 就只分類、不連代號。
 * 真值表:scripts/validate-acu-sets.js(全部虛構)。 */
(function (global) {
  "use strict";
  const str = (v) => (v === null || v === undefined ? "" : String(v));

  const SET_EN = /^\s*Set\s*(\d+)\b([^:：]*)[:：]\s*(.*)$/i;
  const SET_ZH = /^\s*第\s*(\d+)\s*組([^:：]*)[:：]\s*(.*)$/;
  const MIN_ONLY = /^(\d+(?:\.\d+)?)\s*(?:mins?|minutes?|分鐘|分)\.?$/i;
  // 穴位代碼的換算只有一份:js/point-code.js。沒載到就大聲壞,不要默默少認一半寫法。
  const POINT = global.AcuTingPointCode || (typeof require === "function" ? require("./point-code.js") : null);
  if (!POINT) throw new Error("point-code.js 沒載到,穴位代碼認不出來。請重新整理。");
  const MIN_IN = /(\d+(?:\.\d+)?)\s*(?:mins?|minutes?|分鐘|分)(?![A-Za-z])/i;   // \b 碰到中文「分」不成立
  const NOT_DOC = /duration not documented|not documented|未記載/i;
  const SIDE_RE = /\s*[（(]\s*(L|R|B|Left|Right|Bilateral|Bilat\.?|左|右|雙側|双侧)\s*[)）]\s*/i;
  const SIDE_MAP = { l: "L", left: "L", "左": "L", r: "R", right: "R", "右": "R", b: "B", bilateral: "B", bilat: "B", "bilat.": "B", "雙側": "B", "双侧": "B" };
  const MERIDIAN = new RegExp(`^(?:${POINT.CHANNELS.join("|")})\\d+$`);
  // 「看起來像一個穴位」:經穴代號、奇穴代號、董氏編號、或 5 字以內的中文穴名(可帶括號備註)
  const POINTISH = new RegExp(String.raw`^(?:(?:${POINT.TEXT_PREFIX})\s?-?\d{1,2}\b|M-[A-Z]{2}-\d+|N-[A-Z]{2}-\d+|EX-[A-Z]{2,3}-?\d+|\d{1,2}\.\d{2,3}\b|[一-鿿]{1,5}(?:\s|$|[（(]))`, "i");

  function systemOf(text, code) {
    const t = str(text);
    if (/auricular|\bear\b|耳穴|耳/i.test(t)) return "ear";
    if (/scalp|motor (?:center|area)|頭皮|焦氏/i.test(t)) return "scalp";
    if (/a\s?shi|ashli|阿是/i.test(t)) return "ashi";
    if (/image|影像|對應取穴|correspond/i.test(t)) return "image";
    if (code && /^T\d/.test(code)) return "tung";
    if (/^\s*\d{1,2}\.\d{2,3}\b/.test(t)) return "tung";
    if (code && MERIDIAN.test(code)) return "meridian";
    if (code && /^EX-/.test(code)) return "extra";
    if (/^\s*(?:M-[A-Z]{2}-\d+|N-[A-Z]{2}-\d+|EX-[A-Z]{2,3}-?\d+)/i.test(t)) return "extra";
    return code ? "meridian" : "descriptive";
  }

  // 代號型(不含中文穴名):一行裡只要有一個,就是一串穴位清單(「SI3, SI4, Ling Gu, Da Bai」)
  const CODEISH = new RegExp(String.raw`^(?:(?:${POINT.TEXT_PREFIX})\s?-?\d{1,2}\b|M-[A-Z]{2}-\d+|N-[A-Z]{2}-\d+|EX-[A-Z]{2,3}-?\d+|\d{1,2}\.\d{2,3}\b)`, "i");
  // 散文:5 個以上英文字、或帶句號 / 冒號(「老師指導:…」「Observed by …:」)、或一長串中文 —— 整行不切,出處標記才不會被拆散
  const isProse = (t) => t.split(/\s+/).length >= 5 || /[。:：]/.test(t) || (t.match(/[一-鿿]/g) || []).length > 10;

  function splitLine(line) {
    if (/\s\/\s/.test(line)) return [line];             // 新格式:「LI-4 / 合谷 (L)」一行一穴
    const toks = line.split(/[,，、;；]/).map((s) => s.trim()).filter(Boolean);
    if (toks.length < 2 || toks.some(isProse)) return [line];
    return toks.some((t) => CODEISH.test(t)) || toks.every((t) => POINTISH.test(t)) ? toks : [line];
  }

  function itemOf(raw, opts) {
    let text = raw.trim(), side = "";
    const m = SIDE_RE.exec(text);
    if (m) { side = SIDE_MAP[m[1].toLowerCase()] || SIDE_MAP[m[1]] || ""; text = (text.slice(0, m.index) + " " + text.slice(m.index + m[0].length)).trim(); }
    else if (/\bbilateral(?:ly)?\b/i.test(text)) side = "B";
    let code = "";
    if (opts.index && opts.autoLink) {
      const r = opts.autoLink.linkPoints(text, opts.index);
      if (r.codes.length === 1 && !r.unmatched.length) code = r.codes[0];
      // 直接寫奇穴代號(EX-UE9):linkPoints 只認經穴字首 / 董氏編號 / 穴名,這裡補「索引裡真的有這個代號」
      const lead = /^(EX-[A-Z]{2,3}-?\d+)\b/i.exec(text);
      if (!code && lead && opts.index.codes && opts.index.codes.has(lead[1].toUpperCase())) code = lead[1].toUpperCase();
    }
    const zh = (/[一-鿿][一-鿿\s]*/.exec(text) || [""])[0].trim();
    const nameZh = zh || (code && opts.names && opts.names[code]) || "";
    return { raw, text, code, nameZh, side, system: systemOf(text, code), mapped: !!code };
  }

  function normalizeText(text) {
    return str(text)
      .replace(/【[^】]*】/g, "")                         // 【原記錄·分組】這類前綴
      .replace(/[;；]\s*(?=第\s*\d+\s*組|Set\s*\d+\b)/gi, "\n");   // 一行裡的「第1組 …;第2組 …」「…；Set 2: …」拆成多行
  }

  function parse(text, opts) {
    opts = opts || {};
    const sets = [];
    let cur = null;
    const open = (index, label, minutes, minutesNote) => { cur = { index, label, minutes, minutesNote, items: [] }; sets.push(cur); };
    for (const rawLine of normalizeText(text).split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      const h = SET_EN.exec(line) || SET_ZH.exec(line);
      if (h) {
        const head = h[2] || "", rest = (h[3] || "").trim();
        let minutes = null, note = "", body = rest;
        const mo = MIN_ONLY.exec(rest);
        if (mo) { minutes = Number(mo[1]); body = ""; }
        else { const mi = MIN_IN.exec(head); if (mi) minutes = Number(mi[1]); }
        if (minutes === null && NOT_DOC.test(head + " " + rest)) { note = "not_documented"; body = body.replace(NOT_DOC, "").trim(); }
        open(Number(h[1]), line.slice(0, line.length - rest.length).replace(/[:：]\s*$/, "").trim(), minutes, note);
        if (body) for (const t of splitLine(body)) cur.items.push(itemOf(t, opts));
        continue;
      }
      if (!cur) open(0, "", null, "");
      for (const t of splitLine(line)) cur.items.push(itemOf(t, opts));
    }
    const items = sets.reduce((n, s) => n + s.items.length, 0);
    const mapped = sets.reduce((n, s) => n + s.items.filter((i) => i.mapped).length, 0);
    return { grouped: sets.some((s) => s.index > 0), sets, counts: { sets: sets.filter((s) => s.index > 0).length, items, mapped, unmapped: items - mapped } };
  }

  /** 把解析結果寫回成交接檔 v1 的標準格式(只給「修改預覽」用:原文欄位要不要換成這個,由 Ting 核准)。 */
  function toCanonical(parsed) {
    const out = [];
    for (const s of parsed.sets) {
      if (s.index > 0) out.push(`Set ${s.index}:` + (s.minutes !== null ? ` ${s.minutes} mins` : s.minutesNote ? " Duration not documented" : ""));
      for (const i of s.items) out.push(i.raw.trim());
    }
    return out.join("\n");
  }

  const api = { parse, toCanonical, systemOf };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.AcuTingAcuSets = api;
})(typeof window !== "undefined" ? window : globalThis);
