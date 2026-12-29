-- AcuTing OS clinical case schema
-- This schema tracks real clinical cases as de-identified timelines.
-- It references the knowledge graph by IDs but does not merge patient data into knowledge-base tables.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY,
  patient_code TEXT NOT NULL UNIQUE,
  display_label TEXT,
  birth_year INTEGER,
  -- localStorage patient.birthYearMonth ("1985-04"), split into year + month.
  -- D4 permits "year or year-month only, never full DOB" — the schema stored
  -- only the year, which is COARSER than the rule allows and threw away a month
  -- the app has been collecting since 2026-07-03.
  --
  -- NULL is required, not merely tolerated: records saved before that date have
  -- a birthYear and no birthYearMonth, so NOT NULL would fail the migration on
  -- exactly the oldest cases.
  --
  -- There is no birth_day and there will not be one. The input is
  -- <input type="month"> (index.html), which cannot produce a day — the source
  -- is coarse by construction, which is stronger than any CHECK. Coarsen, never
  -- falsify (D4): an unknown month stays NULL rather than being filled with 1.
  birth_month INTEGER CHECK (birth_month IS NULL OR birth_month BETWEEN 1 AND 12),
  -- localStorage case.sex, relabelled "Sex at birth" in the UI 2026-08-09 —
  -- the label was ambiguous (this column vs gender_identity below) before
  -- that; the stored values and this column's meaning did not change.
  sex_at_birth TEXT,
  -- Column existed unused since CS3; the UI gained a matching "Gender
  -- identity" field 2026-08-09 (optional, separate from sex_at_birth per
  -- D4 — sex at birth is the clinically load-bearing field, gender identity
  -- is not a restatement of it). Same case-level-not-patient-level caveat as
  -- race_ethnicity on `cases` above: written today via case.genderIdentity,
  -- not yet through a wired Patient entity.
  gender_identity TEXT,
  pronouns TEXT,
  occupation_context TEXT,
  emergency_red_flag_notes TEXT,
  privacy_level TEXT DEFAULT 'deidentified',
  created_at TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  case_title TEXT NOT NULL,
  case_category TEXT,
  primary_goal_zh TEXT,
  primary_goal_en TEXT,
  status TEXT DEFAULT 'active',
  start_date TEXT,
  end_date TEXT,
  summary_zh TEXT,
  summary_en TEXT,
  created_at TEXT,
  updated_at TEXT,
  -- Initial-intake minimum dataset (2026-08-09) — docs/INTAKE_MINIMUM_DATASET_AUDIT.md.
  -- All additive/nullable. Captured at CASE level today, not patient level:
  -- the runtime has no wired Patient entity yet (patients.* below stays
  -- unused by app.js), so the same real person opening a second case would
  -- re-answer these and could drift. That is a named, deferred problem, not
  -- solved here — see the patients-entity comment further down.
  --
  -- onset_approx: coarse "YYYY", "YYYY-MM", exact "YYYY-MM-DD", or the literal
  -- string "unknown" — never a fabricated day (D4: coarsen, never falsify).
  -- historyPresent (case_intake_baseline.history_present_illness once
  -- migrated) stays the free-text HPI; this is the structured sibling, not a
  -- replacement.
  onset_approx TEXT,
  -- Two independent dimensions, not one overloaded enum — an acute flare can
  -- be episodic, a chronic condition can be progressive, and collapsing them
  -- loses exactly the axis a treatment-response analysis needs.
  --   chronicity:     acute | subacute | chronic | unknown
  --   course_pattern: continuous | intermittent | episodic | recurrent |
  --                   progressive | improving | stable | unknown
  -- Vocabularies enforced in the UI (index.html #caseForm), not by a CHECK
  -- constraint — consistent with how `status` above is already handled.
  chronicity TEXT,
  course_pattern TEXT,
  -- previous_treatment (multi-select) explodes into case_previous_treatment
  -- below, same EXPLODE-list-to-child-table pattern already used for
  -- westernConditions/easternDiseases/tcmPatterns/safetyFlags
  -- (data/clinical_cases/localstorage_sqlite_mapping.json). This column
  -- holds only the free-text elaboration that multi-select can't carry.
  previous_treatment_notes TEXT,
  -- race_ethnicity (multi-select) explodes into case_race_ethnicity below,
  -- same reason. This column is the paired free-text self-description —
  -- "Chinese", "Taiwanese", "Mexican" — deliberately never promoted to a
  -- controlled id (data/config/demographic_vocabulary.json's own notes: that
  -- is what keeps the checkbox list from becoming an ever-growing enum).
  race_ethnicity_detail TEXT,
  -- Transitional. The sym.*-vs-metric.* identity question for structured
  -- measurements stays DEFERRED (visit_observations above) — this is NOT
  -- that layer. It exists because a first-visit severity number is
  -- unrecoverable once the visit has passed, and waiting for that ontology
  -- fight to resolve would silently lose it. 0-10 only, nullable: never
  -- required, never fabricated when a condition has no sensible single
  -- severity number (D4 spirit again). Prose lives alongside it in
  -- chiefComplaint/historyPresent, not replaced by it.
  baseline_severity_0_10 INTEGER CHECK (baseline_severity_0_10 IS NULL OR baseline_severity_0_10 BETWEEN 0 AND 10),
  -- Initial-intake Phase 2 (2026-08-09). Coarse status paired with the
  -- existing free-text `allergies` on soap_notes/case forms — not a
  -- replacement, and the two are never reconciled automatically (no
  -- inferring "none" from an empty allergies string). "" default, not
  -- "none": absence of an answer is not the same fact as a confirmed
  -- negative. The rejected allergies->red_flags fold (localstorage_sqlite_
  -- mapping.json, unresolved_needs_ting) is untouched by this column.
  allergy_status TEXT CHECK (allergy_status IS NULL OR allergy_status IN ('none','has','unknown')),
  -- Publication consent (academic-readiness batch, pre-9/01 freeze). CARE
  -- requires informed consent for a case REPORT; recorded here at case level
  -- because consent is per-story, not per-person — the same patient can
  -- consent for one condition and decline another. NULL = never asked (the
  -- default for every pre-existing case; consent is NEVER fabricated,
  -- D4). This is consent to publish a de-identified case report — not
  -- treatment consent, which is outside this system's scope.
  publication_consent TEXT CHECK (publication_consent IS NULL OR publication_consent IN ('granted','declined','pending')),
  publication_consent_date TEXT,
  -- 病例頁改版(2026-10-31,DECISIONS D34)。關注度是工作流程標記(重點/疑難/一般),
  -- 不是臨床分級;NULL = 未設定(app 存 "",exporter 的 S() 轉 NULL),從不推斷成 routine。
  attention_tier TEXT CHECK (attention_tier IS NULL OR attention_tier IN ('focus','complex','routine')),
  attention_since TEXT,
  clinic_site TEXT CHECK (clinic_site IS NULL OR clinic_site IN ('bastyr','external','home','outreach')),
  -- 活動義診系列(2026-11-30):病人屬於哪一場活動(js/outreach.js 活動 id,evt.…)。活動記錄本身在雲端 kv
  -- acuting-outreach-events-v1,不在這份病例 schema 裡。NULL = 不屬於活動。
  outreach_event_id TEXT,
  -- 活動現場紅旗分級(2026-12-01)。NULL = 沒分級(不是 green)。
  outreach_triage TEXT CHECK (outreach_triage IS NULL OR outreach_triage IN ('red','yellow','green')),
  -- 2026-11-02 病例標題標準(❤️ / ★ / 🌙,取代 attention_tier 與 ICPC-2 的畫面角色;舊欄位保留)。
  -- display_code 是給人看的族群字母+名姓縮寫,不唯一;病人的永久鍵仍是 patients.id。NULL = 未設定。
  display_code TEXT,
  -- 病人衛教契約 §4(2026-12-22,additive)。NULL = 沒問過;'unknown' = 問了不知道;兩者不合併(D4)。
  mobility_support TEXT,         -- independent | assisted | seated_only | unknown
  vision_format TEXT,            -- standard | large_print | unknown
  hand_dexterity TEXT,           -- intact | limited | unknown
  fall_risk TEXT,                -- present | absent | unknown
  handout_language TEXT,         -- en | zh-Hant | bilingual | BCP-47
  interpreter_needed TEXT,       -- yes | no | unknown
  category_primary TEXT CHECK (category_primary IS NULL OR category_primary IN ('derm_wellness','womens_health','cardiovascular','musculoskeletal','gi_metabolic','respiratory_immune','urinary_renal','neuro_ent','mental_sleep','complex')),
  case_highlight TEXT CHECK (case_highlight IS NULL OR case_highlight IN ('important','notable','routine')),
  treatment_stage TEXT CHECK (treatment_stage IS NULL OR treatment_stage IN ('new','active','followup','closed')),
  FOREIGN KEY (patient_id) REFERENCES patients(id)
);

-- Race/ethnicity: self-reported, multi-select, 2024 OMB SPD 15-aligned
-- combined question (data/config/demographic_vocabulary.json). One row per
-- selected id. At CASE level today (see the cases-table comment above for
-- why) — a junction on patient_id is the eventual shape once the Patient
-- entity is wired, not this batch.
CREATE TABLE IF NOT EXISTS case_race_ethnicity (
  case_id TEXT NOT NULL,
  race_ethnicity_id TEXT NOT NULL,
  PRIMARY KEY (case_id, race_ethnicity_id),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

-- Previous treatment tried for the presenting problem, multi-select against a
-- small closed vocabulary enforced in the UI (not a separate vocabulary
-- file — the list is fixed and short, unlike race/ethnicity). Purpose is
-- treatment-naive vs previously-treated grouping for future treatment-
-- response analysis, per docs/INTAKE_MINIMUM_DATASET_AUDIT.md. Deliberately
-- NOT a treatment-history subsystem: no dates, no outcomes, no per-treatment
-- detail beyond the free-text previous_treatment_notes column on cases.
CREATE TABLE IF NOT EXISTS case_previous_treatment (
  case_id TEXT NOT NULL,
  treatment_type TEXT NOT NULL,
  PRIMARY KEY (case_id, treatment_type),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

-- D34(2026-10-31):ICPC-2(WONCA)章節字母,一個病例可複選。詞彙表在 js/case-search.js。
-- 與 case_race_ethnicity 同形:一列一個選取值。
CREATE TABLE IF NOT EXISTS case_icpc_chapters (
  case_id TEXT NOT NULL,
  icpc_chapter TEXT NOT NULL CHECK (icpc_chapter IN ('A','B','D','F','H','K','L','N','P','R','S','T','U','W','X','Y','Z')),
  PRIMARY KEY (case_id, icpc_chapter),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

-- D34:跨系統的照護情境(腫瘤整合照護、備孕/IVF、妊娠、慢性疼痛、兒童、高齡/多重用藥)。
-- 2026-11-02:❤️ 次疾病類別,每個病例最多 2 個(app 端限制)。與 case_icpc_chapters 同形。
CREATE TABLE IF NOT EXISTS case_category_secondary (
  case_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('derm_wellness','womens_health','cardiovascular','musculoskeletal','gi_metabolic','respiratory_immune','urinary_renal','neuro_ent','mental_sleep','complex')),
  PRIMARY KEY (case_id, category),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS case_care_contexts (
  case_id TEXT NOT NULL,
  care_context TEXT NOT NULL,
  PRIMARY KEY (case_id, care_context),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS case_intake_baseline (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  intake_date TEXT,
  chief_complaint_zh TEXT,
  chief_complaint_en TEXT,
  history_present_illness TEXT,
  biomedical_history TEXT,
  tcm_history TEXT,
  menstrual_history TEXT,
  fertility_history TEXT,
  pregnancy_history TEXT,
  sleep_energy_mood TEXT,
  digestion_bowel_urination TEXT,
  pain_notes TEXT,
  lifestyle_notes TEXT,
  labs_and_imaging_summary TEXT,
  red_flags TEXT,
  -- 2026-08-24 Ting 裁定:過敏史不可併入 red_flags(不是每個過敏都達到需要
  -- 立即處理的門檻——很多慢性過敏是輕微的,跟紅旗「現在要轉診」的語意不同)。
  -- app 端(index.html #caseForm name="allergies")已經是獨立欄位,schema
  -- 之前漏補這個對應——這是補齊既有 UI 欄位的家,不是新發明的資料。
  -- 配對既有的 cases.allergy_status(none/has/unknown 粗粒度狀態);兩者不
  -- 自動互推(粗粒度狀態不因這欄空白就推論成 none,D4 精神)。
  allergies TEXT,
  consent_scope TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS case_western_conditions (
  case_id TEXT NOT NULL,
  western_condition_id TEXT NOT NULL,
  diagnosis_status TEXT DEFAULT 'reported',
  diagnosed_by TEXT,
  diagnosis_date TEXT,
  notes TEXT,
  PRIMARY KEY (case_id, western_condition_id),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS case_eastern_diseases (
  case_id TEXT NOT NULL,
  eastern_disease_id TEXT NOT NULL,
  notes TEXT,
  PRIMARY KEY (case_id, eastern_disease_id),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS case_tcm_patterns (
  case_id TEXT NOT NULL,
  pattern_id TEXT NOT NULL,
  confidence TEXT DEFAULT 'working',
  evidence_zh TEXT,
  evidence_en TEXT,
  start_date TEXT,
  end_date TEXT,
  PRIMARY KEY (case_id, pattern_id, start_date),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS visits (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  visit_number INTEGER,
  visit_date TEXT,
  provider TEXT,
  setting TEXT,
  cycle_day INTEGER,
  cycle_phase TEXT,
  fertility_phase TEXT,
  subjective_changes TEXT,
  objective_notes TEXT,
  -- tongue_zh/tongue_en 保留(既有欄位,只加深不刪除)。2026-08-24 Ting 裁定:
  -- 舌質(舌色/形態)與舌苔(苔色/苔質)不可合併成一欄——app 端
  -- (index.html #caseForm name="tongueBody" / name="tongueCoating")本來就
  -- 是兩個獨立輸入,docs/TCM_CASE_SPEC.md 也把兩者列為分開的「最重要」欄位;
  -- 併成一欄會讓「淡紅胖大．黃膩」這種資料永遠拆不回舌質/舌苔(分隔符不是
  -- 資料)。新增下面四欄接住這兩個既有 UI 欄位的真實資料;遷移時只填 _zh
  -- (app 來源是單一語言自由文字,_en 留 NULL,比照本表其餘 _zh/_en 成對欄位
  -- 的既有慣例)。tongue_zh/tongue_en 對這兩個新欄位而言是遷移前就存在的
  -- 舊欄位,不從 tongueBody/tongueCoating 覆寫,避免無中生有把兩個值黏在一起。
  tongue_body_zh TEXT,
  tongue_body_en TEXT,
  tongue_coating_zh TEXT,
  tongue_coating_en TEXT,
  tongue_zh TEXT,
  tongue_en TEXT,
  pulse_zh TEXT,
  pulse_en TEXT,
  assessment_zh TEXT,
  assessment_en TEXT,
  plan_zh TEXT,
  plan_en TEXT,
  next_follow_up TEXT,
  safety_flags TEXT,
  -- LL2: per-visit outcome verdict (improved | no_change | worsened | lost_followup).
  -- Feeds the "cases to learn from" review. Mirrors the localStorage outcomeVerdict.
  outcome_verdict TEXT,
  -- LL1 按語: optional structured reflection (mirrors the localStorage SOAP fields).
  reflection_differential_considered TEXT,
  reflection_note TEXT,
  reflection_if_ineffective_plan TEXT,
  -- STRICTA 2010 item 2 needling parameters, VISIT level (academic-readiness
  -- batch, pre-9/01 freeze). visit_acupuncture below carries the per-POINT
  -- detail (needle_depth, technique, e_stim per point); the app today
  -- captures one value per visit, and these columns mirror that flat shape
  -- 1:1 (localStorage needleCount/needleDepthText/deqiResponse/
  -- needleStimulation/needleTypeText). If per-point capture arrives later,
  -- these stay as the visit-level summary — no falsifying fan-out of a
  -- visit-level answer into per-point rows (D4 spirit).
  needle_count INTEGER CHECK (needle_count IS NULL OR needle_count >= 0),
  needle_depth_text TEXT,
  deqi_response TEXT,        -- obtained | partial | not_obtained | not_sought
  needle_stimulation TEXT,   -- manual | electro | none
  needle_type_text TEXT,     -- gauge×length + material/brand, free text per STRICTA 2g
  -- CARE item 12: the patient's own perspective on this visit/episode,
  -- verbatim or paraphrased — never the practitioner's assessment restated.
  patient_perspective TEXT,
  created_at TEXT,
  updated_at TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

-- D5 cardinality: one visit -> many TCM patterns, with is_primary. This is the
-- canonical relation; soap_notes.assessment_tcm_pattern_ids stays as a
-- migration-source text blob until a fill moves it here. A visit having several
-- co-existing patterns (e.g. 肝鬱脾虛 + 腎陰虛) must be first-class.
CREATE TABLE IF NOT EXISTS visit_tcm_patterns (
  visit_id TEXT NOT NULL,
  pattern_id TEXT NOT NULL,
  is_primary INTEGER DEFAULT 0,
  -- D17: MVP vocabulary is primary | secondary. root | branch are RESERVED for
  -- the 標本 model and deliberately not blocked by a CHECK — blocking them would
  -- turn a vocabulary extension into a schema migration, exactly what D12
  -- forbids after 9/01. is_primary above is never removed; role is the richer
  -- sibling, and (is_primary=1) ⇔ (role='primary') is enforced at write time by
  -- the app, not by the schema.
  role TEXT,
  -- D17: "working patterns should support confidence." Free vocabulary today
  -- (working | probable | confirmed …); lands now so post-freeze it exists.
  confidence TEXT,
  note TEXT,
  PRIMARY KEY (visit_id, pattern_id),
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

-- D17 / V2 §4: differential candidates are NOT working patterns. A pattern the
-- clinician CONSIDERED (and possibly ruled out) this visit lives here; a pattern
-- the clinician CONCLUDED lives in visit_tcm_patterns. Same visit, same pattern
-- id appearing in both tables is legal and meaningful: considered, then adopted.
-- ruled_out=1 preserves the negative finding — "thought about 肝陽上亢, rejected
-- it" is diagnostic reasoning worth keeping (LL1 spirit), and it is exactly what
-- the reflection_differential_considered free-text column on visits cannot give
-- analytics.
CREATE TABLE IF NOT EXISTS visit_pattern_differentials (
  visit_id TEXT NOT NULL,
  pattern_id TEXT NOT NULL,
  ruled_out INTEGER DEFAULT 0,
  note TEXT,
  PRIMARY KEY (visit_id, pattern_id),
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

CREATE TABLE IF NOT EXISTS soap_notes (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL UNIQUE,
  subjective_chief_complaint TEXT,
  subjective_symptom_updates TEXT,
  subjective_pain_sleep_energy_mood TEXT,
  subjective_digestion_bowel_urination TEXT,
  subjective_menstrual_fertility_update TEXT,
  subjective_medication_supplement_update TEXT,
  subjective_red_flags_screen TEXT,
  objective_observation TEXT,
  -- localStorage soapNote.vitals (added to the UI 2026-07-03 at Ting's request,
  -- index.html: "BP 120/80、HR 72、身高/體重、體溫"). It existed in the running app
  -- for a month with no column to migrate into. FREE TEXT on purpose: this is the
  -- additive alignment, not the structured measurement layer — see
  -- docs/PROPOSAL_A_CLINICAL_MEASUREMENT_LAYER.md. Retyping this to a structured
  -- form is a D12 breaking change after 2026-09-01, so if it is going to become
  -- measurement.* rows, that decision has to land before then.
  objective_vitals TEXT,
  objective_tongue_zh TEXT,
  objective_tongue_en TEXT,
  objective_pulse_zh TEXT,
  objective_pulse_en TEXT,
  objective_palpation TEXT,
  objective_rom_orthopedic TEXT,
  objective_labs_imaging_patient_reported TEXT,
  assessment_western_condition_ids TEXT,
  assessment_eastern_disease_ids TEXT,
  assessment_tcm_pattern_ids TEXT,
  assessment_tcm_diagnosis_text TEXT,
  -- localStorage soapNote.pathomechanism (index.html: "為什麼會這樣：如肝失疏泄，
  -- 橫逆犯脾"). Per VISIT, not per case: it sits in the SOAP form beside
  -- tcmPattern and treatmentPrinciple, and CASE_SOAP_FLOW_REVIEW calls it
  -- "Today's pattern and pathomechanism". A follow-up genuinely restates it
  -- (肝鬱減輕，但痰濕仍盛), so a single case-level value would erase the change
  -- that makes the record worth keeping.
  --
  -- Placed on soap_notes rather than visits so it stays beside
  -- assessment_treatment_principle_zh below: 病機 → 治則 is a derivation, and
  -- splitting the two across tables separates the field from its own conclusion.
  -- _en is nullable — most entries will be 中文 only.
  assessment_pathomechanism_zh TEXT,
  assessment_pathomechanism_en TEXT,
  assessment_treatment_principle_zh TEXT,
  assessment_treatment_principle_en TEXT,
  assessment_progress_note TEXT,
  plan_acupuncture_principle TEXT,
  plan_acupuncture_points TEXT,
  plan_needling_notes TEXT,
  plan_moxa_e_stim_notes TEXT,
  -- localStorage soapNote.modalities (same 2026-07-03 batch, index.html:
  -- "艾灸 / 電針 / 拔罐 / 刮痧 / 推拿"). Deliberately NOT folded into
  -- plan_moxa_e_stim_notes above: that column covers moxa and e-stim only, so
  -- 拔罐, 刮痧 and 推拿 had nowhere to land. Kept as free text rather than a
  -- visit_modalities junction — a junction is a real table with its own
  -- vocabulary, and nothing has been recorded yet to say which values recur.
  plan_modalities TEXT,
  plan_formula_herb_notes TEXT,
  plan_western_medication_context TEXT,
  plan_patient_instructions TEXT,
  plan_follow_up TEXT,
  plan_referral_or_supervisor_question TEXT,
  plan_safety_cautions TEXT,
  -- SOAP/Follow-up audit (2026-08-09, docs/SOAP_FOLLOWUP_TRACKING_AUDIT.md).
  -- Ting named this specifically (CLINICAL_GRAPH_TRACK.md CG6: "決定療程間隔
  -- 的依據,現有 12 個 metric 完全沒有覆蓋。優先補這一個") — how many days
  -- the LAST treatment's effect lasted, asked at THIS visit. The general
  -- structured-outcome layer (visit_outcomes wired into runtime) does not
  -- exist yet, so this is a direct column, same reasoning and shape as
  -- cases.baseline_severity_0_10: nullable, transitional, bypasses the
  -- layer it will eventually belong to rather than waiting on it and
  -- losing the value in the meantime. metric.effect_duration_days
  -- (outcome_metrics.json) is the eventual canonical id.
  effect_duration_days INTEGER CHECK (effect_duration_days IS NULL OR effect_duration_days >= 0),
  created_at TEXT,
  updated_at TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

CREATE TABLE IF NOT EXISTS visit_acupuncture (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  acupoint_code TEXT NOT NULL,
  side TEXT,
  needle_depth TEXT,
  angle_direction TEXT,
  technique TEXT,
  tonification_sedation TEXT,
  retention_minutes INTEGER,
  moxa TEXT,
  e_stim TEXT,
  response_notes TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

CREATE TABLE IF NOT EXISTS visit_acupuncture_protocols (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  protocol_name TEXT,
  treatment_principle_zh TEXT,
  treatment_principle_en TEXT,
  point_codes TEXT,
  modifications TEXT,
  contraindication_check TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

CREATE TABLE IF NOT EXISTS visit_formulas (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  formula_id TEXT,
  formula_name_text TEXT,
  dosage_text TEXT,
  frequency_text TEXT,
  duration_days INTEGER,
  modifications TEXT,
  patient_instructions TEXT,
  caution_notes TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

CREATE TABLE IF NOT EXISTS visit_herbs (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  herb_id TEXT,
  herb_name_text TEXT,
  dose_text TEXT,
  role_in_formula TEXT,
  caution_notes TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

CREATE TABLE IF NOT EXISTS visit_western_medications (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  medication_id TEXT,
  medication_name_text TEXT,
  dose_text TEXT,
  frequency_text TEXT,
  start_date TEXT,
  end_date TEXT,
  prescribing_context TEXT,
  patient_reported_adherence TEXT,
  interaction_watch_notes TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

CREATE TABLE IF NOT EXISTS visit_outcomes (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  metric_name TEXT NOT NULL,
  metric_category TEXT,
  value_text TEXT,
  value_number REAL,
  unit TEXT,
  direction TEXT,
  notes TEXT,
  -- docs/CLINICAL_DATA_FOUNDATION_DESIGN.md §3.2: metric_name has always been a
  -- free string, not a resolvable id. metric_id is the additive fix — it points
  -- at outcome_metrics.json's id (e.g. "metric.pain_score") so a metric can be
  -- looked up instead of string-matched. Nullable and additive on purpose:
  -- existing rows (all of them, today) have metric_name only, and backfilling
  -- metric_id is future work, not this column's job.
  metric_id TEXT,
  -- D17 §3: sym.* and metric.* are complementary, never competing. A measurement
  -- may optionally declare WHICH symptom/finding it measures
  -- (sym.insomnia ← metric.sleep_quality + metric.sleep_duration_hours).
  -- Nullable: a metric with no symptom anchor (BMI, blood pressure as routine
  -- vitals) is normal, and existing rows all predate the column. This is the
  -- additive link D17 asked for — a link table can supersede it later without
  -- touching these rows if one symptom ever needs many-to-many semantics.
  related_sym_id TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

-- docs/CLINICAL_DATA_FOUNDATION_DESIGN.md §3.2 — the one new table that design
-- calls for, carried over unchanged. Locks in a structured-observation shape
-- before the D12 additive-only freeze (2026-09-01); the design's own words:
-- "寧可表先建好空著,也不要凍結後才發現要改型" (better an empty table now than
-- finding out post-freeze it needs retyping).
--
-- This table is EMPTY as of this commit and nothing writes to it yet. It is
-- schema only, not a feature. In particular:
--   - sym_id has no seed data to point at. docs/PROPOSAL_A_CLINICAL_MEASUREMENT_LAYER.md
--     and docs/SYMPTOM_CARD_TEMPLATE.md (Y11-c) resolve a vitals measurement id
--     through `metric.*` in outcome_metrics.json; CLINICAL_DATA_FOUNDATION_DESIGN
--     §3.2/§3.3 instead resolves it through `sym.*`, seeded no earlier than
--     9/05-11 per that doc's own §7 timeline. That fork is UNRESOLVED — flagged
--     for Ting, not silently picked one way here.
--   - actual vitals capture for 9/05 clinic use is unaffected either way: it
--     stays on soap_notes.objective_vitals (free text, landed in bd0729f). This
--     table is where a structured value goes once the sym_id question is
--     settled, not a replacement for the free-text field.
--   - observation_type covers symptom|sign|tongue|pulse|vital_sign|lab_finding|
--     scale by design (§3.2) — the table is intentionally general so tongue/
--     pulse structuring later does not need a second near-identical table. No
--     seeding, UI, or validator work for those types happens in this batch.
CREATE TABLE IF NOT EXISTS visit_observations (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  sym_id TEXT,
  observation_type TEXT,
  present INTEGER,
  severity_0_10 INTEGER,
  laterality TEXT,
  quality TEXT,
  timing TEXT,
  value_number REAL,
  value_text TEXT,
  unit TEXT,
  loinc_code TEXT,
  notes TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

CREATE TABLE IF NOT EXISTS fertility_cycle_tracking (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  cycle_label TEXT,
  cycle_start_date TEXT,
  cycle_day INTEGER,
  phase TEXT,
  bleeding_flow TEXT,
  cervical_mucus TEXT,
  bbt TEXT,
  lh_test TEXT,
  intercourse_or_iui_timing TEXT,
  ivf_stage TEXT,
  follicle_monitoring TEXT,
  lining_measurement TEXT,
  progesterone_or_luteal_support TEXT,
  pregnancy_test_result TEXT,
  notes TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS case_safety_flags (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  flag_type TEXT NOT NULL,
  severity TEXT DEFAULT 'review',
  description TEXT,
  action_needed TEXT,
  resolved INTEGER DEFAULT 0,
  created_at TEXT,
  resolved_at TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS case_documents (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  document_type TEXT,
  title TEXT,
  file_path TEXT,
  summary TEXT,
  date_received TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

-- CG9 (docs/CLINICAL_GRAPH_TRACK.md): the six reflection prompts Ting settled on
-- 2026-07-29. what_worked / what_to_adjust already covered "what worked" and
-- "what would I change next time"; outcome_verdict on visits covers "what did
-- not work". The three columns below close the rest. All optional, collapsed by
-- default, never model-prefilled (LL1 rule) — reflection is what turns recorded
-- data into clinical ability, so it has to be Ting's own words.
CREATE TABLE IF NOT EXISTS case_reflections (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  reflection_date TEXT,
  what_worked TEXT,
  what_to_adjust TEXT,
  questions_for_supervisor TEXT,
  learning_tags TEXT,
  -- What changed? — the episode-level delta, distinct from per-visit outcomes.
  what_changed TEXT,
  -- What surprised me? — episode-level counterpart of visits.reflection_note.
  what_surprised TEXT,
  -- What do I need to study? — every entry becomes a review-queue item (CG10 ③).
  what_to_study TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS visit_billing_links (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  billing_draft_id TEXT NOT NULL,
  coding_status TEXT DEFAULT 'not_started',
  coding_question TEXT,
  supervisor_or_billing_review TEXT,
  updated_at TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

-- ============================================================================
-- D17 (2026-08-10) — Clinical Data Capture V2 layers. Four tables, all landed
-- EMPTY before the D12 additive-only freeze (2026-09-01): 寧可表先建好空著,
-- 也不要凍結後才發現要改型. Nothing writes to them at commit time; the
-- localStorage contract (app.js normalizeCase/normalizeSoapNote) and
-- localstorage_sqlite_mapping.json name the shapes that will migrate here.
-- Design source: docs/CLINICAL_LAYERS_RECONCILIATION_2026-08-10.md §E.
-- ============================================================================

-- ONE coherent exposure timeline (D17 §5) for medications AND supplements.
-- The row is the longitudinal ledger entry — "this patient is/was on this
-- agent" — NOT a per-visit snapshot. Visit-level "changed since last visit"
-- updates the SAME row (status/change_since_last/last_confirmed_visit_id),
-- which is what lets baseline coffee-3-cups + Visit#4 "now 1 cup" reconstruct
-- a timeline instead of scattering into disconnected snapshots.
-- visit_western_medications (above) stays untouched as the legacy per-visit
-- shape; after the migration gate new visits write HERE. agent_id namespaces:
-- drug.* (D15) or supp.* (D17 §1 — NOT suppl.*); nullable because a
-- patient-reported "some herbal blend from Taiwan" has a name, not an id —
-- name_text is never optional in spirit even though SQL cannot say so for
-- rows that carry only an id.
CREATE TABLE IF NOT EXISTS case_agent_exposures (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  agent_type TEXT,               -- 'drug' | 'supplement'
  agent_id TEXT,                 -- drug.* | supp.* (nullable, see above)
  name_text TEXT,
  dose_text TEXT,
  frequency_text TEXT,
  route TEXT,
  -- D4 coarse dates: "YYYY", "YYYY-MM", "YYYY-MM-DD", or 'unknown'. Never a
  -- fabricated day.
  start_approx TEXT,
  stop_approx TEXT,
  status TEXT,                   -- 'current' | 'stopped' | 'prn' | 'unknown'
  indication_text TEXT,          -- reason/indication if known (V2 §8)
  adherence_note TEXT,
  info_source TEXT,              -- 'patient_reported' | 'records'
  first_noted_visit_id TEXT,
  last_confirmed_visit_id TEXT,
  change_since_last TEXT,        -- 'unchanged'|'started'|'stopped'|'dose_changed'|'frequency_changed'
  change_note TEXT,
  notes TEXT,
  created_at TEXT,
  updated_at TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

-- Environmental/toxic exposures (D17 §1, V2 §10) — SEPARATE from lifestyle:
-- an exposure happens TO the patient, a lifestyle factor is the patient's own
-- behavior; collapsing them loses exactly the occupational/environmental axis
-- an epidemiological question needs. Two independent columns, not one enum:
-- certainty (how sure are we it happened) × timing (is it still happening) are
-- orthogonal — a confirmed historical lead exposure and a suspected ongoing
-- mold exposure both need honest representation. Suspected NEVER silently
-- becomes confirmed (D17 §6) — that promotion is a hand edit with a source.
CREATE TABLE IF NOT EXISTS case_environmental_exposures (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  exposure_id TEXT,              -- exposure.* (nullable, name_text fallback)
  name_text TEXT,
  certainty TEXT,                -- 'suspected' | 'patient_reported' | 'confirmed'
  timing TEXT,                   -- 'ongoing' | 'historical' | 'unknown'
  start_approx TEXT,
  end_approx TEXT,
  context_text TEXT,             -- occupational / residential / event context
  first_noted_visit_id TEXT,
  last_confirmed_visit_id TEXT,
  change_since_last TEXT,        -- same vocabulary as case_agent_exposures
  notes TEXT,
  created_at TEXT,
  updated_at TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

-- Lifestyle factors (D17 §1, V2 §8–9) — per-VISIT observed behavior rows, so
-- the trajectory (sleep 5h → 5.5h → 6h → 7h, V2 §18) falls out of the rows
-- themselves; the "current" value is simply the latest visit's row, never an
-- overwrite. Quantitative when possible: value_number+unit for measurable
-- things (hours/night, cups/day), value_text/frequency_text for the rest.
-- NOT in visit_observations on purpose: a behavior is not a symptom, and
-- observation_type there enumerates clinical findings. factor_id is life.*
-- (hierarchical ids allowed: life.sleep.late_bedtime).
-- HARD RULE (D17 §6, V2 §9): rows here are OBSERVATIONS. No code path may
-- derive a pattern.* or tdis.* from them — raw seafood 4×/week must never
-- auto-create 脾陽虛. TCM interpretation is entered by the practitioner in
-- Assessment, nowhere else.
CREATE TABLE IF NOT EXISTS visit_lifestyle_factors (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  factor_id TEXT,                -- life.* (nullable, name_text fallback)
  name_text TEXT,
  value_number REAL,
  unit TEXT,
  value_text TEXT,
  frequency_text TEXT,
  change_since_last TEXT,        -- same vocabulary as case_agent_exposures
  notes TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

-- Adverse events / treatment tolerance (D17 §1, V2 §11). Linked to the visit
-- where the event was REPORTED (which may be the visit after the treatment
-- that caused it — onset_text carries that nuance). intervention_type is the
-- coarse axis that always exists; modality_id (modality.*) and
-- intervention_ref_id (a point/formula/herb id) sharpen it when known.
-- severity mild|moderate|severe mirrors the safety-flag tiering; resolution
-- has its own status so "bruise, resolved by next visit" and "dizziness,
-- ongoing" are both queryable — V2 §20's tolerance questions read exactly
-- these two columns.
-- D38 phase 1 (2026-11-30): Western exam findings recorded at a visit.
-- exam_id points at data/exams/clinical_exams.json (exam.*); name_text is the
-- fallback when the clinician typed an exam with no card. result:
--   NULL        = row added but no result recorded yet (app '')
--   'not_done'  = deliberately not performed (D4: these two never merge)
--   'positive' | 'negative' | 'equivocal'
-- side: NULL (not lateral / not recorded) | 'L' | 'R' | 'B'.
-- A positive result is a finding, never a diagnosis.
CREATE TABLE IF NOT EXISTS visit_exam_findings (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  exam_id TEXT,
  name_text TEXT,
  result TEXT,
  side TEXT,
  note TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

-- D38 phase 1 (2026-11-30): referral decision for one visit (0..1 row per
-- visit). status NULL = not decided yet (app '') — NOT "no referral needed";
-- 'not_now' is the explicit "decided not to refer now". basis_ids is a JSON
-- array of the exam.* / rfp.* ids that needed a decision when it was saved.
-- No row is written when status, reason and basis are all empty.
CREATE TABLE IF NOT EXISTS visit_referral_decisions (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  status TEXT,                   -- NULL | 'referred' | 'asked_preceptor' | 'not_now'
  reason_text TEXT,
  basis_ids TEXT,                -- JSON array
  decided_at TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

-- Phase B2 (2026-12-02): within-visit before / after treatment scores.
-- visit_outcomes holds ONE value per metric per visit ("what was measured at this
-- visit"); it cannot hold two time points of the same visit, so this is a separate
-- table rather than a change to visit_outcomes' meaning. metric_id points at
-- data/clinical_cases/outcome_metrics.json (e.g. metric.pain_score). NULL = not
-- measured; 0 is a measured zero (D4: never merged). Several rows per metric and visit
-- are normal (neck and knee pain): note says which. A row with neither score has a note.
CREATE TABLE IF NOT EXISTS visit_prepost_scores (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  metric_id TEXT NOT NULL,
  score_before REAL,
  score_after REAL,
  note TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

CREATE TABLE IF NOT EXISTS visit_adverse_events (
  id TEXT PRIMARY KEY,
  visit_id TEXT NOT NULL,
  event_id TEXT,                 -- adverse_event.* (nullable, name_text fallback)
  name_text TEXT,
  intervention_type TEXT,        -- 'acupuncture'|'cupping'|'moxa'|'herbs'|'formula'|'other'
  modality_id TEXT,              -- modality.* when known
  intervention_ref_id TEXT,      -- point/formula/herb id when known
  severity TEXT,                 -- 'mild' | 'moderate' | 'severe'
  onset_text TEXT,
  status TEXT,                   -- 'patient_reported' | 'observed'
  resolution_status TEXT,        -- 'resolved'|'resolving'|'ongoing'|'unknown'
  resolved_date TEXT,
  notes TEXT,
  FOREIGN KEY (visit_id) REFERENCES visits(id)
);

-- B-1 fix (docs/AUDIT_PHASE_B_2026-08-12.md) — the event half of the
-- snapshot+event model D17 §5 actually requires. The ledger rows above
-- (case_agent_exposures / case_environmental_exposures) are CURRENT-STATE
-- SNAPSHOTS and stay cheap for "Patient Now"; this table is the APPEND-ONLY
-- history that makes 200mg → 400mg → stopped reconstructable. Rules:
--   * Any write that changes a ledger row's state MUST append one event row
--     recording the NEW value(s). The app enforces this at write time; the
--     audit trail is only as good as that invariant, which is exactly what
--     Codex must re-verify before landing to main.
--   * Rows here are never updated or deleted — corrections are a new event
--     with note. (No UPDATE path may exist in app code.)
--   * certainty transitions (suspected → confirmed) land here as
--     certainty_changed events with a source note — the覆寫-without-trace
--     promotion channel H-1 identified is closed by this table.
--   * One table for both ledgers (parent_type discriminator) — the event
--     grammar is identical and two near-identical tables would drift.
CREATE TABLE IF NOT EXISTS case_exposure_events (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL,
  parent_type TEXT NOT NULL,     -- 'agent' | 'environmental'
  parent_id TEXT NOT NULL,       -- case_agent_exposures.id | case_environmental_exposures.id
  visit_id TEXT,                 -- visit where the change was reported (nullable: intake)
  event_type TEXT NOT NULL,      -- started|initial_recorded|stopped|dose_changed|
                                 -- frequency_changed|status_changed|certainty_changed|
                                 -- timing_changed|confirmed_unchanged
                                 -- initial_recorded (SOL Phase C item 2): patient was
                                 -- already on the agent when first learned of —
                                 -- "started" would falsify an onset we don't know.
                                 -- Post-D17 new rows MUST carry started|initial_recorded
                                 -- as their first event (store.createExposure enforces);
                                 -- legacy rows keep events=[] honestly — never backfilled.
  -- Post-event values — only the fields the event actually changed are set;
  -- the rest stay NULL (absence = "unchanged by this event", never "unknown").
  dose_text TEXT,
  frequency_text TEXT,
  status TEXT,
  certainty TEXT,
  timing TEXT,
  effective_approx TEXT,         -- D4 coarse date the change took effect, if known
  note TEXT,
  created_at TEXT,
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

-- 病人衛教契約 §4(docs/PATIENT_EDUCATION_CONTRACT.md,2026-12-22)。append-only 帳本:一列一次記錄,
-- 用 seq 保留原順序。state 不設 CHECK:不認得的值要留著讓人看到,判讀時一律算「不知道」。
CREATE TABLE IF NOT EXISTS case_clinical_states (
  case_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  state_key TEXT NOT NULL,
  state TEXT,
  as_of TEXT,
  visit_id TEXT,
  source TEXT,
  confirmed_by TEXT,
  reason TEXT,
  PRIMARY KEY (case_id, seq),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS case_thermal_sensation (
  case_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  site TEXT NOT NULL,
  state TEXT,                    -- intact | impaired | unknown;NULL = 沒填
  as_of TEXT,
  PRIMARY KEY (case_id, seq),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);

CREATE TABLE IF NOT EXISTS case_food_preferences (
  case_id TEXT NOT NULL,
  kind TEXT NOT NULL,            -- 'rule' | 'cuisine'
  value TEXT NOT NULL,
  PRIMARY KEY (case_id, kind, value),
  FOREIGN KEY (case_id) REFERENCES cases(id)
);
