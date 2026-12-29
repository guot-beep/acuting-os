/* 四位虛構病人。代號以 Z 開頭(系統的四個開頭字母沒有 Z),不會跟真的病人撞。 */
const day = (offset) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const note = (id, offset, n, more) => ({ id, visitDate: day(offset), visitNumber: n, ...more });

export function cases({ todayVisits = true } = {}) {
  const list = [
    { id: "demo-shoulder", patientCode: "PRACTICE-01", displayCode: "ZZA", sex: "F", birthYear: 1971, caseTitle: "Right shoulder pain", chiefComplaint: "Right shoulder pain for 3 months, worse reaching overhead",
      historyPresent: "Onset after moving boxes. Night pain when lying on the right side.", pastHistory: "Hypertension. Type 2 diabetes.",
      currentMeds: "Warfarin 5 mg daily\nMetformin 500 mg twice daily\nLisinopril 10 mg daily", westernConditions: ["Rotator cuff tendinopathy"], tcmPatterns: ["Qi and Blood stagnation"],
      soapNotes: [
        note("demo-shoulder-2", -7, 2, { subjective: "Pain 6/10, was 8/10. Still wakes once at night. Can comb hair again. Bruised easily after last visit at LI15.", objective: "Abduction 110 degrees with pain from 70 to 110. Painful arc positive. Neer positive. Empty can weak and painful.",
          tongueBody: "Slightly purple", tongueCoating: "Thin white", pulse: "Wiry", tcmPattern: "Qi and Blood stagnation in the LI and SJ channels", treatmentPrinciple: "Move Qi and Blood, open the channel, stop pain",
          assessment: "Improving rotator cuff tendinopathy. No red flags today.", pointsUsed: "Set 1 (20 min): LI15 R, SJ14 R, LI11 R, SJ5 R\nSet 2 (15 min): SI11 R, GB34 L", needleCount: 6, retentionMinutes: 35, formulaHerbs: "",
          plan: "Weekly x 4. Recheck abduction and night pain.", advice: "Pendulum exercise twice daily. Avoid overhead lifting.", followUp: "Ask about INR date and any new bruising. Recheck painful arc.", outcomes: "Pain 8/10 to 6/10" }),
        note("demo-shoulder-1", -14, 1, { subjective: "Pain 8/10. Wakes 3 times at night.", objective: "Abduction 85 degrees. Painful arc positive.", tcmPattern: "Qi and Blood stagnation", pointsUsed: "LI15 R, SJ14 R, LI4 L", plan: "Weekly", outcomes: "Pain 8/10 baseline" })] },
    { id: "demo-headache", patientCode: "PRACTICE-02", displayCode: "ZZB", sex: "F", birthYear: 1994, caseTitle: "Migraine headache", chiefComplaint: "Left-sided headache twice a week", currentMeds: "Sumatriptan 50 mg as needed\nSertraline 50 mg daily",
      pastHistory: "Migraine since age 17.", westernConditions: ["Migraine"], tcmPatterns: ["Liver Yang rising"],
      soapNotes: [note("demo-headache-1", -6, 1, { subjective: "Throbbing left temple pain with nausea. Triggered by skipped meals and stress.", objective: "Neurological screen normal. BP 118/74.", tongueBody: "Red sides", tongueCoating: "Thin yellow", pulse: "Wiry, rapid",
        tcmPattern: "Liver Yang rising", treatmentPrinciple: "Subdue Liver Yang, nourish Yin", assessment: "Migraine without aura, stable pattern.", pointsUsed: "LR3 B, GB20 B, Taiyang L, SP6 B", retentionMinutes: 25, formulaHerbs: "Tian Ma Gou Teng Yin", formulaLinks: ["formula.tian_ma_gou_teng_yin"],
        plan: "Weekly x 6. Headache diary.", followUp: "Number of headache days since last visit. Is she taking the formula?", outcomes: "Baseline 8 headache days per month" })] },
    { id: "demo-insomnia", patientCode: "PRACTICE-03", displayCode: "ZZC", sex: "M", birthYear: 1966, caseTitle: "Insomnia", chiefComplaint: "Wakes at 3 am most nights", currentMeds: "", pastHistory: "Pacemaker placed 2021.", westernConditions: ["Insomnia"], tcmPatterns: ["Heart and Kidney not communicating"],
      soapNotes: [note("demo-insomnia-1", -13, 1, { subjective: "Sleeps 4 to 5 hours. Night sweats. Low back soreness.", objective: "BP 132/80.", tongueBody: "Red, cracked", tongueCoating: "Scant", pulse: "Thin, rapid", tcmPattern: "Heart and Kidney not communicating", pointsUsed: "HT7 B, KI3 B, SP6 B, Anmian B", plan: "Twice weekly for 2 weeks. No electrical stimulation (pacemaker).", followUp: "Ask for the current medication list.", outcomes: "Sleep 4 to 5 h baseline" })] },
    { id: "demo-new", patientCode: "PRACTICE-04", displayCode: "ZZD", sex: "M", birthYear: 1988, caseTitle: "Low back pain", chiefComplaint: "Low back pain for 2 weeks after shoveling", historyPresent: "No leg pain. No numbness.", soapNotes: [] },
  ];
  if (todayVisits) for (const c of list) {
    const last = c.soapNotes[0], linked = { "demo-headache": ["cond.migraine"], "demo-new": ["cond.acute_lumbar_sprain"] }[c.id];
    c.soapNotes.unshift(note(`${c.id}-today`, 0, c.soapNotes.length + 1, { subjective: `Practice visit for ${c.caseTitle.toLowerCase()}. Better since the last visit.`, objective: "Practice findings.", tcmPattern: last?.tcmPattern || "Qi and Blood stagnation", pointsUsed: last?.pointsUsed || "BL23 B, BL40 B", modalitiesPerformed: ["modality.acupuncture"], ...(linked ? { westernConditionLinks: linked } : {}),
      assessment: "Practice assessment.", plan: "Weekly.", advice: "Keep warm. Rest today.", followUp: "Return in one week.", outcomes: "Practice outcome" }));
  }
  return list;
}
export function schedule(list = cases()) {
  const times = ["09:00", "10:00", "11:00", "13:30"];
  return { days: { [day(0)]: { entries: list.map((c, i) => ({ id: `demo-entry-${i + 1}`, caseId: c.id, time: times[i] })) } }, notes: [] };
}
export const pasteText = () => `${day(0)}\n09:00 ZZA\n10:00 ZZB\n11:00 ZZC\n13:30 ZZD`;
export function seed({ todayVisits = true, scheduled = true } = {}) {
  const list = cases({ todayVisits });
  return { "acuting-clinical-cases-v1": JSON.stringify(list), ...(scheduled ? { "acuting-preshift-v1": JSON.stringify(schedule(list)) } : {}) };
}
