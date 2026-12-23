#!/usr/bin/env node
"use strict";
/**
 * audit-c7-lib.js — C7 審核效率工具的共用底層(唯讀)。
 *
 * 不重做的事:逐條閘門判定、退件原因、核准綁版本、SOL 風險分級,都由 C7 整合線的
 * scripts/build-review-ledger.js 算好(data/ingest/review_ledger.json)。這裡只讀它,補它沒有的:
 *   基準漂移、別條分支已改同一欄、來源找不找得到、畫面讀不讀、改前/改後對照、同一件事合併成一個審核單位。
 *
 * 這裡全是純函式:吃資料、回資料,不讀檔、不碰 git。讀檔在 audit-c7-build.js。
 * 沒有一個函式判斷醫學內容對錯,也沒有一個函式能產生核准。
 */
const crypto = require("crypto");

const canon = (v) => Array.isArray(v) ? "[" + v.map(canon).join(",") + "]"
  : v && typeof v === "object" ? "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}"
  : JSON.stringify(v === undefined ? null : v);
const same = (a, b) => canon(a) === canon(b);
const isEmpty = (v) => v === undefined || v === null || (typeof v === "string" && !v.trim()) || (typeof v === "object" && !Object.keys(v).length);

/** 跟 knowledge-ingest.js(C7 版)的 contentSha 同一條公式;對不上 = 帳本講的不是手上這份 patch。 */
const contentSha = ({ op, record_id, collection, field, value, record, expect, reason, sources }) =>
  crypto.createHash("sha256").update(canon({ op, record_id, collection, field, value, record, expect, reason, sources })).digest("hex").slice(0, 16);

function getAt(obj, dotted) {
  let cur = obj;
  for (const s of String(dotted).split(/\.|\[(\d+)\]/).filter(Boolean)) { if (cur === undefined || cur === null || typeof cur !== "object") return undefined; cur = cur[s]; }
  return cur;
}

/* ---- 欄位 → 概念 / 語言 ------------------------------------------------------- */
/** 同一件事在庫裡的不同欄名。只收確定同義的:穴位的 needling 是 acumethod_zh 的舊中文欄。 */
const ALIAS = { needling: "acumethod", exam_pearl: "exam_pearl" };
const snake = (s) => s.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
function conceptOf(field) {
  if (!field) return "(整張新卡)";
  const f = snake(String(field).replace(/^field_sources\./, "").split(/[.[]/)[0]).replace(/_(zh|en)$/, "");
  return ALIAS[f] || f;
}
/** 沒有 _zh 尾碼、但其實是中文欄的概念(有對應的英文欄)。其他沒尾碼的欄(id 清單、sources)不分語言,不拿來比中英。 */
const BARE_ZH = new Set(["cautions", "contraindications", "acumethod", "exam_pearl"]);
const isBilingual = (field) => /_(?:zh|en)$/.test(snake(String(field || ""))) || BARE_ZH.has(conceptOf(field));
/** zh / en / src(出處)/ none(不分語言)。沒有尾碼但同概念有英文欄的(cautions、needling)由呼叫端當中文。 */
function langOf(field) {
  if (!field) return "none";
  if (/^(field_sources|sources|safety_review_sources)\b/.test(field)) return "src";
  const f = snake(field);
  return /_en$/.test(f) ? "en" : /_zh$/.test(f) ? "zh" : "none";
}

/* ---- 基準漂移 ----------------------------------------------------------------- */
/**
 * patch 動工時的值(base)跟現在的 main 還一不一樣。
 *   fresh            沒變
 *   moved_expect_ok  變了,但 patch 的 expect 就是現在的值 → 作者看過新值,不算過時
 *   already_on_main  要寫的值已經在 main
 *   stale            變了,而且 patch 沒看過新值 → 不能照原稿審
 *   base_unknown     沒寫 base_main_sha 或讀不到 → 不猜
 * 新卡(add_record)沒有舊值,回 not_applicable。
 */
function baselineState(item, base, current) {
  if (item.op === "add_record") return "not_applicable";
  if (item.op !== "source_update" && same(item.value, current)) return "already_on_main";
  if ("expect" in item && same(item.expect, current)) return base && base.known && !same(base.value, current) ? "moved_expect_ok" : "fresh";
  if (!base || !base.known) return "base_unknown";
  return same(base.value, current) || (isEmpty(base.value) && isEmpty(current)) ? "fresh" : "stale";
}

/* ---- 來源 --------------------------------------------------------------------- */
const GENERIC_URL = /^https?:\/\/[^/]+\/?$|medlineplus\.gov\/symptoms\.html$|pmda\.go\.jp\/english\/?$/i;
const PLACE = /\bpp?\.\s*\d|#p?L?\d|§|\bSection\s+\d|\bClause\s+\d|\bCh(?:apter|\.)\s*\d|\bDifficulty\s+\d|第\s*[一二三四五六七八九十百\d]+\s*(?:條|章|篇|卷|頁)|\b(?:REN|SJ|ST|BL|GB|LV|LIV|LU|LI|SP|HT|SI|KI|PC|TE|DU|CV|GV)[- ]\d+/i;
/**
 * 一條出處找不找得到「那一句」:
 *   exact     有 PMID / SetID / NBK / DOI,點得到那一篇
 *   page      有頁碼、章節、條文、課件位置,或單一主題網頁
 *   document  只有書名、指引名、網站首頁:要翻整本書才知道有沒有
 *   identity  只證明藥名編號(RxNorm),不支持任何醫學說法
 * 這裡只看格式,不代表內容支持該說法。
 */
function sourceGrade(s) {
  if (!s || !s.type) return "none";
  const text = [s.id, s.locator, s.title, s.url].filter(Boolean).join(" ");
  if (s.type === "rxnorm") return "identity";
  if (/ONLY \(not sole evidence/i.test(text)) return "document";
  if (/pubmed\.ncbi\.nlm\.nih\.gov\/\d+|\bPMID:?\s*\d{5,}|setid=[0-9a-f-]{36}|\bNBK\d+|\b10\.\d{4,}\//i.test(text)) return "exact";
  if (/^(pubmed|pmc)$/.test(s.type) && /^\d{5,}$/.test(String(s.id || ""))) return "exact";
  if (s.type === "dailymed" && /^[0-9a-f-]{36}$/i.test(String(s.id || ""))) return "exact";
  if (s.type === "url") return s.url && !GENERIC_URL.test(s.url) ? "page" : "document";
  return PLACE.test([s.locator, s.title].filter(Boolean).join(" ")) ? "page" : "document";
}
const GRADES = ["exact", "page", "document", "identity", "none"];
const bestGrade = (sources) => (sources || []).map(sourceGrade).sort((a, b) => GRADES.indexOf(a) - GRADES.indexOf(b))[0] || "none";

const BLANKET_MIN = 10;
const sourceKey = (it) => canon((it.sources || []).map((s) => [s.type, s.id || "", s.url || "", s.locator || "", s.title || ""]).sort());
/** 同一組出處原封不動貼在 ≥10 張卡上:不是逐條查證。回傳 key → 卡數。 */
function blanketSources(items, min = BLANKET_MIN) {
  const m = new Map();
  for (const it of items) { const k = sourceKey(it); if (!m.has(k)) m.set(k, new Set()); m.get(k).add(it.record_id); }
  return new Map([...m].filter(([, s]) => s.size >= min).map(([k, s]) => [k, s.size]));
}

/* ---- 畫面 --------------------------------------------------------------------- */
const stripComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1 ");
/**
 * named = 畫面程式碼(去掉註解)出現完整欄名;stem_only = 只有去掉 _zh/_en 的字根以字串出現(可能動態組欄名);not_found = 都沒有。
 * other_file = 畫那類卡的檔裡沒有,但別支 js 讀了(例:drugtarget_ids 由 drug-target-query.js 代讀)→ 要人看,不算缺。
 * named 不保證印得出來(可能被別的欄位蓋掉)。病例欄位名 "tcm.zang_fu" 這種字串不是知識卡的欄位,先去掉。
 */
function rendererState(code, field, otherCode = "") {
  const strip = (c) => c.replace(/["'`]tcm\.\w+["'`]/g, '""');
  code = strip(code);
  const has = (w) => new RegExp(`(?<![\\w$])${w}(?![\\w$])`).test(code);
  if (has(field)) return "named";
  const stem = field.replace(/(?:_(?:zh|en)|Zh|En)$/, "");
  return stem !== field && new RegExp(`["'\`]${stem}["'\`]`).test(code) ? "stem_only"
    : new RegExp(`(?<![\\w$])${field}(?![\\w$])`).test(strip(otherCode)) ? "other_file" : "not_found";
}

/* ---- 別條分支 ------------------------------------------------------------------ */
/** 未併分支對同一欄做的事。分支值 = main 現值 → 已經落地,不算重疊。 */
function overlapState(item, branchBase, branchTip, current) {
  if (same(branchBase, branchTip) || same(branchTip, current)) return null;
  return same(branchTip, item.value) ? "same_proposal" : "different_proposal";
}

/* ---- 改前 / 改後 ---------------------------------------------------------------- */
const splitText = (s) => String(s).split(/(?<=[。;;!!??\n])|(?<=[.;!?])\s+/).map((x) => x.trim()).filter(Boolean);
const partsOf = (v) => isEmpty(v) ? [] : Array.isArray(v) ? v.map((x) => typeof x === "string" ? x : canon(x)) : typeof v === "object" ? Object.entries(v).map(([k, x]) => `${k}: ${typeof x === "string" ? x : canon(x)}`) : splitText(v);
/** 只列真的變了的句子/條目;沒變的只報數。空白或全半形標點不同,算 cosmetic。 */
function diffValue(before, after) {
  const a = partsOf(before), b = partsOf(after), left = [...a], added = [];
  for (const x of b) { const i = left.indexOf(x); if (i >= 0) left.splice(i, 1); else added.push(x); }
  const squash = (l) => l.join("").normalize("NFKC").replace(/[\s,.;:、。]/g, "").toLowerCase();
  return { unchanged: b.length - added.length, removed: left, added, before_parts: a.length, after_parts: b.length,
    kind: !added.length && !left.length ? (same(before, after) ? "none" : "reorder_or_shape") : squash(a) === squash(b) ? "cosmetic" : !a.length ? "new" : !left.length ? "append" : "rewrite" };
}
/** 改稿說明寫進會印到卡片的正文(「已修正原『直刺 0.8-1.2 寸』」):等於把剛拿掉的舊深度又印回去。只看新加的句子。 */
const EDIT_NOTE = /(?:已?(?:修正|更正|校正))原|corrected from\b/i;
const editNotes = (before, after) => diffValue(before, after).added.filter((s) => EDIT_NOTE.test(s));
const NUM_UNIT = /(\d+(?:\.\d+)?)\s*(mg|mcg|µg|μg|g|kg|ml|mL|%|cun|寸|吋|克|毫克|公斤|weeks?|週|days?|天|hours?|小時)/g;
const UNIT = { 寸: "cun", 吋: "cun", 克: "g", 毫克: "mg", 公斤: "kg", 週: "week", weeks: "week", 天: "day", days: "day", 小時: "hour", hours: "hour", "µg": "mcg", "μg": "mcg", mL: "ml" };
const nums = (v) => new Set([...partsOf(v).join(" ").matchAll(NUM_UNIT)].map((m) => `${Number(m[1])} ${UNIT[m[2]] || m[2]}`));
/** 中英並列看得出來的差:只有一邊、條數不同、帶單位的數字不同。機械訊號,會誤報。 */
function bilingualGap(zh, en) {
  const out = [];
  if (isEmpty(zh) !== isEmpty(en)) out.push(isEmpty(zh) ? "只有英文" : "只有中文");
  else if (!isEmpty(zh)) {
    if (Array.isArray(zh) && Array.isArray(en) && zh.length !== en.length) out.push(`條數不同:中 ${zh.length}/英 ${en.length}`);
    const a = nums(zh), b = nums(en), za = [...a].filter((x) => !b.has(x)), eb = [...b].filter((x) => !a.has(x));
    if (za.length || eb.length) out.push(`數字不同:只在中文 ${za.join("、") || "無"};只在英文 ${eb.join("、") || "無"}`);
  }
  return out;
}

/* ---- 審核單位與阻塞原因 ----------------------------------------------------------- */
/**
 * 同一張卡、同一個概念 = 一個審核單位(中文、英文、出處、舊欄名副本,跨研究包也併)。
 * 併的是「看的次數」,不是核准:每一條的 item_id、研究包、content_sha、狀態原樣保留,核准仍逐條綁版本。
 * 只補整張卡來源清單(sources)的,自成一個單位。
 */
function buildUnits(rows) {
  const m = new Map();
  for (const r of rows) {
    const id = `${r.record_id}::${conceptOf(r.field)}`;
    if (!m.has(id)) m.set(id, { unit_id: id, record_id: r.record_id, concept: conceptOf(r.field), rows: [] });
    m.get(id).rows.push(r);
  }
  return [...m.values()];
}

/** 阻塞原因:誰先動、屬於結構還是臨床判斷。順序就是優先序 —— 前面的沒解決,後面的審了也白審。 */
const BLOCKERS = [
  ["superseded", "handled", "structural", "已被較新的版本取代"],
  ["already_on_main", "handled", "structural", "要寫的值已經在 main"],
  ["returned", "antigravity", "structural", "引擎退件,要重交"],
  ["edit_note_in_content", "antigravity", "structural", "把改稿說明寫進正文,舊的寫法會重新印出來,要刪掉重交"],
  ["renderer_missing", "codex", "structural", "畫面沒有讀這個欄位,核准了也看不到"],
  ["stale_baseline", "claude", "structural", "動工後 main 改過這一欄,要先對過新值"],
  ["other_branch_differs", "claude", "structural", "另一條未併分支對同一欄有不同內容,先定用哪一份"],
  ["source_not_locatable", "antigravity", "structural", "安全內容的出處只有書名或網站首頁,找不到那一句"],
  ["clinical_safety_review", "sol", "clinical", "要 SOL 與臨床安全審"],
  ["ting_approval", "ting", "clinical", "要 Ting 核准"],
  ["architecture_only", "claude", "structural", "只補出處,Claude 架構核准即可"],
  // 不擋審內容,但入庫前要先修好畫面:永遠不當主要阻塞原因
  ["renderer_wrong_slot", "codex", "structural", "英文內容會印在中文那一格,英文模式看不到;入庫前先修畫面"],
];
const PARALLEL = new Set(["renderer_wrong_slot"]);
const primaryOf = (blockers) => blockers.find((b) => !PARALLEL.has(b));
const B = new Map(BLOCKERS.map(([code, owner, kind, zh], i) => [code, { owner, kind, zh, rank: i }]));

/**
 * 同一件事有兩包提案時,逐包判:一包被退件、過時或缺頁碼,不准連累另一包。
 * (2026-12-23:期門的安全更正稿被 P17 的退件連坐,整個單位從 SOL 佇列消失。)
 * 主要阻塞原因取走得最遠的那一包,排在第一個;其他包的問題列在後面。只補出處的包不參加比較。
 */
function unitBlockers(u) {
  const active = u.rows.filter((r) => r.state !== "superseded"), content = active.filter((r) => r.op !== "source_update");
  const pkgs = [...new Set((content.length ? content : active).map((r) => r.package_id))];
  if (pkgs.length < 2) return packageBlockers(u, u.rows);
  const per = pkgs.map((p) => packageBlockers(u, active.filter((r) => r.package_id === p)));
  const best = per.map(primaryOf).filter((c) => B.get(c).owner !== "handled").sort((a, b) => B.get(b).rank - B.get(a).rank)[0] || primaryOf(per[0]);
  return [best, ...[...new Set(per.flat())].filter((c) => c !== best).sort((a, b) => B.get(a).rank - B.get(b).rank)];
}
function packageBlockers(u, rows) {
  const live = rows.filter((r) => r.state === "needs_approval"), out = new Set();
  if (rows.every((r) => r.state === "superseded")) return ["superseded"];
  if (live.length && live.every((r) => r.baseline === "already_on_main")) return ["already_on_main"];
  if (rows.some((r) => r.state === "returned")) out.add("returned");
  const content = live.filter((r) => r.op !== "source_update");
  if (content.some((r) => (r.edit_notes || []).length)) out.add("edit_note_in_content");
  if (content.some((r) => r.renderer === "not_found")) out.add("renderer_missing");
  if (content.some((r) => r.wrong_slot)) out.add("renderer_wrong_slot");
  if (live.some((r) => r.baseline === "stale")) out.add("stale_baseline");
  if (content.some((r) => (r.overlaps || []).some((o) => o.state === "different_proposal"))) out.add("other_branch_differs");
  const sol = live.some((r) => (r.awaiting || []).includes("sol")), ting = live.some((r) => (r.awaiting || []).includes("ting"));
  if (sol && content.length && content.some((r) => !["exact", "page"].includes(r.source_grade))) out.add("source_not_locatable");
  if (sol) out.add("clinical_safety_review");
  if (ting) out.add("ting_approval");
  if (live.length && !sol && !ting) out.add("architecture_only");
  if (![...out].some((c) => !PARALLEL.has(c))) throw new Error(`${u.unit_id}: 沒有任何阻塞原因 —— 分類漏了一種狀態`);
  return [...out].sort((a, b) => B.get(a).rank - B.get(b).rank);
}
const ownerOf = (code) => B.get(code).owner;

/** 依臨床風險 → C6 的 P0 → 相依先後 → 考試使用價值 → 能解除幾條,不依資料數量。 */
function compareUnits(a, b) {
  return (a.tier || 9) - (b.tier || 9) || Number(b.c6_p0) - Number(a.c6_p0) || (a.phase ?? 2) - (b.phase ?? 2) || (b.use_value || 0) - (a.use_value || 0) || a.record_id.localeCompare(b.record_id) || a.concept.localeCompare(b.concept);
}
const BATCH_MAX = 30;
/** 每批 ≤30 個單位;同一張卡不拆到兩批(拆開只核准一半,守門會放行一半)。先排的卡先出。 */
function makeBatches(units, prefix, max = BATCH_MAX) {
  const byRec = new Map();
  for (const u of units) { if (!byRec.has(u.record_id)) byRec.set(u.record_id, []); byRec.get(u.record_id).push(u); }
  const out = []; let cur = [];
  const flush = () => { if (cur.length) out.push({ batch_id: `${prefix}-${String(out.length + 1).padStart(3, "0")}`, units: cur }); cur = []; };
  for (const g of byRec.values()) {
    if (g.length > max) throw new Error(`${g[0].record_id} 一張卡就有 ${g.length} 個單位,超過 ${max};要先決定怎麼拆,不能靜默拆開`);
    if (cur.length + g.length > max) flush();
    cur.push(...g);
  }
  flush(); return out;
}

module.exports = { canon, same, isEmpty, contentSha, getAt, conceptOf, langOf, baselineState, sourceGrade, bestGrade, sourceKey, blanketSources, stripComments, rendererState, overlapState, diffValue, editNotes, bilingualGap, buildUnits, BLOCKERS, unitBlockers, primaryOf, isBilingual, ownerOf, compareUnits, makeBatches, BATCH_MAX };
