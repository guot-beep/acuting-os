/* js/point-code.js — 十四經穴位代碼的唯一換算表(2026-12-30,SOL ARCH-NEXT-02 TASK 03)
 *
 * 過去同一張表有四份(auto-link、preshift 兩份、search-core),長短不同:診前單查「TB5」「LI04」時
 * 找不到 TE5、LI4 的穴位卡,注意事項就沒出現,也沒有說。以後要加寫法只改這裡。
 *
 * - 只管「寫法」:換出來的代碼有沒有這張卡,由呼叫端查索引;查不到要列出來,不准猜別的穴。
 * - 只換顯示與查詢用的代碼,從不改病歷原文。呼叫端要自己留著原文。
 * - 單一字母只收 P(心包經的通用舊寫法)。K、H 不收:「K1」也是維生素。
 * 零 DOM、node 可 require;測試 scripts/test-point-code.js。 */
(function (global) {
  "use strict";
  const CHANNELS = ["LU", "LI", "ST", "SP", "HT", "SI", "BL", "KI", "PC", "TE", "GB", "LR", "GV", "CV"];
  /* text:true = 在病歷整段文字裡也認。
   * text:false = 只有「整格就是一個代碼」(搜尋框、穴位連結)才認:TH5 可能是胸椎或 Th1 免疫細胞,
   * RN 是護理師,kid 10 是小孩幾歲 —— 在句子裡分不出來,不自動連。 */
  const LEGACY = {
    LIV: { to: "LR", text: true }, LV: { to: "LR", text: true }, UB: { to: "BL", text: true }, P: { to: "PC", text: true },
    SJ: { to: "TE", text: true }, TB: { to: "TE", text: true }, DU: { to: "GV", text: true }, REN: { to: "CV", text: true },
    TW: { to: "TE", text: false }, TH: { to: "TE", text: false }, RN: { to: "CV", text: false },
    KD: { to: "KI", text: false }, KID: { to: "KI", text: false },
  };
  const longFirst = (a) => a.sort((x, y) => y.length - x.length || (x < y ? -1 : 1)).join("|");
  const ANY_PREFIX = longFirst([...CHANNELS, ...Object.keys(LEGACY)]);
  /** 病歷文字裡認得的字首(給 RegExp 用的「A|B|C」) */
  const TEXT_PREFIX = longFirst([...CHANNELS, ...Object.keys(LEGACY).filter((k) => LEGACY[k].text)]);
  const WHOLE_RE = new RegExp(`^(${ANY_PREFIX})[\\s-]*0?(\\d{1,2})$`, "i");

  /** 字首 + 號碼 → 本庫代碼。不認得的字首 → "" */
  function join(prefix, number) {
    const p = String(prefix || "").toUpperCase(), n = Number(number);
    const to = Object.hasOwn(LEGACY, p) ? LEGACY[p].to : CHANNELS.includes(p) ? p : "";
    return to && Number.isInteger(n) && n > 0 ? to + n : "";
  }
  /** 整格就是一個代碼 → { input, code, kind }。input 是原文,一個字都不改。
   *  kind:standard 正式代碼|format 只是寫法不同(li-4、LI 04)|legacy 歷史別名(UB40、Liv3)|unknown 不認得(code 是 "") */
  function describe(value) {
    const input = value == null ? "" : String(value);
    const m = WHOLE_RE.exec(input.trim().replace(/[\u2010-\u2015\u2212]/g, "-"));
    const code = m ? join(m[1], m[2]) : "";
    if (!code) return { input, code: "", kind: "unknown" };
    return { input, code, kind: Object.hasOwn(LEGACY, m[1].toUpperCase()) ? "legacy" : input === code ? "standard" : "format" };
  }
  const canonical = (value) => describe(value).code;

  /** 從病歷文字切下來的一個詞:句子裡分不出來的字首(text:false)不換 */
  const canonicalInText = (value) => { const d = describe(value), p = /^\s*([A-Za-z]+)/.exec(d.input); return d.kind === "legacy" && !LEGACY[p[1].toUpperCase()].text ? "" : d.code; };

  const api = { CHANNELS, LEGACY, TEXT_PREFIX, join, describe, canonical, canonicalInText };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.AcuTingPointCode = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
