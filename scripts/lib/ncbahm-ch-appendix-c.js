/**
 * ncbahm-ch-appendix-c.js — parse Appendix C (Chinese Herbal Formulas) of the
 * NCBAHM 2026 CH Content Outline into { pinyin, name_en } entries.
 *
 * One parser for the marker script and the validator, so they cannot disagree.
 * The first parser (a one-line regex in mark-formula-board-status.js) found 169
 * of 181 entries: it dropped every entry whose English name wraps onto a second
 * line, and every entry whose English name has nested parentheses, e.g.
 * "Er Chen Tang (Two-Aged (Herb) Decoction)". Both are handled here, and the
 * caller gets the count so it can refuse to act on a short parse.
 */
const fs = require("fs");
const path = require("path");

const OUTLINE_MD = path.join(__dirname, "..", "..", "curriculum/board/NCBAHM_CH_Exam_Content_Outline-w-Bibliography_Jan_2026.md");
const OUTLINE_CITE = "curriculum/board/NCBAHM_CH_Exam_Content_Outline-w-Bibliography_Jan_2026.pdf（Appendix C 官方應試方劑表）";
const key = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");

function parseAppendixC(md = fs.readFileSync(OUTLINE_MD, "utf8")) {
  const starts = [...md.matchAll(/^Appendix C\b/gm)].map((m) => m.index);
  if (!starts.length) throw new Error("找不到 Appendix C 標題 —— 考綱檔案結構變了？");
  const tail = md.slice(starts[starts.length - 1]);
  const end = tail.search(/^Appendix D\b/m);
  const block = end > -1 ? tail.slice(0, end) : tail;
  // Join a bullet with its continuation lines (a wrapped English name).
  const entries = [];
  for (const raw of block.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("•")) entries.push(line.replace(/^•\s*/, ""));
    else if (entries.length && !/^Appendix/.test(line)) entries[entries.length - 1] += " " + line;
  }
  return entries.map((e) => {
    const i = e.indexOf("(");
    const pinyin = (i > -1 ? e.slice(0, i) : e).trim();
    const name_en = i > -1 ? e.slice(i + 1).replace(/\)\s*$/, "").trim() : "";
    return { pinyin, name_en };
  });
}

module.exports = { parseAppendixC, key, OUTLINE_CITE, OUTLINE_MD };
