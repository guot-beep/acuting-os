#!/usr/bin/env node
/* 結帳安全確認的英文版(js/avs-checkout-english.js):每一種判讀都有英文、一條不少、只說病歷寫了什麼。全部虛構。 */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const errors = [], box = vm.createContext({ console: { log() {}, error: (...a) => errors.push(a.join(" ")) } });
const src = read("js/avs.js"), enSrc = read("js/avs-checkout-english.js");
vm.runInContext(src, box); vm.runInContext(enSrc, box);
const A = box.AcuTingAVS, E = box.AcuTingAVSEnglish, out = [];
const check = (name, fn) => { let r; try { r = fn(); } catch (e) { r = e.message; } out.push([name, r === true, r === true ? "" : r]); };
const table = (s, name) => { const m = s.match(new RegExp(`const ${name} = (\\{[\\s\\S]*?\\});?\\r?\\n`)); if (!m) throw new Error("找不到 " + name); return vm.runInNewContext("(" + m[1] + ")"); };
for (const [zh, en, min] of [["TOKEN_ZH", "TOKEN", 13], ["SOURCE_ZH", "SOURCE", 7], ["REASON_ZH", "REASON", 45], ["PHASE_ZH", "PHASE", 4]]) check(`${en}:中文有的,英文都有`, () => {
  const a = Object.keys(table(src, zh)), b = table(enSrc, en), miss = a.filter((k) => !b[k] || /[一-鿿]/.test(b[k])), extra = Object.keys(b).filter((k) => !a.includes(k));
  return a.length >= min && !miss.length && !extra.length || `${a.length} 個;缺 ${miss};多 ${extra}`;
});
const flags = ["on warfarin", "no warfarin", "warfarin", "blood thinner", "warfarin stopped 2024", "patient's mother takes warfarin", "aspirin allergy but takes it daily", "化療中", "chemotherapy completed 2018", "尚未化療", "chemo status unknown", "pain radiating to left leg",
  "pregnant", "not pregnant", "pregnancy unknown", "pregnancy_review", "safety.pregnancy", "safety.not_real", "anticoagulant_review", "easy bruising", "pacemaker", "no pacemaker", "prediabetes", "something nobody has a rule for", "not taking warfarin as prescribed", "懷孕", "沒有懷孕"];
const row = (x) => ({ id: "x", agentId: "", nameText: "", doseText: "", frequencyText: "", events: [], ...x });
const cases = [...flags.map((f) => [{ safetyFlags: [f] }, {}]), ...flags.map((f) => [{}, { safetyFlagLinks: [f] }]), ...flags.map((f) => [{ currentMeds: f }, { westernMeds: "clopidogrel" }]), ...flags.map((f) => [{ allergies: f }, {}]),
  ...["current", "prn", "stopped", "unknown", ""].flatMap((status) => [[{ agentExposures: [row({ agentId: "drug.warfarin", status, stopApprox: "2026-11" })] }, {}], [{ agentExposures: [row({ agentId: "drug.aspirin", status })], allergies: "aspirin", safetyFlags: ["no anticoagulants", "no aspirin"] }, { medicationLinks: ["drug.warfarin"] }]])];
let lines = 0, tones = new Set(), short = [], chinese = [], advice = [];
for (const [kase, note] of cases) {
  const a = A.assessSafety({ kase, note, drugs: [] }), zh = A.describeSafety(a), en = E.safetyLines(a, zh, []);
  if (en === zh) { short.push(JSON.stringify([kase, note])); continue; }
  en.forEach((l, i) => {
    lines++; tones.add(l.tone);
    if (l.tone !== zh[i].tone || l.sources.length !== zh[i].sources.length) short.push(l.text);
    if (/[一-鿿]/.test(l.text) || l.sources.some((s) => /[一-鿿]/.test(s.replace(/"[^"]*"/g, "")))) chinese.push(l.text);
    if (/\b(stop taking|discontinue|reduce the dose|increase the dose|contraindicated|do not treat|safe to)\b/i.test(l.text)) advice.push(l.text);
  });
}
check("每一條都有英文,行數、類別、來源數跟中文相同", () => !short.length || short.slice(0, 3).join(" | "));
check("真的量到各種類別(不是空跑)", () => lines > 60 && ["conflict", "active", "review", "allergy", "unresolved", "cleared"].every((t) => tones.has(t)) || `${lines} 行:${[...tones]}`);
check("除了病歷原文,沒有中文", () => !chinese.length || chinese.slice(0, 3).join(" | "));
check("不寫停藥、改藥、劑量或能不能治療", () => !advice.length || advice.join(" | "));
check("沒有退回中文的紀錄", () => !errors.length || errors[0]);
check("缺翻譯時退回中文,不會少一條", () => { const a = A.assessSafety({ kase: { safetyFlags: ["on warfarin"] } }), zh = A.describeSafety(a); a.items[0].evidence[0].reason = "brand_new_reason"; return E.safetyLines(a, zh, []) === zh && errors.length === 1; });
check("行數對不上時退回中文", () => { const a = A.assessSafety({ kase: { safetyFlags: ["on warfarin"] } }), zh = [...A.describeSafety(a), { tone: "review", text: "x", sources: [] }]; return E.safetyLines(a, zh, []) === zh; });
check("用藥漏填提示有英文", () => { const w = A.draftWarnings({ clinicianAddedAdvice: [{ category: "herb_caution", text_zh: "測試" }] })[0]; return Boolean(w) && !/[一-鿿]/.test(E.warning(w)); });
const bad = out.filter((r) => !r[1]);
bad.forEach((r) => console.log("FAIL", r[0], r[2]));
console.log(`${bad.length ? "FAIL" : "PASS"} avs-checkout-english: ${out.length - bad.length}/${out.length}(${lines} 行判讀)`);
process.exit(bad.length ? 1 : 0);
