"use strict";
/**
 * bilingual-safety-lint.js — 中英兩側「可能不一致」的機械訊號,以及安全用語偵測的文字正規化。
 *
 * **這支不判斷醫學內容對錯。** 它只回答「這一對值得人看一次」:
 *   unit_number  帶臨床單位的數字兩側不同(0.5 寸 ↔ 0.8 cun、10 mg ↔ 100 mg)
 *   prohibition  一側有禁止語氣,另一側完全沒有
 *   urgency      一側有急症指示,另一側完全沒有
 * 沒有訊號 ≠ 內容正確;有訊號 ≠ 內容錯誤(中文數字、改寫都可能造成誤報)。
 * 引擎(knowledge-ingest)把有訊號的條目送 SOL,不自動改、不自動擋。
 */

/** 全形、零寬字元、中文字之間夾空白都不能讓安全用語躲過比對。 */
function normalizeText(s) {
  return String(s).normalize("NFKC").replace(/[\u00AD\u200B-\u200F\u2028-\u202E\u2060\uFEFF]/g, "")
    .replace(/([\u3400-\u9FFF])\s+(?=[\u3400-\u9FFF])/g, "$1");
}

function strings(v, out = []) {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.keys(v).sort().forEach((k) => strings(v[k], out));
  return out;
}

const UNITS = [
  ["mg/dl", /mg\s*\/\s*dl/], ["mg", /mg|毫克/], ["mcg", /mcg|[µμ]g|微克/], ["kg", /kg|公斤/], ["g", /g(?:rams?)?(?![a-z])|克/],
  ["ml", /ml|毫升/], ["cun", /cun|寸/], ["cm", /cm|公分|厘米/], ["mm", /mm|毫米/], ["%", /%/],
  ["hour", /hours?|hrs?|h(?![a-z])|個?小時/], ["day", /days?|天|日/], ["week", /weeks?|wks?|週|周/], ["month", /months?|個月/], ["year", /years?|yrs?|年|歲/],
];
const UNIT_ALT = UNITS.map(([, r]) => r.source).join("|");
const NUM_UNIT_RE = new RegExp(`(\\d+(?:\\.\\d+)?)(?:\\s*(?:-|–|—|~|〜|至|到|to)\\s*(\\d+(?:\\.\\d+)?))?[\\s-]*(${UNIT_ALT})`, "gi");
function unitNumbers(text) {
  const out = new Set();
  for (const m of normalizeText(text).toLowerCase().matchAll(NUM_UNIT_RE)) {
    const unit = (UNITS.find(([, r]) => new RegExp(`^(?:${r.source})$`).test(m[3])) || [m[3]])[0];
    for (const n of [m[1], m[2]]) if (n !== undefined) out.add(`${Number(n)} ${unit}`);
  }
  return out;
}

// HARD = 明確的禁止 / 急症指示;SOFT = 另一側只要有任何一種相近的說法就不報。
// 2026-12-23 用 3,586 條待審內容校準:只比「有沒有禁字」會報 900 多次,大半是「避開神經」「不可單憑」這類正常改寫。
const PROHIBIT = {
  hardZh: /嚴禁|严禁|禁用|禁針|禁针|禁刺|禁灸|禁忌|忌用|忌與|絕不可|绝不可|切勿|不可(?:深刺|直刺|針|针|刺|併用|并用)|停藥|停药/,
  softZh: /禁|忌|不|勿|避|停|慎|免|防|限|僅|仅|無法|未/,
  hardEn: /\b(?:do not|don't|never|must not|contraindicat\w*|prohibit\w*|forbid\w*|forbidden|discontinue|withhold)\b/i,
  softEn: /\b(?:not|no|never|don't|cannot|avoid\w*|contraindicat\w*|prohibit\w*|forbid\w*|discontinu\w*|withh\w+|stop\w*|without|caution\w*|incompatib\w*|antagoni\w*|unsafe|only|prevent\w*|stay clear|away from|limit\w*|taper\w*)\b/i,
};
const URGENT = {
  hardZh: /急診|急诊|急症|急救|救護車|救护车|送醫|送医|\b(?:911|988)\b|立即(?:就醫|就医|轉|转|送|撥|拨|醫療|醫學|评估|評估)/,
  softZh: /急|立即|立刻|馬上|马上|盡速|盡快|儘速|儘快|尽速|尽快|轉診|转诊|轉介|转介|就醫|就医|危|致命|致死|排除|優先|优先|警覺|警覺|911|988|119/,
  hardEn: /\b(?:emergency|911|988|ambulance|immediate (?:medical|referral|evaluation)|seek (?:immediate|urgent)|life-threatening)\b/i,
  softEn: /\b(?:emergen\w*|911|988|ambulance|immediate\w*|urgent\w*|prompt\w*|refer\w*|rush\w*|critical\w*|crisis|fatal|life-threatening|exclude\w*|rule out|ED|ER|stat|same-day|workup|anaphyla\w*)\b/i,
};
const oneSided = (r, z, e) => (r.hardZh.test(z) && !r.softEn.test(e) ? "zh_only" : r.hardEn.test(e) && !r.softZh.test(z) ? "en_only" : null);
/** 回傳訊號陣列;兩側任一為空就不判(缺譯是別的檢查的事)。 */
function pairSignals(zhVal, enVal) {
  const zh = strings(zhVal), en = strings(enVal);
  if (!zh.length || !en.length) return [];
  const pairs = zh.length === en.length ? zh.map((z, i) => [z, en[i], i]) : [[zh.join("\n"), en.join("\n"), null]];
  const out = [];
  for (const [z0, e0, i] of pairs) {
    const z = normalizeText(z0), e = normalizeText(e0);
    const nz = unitNumbers(z), ne = unitNumbers(e);
    const onlyZ = [...nz].filter((x) => !ne.has(x)), onlyE = [...ne].filter((x) => !nz.has(x));
    // 只有一側寫阿拉伯數字(另一側寫「三」)不報;同一個單位兩側都有數字、卻對不上才報
    const units = (l) => new Set(l.map((x) => x.split(" ")[1]));
    const shared = [...units(onlyZ)].filter((u) => units(onlyE).has(u));
    const keep = (l) => l.filter((x) => shared.includes(x.split(" ")[1]));
    if (shared.length) out.push({ kind: "unit_number", index: i, zh: keep(onlyZ), en: keep(onlyE) });
    const p = oneSided(PROHIBIT, z, e), u = oneSided(URGENT, z, e);
    if (p) out.push({ kind: "prohibition", index: i, side: p });
    if (u) out.push({ kind: "urgency", index: i, side: u });
  }
  return out;
}

module.exports = { normalizeText, strings, unitNumbers, pairSignals };
