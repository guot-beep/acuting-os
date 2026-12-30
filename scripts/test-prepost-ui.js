#!/usr/bin/env node
// UI boundary regression: use the shipped UI collector and Phase B validator, never a copy.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ROOT = path.resolve(__dirname, "..");
const records = JSON.parse(fs.readFileSync(path.join(ROOT, "data/clinical_cases/outcome_metrics.json"), "utf8")).records;
let rows = [], present = true;
const context = { window: { AcuTingPrePost: require("../js/prepost.js"), ACUTING_KNOWLEDGE: { outcomeMetrics: { records } } },
  document: { getElementById: () => present ? { querySelectorAll: () => rows } : null } };
vm.createContext(context);
for (const file of ["js/knowledge-read.js", "js/prepost-ui.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), context);
const ui = context.window.AcuTingPrePostUI;
const entry = (before, after, metricId = "metric.pain_score") => ({ metricId, scoreBefore: before, scoreAfter: after, note: "" });
const field = (key, value, type = "text") => ({ dataset: { pp: key }, value, type, valueAsNumber: value === "" ? NaN : Number(value) });
rows = [{ querySelectorAll: () => [field("metricId", "metric.pain_score"), field("scoreBefore", "0", "number"), field("scoreAfter", "", "number"), field("note", "fixture")] }];
let count = 0;
const check = (label, fn) => { fn(); count++; console.log("PASS " + label); };
check("zero remains numeric zero", () => assert.equal(ui.collect()[0].scoreBefore, 0));
check("unmeasured remains blank", () => assert.equal(ui.collect()[0].scoreAfter, ""));
check("one-sided score accepted", () => assert.equal(ui.validate([entry(0, "")]), ""));
check("out of range rejected, not clamped", () => assert.match(ui.validate([entry(11, 0)]), /上限/));
check("unknown measure rejected", () => assert.match(ui.validate([entry(1, 0, "metric.unknown")]), /不認得/));
check("same measure at two sites stays valid", () => assert.equal(ui.validate([{ ...entry(1, 0), note: "neck fixture" }, { ...entry(2, 1), note: "knee fixture" }]), ""));
check("unused empty row accepted", () => assert.equal(ui.validate([entry("", "", "")]), ""));
check("note-only original text stays editable", () => assert.equal(ui.validate([{ ...entry("", ""), note: "治療前原文:7/10" }]), ""));
check("note-only row still needs a known measure", () => assert.notEqual(ui.validate([{ ...entry("", "", "metric.unknown"), note: "keep me" }]), ""));
check("readback preserves both sites", () => {
  const html = ui.view({ prePostScores: [{ ...entry(1, 0), note: "neck fixture" }, { ...entry(2, 1), note: "knee fixture" }] });
  assert.match(html, /neck fixture/); assert.match(html, /knee fixture/);
});
check("render shows zero and missing distinctly", () => assert.match(ui.view({ prePostScores: [entry(0, "")] }), /<b>0<\/b>.*<b>沒量<\/b>/));
check("free text is escaped", () => assert.ok(!ui.view({ prePostScores: [{ ...entry(1, 0), note: "<img src=x onerror=alert(1)>" }] }).includes("<img")));
present = false;
check("missing editor returns null to preserve saved data", () => assert.equal(ui.collect(), null));
console.log(`test-prepost-ui: ${count} passed`);
