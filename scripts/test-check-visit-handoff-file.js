// Truth table for scripts/check-visit-handoff-file.js. Fictional data only (the spec's synthetic example).
// (1) the spec's example passes the gate, (2) each broken variant fails it with the expected message,
// (3) the example goes through the real importer (js/visit-handoff.js) with nothing lost, and a replay applies 0 rows.
// Usage: node scripts/test-check-visit-handoff-file.js [spec.md]   Writes only to the OS temp folder.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const root = path.join(__dirname, "..");
const SPEC = process.argv[2] || path.join(root, "docs", "VISIT_HANDOFF_FILE_FORMAT.md");
const md = fs.readFileSync(SPEC, "utf8");
const doc = JSON.parse(/```json\n([\s\S]*?)\n```/g.exec(md) && [...md.matchAll(/```json\n([\s\S]*?)\n```/g)].pop()[1]);
let fails = 0;
const check = (file) => { try { const out = execFileSync(process.execPath, [path.join(__dirname, "check-visit-handoff-file.js"), file], { encoding: "utf8" }); return { ok: true, out }; } catch (e) { return { ok: false, out: String(e.stdout) }; } };
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "handoff-gate-")), "case.json");
const write = (d) => fs.writeFileSync(tmp, JSON.stringify(d, null, 2));
const clone = () => JSON.parse(JSON.stringify(doc));

// (1)
write(doc); const base = check(tmp);
console.log(`${base.ok ? "ok  " : "FAIL"} example passes gate`); if (!base.ok) { fails++; console.log(base.out); }

// (2) negative cases: [name, mutate, expected error substring]
const NEG = [
  ["wrong schema", (d) => { d.schema = "acuting-visit-handoff-v2"; }, "schema must be"],
  ["minted PTM for new patient", (d) => { d.items[1].patientCode = "PTM-NEW001"; }, "ref kind"],
  ["display code as patientCode", (d) => { d.items[1].patientCode = "WAB"; }, "patientCode must be"],
  ["undated visit", (d) => { d.items[0].note.visitDate = ""; }, "visitDate must be"],
  ["impossible date", (d) => { d.items[0].note.visitDate = "2026-02-30"; d.items[0].ref = "2026-02-30_PTM-ZZ0001"; }, "visitDate must be"],
  ["ref date mismatch", (d) => { d.items[0].note.visitDate = "2026-12-05"; }, "ref date differs"],
  ["unknown note key", (d) => { d.items[0].note.learningNotes = "x"; }, "unknown note key"],
  ["agentExposures in newCase", (d) => { d.items[1].newCase.agentExposures = []; }, "unknown newCase key"],
  ["newline in one-line field", (d) => { d.items[0].note.pulse = "Slippery\n滑"; }, "one-line field"],
  ["comma inside list item", (d) => { d.items[1].newCase.westernConditions = ["Tendinopathy, right wrist 右腕"]; }, "no 、 , ，"],
  ["semicolon inside flag", (d) => { d.items[1].safetyFlags = ["Warfarin; bleeding"]; d.items[1].newCase.safetyFlags = ["Warfarin; bleeding"]; }, "each safety flag"],
  ["new-patient flags only at item level", (d) => { delete d.items[1].newCase.safetyFlags; }, "must equal item safetyFlags"],
  ["no Provider line", (d) => { d.items[0].note.referralOrSupervisorQuestion = "Ask about knee brace"; }, "Provider:"],
  ["phone number in subjective", (d) => { d.items[0].note.subjective += "\nCall 425-555-0199"; }, "phone-like"],
  ["email in display", (d) => { d.items[0].display.title = "a.b@example.com"; }, "email"],
  ["EHR billing red flags", (d) => { d.items[0].note.objective = "Red Flags: Insurance pending"; }, "billing"],
  ["full DOB", (d) => { d.items[1].note.subjective += "\nDOB 04/06/1992"; }, "full date of birth"],
  ["chinese in caseTitle", (d) => { d.items[1].newCase.caseTitle = "Wrist pain 手腕痛"; }, "English only"],
  ["visitNumber guessed", (d) => { d.items[0].note.visitNumber = "3"; }, "visitNumber"],
  ["bad chronicity", (d) => { d.items[1].newCase.chronicity = "long-term"; }, "chronicity"],
  ["bad onset", (d) => { d.items[1].newCase.onsetApprox = "2 months ago"; }, "onsetApprox"],
  ["duplicate ref", (d) => { d.items.push(JSON.parse(JSON.stringify(d.items[0]))); }, "duplicate ref"],
  // D39 (2026-12-09): what the first live batches actually carried
  ["name in ref", (d) => { d.items[0].ref = "20261204-jane-example"; }, "ref must be"],
  ["CPT in Provider line", (d) => { d.items[0].note.referralOrSupervisorQuestion += " · CPT 97810"; }, "billing code"],
  ["CPT in newCase", (d) => { d.items[1].newCase.pastHistory = "Billed 99203"; }, "billing code"],
  ["Provider left in subjective", (d) => { d.items[0].note.subjective = "Provider: Dr. Example\n" + d.items[0].note.subjective; }, "Provider / Visit type / Source line"],
  ["Source admin line", (d) => { d.items[0].note.subjective += "\nSource: signed clinic record"; }, "Provider / Visit type / Source line"],
  ["translator remark in Chinese", (d) => { d.items[0].note.subjective += "（原文照錄）"; }, "translator / review remark"],
  ["review marker", (d) => { d.items[0].note.plan = "【待核】Weekly x 4"; }, "translator / review remark"],
  ["English review note", (d) => { d.items[0].note.objective += "\n[Source text ends mid-sentence above; not reconstructed.]"; }, "translator / review remark"],
  ["same patient twice on one day (multi-segment recording)", (d) => { d.items.push(JSON.parse(JSON.stringify(d.items[0]))); }, "one visit = one item"],
  ["learning before Phase C", (d) => { d.items[0].learning = { items: [] }; }, "learning"],
];
for (const [name, mut, want] of NEG) {
  const d = clone(); mut(d); write(d); const r = check(tmp);
  const good = !r.ok && r.out.includes(want);
  if (!good) fails++;
  console.log(`${good ? "ok  " : "FAIL"} rejects: ${name}${good ? "" : "  → " + (r.ok ? "passed" : r.out.split("\n").filter((l) => l.startsWith("ERROR")).join(" | "))}`);
}

// (2b) dated / For / Repeat Rx lines without the issuance marker: warning, not an error
{
  const d = clone(); d.items[0].note.formulaHerbs = "Gui Zhi Tang 40\n3/14/24 Bai Hu Tang 40"; write(d); const r = check(tmp);
  const ok1 = r.ok && /warn .*not confirmed as issued/.test(r.out);
  d.items[0].note.formulaHerbs = "Listed in chart, not confirmed as issued at this visit\n" + d.items[0].note.formulaHerbs; write(d); const r2 = check(tmp);
  const ok2 = r2.ok && !/not confirmed as issued/.test(r2.out.split("\n").filter((l) => l.startsWith("warn")).join(""));
  for (const [name, ok] of [["warns: dated Rx without issuance marker", ok1], ["no warning once the marker is there", ok2]]) { if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"} ${name}`); }
}

// (3) real importer
const H = require(path.join(root, "js", "visit-handoff.js"));
const existing = { id: "case.zz1", patientCode: "PTM-ZZ0001", displayCode: "WQX", caseTitle: "Right knee pain", clinicSite: "external",
  safetyFlags: [], currentMeds: "", soapNotes: [{ id: "soap.old", visitDate: "2026-11-20", subjective: "old" }] };
const items = clone().items;
const plan = H.planHandoff([existing], items, { "2026-12-04_NEW-1": { code: "WAB", createNew: true } });
const st = plan.rows.map((r) => `${r.ref}:${r.status}:${r.include ? "in" : "out"}:${r.errors.length}err`);
const planOk = plan.rows[0].status === "append" && plan.rows[1].status === "new_patient" && plan.toApply.length === 2 && plan.rows.every((r) => !r.errors.length);
if (!planOk) fails++;
console.log(`${planOk ? "ok  " : "FAIL"} plan: ${st.join("  ")}`);
const out = H.applyHandoff([existing], items, plan, "2026-12-09T12:00:00.000Z", () => "PTM-TEST99");
const nc = out.find((c) => c.patientCode === "PTM-TEST99"), ex = out.find((c) => c.patientCode === "PTM-ZZ0001");
const lossless = (src, dst) => Object.keys(src).every((k) => JSON.stringify(src[k]) === JSON.stringify(dst[k]));
const checks = [
  ["new patient minted, display code from preview", nc && nc.displayCode === "WAB"],
  ["new case keeps every newCase field byte-equal", nc && lossless(items[1].newCase, nc)],
  ["new case safetyFlags present", nc && nc.safetyFlags.length === 1],
  ["new note keeps every note field byte-equal", nc && lossless(items[1].note, nc.soapNotes[0])],
  ["existing case: old SOAP kept + new appended", ex && ex.soapNotes.length === 2 && ex.soapNotes[0].id === "soap.old"],
  ["existing note keeps every field byte-equal", ex && lossless(items[0].note, ex.soapNotes[1])],
  ["existing case title not overwritten", ex && ex.caseTitle === "Right knee pain"],
  ["note id derived from ref (re-import blocked)", ex && ex.soapNotes[1].id === H.noteIdFor("2026-12-04_PTM-ZZ0001")],
];
for (const [name, ok] of checks) { if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"} ${name}`); }
const replan = H.planHandoff(out, items, { "2026-12-04_NEW-1": { code: "WAB", createNew: true } });
const reOk = replan.toApply.length === 0;
if (!reOk) fails++;
console.log(`${reOk ? "ok  " : "FAIL"} re-importing the same file applies 0 rows (${replan.rows.map((r) => r.status).join(", ")})`);
fs.unlinkSync(tmp);
console.log(`\n${fails ? "FAIL" : "PASS"}: ${1 + NEG.length + 2 + 1 + checks.length + 1} checks, ${fails} failed`);
process.exit(fails ? 1 : 0);
