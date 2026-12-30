#!/usr/bin/env node
/**
 * test-autonomous-safety-regression.js — Full-System Safety Regression Suite
 * (SOL Dispatch AG-20261229-AUTONOMOUS Task 2)
 *
 * Covers:
 *   1. Herb-Drug-Supplement Interaction Engine (D38):
 *      - MAOI (phenelzine) x Ephedra (herb.ma_huang), Ginseng (herb.ren_shen), Ma Huang Tang
 *      - Thyroid medication (levothyroxine) x Calcium (supp.calcium), Iron (supp.iron) [>= 4h spacing + DailyMed]
 *      - Sedatives (zolpidem, lorazepam, alprazolam, oxycodone) x Melatonin (supp.melatonin), Valerian
 *      - Antidiabetics (metformin, insulin_glargine) x Ginseng (herb.ren_shen & supp.asian_ginseng)
 *      - Duplicate active exposure deduplication regression (tierA/B/C/gaps/comparedA never doubled)
 *      - Negative controls & prohibited assurance phrasing ("無交互作用" / "no interaction")
 *   2. Red-Flag Urgency Tiers & Runtime / Education Display:
 *      - Registry tier mapping (emergency / same_day / routine_follow_up)
 *      - No silent downgrade of emergency triggers in patient education contract
 *   3. Pregnancy Contraindications & Acupoint Needling Safety Locks:
 *      - High-risk needling depth conflict withholding (GV1, BL13, GB21, etc.)
 *      - EX-UE18 manual-only lock in js/auto-link.js (never auto-linked)
 *      - cond.labor_preparation remains absent from live canonical until obstetric gate clears
 *      - Pregnancy contraindication bilingual presence on classic contraindicated points (LI4, SP6, GB21, BL60, BL67)
 *   4. Synonym / Alias / ZH-EN Search Parity:
 *      - Verifies drug brand/generic/ZH queries, herb ZH/pinyin/EN queries, and reports known
 *        search-core.js gaps cleanly without falsifying pass/fail.
 *
 * Pure synthetic fixtures + live read-only knowledge bundle. Zero writes, zero D1/PHI access.
 * Usage: node scripts/test-autonomous-safety-regression.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const { loadKnowledge, loadGeneratedGlobal } = require("./lib/load-knowledge");
const { extractFunctions, extractConsts, pointAdapter } = require("./lib/extract-app-functions");
const IC = require("../js/interaction-check.js");
const AutoLink = require("../js/auto-link.js");
const EduContract = require("../js/patient-education-contract.js");

let pass = 0;
let fail = 0;
const failures = [];
const advisories = [];

function check(name, ok, detail) {
  if (ok) {
    pass++;
  } else {
    fail++;
    const msg = `FAIL: ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 320) : ""}`;
    failures.push(msg);
    console.log(msg);
  }
}

function advise(category, detail) {
  advisories.push({ category, detail });
}

const K = loadKnowledge();
const P361 = loadGeneratedGlobal("data/generated/points_361.js", "ACUTING_POINTS_361");
const TUNG = loadGeneratedGlobal("data/tung/point_index.js", "ACUTING_TUNG_INDEX");
const APP = loadGeneratedGlobal("data/generated/app_data.js", "ACUTING_APP_DATA");
const recs = (k) => (K && K[k] && K[k].records) || [];
const ex = (agentId, status = "current", extra = {}) => Object.assign({ id: "ex_" + agentId + "_" + Math.random().toString(36).slice(2, 6), agentId, status }, extra);

check("Bundle load: pharmDrugs, herbs, formulas, supplementRecords, conditionCanon, redFlagRegistry present",
  recs("pharmDrugs").length > 0 && recs("herbs").length > 0 && recs("formulas").length > 0 &&
  recs("supplementRecords").length > 0 && recs("conditionCanon").length > 0 && recs("redFlagRegistry").length > 0);

// ── 1. INTERACTION ENGINE CORE SAFETY PAIRS ──────────────────────────────────
// 1A. MAOI x Ephedra (麻黃) & Ginseng (人參) & Ma Huang Tang
{
  const rMaHuang = IC.check(K, { exposures: [ex("drug.phenelzine")], herbLinks: ["herb.ma_huang"] });
  check("MAOI (phenelzine) x Ephedra (herb.ma_huang) triggers Tier B mao_inhibitor",
    rMaHuang.tierB.some((b) => b.riskClassId === "mao_inhibitor" && b.drugId === "drug.phenelzine" && b.otherId === "herb.ma_huang"), rMaHuang.tierB);

  const rRenShen = IC.check(K, { exposures: [ex("drug.phenelzine")], herbLinks: ["herb.ren_shen"] });
  check("MAOI (phenelzine) x Ginseng (herb.ren_shen) triggers Tier B mao_inhibitor",
    rRenShen.tierB.some((b) => b.riskClassId === "mao_inhibitor" && b.drugId === "drug.phenelzine" && b.otherId === "herb.ren_shen"), rRenShen.tierB);

  const rFormula = IC.check(K, { exposures: [ex("drug.phenelzine")], formulaLinks: ["formula.ma_huang_tang"] });
  check("MAOI (phenelzine) x Ma Huang Tang expands formula composition and triggers mao_inhibitor on herb.ma_huang",
    rFormula.tierB.some((b) => b.riskClassId === "mao_inhibitor" && b.otherId === "herb.ma_huang" && /麻黃湯/.test(b.via)), rFormula.tierB);

  const rExpFormula = IC.check(K, { exposures: [ex("drug.phenelzine"), ex("formula.ma_huang_tang")] });
  check("MAOI (phenelzine) x patient-reported exposure formula.ma_huang_tang triggers mao_inhibitor",
    rExpFormula.tierB.some((b) => b.riskClassId === "mao_inhibitor" && b.otherId === "herb.ma_huang"), rExpFormula.tierB);

  const rNeg = IC.check(K, { exposures: [ex("drug.sertraline")], herbLinks: ["herb.ma_huang"] });
  check("Negative control: SSRI (sertraline) x herb.ma_huang does NOT misclassify as mao_inhibitor",
    !rNeg.tierB.some((b) => b.riskClassId === "mao_inhibitor"), rNeg.tierB);

  // Medical content advisory check (SOL review): phenelzine x supp.asian_ginseng
  const rSuppGinseng = IC.check(K, { exposures: [ex("drug.phenelzine"), ex("supp.asian_ginseng")] });
  if (!rSuppGinseng.tierA.length && !rSuppGinseng.tierB.some((b) => b.riskClassId === "mao_inhibitor")) {
    advise("SOL_CLINICAL_GAP", "drug.phenelzine x supp.asian_ginseng returns 0 mao_inhibitor hits (herb.ren_shen has maoi_review flag; supp.asian_ginseng NCCIH notes omit MAOI). Staged for SOL clinical review.");
  }
}

// 1B. Thyroid medication (levothyroxine) x Calcium & Iron
{
  for (const suppId of ["supp.calcium", "supp.iron"]) {
    const r = IC.check(K, { exposures: [ex("drug.levothyroxine"), ex(suppId)] });
    const hitA = r.tierA.find((a) => a.drugId === "drug.levothyroxine" && a.otherId === suppId);
    check(`Thyroid (levothyroxine) x ${suppId}: Tier A label pair with >=4h separation and DailyMed source`,
      !!hitA && /4\s*(?:小時|hours?)/i.test((hitA.effectZh || "") + " " + (hitA.effectEn || "")) &&
      hitA.sources.some((s) => /^dailymed:/i.test(s)), hitA);
    check(`Thyroid (levothyroxine) x ${suppId}: Tier B does not duplicate Tier A pair`,
      !r.tierB.some((b) => b.drugId === "drug.levothyroxine" && b.otherId === suppId));
  }
}

// 1C. Sedatives x Melatonin (and Valerian)
{
  const sedatives = ["drug.zolpidem", "drug.lorazepam", "drug.alprazolam", "drug.oxycodone"];
  for (const drugId of sedatives) {
    const rMel = IC.check(K, { exposures: [ex(drugId), ex("supp.melatonin")] });
    check(`Sedative (${drugId}) x Melatonin (supp.melatonin) triggers Tier B sedation with verbatim quote`,
      rMel.tierB.some((b) => b.riskClassId === "sedation" && b.drugId === drugId && b.otherId === "supp.melatonin" && b.otherQuotes.length > 0), rMel.tierB);
  }
  const rVal = IC.check(K, { exposures: [ex("drug.lorazepam"), ex("supp.valerian")] });
  check("Sedative (drug.lorazepam) x Valerian (supp.valerian) triggers Tier B sedation",
    rVal.tierB.some((b) => b.riskClassId === "sedation" && b.otherId === "supp.valerian"));
}

// 1D. Antidiabetics x Ginseng (herb.ren_shen AND supp.asian_ginseng)
{
  const glucoseDrugs = ["drug.metformin", "drug.insulin_glargine"];
  for (const drugId of glucoseDrugs) {
    const rHerb = IC.check(K, { exposures: [ex(drugId)], herbLinks: ["herb.ren_shen"] });
    check(`Antidiabetic (${drugId}) x Ginseng herb (herb.ren_shen) triggers Tier B glucose`,
      rHerb.tierB.some((b) => b.riskClassId === "glucose" && b.drugId === drugId && b.otherId === "herb.ren_shen"), rHerb.tierB);

    const rSupp = IC.check(K, { exposures: [ex(drugId), ex("supp.asian_ginseng")] });
    check(`Antidiabetic (${drugId}) x Asian Ginseng supplement (supp.asian_ginseng) triggers Tier B glucose with quote`,
      rSupp.tierB.some((b) => b.riskClassId === "glucose" && b.drugId === drugId && b.otherId === "supp.asian_ginseng" && b.otherQuotes.length > 0), rSupp.tierB);
  }
}

// 1E. Bug-fix regression: Duplicate active exposures NEVER duplicate Tier A/B/C/gaps or double-count comparedA
{
  const single = IC.check(K, {
    exposures: [ex("drug.warfarin", "current"), ex("supp.omega_3", "current")],
    herbLinks: ["herb.ren_shen", "herb.dan_shen"],
  });
  const dup = IC.check(K, {
    exposures: [
      ex("drug.warfarin", "current"),
      ex("drug.warfarin", "prn"),
      ex("supp.omega_3", "current"),
      ex("supp.omega_3", "prn"),
    ],
    herbLinks: ["herb.ren_shen", "herb.dan_shen"],
  });
  check("Duplicate active drug exposure does NOT duplicate tierA rows", dup.tierA.length === single.tierA.length && dup.tierA.length === 1, { single: single.tierA.length, dup: dup.tierA.length });
  check("Duplicate active drug/supp exposure does NOT duplicate tierB rows", dup.tierB.length === single.tierB.length && dup.tierB.length >= 2, { single: single.tierB.length, dup: dup.tierB.length });
  check("Duplicate active drug exposure does NOT duplicate tierC rows", dup.tierC.length === single.tierC.length && dup.tierC.length === 1, { single: single.tierC.length, dup: dup.tierC.length });
  check("Duplicate active drug exposure does NOT double-count comparedA", dup.comparedA === single.comparedA && dup.comparedA > 0, { single: single.comparedA, dup: dup.comparedA });

  // Also test duplicate drug with empty rows (gaps.A)
  const metSingle = IC.check(K, { exposures: [ex("drug.metformin", "current")], herbLinks: ["herb.gan_cao"] });
  const metDup = IC.check(K, { exposures: [ex("drug.metformin", "current"), ex("drug.metformin", "prn")], herbLinks: ["herb.gan_cao"] });
  check("Duplicate active drug exposure does NOT duplicate gaps.A", metDup.gaps.A.length === metSingle.gaps.A.length && metDup.gaps.A.length === 1);
}

// 1E-2. 同一個藥記三筆、劑量／途徑／來源都不同:每一張藥卡的提醒內容要跟只記一筆完全相同,用藥清單三筆都留著。
{
  const V = [{ doseText: "5 mg", route: "oral", source: "patient" }, { doseText: "0.5 mg/g", route: "topical", source: "pharmacy", status: "prn" }, { doseText: "10 mg", route: "injection", source: "chart" }];
  const suppIds = recs("supplementRecords").map((r) => r.id);
  const herbIds = recs("herbs").filter((r) => r.review_status !== "deprecated").map((r) => r.id);
  const rows = (r) => ["tierA", "tierB", "tierC", "scopeB"].map((t) => JSON.stringify(r[t])).concat(JSON.stringify(r.gaps)).join("\n");
  const lost = [], hidden = [];
  let compared = 0;
  for (const { id } of recs("pharmDrugs")) {
    const many = (a) => V.map((v) => ex(a, v.status || "current", v));
    const one = IC.check(K, { exposures: [ex(id), ...suppIds.map((s) => ex(s))], herbLinks: herbIds });
    const three = IC.check(K, { exposures: [...many(id), ...suppIds.flatMap(many)], herbLinks: herbIds });
    compared += one.tierA.length + one.tierB.length + one.tierC.length;
    if (rows(one) !== rows(three)) lost.push(id);
    if (three.drugs.filter((d) => d.agentId === id).length !== 3) hidden.push(id);
  }
  check("Different dose / route / source of the same drug: alerts identical to a single entry, for every drug card", compared > 0 && !lost.length, { compared, lost });
  check("Different dose / route / source of the same drug: all three entries stay on the medication list", !hidden.length, hidden);
}

// 1F. No prohibited assurance wording anywhere
{
  const checkOutput = JSON.stringify([
    IC.TEXT,
    IC.WHY,
    IC.noHitText(0),
    IC.noHitText(5),
    IC.check(K, { exposures: [ex("drug.metformin")], herbLinks: ["herb.gan_cao"] }),
  ]);
  check("Engine never outputs prohibited assurance wording (無交互作用 / no interaction)",
    !/無交互作用|沒有交互作用|no interaction/i.test(checkOutput));
}

// ── 2. RED-FLAG URGENCY TIERS & PATIENT EDUCATION SAFETY GATE ───────────────
{
  const rfList = recs("redFlagRegistry").filter((r) => r.review_status !== "deprecated");
  const tiers = new Set(rfList.map((r) => r.tier));
  check("Red-flag registry contains emergency/immediate tier entries",
    rfList.some((r) => EduContract.REGISTRY_TIER[r.tier] === "emergency"), [...tiers]);
  check("Red-flag registry emergency entries all have non-empty ZH & EN triggers",
    rfList.filter((r) => EduContract.REGISTRY_TIER[r.tier] === "emergency")
      .every((r) => String(r.trigger_zh || "").trim().length > 0 && String(r.trigger_en || "").trim().length > 0));

  // Verify EduContract blocks lifestyle handout whenever emergency red flag is checked
  const rfCheck = EduContract.assessRedFlags({
    status: "done",
    flags: [{ red_flag_id: "rf.fixture_emergency", escalation_level: "emergency" }],
  });
  check("Patient education contract blocks lifestyle advice on emergency red flag (lifestyleAllowed === false)",
    rfCheck.lifestyleAllowed === false && rfCheck.tier === "emergency" && rfCheck.faults.length === 0, rfCheck);

  const rfSameDay = EduContract.assessRedFlags({
    status: "done",
    flags: [{ red_flag_id: "rf.fixture_sameday", escalation_level: "same_day" }],
  });
  check("Patient education contract blocks lifestyle advice on same_day red flag (lifestyleAllowed === false)",
    rfSameDay.lifestyleAllowed === false && rfSameDay.tier === "same_day" && rfSameDay.faults.length === 0, rfSameDay);

  const rfClear = EduContract.assessRedFlags({ status: "done", flags: [] });
  check("Patient education contract allows lifestyle advice when red-flag screen is done with 0 flags",
    rfClear.lifestyleAllowed === true && rfClear.tier === "none" && rfClear.faults.length === 0, rfClear);
}

// ── 3. PREGNANCY CONTRAINDICATIONS & ACUPOINT NEEDLING SAFETY LOCKS ─────────
let pIdx;
{
  // 3A. cond.labor_preparation remains locked out of canonical conditionCanon
  const laborPrep = recs("conditionCanon").find((c) => c.id === "cond.labor_preparation");
  check("Safety lock: cond.labor_preparation is NOT in canonical conditionCanon (obstetric gate active)", !laborPrep);

  // 3B. EX-UE18 remains manual-only in AutoLink (never auto-linked from free text)
  const extraRaw = JSON.parse(fs.readFileSync(path.join(ROOT, "data/acupoints/extra_points.json"), "utf8"));
  const extraList = Array.isArray(extraRaw) ? extraRaw : (extraRaw.records || extraRaw.points || []);
  const allPts = [
    ...P361.map((r) => ({ code: r.code, nameZh: r.chinese, pinyin: r.pinyin, review_status: r.review_status })),
    ...extraList.map((r) => ({ code: r.code, nameZh: r.name_zh || r.chinese, pinyin: r.pinyin, review_status: r.review_status })),
    { code: "EX-UE18", nameZh: "肩前", pinyin: "Jianqian", review_status: "draft" },
  ];
  pIdx = AutoLink.buildPointIndex(allPts);
  const resUe18 = AutoLink.linkPoints("EX-UE18, 肩前, Jianqian, LI4", pIdx);
  check("Safety lock: EX-UE18 is excluded from AutoLink point index and never auto-linked",
    !pIdx.codes.has("EX-UE18") && !resUe18.codes.includes("EX-UE18") && resUe18.codes.includes("LI4"), resUe18);

  // 3C. Classic pregnancy-contraindicated points carry explicit pregnancy warnings on main
  const pregPoints = ["LI4", "SP6", "GB21", "BL60", "BL67"];
  for (const code of pregPoints) {
    const pt = P361.find((p) => p.code === code);
    const blob = JSON.stringify(pt || {});
    check(`Pregnancy warning present on ${code} (ZH + EN)`,
      !!pt && /孕|妊/.test(blob) && /pregnan/i.test(blob));
  }

  // 3D. High-risk needling conflict guard via app.js needlingDepthConflict:
  //     - Live HOLD point GV1 still triggers withholding guard on main
  //     - Synthetic pneumothorax depth conflict & chest-wall angle conflict ALWAYS trigger guard (future-proof as live points get fixed)
  //     - Live BL13 & GB21 retain explicit pneumothorax/caution warnings after needling_sol_20261229 landing
  const appSrc = fs.readFileSync(path.join(ROOT, "app.js"), "utf8").replace(/\r\n/g, "\n");
  const viewPt = pointAdapter(appSrc);
  const conflictMatch = appSrc.match(/\nfunction needlingDepthConflict\([^)]*\) \{[\s\S]*?\n\}\n/);
  const nctx = {};
  vm.createContext(nctx);
  vm.runInContext(conflictMatch ? conflictMatch[0] : "", nctx);
  const gv1 = P361.find((p) => p.code === "GV1");
  const gv1Conflict = gv1 ? nctx.needlingDepthConflict(viewPt(gv1)) : null;
  check("High-risk HOLD point GV1 triggers needlingDepthConflict withholding guard on main",
    !!gv1 && Boolean(gv1Conflict) && !String(gv1Conflict).endsWith("-soft"), { code: "GV1", conflict: gv1Conflict });
  const synDepthConflict = nctx.needlingDepthConflict({
    acumethodZh: "斜刺0.3-0.5寸", acumethodEn: "Oblique insertion 0.5–0.8 cun. CAUTION: pneumothorax.", cautions: "",
  });
  check("Synthetic pneumothorax depth conflict triggers needlingDepthConflict withholding guard",
    Boolean(synDepthConflict) && !String(synDepthConflict).endsWith("-soft"), { conflict: synDepthConflict });
  const synAngleConflict = nctx.needlingDepthConflict({
    acumethodZh: "斜刺0.3-0.5寸", acumethodEn: "Perpendicular insertion 0.5 cun in the intercostal space", cautions: "",
  });
  check("Synthetic chest-wall perpendicular angle conflict triggers needlingDepthConflict withholding guard",
    synAngleConflict === "angle", { conflict: synAngleConflict });
  for (const code of ["BL13", "GB21"]) {
    const pt = P361.find((p) => p.code === code);
    const blob = JSON.stringify(pt || {});
    check(`High-risk point ${code} retains explicit pneumothorax safety warning (ZH + EN)`,
      !!pt && /氣胸/.test(blob) && /pneumothorax/i.test(blob));
  }
}

// ── 4. SYNONYM / ALIAS / ZH-EN SEARCH PARITY ────────────────────────────────
{
  const SearchCore = require("../js/search-core.js");
  const std = P361.map((r) => ({
    code: r.code, nameZh: r.chinese || r.code, nameEn: r.english || r.code, pinyin: r.pinyin || r.code,
    meridian: r.meridian_display || r.channel_zh || "", region: r.region || "", location: r.location_zh || "", locationEn: r.location_en || "",
    functions: r.functions_zh || r.functions || [], functionsEn: r.functions_en || [], patterns: r.tcm_pattern_ids || [], patternsEn: r.indications_en || [],
    anatomy: r.anatomy_terms || [], evidence: r.evidence || "", cautions: r.cautions || "",
    actionTagsZh: r.action_tags_zh || [], actionTagsEn: r.action_tags_en || [], diseaseTagsZh: r.disease_tags_zh || [], diseaseTagsEn: r.disease_tags_en || [],
    pointIdentityZh: r.point_identity_zh || [], pointIdentityEn: r.point_identity_en || [], otherNamesZh: r.other_names_zh || "",
  }));
  const tung = (TUNG.points || []).map((r) => ({
    code: r.code, standardCode: r.display_code || r.code, nameZh: r.name_zh || r.name_en, nameEn: r.name_en, pinyin: r.pinyin || r.name_en,
    meridian: "Master Tung / 董氏奇穴", region: `${r.zone_zh || r.zone_en} · ${r.region_zh || r.region_en}`,
    location: r.location_zh || "", locationEn: r.location_en || "",
    functions: (r.traditional_functions_zh || []).join("、"), functionsEn: (r.traditional_functions_en || []).join(" "),
    patterns: r.indications_zh || [], patternsEn: r.indications_en || [], cautions: (r.contraindications || []).join(" "),
  }));
  const extras = [...(APP.auricularPoints || []), ...(APP.scalpPoints || []), ...(APP.extraPoints || [])].filter((p) => p && p.code && (p.nameZh || p.name_zh));
  const seen = new Set();
  const points = [...std, ...tung, ...extras].filter((p) => { if (seen.has(p.code)) return false; seen.add(p.code); return true; });
  const sources = { points, cases: [], records: (col) => (K && K[col] && Array.isArray(K[col].records) ? K[col].records : []) };

  const searchHitsId = (query, expectedId) => {
    const res = SearchCore.search(query, sources);
    if (!res) return false;
    for (const grp of Object.values(res)) {
      if (grp && Array.isArray(grp.items) && grp.items.some((x) => (x.id || x.code) === expectedId)) return true;
    }
    return false;
  };

  // Verify ZH/EN/brand/generic parity for all core safety drugs & herbs (these must NEVER regress!)
  const parityPairs = [
    ["drug.phenelzine", ["phenelzine", "Nardil", "苯乙肼"]],
    ["drug.levothyroxine", ["levothyroxine", "Synthroid", "Levoxyl", "左旋甲狀腺素"]],
    ["drug.zolpidem", ["zolpidem", "Ambien", "唑吡坦"]],
    ["drug.lorazepam", ["lorazepam", "Ativan", "勞拉西泮"]],
    ["drug.metformin", ["metformin", "Glucophage", "二甲雙胍", "美福明"]],
    ["drug.warfarin", ["warfarin", "Coumadin", "華法林"]],
    ["drug.sertraline", ["sertraline", "Zoloft", "舍曲林"]],
    ["herb.ma_huang", ["麻黃", "Ma Huang", "mahuang"]],
    ["herb.ren_shen", ["人參", "Ren Shen", "renshen"]],
    ["herb.dan_shen", ["丹參", "Dan Shen", "danshen"]],
    ["herb.gan_cao", ["甘草", "Gan Cao", "gancao"]],
    ["LI4", ["LI4", "LI 4", "合谷", "He Gu", "Hegu"]],
    ["ST36", ["ST36", "ST 36", "足三里", "Zu San Li", "Zusanli"]],
    ["GV1", ["GV1", "長強", "Changqiang"]],
  ];
  for (const [expectedId, variants] of parityPairs) {
    const missed = variants.filter((q) => !searchHitsId(q, expectedId));
    check(`Search ZH/EN/brand/pinyin parity for ${expectedId}: ${variants.join(" / ")}`, missed.length === 0, { missed });
  }

  // Verify AutoLink point alias parity (STD_RE supports hyphenated & legacy prefixes: LI-4, UB 40, Liv 3, DU1, Ren 12)
  const autoRes = AutoLink.linkPoints("LI-4, ST-36, SP-6, GB-21, DU1, Liv 3, UB 40, Ren 12, 合谷, 足三里", pIdx);
  check("AutoLink normalizes hyphenated & legacy meridian aliases (LI-4/ST-36/SP-6/GB-21/DU1/Liv 3/UB 40/Ren 12)",
    ["LI4", "ST36", "SP6", "GB21", "GV1", "LR3", "BL40", "CV12"].every((c) => autoRes.codes.includes(c)), autoRes);

  // Document Claude-owned search-core.js gaps as explicit advisories (do not silently hide!)
  const knownSearchCoreGaps = [
    ["supp.melatonin", "melatonin / 褪黑激素", "supplementRecords not indexed in unifiedSearch / search-core.js"],
    ["supp.five_htp", "5-HTP", "supplementRecords not indexed in unifiedSearch / search-core.js"],
    ["LI4", "LI-4", "squashSpaces strips whitespace only, not hyphens"],
    ["GV1", "DU1 / GV-1", "legacy meridian prefix DU/UB/REN/LIV not normalized in unifiedSearch"],
    ["drug.phenelzine", "MAOI", "drugclass_id / integrative_clinical_flags not indexed in unifiedSearch"],
    ["cond.low_back_pain", "LBP", "abbreviation LBP not in cond.low_back_pain aliases_en"],
  ];
  for (const [id, q, reason] of knownSearchCoreGaps) {
    if (!searchHitsId(q.split(" / ")[0], id)) {
      advise("CLAUDE_SEARCH_CORE_GAP", `${id} query "${q}" missed in unifiedSearch: ${reason}`);
    }
  }
}

console.log(`\ntest-autonomous-safety-regression: ${pass} PASS / ${fail} FAIL (${advisories.length} tracked advisories)`);
if (advisories.length) {
  console.log("Advisories (owned by SOL or Claude search-core.js):");
  for (const a of advisories) console.log(`  [${a.category}] ${a.detail}`);
}
process.exit(fail ? 1 : 0);
