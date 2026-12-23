#!/usr/bin/env node
/**
 * knowledge-ingest.js — 研究包(Antigravity / SOL)進正式知識庫的**唯一**入口。
 *
 * 為什麼要有這支:到 2026-12 為止,scripts/ 底下有二十幾支 apply-*.js,幾乎每個研究包
 * 一支,各自決定「能不能覆蓋」「來源夠不夠」「重跑會怎樣」。每多一包,Claude 就要重寫一次
 * 同樣的判斷,也重新踩一次同樣的雷(整段舊文被拿掉、_staged_* 欄位進正式庫、退役 id 被引用)。
 * 這支把那些判斷收成一個引擎,研究包只要交成同一種格式(docs/KNOWLEDGE_PATCH_CONTRACT.md)。
 *
 * 子指令:
 *   discover [--json]                         列出遠端 antigravity/* 分支與本機 data/staging/ 的研究包
 *   check   <patch> [--approvals <f>] [--json]   逐條判定(不寫檔)
 *   preview <patch> [--approvals <f>]          check + 逐條前後對照(dry-run diff)
 *     check / preview 可加 --assume <前置 patch>(可重複):當作前置包的新記錄已經在庫裡來判,
 *     只在記憶體裡,不寫檔;用來驗有 depends_on 的研究包。apply 不收這個旗標。
 *     --evidence <file>(可重複,check / preview / apply 都收):{ ledger, rows } 查證帳,新藥卡要一起交
 *   apply   <patch> --approvals <f> [--build]  只寫「ready」的條目;寫稽核檔與回滾帳
 *   rollback <audit> [--dry-run]               照稽核檔逆向還原(現況必須仍等於當初寫入的值)
 *   lift --from-additive <file> --package <id> --batch <b> --out <f>
 *                                             把 P13/P14 這種「additive patch」舊格式轉成契約格式
 *   lift --from-deltas <file> ...             把 P07 這種「field_deltas」西藥標籤稽核轉成契約格式
 *   queue [--check] [--json]                  研究包審核佇列(data/ingest/review_queue.json)
 *   --root <dir>                              換一個資料根目錄(測試用,預設 repo 根)
 *
 * 判定(每一條 item 一個):
 *   ready           所有閘門過、所需核准齊 → apply 會寫
 *   already_applied 現況已經等於要寫的值 → 什麼都不做(重跑安全)
 *   needs_approval  內容閘門過,缺核准 → 隔離,不寫
 *   blocked         內容閘門沒過 → 不寫,reasons 說為什麼
 * 同一包裡 ready 的先寫、其他的留著;不需要整包一起過。
 *
 * 核准只認 --approvals 檔(Claude 依 Ting / SOL 原話登記),**研究包自己宣稱的核准一律不採信**。
 * schema 過 ≠ 臨床內容已核准:高風險條目(劑量、禁忌、交互作用、紅旗、刺深…)沒有 SOL 與
 * 臨床安全兩個核准,永遠停在 needs_approval。
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { parsePath } = require("./apply-field-ledger.js");
const K = require("./lib/knowledge-collections.js");
const crypto = require("crypto");
const { normalizeText, pairSignals } = require("./lib/bilingual-safety-lint.js");

const REPO = path.resolve(__dirname, "..");
const PATCH_CONTRACT = "acuting-knowledge-patch-v1";
const APPROVAL_CONTRACT = "acuting-knowledge-approvals-v2";
const APPROVAL_CONTRACT_V1 = "acuting-knowledge-approvals-v1"; // 舊檔沒有綁內容版本:讀得到,但不再授權新寫入
const AUDIT_CONTRACT = "acuting-knowledge-ingest-audit-v1";
const OPS = new Set(["fill", "deepen", "correct", "add_record", "add_relation", "source_update"]);
const GATES = ["architecture", "ting", "sol", "clinical_safety"];
const FIELD_EXT_FILE = "data/ingest/field_extensions.json";
const PROTECTED_FIELDS =new Set(["id", "code", "review_status", "deprecation_kind"]);
const EN_SENTENCE_RE = /[A-Za-z]{3,}(?:[\s,]+[A-Za-z]{2,}){3,}/;
const CJK_RE = /[㐀-鿿]/;

// ---------------------------------------------------------------------------
// 小工具
function isEmpty(v) {
  if (v === undefined || v === null) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.keys(v).length === 0;
  return false;
}
function canon(v) {
  if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
  return JSON.stringify(v === undefined ? null : v);
}
const same = (a, b) => canon(a) === canon(b);
function textLen(v) {
  if (v === undefined || v === null) return 0;
  if (typeof v === "string") return v.trim().length;
  if (Array.isArray(v)) return v.reduce((n, x) => n + textLen(x), 0);
  if (typeof v === "object") return Object.values(v).reduce((n, x) => n + textLen(x), 0);
  return String(v).length;
}
function strings(v, out = []) {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => strings(x, out));
  return out;
}
function detectIndent(raw) {
  // 取第一個有縮排的行,不限定 " 開頭:361.json 最外層是陣列,第一個 " 已在第二層,會誤判成兩倍縮排、整檔重排
  const m = raw.match(/\n([ \t]+)\S/);
  return m ? m[1] : 2;
}
function getAt(obj, steps) {
  let cur = obj;
  for (const s of steps) {
    if (cur === undefined || cur === null || typeof cur !== "object") return undefined;
    cur = s.key !== undefined ? cur[s.key] : (Array.isArray(cur) ? cur[s.index] : undefined);
  }
  return cur;
}
function setAt(obj, steps, value) {
  let cur = obj;
  for (let i = 0; i < steps.length - 1; i++) {
    const s = steps[i], next = steps[i + 1];
    const k = s.key !== undefined ? s.key : s.index;
    if (cur[k] === undefined || cur[k] === null) cur[k] = next.index !== undefined ? [] : {};
    cur = cur[k];
    if (typeof cur !== "object") throw new Error("path runs through a non-object");
  }
  const last = steps[steps.length - 1];
  const k = last.key !== undefined ? last.key : last.index;
  if (value === undefined) {
    if (Array.isArray(cur)) cur.splice(k, 1); else delete cur[k];
  } else cur[k] = value;
}

// ---------------------------------------------------------------------------
// 資料層
class Store {
  constructor(root) {
    this.root = root;
    this.files = new Map(); // rel -> {raw, json}
    this.evidence = new Map(); // "帳檔::drug_id" → 隨包附上的查證紀錄(還沒寫進庫)
    this._retired = null;
    this._index = null;
  }
  load(rel) {
    if (!this.files.has(rel)) {
      const abs = path.join(this.root, rel);
      if (!fs.existsSync(abs)) { this.files.set(rel, null); return null; }
      const raw = fs.readFileSync(abs, "utf8");
      this.files.set(rel, { raw, json: JSON.parse(raw), dirty: false });
    }
    return this.files.get(rel);
  }
  records(collection) {
    const c = K.COLLECTIONS[collection];
    if (!c) return null;
    const f = this.load(c.file);
    if (!f) return null;
    return c.key ? f.json[c.key] : f.json;
  }
  find(collection, id) {
    const recs = this.records(collection);
    return recs ? recs.find((r) => r && (r.id === id || (r.id === undefined && r.code === id))) : undefined;
  }
  /** 全部 canonical id → {collection, deprecated, record}。 */
  index() {
    if (this._index) return this._index;
    const idx = new Map();
    for (const name of Object.keys(K.COLLECTIONS)) {
      const recs = this.records(name) || [];
      for (const r of recs) {
        const id = r && (r.id || r.code);
        if (!id || idx.has(id)) continue;
        idx.set(id, { collection: name, deprecated: r.review_status === "deprecated", record: r });
      }
    }
    return (this._index = idx);
  }
  /** 退役 id 的建議正名:退役說明裡恰好提到一個同前綴、仍在用的 id 才給;給的是建議,不自動改指。 */
  successorOf(id) {
    const hit = this.index().get(id);
    if (!hit || !hit.deprecated) return null;
    if (hit.record.deprecation_kind === "withdrawn_no_successor") return "(withdrawn, no successor)";
    const prefix = id.slice(0, id.indexOf(".") + 1);
    const note = strings([hit.record.deprecated_note_zh, hit.record.deprecated_note_en]).join(" ");
    const cands = [...new Set((note.match(/[a-z_]+\.[a-z0-9_]+/g) || []).filter((x) => x !== id && x.startsWith(prefix)))]
      .filter((x) => { const h = this.index().get(x); return h && !h.deprecated; });
    return cands.length === 1 ? cands[0] : null;
  }
  /** 欄位已在這個集合用過,或已登記在 field_extensions(架構核准的新欄位)。 */
  knownField(collection, field) {
    if (!this._fields) this._fields = new Map();
    if (!this._fields.has(collection)) {
      const set = new Set();
      for (const r of this.records(collection) || []) if (r) Object.keys(r).forEach((k) => set.add(k));
      const ext = this.load(FIELD_EXT_FILE);
      for (const f of ((ext && ext.json.collections) || {})[collection] || []) set.add(typeof f === "string" ? f : f.field);
      this._fields.set(collection, set);
    }
    return this._fields.get(collection).has(field);
  }
  /** 畫面程式碼裡找不找得到這個欄位名(去掉 _zh/_en 也算)。找不到 = 寫進去可能沒人看得到;只警告不擋。 */
  referencedByRenderer(field) {
    if (this._renderText === undefined) {
      const parts = [];
      for (const rel of ["app.js", "js"]) {
        const abs = path.join(this.root, rel);
        if (!fs.existsSync(abs)) continue;
        if (fs.statSync(abs).isFile()) parts.push(fs.readFileSync(abs, "utf8"));
        else for (const f of fs.readdirSync(abs)) if (f.endsWith(".js")) parts.push(fs.readFileSync(path.join(abs, f), "utf8"));
      }
      this._renderText = parts.length ? parts.join("\n") : null;
    }
    if (this._renderText === null) return true; // 沒有畫面程式碼(測試根目錄)就不判
    const base = field.replace(/_(zh|en)$/, "");
    return this._renderText.includes(field) || this._renderText.includes(base);
  }
  /**
   * 這個欄位在正式庫裡「長什麼樣」:從現有全部記錄導出,不另外手寫規格。
   * 少於 20 個樣本就不下結論(回 null)。必要鍵 = 現有每一條都有的鍵。
   */
  shapeOf(collection, field) {
    if (!this._shapes) this._shapes = new Map();
    const key = `${collection}.${field}`;
    if (!this._shapes.has(key)) {
      const kind = (v) => (Array.isArray(v) ? "array" : v === null ? "null" : typeof v);
      const measure = (vals) => {
        if (vals.length < 20) return null;
        const kinds = new Set(vals.map(kind));
        if (kinds.size !== 1) return null; // 庫裡本來就混著兩種形狀:不拿它當尺
        const k = [...kinds][0], cnt = {};
        if (k === "object") for (const v of vals) for (const q of Object.keys(v)) cnt[q] = (cnt[q] || 0) + 1;
        return { kind: k, required: Object.keys(cnt).filter((q) => cnt[q] === vals.length), samples: vals.length };
      };
      const vals = (this.records(collection) || []).map((r) => r && r[field]).filter((v) => !isEmpty(v));
      this._shapes.set(key, { value: measure(vals), entry: measure(vals.filter(Array.isArray).flat()) });
    }
    return this._shapes.get(key);
  }
  /** 隨包附上的查證帳。欄位不齊的整份拒收:半套的帳會讓驗證器以為查過了。 */
  addEvidence(rel, rows) {
    const L = Object.values(K.EVIDENCE_LEDGERS).flat().find((x) => x.file === rel);
    if (!L) throw new Error(`不認得的查證帳: ${rel}`);
    if (!Array.isArray(rows) || !rows.length) throw new Error(`查證帳是空的: ${rel}`);
    for (const r of rows) {
      const miss = L.need.filter((k) => isEmpty(r && r[k]));
      if (miss.length) throw new Error(`查證帳 ${rel} 的 ${(r && r.drug_id) || "?"} 缺 ${miss.join("/")}`);
      this.evidence.set(`${rel}::${r.drug_id}`, r);
    }
    return rows.length;
  }
  /** patch 基準版當時的值;讀不到(不是 repo、sha 不在)回 known:false,不猜。 */
  baseValue(collection, id, steps, sha) {
    const c = K.COLLECTIONS[collection];
    if (!/^[0-9a-f]{7,40}$/.test(String(sha || ""))) return { known: false };
    const key = `${sha}:${c.file}`;
    if (!this._base) this._base = new Map();
    if (!this._base.has(key)) {
      let json = null;
      try { json = JSON.parse(execFileSync("git", ["show", key], { cwd: this.root, encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] })); } catch { /* 讀不到 */ }
      this._base.set(key, json);
    }
    const j = this._base.get(key);
    if (!j) return { known: false };
    const rec = (c.key ? j[c.key] : j).find((r) => r && (r.id === id || (r.id === undefined && r.code === id)));
    return { known: true, value: rec ? getAt(rec, steps) : undefined };
  }
  invalidate() { this._index = null; this._fields = null; this._shapes = null; }
  write() {
    const written = [];
    for (const [rel, f] of this.files) {
      if (!f || !f.dirty) continue;
      const out = JSON.stringify(f.json, null, detectIndent(f.raw)) + (f.raw.endsWith("\n") ? "\n" : "");
      if (out !== f.raw) {
        fs.writeFileSync(path.join(this.root, rel), out);
        f.raw = out;
        written.push(rel);
      }
      f.dirty = false;
    }
    return written;
  }
}

// ---------------------------------------------------------------------------
// 核准
/** 一條 item 的內容版本:會影響「寫進去什麼」的欄位全算進去。patch 改一個字,舊核准就失效。 */
function contentSha(item) {
  const { op, record_id, collection, field, value, record, expect, reason, sources } = item;
  return crypto.createHash("sha256").update(canon({ op, record_id, collection, field, value, record, expect, reason, sources })).digest("hex").slice(0, 16);
}
const HUMAN_GATES = ["ting", "sol", "clinical_safety"];
/** 每個人審的閘門都要寫明誰、哪天、原話;沒寫就不算核准。 */
function signoffProblems(a) {
  const used = new Set(Object.values(a.approvals || {}).flatMap((x) => HUMAN_GATES.filter((g) => x && x[g] === "approved")));
  return [...used].filter((g) => { const s = (a.signoffs || {})[g]; return !s || !s.by || !/^\d{4}-\d{2}-\d{2}$/.test(s.date || "") || !s.quote; });
}
function loadApprovals(file, patch) {
  if (!file) return { byItem: {} };
  const a = JSON.parse(fs.readFileSync(file, "utf8"));
  const v1 = a.contract === APPROVAL_CONTRACT_V1;
  if (!v1 && a.contract !== APPROVAL_CONTRACT) throw new Error(`approvals file must declare contract "${APPROVAL_CONTRACT}"`);
  if (a.package_id !== patch.package_id || String(a.batch) !== String(patch.batch)) {
    throw new Error(`approvals are for ${a.package_id}/${a.batch}, patch is ${patch.package_id}/${patch.batch}`);
  }
  const bad = v1 ? [] : signoffProblems(a);
  if (bad.length) throw new Error(`signoffs 缺 ${bad.join(", ")}:每個人審的閘門都要寫 by / date / quote(原話)`);
  return { byItem: a.approvals || {} };
}
/**
 * 核准綁在內容版本上:approvals[item_id].content_sha 要等於現在這條的 contentSha。
 * "*" 只准用在架構閘門(以及退件);醫學與安全核准一定要逐條,不收整包萬用。
 */
function gateState(approvals, item, gate) {
  const own = approvals.byItem[item.item_id] || {};
  const all = approvals.byItem["*"] || {};
  if (own[gate] === "rejected" || all[gate] === "rejected") return "rejected";
  if (own[gate] === "approved") return !own.content_sha && gate === "architecture" ? "approved" : own.content_sha === contentSha(item) ? "approved" : own.content_sha ? "stale" : "unbound";
  if (own[gate]) return own[gate];
  if (all[gate] === "approved") return gate === "architecture" ? "approved" : "unbound";
  return all[gate] || "pending";
}

// ---------------------------------------------------------------------------
// 判定
/**
 * 架構核准只管格式與欄位。會印到卡片上的內容(新增、補欄、加深、修正、關聯)一律要 Ting 逐條核准,高風險再加 SOL 與臨床安全;
 * 只有補出處(source_update)單獨靠架構核准。2026-12-23 對抗測試:14 句危險句換個說法就躲過關鍵字,關鍵字只能決定「要不要多找 SOL」,
 * 不能決定「要不要有人看」。
 */
function requiredGates(item, risk) {
  const g = ["architecture"];
  if (item.op !== "source_update") g.push("ting");
  if (risk === "high") g.push("sol", "clinical_safety");
  return g;
}

const NOT_PROSE_RE = /^(sources|field_sources|legacy_ids)\b/;
/** 會印到卡片上的文字;來源、出處、舊 id 不算。 */
function proseOf(item) {
  if (item.op === "add_record") return Object.entries(item.record || {}).filter(([k]) => !NOT_PROSE_RE.test(k)).flatMap(([, v]) => strings(v));
  return item.op === "source_update" || NOT_PROSE_RE.test(item.field || "") ? [] : strings(item.value);
}

const hasSafetyText = (v) => strings(v).some((s) => K.SAFETY_TEXT_RE.test(normalizeText(s)));
/** 任何深度的安全鍵都算:{detail:{max_dose_mg:400}} 是數字、不是字串,正文比對看不到它。 */
function hasSafetyKey(v) {
  if (Array.isArray(v)) return v.some(hasSafetyKey);
  if (!v || typeof v !== "object") return false;
  return Object.entries(v).some(([k, x]) => !isEmpty(x) && !NOT_PROSE_RE.test(k) && (K.SAFETY_FIELD_RE.test(k) || K.SAFETY_SUBKEY_RE.test(k) || hasSafetyKey(x)));
}
/** 高風險的理由(空陣列 = 低風險)。before = 正式庫現值:刪掉安全句跟寫進安全句一樣要審。 */
function riskReasons(item, collection, before) {
  const out = [];
  if (K.SAFETY_COLLECTIONS.has(collection)) out.push("safety_collection");
  if (hasSafetyText(proseOf(item))) out.push("safety_text");
  if (item.op === "add_record") { if (hasSafetyKey(item.record)) out.push("safety_key"); return out; }
  if (K.SAFETY_FIELD_RE.test(item.field || "")) out.push("safety_field");
  if (hasSafetyKey(item.value)) out.push("safety_key");
  if (!NOT_PROSE_RE.test(item.field || "") && (item.op === "correct" || item.op === "deepen") && !isEmpty(before) && (hasSafetyText(before) || hasSafetyKey(before))) out.push("replaces_safety_text");
  return out;
}

/** 只驗得出「這不可能是一個真的編號」;編號真的存在、內容真的支持,仍要人查。 */
function sourceIdProblem(type, s) {
  const id = String(s.id || "").trim();
  if (!id) return null;
  if (type === "pubmed" && !/^(?:PMID:?\s*)?\d{1,8}$/i.test(id)) return id;
  if (type === "pmc" && !/^PMC\d+$/i.test(id)) return id;
  if (type === "dailymed" && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return id;
  if (type === "doi" && !/^(?:https?:\/\/doi\.org\/)?10\.\d{4,9}\/\S+$/i.test(id)) return id;
  return null;
}

function checkSources(item, risk, reasons) {
  const srcs = item.sources;
  if (!Array.isArray(srcs) || !srcs.length) { reasons.push("no_sources: 每條都要具名來源"); return; }
  for (const s of srcs) {
    const type = String((s && s.type) || "").toLowerCase();
    if (!type || (!s.id && !s.url && !s.locator)) { reasons.push("source_incomplete: 來源要有 type 與 id/url/locator"); return; }
    if (K.FORBIDDEN_SOURCE_TYPES.has(type)) { reasons.push(`source_is_ai: "${type}" 不是來源`); return; }
    const badId = sourceIdProblem(type, s);
    if (badId) { reasons.push(`source_id_malformed: ${type} "${badId}"`); return; }
  }
  if (risk === "high" && !srcs.some((s) => K.NAMED_SOURCE_TYPES.has(String(s.type).toLowerCase()))) {
    reasons.push("safety_needs_named_source: 安全欄位要 PubMed/DailyMed/藥典/教材頁碼這類具名來源");
  }
}

function bilingualProblems(field, value, siblingValue) {
  const out = [];
  if (/_zh$/.test(field) && strings(value).some((s) => EN_SENTENCE_RE.test(s.replace(/\([^)]*\)|（[^）]*）/g, "")))) {
    out.push(`zh_has_english_sentence: ${field}`);
  }
  if ((/_en$/.test(field) || BARE_ZH_SIDE[field]) && strings(value).some((s) => CJK_RE.test(s))) out.push(`en_has_cjk: ${field}`);
  if (/_(en|zh)$/.test(field) || BARE_ZH_SIDE[field]) {
    if (!isEmpty(value) && isEmpty(siblingValue)) out.push(`bilingual_pair_missing: ${field} 有值,對側沒有`);
    if (Array.isArray(value) && Array.isArray(siblingValue) && value.length !== siblingValue.length) {
      out.push(`bilingual_length_mismatch: ${field} ${value.length} vs ${siblingValue.length}`);
    }
  }
  return out;
}
/* 穴位檔的中文側沒有 _zh 後綴(361.json:contraindications ↔ contraindications_en;經外奇穴:cautions ↔ cautionsEn)。
 * 2026-12-21 契約:不另開 contraindications_zh(同一個欄位長兩種形狀),改由這張表認得既有的配對。 */
const BARE_ZH_SIDE = { contraindications_en: "contraindications", cautionsEn: "cautions", needlingEn: "needling", locationEn: "location", exam_pearl_en: "exam_pearl" };
/** 英文欄的中文側:先看 _zh;記錄沒有 _zh 而有不帶後綴的中文欄時,用那一欄。 */
const siblingKey = (field, rec, pend = {}) => {
  const normal = siblingOf(field), bare = BARE_ZH_SIDE[field];
  const has = (k) => k && (pend[k] !== undefined || (rec && rec[k] !== undefined));
  // 中藥卡的功效英文側叫 actions_en(js/knowledge.js 逐索引配對 functions_zh ↔ actions_en),沒有 functions_en
  if (field === "functions_zh" && !has(normal) && has("actions_en")) return "actions_en";
  if (field === "actions_en" && !has(normal) && has("functions_zh")) return "functions_zh";
  if (!bare) return normal;
  return !has(normal) && has(bare) ? bare : normal;
};
/** 配對欄(含沒有 _zh 尾碼的穴位欄、functions_zh ↔ actions_en),在同一包裡找對側用。 */
const matesOf = (field) => {
  const f = field || "", out = [siblingOf(f), BARE_ZH_SIDE[f], ...Object.keys(BARE_ZH_SIDE).filter((k) => BARE_ZH_SIDE[k] === f)];
  if (f === "functions_zh") out.push("actions_en");
  if (f === "actions_en") out.push("functions_zh");
  return [...new Set(out.filter(Boolean))];
};
const siblingOf = (field) => (/_en$/.test(field) ? field.replace(/_en$/, "_zh") : /_zh$/.test(field) ? field.replace(/_zh$/, "_en") : null);

/**
 * 形狀不合 = 寫得進去、畫面讀不到。2026-12-22:P13 的風險因子交成純字串(畫面只讀 .factor)、
 * P18 第 6 批的問診面向用 angle/question(畫面只讀 .dimension/.why),引擎都回報 0 擋下。
 */
function checkShape(store, collection, field, value, reasons, mateValue) {
  const kind = (v) => (Array.isArray(v) ? "array" : v === null ? "null" : typeof v);
  const { value: vs, entry: es } = store.shapeOf(collection, field);
  const one = (v, s, where) => {
    if (kind(v) !== s.kind) return `${where} 是 ${kind(v)},正式庫 ${s.samples} 筆都是 ${s.kind}`;
    const miss = s.kind === "object" ? s.required.filter((k) => v[k] === undefined) : [];
    return miss.length ? `${where} 缺 ${miss.join("/")}(正式庫 ${s.samples} 筆都有)` : null;
  };
  const bad = [];
  // 一段文字 ↔ 一串文字:畫面(detailPairedList)兩種都印,契約也要求安全清單交陣列,不算形狀不合
  const textList = Array.isArray(value) && value.every((v) => typeof v === "string");
  // 對側現在是一段文字:本側也交一段文字才配得起來(正式庫的多數形狀會隨新卡改變,不能讓先後順序決定誰合格)
  const matchesMate = typeof value === "string" && typeof mateValue === "string" && vs && vs.kind === "array";
  if (vs && !(vs.kind === "string" && textList) && !matchesMate) { const b = one(value, vs, field); if (b) bad.push(b); }
  if (es && Array.isArray(value)) {
    const hits = value.map((v, i) => one(v, es, `${field}[${i}]`)).filter(Boolean);
    if (hits.length) bad.push(`${hits[0]}${hits.length > 1 ? `;另有 ${hits.length - 1} 條同樣問題` : ""}`);
  }
  for (const b of bad) reasons.push(`shape_mismatch: ${b}`);
  const words = K.ENTRY_ENUMS[`${collection}.${field}`];
  const odd = words && Array.isArray(value) ? value.filter((v) => !words.has(v)) : [];
  if (odd.length) reasons.push(`value_not_in_vocabulary: ${field} "${odd.join(", ")}" 不在 ${[...words].join(" | ")}`);
  if (/^acupuncture_scope_/.test(field) && kind(value) === "object" && K.stopsDrugWithoutPrescriber(value.co_management)) reasons.push(`scope_of_practice: ${field}.co_management 寫到停藥,要寫明由開藥醫師決定`);
  const enums = K.SUBFIELD_ENUMS[`${collection}.${field}`];
  if (enums && kind(value) === "object") for (const [k, ok] of Object.entries(enums)) {
    if (value[k] !== undefined && !ok.has(value[k])) reasons.push(`value_not_in_vocabulary: ${field}.${k} "${value[k]}" 不在 ${[...ok].join(" | ")}`);
  }
}

/** 卡片宣稱「已查證」的連結,查證帳裡要有同一筆;帳可以隨包附上(--evidence)。 */
function checkEvidence(store, collection, rec, reasons) {
  for (const L of K.EVIDENCE_LEDGERS[collection] || []) {
    if (!L.when(rec)) continue;
    const f = store.load(L.file), row = ((f && f.json) || []).find((e) => e && e.drug_id === rec.id) || store.evidence.get(`${L.file}::${rec.id}`);
    const name = L.file.split("/").pop();
    if (!row) reasons.push(`evidence_ledger_missing: ${name} 沒有 ${rec.id},查證帳要跟卡片一起交(--evidence)`);
    else if (!L.ok(rec, row)) reasons.push(`evidence_ledger_mismatch: ${name} 的 ${rec.id} 跟卡片上的編號或網址不同`);
  }
}

/** 症狀卡的 taxonomy_ids 指向分類詞彙表(sym.pain…),跟症狀卡同前綴、不同層(SYMPTOM_CARD_TEMPLATE §3),不能拿去找症狀卡。 */
function checkTaxonomyIds(store, value, reasons) {
  const f = store.load("data/config/symptom_taxonomy.json");
  const ids = new Set(((f && f.json.categories) || []).map((c) => c.id));
  for (const s of strings(value)) if (!ids.has(s)) reasons.push(`unknown_taxonomy_id: ${s}`);
}

function checkRefs(store, value, reasons, selfId) {
  for (const s of strings(value)) {
    if (!K.looksLikeId(s) || s === selfId) continue;
    const hit = store.index().get(s);
    if (!hit) reasons.push(`unknown_id_reference: ${s}`);
    else if (hit.deprecated) {
      const succ = store.successorOf(s);
      reasons.push(`retired_id_reference: ${s}` + (succ ? ` → 建議 ${succ}` : ""));
    }
  }
}

/** 一條 item 的完整判定。pending = 同一包裡排在它前面的條目寫入後的狀態(用來判雙語對側)。 */
function judge(store, patch, item, approvals, pendingByRecord) {
  const reasons = [];
  const r = { item_id: item.item_id, op: item.op, record_id: item.record_id, field: item.field || null };
  if (!item.item_id) reasons.push("schema: item_id 必填");
  if (!OPS.has(item.op)) { reasons.push(`schema: op 必須是 ${[...OPS].join("/")}`); return { ...r, status: "blocked", reasons }; }
  if (typeof item.record_id !== "string" || !item.record_id) { reasons.push("schema: record_id 必填"); return { ...r, status: "blocked", reasons }; }

  const collection = item.collection || K.collectionForId(item.record_id);
  r.collection = collection;
  if (!collection || !K.COLLECTIONS[collection]) { reasons.push(`unknown_collection: ${item.record_id} 對不到任何正式集合(新領域要先定契約)`); return { ...r, status: "blocked", reasons }; }
  if (!store.records(collection)) { reasons.push(`collection_file_missing: ${K.COLLECTIONS[collection].file}`); return { ...r, status: "blocked", reasons }; }
  const onFile = item.op === "add_record" ? null : store.find(collection, item.record_id);
  const at = (f) => { try { return onFile ? getAt(onFile, parsePath(f)) : undefined; } catch { return undefined; } };
  const why = riskReasons(item, collection, at(item.field));
  // 雙語一對一起審:中文寫「急診」、英文寫 "ER",不能只有一側送 SOL。對側不在這一包就看正式庫現值。
  for (const mate of item.op === "source_update" ? [] : matesOf(item.field)) {
    const inPatch = (pendingByRecord.get(item.record_id) || {})[mate];
    const mateVal = inPatch !== undefined ? inPatch : at(mate);
    if (isEmpty(mateVal)) continue;
    if (!why.length && riskReasons({ op: item.op, field: mate, value: mateVal }, collection, at(mate)).length) why.push("mate_is_safety");
    if (!Array.isArray(item.value) || item.op !== "add_relation") {
      const isEn = /_en$/.test(item.field) || !!BARE_ZH_SIDE[item.field];
      const sig = isEn ? pairSignals(mateVal, item.value) : pairSignals(item.value, mateVal);
      if (sig.length) { r.review_signals = sig; why.push("bilingual_signal"); }
    }
  }
  if (item.op === "add_record") for (const k of Object.keys(item.record || {})) if (/_zh$/.test(k)) {
    const sig = pairSignals(item.record[k], item.record[siblingOf(k)]);
    if (sig.length) { (r.review_signals = r.review_signals || []).push(...sig.map((x) => ({ field: k, ...x }))); if (!why.includes("bilingual_signal")) why.push("bilingual_signal"); }
  }
  const risk = why.length ? "high" : "low";
  r.risk = risk; r.risk_reasons = why; r.content_sha = contentSha(item);
  const note = proseOf(item).map((s) => (s.match(K.INTERNAL_NOTE_RE) || [])[0]).find(Boolean);
  if (note) reasons.push(`internal_note_in_content: 「${note}」是開發註記,寫進 manifest,不印到卡片上`);
  const existing = store.find(collection, item.record_id);
  const pend = pendingByRecord.get(item.record_id) || {};

  let before, after;
  if (item.op === "add_record") {
    const rec = item.record;
    if (!rec || typeof rec !== "object" || rec.id !== item.record_id) reasons.push("schema: add_record 要帶 record,且 record.id = record_id");
    else {
      if (existing) {
        if (same(existing, rec)) return { ...r, status: "already_applied", reasons: [] };
        reasons.push(`duplicate_id: ${item.record_id} 已存在(要補欄位請用 fill/deepen)`);
      }
      if (rec.review_status !== "draft") reasons.push('new_record_must_be_draft: review_status 要是 "draft"');
      if (Object.keys(rec).some((k) => /^_staged/.test(k))) reasons.push("staging_metadata_in_record: _staged_* 欄位放 manifest,不進正式庫");
      const names = ["name_zh", "name_en"].map((k) => rec[k]).filter((x) => typeof x === "string" && x.trim());
      const norm = (s) => s.replace(/[\s()（）·・\-]/g, "").toLowerCase();
      for (const other of store.records(collection)) {
        if (!other || other.id === rec.id || other.review_status === "deprecated") continue;
        const theirs = [other.name_zh, other.name_en, ...(other.aliases_zh || []), ...(other.aliases_en || [])].filter((x) => typeof x === "string");
        const clash = names.find((n) => theirs.some((t) => norm(t) === norm(n)));
        if (clash) { reasons.push(`possible_duplicate: "${clash}" 已是 ${other.id} 的名稱/別名`); break; }
      }
      for (const k of Object.keys(rec)) {
        for (const p of bilingualProblems(k, rec[k], rec[siblingOf(k)])) reasons.push(p);
      }
      for (const k of Object.keys(rec)) if (!isEmpty(rec[k])) checkShape(store, collection, k, rec[k], reasons, rec[siblingOf(k)]);
      const refsOnly = { ...rec };
      delete refsOnly.id;
      delete refsOnly.legacy_ids; // 舊 id 對照:本來就不該是現行記錄
      if (collection === "symptoms" && rec.taxonomy_ids !== undefined) {
        checkTaxonomyIds(store, rec.taxonomy_ids, reasons);
        delete refsOnly.taxonomy_ids;
      }
      checkRefs(store, refsOnly, reasons, rec.id);
      checkEvidence(store, collection, rec, reasons);
      const fresh = Object.keys(rec).filter((k) => !store.knownField(collection, k));
      if (fresh.length) r.warnings = [`new_field: ${fresh.join(", ")} 在 ${collection} 沒人用過也沒登記,畫面不會印`];
      before = null; after = rec;
    }
  } else {
    if (!existing) reasons.push(`unknown_record: ${item.record_id} 不在 ${collection}`);
    else if (existing.review_status === "deprecated") {
      const succ = store.successorOf(item.record_id);
      reasons.push(`retired_record: ${item.record_id} 已退役` + (succ ? ` → 建議改寫 ${succ}` : ""));
    }
    let steps = null;
    try { steps = parsePath(item.field); } catch (e) { reasons.push(`schema: field 路徑不合法 (${e.message})`); }
    if (steps && PROTECTED_FIELDS.has(steps[0].key)) reasons.push(`protected_field: ${steps[0].key} 不經研究包修改`);
    if (steps && /^_staged/.test(steps[0].key)) reasons.push("staging_metadata_in_record: _staged_* 不進正式庫");
    if (steps && !store.knownField(collection, steps[0].key)) {
      reasons.push(`new_field: ${collection} 沒有任何一筆用過「${steps[0].key}」—— 新欄位要先進 ${FIELD_EXT_FILE}(架構決定),不然寫進去也沒有畫面會印`);
    }
    if (existing && steps && !reasons.length) {
      const current = getAt(existing, steps);
      before = current;
      if (isEmpty(item.value)) reasons.push("empty_value: 研究包不清空欄位(紅線 3)");
      if (item.expect !== undefined && !same(current, item.expect) && !same(current, item.value)) {
        reasons.push("conflict: 現況已不等於 expect(main 在研究包之後被改過),重新對帳");
      }
      if (item.op === "add_relation" || item.op === "source_update") {
        const add = Array.isArray(item.value) ? item.value : [item.value];
        if (item.op === "source_update" && !K.SOURCE_FIELD_RE.test(steps[0].key)) reasons.push(`op_field_mismatch: source_update 只能寫來源欄,不能寫 ${steps[0].key}(正文用 fill / deepen)`);
        if (item.op === "add_relation" && !add.every((v) => K.looksLikeId(v))) reasons.push(`op_field_mismatch: add_relation 的值要全是 id;正文用 fill / deepen`);
        if (current !== undefined && current !== null && !Array.isArray(current)) reasons.push(`not_an_array: ${item.field} 現況不是陣列,不能用 ${item.op}`);
        else {
          const cur = current || [];
          const missing = add.filter((v) => !cur.some((c) => same(c, v)));
          if (!missing.length) return { ...r, risk, status: "already_applied", reasons: [] };
          after = cur.concat(missing);
        }
        if (item.op === "add_relation") checkRefs(store, add, reasons, item.record_id);
      } else {
        if (same(current, item.value)) return { ...r, risk, status: "already_applied", reasons: [] };
        after = item.value;
        if (item.op === "fill" && !isEmpty(current)) reasons.push(`not_empty: ${item.field} 已有內容,補空欄不能覆寫(要改請用 deepen/correct)`);
        if (item.op === "deepen") {
          if (isEmpty(current)) reasons.push(`nothing_to_deepen: ${item.field} 是空的,請用 fill`);
          else if (textLen(item.value) < textLen(current)) reasons.push(`shrinks: deepen 後 ${textLen(item.value)} 字 < 原本 ${textLen(current)} 字(紅線 3)`);
          else if (Array.isArray(current) && Array.isArray(item.value) && current.some((c) => !item.value.some((v) => same(v, c)))) {
            reasons.push("drops_items: deepen 後原有清單項目不見了(先搬再改)");
          }
          if (!item.reason) reasons.push("schema: deepen 要寫 reason");
          if (item.expect === undefined) {
            const b = store.baseValue(collection, item.record_id, steps, patch.base_main_sha);
            if (!b.known) reasons.push("expect_missing: deepen 沒帶 expect,基準版也讀不到,無法證明不會蓋掉較新的內容");
            else if (!same(b.value, current)) reasons.push(`conflict: ${item.field} 在基準 ${String(patch.base_main_sha).slice(0, 8)} 之後被改過,重新對帳`);
          }
        }
        if (item.op === "correct") {
          if (item.expect === undefined) reasons.push("schema: correct 一定要帶 expect(寫明改的是哪個舊值)");
          if (!item.reason) reasons.push("schema: correct 要寫 reason");
        }
        checkRefs(store, item.value, reasons, item.record_id);
      }
      // 巢狀路徑(risk_factors_zh[2].factor)也要看「寫完之後整個欄位」合不合,不能因為路徑深就跳過
      const topKey = steps[0].key;
      let topAfter = after;
      if (steps.length > 1) {
        const box = { [topKey]: existing[topKey] === undefined ? undefined : JSON.parse(JSON.stringify(existing[topKey])) };
        try {
          const parent = getAt(box, steps.slice(0, -1)), last = steps[steps.length - 1];
          if (last.index !== undefined && last.index > (Array.isArray(parent) ? parent.length : 0)) reasons.push(`path_gap: ${item.field} 跳過中間的位置,會留下空洞`);
          else if (steps.slice(0, -1).some((s, i) => s.index !== undefined && getAt(box, steps.slice(0, i + 1)) === undefined)) reasons.push(`path_gap: ${item.field} 的上一層不存在`);
          else { setAt(box, steps, after); topAfter = box[topKey]; }
        } catch (e) { reasons.push(`schema: ${item.field} 寫不進去(${e.message})`); }
      }
      if (!isEmpty(topAfter) && !K.SOURCE_FIELD_RE.test(topKey)) checkShape(store, collection, topKey, topAfter, reasons, siblingKey(topKey, existing, pend) ? existing[siblingKey(topKey, existing, pend)] : undefined);
      const sib = siblingKey(topKey, existing, pend);
      if (sib) {
        const sibVal = pend[sib] !== undefined ? pend[sib] : existing[sib];
        for (const p of bilingualProblems(topKey, topAfter, sibVal)) reasons.push(p);
      }
    }
  }
  if (item.op !== "source_update") checkSources(item, risk, reasons);
  else if (!Array.isArray(item.sources) && strings(item.value).length === 0) reasons.push("no_sources");

  r.before = before; r.after = after;
  if (item.field && item.op !== "source_update") {
    const top = String(item.field).split(/[.[]/)[0];
    if (!store.referencedByRenderer(top)) r.warnings = [`not_referenced_by_renderer: 畫面程式碼找不到「${top}」,寫進去可能看不到`];
  }
  if (reasons.length) return { ...r, status: "blocked", reasons };
  const need = requiredGates(item, risk);
  const states = Object.fromEntries(need.map((g) => [g, gateState(approvals, item, g)]));
  r.approvals = states;
  if (Object.values(states).includes("rejected")) return { ...r, status: "blocked", reasons: ["rejected_by_reviewer"] };
  const missing = need.filter((g) => states[g] !== "approved");
  if (missing.length) return { ...r, status: "needs_approval", reasons: missing.map((g) => (states[g] === "stale" || states[g] === "unbound" ? `approval_${states[g]}_${g}` : `awaiting_${g}`)) };
  return { ...r, status: "ready", reasons: [] };
}

function validatePatchShape(patch) {
  const errs = [];
  if (!patch || patch.contract !== PATCH_CONTRACT) errs.push(`contract 必須是 "${PATCH_CONTRACT}"`);
  for (const k of ["package_id", "batch", "items"]) if (patch && patch[k] === undefined) errs.push(`${k} 必填`);
  if (patch && !Array.isArray(patch.items)) errs.push("items 必須是陣列");
  const seen = new Set(), paths = new Set();
  for (const it of (patch && patch.items) || []) {
    if (seen.has(it.item_id)) errs.push(`item_id 重複: ${it.item_id}`);
    seen.add(it.item_id);
    if (it.op !== "add_record" && it.op !== "add_relation" && it.op !== "source_update") {
      const p = `${it.record_id}::${it.field}`;
      if (paths.has(p)) errs.push(`同一欄位在包內出現兩次: ${p}(帳本自相矛盾,不猜哪條對)`);
      paths.add(p);
    }
  }
  return errs;
}

function evaluate(store, patch, approvals) {
  const shape = validatePatchShape(patch);
  if (shape.length) return { fatal: shape, results: [] };
  const pending = new Map();
  for (const it of patch.items) {
    if (it.op === "add_record" || !it.field || it.field.includes(".") || it.field.includes("[")) continue;
    if (!pending.has(it.record_id)) pending.set(it.record_id, {});
    pending.get(it.record_id)[it.field] = it.value;
  }
  const results = patch.items.map((it) => judge(store, patch, it, approvals, pending));
  // 雙語成對:一邊沒過,另一邊也不准單獨上(不然正式庫會出現只有一種語言的欄位)
  const byKey = new Map(patch.items.map((it, i) => [`${it.record_id}::${it.field}`, i]));
  let changed = true;
  while (changed) {
    changed = false;
    patch.items.forEach((it, i) => {
      if (!it.field || results[i].status !== "ready") return;
      const j = matesOf(it.field).map((s) => byKey.get(`${it.record_id}::${s}`)).find((x) => x !== undefined);
      if (j === undefined) return;
      const st = results[j].status;
      if (st === "ready" || st === "already_applied") return;
      results[i] = { ...results[i], status: st === "blocked" ? "blocked" : "needs_approval", reasons: [`pair_held: 對側 ${patch.items[j].item_id} 是 ${st}`] };
      changed = true;
    });
  }
  return { fatal: [], results, pending };
}

/** 把前置研究包的 add_record 放進記憶體(不標 dirty,write() 不會寫出去)。 */
function assumePatch(store, patch) {
  let n = 0;
  for (const it of patch.items || []) {
    if (it.op !== "add_record" || !it.record) continue;
    const name = K.collectionForId(it.record_id);
    const recs = name && store.records(name);
    if (!recs || store.find(name, it.record_id)) continue;
    recs.push(JSON.parse(JSON.stringify(it.record)));
    n++;
  }
  store.invalidate();
  return n;
}

function summarize(results) {
  const s = { total: results.length, ready: 0, already_applied: 0, needs_approval: 0, blocked: 0 };
  for (const r of results) s[r.status]++;
  return s;
}

// ---------------------------------------------------------------------------
// 寫入 / 回滾
function applyPatch(store, patch, approvals, opts = {}) {
  const ev = evaluate(store, patch, approvals);
  if (ev.fatal.length) return { fatal: ev.fatal };
  const entries = [];
  for (let i = 0; i < patch.items.length; i++) {
    const res = ev.results[i];
    if (res.status !== "ready") continue;
    const it = patch.items[i];
    // 前面的條目可能改了同一筆:用最新狀態再判一次,不是 ready 就跳過
    store.invalidate();
    const again = judge(store, patch, it, approvals, ev.pending);
    if (again.status !== "ready") { res.status = again.status; res.reasons = again.reasons; continue; }
    const c = K.COLLECTIONS[again.collection];
    const f = store.load(c.file);
    if (it.op === "add_record") {
      for (const L of K.EVIDENCE_LEDGERS[again.collection] || []) {
        const row = store.evidence.get(`${L.file}::${it.record_id}`), lf = row && store.load(L.file);
        if (!row || !lf || lf.json.some((e) => e.drug_id === it.record_id)) continue;
        lf.json.push(JSON.parse(JSON.stringify(row))); lf.dirty = true;
        entries.push({ item_id: `${it.item_id}::evidence`, op: "evidence_row", file: L.file, record_id: it.record_id, path: null, before: null, after: row });
      }
      (c.key ? f.json[c.key] : f.json).push(JSON.parse(JSON.stringify(it.record)));
      entries.push({ item_id: it.item_id, op: it.op, file: c.file, record_id: it.record_id, content_sha: contentSha(it), path: null, before: null, after: it.record });
    } else {
      const rec = store.find(again.collection, it.record_id);
      setAt(rec, parsePath(it.field), JSON.parse(JSON.stringify(again.after)));
      entries.push({ item_id: it.item_id, op: it.op, file: c.file, record_id: it.record_id, content_sha: contentSha(it), path: it.field, before: again.before === undefined ? null : again.before, before_absent: again.before === undefined, after: again.after });
    }
    f.dirty = true;
  }
  let written = [], auditFile = null;
  if (!opts.dryRun && entries.length) {
    written = store.write();
    const dir = path.join(store.root, "data", "ingest", "audit");
    fs.mkdirSync(dir, { recursive: true });
    const stamp = (opts.now || new Date().toISOString()).replace(/[:.]/g, "-");
    auditFile = path.join(dir, `${patch.package_id}__${patch.batch}__${stamp}.json`);
    const audit = { contract: AUDIT_CONTRACT, package_id: patch.package_id, batch: patch.batch, branch: patch.branch || null,
      base_main_sha: patch.base_main_sha || null, applied_at: opts.now || new Date().toISOString(), files: written, entries };
    fs.writeFileSync(auditFile, JSON.stringify(audit, null, 2) + "\n");
  }
  return { fatal: [], results: ev.results, entries, written, auditFile };
}

function rollback(store, audit, opts = {}) {
  if (audit.contract !== AUDIT_CONTRACT) throw new Error(`not an ingest audit file (${AUDIT_CONTRACT})`);
  const out = { restored: [], conflicts: [] };
  for (const e of [...audit.entries].reverse()) {
    if (e.op === "evidence_row") {
      const lf = store.load(e.file), i = lf.json.findIndex((r) => r && r.drug_id === e.record_id);
      if (i >= 0 && !same(lf.json[i], e.after)) { out.conflicts.push(`${e.item_id}: 查證帳後來又被改過,不移除`); continue; }
      if (i >= 0) { lf.json.splice(i, 1); lf.dirty = true; }
      out.restored.push(e.item_id); continue;
    }
    const collection = Object.keys(K.COLLECTIONS).find((n) => K.COLLECTIONS[n].file === e.file);
    const f = store.load(e.file);
    const recs = K.COLLECTIONS[collection].key ? f.json[K.COLLECTIONS[collection].key] : f.json;
    const idx = recs.findIndex((r) => r && (r.id || r.code) === e.record_id);
    if (e.op === "add_record") {
      if (idx < 0) { out.restored.push(e.item_id); continue; }
      if (!same(recs[idx], e.after)) { out.conflicts.push(`${e.item_id}: 新增後又被改過,不移除`); continue; }
      recs.splice(idx, 1);
    } else {
      if (idx < 0) { out.conflicts.push(`${e.item_id}: 記錄不見了`); continue; }
      const steps = parsePath(e.path);
      if (!same(getAt(recs[idx], steps), e.after)) { out.conflicts.push(`${e.item_id}: ${e.path} 寫入後又被改過,不還原`); continue; }
      setAt(recs[idx], steps, e.before_absent ? undefined : e.before);
    }
    f.dirty = true;
    out.restored.push(e.item_id);
  }
  if (!opts.dryRun) out.written = store.write();
  return out;
}

// ---------------------------------------------------------------------------
// lift:「additive patch」舊格式 → 契約格式(P13 condition / P14 pattern 這一型;不為單一包寫 importer)
function parseSourceString(s) {
  const m = String(s).match(/^\s*([A-Za-z_]+)\s*:\s*([^\s(]+)?\s*(.*)$/);
  if (!m) return { type: "unspecified", locator: String(s) };
  const type = m[1].toLowerCase();
  return { type, id: m[2] || undefined, locator: String(s) };
}
function liftAdditive(src, { packageId, batch, branch, baseSha }) {
  const items = [], skipped = [];
  for (const p of src.patches || []) {
    const rid = p.condition_id || p.pattern_id || p.drug_id || p.herb_id || p.formula_id || p.symptom_id || p.id;
    const fields = p.canonical_field_patches_additive || {};
    const fsrc = p.field_sources_additive || {};
    for (const [field, raw] of Object.entries(fields)) {
      // 安全欄位一律陣列(data/config/field_shape_convention.json):只包形狀,不切語意
      const value = typeof raw === "string" && /^(contraindications|cautions|warnings|red_flags)_(zh|en)$/.test(field) ? [raw] : raw;
      const own = fsrc[field] || fsrc[siblingOf(field) || ""] || [];
      items.push({ item_id: `${packageId}.${batch}.${rid}.${field}`, op: "fill", record_id: rid, field, value, sources: own.map(parseSourceString) });
    }
    for (const [field, strs] of Object.entries(fsrc)) {
      if (!fields[field]) continue;
      items.push({ item_id: `${packageId}.${batch}.${rid}.field_sources.${field}`, op: "source_update", record_id: rid, field: `field_sources.${field}`, value: strs, sources: strs.map(parseSourceString) });
    }
    for (const k of Object.keys(p)) {
      if (/extended|enrichment|evidence_layer|verified_.*sources/.test(k)) skipped.push(`${rid}.${k}`);
    }
  }
  return { patch: { contract: PATCH_CONTRACT, package_id: packageId, batch, branch: branch || null, base_main_sha: baseSha || src.baseline_main_commit || null,
    scope: `lifted from additive patch (${(src.patches || []).length} records)`, created_at: new Date().toISOString().slice(0, 10), items }, skipped };
}

/**
 * lift --from-deltas:P07 這一型「field_deltas」稽核(西藥標籤逐節比對)→ 契約格式。
 * 每個 delta 是 { field: "warnings_en / warnings_zh", change_type, old_state, new_candidate_en, new_candidate_zh, spl_section }。
 * missing_field_fill → fill;其他 → correct,expect 取 lift 當下 main 的現值(寫進 expect_basis,審的人看得到基準)。
 * 研究包自己的 old_state 是描述文字,不能當 expect。
 */
function liftDeltas(src, { packageId, batch, branch, store, baseSha }) {
  const items = [], skipped = [];
  const rows = Object.values(src).filter(Array.isArray).flat().filter((x) => x && x.drug_id && Array.isArray(x.field_deltas));
  for (const row of rows) {
    for (const d of row.field_deltas) {
      const names = String(d.field || "").split("/").map((s) => s.trim()).filter(Boolean);
      const en = names.find((n) => /_en$/.test(n)), zh = names.find((n) => /_zh$/.test(n));
      if (!en || !zh || d.new_candidate_en === undefined || d.new_candidate_zh === undefined) { skipped.push(`${row.drug_id}.${d.field}`); continue; }
      const sources = [{ type: "dailymed", id: row.setid, url: row.dailymed_xml_url, locator: `${d.spl_section || ""} (SPL v${row.live_spl_version || "?"}, ${row.live_published_date || "?"})` }];
      for (const [field, value] of [[en, d.new_candidate_en], [zh, d.new_candidate_zh]]) {
        const rec = store && store.find("drugs", row.drug_id);
        const current = rec ? rec[field] : undefined;
        const op = d.change_type === "missing_field_fill" || isEmpty(current) ? "fill" : "correct";
        const it = { item_id: `${packageId}.${batch}.${row.drug_id}.${field}`, op, record_id: row.drug_id, field, value, sources,
          reason: `${d.change_type}: ${d.spl_section || ""}`.trim() };
        if (op === "correct") { it.expect = current === undefined ? null : current; it.expect_basis = `main${baseSha ? "@" + baseSha : ""} at lift time`; }
        items.push(it);
      }
    }
  }
  return { patch: { contract: PATCH_CONTRACT, package_id: packageId, batch, branch: branch || null, base_main_sha: baseSha || src.base_commit || null,
    scope: `lifted from field_deltas (${rows.length} records)`, created_at: new Date().toISOString().slice(0, 10), items }, skipped };
}

// ---------------------------------------------------------------------------
// discover / queue
function git(args, cwd) { return execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 1 << 28 }).trim(); }
function discover(root) {
  const out = [];
  let refs = [];
  try { refs = git(["for-each-ref", "--format=%(refname:short) %(objectname:short)", "refs/remotes/origin/antigravity"], root).split("\n").filter(Boolean); } catch { /* 不是 git repo */ }
  for (const line of refs) {
    const [ref, sha] = line.split(" ");
    let files = [];
    try { files = git(["ls-tree", "-r", "--name-only", ref, "--", "data/staging"], root).split("\n").filter((f) => /data\/staging\/[^/]+\/(master_manifest\.json|.*\.patch\.json)$/.test(f)); } catch { continue; }
    if (!files.length) continue;
    let inMain = false, ahead = null;
    try { git(["merge-base", "--is-ancestor", ref, "origin/main"], root); inMain = true; } catch { /* not merged */ }
    try { ahead = Number(git(["rev-list", "--count", `origin/main..${ref}`], root)); } catch { /* ignore */ }
    for (const mf of files.filter((f) => f.endsWith("master_manifest.json"))) {
      let m = {};
      try { m = JSON.parse(git(["show", `${ref}:${mf}`], root)); } catch { /* ignore */ }
      const dir = mf.replace(/\/master_manifest\.json$/, "");
      out.push({ package_id: dir.split("/").pop(), declared_package: m.package_id || m.package || null, branch: ref.replace(/^origin\//, ""), head_sha: sha, in_main: inMain, ahead,
        base_main_sha: m.base_main_commit || m.baseline_main_commit || null, declared_status: m.status || m.review_status || null, dir,
        contract_patches: files.filter((f) => f.startsWith(dir + "/") && f.endsWith(".patch.json")) });
    }
  }
  return out;
}

const QUEUE_FILE = "data/ingest/review_queue.json";
const QUEUE_STATUS = new Set(["pending", "in_review", "approved", "partial", "rejected", "not_applicable"]);
const READINESS = new Set(["not_ready", "partial", "ready", "integrated", "on_hold"]);
function checkQueue(q) {
  const errs = [];
  if (!q || q.contract !== "acuting-knowledge-review-queue-v1" || !Array.isArray(q.packages)) return ["review_queue: contract/packages 不對"];
  const ids = new Set();
  for (const p of q.packages) {
    const at = p.package_id || "(no id)";
    if (!p.package_id) errs.push("package_id 必填");
    if (ids.has(p.package_id)) errs.push(`package_id 重複: ${at}`);
    ids.add(p.package_id);
    for (const k of ["source_verification", "sol_review", "clinical_safety", "architecture_review"]) {
      if (!QUEUE_STATUS.has(p[k])) errs.push(`${at}.${k}="${p[k]}" 不在 ${[...QUEUE_STATUS].join("/")}`);
    }
    if (!READINESS.has(p.integration_readiness)) errs.push(`${at}.integration_readiness="${p.integration_readiness}" 不在 ${[...READINESS].join("/")}`);
    if (!Array.isArray(p.blockers)) errs.push(`${at}.blockers 要是陣列`);
    if (!Array.isArray(p.integration_commits)) errs.push(`${at}.integration_commits 要是陣列`);
    if (p.integration_readiness === "integrated" && !(p.integration_commits || []).length) errs.push(`${at}: integrated 但沒有 integration_commits`);
    if (p.integration_readiness === "ready" && (p.blockers || []).length) errs.push(`${at}: ready 但還有 blockers`);
  }
  return errs;
}

// ---------------------------------------------------------------------------
// CLI
function argVal(argv, flag) { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; }
function short(v) { const s = v === undefined ? "∅" : JSON.stringify(v); return s.length > 140 ? s.slice(0, 140) + "…" : s; }

function main(argv) {
  const cmd = argv[0];
  const root = path.resolve(argVal(argv, "--root") || REPO);
  const asJson = argv.includes("--json");
  const store = new Store(root);
  if (cmd === "discover") {
    const d = discover(root);
    if (asJson) return console.log(JSON.stringify(d, null, 2)), 0;
    console.log(`研究包(遠端 origin/antigravity/*,${d.length} 個 manifest)`);
    for (const p of d) console.log(`  ${p.package_id.padEnd(16)} ${p.in_main ? "已在 main" : `未合併 +${p.ahead}`}  ${p.head_sha}  ${p.branch}  契約格式 patch:${p.contract_patches.length}`);
    return 0;
  }
  if (cmd === "check" || cmd === "preview" || cmd === "apply") {
    const pf = argv[1];
    if (!pf) { console.error("usage: knowledge-ingest.js " + cmd + " <patch.json> [--approvals <f>]"); return 2; }
    const patch = JSON.parse(fs.readFileSync(pf, "utf8"));
    const approvals = loadApprovals(argVal(argv, "--approvals"), patch);
    const assumed = argv.flatMap((a, i) => (a === "--assume" ? [argv[i + 1]] : []));
    if (assumed.length && cmd === "apply") { console.error("apply 不收 --assume:前置包要先真的落庫"); return 2; }
    for (const f of assumed) { const n = assumePatch(store, JSON.parse(fs.readFileSync(f, "utf8"))); if (!asJson) console.log(`假設前置已落庫:${path.basename(f)} 新記錄 ${n} 筆(只在記憶體)`); }
    for (const f of argv.flatMap((a, i) => (a === "--evidence" ? [argv[i + 1]] : []))) { const e = JSON.parse(fs.readFileSync(f, "utf8")); store.addEvidence(e.ledger, e.rows); }
    if (cmd === "apply" && !argVal(argv, "--approvals")) { console.error("apply 一定要 --approvals(明確核准才寫)"); return 2; }
    const res = cmd === "apply" ? applyPatch(store, patch, approvals, { dryRun: argv.includes("--dry-run") }) : evaluate(store, patch, approvals);
    if (res.fatal.length) { console.error("FAIL 契約格式:\n  " + res.fatal.join("\n  ")); return 1; }
    const sum = summarize(res.results);
    if (asJson) { console.log(JSON.stringify({ summary: sum, results: res.results, written: res.written || [], audit: res.auditFile || null }, null, 2)); return 0; }
    console.log(`${patch.package_id}/${patch.batch}:${sum.total} 條 — ready ${sum.ready}、已套用 ${sum.already_applied}、待核准 ${sum.needs_approval}、擋下 ${sum.blocked}`);
    const reasonCount = {};
    for (const r of res.results) for (const x of r.reasons) { const k = x.split(":")[0]; reasonCount[k] = (reasonCount[k] || 0) + 1; }
    const warned = res.results.filter((r) => (r.warnings || []).length).length;
    if (warned) {
      const fields = {};
      for (const r of res.results) for (const w of r.warnings || []) for (const k of w.match(/[a-z_0-9]+(?=[,」 ])/g) || []) if (/_/.test(k) && !/^(not_referenced|new_field)/.test(k) && !K.COLLECTIONS[k]) fields[k] = (fields[k] || 0) + 1;
      console.log(`  警告:${warned} 條的欄位在畫面程式碼裡找不到或沒登記(不擋,但寫進去可能看不到):${Object.entries(fields).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join("、")}`);
    }
    if (Object.keys(reasonCount).length) console.log("  原因統計: " + Object.entries(reasonCount).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join("、"));
    for (const r of res.results) {
      if (cmd === "check" && r.status === "ready") continue;
      console.log(`  [${r.status}] ${r.item_id}${r.risk === "high" ? " ⚠高風險" : ""}${r.reasons.length ? " — " + r.reasons.join("; ") : ""}`);
      if (cmd === "preview" && (r.status === "ready" || r.status === "needs_approval")) {
        console.log(`      前: ${short(r.before)}\n      後: ${short(r.after)}`);
      }
    }
    if (cmd === "apply") {
      console.log(res.entries.length ? `寫入 ${res.entries.length} 條,檔案 ${res.written.join(", ") || "(dry-run)"}${res.auditFile ? `\n稽核/回滾檔: ${path.relative(root, res.auditFile)}` : ""}` : "沒有可寫的條目(重跑安全:什麼都沒動)");
      if (argv.includes("--build") && res.written && res.written.length) execFileSync(process.execPath, [path.join(root, "scripts", "build-data.js")], { cwd: root, stdio: "inherit" });
    }
    return 0;
  }
  if (cmd === "rollback") {
    const audit = JSON.parse(fs.readFileSync(argv[1], "utf8"));
    const res = rollback(store, audit, { dryRun: argv.includes("--dry-run") });
    console.log(`還原 ${res.restored.length} 條,衝突 ${res.conflicts.length}${res.conflicts.length ? "\n  " + res.conflicts.join("\n  ") : ""}`);
    return res.conflicts.length ? 1 : 0;
  }
  if (cmd === "lift") {
    const fromDeltas = argVal(argv, "--from-deltas");
    const src = JSON.parse(fs.readFileSync(fromDeltas || argVal(argv, "--from-additive"), "utf8"));
    const opts = { packageId: argVal(argv, "--package"), batch: argVal(argv, "--batch"), branch: argVal(argv, "--branch"), store };
    if (fromDeltas) { try { opts.baseSha = git(["rev-parse", "--short", "HEAD"], root); } catch { /* not a repo */ } }
    const { patch, skipped } = fromDeltas ? liftDeltas(src, opts) : liftAdditive(src, opts);
    fs.writeFileSync(argVal(argv, "--out"), JSON.stringify(patch, null, 2) + "\n");
    console.log(`轉出 ${patch.items.length} 條;沒有正式欄位、未轉的區塊 ${skipped.length} 個(留 staging)`);
    return 0;
  }
  if (cmd === "queue") {
    const f = path.join(root, QUEUE_FILE);
    const q = JSON.parse(fs.readFileSync(f, "utf8"));
    const errs = checkQueue(q);
    if (argv.includes("--check")) {
      if (errs.length) { console.error("FAIL review_queue:\n  " + errs.join("\n  ")); return 1; }
      console.log(`PASS review_queue: ${q.packages.length} 個研究包`);
      return 0;
    }
    if (asJson) return console.log(JSON.stringify(q, null, 2)), 0;
    for (const p of q.packages) {
      console.log(`${p.package_id.padEnd(14)} ${p.integration_readiness.padEnd(10)} 來源:${p.source_verification} SOL:${p.sol_review} 安全:${p.clinical_safety} 架構:${p.architecture_review}${p.blockers.length ? "  ⛔ " + p.blockers[0] + (p.blockers.length > 1 ? ` (+${p.blockers.length - 1})` : "") : ""}`);
    }
    return errs.length ? 1 : 0;
  }
  console.error("usage: knowledge-ingest.js discover|check|preview|apply|rollback|lift|queue  (見檔頭)");
  return 2;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { contentSha, loadApprovals, Store, evaluate, assumePatch, applyPatch, rollback, liftAdditive, liftDeltas,checkQueue, validatePatchShape, summarize, PATCH_CONTRACT, APPROVAL_CONTRACT, AUDIT_CONTRACT };
