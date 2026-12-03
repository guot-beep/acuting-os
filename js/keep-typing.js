/* keep-typing.js — 整頁重畫時留住打到一半的字;存檔時不蓋掉別台裝置剛寫的(2026-12-02 修 bug)。
 *
 * 月誌、活動義診、學習佇列都是「按任何按鈕就重畫整頁」,而且存檔時把整張表單送出去。於是:
 *   - 打到一半的心得,按旁邊一顆按鈕就不見;存檔失敗要她「再做一次」,字也已經沒了。
 *   - 兩台都開著同一個月,後存的把先存的整個蓋掉,兩邊都顯示「已存」。
 *
 * 用法:const typing = AcuTingKeepTyping.make();
 *   重畫之後 typing.after(root, keyOf)        keyOf(欄位) → 穩定的鍵;不管的欄位回 ""
 *   存檔時   typing.merge(key, 現在的值, 雲端現在的值, kind)   undefined = 這欄她沒改過,不要送
 *   存好 / 取消 typing.clear(鍵的開頭)
 * 基準 = 她開始改之前畫面上的值;中途重畫幾次都不變,所以看得出別台有沒有動過同一欄。真值表 scripts/test-keep-typing.js。 */
(function (global) {
  "use strict";
  const SEPARATOR = "\n\n――― 另一台裝置寫的 ―――\n";
  const norm = (s) => String(s == null ? "" : s).replace(/\r\n/g, "\n").trim();
  const valueOf = (el) => (el.type === "checkbox" ? !!el.checked : el.value);

  /** kind:text(預設,兩段都留)/ line(單行,用「｜」接)/ lines(一行一則,補上別台新增的行)/ value(日期、勾選:她這次選的為準) */
  function mergeValue(base, value, cur, kind) {
    if (typeof value === "boolean") return value === !!base ? undefined : value;
    const b = norm(base), v = norm(value), c = norm(cur);
    if (v === b) return undefined;
    if (kind === "value" || c === b || !c || v.includes(c)) return value;
    if (!v) return cur;                                   // 她清空、別台剛寫了新的:留別台的
    if (kind === "lines") {
      const had = new Set([...b.split("\n"), ...v.split("\n")].map((x) => x.trim()));
      return [v, ...c.split("\n").filter((x) => x.trim() && !had.has(x.trim()))].join("\n");
    }
    return kind === "line" ? `${v} ｜ ${c}` : v + SEPARATOR + c;
  }

  /** 還原表單草稿(病例 / SOAP):只放回她真的改過的欄位。draft / base / cur 都是 { 欄名: [值…] };
   *  base = 開始打字前表單上的值(舊版草稿沒有 → null)。cur = 現在存好的。kindOf(欄名) → "text" | "line" | ""(下拉、勾選、卡片連結)。
   *  兩邊都改過:文字兩段都留;不是文字的以存好的為準(不把存好的病歷倒回去)。rowsKey = 可重複列(不良反應、檢查)的 JSON 欄。 */
  function mergeFields(draft, base, cur, kindOf, rowsKey) {
    const eq = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
    const blank = (a) => !(a || []).some((x) => norm(x));
    const out = {};
    for (const k of Object.keys(draft || {})) {
      const d = draft[k] || [], b = base ? base[k] || [] : null, c = (cur || {})[k] || [];
      if (eq(d, c) || (b && eq(d, b)) || (!b && blank(d))) out[k] = c;
      else if ((b && eq(c, b)) || (!b && blank(c))) out[k] = d;
      else if (k === rowsKey) out[k] = [mergeRows(d[0], b && b[0], c[0])];
      else if (kindOf(k)) { const m = mergeValue(b ? b[0] : "", d[0], c[0], kindOf(k)); out[k] = [m === undefined ? c[0] : m]; }
      else out[k] = c;
    }
    return out;
  }
  function mergeRows(draft, base, cur) {
    const read = (s) => { try { return JSON.parse(s || "{}") || {}; } catch (_) { return {}; } };
    const D = read(draft), B = read(base), C = read(cur), out = Object.assign({}, C);
    for (const k of Object.keys(D)) {
      if (!Array.isArray(D[k])) continue;
      const set = (o) => new Set((Array.isArray(o[k]) ? o[k] : []).map((x) => JSON.stringify(x))), inD = set(D), inB = set(B), inC = set(C);
      out[k] = [...(C[k] || []).filter((x) => { const s = JSON.stringify(x); return !(inB.has(s) && !inD.has(s)); }), ...D[k].filter((x) => { const s = JSON.stringify(x); return !inB.has(s) && !inC.has(s); })];
    }
    return JSON.stringify(out);
  }

  function make() {
    const shown = new Map();      // 最近一次畫出來的原值(來自存好的資料)
    const typed = new Map();      // 她改過的:{ base, value }
    const bound = new WeakSet();
    return {
      after(root, keyOf) {
        for (const el of root.querySelectorAll("textarea, input, select")) {
          const k = keyOf(el);
          if (!k) continue;
          shown.set(k, valueOf(el));
          const t = typed.get(k);
          if (t) { if (el.type === "checkbox") el.checked = t.value; else el.value = t.value; }
        }
        if (bound.has(root)) return;
        bound.add(root);
        root.addEventListener("input", (ev) => {
          const k = keyOf(ev.target);
          if (!k) return;
          const t = typed.get(k);
          if (t) t.value = valueOf(ev.target); else typed.set(k, { base: shown.get(k), value: valueOf(ev.target) });
        });
      },
      base: (k) => (typed.has(k) ? typed.get(k).base : shown.get(k)),
      merge(k, value, cur, kind) { const b = this.base(k); return mergeValue(b === undefined ? cur : b, value, cur, kind); },
      has: (prefix) => [...typed].some(([k, t]) => k.startsWith(prefix) && t.value !== t.base),
      clear(prefix) { for (const k of [...typed.keys()]) if (k.startsWith(prefix)) typed.delete(k); },
    };
  }

  const api = { make, mergeValue, mergeFields, SEPARATOR };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.AcuTingKeepTyping = api;
})(typeof window !== "undefined" ? window : globalThis);
