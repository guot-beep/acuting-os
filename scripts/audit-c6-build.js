#!/usr/bin/env node
"use strict";
/**
 * audit-c6-build.js — 跑完四支 C6 稽核,產生 data/staging/c6_knowledge_integrity/ 的四個 JSON。
 * 優先清單的數字一律從稽核結果現算;文字(建議、負責人、來源)是人寫的判斷。
 *
 * 用法:node scripts/audit-c6-build.js            重新產生
 *       node scripts/audit-c6-build.js --check    只比對,不寫(不同 → exit 1)
 */
const fs = require("fs");
const path = require("path");
const L = require("./audit-c6-lib.js");
const OUT = path.join(L.ROOT, "data", "staging", "c6_knowledge_integrity");

/** 人工讀過之後的結論。confirmed = 資料裡確實互相矛盾或畫面確實沒印,不是「醫學上已裁定」。 */
const MANUAL_REVIEW = [
  { rule: "POLARITY", read: "全部(長段落只讀到前 240 字)", confirmed: 0, note: "全是誤報(描述不同面向,不是方向寫反)" },
  { rule: "NUMBER_MISMATCH / EMERGENCY_NUMBER", read: "全部", confirmed: "EMERGENCY_NUMBER 全部成立", note: "其餘數字不符 0 條" },
  { rule: "URGENCY_ONE_SIDED", read: "全部", confirmed: 1, note: "cond.myocarditis 英文沒寫立即就醫(比中文弱);另兩條英文用 emergently / resuscitation 表達,誤報" },
  { rule: "DOSE_OVER_CAUTION", read: "全部", confirmed: 0, note: "桂枝的 6 g 是乾炒後上限,跟一般劑量不同條件" },
  { rule: "INDICATED_AND_CONTRAINDICATED", read: "全部", confirmed: 1, note: "防風:主治寫衛氣虛自汗(玉屏風散),禁忌寫氣虛自汗者禁用;甘露消毒丹是誤報" },
  { rule: "ROLE_CLAIM_WRONG", read: "全部不重複說法", confirmed: "全部與特定穴名單矛盾", note: "名單是封閉集合(12 原穴、15 絡穴…);仍要 Ting 或課件核對後才改" },
  { rule: "SAFETY_MISSING_EN(穴位)", read: "全部", confirmed: "全部成立(英文五個欄位都沒有)", note: "孕期強度:中文寫禁針;課件 CV2–CV5 寫「懷孕不可深刺、後期不可直刺」,用哪個強度要 SOL 裁" },
  { rule: "DEPTH_GUARD_BYPASS", read: "全部", confirmed: "機制成立(跑 app.js 真函式)", note: "兩個深度都有來源;哪個對要 SOL 裁" },
  { rule: "SAFETY_TEXT_NOT_RENDERED", read: "interaction_en 12 條全讀;label_recommendation_en 抽讀", confirmed: "phenelzine 已在瀏覽器確認沒印", note: "形狀分裂 2026-08 的 FIELD_SHAPE_CONSISTENCY_BASELINE 記過;「所以後果印不出來」是這次才確認" },
  { rule: "STOP_MED_UNQUALIFIED", read: "全部", confirmed: 0, note: "兩條值得 SOL 順手看:cond.dyslipidemia 紅旗「停藥急診」、cond.hyperthyroidism 紅旗「立即驗血並停藥」" },
  { rule: "TOXIC_FLAG_NO_TEXT", read: "全部", confirmed: 0, note: "旗標是提醒覆核;中文欄已有其他警語,低優先" },
];

function compute() {
  const cols = L.loadCollections(); const tickets = L.loadTickets();
  const integrity = require("./audit-c6-integrity.js").run({ collections: cols });
  const safety = require("./audit-c6-safety.js").run({ collections: cols, tickets });
  const pathways = require("./audit-c6-pathways.js").run({ collections: cols });
  const learning = require("./audit-c6-learning.js").run({ collections: cols, pathwaysReport: pathways });
  return { integrity, safety, pathways, learning, priority: priorities({ integrity, safety, pathways, learning }) };
}

function priorities({ integrity, safety, pathways, learning }) {
  const S = (f) => safety.issues.filter(f), I = (f) => integrity.issues.filter(f); const ids = (l) => [...new Set(l.map((i) => i.record_id))].sort(); const issues = (l) => l.map((i) => i.issue_id);
  const noTicket = (l) => ids(l.filter((i) => i.existing_ticket && !i.existing_ticket.fixes_this));
  const preg = S((i) => i.rule === "SAFETY_MISSING_EN" && /pregnancy_forbidden/.test(i.message_zh)), lung = S((i) => i.rule === "SAFETY_MISSING_EN" && /pneumothorax/.test(i.message_zh)), otherEn = S((i) => i.rule === "SAFETY_MISSING_EN" && i.collection === "acupoints" && !/pregnancy_forbidden|pneumothorax/.test(i.message_zh));
  const depth = S((i) => i.rule === "DEPTH_GUARD_BYPASS" && i.region_class === "chest_or_lung_apex"), depth2 = S((i) => i.rule === "DEPTH_GUARD_BYPASS" && i.region_class !== "chest_or_lung_apex");
  const ddi = S((i) => i.rule === "SAFETY_TEXT_NOT_RENDERED" && i.severity === "high"), rec = S((i) => i.rule === "SAFETY_TEXT_NOT_RENDERED" && i.severity !== "high"), n119 = S((i) => i.rule === "EMERGENCY_NUMBER"), roles = S((i) => i.rule === "ROLE_CLAIM_WRONG");
  const hollow = I((i) => i.rule === "HOLLOW_EN"), broken = I((i) => i.rule === "BROKEN_EN" && i.collection === "acupoints"), refs = I((i) => i.rule === "REF_BROKEN"), rf = S((i) => i.rule === "RED_FLAGS_ABSENT_SILENT"), hidden = S((i) => i.rule === "FIELD_NOT_ON_CARD" && i.field === "red_flags_zh");
  const res = I((i) => i.rule === "TEMPLATE" && i.collection === "acupoints" && i.field === "modern_research_en"), tag = I((i) => i.rule === "EN_LABEL_COLLAPSED"), twins = I((i) => i.rule === "TWIN_CONFLICT" && i.collection === "acupoints");
  const ch = learning.channels; const gap = (id) => learning.top_gaps.find((x) => x.id === id); const chainUnlinked = pathways.issues.filter((i) => i.field === "sign_symptom_ids");
  const item = (p, n, o) => ({ id: `C6-${p}-${n}`, priority: p, status: "REVIEW_ONLY", ...o });
  return {
    contract: "c6-priority-actions-v1", input_fingerprint: integrity.input_fingerprint, production_authorization: "NOT_GRANTED",
    levels: { P0: "Immediate clinical safety review", P1: "High-impact integrity issue", P2: "Clinical and learning usability", P3: "Maintenance improvement" },
    actions: [
      item("P0", 1, { title_zh: "英文模式看不到「孕婦禁針」", count: ids(preg).length, records: ids(preg), new_or_known: `部分已知:2026-08-12 人眼審查(ACUPOINT_EYESON_01 AP-13)在 30 穴樣本裡報過 CV3、CV4、LI11;這次掃全 361 穴共 ${ids(preg).length} 穴。${noTicket(preg).join("、") || "無"} 沒有任何待審稿會補,其餘 P17 的英文稿有寫到懷孕(已讀文字確認)`, evidence: "中文卡寫禁針;英文卡的 CONTRAINDICATIONS 只印定位與刺深。ST28 已開卡確認", recommended_owner: "SOL 裁強度 → Antigravity 補沒有工單的穴", dependency: "P17 各批 cautions_en 核准", approval_required: "SOL + 臨床安全;加深既有欄位要 Ting", duplicate_workstream: "P17 batch2/4/5(部分)", suggested_next_action: "先裁一個統一句(禁針/不可深刺);課件 REN-2~REN-7 寫 No Deep Needling in Pregnancy、No Perpendicular Needling in Advanced Pregnancy(curriculum/acupoints/13 CONCEPTION VESSEL (REN CHANNEL).pdf#p1-p2)", issue_ids: issues(preg) }),
      item("P0", 2, { title_zh: "藥物交互作用只印藥名,後果沒印", count: ddi.length, records: ids(ddi), new_or_known: "形狀分裂已知(FIELD_SHAPE_CONSISTENCY_BASELINE R7);畫面後果是新確認", evidence: "藥卡只讀 effect_en / effect_zh,這 12 列寫在 interaction_en。phenelzine 開卡只看到「SSRIs (e.g. Fluoxetine, Sertraline)」,看不到「Potentially fatal Serotonin Syndrome」", recommended_owner: "Claude 主線或 Codex(js/knowledge.js 分級交互作用那一段)", dependency: "無", approval_required: "顯示修正照凍結規則(修 bug);內容來自 DailyMed,不改字", duplicate_workstream: "無", suggested_next_action: "渲染端加讀 interaction_en,並加一條行為測試;中文譯文另案", also: { label_recommendation_en_rows: rec.length, note: "同一清單的「標籤建議」也沒有任何畫面讀" }, issue_ids: issues(ddi) }),
      item("P0", 3, { title_zh: "胸部與肺尖穴位:英文只印較深的刺深,守門沒有攔", count: ids(depth).length, records: ids(depth), new_or_known: "深度不一致已知(ACUPOINT_EYESON_01 AP-03);「現行守門攔不到這些」是新發現。待 SOL 的 17 穴清單(LR14、ST12、depth15)不含這些;GB22、GB23 的深度候選 C7 已在 b8ffca15 交出(未核准),其餘 14 穴沒有", evidence: "needlingDepthConflict 用中文的最大值比英文;中文欄自己並列兩份來源(0.3–0.5 與 0.5–0.8),最大值就等於英文。課件 KI22–27、SP17–21、ST18、GB22–24 都是 Obliquely 0.3-0.5 inch(KI:8 KIDNEY CHANNEL OF FOOT SHAO YIN.pdf#p4)", recommended_owner: "SOL 裁深度;Claude 改守門", dependency: "app.js 守門由 Claude 主線負責", approval_required: "SOL + 臨床安全", duplicate_workstream: "claude/lr14-st12-safety-review-20261222(depth15)可併入同一批審", suggested_next_action: "守門改成「中文任一來源的上限低於英文」就攔;裁定前胸部穴位先不顯示數字", also: { non_chest_points: ids(depth2), note: "頭皮、四肢、頸部同型,優先度較低" }, issue_ids: issues(depth) }),
      item("P0", 4, { title_zh: "英文模式看不到氣胸警告", count: ids(lung).length, records: ids(lung), new_or_known: `GB22 已知(ACUPOINT_EYESON_01);其餘這次列出。${noTicket(lung).join("、") || "無"} 沒有任何待審稿會補,其餘在 P17`, evidence: "中文寫「深刺有氣胸風險」,英文五個欄位都沒有 pneumothorax / lung", recommended_owner: "Antigravity 補;SOL 審", dependency: "與 P0-3 一起審", approval_required: "SOL + 臨床安全", duplicate_workstream: "P17 batch3/5(部分)", suggested_next_action: "跟 P0-3 同一張審核表;C7 @ b8ffca15 的候選稿改了 SI14、GB22、GB23 的深度與刺向,但英文 cautions_en 仍沒有「氣胸」兩個字(例:GB22「4th intercostal space on mid-axillary line; oblique/transverse 0.3-0.5 cun.」),要一起補;SP17、SP18 還沒有人做", also: { artery_eye_points: ids(otherEn) }, issue_ids: issues(lung) }),
      item("P0", 5, { title_zh: "中醫病名卡的紅旗全部沒印,「無安全警訊」標記也不見", count: hidden.length ? hidden[0].affected_count : 0, records: ["例:tdis.xiong_bi 胸痺、tdis.zhong_feng 中風、tdis.gan_mao 感冒"], new_or_known: "已知未修:docs/MIXED_SHAPE_AUDIT_2026-09-01.md A1、docs/TING_PENDING_RULINGS_2026-08-31.md C3(等 Ting 選接線或撤下);12/22 的決定清單沒有列到", evidence: "js/knowledge.js renderTdis 只印定義、主症、證型。胸痺開卡確認:沒有紅旗,也沒有警告標記", recommended_owner: "Ting 裁 C3 → Codex/Claude 接線", dependency: "先修 P1-9(119),不然一接線就印出臺灣號碼", approval_required: "Ting(C3)", duplicate_workstream: "無", suggested_next_action: "選 (a) 接線,用病症卡同一個 redFlagRows;接線前至少把標記改成「紅旗未顯示」", issue_ids: issues(hidden) }),
      item("P1", 9, { title_zh: "中文紅旗叫人打 119(臺灣號碼)", count: n119.length, records: ids(n119), new_or_known: "新發現;目前不在畫面上(P0-5 還沒接線)", evidence: "英文同一條寫 911;tdis.bu_mei 與 tdis.yu_zheng 還把 119 跟 988(美國專線)寫在同一句", recommended_owner: "Antigravity 出 correct 修正提案", dependency: "要在 P0-5 接線之前完成", approval_required: "Ting(correct)+ SOL(紅旗欄)", duplicate_workstream: "無", suggested_next_action: "統一成「911(美國)」;只換號碼,不動其他字", issue_ids: issues(n119) }),

      item("P1", 0, { title_zh: "P17 待審稿的英文安全欄用通用句湊數", count: safety.staged_padding.items, records: [...new Set(safety.staged_padding.rows.map((r) => r.record_id))], by_package: safety.staged_padding.by_package, new_or_known: "C7 同晚獨立抓到大半:origin/claude/c7-ingest-safety-20261223 @ b8ffca15 的 review_ledger.json 已退 65 條;這裡多抓到 13 條(P17 batch2 十二條 BL 背部穴位、batch3 的 BL10),帳本仍是 needs_approval。main 上的佇列還沒更新", evidence: "例:CV3 中文有孕婦禁針等具體警告,英文補「Clinical safety alignment (2): Maintain individualized CNT depth and anatomical organ protection.」;P17 第 4 批寫「…listed on the canonical Chinese card」", recommended_owner: "退回 Antigravity 逐條翻譯;Claude 在 knowledge-ingest 加擋法", dependency: "SOL 審 P17 之前先退,免得白審", approval_required: "Claude(退件)", duplicate_workstream: "P17 / C7 審核佇列", suggested_next_action: "C7 的 internal_note 規則補一句「Follow individualized Clean Needle Technique (CNT) depth and anatomical precautions」;清單在 audit_results.json 的 safety.staged_padding", root_cause: "等長規則只看長度;憲法紅線 5 本來允許整個留空" }),
      item("P1", 1, { title_zh: "穴位英文欄只剩標點,英文模式直接印", count: Math.max(...hollow.map((i) => i.affected_count)), fields: Object.fromEntries([...hollow, ...broken].map((i) => [`${i.rule}:${i.field}`, i.affected_count])), new_or_known: "已知未修:2026-08-12 ACUPOINT_EYESON_01 AP-05、AP-19、AP-20 就報過(同樣是 359/361、327/361);四個月後仍在畫面上,P09 盤點也沒列", evidence: "combine_points_en 359/361、modern_research_en 327/361。來源推測是 scripts/populate-full-361-bilingual-fields.js(2026-07-30)逐字拿掉中文", recommended_owner: "Codex 先改成顯示中文原文並標示;Antigravity 再重譯", dependency: "P09 語言線", approval_required: "清空或覆寫既有欄位要 Ting", duplicate_workstream: "P09(範圍沒含這項)", suggested_next_action: "渲染端遇到殘骸就退回中文原文(判準可直接用 audit-c6-lib.js 的 isHollowEnglish)", issue_ids: issues([...hollow, ...broken]) }),
      item("P1", 2, { title_zh: "配穴段把特定穴講錯(足三里、曲池、陽陵泉寫成原穴…)", count: new Set(roles.map((i) => i.discriminator_point || i.message_zh.match(/但 (\S+)/)[1])).size, records: ids(roles), new_or_known: "部分已知:AP-18 在 30 穴樣本報過同類,探針 H 列過經絡講錯的;特定穴身分全庫比對是這次才做", evidence: "跟 data/config/point_category_members.json 直接矛盾;入診考與國考都會考", recommended_owner: "Antigravity 出 correct 提案", dependency: "無", approval_required: "Ting(correct);可用課件 Wk 2 Yuan source and luo.pdf 核", duplicate_workstream: "無", suggested_next_action: "先在讀書頁不要用 combine_points_zh / clinical_pearls 出題", issue_ids: issues(roles) }),
      item("P1", 3, { title_zh: "經絡英文側是共用空話,還蓋掉中文;奇經八脈被寫成有經別、經筋", count: ch.filter((c) => c.english_placeholder_fields.length).length, records: ch.filter((c) => c.english_placeholder_fields.length).map((c) => c.code), new_or_known: "新發現", evidence: "例:GB divergent_channel_en = “Deep internal branch connecting Zang-Fu organs with primary meridian.”,11 條經一字不差", recommended_owner: "Codex(顯示退回中文)→ Antigravity(重譯)", dependency: "無", approval_required: "Ting", duplicate_workstream: "無", suggested_next_action: "先處理奇經八脈那 8 條(內容不成立)", also: { asserted_but_not_applicable: ch.filter((c) => c.not_applicable_but_asserted.length).map((c) => c.code) } }),
      item("P1", 4, { title_zh: "坐骨神經痛在 SOAP 帶不出任何理學檢查", count: 4, records: ["cond.sciatica", "cond.lumbar_disc_herniation", "cond.piriformis_syndrome", "cond.radiculopathy"], new_or_known: "新發現", evidence: "跑 js/exam-check.js suggestExams:輸入「坐骨神經痛」命中 sym.radiating_leg_pain,但沒有病症連它,建議 0 項;直腿抬高、Slump、Bonnet 等 6 張卡都在", recommended_owner: "Antigravity 出 add_relation", dependency: "無", approval_required: "Claude 架構 + Ting", duplicate_workstream: "P13 沒有這四張的 sign_symptom_ids", suggested_next_action: "四張病症卡各加 sym.radiating_leg_pain(附來源)" }),
      item("P1", 5, { title_zh: "17 張病症卡沒有紅旗,也沒說查過沒有", count: ids(rf).length, records: ids(rf), new_or_known: "已知:17 張在 P13 待審稿裡都有紅旗欄", evidence: "慢性便秘、頭暈/眩暈、前庭性偏頭痛都在內", recommended_owner: "SOL 先審 P13 這 17 張的紅旗", dependency: "P13", approval_required: "SOL + 臨床安全", duplicate_workstream: "P13", suggested_next_action: "從 P13 抽出這 17 張先審", issue_ids: issues(rf) }),
      item("P1", 6, { title_zh: "32 張穴位卡印著沒有來源的「現代研究」通用句", count: res.length ? res[0].affected_count : 0, new_or_known: "新發現", evidence: res.length ? res[0].evidence : "", recommended_owner: "Claude 主線(不顯示)→ Antigravity", dependency: "跟 P1-1 同一段畫面", approval_required: "Ting", duplicate_workstream: "無", suggested_next_action: "憲法紅線 6(樣板句):先不顯示", issue_ids: issues(res) }),
      item("P1", 7, { title_zh: "防風:主治與禁忌互相打架", count: 1, records: ["herb.fang_feng"], new_or_known: "新發現", evidence: "indications_zh 寫衛氣虛自汗(玉屏風散);contraindications_zh 寫氣虛自汗者禁用(American Dragon)", recommended_owner: "SOL", dependency: "無", approval_required: "SOL + Ting", duplicate_workstream: "無", suggested_next_action: "多半是「單用」與「配黃耆白朮」的條件沒寫清楚", issue_ids: issues(S((i) => i.rule === "INDICATED_AND_CONTRAINDICATED" && i.record_id === "herb.fang_feng")) }),
      item("P1", 8, { title_zh: "指向不存在的卡", count: refs.length, records: ids(refs), new_or_known: "16 條已知(登記邊檢查);9 條西藥交互、2 條方劑是新掃到的", evidence: "例:drug.phenelzine → drugclass.ssri,正確 id 是 drugclass.ssris", recommended_owner: "Antigravity", dependency: "部分目標卡要先建", approval_required: "Claude 架構", duplicate_workstream: "A4 淋證方劑缺卡", suggested_next_action: "先改兩條有現成目標的:drugclass.ssri→ssris、drugclass.opioids→full_opioid_agonists(後者範圍不同,要看標籤)", issue_ids: issues(refs) }),

      item("P2", 1, { title_zh: "出入穴 24 個沒有名單", count: 24, evidence: gap("entry_exit").evidence, new_or_known: "新發現(P11 沒列)", recommended_owner: "Claude 加分類", dependency: "point_category_vocabulary", approval_required: "Claude + Ting", duplicate_workstream: "無", suggested_next_action: "課件 Wk 8 entry exit 4 seas.pdf#p5 有完整表" }),
      item("P2", 2, { title_zh: "四海、四總、天窗、交會穴沒有名單", count: 4, evidence: gap("four_seas").evidence, new_or_known: "已知", recommended_owner: "Claude 加分類", dependency: "P11", approval_required: "Claude + Ting", duplicate_workstream: "P11 CEE_CAND_01", suggested_next_action: "跟出入穴一次做完" }),
      item("P2", 3, { title_zh: "核心病症沒連回症狀", count: chainUnlinked.length, records: [...new Set(chainUnlinked.map((i) => i.record_id))], new_or_known: "部分在 P13", evidence: "15 個主題的核心病症", recommended_owner: "Antigravity", dependency: "P13", approval_required: "Claude + Ting", duplicate_workstream: "P10、P13", suggested_next_action: "見 clinical_pathway_coverage.json" }),
      item("P2", 4, { title_zh: "理學檢查沒連病症", count: 12, records: learning.biomedical[1].unlinked, new_or_known: "P10 列過 20 張從症狀走不到;這 12 張是連病症都沒有", evidence: "SWCS2 課程檢查", recommended_owner: "Antigravity", dependency: "韌帶損傷、跟腱斷裂沒有病症卡,要先決定建不建", approval_required: "Claude + Ting", duplicate_workstream: "P10", suggested_next_action: "5 張有現成對象可評估:Kernig、Brudzinski(cond.meningitis)、Adson、Wright(cond.thoracic_outlet_syndrome)、Morton(cond.morton_neuroma);要附來源再連" }),
      item("P2", 9, { title_zh: "病症卡正文點名了檢查,檢查卡卻沒連回來", count: pathways.exam_named_in_condition_text_without_link.length, records: [...new Set(pathways.exam_named_in_condition_text_without_link.map((x) => `${x.exam}→${x.condition}`))], new_or_known: "新發現", evidence: "同一句話已在正式庫(附原句),只差一條 id;逐條讀過:13 條裡 2 條(腕隧道、腓神經)指的是別的部位的 Tinel,不該連 exam.tinel_elbow;莫頓神經瘤卡還把內部代碼 exam.mortons_test 印在正文", recommended_owner: "Antigravity 出 add_relation", dependency: "無", approval_required: "Claude 架構 + Ting", duplicate_workstream: "無", suggested_next_action: "清單在 clinical_pathway_coverage.json 的 exam_named_in_condition_text_without_link" }),
      item("P2", 5, { title_zh: "中文考點是通用句", count: 361 - Number(gap("pearl_template_zh").evidence.match(/(\d+)\/361/)[1]), evidence: gap("pearl_template_zh").evidence, new_or_known: "已知(ACUPOINT_EYESON_01 AP-29),這次重量數字", recommended_owner: "Antigravity", dependency: "各經課件", approval_required: "Ting", duplicate_workstream: "無", suggested_next_action: "先補特定穴裡的通用句" }),
      item("P2", 6, { title_zh: "頸痛:症狀卡與病症卡給的證型完全沒有交集", count: 1, evidence: "症狀卡用 wind_cold_damp_bi,病症卡用 wind_damp_bi 等;15 個主題只有這個是 0", new_or_known: "新發現", recommended_owner: "SOL / Ting", dependency: "無", approval_required: "Ting", duplicate_workstream: "無", suggested_next_action: "不是錯誤,是兩邊各寫各的;看要不要補多對多" }),
      item("P2", 7, { title_zh: "不同中文標籤都翻成 “TCM Action”", count: tag.length ? tag[0].affected_count : 0, evidence: tag.length ? tag[0].evidence : "", new_or_known: "已知未修(ACUPOINT_EYESON_01 AP-21:舊欄 action_tags 有正確譯文)", recommended_owner: "Codex(隱藏)/ Antigravity(補詞彙表)", dependency: "acupoint_tag_glossary.json", approval_required: "無(詞彙)", duplicate_workstream: "P09", suggested_next_action: "補詞彙表一次解決", issue_ids: issues(tag) }),
      item("P2", 8, { title_zh: "兩張症狀卡是空殼", count: 2, records: ["sym.facial_redness", "sym.lumbar_soreness"], evidence: "只有名稱與分類", new_or_known: "新發現", recommended_owner: "Antigravity", dependency: "無", approval_required: "SOL(紅旗)", duplicate_workstream: "無", suggested_next_action: "補定義、問診、鑑別、紅旗審查結論" }),

      item("P3", 1, { title_zh: "同一內容存兩份且不同(exam_pearl / examPearl)", count: twins.length, records: ids(twins), evidence: "畫面讀 snake_case,camelCase 是舊副本", new_or_known: "新發現", recommended_owner: "Claude 主線", dependency: "無", approval_required: "移除欄位要 Ting", duplicate_workstream: "無", suggested_next_action: "確認沒有程式讀 camelCase 副本後移除", issue_ids: issues(twins) }),
      item("P3", 2, { title_zh: "耳穴定位英文是通用句", count: (I((i) => i.rule === "TEMPLATE" && i.collection === "bundle:app.auricularPoints" && i.field === "locationEn")[0] || {}).affected_count || 0, evidence: "“In the 耳穴 (Auricular Region) area of the auricle”", new_or_known: "新發現", recommended_owner: "Antigravity", dependency: "無", approval_required: "Ting", duplicate_workstream: "無", suggested_next_action: "沒有定位來源就標「來源未載」" }),
      item("P3", 3, { title_zh: "C6 稽核要不要進 CI", count: 5, evidence: "五支唯讀,測試見 scripts/test-c6-audits.js;目前沒有接任何 gate", new_or_known: "新工具", recommended_owner: "Claude 主線", dependency: "無", approval_required: "Claude", duplicate_workstream: "無", suggested_next_action: "先當報告跑;P0 修完後把 SAFETY_TEXT_NOT_RENDERED、FIELD_NOT_ON_CARD、EMERGENCY_NUMBER 設成歸零即擋" }),
    ],
  };
}

/** 大陣列一列一筆:diff 好讀,檔案也小。 */
function pretty(o) {
  const big = new Set(["issues", "coverage", "actions", "channels", "acupuncture", "top_gaps", "exam_named_in_condition_text_without_link"]);
  const lines = Object.entries(o).map(([k, v]) => { const key = JSON.stringify(k);
    if (big.has(k) && Array.isArray(v)) return `${key}: [\n${v.map((x) => JSON.stringify(x)).join(",\n")}\n]`;
    if (v && typeof v === "object" && !Array.isArray(v) && Array.isArray(v.issues)) return `${key}: ${pretty(v)}`;
    if (k === "field_matrix") return `${key}: {\n${Object.entries(v).map(([c, m]) => `${JSON.stringify(c)}: ${JSON.stringify(m)}`).join(",\n")}\n}`;
    return `${key}: ${JSON.stringify(v)}`; });
  return `{\n${lines.join(",\n")}\n}`;
}
function files() {
  const r = compute(); const audit = { contract: "c6-audit-results-v1", review_status: "REVIEW_ONLY", production_authorization: "NOT_GRANTED", input_fingerprint: r.integrity.input_fingerprint, reproduce: "node scripts/audit-c6-build.js --check", manual_review: MANUAL_REVIEW, integrity: r.integrity, safety: r.safety };
  return { "audit_results.json": pretty(audit), "clinical_pathway_coverage.json": pretty(r.pathways), "learning_coverage.json": pretty(r.learning), "priority_actions.json": pretty(r.priority) };
}
if (require.main === module) {
  const out = files(); let bad = 0;
  if (!process.argv.includes("--check")) fs.mkdirSync(OUT, { recursive: true });
  for (const [name, text] of Object.entries(out)) {
    JSON.parse(text); const p = path.join(OUT, name);
    if (process.argv.includes("--check")) { const same = fs.existsSync(p) && fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n") === `${text}\n`; if (!same) bad++; console.log(`${same ? "ok  " : "DIFF"} ${name}`); }
    else { fs.writeFileSync(p, `${text}\n`); console.log(`寫入 ${name}(${text.length} 字元)`); }
  }
  process.exit(bad ? 1 : 0);
}
module.exports = { compute, priorities };
