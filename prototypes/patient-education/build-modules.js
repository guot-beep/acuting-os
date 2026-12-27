#!/usr/bin/env node
"use strict";
/**
 * 給原型用的模組:已核准的取自正式集合 data/patient_education/modules.json,其餘從研究分支抽出,仍是 draft。
 * 內容都一字不改;研究分支的五語譯文只留審核狀態,不留字串(C9 退件:700/700 條是英文原文)。另加一個「排版測試」模組:沒有醫學內容,只用來看多語排版。
 *   node prototypes/patient-education/build-modules.js
 */
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const C = require("../../scripts/patient-education-contract.js");
const SOURCES = [
  ["origin/antigravity/p08-patient-education-research-20261216", "data/staging/package08/r4/r4_modules_15.json"],
  ["origin/antigravity/p23-personalized-patient-education-20261223", "data/staging/package08/r4/p23_post_acupuncture_module.json"]
];
const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 << 20 });
const LANDED = "data/patient_education/modules.json";
const landed = JSON.parse(fs.readFileSync(path.join(__dirname, "../..", LANDED), "utf8")).records.filter((m) => m.review_status === "approved");
const from = [{ file: LANDED, ids: landed.map((m) => m.id) }], modules = [...landed];
for (const [ref, file] of SOURCES) {
  from.push({ ref, sha: git("rev-parse", ref).trim(), file });
  for (const m of JSON.parse(git("show", `${ref}:${file}`)).modules) {
    if (landed.some((x) => x.id === m.id)) continue;
    const translations = Object.fromEntries(Object.entries(m.translations || {}).map(([l, t]) => [l, { status: t.status, source_hash: t.source_hash, strings: {} }]));
    modules.push({ ...m, translations });
  }
}
const L = "edu.layout_test";
const line = (en, zh) => ({ text_en: en, text_zh: zh });
const layout = { id: L, title_en: "Layout test page", title_zh: "排版測試頁", review_status: "draft", auto_selectable: false, external_image: "never", trigger_refs: ["sym.fatigue"],
  actions: ["one", "two", "three"].map((n, i) => ({ action_id: `${L}.${n}`, domain: ["home_self_care", "diet", "sleep"][i], evidence_layer: "general_wellness", evidence_status: "source_verified", source_ids: ["layout"], requires: [],
    instruction_en: ["This is the first test sentence.", "This is the second test sentence. It is longer so that the line has to wrap on a phone.", "This is the third test sentence."][i],
    instruction_zh: ["這是第一句測試文字。", "這是第二句測試文字,寫得比較長,讓它在手機上必須換行。", "這是第三句測試文字。"][i] })),
  defined_red_flags: [{ tier: "emergency", ...line("Test sentence for the urgent box.", "緊急區塊的測試文字。") }],
  contraindications: [line("Test sentence for the do-not box.", "「請不要」區塊的測試文字。")], stop_conditions: [line("Test sentence for the stop box.", "「停下來」區塊的測試文字。")],
  teach_back_en: "Test question?", teach_back_zh: "測試問題?", sources: [{ id: "layout", type: "official", locator: "none: layout test only" }] };
const T = {
  ko: ["레이아웃 테스트 페이지", "테스트 질문?", "첫 번째 테스트 문장입니다.", "두 번째 테스트 문장입니다. 휴대폰에서 줄이 바뀌도록 더 길게 썼습니다.", "세 번째 테스트 문장입니다.", "긴급 상자의 테스트 문장입니다.", "금지 상자의 테스트 문장입니다.", "중지 상자의 테스트 문장입니다."],
  ja: ["レイアウトのテストページ", "テストの質問?", "これは一つ目のテスト文です。", "これは二つ目のテスト文です。スマートフォンで改行されるように長めに書いています。", "これは三つ目のテスト文です。", "緊急欄のテスト文です。", "禁止欄のテスト文です。", "中止欄のテスト文です。"],
  ru: ["Страница проверки макета", "Проверочный вопрос?", "Это первое проверочное предложение.", "Это второе проверочное предложение. Оно длиннее, чтобы строка переносилась на телефоне.", "Это третье проверочное предложение.", "Проверочное предложение для срочного блока.", "Проверочное предложение для блока запретов.", "Проверочное предложение для блока остановки."]
};
const keys = ["title", "teach_back", ...layout.actions.map((a) => "action:" + a.action_id), "defined_red_flags:0", "contraindications:0", "stop_conditions:0"];
layout.translations = Object.fromEntries(Object.entries(T).map(([l, v]) => [l, { status: "clinically_reviewed", reviewed_by: "layout test only", reviewed_at: "2026-12-24", source_hash: C.sourceHash(layout), strings: Object.fromEntries(keys.map((k, i) => [k, v[i]])) }]));
modules.push(layout);
fs.writeFileSync(path.join(__dirname, "modules.json"), JSON.stringify({ note: "原型專用,不可交給病人。review_status 是 draft 的都還沒核准。由 build-modules.js 產生。", from, modules }, null, 1) + "\n");
console.log(`modules.json: ${modules.length} 個模組`);
