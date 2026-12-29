"use strict";
/** 病人衛教原型的行為測試:真的跑 view() 與 render(),全部虛構資料。node scripts/test-patient-education-ui.js */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const C = require("./patient-education-contract.js");
const UI = require("../js/patient-education-ui.js");
const drafts = JSON.parse(read("prototypes/patient-education/modules.json")).modules;
const { cases, keyNames } = JSON.parse(read("prototypes/patient-education/cases.json"));
const approved = drafts.map((m) => ({ ...m, review_status: "approved", review_due_at: "2099-12-31" }));
let pass = 0;
const fails = [];
const ok = (name, cond) => { cond ? pass++ : fails.push(name); };
const start = (caseId, modules = approved, uiLang = "bi") => { const m = UI.createModel({ contract: C, illustrate: C.buildIllustrationPrompt, modules, cases, keyNames, uiLang }); m.dispatch("case", { value: caseId }); return m; };
const html = (m) => UI.render(m.view(), keyNames);
const pickAll = (m) => m.view().actions.forEach((a) => m.dispatch("select", { value: a.id }));

// 分母:fixture 不能是空的
ok("fixture 有 17 個模組、5 個病例", drafts.length === 17 && cases.length === 5);
const landed = JSON.parse(read("data/patient_education/modules.json")).records.filter((m) => m.review_status === "approved");
ok("fixture 裡已核准的就是正式集合那幾個,內容相同", landed.length > 0 && JSON.stringify(drafts.filter((m) => m.review_status !== "draft")) === JSON.stringify(landed));

// 瀏覽器載入的判定檔:用沒有 require、沒有 module 的環境跑,結果跟 Node 相同
const box = require("vm").createContext({ TextEncoder }); box.window = box;
require("vm").runInContext(read("js/patient-education-contract.js"), box);
const Core = box.AcuTingEducationContract;
for (const t of ["", "abc", "頸肩痛 ".repeat(40), "x".repeat(55), "x".repeat(56), "x".repeat(64)]) ok(`sha256 長度 ${t.length}`, Core.sha256Hex(t) === crypto.createHash("sha256").update(t).digest("hex"));
const nodeHash = (x) => crypto.createHash("sha256").update(x).digest("hex");
ok("17 個模組指紋與 Node 的 crypto 相同", drafts.every((m) => Core.sourceHash(m) === nodeHash(JSON.stringify(C.patientStrings(m, "en"))).slice(0, 16)));
ok("Node 那支用的就是同一份判定", ["resolveRequirement", "collectTriggers", "assessRedFlags", "localeDeliverable", "contentHash", "isCurrent"].every((k) => C[k] === require("../js/patient-education-contract.js")[k]));
{
  const m = landed[0], due = m.review_due_at;
  ok("複審日當天還能發,隔天起不行", C.isCurrent(m, due) && !C.isCurrent(m, "2099-01-01") && !C.isCurrent({ ...m, review_due_at: "" }, due) && !C.isCurrent({ ...m, review_status: "draft" }, "2026-12-28") && !C.isCurrent(m, "") && !C.isCurrent(m));
}

// 急症與未確認:整塊不出現
const closed = /data-act="(module|select|answer|primary|secondary|layout|copy|print|food)"|pe-prompt|data-handout/;
for (const id of ["demo-migraine", "demo-cramps"]) ok(`${id}:衛教整塊不出現`, !closed.test(html(start(id))) && !start(id).view().candidates);
ok("警訊沒問 → 請醫師確認", start("demo-cramps").view().gate === "confirm");
let m = start("demo-neck");
m.dispatch("module", { value: "edu.neck_shoulder_pain" }); pickAll(m); m.dispatch("primary", { value: "zh-Hant" });
ok("正常路徑印得出講義", /data-handout/.test(html(m)));
for (const [level, gate] of [["emergency", "emergency"], ["same_day", "same_day"], ["", "confirm"]]) {
  m.dispatch("screen", { screen: { status: "done", flags: [{ red_flag_id: "rf.x", escalation_level: level }] } });
  ok(`選好之後出現警訊(${level || "未分級"})→ 收起`, m.view().gate === gate && !closed.test(html(m)));
}

// 候選:只讀結構化連結,不預先勾選
m = start("demo-neck");
ok("不預選主題", !m.view().module && m.view().candidates.length > 0);
m.dispatch("module", { value: "edu.neck_shoulder_pain" });
ok("不預先勾選建議", m.view().selected.length === 0);
ok("AI 學習層的證型沒有觸發", !C.collectTriggers(cases[0].soap).candidateIds.includes("pattern.blood_stasis"));

// 「還沒問」
const warm = "edu.neck_shoulder_pain.warm_compress";
const state = (x, id = warm) => x.view().actions.find((a) => a.id === id);
ok("溫覺沒問 → 擋", !state(m).allowed && /還沒問/.test(html(m)) && !/data-state="unknown">\s*(沒有|正常)/.test(html(m)));
m.dispatch("select", { value: warm });
ok("被擋的選不進去", !m.view().selected.length);
m.dispatch("answer", { key: "functional.thermalSensation", site: "foot", value: "intact" });
ok("別的部位正常不算數", !state(m).allowed);
m.dispatch("answer", { key: "functional.thermalSensation", site: "posterior_neck_and_upper_trapezius", value: "intact" });
m.dispatch("select", { value: warm });
ok("這個部位正常 → 可選", m.view().selected.length === 1);
m.dispatch("answer", { key: "functional.thermalSensation", site: "posterior_neck_and_upper_trapezius", value: "impaired" });
ok("改成減退 → 當場拿掉並說明", !m.view().selected.length && m.view().dropped.length === 1 && /已從講義拿掉/.test(html(m)));
m.dispatch("override", { id: warm, value: "  " });
ok("空白理由不放行", !state(m).allowed);
m.dispatch("override", { id: warm, value: "示範理由" });
ok("寫理由才放行", state(m).allowed && m.view().selected.length === 1);
m.dispatch("primary", { value: "zh-Hant" });
ok("放行會記進紀錄", m.view().record.overrides[0].reason === "示範理由");

// 放行只對當時的狀況有效;解除「有」要確認人和理由
m = start("demo-back");
m.dispatch("module", { value: "edu.post_acupuncture_home_care" });
const site = "edu.post_acupuncture_home_care.site_hygiene_rest";
m.dispatch("override", { id: site, value: "看過" });
ok("放行", state(m, site).allowed);
m.dispatch("answer", { key: "safety.immunosuppressed", value: "known_present" });
ok("狀況變了,舊的放行失效", !state(m, site).allowed);
m.dispatch("answer", { key: "safety.anticoagulant", value: "known_absent" });
const ac = () => m.view().requirements.find((r) => r.key === "safety.anticoagulant");
ok("抗凝血藥不能直接改成沒有", ac().state === "known_present" && /請寫確認人和理由/.test(html(m)));
m.dispatch("release", { key: "safety.anticoagulant", field: "confirmedBy", value: "Demo clinician" });
m.dispatch("release", { key: "safety.anticoagulant", field: "reason", value: "stopped" });
ok("有確認人和理由才解除", ac().state === "known_absent");

// 語言
m = start("demo-neck"); m.dispatch("module", { value: "edu.neck_shoulder_pain" }); pickAll(m);
ok("8 種語言", m.view().locales.length === 8);
ok("沒問過偏好 → 不替她選語言", !m.view().primary && !m.view().ready && /還沒問/.test(html(m)));
ok("韓日俄沒有審過的翻譯 → 不可用且有原因", ["ko", "ja", "ru"].every((l) => { const x = m.view().locales.find((y) => y.id === l); return !x.ok && ["TRANSLATION_MISSING", "TRANSLATION_NOT_REVIEWED"].includes(x.reason); }));
m.dispatch("primary", { value: "ko" });
ok("硬選未審語言也印不出來", !m.view().ready && !/data-handout/.test(html(m)));
m.dispatch("primary", { value: "zh-Hant" }); m.dispatch("secondary", { value: "en" });
const first = m.view().selected[0].id;
m.dispatch("edit", { id: first, field: "zh", value: "醫師改的字" });
ok("只改中文 → 英文不能印", !m.view().ready && m.view().locales.find((l) => l.id === "en").reason === "EDIT_ONE_SIDED");
m.dispatch("edit", { id: first, field: "en", value: "Edited <b>text</b>" });
ok("兩邊都改 → 可印,而且有跳脫", m.view().ready && /Edited &lt;b&gt;text/.test(html(m)) && !/Edited <b>/.test(html(m)));

// 講義:每個主題的安全句一條都不少;內部代碼不上頁
let sheets = 0;
for (const mod of approved) for (const layout of ["mobile", "a4", "large"]) {
  const x = UI.createModel({ contract: C, modules: approved, keyNames, cases: [{ ...cases[0], soap: { symptomLinks: mod.trigger_refs, westernConditionLinks: mod.trigger_refs } }] });
  x.dispatch("module", { value: mod.id }); mod.actions.forEach((a) => x.dispatch("override", { id: a.action_id, value: "test" })); pickAll(x);
  x.dispatch("primary", { value: "zh-Hant" }); x.dispatch("secondary", { value: "en" }); x.dispatch("layout", { value: layout });
  const page = (html(x).match(/<article[\s\S]*<\/article>/) || [""])[0]; sheets += page ? 1 : 0;
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const must = ["defined_red_flags", "contraindications", "stop_conditions"].flatMap((k) => mod[k].flatMap((r) => [r.text_en, r.text_zh]));
  ok(`${mod.id}/${layout}:安全句 ${must.length} 條全在`, must.length > 0 && must.every((t) => page.includes(esc(t))));
  ok(`${mod.id}/${layout}:沒有內部代碼`, !/\b(edu|cond|safety|functional|rf|sym)\.[a-z]/.test(page.replace(/<[^>]*>/g, "")));
}
ok("講義張數 17 × 3", sheets === 51);

// 韓日俄排版:審過的翻譯才印,標題不拿英文頂替
for (const l of ["ko", "ja", "ru"]) {
  m = start("demo-layout"); m.dispatch("module", { value: "edu.layout_test" }); pickAll(m); m.dispatch("primary", { value: l });
  const page = (html(m).match(/<article[\s\S]*<\/article>/) || [""])[0];
  ok(`${l} 單語頁沒有混進英文`, page.length > 0 && !/lang="en"/.test(page));
}

// 未核准 = 什麼都出不去
m = start("demo-neck", drafts); m.dispatch("module", { value: "edu.neck_shoulder_pain" }); pickAll(m); m.dispatch("primary", { value: "zh-Hant" });
ok("草稿:沒有語言可用、沒有講義、沒有插圖指令", m.view().locales.every((l) => !l.ok) && !/data-handout|pe-prompt/.test(html(m)));

// 外部 AI:只有 Mode A
m = start("demo-back"); m.dispatch("module", { value: "edu.low_back_pain" });
ok("插圖指令不含病人資料", m.view().image.ok && !/\d{4}-|anticoag|pain|v-demo|cond\./i.test(m.view().image.prompt.replace("4:6", "")));
const ui = read("js/patient-education-ui.js");
ok("畫面沒有接 Mode B", !/buildPosterDraftPrompt|Mode B/.test(ui));
ok("畫面不存檔、不連網", !/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|AcuTingCaseWrite/.test(ui));
ok("畫面沒有核准能力", !/review_status\s*[:=]\s*["']approved/.test(ui));
{
  // 正式站:載入的是判定、畫面、結帳三支;外部 AI 的函式不在任何一支裡;內容是核准紀錄對得上的那幾個
  const page = read("index.html"), live = [...page.matchAll(/src="(js\/patient-education-[^"]+)"/g)].map((x) => x[1]);
  ok("正式站載入三支,順序對,在 app.js 後面", live.join() === "js/patient-education-contract.js,js/patient-education-ui.js,js/patient-education-checkout.js" && page.indexOf('src="app.js"') < page.indexOf(live[0]));
  ok("正式站的衛教檔沒有外部 AI", live.length === 3 && live.every((f) => !/buildPosterDraftPrompt|buildIllustrationPrompt/.test(read(f))));
  ok("結帳那支不存檔、不連網", !/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|AcuTingCaseWrite/.test(read("js/patient-education-checkout.js")));
  const data = {}; new Function("globalThis", read("data/generated/patient_education.js"))(data);
  const src = C.readLanded();
  ok("正式站的內容 = 核准紀錄對得上的那幾個", data.ACUTING_PATIENT_EDUCATION.modules.length === landed.length && data.ACUTING_PATIENT_EDUCATION.modules.every((m) => m.review_status === "approved" && !C.checkLanded(m, src).length));
  ok("沒給插圖函式就沒有插圖指令", (() => { const x = UI.createModel({ contract: C, modules: approved, cases, keyNames }); x.dispatch("case", { value: "demo-back" }); x.dispatch("module", { value: "edu.low_back_pain" }); return x.view().module && !x.view().image.ok; })());
}

// 英文介面
for (const c of cases) {
  m = start(c.id, approved, "en");
  if (m.view().candidates) { m.dispatch("module", { value: m.view().candidates[0].id }); }
  const visible = html(m).replace(/<option[\s\S]*?<\/option>/g, "").replace(/<label class="pe-field">中文[\s\S]*?<\/label>/g, "").replace(/<[^>]*>/g, " ").replace(/繁體中文|简体中文|日本語|한국어/g, "").replace(/中英\s/g, "");
  ok(`${c.id}:英文介面沒有中文`, !/[㐀-鿿]/.test(visible));
}

// 結帳用:放進別的視窗、由定稿紀錄重印
{
  const mod = JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "../data/patient_education/modules.json"), "utf8")).records.find((x) => x.id === "edu.headache_migraine");
  const m = UI.createModel({ contract: C, modules: [mod], keyNames, layout: "a4", cases: [{ ...cases[0], redFlagScreen: null, soap: { westernConditionLinks: ["cond.migraine"] } }] });
  const embed = () => UI.render(m.view(), keyNames, { embed: true });
  ok("沒問警訊就沒有講義", !m.view().record && !/data-handout|data-act="select"/.test(embed()));
  m.dispatch("screen", { screen: { status: "done", flags: [] } }); m.dispatch("module", { value: mod.id }); m.dispatch("select", { value: "edu.headache_migraine.trigger_diary" }); m.dispatch("primary", { value: "en" });
  ok("嵌入版沒有病人清單、改字、插圖、列印鈕", !/pe-cases|pe-edit|pe-prompt|data-act="print"/.test(embed()) && /data-handout/.test(embed()));
  const rec = m.view().record, again = (r, mods = [mod]) => UI.handoutFromRecord(r, { contract: C, modules: mods });
  ok("由紀錄重印,跟畫面上那一頁一樣", again(rec).ok && embed().includes(again(rec).html));
  ok("中文改過一個字就不重印", again(rec, [{ ...mod, title_zh: mod.title_zh + "x" }]).reason === "CONTENT_CHANGED");
  ok("主題不在了就不重印", again(rec, []).reason === "MODULE_MISSING");
  ok("沒審過的語言不重印", again({ ...rec, locales: ["ko"] }).reason === "RECORD_INCOMPLETE");
  ok("急診警訊印在「上面任何一項急診警訊」那句前面", again(rec).html.indexOf("pe-tier--emergency") < again(rec).html.indexOf("pe-safety"));
}
console.log(fails.length ? `FAIL — ${fails.length} 條\n  ${fails.join("\n  ")}` : `PASS — ${pass} 條`);
process.exit(fails.length ? 1 : 0);
