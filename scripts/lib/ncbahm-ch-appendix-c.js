/**
 * ncbahm-ch-appendix-c.js — parse the bullet appendices of the NCBAHM 2026 CH
 * Content Outline into { pinyin, name_en } entries.
 *
 *   Appendix A  Individual Chinese Herbs   304 entries  (name_en = pharmaceutical Latin)
 *   Appendix C  Chinese Herbal Formulas    181 entries  (name_en = English name)
 *
 * One parser for the marker scripts, the board_tags builder and the validators,
 * so they cannot disagree. The first parser (a one-line regex in
 * mark-formula-board-status.js) found 169 of 181 Appendix C entries: it dropped
 * every entry whose English name wraps onto a second line, and every entry
 * whose English name has nested parentheses, e.g.
 * "Er Chen Tang (Two-Aged (Herb) Decoction)". Both are handled here. Callers
 * compare the count with EXPECTED and refuse to act on a short parse.
 */
const fs = require("fs");
const path = require("path");

const OUTLINE_MD = path.join(__dirname, "..", "..", "curriculum/board/NCBAHM_CH_Exam_Content_Outline-w-Bibliography_Jan_2026.md");
const OUTLINE_CITE = "curriculum/board/NCBAHM_CH_Exam_Content_Outline-w-Bibliography_Jan_2026.pdf（Appendix C 官方應試方劑表）";
const EXPECTED = { A: 304, C: 181 };
const HEADINGS = { A: /^Appendix A\. Individual Chinese Herbs/m, B: /^Appendix B\b/m, C: /^Appendix C\b/m, D: /^Appendix D\b/m };
const NEXT = { A: "B", C: "D" };
const key = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");

function parseAppendix(letter, md = fs.readFileSync(OUTLINE_MD, "utf8")) {
  // The outline mentions "See Appendix C" inside the body; the heading is the last line-initial match.
  const re = new RegExp(HEADINGS[letter].source, "gm");
  const starts = [...md.matchAll(re)].map((m) => m.index);
  if (!starts.length) throw new Error(`找不到 Appendix ${letter} 標題 —— 考綱檔案結構變了？`);
  const tail = md.slice(starts[starts.length - 1]);
  const end = tail.search(HEADINGS[NEXT[letter]]);
  const block = end > -1 ? tail.slice(0, end) : tail;
  // Join a bullet with its continuation lines (a wrapped English/Latin name).
  const entries = [];
  for (const raw of block.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("•")) entries.push(line.replace(/^•\s*/, ""));
    // PDF page footers ("© 2026 National Certification Board … ## p.16") belong to no entry.
    // A footer is three lines: "© 2026 … All rights reserved." / "2026 CH Content Outline" / "15".
    else if (/©|^##\s*p\.\d|All rights reserved|^\d{4} CH Content Outline\b|^\d{1,3}$/.test(line)) continue;
    else if (entries.length && !/^Appendix/.test(line)) entries[entries.length - 1] += " " + line;
  }
  return entries.map((e) => {
    const i = e.indexOf("(");
    const pinyin = (i > -1 ? e.slice(0, i) : e).trim();
    const name_en = i > -1 ? e.slice(i + 1).replace(/\)\s*$/, "").trim() : "";
    return { pinyin, name_en };
  });
}

const parseAppendixC = (md) => parseAppendix("C", md);

module.exports = { parseAppendix, parseAppendixC, key, EXPECTED, OUTLINE_CITE, OUTLINE_MD };
