# AcuTing OS — Architecture Decisions (one-way doors)

READ THIS BEFORE ANY WORK. These are the decisions that are expensive or
impossible to reverse once real clinical data accumulates. The window to
change them cheaply is NOW, while cases are disposable practice data — it
closes permanently when Ting starts seeing real patients (~graduation).

Format per decision: **what is locked · why · current state in repo ·
reconsider only if**. Status: `LOCKED` = agreed + true; `PROPOSED` =
recommended, awaiting Ting's ratification (do not execute a migration to
satisfy a PROPOSED item without her go-ahead).

Origin: external engineering review (2026-07) + Claude reconciliation, see
docs/EXTERNAL_REVIEW_2026-07.md. Agents that want to "clean up" or
"improve" any ID format, schema relation, or the storage split must stop
and re-read this file first — a tidy-looking refactor here is a full-DB
migration for Ting.

---

## D1 — IDs are opaque, immutable, decoupled from display  · LOCKED (principle)

- **What:** an entity id (`formula.xiao_yao_san`, `SP6`, a point code) is a
  permanent key. It NEVER changes once it exists. Renaming a concept =
  UPDATE its `name_zh` / `name_en` field, NEVER its id. Changing an id is a
  whole-database migration of every clinical relation that references it.
- **Why:** every SOAP note's junction rows point at these ids. Stable ids
  are the one thing the clinical layer cannot tolerate churning.
- **Current state:** standard points use international codes (SP6) — stable,
  fine. Formula/herb/condition/pattern ids are prefixed slugs — fine.
- **Reconsider only if:** never for existing ids. New id schemes apply to
  new entities only.

## D2 — Namespace the non-standard point families  · LOCKED (2026-07-13, Ting: "統一命名")

- **What:** every acupoint carries a stable, namespaced `id`, ADDED as a new
  field. The display `code` is NOT changed — approach A, so URLs, prefix
  matchers, and the UI keep working. Clinical foreign keys reference `id`.
- **The locked scheme (pure function of code):**
  - standard channel : `id === code` (SP6 — international code is stable)
  - extra point EX-* : `ex.hn3` (strip `EX-`, lowercase)
  - Master Tung : `tung.11.01` / `tung.DT.01` — these ALREADY existed;
    kept verbatim per D1 (277 points, untouched by the migration)
  - auricular : `ear.at4` / `ear.sm` (strip `EAR-`, lowercase)
- **Why the split code vs id:** the app uses `code` as id + display + URL
  key (`#point/AT4`) + regex prefix matchers. Renaming `code` would break
  all of that and needs frozen app.js edits. Adding a decoupled `id`
  (D1's own principle) gets the stable namespaced key with zero runtime risk.
- **How it was done:** `scripts/add-point-ids.js` (adds-only, respects
  pre-existing ids, asserts distinct code → distinct id). 681 points → 681
  unique ids, 0 collisions (the GB93 `AT4` and embedded `AT4` are the same
  point and correctly share `ear.at4`). `scripts/validate-point-ids.js`
  now enforces this every run — a bare non-standard id fails the build.
- **Reconsider only if:** never for existing ids. The `code` display values
  could still be cosmetically changed later (approach B) but that is a
  separate app.js task, not an id change.

## D3 — Formula/herb homonym disambiguation rule  · LOCKED (2026-07-13, Ting delegated)

- **What:** how same-name-different-source entities are distinguished.
- **Rule:**
  - Base id = `formula.<pinyin_slug>` / `herb.<pinyin_slug>` (lowercase,
    underscores). No qualifier when the name has no homonym.
  - Homonyms (distinct entities sharing a `name_zh`) are disambiguated by
    classical SOURCE with a DOUBLE-underscore qualifier:
    `formula.wen_jing_tang__jinkui` vs `formula.wen_jing_tang__furen`.
  - The source token comes from a controlled abbreviation list (seed;
    extend the list, never invent ad hoc):
    `jinkui` 金匱要略 · `shanghan` 傷寒論 · `furen` 婦人大全良方 ·
    `heji` 太平惠民和劑局方 · `jingyue` 景岳全書 · `piwei` 脾胃論 ·
    `waike` 外科正宗 · `wenbing` 溫病條辨.
- **D1 interaction:** never re-id an existing entity. If a base id is
  already taken unqualified and a homonym later appears, the NEWCOMER takes
  `__<source>`; the existing id is grandfathered. For names with well-known
  homonyms (溫經湯, 理中丸/湯 families, …) qualify BOTH from the first entry
  so neither is privileged — decide at entry time, not retroactively.
- **Enforcement:** `scripts/validate-naming.js` fails the build if two
  records share a `name_zh` without both being `__`-qualified, or if a
  `__` token is not in the source list. Passes trivially today (0 homonyms
  in the 115 formulas / 202 herbs) — it exists to catch the FIRST collision
  the day C2/H content fills introduce it.
- **Reconsider only if:** the source-abbreviation list may grow; the `__`
  convention itself is LOCKED.

## D4 — De-identification is a habit, not just a schema  · LOCKED

- **What:** `patient_code` format is `P-YYYY-NNN` and carries NO patient
  information (no birthday, no initials encoded in it — that is
  re-identification). Dates stored as year or year-month only, never full
  DOB. AND: free-text fields (chief complaint, HPI, notes) must never
  contain names, employers, schools, or identifying detail — this is the
  real leak vector and it is a discipline built during the practice years.
- **Why:** clean structured fields are worthless if the free text names "the
  teacher at XX Elementary". The 3-year practice window is where this
  becomes muscle memory before it protects a real patient.
- **Current state:** schema.sql + templates use `P-2026-001` ✓;
  `birth_year` only ✓. Free-text discipline is a habit, not enforceable in
  code — the SOAP UI may show a subtle reminder (CS-track), nothing more.
- **Coarsen, never falsify** (added 2026-07-29 — Ting asked whether to record
  sex reversed and age minus ten). **No.** De-identification means removing
  or blurring identifiers, never writing a false clinical fact:
  - Sex and age are **clinically load-bearing**. Sex flips whole reasoning
    branches (月經/孕產/更年期 vs 前列腺); age sets 腎氣 stage, dosing, and
    red-flag weight (new-onset back pain at 65 ≠ at 55; postmenopausal
    bleeding is a red flag only if she is postmenopausal). Falsified, the
    three-year dataset teaches Ting the wrong patterns — it destroys exactly
    the asset the sequencing section says cannot be back-filled.
  - It buys no privacy she needs. Sex + an age band identify nobody. What
    identifies is name, full DOB, address, employer, school, MRN, and
    identifying free text — all already handled above, and real cases live
    in gitignored dirs / the future `.db` (D7), never in git.
  - A remembered transform is itself a hazard: one forgotten reversal and the
    dataset is silently half-reversed, which is worse than either choice.
  - **If more protection is wanted, coarsen:** age band (35–39) or keep the
    existing `birth_year`-only field; keep sex accurate; stay strict on free
    text; and avoid recording rare identifying combinations in prose.
- **Reconsider only if:** never. This is a HIPAA-posture door.

## D5 — Schema cardinality: choose MANY when in doubt  · LOCKED (principle)

- **What:** relationships default to many-to-many via junction tables.
  Locked cardinalities: one visit → many patterns (with `is_primary`), one
  case → many western conditions, one visit → many formulas, one visit →
  many outcome rows (metric/value/unit, structured, never a free-text blob).
- **Why:** collapsing many→one later is free; expanding one→many later is a
  migration. A visit with co-existing 肝鬱脾虛 + 腎陰虛 must be first-class.
- **Current state:** `data/clinical_cases/schema.sql` already uses junction
  tables + `PRAGMA foreign_keys=ON`. Fold in a structured `outcomes` table
  and `visit_patterns.is_primary` (CS3).
- **Reconsider only if:** never downgrade an existing many-to-many.

## D6 — Knowledge records are never hard-deleted  · LOCKED (2026-07-13)

- **What:** a knowledge entity that has ever existed is retired via
  `review_status="deprecated"`, never removed. Clinical notes reference
  these ids forever.
- **Why:** three years out, an agent "cleaning up" an old auricular point
  silently breaks a real SOAP note's foreign key.
- **Done:**
  - Status backfilled: every point now has a `review_status`
    (`scripts/backfill-point-status.js`, adds-only floor "draft" — the 235
    unlabeled 361 records + 29 auricular; GB93 `source_checked` and Tung
    `index_only` were left untouched).
  - A point id ledger `data/acupoints/point_id_manifest.json` (681 ids)
    records every id that has ever existed; regenerated deliberately via
    `scripts/update-point-manifest.js --write`.
  - `scripts/validate-point-ids.js` now FAILS the build if a manifest id has
    vanished from the data (hard delete) or a new id is unlisted. Verified
    by injecting a phantom id → validator failed as intended. Pairs with the
    D7 rebuild pre-flight when the clinical store lands.
- **How to retire a point:** set `review_status="deprecated"` (it stays in
  the data and the manifest, still counts). To genuinely add a new permanent
  point: add it, then run `update-point-manifest.js --write` to ratify.
- **Reconsider only if:** never allow silent hard-delete.

## D7 — Storage split: JSON knowledge (git) + SQLite clinical (gitignored)  · LOCKED

- **What:** the knowledge layer stays JSON-as-source-of-truth in git
  (diffable, reviewable, exportable, public-safe). The clinical layer lives
  in a SQLite `.db` that is NEVER committed. A build step loads the JSON
  knowledge into derived, gitignored tables inside the same `.db` so the
  clinical foreign keys have real targets.
- **Why:** the two layers have opposite natures — knowledge is low-write /
  diff-is-the-value / public; clinical is high-write / needs transactions /
  never public. One store would cripple one layer. (A binary `.db` for
  knowledge would also defeat the "knowledge goes in git" rule.)
- **Guard rails:** `ON DELETE RESTRICT` on clinical→knowledge FKs (never
  CASCADE-delete clinical rows); a rebuild pre-flight that ABORTS and
  reports if any id a clinical row references is missing from the new JSON.
- **Current state:** knowledge = JSON + validators ✓ (this is already the
  architecture). schema.sql = the clinical target ✓. The derived-tables
  build bridge is not built yet (H2 storage upgrade).
- **Reconsider only if:** never merge the two layers into one store.

## D8 — Specialty is a cross-cutting `domain` TAG, never a container  · LOCKED (2026-07-15)

- **What:** a specialty / practice area (internal, gyn_fertility, sports,
  cosmetic, pain, …) is a multi-select `domain: []` tag on ONE canonical
  record — never a per-specialty section/store/duplicate. ST36 is one record
  tagged `["internal","sports","cosmetic"]`, not three copies.
- **Why:** per-specialty rooms duplicate shared records; the copies drift and
  contradict within a year and the validator can't keep them consistent.
  Learning a new specialty = adding one value to the `domain` vocabulary.
- **Current state:** no `domain` field yet. Introduce a controlled `domain`
  vocabulary file + add `domain: []` additively to knowledge records.
- **Reconsider only if:** never build a per-specialty container. Deciding
  this now is one second; retrofitting after per-specialty rooms exist is a
  full-DB merge. Source: docs/SPECIALTY_EDUCATION_TRACK.md (owner-endorsed).

## D9 — Clinical usage stats: runtime by default; a snapshot may be committed, but NEVER as a field inside a canonical knowledge record  · LOCKED (2026-07-29, Ting)

- **What:** the case↔knowledge reverse index ("SP6 — used in 18 cases / 42
  visits / most common patterns…") is computed at render time from the
  clinical store. Persisting a snapshot **is allowed** — Ting's call: these
  are counts and approximations, they name nobody, and she records no names.
  The snapshot goes in its own dated derived file
  (`data/audits/clinical_usage_snapshot.json`, alongside
  `missing_report.json`). What is **never** allowed is writing the aggregate
  as a field *inside* a canonical knowledge record
  (`used_in_cases` in `data/acupoints/361.json`, `case_count` on a herb, …).
- **Why not inside the canonical record** (this is an engineering reason, not
  a privacy one):
  1. **It goes stale silently.** The number is wrong the moment the next
     visit is recorded. A card reading "18 cases" when it is 25 is exactly
     the fake-number failure AGENTS.md calls 最重罪. A dated snapshot file
     cannot lie the same way — it says "as of 2026-07-29".
  2. **It dirties canonical knowledge on every clinic day.** The knowledge
     layer's value is that its diffs mean something (D7). Aggregates
     recomputed weekly would bury real content diffs in churn.
- **Privacy (corrected 2026-07-29 — the original draft of this decision
  overstated it):** the aggregates are **not** identifying, and D4 still
  holds where it matters (at entry: no names in free text, `P-YYYY-NNN`,
  year-only dates). The residual risk is narrow and belongs to the FUTURE
  PUBLIC export only (NORTH_STAR H3): a small-n cell on a public page
  ("used in 1 case" + a condition) can re-identify. **Rule:** the public
  export suppresses cells with n < 5; the private app shows every n, and
  always displays the n itself.
- **Current state:** no reverse index and no snapshot file exist yet. Panel
  spec + snapshot shape live in `docs/CLINICAL_GRAPH_TRACK.md` (CG4/CG5).
  Same shape applies to the clinical-layer search index (CG13): built at
  runtime, never inside a knowledge record.
- **Also settled by the same review (not a new door, a naming clarification):**
  the Patient → Episode → Visit shape Ting wants is ALREADY
  `patients → cases → visits` in `schema.sql`. "Episode" = an existing `case`
  row. Do NOT add an `episodes` table or rename `cases` — that is a D1/D5
  full-DB migration that buys no new capability.
- **Reconsider only if:** never write clinical aggregates into git. If runtime
  computation ever gets slow, the cache goes in the clinical (gitignored)
  store, never in `data/`.

## D10 — One pattern namespace: `pattern.<english_slug>`  · LOCKED (2026-08-05, before the conditions/patterns fill sprint)

- **What:** every TCM pattern id is `pattern.<english_slug>` — lowercase, ASCII,
  underscores. `data/pathology/pattern_registry.json` is the ID authority: a
  pattern id must be registered there before anything may reference it.
  `pattern_library.json` is the content layer keyed by the same id.
  `data/config/tcm_pattern_canon.json` is **demoted to import staging** — it is
  not canon despite the filename.
- **The problem this closes (measured 2026-08-05):** the same clinical concept
  exists three times in three shapes.
  - `pattern_registry.json` — 61 ids, `pattern.blood_stasis`
  - `pattern_library.json` — 50 ids, same namespace (48 overlap with registry)
  - `tcm_pattern_canon.json` — 140 records / 134 unique ids, **`pat.氣血不和`**
    (Chinese characters in the id, different prefix) — **0 overlap with the
    registry namespace.** Two independent universes.
  - and on the 150 condition records: `related_patterns` (445 links, 48 unique,
    **all resolve**) coexists with `tcm_patterns` (728 **inline blobs**, no ids,
    **none resolve** — raw scrape, not relations).
- **Why now and not later:** the conditions/patterns fill sprint is starting.
  Filling 150 conditions' pattern links across two namespaces means every link
  is a coin flip; reconciling afterwards is a full-DB migration touching every
  condition record. **One day now, one month later.**
- **The rules:**
  1. `pattern.<english_slug>` is the only namespace. No new `pat.*` records.
  2. Chinese characters never go in an id — this repo has a documented mojibake
     history (`docs/ENCODING_TRIAGE.md`); a Chinese id is a future encoding bug.
  3. Existing `pat.*` records are **not deleted and not re-id'd** (D1/D6). They
     get an alias map: `data/config/pattern_alias_map.json`
     (`pat.氣滯血瘀 → pattern.qi_stagnation_blood_stasis`).
  4. `tcm_patterns` inline blobs stay as provenance (§0 只加深不刪除) but are
     **never** used for navigation. Navigation reads `related_patterns` only.
     Lifting a blob into a registered pattern is the actual fill work; the
     condition validator's N1 note counts what is left.
  5. `方證` (桂枝湯證, 25 records in the canon file) is **not** the same entity
     as `證候` (肝氣鬱結, 115 records). Formula-patterns belong to the formula
     layer, not the pattern registry.
- **Enforcement:** `scripts/validate-condition-standard.js` C6 fails when a
  `related_patterns` id does not resolve in registry ∪ library.
- **Reconsider only if:** never re-id an existing pattern. The alias map may
  grow; the namespace is LOCKED.

## D11 — Four canonical diagnostic namespaces; the namespace IS the entity type  · LOCKED (2026-08-06, Ting asked "是四套 ID 嗎?")

- **What:** diagnosis-side knowledge has exactly **four** canonical namespaces.
  An entity's namespace *is* its type — no record carries a type field that can
  disagree with its own id.

  | Namespace | 中文 | What it is | Today |
  |---|---|---|---|
  | `cond.*` | 西醫病名 | Biomedical condition — has diagnostic criteria, labs/imaging, an ICD position | **150** ✅ |
  | `tdis.*` | 中醫病名 | TCM disease — a classical illness name defined by a symptom cluster (感冒·咳嗽·喘證·胃痛) | **75** ✅ |
  | `pattern.*` | 證型 | Syndrome differentiation conclusion — a snapshot of the pathomechanism (肝陽上亢) | **69 registry (10 taxonomy + 59 clinical) / 62 library raw (59 active + 3 deprecated); active reconciliation 59/59** ✅ |
  | `sym.*` | 症狀/體徵 | Symptom or sign — a single observation (頭痛·口苦·惡寒) | **0 records; vocabulary + template + validator built 2026-08-06** |

- **Ting's framing was right with one correction.** She proposed
  "condition = 西醫病名, pattern = 中醫". `cond.*` = 西醫病名 is correct. But
  **`pattern` is not 中醫病名** — 中醫病名 is `tdis.*`, which already exists
  with 75 records and `classical_source_hint` (中醫內科學·肺系 …), and the 150
  conditions already link to it via `related_eastern_diseases` (70 unique ids).
- **Why 病名 and 證型 must never share a namespace:** 辨證論治 is built on
  一病多證 / 同證異病. 頭痛 has 肝陽上亢 / 血虛 / 痰濕 under it; 肝陽上亢 appears
  under 頭痛 / 眩暈 / 高血壓 / 耳鳴. Collapsing them destroys that many-to-many
  structure — and that structure *is* the diagnostic logic. This is the same
  error as `Migraine = 肝陽上亢`, one level up.
- **Symptoms are ONE namespace, not two.** 頭痛 and "headache" are one
  observation in two languages, unlike 病名 (where the TCM and biomedical
  entities are genuinely different concepts) and unlike 證型 (which has no
  biomedical counterpart at all). Splitting `sym.*` by tradition would double
  every mapping for no gain. TCM-specific observations (口苦, 舌淡, 脈弦) are
  carried by a `tradition: biomedical | tcm | both` **tag**, not a second id space.
- **Cross-namespace homonyms are two entities** (D3's rule, one level up). Three
  Chinese names exist in both `cond.*` and `tdis.*` today — 月經過多, 月經過少,
  痔瘡. Each keeps its own id in its own namespace and they are linked, never
  merged. Same string ≠ same entity.
- **Import layers are NOT namespaces.** `cloudtcm.disease_entry.*` (190),
  `cloudtcm.disease_category.*` (14), and anything else harvested are
  **provenance handles**. They may never appear in a relation field
  (`related_patterns`, `related_eastern_diseases`, `differential_patterns`, …).
  Their value is surfaced *on* the canonical card:
  - the exact page URL → into `sources` (never deleted — it is the link Ting
    wants kept),
  - `image_url` → a `cloudtcm_ref` block on the card. **190/190 CloudTCM
    entries carry an image**, which is the concrete visualisation Ting values.
  - Ting's instruction, verbatim: 「可以整合入那個四套 不用單獨自己雲端中醫一套
    只是雲端中醫有的 可以寫入訊息跟 link」.
- **Consequence for the condition validator:** `entity_type` is derived from the
  namespace and validated for agreement (`cond.*` → `biomedical_condition`,
  `tdis.*` → `tcm_disease`), never chosen freely. A `cond.*` record labelled
  `tcm_disease` would create a second home for TCM diseases and is a defect.
- **Reconsider only if:** never merge two of the four. `sym.*` may be built when
  a real consumer needs it (the symptom→pattern search); until then its absence
  is honest, not a gap to paper over.

## D12 — Clinical-layer stability contract: additive-only from 2026-09-01  · LOCKED (2026-08-06, Ting delegated the call to Claude: 「你決定吧」)

- **What:** from 9/01, `data/clinical_cases/schema.sql`, the case localStorage
  format (`acuting-clinical-cases-v1`), and the export-file format are
  **additive-only**: fields may be added, never renamed, retyped, or removed.
  A breaking change requires a migration script exercised on test data first.
- **Why:** Ting starts at the clinic 9/05. From that day the localStorage holds
  real (de-identified) cases — the asset the sequencing section calls the one
  thing that cannot be back-filled. A renamed field is silent data loss. The
  UI freeze (ROADMAP 9/01) protects the shell; this protects the data. Both.
- **Scope note:** the knowledge layer is NOT frozen — content sprints continue
  through September untouched. Only the case-data contract freezes.
- **Reconsider only if:** the H2 localStorage→SQLite migration — which is
  itself the planned, scripted exception this rule demands.

## D13 — Every graph edge is stored on one side and derived on the other  · LOCKED (2026-08-06, Ting: 「雙向連接…最好在目前還算草創的時候就設定好」)

- **What:** a bidirectional link is ONE stored edge plus a derived reverse —
  never two hand-maintained fields. `data/config/relation_registry.json` is the
  authority: it names every edge field, which side stores it, and how the
  reverse is derived. CG4's reverse index, the future graph UI, and validators
  enumerate edges from that file. A link field that is not registered there is
  invisible to the graph — adding an edge = template + registry + validator.
- **Why now (Ting's own reasoning):** both templates already carried both sides
  (`cond.related_patterns` AND `pattern.related_conditions`). The moment agents
  fill both, the two sides disagree within a batch and no validator can say
  which is right. On 2026-08-06 exactly 0/50 patterns had `related_conditions`
  filled — retiring the hand-filled reverse cost nothing. A month into the fill
  sprint it would have been a reconciliation project.
- **Direction rules:**
  - knowledge → knowledge: reverse derived at BUILD time
    (`pattern_registry.used_by_conditions` is the existing example).
  - clinical → knowledge: reverse derived at RUNTIME only (D9). Never persisted
    into knowledge records.
  - symmetric edges (差異鑑別, comparison membership): stored once where
    authored, rendered on both — never hand-mirrored.
- **Reconsider only if:** never hand-maintain both sides. New derived fields may
  be added freely; they are build artifacts, not authored content.

## D14 — Every namespace is built the same four ways  · LOCKED (2026-08-06, Ting: 「那四套也可以依照這樣建構」)

- **What:** each of the four diagnostic namespaces (D11) — and any namespace
  added later — is complete only when it has all four of:

  | # | Part | Answers | Enforced by |
  |---|---|---|---|
  | 1 | **Controlled vocabulary** | how are these records classified? | the validator rejects an unlisted value |
  | 2 | **Card template** | what fields exist, what do they mean? | it IS the approved-field list |
  | 3 | **Standard validator** | which records fall short, by which code? | `--worklist` + CI ratchet |
  | 4 | **Import/staging layer** | what exists in the world that we lack? | source-tiered, never canon |

- **Why the four are inseparable:** each one fails without the others. A
  vocabulary nobody validates becomes free text — `tdis_registry` spelled one
  taxonomy 22 ways. A template with no validator is advisory, and advisory
  rules produced 202 herbs sharing 26 sentences. A validator with no template
  has no authority to point at. And an import layer with no staging discipline
  becomes 535 empty records (the 知源 index, had it been imported as canon).
- **The import layer's job is a gap map, not content.** It is source-tiered,
  its translations stay `*_draft`, and it may never appear in a relation field
  (D11). Records are born when someone fills them from a real source.
- **Build order matters:** vocabulary → template → validator → *then* content.
  Every incident in `PROJECT_LOG` traces to content arriving before its
  yardstick.
- **Status 2026-08-06:**
  - `cond.*` ✅ all four
  - `pattern.*` ✅ all four (`pattern_family_vocabulary.json` closed the gap)
  - `tdis.*` ✅ all four (`TDIS_CARD_TEMPLATE.md` + `validate-tdis-standard.js`
    shipped; `classical_source_hint` split into `taxonomy_id` +
    `classical_source`, 61/75 auto-assigned, 14 left for a human pass)
  - `sym.*` ✅ all four (2026-08-06). The consumer D11 was waiting for arrived:
    CloudTCM's 129 symptom entries had source pages and diagrams and nowhere to
    live. Vocabulary, template and validator now exist; records are still 0 —
    correctly built and honestly empty.
- **All four ratchet layers are now in CI**: conditions 577 · patterns 250 ·
  tdis 103 · naming 1.
- **Reconsider only if:** never fill a namespace that is missing part 1, 2 or 3.

## D16 — Three duplicate-import Pattern ids retired (deprecated, not deleted) into their canonical counterparts  · LOCKED (2026-08-08, Ting + ChatGPT canonical review, during the Pattern V1 completion project)

- **What:** three `pattern.*` library records, all created 2026-08-02 by
  condition-specific batch scripts (`scripts/build_next_batch_patterns.js`,
  `scripts/build_hypertension_patterns.js`) before `pattern_registry.json`
  existed as the id authority (D10), were found to duplicate an
  already-registered canonical pattern under the same Chinese name:

  | Retired id (deprecated, kept in file) | Canonical id (kept) | Shared name |
  |---|---|---|
  | `pattern.insomnia_heart_kidney_disharmony` | `pattern.heart_kidney_not_communicating` | 心腎不交 |
  | `pattern.liver_fire_flaring` | `pattern.liver_fire` | 肝火上炎 |
  | `pattern.liver_wind_stirring` | `pattern.liver_wind` | 肝風內動 |

  These were never registered in `pattern_registry.json` and had zero
  downstream references anywhere in the repo (alias map, relation registry,
  comparisons, condition shortlist, entity registry — confirmed by exhaustive
  grep before this decision). The registered counterparts each have 2–10 real
  condition links and, for two of the three, an alias-map entry.
- **Why not just delete them:** D6 (`docs/AI_CONSTITUTION.md`) — no hard
  delete, ever. `review_status: "deprecated"` is the existing mechanism, so
  it is reused here rather than inventing a new one. Each retired record
  carries a new `deprecated_note_zh` (added to `docs/PATTERN_CARD_TEMPLATE.md`
  §4.1 and the validator's `APPROVED` set as part of this decision) naming the
  canonical replacement and this decision.
- **`pattern.liver_wind_stirring` nuance (the one genuinely closer call):**
  its `related_biomedical_condition_ids` pointed at stroke/TIA/hypertensive
  crisis while `pattern.liver_wind`'s registered usage is Parkinson's/tremor —
  different biomedical contexts. Decision: biomedical condition context does
  not define TCM Pattern identity (both are 肝風內動 by name and mechanism);
  the acute/stroke-context material is preserved as evidence on the canonical
  record, not as grounds for a separate id. Future ontology work may split
  Liver Wind by etiology (肝陽化風 / 熱極生風 / 血虛生風 / 陰虛風動), but
  `liver_wind_stirring`'s own canonical name (肝風內動) was not specific
  enough to serve as one of those subtypes.
- **What was migrated (additive only, canonical content never overwritten):**
  aliases, pinyin, unique supporting signs, unique points, unique sources,
  `related_tcm_disease_ids`/`related_biomedical_condition_ids`, `tag_ids`, and
  an `exam_pearls_zh` note — onto the canonical record. One broken formula
  reference was corrected during merge (`formula.huang_lian_a_jiao_tang` does
  not exist; it is the same formula as the existing `formula.huang_lian_e_jiao_tang`,
  an 阿膠 romanization variant — the corrected id was merged forward). One
  formula candidate, 交泰丸 (Jiao Tai Wan), does not exist in
  `data/herbs/formulas.json` and was **not** added as a fabricated id — it is
  named in the canonical record's `exam_pearls_zh` as an unresolved candidate
  for whoever registers that formula next.
- **What did NOT change:** no id was renamed, merged, or hard-deleted; no
  alias-map entries were added (`data/config/pattern_alias_map.json` is
  machine-generated by `scripts/build-pattern-alias-map.js` and its documented
  policy scope is `pat.<中文>` legacy ids specifically — this decision uses
  `review_status`/`deprecated_note_zh` instead of stretching that file's scope
  or hand-editing a generated artifact). The "internal note, not a clinical
  distinction" `differential_patterns` entries that the Pattern V1 workstream
  had added to flag these three pairs for review were removed from both sides
  of each pair — they are resolved, not open questions, as of this decision.
- **Frozen Pattern V1 count baseline (verified 2026-08-08):**
  - Registry = **69**: 10 taxonomy/category + 59 clinical Patterns.
  - Library = **62 raw**: 59 active + 3 `deprecated` historical records.
  - Active clinical registry ↔ active library reconciliation = **59/59**.
  - The raw library count intentionally includes the three deprecated records
    because D6 forbids removing historical array entries.
- **Reconsider only if:** a future source directly contradicts treating any
  of these three as the same Pattern as its canonical counterpart — in which
  case un-deprecate and re-differentiate, do not re-delete evidence.

## D15 — `drug.*` is the medication namespace; the 12 `med.*` records are migrated into it now  · LOCKED (2026-08-06, before pharmacology content starts)

- **What:** the pharmacology layer's ingredient-level namespace is
  `drug.<generic_slug>` (`docs/PHARM_CARD_TEMPLATE.md` L4). The 12 existing
  `med.*` records in `data/medications/western_medications.json` are **not** a
  second namespace — they are re-issued as `drug.*` and `med.*` is retired via
  an alias map, exactly as `pat.*` was under D10.
- **Why this had to be decided today:** the pharmacology template landed
  (77327f8) proposing `drug.*` while `med.*` already existed and was already
  referenced. Two namespaces for one concept is precisely the defect D10 spent
  a day undoing for patterns — and the window to fix it costs nothing right
  now for a measured reason:

  | Referencing surface | `med.*` refs | Cost to migrate |
  |---|---|---|
  | `data/clinical_cases/fertility_workflow_seed.json` | 12 | seed/template file, no real cases |
  | `data/clinical_cases/sample_deidentified_case.json` | 1 | sample record |
  | `cond.*` `medication_links` | **0/150** | none |
  | real clinical cases | **0** — clinic starts 2026-09-05 | none |

  **Total: 13 references, all in template/sample files, none in a real case.**
  After 9/5 every migration touches Ting's actual patient records.
- **The rules:**
  1. `drug.<generic_slug>` — ingredient level, ASCII, one card per generic
     (D1: never re-id once issued).
  2. `med.*` ids are **not deleted** (D6). `data/config/medication_alias_map.json`
     maps `med.letrozole → drug.letrozole`; the clinical layer resolves through
     it so any record written before the migration keeps working.
  3. `data/medications/western_medications.json` becomes an **import/staging
     file** for the pharmacology layer, not canon — its 12 records have
     `major_contraindications` and `common_adverse_effects` empty 12/12, so
     they are a name list, not cards.
  4. `drugclass.*` and `drugtarget.*` follow the same ASCII rule.
- **Ownership** (the other open question in that commit): `data/pharmacology/**`
  belongs to the pharmacology line, added to `AI_CONSTITUTION.md` §A. It is a
  separate path from `data/medications/**` (staging) and from every other
  line's directory, so it can run in parallel without a merge surface.
- **Reconsider only if:** never. A second medication namespace after 9/5 is a
  migration of real clinical records.

## D17 — Clinical Data Capture V2 namespaces and model rules  · LOCKED (2026-08-10, Ting, final low-token checkpoint)

Context: `docs/CLINICAL_DATA_CAPTURE_V2_DIRECTION_2026-08-10.md` (direction) and
`docs/CLINICAL_LAYERS_RECONCILIATION_2026-08-10.md` (repo reconciliation).

1. **New canonical namespaces** — exactly `supp.*` (supplements — **NOT `suppl.*`**,
   overriding the V2 direction doc's §6 spelling), `life.*` (lifestyle factors),
   `exposure.*` (environmental/toxic exposures), `adverse_event.*`, `modality.*`.
   Examples: `supp.vitamin_d3`, `supp.coq10`, `supp.magnesium`, `supp.creatine`.
   No variants (`suppl.*`, `supplement.*`, `ae.*`) — the namespace IS the type (D11).
2. **Medications** — reconfirms D15: new identities are `drug.*`; `med.*` records are
   NEVER destructively deleted — legacy/migration aliases toward `drug.*` via
   `medication_alias_map.json`. Migration gate: after it, new real Clinical Visits
   must not create new `med.*` references.
3. **`sym.*` and `metric.*` are NOT competing namespaces.** `sym.*` = symptom/clinical
   finding; `metric.*` = measurement instrument or tracked value.
   (sym.headache ↔ metric.pain_score; sym.insomnia ↔ metric.sleep_quality +
   metric.sleep_duration_hours.) Visit observations must let a symptom/finding
   optionally link to one or more measurements. Never collapse one into the other.
   This resolves the sym_id fork flagged in `data/clinical_cases/schema.sql`.
4. **Visit TCM pattern roles** — MVP supports `primary` | `secondary`; schema stays
   future-compatible with `root` | `branch` (reserved, not blocked). Visit pattern
   records eventually support `confidence`.
5. **One coherent exposure timeline** — Patient/Case baseline exposure and Visit-level
   changes belong to ONE longitudinal model that can reconstruct the timeline
   (baseline coffee 3 cups/day + Visit #4 "changed to 1 cup/day"). Applies to
   `drug.*`, `supp.*`, `life.*`, `exposure.*`. Never two disconnected systems.
6. **Observation ≠ interpretation** — lifestyle/exposure data is observed behavior;
   it never auto-converts into a TCM diagnosis or pattern, and suspected exposure
   never becomes confirmed poisoning. Pattern conclusions are entered only by the
   practitioner at Case/Visit level.
- **Reconsider only if:** never merge the namespaces or auto-diagnose; naming spelling
  is final once the first `supp.*` record is issued (D1).
## D19 — TCM Pattern V1 frozen  · LOCKED (2026-08-08, Ting approved after the ChatGPT canonical review)

> 編號註記(2026-08-12 整合時):本決定原記為 D17,與同編號的
> 「D17 Clinical Data Capture V2 namespaces」(2026-08-10)撞號 —— 後者已被
> 四份文件以 D17 §5/§6 引用,故保留其編號,本決定改列 D19。決定內容未更動。
> 舊引用「D17 TCM Pattern V1 frozen」= 現 D19。

- **What:** the `pattern.*` namespace's V1 completion pass (per
  `docs/PATTERN_CARD_TEMPLATE.md`, run against every canonical Pattern) is
  done. Frozen state, verified programmatically at freeze time:

  | | Count |
  |---|---|
  | Registry total (`pattern_registry.json`) | 69 |
  | — taxonomy/category nodes (`level:"category"`) | 10 |
  | — canonical clinical ids (`level:"pattern"`) | 59 |
  | Library total (`pattern_library.json`, raw) | 62 |
  | — active canonical Pattern cards | 59 |
  | — deprecated historical import records (D16) | 3 |
  | Active library ids resolving exactly once to a registry clinical id | 59/59 |
  | Active library − registry clinical | 0 |
  | Registry clinical − active library | 0 |

  `validate-pattern-standard`: 62/62 records clean, 0 blocking defects.
  `validate-pattern-registry`: PASS. `validate-content-junk`: PASS.
  `check-validation-ratchet`: PASS, no regressions (patterns 220 → 0 over the
  V1 project).
- **Canonical completion baseline commit:** `c8a5ea7` — "Pattern V1: build the
  3 final canonical cards -- stomach_fire, wind_cold, wind_heat -- 59/59
  active identity reconciled." Anyone auditing "what did V1 actually ship"
  diffs against this commit.
- **What "frozen" means going forward:**
  1. New Pattern work is **V2 expansion**, not a silent V1 edit. A new
     `pattern.*` id, a reclassification of an existing one, or a schema
     change to `docs/PATTERN_CARD_TEMPLATE.md` all count as V2 and should say
     so in the commit message — they do not retroactively change what V1 was.
  2. No canonical V1 id is renamed, merged, redirected, or deleted without an
     explicit migration decision recorded here (same standard as D1/D6/D10).
  3. The 3 deprecated records from D16 (`pattern.insomnia_heart_kidney_disharmony`,
     `pattern.liver_fire_flaring`, `pattern.liver_wind_stirring`) stay
     `review_status: "deprecated"` in `pattern_library.json` — not deleted,
     not un-deprecated without a new decision.
  4. The 10 records still missing `differential_patterns` (`N1`, non-blocking)
     are a known, accepted V1 gap — fill them only when a real source
     supports a real distinguishing comparison, never by inventing one to
     close the count.
  5. The duplicated `cmp.insomnia_patterns` block in `data/knowledge/comparisons.json`
     (flagged during the D16 reference audit) is explicitly **out of scope**
     of this freeze — a separate, unapproved cleanup item.
- **Reconsider only if:** a future canonical review finds a genuine identity
  defect in the frozen 59 (a real duplicate, a real classification error) —
  fix via a dated decision here, the same process D16 used, not a silent edit.

---

## Sequencing (from the review) — do the painful things NOW

- **Now (painful-to-change):** ratify D2/D3 and, if namespacing, migrate
  while data is disposable; backfill D6 status + validator; keep D4/D5/D7
  discipline. Run the whole pipeline end-to-end on practice cases:
  record → store → relate → query "SP6 results in phlegm-damp cases".
- **The single most-regretted-if-skipped item:** from now, record EVERY
  practice case through the real schema + real flow. 3 years × weekly cases
  = hundreds of consistent, queryable pattern-diagnosis records by
  graduation — a dataset (and a record of Ting's own diagnostic evolution)
  that cannot be back-filled later.
- **One semester before clinic:** localStorage → SQLite migration (deadline
  is the vacation BEFORE clinic, not day-one of clinic); Tauri packaging;
  daily backup rotation.
- **After clinic starts (add-on):** billing/CPT/ICD layer, timeline charts,
  any public-content ideas.

## Highest-ROI UX (do first, does not touch storage/schema/freezes)

Autocomplete comboboxes for point/formula selection so an internal id is
NEVER hand-typed (type 逍遙 / xiaoyao / XYS → pick → store
`xiao_yao_san`). This is frequency × pain maxed out, it turns referential
integrity from "caught after the fact" into physically-impossible-to-break,
and it is what makes recording every practice case low-friction enough to
actually sustain for three years. Then: "copy from last visit" pre-fill.

## D18 — SQLite 時程正式修訂 · LOCKED(Ting 裁定接受,2026-08-11)

**背景**:上方「One semester before clinic」段將 localStorage→SQLite 遷移
deadline 訂在開診前假期。實際 2026-08 的工程順序是:C2b Patient 遷移鏈
(8 輪審計)+ 可逆 export/import + 每日備份紀律優先;SQLite 未動。
三年藍圖(2026-08-11)把 SQLite 排在 12-24m。INDEPENDENT_AUDIT_2026-08-11
正確指出:這是對本檔既有決策的**未記錄偏離**。本條就是那份記錄。

**提案**:正式修訂為 —— 9/5 前不做 SQLite;條件觸發制:病例量 ≥50、或
多裝置需求出現、或 localStorage 容量壓力實測浮現,三者任一即啟動遷移
(照 C2b 同款 plan→shadow→verify→pointer→rollback 流程;
localstorage_sqlite_mapping.json 持續逐欄維護是本提案的前提紀律)。

**理由**:(1) 開診前最後三週的風險預算應花在已知高風險面(C2b runtime
契約、日常寫入路徑防護),不是引入新儲存引擎;(2) localStorage +
fail-loud 持久層 + v2 export + Git 外備份已覆蓋單機單人期的資料安全;
(3) mapping 檔的維護讓延後不增加未來遷移成本。

**Ting 裁定(2026-08-11)**:✅ 接受修訂 —— 9/5 前不做 SQLite;條件觸發制生效(病例 ≥50 / 多裝置需求 / 容量壓力,任一即啟動)。
> **更正(2026-08-26,Ting)**:實際進診所日為 **9/2**,非 9/5。本條與全庫
> 各處「9/5 前不做 SQLite」讀作「9/2 前不做」;條件觸發制不變。D12 的
> 9/01 additive-only 凍結仍在進診所之前,不受影響。

> **附記 — pointer 步提前執行(Ting 裁定,2026-09-01 晚)**
> Ting 原話:「別管之前了 我想現在搬移 因為之前 token 不夠 今天是最好的時間」。條件觸發制
> (≥50 / 多裝置 / 容量)由她本人解除。Claude 執行前重述過兩點風險(開診前一晚動臨床寫入
> 路徑;SQLite 不解決手機同步),她重申後執行 —— 這是她的裁定,不是偏離。
>
> **實作形狀**(對齊本條的 plan→shadow→verify→pointer→rollback):
> - pointer = **來源(origin)**,不是 localStorage 旗標:由 `scripts/clinical-sqlite-service.js`
>   供應的 `http://127.0.0.1:8785/` 用 SQLite;workers.dev / dev-server 一律 localStorage、
>   行為逐位元組不變(`js/clinical-sqlite-backend.js` 只在 loopback 主機名探測同源 ping)。
> - 正本 = `clinical_kv`(store 寫出的字串原樣;backend 契約 C1–C7);`schema.sql` 29 表 = 投影,
>   每次存檔後 `export-clinical-to-sqlite.js --into` 在同一檔重建;投影失敗 **fail-visible**
>   (徽章轉橘),不擋臨床存檔。不反向(表→物件):對照表 5 條刻意未實作 + 有損 JOIN,反推即遺失。
> - rollback = 開回 workers.dev;localStorage 全程只被讀出匯入,從未被寫。
> - 雙分頁:`If-Match` revision → 409 零寫入 + 備份到 `acuting-clinical-conflict-backup`;
>   store 既有樂觀鎖(2026-09-01 早)在此 backend 上照樣觸發。`clinical_kv_history` 每 key 留 200 版。
> - **不解決**:手機↔電腦同步(仍需 D1 + 隱私裁定;TING_PENDING_RULINGS B2)。
> - D32 凍結:`index.html` 一行 + `js/clinical-sqlite-backend.js`(含左下角儲存徽章)以
>   「凍結例外」入庫;理由 = 兩本簿子並存期間必須一眼看出正在寫哪一本,這是安全資訊。
> - 驗證:`scripts/test-clinical-sqlite-service.js` 38 條(含負控)CI blocking;隔離服務上用真表單
>   建病例 rev 0→1、投影 `cases=1 patients=1`、F5 仍在、非服務來源無徽章。
> - 操作:`docs/SQLITE_RUNBOOK_2026-09-01.md`。狀態:plan ✅ shadow ✅ verify ✅ **pointer 🟡 已實作、未採用** rollback n/a(從未切換)。
> - Ting 2026-09-01 晚先**回報**遷移完成(五個核對 ✓、徽章 rev 1);Claude 在同一台機器(TT,她確認就是這台)上
>   找不到 .db / 服務 / 今日匯出檔 → **遷移並未發生**。Claude 隨後用她的啟動器開了正式服務準備代她匯入,
>   她在匯入前裁定:**「我要用網頁那個 Cloudflare 那個」,不用 localhost** → 服務停掉、空簿子(revision 0)刪除,
>   **病例一直在 workers.dev 的 localStorage,未被動過**。
> - **教訓(寫給下一個要做這件事的人)**:pointer = 網址來源這個設計,等於要求使用者換網址;應在動工前用一句話
>   確認「妳願意改開 127.0.0.1 嗎?」。Ting 對「搬 SQLite」的心智模型是「同一個網頁,後面換資料庫」,而且她隨後說明
>   目的:「這樣手機跟電腦去那個網址才會同步阿」「之前我們說好的就是 Cloudflare 那個做為病例登入的」——
>   **她要的一直是多裝置共用,即 D1**;本機 SQLite 從一開始就不是她要的東西(runbook 的 B2 警語寫了但沒被讀進去)。
>   剩下兩條路都是裁定:(a) 同網址跨源連本機服務(桌機限定;CORS + Chrome 本機網路權限,同步 XHR 能否過權限提示未驗證),
>   (b) Cloudflare D1(手機電腦共用;前提 B3 上鎖 + B2 隱私裁定)。已列入 TING_PENDING_RULINGS B2。
> - 2026-09-01 晚加自動備份:服務啟動 / 關閉 / 每 6h `VACUUM INTO` 到 `backups/`(留 14 份,revision 沒變略過);
>   `--backup` 手動。同碟備份不擋硬碟死。

## D20 — Outcome metric 的判讀分兩個軸,不是一個 · LOCKED(2026-08-13,Ting:「兩個軸留著」)

**鎖住什麼**:`data/clinical_cases/outcome_metrics.json` 的每一筆記錄,對
「這個數字怎麼判讀」保留**兩個彼此獨立**的欄位群,任何人不得把它們合併回一個:

| 欄位 | 只回答這個問題 |
|---|---|
| `interpretation_status` + `source` + `interpretation_en` | **變化多少算臨床有意義**(MCID)有沒有具名來源 |
| `reference_range{ text_zh, text_en, scope, source }` | **什麼算正常** / 診斷依據 / 證據標準 |
| `instrument_source` | **量表本身**的出處 |

`interpretation_status` 維持三態:`sourced` / `no_published_threshold` /
`source_pending`,而且它**只**描述第一列那個問題。

**為什麼**:2026-08-13 SOL 查證 17 筆待辦時,建議把 13 筆標成 `sourced`。
照做會出事,而它自己的結論就是證據 —— `cycle_length` 是「FIGO 24–38 天正常
**有來源**,但沒有 change-from-baseline MCID」。兩個不同的問題被壓進同一個
欄位,而 `scripts/validate-metric-interpretation.js` 正是靠這個欄位決定
**這筆記錄能不能寫數字**。一旦標成 `sourced`,守門就失效,下一個人寫
「週期縮短 5 天算改善」不會有任何東西擋。

SOL 自己列的四條防呆註記,全部是同一種失敗:情境限定的切點被抄成全域規則。
內膜 ≤7 mm(IVF 預後,辨別力很弱)、卵泡尺寸(自然週期 vs 促排完全不同)、
Rome IV <3 次/週(是多項診斷條件之一)、潮熱 50%(病人層級)vs FDA 2/day
(組間療效門檻)。

**這條的一般形式,值得記住**:*一個用來守門的欄位,一旦同時回答兩個問題,
守門就失效。* 不是資料不整齊的問題,是規則被繞過的問題。

**repo 現況(2026-08-13)**:27 筆 —— `sourced` 10 / `no_published_threshold`
17 / `source_pending` 0。7 筆帶 `reference_range`,`scope` 全部非空。
3 筆的量表出處已從 `source` 分流到 `instrument_source`。
validator 強制:`reference_range` 必須有自己的 `source`;**文字裡有數字就
必須有 `scope`**;非 `sourced` 的記錄不得在 `source` 放東西。
負面對照 4/4 擋住,含「內膜 8 mm 以上即適合著床」。

**只有在這種情況下重新考慮**:出現第三種判讀問題,而它既不是「改善幅度」
也不是「正常範圍」—— 那時是**再加一個軸**,不是把現有兩個合併。
合併的代價是守門失效,那是不可逆的:錯的閾值一旦寫進病歷判讀畫面,
後面看到的人會把它當標準。

## D21 — 四組中藥重複匯入卡退役(deprecated,非刪除),合併進正典藥典名 · LOCKED(2026-08-14,SOL 鑑定 + Ting 裁定「四組照建議 沙參方案A」)

**機制沿用 D16**(pattern 線的 dedup migration):additive-only 合併進正典
記錄,退役卡 `review_status` 改 `"deprecated"` 並加一句 `deprecated_note_zh`
說明,整筆留在 `herb_canon_shortlist.json`(D6 不硬刪),全庫引用改指向正典
id,退役 id 本身不變(D1)。herb 線資料形狀與 pattern 線不同(無
`differential_patterns` 互斥欄、無現成 `deprecated_note_zh` 欄位),故新增
該欄位進 `docs/HERB_CARD_TEMPLATE.md` §3.6,`validate-herb-standard.js`
沒有 pattern 線那種 APPROVED 欄位白名單,不需要額外註冊。

**四組**(SOL 鑑定重複,Ting 裁定逐組執行):

| 退役 id(留檔) | 正典 id(藥典名) | 共同藥材 |
|---|---|---|
| `herb.qian_cao_gen` | `herb.qian_cao` | 茜草 Rubiae Radix et Rhizoma |
| `herb.han_lian_cao` | `herb.mo_han_lian` | 墨旱蓮 Ecliptae Herba |
| `herb.wu_zei_gu` | `herb.hai_piao_xiao` | 海螵蛸 Sepiae Endoconcha |
| `herb.sha_shen`（方案 A） | `herb.bei_sha_shen` | 北沙參 Glehnia littoralis |

- **茜草組**:正典本已較完整,只把「茜草根」併入 `aliases_zh`、
  「順天堂藥材」併入 `study_tags`;退役卡的裸網域 source_urls 未帶新事實,
  未遷移。
- **墨旱蓮組(反向案例)**:退役卡 `herb.han_lian_cao` 內容反而比正典
  `herb.mo_han_lian` 完整(functions_zh/modern_functions_zh+_en/
  modern_functions_detail_zh/clinical_use_note/dosage/safety_flags/
  related_formulas/field_sources 皆缺或較短)。**archive-before-replace**:
  正典原本較短的 functions_zh/cautions_zh/_en/source_urls/exact_source_url
  先寫進正典自己的 `import_artifacts`,再用退役卡的較完整版本取代;「旱蓮草」
  「金陵草」「蓮子草」併入 `aliases_zh`。這是本次唯一一組「新 id 是正典、
  舊 id 內容較完整」的反向案例,merge 方向不是機械地「保留正典所有欄位」,
  而是逐欄比較長短。
- **海螵蛸組**:退役卡獨有的 `related_formulas`(3 個,正典原欄位是空的)
  與 `modern_functions_detail_zh`(2 則完整分析,正典原無此欄)遷入;
  歸經兩源不合(退役卡:脾經、腎經;正典採用 AD+課件版:腎經、肝經、胃經)
  依「兩源不合就並記」加註在正典 `tcm_properties.source_note_zh`,未覆蓋
  主欄位。「烏賊骨」「墨魚骨」正典 aliases_zh 已有,確認無需再加。
- **沙參組(方案 A,特別條款)**:retire 前逐欄檢查 `herb.sha_shen` 有無
  南沙參(Adenophora)專屬內容 —— **檢查結果:沒有**,功效/主治/禁忌皆為
  `herb.bei_sha_shen` 既有內容子集,故未另立南沙參封存記錄。
  `name_en: "Glehniae / Adenophorae Radix"`(北/南沙參拉丁學名混寫)
  依裁定明確排除,未遷入,`herb.bei_sha_shen` 維持自身 `"Glehnia Root"`。
  「沙參」併入 `aliases_zh`。`related_formulas` 僅遷移
  `formula.sha_shen_mai_men_dong_tang`(其 composition 確實列
  `herb_id: "herb.sha_shen"`,可查證);退役卡另列的
  `formula.bai_he_gu_jin_tang`、`formula.mai_men_dong_tang` 經核對兩方劑
  composition 皆未列沙參,判定未查證,未遷移。

**全庫引用改指向**(退役 id → 正典 id,共 9 處):

| 檔案 | 處數 | 明細 |
|---|---|---|
| `data/herbs/formulas.json`(composition `herb_id`) | 5 | `formula.shi_hui_san`、`formula.gu_chong_tang`(茜草根→茜草 ×2)；`formula.er_zhi_wan`(旱蓮草→墨旱蓮)；`formula.yi_guan_jian`、`formula.sha_shen_mai_men_dong_tang`(沙參→北沙參 ×2) |
| `data/herbs/herb_pairs.json`(`pairs[].herbs[]`) | 2 | `pair.han_lian_cao__nu_zhen_zi`、`pair.mai_men_dong__sha_shen` |
| `data/imports/cloudtcm/herb_url_map.json`(`entries[].herb_id`) | 2 | 旱蓮草→墨旱蓮(cloudtcm_id 1320)、烏賊骨→海螵蛸(cloudtcm_id 1058) |

`herb.wu_zei_gu` 在 `formulas.json`/`herb_pairs.json` 內原本零引用(全庫掃描
確認)。退役卡的 `id` 欄位本身不改(僅存在於它自己的記錄裡,D1)。

**未動的**:`data/knowledge/comparisons.json`、`data/config/relation_registry.json`
全庫掃描零命中,未觸碰。`herb.nan_sha_shen`(南沙參)在 `herb_pairs.json`
一筆藥對裡被引用,但**從未存在**於 `herb_canon_shortlist.json`——這是
本次審查發現的既有缺口,與本決定的四組合併無關,不在此次範圍內處理,
記錄於此供之後建卡。

**驗證(2026-08-14)**:`validate-herb-standard.js` 358 筆 PASS、0 structural
defect(合併前後記錄數不變,D6 不硬刪);`validate-formula-standard.js`
PASS(composition 查無藥材維持 1 味次 `formula.huang_tu_tang` 的「灶心土」,
與本次四組合併無關,合併前後不變);`check-validation-ratchet.js` PASS 無
新增缺陷;`validate-content-junk.js` 既有 baseline 警告不變。全庫退役 id
殘留掃描:四個退役 id 除自己記錄的 `id` 欄位外,`data/**` 零殘留。

**只有在這種情況下重新考慮**:未來查到 `herb.sha_shen` 或其他退役記錄其實
帶有南沙參專屬臨床內容 —— 那時是取消 deprecated、另立南沙參正典卡,不是
回頭改寫已合併的內容。

## D22 — 敗毒散(formula.bai_du_san)併入人參敗毒散,為同方 · LOCKED(2026-08-26,Ting:「敗毒散照 D3 併入人參敗毒散 基線降 0」)

- **What**:`formula.bai_du_san`(敗毒散)與 `formula.ren_shen_bai_du_san`
  (人參敗毒散,《太平惠民和劑局方》)為同方 —— 兩卡組成 13 味一致。
  退役卡維持 `review_status: "deprecated"` 並補上 deprecated_note_zh
  (它先前被標 deprecated 卻無 note、無 DECISIONS 記錄,正是
  validate-retired-id-references 基線那 10 筆的成因);
  `formula_canon_shortlist.json` 的同 id active 副本一併標 deprecated。
- **機制沿用 D16/D21**:additive-only 合併 —— 正典 21 個空欄位自退役卡
  遷入(ba_fa/cautions/clinical_manifestations/treats/modern_applications/
  雙軌 track/THP 編號等),遷移欄位的 field_sources 一併帶過,正典原有
  內容零覆蓋。全庫引用改指向:formulas.json 與 formula_canon_shortlist
  各 4 筆 related_formulas(風寒解表五方 clique)、
  `cmp.exterior_wind_cold` compares 1 筆。
- **順帶修正**:遷入的 treats_zh/modern_applications_zh 有 6 個純英文詞
  (退役卡上的既有缺陷,搬進 active 卡被 encoding ratchet 擋下 +13)——
  已補標準中文(瘡瘍初起/風濕/眼疾/神經痛/虛弱/滑囊炎),英文原文
  保留在平行 _en 欄位;THP 編號補「臺灣中藥典」前綴。
- **驗證**:validate-retired-id-references 0 殘留,ratchet 基線 10 → 0;
  formula-standard/content-junk/herb-standard PASS。
- **Reconsider only if**:未來查到 `formula.bai_du_san` 卡曾承載
  「非人參敗毒散」的獨立方義(如荊防敗毒散被誤併)—— 屆時取消 deprecated
  另立正典,不回頭改寫已合併內容(D16 同款條款)。

## D23 — Legacy 診斷 id 歸位:五點裁定與執行 · LOCKED(2026-08-26,Ting:「D11照建議辦 C3併入本病卡 C4撤下 不孕全部bu_yun 月經不調建總稱卡 腰痠另立」)

- **裁定**(對 docs/D11_LEGACY_NAMESPACE_ADJUDICATION_2026-08-26.md 五桶):
  1. C3 四個 `_context` → 併入本病卡(endometriosis_context→cond.endometriosis、
     male_factor_context→cond.male_infertility、recurrent_pregnancy_loss_context→
     cond.recurrent_pregnancy_loss;ovulatory_factor_context→cond.anovulation,
     排卵因素之本病即排卵障礙,執行時定)。
  2. C4 三個治療階段(ivf_cycle/embryo_transfer/luteal_support)**不是診斷**,
     自知識層 relation 欄位撤下;`source_condition_id` 等出處欄位保留(§0)。
  3. `eastern_disease.infertility`(44 refs)全部 → `tdis.bu_yun`(女科語境;
     男性因素由 male_factor→cond.male_infertility 另行承載)。
  4. 建 `tdis.yue_jing_bu_tiao` 月經不調**總稱卡**(中醫婦科學正當病名;
     與先期/後期/過多/過少/延長五張專卡並存)。
  5. `sym.lumbar_soreness` 腰痠**另立**,不併入 sym.low_back_pain —— 痠≠痛。
- **執行(同日)**:六張 skeleton 骨架卡(cond.anovulation/
  cond.unexplained_infertility/cond.insulin_resistance/tdis.yue_jing_bu_tiao/
  sym.facial_redness/sym.lumbar_soreness,全部 review_status="skeleton" 或
  needs_safety_review,零內容宣稱,內容歸 fill 線);知識層 60+ 處引用重導、
  去重;C4 陣列移除。staging(pathology/conditions.json、
  condition_graph_expansion、clinical_cases 種子)照 D15 med.* 前例**保留原樣**
  ——那是出處層,D11 允許。
- **vocab 對齊**:modern_application_vocabulary 五個零引用概念 id
  pat.→pattern. 對齊正典(舊 id 進 aliases);`pat.dampness`/
  `pat.cold_deficiency`/`pat.bi_syndrome` 三個無正典雙胞胎**留旗標不強配**
  ——其中 bi_syndrome(痹證)本是病非證,正典應為 tdis.bi_zheng,待 fill 線
  處理該 vocab 條目的 type 歸屬。
- **B 桶 CJK ~39 筆**(361.json 等的 pat.<中文>):交 fill 線走
  build-pattern-alias-map.js 擴充,對不到的留 pending,不強配。
- **Reconsider only if**:未來 ovulatory factor 需要與 anovulation 分立
  (如 LUFS 等排卵功能異常但有排卵者)—— 屆時另立 cond 卡並分流引用,
  不回頭改本裁定。

## D24 — 十個家族父節點升格 level=pattern(升格保留家族結構) · LOCKED(2026-08-26,Ting:「D19照建議辦 10個升level=pattern」)

- **What**:氣虛/血虛/陰虛/陽虛/熱/火/濕熱/痰/外風/腎虛 十個 registry 節點
  自 `level: "category"` 升為 `level: "pattern"`。依 D19 凍結條款第 1 點,
  這是明載的 V2 重分類,不是 V1 的靜默修改。
- **Why**:V1 凍結時這十個只是分類節點;其後 V2 工作為它們建了完整臨床卡
  (治則/主方/主穴俱在)。「氣虛」在臨床上既是可獨立下的辨證結論,也是
  脾氣虛/肺氣虛/心氣虛的上位家族 —— 資料模型現在如實反映雙重角色。
- **升格保留家族結構**:members/classified_by(臟腑軸/病性軸)與 66 筆
  member_of 邊原樣保留;validate-pattern-registry 的守護對象從
  「10 筆 level=category」改為「10 個家族父節點必須仍帶 members」——
  升格不得被順手拆成扁平清單。category_note_zh 改述雙重角色。
- **順帶發現(獨立工作項,已開 task)**:build-pattern-registry.js 已落後
  手工維護的登錄檔 —— 重生成會毀 38 筆 V2 記錄與 171 個欄位。validator 的
  修復指引已自「重跑 builder」改為明確警告;builder 與登錄檔的所有權和解
  另案處理,不在本裁定範圍。
- **Reconsider only if**:未來認定某個家族父節點在臨床上確實不可獨立作為
  辨證結論(卡片內容經審查被判定為拼裝)—— 屆時該節點單獨降回 category
  並記錄新決定,不整批回退。

## D25 — pattern_registry 所有權翻轉:登錄檔為正本,builder 降級 · LOCKED(2026-08-26,Ting 授權二選一「追上 builder 或翻轉所有權」,Claude 判定翻轉)

- **What**:`data/pathology/pattern_registry.json` 正式宣告為**手工維護的
  source of truth**,不再是生成檔。`build-pattern-registry.js` 降級為增量
  偵測工具:預設 report(懸空引用/掃不到的 id/引用計數漂移);`--append`
  只補「已引用但未登錄」的骨架記錄,既有記錄零改動;`--write` 拒絕執行並
  說明原因(留著讓肌肉記憶 fail loud)。validate-pattern-registry.js 檔頭
  改述所有權,地板自 59/10/48/31 升到 **151/10/151/53** 鎖住現況。
  pattern_overlay.json(舊流程的補充層,三個 map 從未被填)標記停用,
  原 policy 指示跑 `--write` 已成危險指令,一併改寫。
- **Why(dry-run 量化,MEASURED TREE: claude/stoic-herschel-f697a7 @ 3486cef0)**:
  重生成會把 151 筆縮成 113——毀 38 筆 V2 記錄(淋證四型、肺腎陰虛、
  六經/衛氣營血/奇經八脈擴充等,自帶 442 個欄位)、刪既存記錄上 171 個
  欄位(system×43、registration_note_zh×52、used_by_cases×16、legacy_ids 等)、
  改壞 159 個值(52 筆人工核實的 name_zh 會被清空、9 個家族 members 縮水、
  spleen_constriction 的 system 被腳本的臟腑 regex 誤判回 zang_fu——
  登錄檔手工修正為 liu_jing)。選 A(讓腳本追上)等於把人工查證成果複製
  成腳本裡的 JS 常數表:資料存兩份,必再漂移——2026-07-31 事故(59 筆
  變 50)的根因正是「腳本表落後於真相」。B 承認現實:資料歸資料檔。
- **D24 不回退**:十家族父節點 level=pattern 與 members/classified_by 兩軸
  結構原樣保留,由 validator 的 REQUIRED_FAMILY_HEADS 與升高後的地板持續
  守護;builder 已無整檔寫入能力,結構上不可能再回退 D24。
- **補充裁定(同日,計數刷新)**:landing 後偵測出 111 筆
  used_by_conditions/used_by_comparisons 漂移(舊計數停在 07-31/08-08 生成時,
  引用量其後成長)。裁定**刷新**:這兩欄在 relation_registry.json
  (edge.condition_patterns.reverse)明文定義為 derived 快取,不是人工內容,
  停舊的數字看似權威實則誤導。量化確認安全後執行:111 筆全是單向成長
  (0 縮水、0 歸零),38 筆掃描外的 V2 記錄計數本為 0 不受影響。
  通道受控:工具加 `--refresh-counts`,只准寫這兩個 derived 欄,
  used_by_cases 屬臨床案例線、不掃不寫;「不動既有記錄」的 D25 承諾
  修訂為「不動既有記錄的任何非 derived 欄位」。
- **補充裁定二(同日,案例線接線)**:Ting 問 38 筆 V2 記錄 used_by_cases
  全 0、案例線要不要接上。查證:used_by_cases 本是 derived 計數——舊 builder
  曾掃 data/clinical_cases/**(PROJECT_LOG 有載),該能力在落後事故中遺失,
  現值全是 V2-B 建卡時寫死的 0(31 筆帶欄位、0 筆非零)。裁定:**不為接上
  而造案例**——repo 案例線僅 2 個樣本檔、151 筆裡只有 4 筆被引用,38 筆
  的 0 是「案例線還沒長大」不是「這批掉隊」;為覆蓋率寫案例即拼裝,且臨床
  內容 gate on Ting。**機械件復原**:偵測工具恢復掃 data/clinical_cases/**
  (計數單位=一檔一案,*template* 檔不算),used_by_cases 併入
  --refresh-counts 三欄之一;寫入規則「欄位已存在或實測>0 才寫」,不給
  120 筆未接觸記錄塞字面 0。前一補充裁定「used_by_cases 不掃不寫」一句
  自此修訂。刷新後 4 筆浮出真數字(肝氣鬱結×2、痰濕/心血虛/脾氣虛×1)。
- **Reconsider only if**:未來登錄檔需要大規模機械重構(如 schema 遷移)
  ——屆時寫一次性遷移腳本走 ledger→apply 模式(出帳本、人工核、apply 落庫),
  不恢復常駐生成器。
## D26 — 同名/近名異物藥材:承認混淆地帶,方劑層標最優選 · LOCKED(2026-08-26,Ting:「竹葉≈淡竹葉 有些是通 有些不通 但是是單獨中藥 中醫有很多就是有混淆地帶 卻是有時候可以通用 但有最優選」)

> 編號註記(2026-08-26):本決定原擬 D25,與同日先落地的
> 「D25 pattern_registry 所有權翻轉」撞號 —— 依 D17/D19 前例,已落地者
> 保留編號,本決定改列 D26;連帶「formula_correctness 兩筆結案」改列 D27。
> 資料與腳本內的引用已同步改號。

- **一般規則**:同名/近名但藥典上不同的藥材(竹葉/淡竹葉、防己家族、木通
  家族…)**永遠是各自獨立的卡**(D3/D11 同源精神)——不合併、也不假裝互斥。
  混淆地帶是資料事實:部分語境可通用,但**每張方劑卡標自己的最優選** ——
  正選列最優選,可通用的另一味列 `is_alternate` 替代列並註明依據。
  竹葉石膏湯的既有資料模式(淡竹葉正選、竹葉替代)就是這個規則的先行實例。
- **銀翹散結案**(formula_dose_staging 最後一筆):《溫病條辨》原文與
  HKBU F00008 掃描頁皆作「竹葉四錢」;正典組成採現代教材線以淡竹葉為
  本方最優選。執行:竹葉列為 is_alternate 替代列(引原文出處);staging 列
  herb_id 定案 herb.zhu_ye、忠實轉錄不併入;劑量 12g 屬竹葉不屬淡竹葉。
  竹葉卡的 cautions_zh 原有「與淡竹葉是兩味藥,不可互相取代地填資料」
  警語保持有效。
- **翻案成本一行**:若臨床上裁定銀翹散的最優選其實是竹葉(從原文),
  對調正選與替代列即可,兩味藥的卡與 staging 轉錄都不必動。
- **Reconsider only if**:藥典未來正式合併兩味(不可能性高)。

## D27 — formula_correctness 兩筆結案:藥引旗標與君藥補標 · LOCKED(2026-08-26,Ting 對兩題各選 A:「a a」)

- **四神丸(選項A)**:方名「四神」= 補骨脂/肉豆蔻/吳茱萸/五味子本體四味;
  生薑、大棗是古法製備藥引(薑棗煮湯、棗肉和丸)。組成列新增 `is_guide`
  布林旗標(比照 `is_alternate` 前例):薑棗兩列標上、role_zh 歸「使」、
  role_reason 說明藥引身分。validate-formula-correctness 的方名味數
  計數排除 is_guide 列(四神丸 4/4 ✓);藥引仍在 composition ——
  herb 連結與交互檢查不受影響。欄位定義入 FORMULA_CARD_TEMPLATE.md。
- **甘麥大棗湯(選項A)**:君=小麥、臣=甘草、佐使=大棗
  (統編《方劑學》安神劑;Bensky F&S 同以小麥為君,少數派「甘草為君」
  未採)。浮小麥原列獨立一列未標替代 —— 等於小麥重複列名 —— 改標
  `is_alternate`(小麥之代用,自汗盜汗傾向時常用),角色鏡射正選。
- **棘輪處置**:formula_correctness 2→0、formula_dose_staging 1→0(D26),
  兩層鎖 0 **留在棘輪、不畢業進 green** —— correctness 的 GAP 類在
  green 模式(exit 1 只看 ERROR)反而不擋,棘輪鎖 0 是更嚴的形式。
  point_ids/retired_id 畢業是因為它們的驗證器任何缺陷都 exit 1,
  這裡不同,畢業會變鬆。
- **Reconsider only if**:來源明確主張四神丸薑棗為方義本體(非藥引),
  或甘麥大棗湯以甘草為君的讀法獲教材級來源 —— 屆時改標並記新決定。

## D28 — 裁定單總批:安全佇列 A/B/C 類一次裁清 · LOCKED(2026-08-27,Ting:「a0照c A13選b A8選a C1b升級 其他照建議辦」,對 TING_RULING_SHEET_2026-08-27)

- **明點四項**:A0 選 (c) 矛盾可見化;A13 選 (b) 只做 17 張毒藥 CloudTCM 卡,
  其餘 230 張 9/9 後;A8 選 (a) 毒/管制藥移除食療用量欄;C1b 小柴胡湯干擾素
  警語升級併用禁忌。「其他照建議辦」= 裁定單各項建議選項全數生效
  (A1a/A4a/A5b/A7a/A10a/A11a/A12c+a/A14a/A18-1a/-2a/-3a、B1b/B2a/B3a、
  C1/C2/C3a/C4a/C5/C5b;A18-4 無建議,維持待裁)。
- **A18-4 補裁(2026-08-27 稍後,Ting:「恢復雙卡並存」)**:《景岳全書.婦人規》
  衝任受損段恢復同載於 cond.female_infertility 與 cond.irregular_menstruation
  —— 一份出典可同時支持多張卡,病機鏈支持不要求字面病名命中。兩卡
  field_sources 具名互指;N5 檢查學會「雙卡並存」具名核可(per-card,
  未裁定的重複照抓);import_artifacts 的搬移史保留並註記非現行狀態。
- **執行紀錄(同日)**:安全批+小項批+結構批三個 commit;
  已裁先行 gate:validate-herb-incompatibility.js(B1,十八反/十九畏,
  起手 0 共存直進 green,負控已驗);field_shape_convention.json(B3 公約,
  R1-R4 四批 68 個欄位逐字包形正規化)+ B2(a) import_artifacts 新寫統一形。
  內容側六項打包 docs/FILL_LINE_DISPATCH_2026-08-27.md 交 fill 線/SOL。
- **執行時發現的「佇列過時」**(裁定單多項標的已被先行解決,未重做):
  C1b 資料面、A4(2026-08-21 Ting 已裁,白芍版)、A0c 藥卡詳頁、C1 婦科
  15 對、C2 偏頭痛病理 —— 皆在 Pattern V2 和解與後續 commit 中落地。
- **A0 的一個偏離,需 Ting 知悉**:裁定為 (c) 雙數字並列,但 repo 既有實作
  (2026-08-12,SOL 路由)更安全 —— 四肢軟衝突雙顯+提醒、**肺胸頸等危險區
  fail-closed 藏數字+衝突聲明**(顯示兩邊=邀請讀者挑深的那個)。已判定
  **不降級**,維持既有分級策略;若 Ting 明示危險區也要雙顯,一行可改。
- **Reconsider only if**:各單項照其原始佇列條目的 reconsider 條款;本總批
  不設獨立回退條件。


## D29 — herb.related_formulas 語意裁定:策展連結,非組成反向 · LOCKED(2026-08-27,Ting:「herb側是策展連結不是組成反向 照這個裁定登記清楚」)

- **背景**:D25 八檔 derived 治理掃描量測到 formula.composition(1,637 條
  herb_id 邊)與 herb.related_formulas(363/363 全有,1,703 條邊,id 解析
  0 錯)雙向一致僅約 789 條——846 條組成邊 herb 側無回指、914 條 herb 側邊
  不在方劑組成內。當時語意未裁,兩側禁止互相重生成,gate on Ting。
- **裁定**:herb.related_formulas 是**策展研讀連結**(認識這味藥該讀的
  代表方/加減用法),authored on herb card,是一條**獨立的 descriptive 邊**
  ——不是 formula.composition 的反向,也不承諾窮舉。因此:
  1. 連結的方劑不必含該藥(加減/代表用法正當)、含該藥的方劑不必被連結
     (策展本來就是選擇性的)——**~48% 重疊是設計,不是漂移,調和工作項
     不存在,就地關閉**。
  2. **兩欄永不互相重生成**:組成歸屬問題問 composition,研讀連結問題問
     related_formulas。
  3. composition 的反向(「這味藥出現在哪些方」)維持 render-time derive,
     不持久化。
- **登記**:relation_registry.json 兩條邊(edge.formula_composition /
  edge.herb_related_formulas)已照本裁定改述,漂移量測數字保留為歷史
  參照;derived 治理 memory 的「最大未裁項」同步關閉。
- **Reconsider only if**:未來要做「含某藥的所有方」窮舉功能——屆時從
  composition render-time derive 或建獨立索引,不回頭改 related_formulas
  的策展語意。

## D29 — `dose_basis`:劑量欄必須說明自己是哪一種基準 · LOCKED(2026-08-27,Ting:「可以」,對 A3 收尾包的五值枚舉設計)

- **What**:`composition[]` 新增 additive 欄位 `dose_basis`(+`dose_basis_status`
  /`dose_basis_note_zh`/`dose_basis_derived_from_batch`),受控詞彙五值照 SOL
  A3 設計輸入:formula_batch_amount / per_unit_exposure / adult_daily_herb_dose /
  classical_text_amount / raw_material_equivalent(第五種是我方原本四值裝不下的,
  A3 查證後補上)。詞彙檔 `data/config/dose_basis_vocabulary.json`,
  gate `scripts/validate-dose-basis.js`(進 validate.yml green 區,負控 3/3)。
- **Why**:A3 查證推翻了「毒性藥劑量錯很多倍」的原判 —— 至寶丹雄黃 30g 是
  **整批製方量**不是病人劑量,錯的是欄位語意不是數字。本庫 1639 條 composition
  列有 1534 條帶 dose_g,其中 **340 條最大值 ≥30g**,混裝至少三種互不可比的
  基準。不標基準,同一個數字在不同列意思不同,而讀的人不會知道。
- **不准猜是這條規則的核心**:本次只標 A3 有來源支持的 3 列
  (至寶丹雄黃、小活絡丹制川烏/制草烏 = formula_batch_amount);
  蘇合香丸朱砂 SOL 明給 `basis: null`+malformed,**維持不標**並在 note 記下
  整批 100g/960 丸/名目分配 104mg 與《局方》二兩應獨立保存為
  classical_text_amount;烏梅丸細辛 evidence_pending。其餘 336 條 ≥30g 的列
  **一律留空** —— 疑似整批量不是判定,逐列需來源(fill 線的活)。
- **兩道閘寫進詞彙檔**:per-unit 計算需「同版批量+明確成品數/產出率+單位重+
  無缺漏製程因子」四項齊備;歷史單位預設不換算,不得跨朝代套同一係數。
  由批量換算的 per_unit_exposure 必須自陳「名目分配輸入」,gate 會擋。
- **Reconsider only if**:出現第六種基準(照 D20 精神是**再加一個值**,
  不是把現有五值合併);或某一值在臨床上被證實無區分意義。

## D30 — D12 的 additive-only 從紀律變成閘門 · LOCKED(2026-08-27,執行 D12,無新裁定)

- **What**:新增 `scripts/validate-clinical-contract-freeze.js`(進 CI green)
  與基準檔 `data/audits/clinical_contract_baseline.json`,把 D12 的
  additive-only 契約變成機器擋得住的規則。凍結表面三個:
  schema.sql(29 表 / 356 欄,型別一併記)、匯出形狀(信封鍵 + 病例欄位型別,
  以 sample_export_fixture 為存證)、localStorage key 名稱(4 個)。
- **Why now**:D12 自 2026-09-01 生效,而到今天為止它只是一句紀律 ——
  沒有任何東西在檢查。9/2 開診後 localStorage 裡是真實去識別病歷,
  **改名造成的損失是靜默的**:舊備份還原時那個欄位就是不見,沒有錯誤訊息,
  validator 也不會報(它們只檢查認得的欄位)。gate 提前四天上,是為了讓
  凍結生效那天不是從零開始判斷,而是已經有一份對過帳的基準。
- **判定**:新增→允許(提示跑 `--update` 收進基準);移除/改型別→FAIL;
  改名表現為「一移除一新增」,同樣 FAIL 並印出疑似配對。
- **`--update` 不接受破壞性變更**(實測會拒絕)。基準不是用來追認破壞的 ——
  那正是這支存在的理由。真要破壞性變更的路徑:先寫遷移腳本、在測試資料上
  跑過、記一條 DECISIONS,然後 `--force-rebaseline "<理由>"`(會留下歷史)。
- **負控 6/6**:移除 schema 欄位、改型別、匯出信封鍵改名、localStorage key
  改名(兩檔一起改才算數 —— 只改一檔會被聯集蓋掉,第一次負控就是這樣誤判
  成 gate 壞掉)、`--update` 遇破壞拒絕、純新增放行。
- **Reconsider only if**:H2 localStorage→SQLite 遷移 —— 那是 D12 自己
  明列的計畫內例外,走 `--force-rebaseline` 並在 DECISIONS 記錄。


## D31 — 臨床 picker 身分衛生:退役卡不上選單,legacy 診斷 id 只留 5 筆療程背景 · LOCKED(2026-08-28,Ting:「保留＋加標示」,對 G1 桶 3)

- **What**:臨床輸入的 7 個 picker(`point`/`formula`/`herb`/`pattern`/`easternDisease`/
  `symptom`/`westernCondition`)一律過濾 `review_status === "deprecated"`;
  三個 picker 的 legacy union 收斂成一份**明文白名單**:
  `western_condition.{male_factor_context, ovulatory_factor_context, ivf_cycle,
  embryo_transfer, luteal_support}` **這 5 筆保留**,且 label 必須帶可見標示
  (`［療程背景］`);其餘 13 筆(12 筆有 1:1 正典對應 + 胎漏胎動不安)撤出選單;
  `patternPickerOptions` 的 `conditions.tcm_patterns` union 整個移除。
  picker 的 `terms` 補上 `aliases_zh`/`aliases_en`。
- **Why now**:這些欄位的文字框是 `hidden`,**picker 是唯一的鑄造路徑**——
  選單上有兩列同名(心腎不交/肝火上炎/肝風內動 各一退役一正典,無排卵/月經不調等
  7 組 legacy 與正典逐字同名),她選哪一個哪一個就永久寫進病歷。9/05 開始每一診都在發生。
  同一條 gate D15/D17 對 `med.*` 已經裁過並修過一次,只是從沒套到證型/病名/中藥/方劑。
- **判定**:退役 id **不得出現在任何 picker**(無例外);legacy namespace id 只有上列
  5 筆例外,且必須有可見標示;白名單以外的 legacy id 出現在 picker 來源 → FAIL。
  資料層不動——D23 明文允許 staging 檔保留 legacy namespace,本裁定只管輸入層。
- **那 5 筆為什麼例外**:508 張正典病名卡查無對應(實測),而它們記的是
  「這一診在療程的哪一段」,不是病名。撤下等於讓她沒地方記,而它們**不跟任何正典卡同名**,
  不製造 G1 要擋的那種身分分裂。
- **不擋但要記著**:①長期正解是給「療程背景」自己的欄位(不是病名欄)——動 schema,
  D30 凍結後走 additive + 基準更新,不擠在 9/05 前。②桶 1 的 7 張西醫正典卡有 3 張是
  `skeleton`(13 欄),7 張全部沒有 `workflow_links`/`medication_links`(那些接線只活在
  legacy staging 記錄裡)——撤下後卡片較薄,搬運工作另案。
- **負控是硬要求**:從任一 picker 拿掉過濾 → 驗證器必須 FAIL;塞一筆白名單以外的
  legacy id 進 fixture → 必須 FAIL。自測綠不算數的同一條理由。
- **Reconsider only if**:「療程背景」欄位落地 —— 那 5 筆一併撤出病名 picker。
- **出處**:`docs/audits/G1_LEGACY_PICKER_RULING_2026-08-28.md`(裁定與重導對照表全文)。

## D32 — D30 的凍結面從三個補到五個:白名單在**程式碼**裡,不在檔案裡 · LOCKED(2026-08-28,執行 D12/D30,無新裁定)

- **What**:`validate-clinical-contract-freeze.js` 新增兩個面,並把負控接進 CI。
  - **第四面**(`scripts/lib/clinical-normalizer-shape.js`):v1 的
    `normalizeClinicalCase`/`normalizeSoapNote` 白名單 —— **11 個 scope / 185 欄**
    (case 46、soap 58,加 agentExposures/environmentalExposures/其 events、
    outcomeMetrics、lifestyleFactors、adverseEvents、tcmPatternSelections、
    patternDifferentials 等巢狀列)。
  - **第五面**(`scripts/lib/v2-store-shape.js`):v2 staging 的
    `patient_row` 8 鍵 / `staging_envelope` 4 鍵 / `journal` 5 鍵 = **17 鍵**。
  - **負控 11/11 進 CI**(`--self-test`,3 秒),不是只在開發時跑一次。
- **Why now**:D30 凍的三個面(schema.sql、匯出信封、localStorage key 名稱)
  **都是檔案**,而真正決定 localStorage 裡存下什麼的是**程式碼**。
  `IMPLEMENTATION_GAP_REVIEW_2026-08-27` §4 G2 的負控實測:從
  `normalizeClinicalCase` 刪掉 `allergyStatus`,D30 的 gate 與另外四支臨床
  驗證器**全部 exit 0** —— 那一欄會在下一次存檔從每一筆病歷消失,無聲無息。
  D12 於 9/01 生效,補在生效之前。
- **方法(為什麼可信)**:第四面**在 vm 沙箱裡真的執行那兩支函式**再讀回傳物件,
  不是用正規表示式數 `key:` 行(那會把巢狀物件字面量的鍵一起算進去、也看不出型別)。
  缺的 helper 一律**從 `app.js` 抓真的那一支**進沙箱(本次解析到 5 支:
  `createId`/`splitList`/`splitSafetyFlags`/`normalizeStringList`/`OUTCOME_VERDICTS`),
  **stub 0 支**;真的抓不到會列在輸出裡,不會靜默用假的推形狀。
  第五面那條路徑是 async + crypto,不宜執行,改用靜態字面量抽取(含簡寫屬性
  `fields,` 與展開運算子);**抽不到鍵就丟錯,絕不回空集合** —— 回空集合會讓
  gate 看起來很綠、其實什麼都沒守。
- **誠實記錄:兩件沒凍住的東西**(gate 每次執行都會印出來,不是藏起來)
  1. `soap.avsSnapshots` 是 **pass-through** —— 程式碼只檢查 `s.id` 就把整個物件
     原樣收下,**它本身沒有白名單可凍**。這是程式碼的事實,不是 gate 抓不到。
  2. 17 個字串陣列欄位(各種 `*Links`、`raceEthnicity` 等)沒有列結構可凍。
- **已知的第六面候選(不在這批)**:草稿鍵 `acuting-draft-case-v1` /
  `acuting-draft-soap-v1` 與 `acuting-backup-meta-v1` **不符第三面的 key 樣式**
  (只抓 `acuting-clinical*`),而草稿內容是表單衍生、本來就沒有白名單。
  損失是「打到一半還沒存的內容」,不是已存病歷,所以嚴重度低一階 —— 記在這裡,
  9/05 之後再處理。
- **負控 11/11**:刪 case 欄(`allergyStatus`,即缺口審查的原始負控)、刪 soap 欄
  (`followUp`)、改型別(`baselineSeverity` string→number)、改名
  (`patientPerspective`→`patientVoice`)、刪巢狀列一欄
  (`outcomeMetrics[].relatedSymId`)、整支 normalizer 被改名(必須 fail loud)、
  刪 v2 `patient_row.needsReview`、刪 v2 envelope 的 `patients`、
  `patients.push` 錨點被改寫、純新增放行、兩支都不動必須綠。
  **自測全在 `os.tmpdir()` 的副本上做,不寫工作區任何檔案**(這條是硬規則 ——
  專案出過 gate 自己寫進追蹤檔、併發 session 把資料弄成永久損壞的事)。
- **⚠️ 對抗測試尚未由第三方執行**:本項由同一個 agent 實作並自測。
  `AGENTS.md`「安全 gate 的驗證分工」要求執行者與對抗測試者不得同源 ——
  這一步**還沒做**,不要把上面的 11/11 當成已經被獨立驗證過。
- **Reconsider only if**:C2b 指針切換完成、v1 normalizer 退場 ——
  屆時第四面改為監看 v2 列建構器,第五面升格為主要契約面。

## D32 — UI 執行凍結變成閘門(9/01 生效,gate 提前上線熱身) · LOCKED(2026-08-28,執行 ROADMAP/W1-4,無新裁定)

- **What**:`scripts/validate-ui-freeze.js` 進 CI。自 2026-09-01 起,動到
  `app.js` / `js/**` / `index.html` / `styles.css` 的分支,commit 訊息必須
  自稱修 bug(修 bug/fix/修正/紅燈/回歸/hotfix)或明寫「凍結例外」+理由。
  凍結日之前是報告模式(永遠 exit 0),讓大家先習慣它的存在。
- **Why**:凍結保護的不是「程式碼完美」,是 **Ting 對介面的肌肉記憶**。
  9/02 開診,那一週她在真實診間用這個殼 —— 開診第三天按鈕換位置,比按鈕
  醜三個月嚴重得多。而 UI 表面有 29,075 行、三天內被改了 14 次,靠自律
  擋不住:2026-08-28 夜裡 12 個 commit 動了渲染層,其中一個讓 main 紅了
  (G1/D31 兩個常數落在 TDZ)直到隔天才被發現。
- **誠實聲明制,不是防駭**:想繞過只要多寫一個字。它擋的是「順手改一下」
  那種無意識改動 —— 被迫在 commit 訊息裡寫下「這是 bug fix」的那一秒,
  人會重新想一次這到底是不是 bug。刻意不做白名單路徑或 diff 大小門檻:
  那些擋得住手滑,擋不住判斷失誤,而後者才是凍結真正要防的。
- **負控 3/3**:凍結後動 UI+訊息像新功能→擋;同樣改動但自稱修 bug→放行;
  凍結前同樣改動→報告模式放行。以 `FREEZE_TODAY` 環境變數模擬日期。
- **Reconsider only if**:開診首週在診間發現介面擋路 —— 那正是「凍結例外」
  這條路存在的原因,走它並記錄裁定,不是把 gate 關掉。

## D33 — 病例上雲:Cloudflare D1 為病例正本,以 Access 上鎖為前提 · LOCKED(Ting 裁定,2026-09-01 晚)

**裁定原文**:「兩個都 OK 第二週末切換可以」—— 針對 `docs/D1_MIGRATION_PLAN_2026-09-01.md` 的兩個前提與時程。
背景:她的目標從頭就是「手機跟電腦去那個網址才會同步」(見 D18 附記教訓);本機 SQLite 無法滿足,當晚已停用。

**鎖住什麼**:
1. 病例正本可以離開 Ting 的電腦,存在她 Cloudflare 帳號下的 **D1**。D7「knowledge 在 git / clinical 只在本機」
   的後半句自此修訂為「clinical 在 D1;localStorage 在切換後凍結為回滾錨(D18 原文機制)」。
2. **前提一:先上鎖。** `acuting-os.guotingru.workers.dev` 必須先套 Cloudflare Access(Ting 的 email + 一次性 PIN;
   TING_PENDING_RULINGS B3 以 (a) 結案)。Worker 對 `/__clinical/*` 必須驗 Access JWT;沒驗過 → 401、零資料。
   **上鎖未完成前,不得把任何會讀寫 D1 的程式部署到正式網址。**
3. **前提二:去識別化不變。** D1 裡只放 app 既有欄位;姓名 / 完整生日 / 電話 / 地址 / 保險號碼仍禁止
   (DEPLOYMENT.md 邊界 + D4)。
4. 契約沿用本機服務的 `/__clinical` kv 契約(backend C1–C7、`If-Match` revision、history);正本是 `clinical_kv` 的
   位元組原樣,不是關聯表(投影用本機工具從 D1 拉回來建)。
5. 時程:開診第一週(9/2–9/8)不動;目標 **9/13–14 切換**;切換前必須在 staging 走完
   雙裝置 / 雙分頁 / 斷網 / 回滾四項演練,缺一不切。

**只有在這種情況下重新考慮**:Access 無法套在該 hostname(→ 先換到可上鎖的 hostname 再談),
或法規 / 保險要求病歷不得存於第三方雲(→ 回到本機 + 手動匯出同步)。

> **附記(2026-09-02 凌晨,工程狀態)**:Ting 當晚追加「今天直接做」並授權「接管電腦、七小時」。程式在分支 `claude/d1-worker`
> 做完並在本機 Miniflare D1 + 真瀏覽器走過雙分頁演練;**main 未動**。切換 = `scripts/apply-d1-production-config.js`(寫入她的
> database_id / team domain / AUD)→ `validate-d1-deploy-gate.js`(Worker 與 index.html 宣告 meta 同進同出、無 placeholder)→ 合 main。
> 兩個實測改寫了設計:D1 多句 batch 裡條件式 UPDATE 擋不住過期寫入(改 trigger RAISE);單列 2 MB 上限(值分塊)。
> 另:Access 只能從 Worker 自己的 Access 頁籤套到 workers.dev(不能用 Self-hosted 應用);鎖上後同網址的 `previsit.html` 也會要求登入 ——
> **Ting 2026-09-02 裁定「病人自填這個功能先不要」**,previsit 跟著鎖,不另外搬。
> **事故(2026-09-02 ~19:50–22:25)**:鎖 acuting-os 一開始用的是帳號層級的「All Workers」Access 應用程式(目的地 = 全部 Workers);
> 它同時把公開主站 acuting.com 鎖住約 2.5 小時(訪客看到 Access 登入頁;play.acuting.com 在 GitHub Pages 不受影響)。
> 修法:刪除 All Workers,改為 acuting-os Worker 專屬的 Access(All traffic,AUD 換成 a2d8e3c1…,commit c4d181df)。
> 規則:**病例站的鎖只能是 Worker 專屬,永不使用帳號層級應用程式**;`scripts/canary-production-lock.js` 自此同時斷言 acuting.com / play 匿名 200。
> **改用通行碼(Ting 2026-09-02 裁定「改用通行碼:不碰 Access」)**:Cloudflare 的「Access OTP 郵件被擋」事故讓她兩個站都收不到 PIN,
>   登入只有一條路等於隨時可能把自己鎖在門外。改為 app 層通行碼:雲端只存 PBKDF2 雜湊,驗證只在 Worker,
>   通過後發 HMAC 簽章的通行證(30 天、換碼即失效)。**知識庫維持公開,只有 /__clinical/* 需要通行證** ——
>   所以「整個站被鎖住」在結構上不會再發生。設定見 docs/D1_PASSPHRASE_SETUP_2026-09-02.md;
>   閘門要求通行碼與 Access **恰好一種**,且 CLINICAL_TOKEN_SECRET 不得寫進 wrangler.jsonc(那個檔在 git 裡)。
>   強度取捨:免費方案每請求 10ms CPU,迭代只用 30,000;線上猜測由「加權長度 ≥16 的通行碼 + 每 15 分鐘 8 次」擋住。
>   誠實記下:這比 Access 弱一點(通行碼是「誰知道誰進得去」,沒有 email 身分),對單人診所 + 去識別化資料可接受。
> **回滾(2026-09-02 23:00)**:Cloudflare 自 01:33Z 起有「Access OTP 郵件被擋」事故,Ting 收不到 PIN、登不進新的 Worker 專屬 Access;
> 開診在即,以 `apply-d1-production-config.js --revert`(commit bf0a64d4)切回純靜態 + localStorage,由她在 acuting-os 的 Access 頁移除鎖。
> 雲端 D1 內容:她匯入過一份 0 筆的 JSON,無臨床資料。**D33 本身不變**,只是切換延後到事故解除。
> **重切步驟(15 分鐘)**:她 acuting-os → Access → Protect this Worker(All traffic,規則 Emails = 她)→ 我跑 canary(病例站鎖、acuting.com 公開)→
> `node scripts/apply-d1-production-config.js --database-id c96bd14b-70ed-49c1-8abf-1eeb1eac651f --team-domain https://soft-snow-1c0c.cloudflareaccess.com --aud <轉址 kid>` → 閘門 → push main。
> AUD 會隨 Access 應用程式重建而變,一律從轉址的 `kid=` 讀,不要抄舊的。
> **切換完成(2026-09-06,Ting 裁定「推」)**:main `de1c84ea`。前提從「Access 上鎖」改為「app 通行碼」
> (2026-09-02 附記),因為 repo 公開,通行碼雜湊不進 git:git 只放一次性設定碼雜湊(`CLINICAL_SETUP_*`),
> 她的通行碼在第一次開 app 時訂定、雜湊由 Worker 寫進 D1。切換當下她零病例,雲端與本機皆空,成本為零。
> 部署後探針(`canary-production-lock.js --mode passphrase`)PASS:acuting.com / play / 知識庫 200,
> `/__clinical/*` 401 + `setup_required`。合併時抓到一個新坑並補閘門:git 零衝突地把 main 的
> 「現況:純靜態」檔頭拼到 D1 設定上 —— G5 現在兩個方向都擋。上面「重切步驟」那段(Access 版)自此作廢。
> 回滾錨 main@410f7308:`wrangler.jsonc` 換回 + 拿掉 index.html 的 meta,同一個 commit。

## D34 — 病例頁改版:以病人為單位、三層標籤、ATG-1984F 代號(D32 凍結例外) · LOCKED(Ting 裁定,2026-10-29 ～ 10-31)

- **凍結例外的理由(D32 要求寫下)**:Ting 2026-10-29「我覺得這個介面很亂 應該有更好的架構去搜尋病例」、
  「增添病例跟 SOAP NOTE 之後要思考怎樣的架構跟 ux ui 更好呈現訊息 跟搜尋 往後記錄 方便」。
  開診近兩個月、病例從 1 筆變 26 筆後,原介面的實際障礙在 10/29 匯入時當場量到:窄視窗下導覽抽屜蓋住病例頁,
  她兩次按到「匯入 JSON」(那是**穴位**匯入);病例列表排在兩段介紹卡之後,要捲過兩個畫面;
  備份橫幅在 D1 上仍說「只存在本機瀏覽器」。這是肌肉記憶已經在擋路的情況,不是「順手改一下」。
- **What(結構)**:
  1. 病例列表以 **patientCode 為一列**(同代號多病例收進詳情頁分頁;無代號病例各自一列,不湊成同一人)。
  2. 搜尋分兩組:**代號/病例名稱命中**排前,**只在內文命中**排後並附「第 N 診 · 日期 · 欄位」說明列;多詞 AND。
     純函式在 `js/case-search.js`,真值表 `scripts/validate-case-search.js`(進 CI)。
  3. 工具列只留搜尋與「+ 新增病例」;匯入/匯出/診務回顧/新增 SOAP 收進「⋯ 更多」(**所有 id 不變**)。
     導覽列的穴位匯入改名「匯入穴位 JSON」。三段介紹(病歷系統/保險/生殖流程)整段原封搬到工作區之後。
- **What(三層標籤,Ting 10-31「你先幫我區分吧 哪個情況好就用哪個」由 Claude 定案)**:
  - ① **關注度**(工作流程,會變):重點 / 疑難 / 一般。用「疑難」不用「重症」——後者在醫療語境指急重症。
    只有這層用強色(列表左側色條)。重點標 ≥42 天提醒是否改回一般(重點病人該是少數、會輪替)。
  - ② **系統分類**:ICPC-2(WONCA)17 章節,可複選。選它是因為它是為**門診就診原因**設計的國際基層分類,
    且 Ting 點名的類別(肌肉骨骼 L / 內分泌 T / 情志 P)都有現成章節;中醫面由既有的「證型」欄承擔,不另開科別。
  - ③ **照護情境**:腫瘤整合照護 / 備孕 IVF / 妊娠 / 慢性疼痛 >3 月 / 兒童 / 高齡多重用藥。
    腫瘤放這層而不是 ②,因為 ICPC-2 依部位把腫瘤分在各章,而「化療中」改變的是下針方式。
  - 看診地點(Bastyr / 外部診所)是獨立欄位。紅旗 ⚑(safetyFlags)維持原樣,與標籤分開。
  - 資料:case 層新增 `attentionTier` / `attentionSince` / `icpcChapters` / `careContexts` / `clinicSite`,
    全部 additive、預設空;**空 = 未設定**,列表排在一般那層但絕不改寫成 "routine"(D4)。契約基準與 SQLite 對照表已收。
- **病人代號(Ting 10-31「ATG-1984F 這種可以」)**:族裔字母 + 姓名縮寫 + "-" + 出生年 + 性別。
  出生年取代年齡,代號十年後不用改。新增病例時代號會解析並**只在欄位空著時**建議帶入性別/出生年;
  舊格式代號照收(不猜)。已告知 Ting 縮寫+出生年+性別+族裔組合的再識別風險,她選擇保留可辨識性。
  順帶修掉:表單過去沒有「出生年」欄,只有年份的病例第一次編輯存檔就被清空(10/28 往返測試抓到)。
- **Reconsider only if**:列表一次超過 ~200 位病人(屆時考慮虛擬捲動與伺服端查詢);或 Ting 要把中醫科別
  與 ICPC-2 並列(加一個章節→科別的對照即可,資料欄不必改)。

## D35 — 病例標題標準:★ 顯示代號 性別/年齡 ❤️ 🌙(取代 D34 的標籤與代號格式) · LOCKED(Ting 裁定,2026-11-02)

- **凍結例外的理由(D32)**:Ting 2026-11-02 交來 *AcuTing OS Clinical Case Labeling Standard*,要求病例列表、詳情、
  SOAP 頁統一同一套標題,並「整合一下 統一這樣標註」。D34 的關注度 / ICPC-2 / ATG-1984F 上線兩天、**正式站 26 筆
  一筆都還沒標**(量過:attentionTier 0、icpcChapters 0),此時換掉不需搬任何資料。
- **標題格式**:`[★/☆/✨] [顯示代號] [性別/年齡] [主❤️] [次❤️…] [🌙]` + 主訴,例 `★ AQZ F/41 🧡 💜 🌓`。
  由欄位自動產生(`js/case-search.js` 的 `caseLabel` / `caseLabelText`),列表、詳情、SOAP 對話框共用,不手打。
  - ❤️ `categoryPrimary` 1 個 + `categorySecondary` 最多 2 個(不含主類別),十類代碼見 `CASE_CATEGORIES`。
  - ★ `caseHighlight`:important / notable / routine。🌙 `treatmentStage`:new / active / followup / closed。
  - **沒確認就不顯示**:星星、月亮空值不畫;舊 `status` 欄(空值預設 active)不當作「已確認治療中」。
    設月亮時同步舊 status(followup → paused),讓舊消費端(主要病例挑選等)不脫節。
  - 🚩 紅旗(safetyFlags)維持獨立欄位,不與三層混用。
- **代號(Ting 指出「出生年 vs 年齡」要分開)**:
  - **顯示代號** `displayCode` = 族群字母 + 名姓縮寫(AQZ),給人看、**不唯一**、只填已確認的。
  - **性別/年齡** 顯示時從 sex 與 birthYearMonth / birthYear 計算,不寫進代號(年齡會變)。
  - **永久鍵** 仍是 `patientCode`(→ patients.id),新病人由系統產生 `PT-` + 6 碼亂數 —— 不是縮寫、不是年齡(標準第 5 條)。
    既有 26 位的舊代號照當永久鍵;改顯示代號不動永久鍵,所以不會把病人拆成兩個(這是比 D34 安全的地方:
    D34 的 ATG-1984F 本身就是永久鍵,換代號 = 換 patientId)。
- **分類建議**:依主訴/病例名稱關鍵字,只顯示建議與理由(命中的字),她按了才寫入;🖤 複雜不在建議裡(標準第 8 條)。
- **保留不刪**:D34 的 `attentionTier` / `attentionSince` / `icpcChapters` 留在資料契約(只准加),畫面不再讀寫,
  表單存檔時原值照留。`careContexts`、`clinicSite` 照舊。
- **資料**:case 層新增 `displayCode` `categoryPrimary` `categorySecondary` `caseHighlight` `treatmentStage`
  (additive、預設空);schema.sql +4 欄 +1 表(投影 31 → 32 張),SQLite 對照表、fixture、契約基準一併收。
- **未做(標準第 9 條)**:匯出 / 分享給外部 AI 時改用隨機去識別化 Case ID —— CARE 草稿本來就不帶 patientCode/caseTitle;
  其他匯出路徑另案。
- **Reconsider only if**:顯示代號撞號多到列表分不清(屆時在列上加永久編號後四碼);或她要按中醫科別另開一層。

## D36 — 藥櫃:科學中藥 / 水藥庫存與開藥紀錄(D32 凍結例外) · LOCKED(Ting 裁定,2026-11-03)

- **凍結例外的理由(D32)**:Ting 2026-11-03 要一套「這幾年自用、以後開診所沿用」的中藥庫存系統 —— 有時間、有量、開封時間、
  美金價格算到每克、品牌、購買地、產地;補貨與過期提醒;回台灣或去中藥行時馬上知道要買什麼;
  加上「看我開藥的時間、病症、用量,對應同一個病人或同一種病症」,用來複習開藥水平。先做原型(claude.ai artifact)給她審,
  她回「好 開始做進系統」。
- **結構(照專業藥局)**:品項主檔 → 批次(批號 / 效期 / 開封日 / 美金價格 / 地點)→ 異動帳 **只加不改**
  (入庫 +、用量 −、盤點調整 ±、報廢 −),庫存一律從帳加總。FEFO:已開封先用完,再用效期最早的。
  補貨點 = 日均用量 ×(補貨天數 + 安全天數),日均至少看 30 天;★ 常用另有硬門檻 20 g。
  開封後期限依劑型(科中 24 月、水藥 36 月、其他 12 月),品項可另設。
- **開藥紀錄只給「自家」病人**:Bastyr 與外部診所走他們的藥房,不扣她家的藥。病例頁只有看診地點 = 自家的病例
  出現「藥櫃開藥」區塊與「+ 開藥」;開方時帶入顯示代號、性別/年齡、病症、類別、證型,存 caseId 連回病例。
  開方整張先檢查庫存,任何一味不夠就整張拒絕。
- **儲存**:跟病例同一個雲端 kv(AcuTingClinicalBackend.readKey / writeKey,key `acuting-herb-inventory-v1`),
  同一個通行碼、同一個全域 revision —— 實測藥櫃寫入後病例照常存(同一分頁共用 revision);另一裝置剛寫過 → 409、零寫入、重讀提示。
  開藥紀錄含病人顯示代號與病症,所以**不**放 localStorage(只有沒有雲端服務的 file:// 開法才退回本機)。
  不屬於病例資料契約(D12/D30),不進 SQLite 投影。
- **知識庫連結**:建立品項時依名稱對 ACUTING_KNOWLEDGE 的方劑 / 中藥,存 knowledgeId;點藥名用 openKnowledgeRecord 直接開那張卡。
- **未做**:每天自動寄 email(★ 常用低於 20 g)—— 要 Worker 排程 + Cloudflare 寄信綁定(只能寄到驗證過的收件人 = 她自己),
  需要她在 Cloudflare 開 Email Routing;現在採購清單頁先顯示那封信的內容。
- **Reconsider only if**:品項多到單一 kv 值逼近 D1 分塊上限(現在一筆帳約 200 bytes,一萬筆約 2 MB,分塊會接住);
  或開診所後要多人同時開方(屆時帳改成一筆一列、不再整本覆寫)。

## D37 — 半年開藥回顧與科中採購建議(D32 凍結例外) · LOCKED(Ting 指示,2026-11-14)

- **凍結例外的理由(D32)**:Ting 2026-11-14:「這幾年根據病歷記錄來診所多半是怎樣的病人、會開藥是怎樣的病人,
  依症狀開的藥、常用藥和方劑,決定兩三年後訂購的科學中藥粉」;「訂一個每半年的提醒,系統提示半年接觸的病例、
  有開藥的病例跟開的藥方,還有用量推薦,例如 200 g 一罐的科學中藥可以採購約多少罐」;
  「藥櫃是我自己用的推薦,記錄的病例是學校跟診所的病例,分開推薦購買」。
- **兩條線,分開算**(藥櫃頁新分頁「半年回顧」):
  - **學校與診所** = 病歷(`clinicSite ≠ home`)。開方幾乎都是自由文字的科中複方比例(「桂枝湯 40、止嗽散 40、
    清燥救肺湯 20;每次 5 g,一天三次」—— 數字是份數),`js/rx-profile.js` 解析出每味的份數與每天總量。
  - **藥櫃** = 自用與自家病人,直接用藥櫃帳的實際用量(D36 的 `usageG`,撤銷的方不算);建議再買 = 同樣用量再一段期間、
    扣掉現在可用的,換成整罐(罐的克數用品項自己的包裝)。
- **誠實規則(憲法 §二.4)**:份數、每次幾克、一天幾次、天數只用原文寫了的。**病歷從來沒記天數**(2026-11-06 匯出實測 0/16),
  所以「每張方平均開幾天」與「沒寫服法時一天算幾克」是**她自己填的採購假設**,存在藥櫃設定(`settings.rxReview`);
  沒填之前罐數一律顯示 —,不替她猜。「單位原文未記」不換算克數;中英並列只算中文那份(英文是翻譯)。
  沒有就診日期的 SOAP 不算進任何期間,也不拿建立日期頂替(那是匯入那天,不是看診那天),畫面照實說有幾筆。
- **建議的藥方 = 她病例裡實際開過的方**,依張數與病人數排序;不是 AI 依症狀推薦的處方。
  (證型卡的代表方可以當參考,但 2026-11-06 只有 1/54 筆 SOAP 有結構化證型,現在做出來是空的 —— 不做。)
- **半年提醒**:從沒看過 = 現在就提醒;按「我看過了」記下日期,滿 182 天再提醒。首頁一條**不黏頂**的橫幅(上面兩條備份 /
  筆記橫幅是 sticky,三條黏在一起會互相蓋住)+ 藥櫃頂端一格。雲端還沒接上時不畫(不出現假提醒),「這次先不要」只藏到重新整理。
- **不存病人資料**:全部即時從記憶體裡的病例與藥櫃算;只存三個假設與上次看過的日期。複製出去的 CSV 不含病人。
- **藥名對知識庫**:`buildResolver`(畫面與測試共用)收 name_zh / 中文別名 / 拼音 / 英文名,退役卡不收;
  通用簡稱只收沒歧義的(麥冬→麥門冬、天冬→天門冬)。「芍藥」分不出白芍赤芍、「膽南星」是天南星的另一個炮製品 —— 都不硬對。
- **閘門**:`scripts/test-rx-profile.js` 61 條真值表進 CI(突變測試 7/7 抓到)。
- **Reconsider only if**:病歷開始記天數(屆時天數假設只當後備);或她開診所後要依預估門診量放大推估;
  或要每半年自動寄信(與 D36 的每日 email 同一個 Cloudflare 寄信綁定)。

## D38 — 病例西醫層:檢查卡 `exam.*`、用藥清單沿用 `agentExposures`、中西藥交互「只列配對與來源」 · ACCEPTED(Claude 設計 2026-11-24;Ting 2026-11-25 核准原話:「Approve D38」)

- **背景**:Ting 2026-11-24 要把西醫檢查、藥理、中西藥交互放進病例 —— 很多病人(IVF、腸胃病、憂鬱、癌症)用藥複雜,
  而且看過「一個基本骨科檢查就能及早轉 MRI,卻扎了好幾週」的例子。設計全文 `docs/CLINICAL_WESTERN_LAYER_DESIGN.md`;
  數字用 `node scripts/report-clinical-western-inventory.js` 重現(量測版本 `cfeff188`)。
- **What(提案鎖住的部分)**:
  1. **新命名空間 `exam.*` / `examcluster.*`**(檢查程序,不是診斷實體,所以不違反 D11)。
     「支持哪個診斷」只連 `cond.*`;**AM 線 §2.6 草案裡的 `injury.*` 不建**(會變成第五套診斷命名空間)。
     邊存在檢查卡上,病症卡的「相關檢查」由建置推出來(D13)。檔案放 `data/exams/clinical_exams.json`。
  2. **陽性 ≠ 診斷**;`if_positive.action_tier` 沿用紅旗登錄的轉診分級(`emergency_referral｜urgent_referral｜routine_referral`,加 `monitor`),
     **沒有具名來源就不存在**;敏感度/特異度沒有具名研究就是 null。
  3. **用藥清單不另建**:沿用 D17 §5 的 `case.agentExposures`,只加 additive 欄位
     (`agentType: herbal`、`scheduleType`、`scheduleText`、`lastDoseApprox`、`nextDoseApprox`、`prescriberText`)。
     病人層級的清單用推的(同 patientCode 的病例聯集,衝突就標出來),不搬資料。
  4. **交互作用:兩個儲存處,一個推導出來的索引**。標籤來源留在 `drug.*.herb_drug_interactions_graded`;
     非標籤來源放新檔 `data/pharmacology/herb_drug_edges.json`(`hde.*`);建置時合成同一種形狀的 `interactionIndex`,
     **畫面只讀索引**。兩個軸:`direction`(`caution`/`co_use_claim`)× `evidence_level`;`co_use_claim` 永遠不進警示區。
  5. **系統只列配對與來源,不判斷嚴重度、不擋處方、不跳視窗**;「沒命中」寫「已比對 N 條,沒有符合,不代表安全」,
     「無交互作用」字樣不准出現。這是修改 `app.js` 補充劑安全備註「不做交互作用比對」的立場 —— 需 Ting 明確點頭。
  6. 「扎了幾週沒進步」的轉診提醒,**門檻只能是 Ting 自己設的數字**(畫面標「你的設定」),系統不自訂臨床門檻。
  7. **紅旗組合 `rfp.*`**(新命名空間,檔案 `data/pathology/red_flag_patterns.json`):一組症狀/檢查/年齡/情境/用藥旗標
     → 懷疑的 `cond.*` + 登錄同一套轉診分級;每筆必須有來源。**與凍結的 Safety Layer Phase 1 並排**:可引用 `rf.*`,
     不改它、不進它的驗證器。命中不自動寫進 `safetyFlags`。
  8. **名稱是屬性、代碼是鍵**:`cond.*` / `drug.*` 加 `name_history`(同一形狀);改顯示名稱前必須先把舊名搬進歷史(閘門擋)。
     第一個實例:PCOS → PMOS(Lancet 2026-05-12;ICD 預計 2028)。
  9. **過期是缺陷**:離線閘門 `validate-source-freshness.js` 依 `last_checked` × 來源查核週期計缺陷進 ratchet,
     **掛在 validate.yml 既有的每週排程**,不另開排程;連網比對 `watch-sources.js` 不進 CI,只產生待審佇列,從不自動改卡。
     授權不允許轉載的來源(MSK About Herbs、NatMed、MedlinePlus 的 ASHP 藥物說明)只能記「查過、日期、連結」。
  10. **檢查卡第一批的範圍與順序 = SWCS2 Lab 50 項**(Ting 2026-11-24 核准原話:「Use those 50」)。每張卡記
      `curriculum_refs: ["swcs2_lab#N"]`;卡片文字從公開來源寫,校內講義不進 repo;課程用名與文獻用名不同時兩個都留(`aliases`)。
      (2026-11-24 先核准這一點;2026-11-25 整份 D38 核准。)
- **UI 凍結(D32)**:第 0 期起每個動 `js/**` 的 commit 都是凍結例外,commit 訊息附 Ting 核准原話。
- **不重開 Safety Layer Phase 1**;這是另一條線。
- **Reconsider only if**:檢查卡需要連到尚未存在的解剖層(屆時 `exam.*` 加 `muscle_ids`,不改 `supports_condition_ids`);
  或要依證據等級自動算嚴重度(要先有來源本身給的分級,不由系統推)。

## D39 — 病例資料契約:中醫辨證與針灸優先,六類來源 + 一個學習層 · ACCEPTED(Claude 設計 2026-12-09;Ting 看過示範病例的修改預覽後核准原話:「方向對,繼續」)

Context: Ting 的 `AcuTing_OS_TCM_First_Clinical_Standard_v2.md`(2026-12-09)與她的話:「架構最重要就是中醫診斷 跟針灸穴位治療」
「所以病例很混亂」。量到的亂源(12/08 匯出,94 筆 SOAP):針灸分組寫在手法欄 46 筆、計費碼在督導問題欄 36 筆 / 計畫欄 14 筆、
草稿待核標記混在臨床欄位 31 筆、結構化證型 1/91。全文:`docs/CLINICAL_RECORD_CONTRACT.md`。

1. **六類來源**:`recorded / ai_learning / preceptor_teaching / student_observation / knowledge_reference / verification_needed`。
   每則臨床內容只屬於一類;標籤一定是文字,不靠顏色。
2. **紀錄層沿用現有欄位,不加分析欄位。** 醫師辨證在 `tcmPattern / treatmentPrinciple`(與病例 `tcmPatterns / easternDiseases`),
   實際治療在 `pointsUsed / modalities / technique / formulaHerbs`。`tcmPatternSelections` 只連醫師寫的、唯一對得上一張卡的證型(D17 §6)。
3. **只新增一個學習層**:雲端 key `acuting-case-learning-v1`,以 SOAP id 為鍵,一筆一個 `{ section, source, en, zh, … }`。
   AI 辨證、配穴解析、方證、教學、觀察、問診、待確認都放這裡;SOAP 一個字不改,刪掉學習層病歷不受影響。
   信心度只用質性 `supported / possible / insufficient`,不准數字。
4. **針灸分組是從原文解析出來的視圖,不另存。** 共用解析器 `js/acu-sets.js`;結果只畫畫面與產生 `acupointLinks`,從不寫回 `pointsUsed`。
5. **交接檔 v1 不變**,之後加選填 `learning`;實作並通過往返測試之前,AI 分析留在 `Clinical_Master.md`(REVIEW_ONLY)。
   匯入器把「v1 清單以外的 note key」從靜默丟掉改成報錯。
6. **舊病例整理**:唯讀盤點 → 欄位層級預覽 → Ting 核准一批 → 交給登入病例視窗寫入(主線不寫病例) → 前後比對。搬欄位先搬再改。
- **待 Ting 決定**:既有病歷裡的 CPT 與保險資訊刪除或標「行政·非臨床」;學習層內容的產生者(暫照 Standard v2:ChatGPT 產、Claude 驗證)。
- **Reconsider only if**:學習層需要跨病例查詢(屆時再拆表,不回頭塞進 SOAP);或醫師開始在病歷寫結構化辨證(那就是 recorded,直接進紀錄層)。

## D40 — 考綱標記(board axis)欄位格式:產生檔 `data/exams/board_tags.json`,與課程軸分開 · ACCEPTED(Claude 設計 2026-12-16;Ting 2026-12-16 核准原話:「D40 核准」)

Context: 量到的現況(2026-12-16 main)——同一件事「這筆在不在 NCBAHM 2026 考綱裡」散在 7 種欄位、形狀各異,彼此矛盾:
方劑 `on_board_list` 178(已由 validate-formula-board-list 對 Appendix C 鎖住)、`ncbahm_2026_official` 57(3 筆不在考綱、124 筆考綱方沒標)、
`exam_rating` 58(同 3 筆宣稱「官方大綱必考」)、`nccaom_high_yield` 192(41 筆不在考綱、0 筆有來源,卻印在方劑列表卡上);
中藥 `ncbahm_2026_official` 48/304;穴位、西藥用 `exam_star` / `board_priority`(課件星號,不是考綱)。課程軸則已由 D38 §10 定為
`curriculum_refs: ["swcs2_lab#N"]`。

1. **兩條軸分開,永不混寫。** 課程軸 = 學校課件(`curriculum_refs`,D38 §10,不變);考綱軸 = NCBAHM 官方考綱。課程節點不是考綱節點,
   課件星號(`exam_star`、`board_priority`)不得當成考綱宣稱。
2. **考綱軸存在一個產生檔 `data/exams/board_tags.json`**,以紀錄 id 為鍵:`{ id, tags: [{ exam, node, entry, basis, match, alias_basis? }] }`。
   由 `scripts/build-board-tags.js` 從 `curriculum/board/*.md` 考綱副本與正典紀錄產生,不手改;CI 跑 `--check`,過期或被手改就紅。
   不把考綱欄位寫進每張卡(避免第八種形狀,也避免合併時被整檔覆蓋)。
3. **`basis` 兩種**:`appendix_listed`(考綱的窮舉清單逐條對上,機器可驗)與 `topic_mapped`(domain 節點的主題對照,需人工審,第二期)。
   `match` 兩種:`pinyin`(拼音或其中一個「/」分隔寫法完全相等)與 `alias`(寫在產生器別名表、每筆附理由)。**不准模糊比對**;
   一條對到兩筆就停手要求寫成別名;別名指向退役或不存在的 id 就停手。
4. **對不上的考綱條目列在 `unmatched`**——那是內容缺口(缺卡),不是錯誤。退役重複卡是否等於考綱條目屬於裁定,未裁前不寫別名。
5. **既有布林旗標是衍生值,不是第二個正本。** `on_board_list === true` ⇔ 方劑在 board_tags 的 CH Appendix C;中藥 `ncbahm_2026_official` 只准標在
   board_tags 有 CH Appendix A 的紀錄上。`nccaom_high_yield`、`exam_rating` 沒有來源,不得再當考綱宣稱(清理另開批次,先讀渲染端)。
6. **解析器只有一支**:`scripts/lib/ncbahm-ch-appendix-c.js`(`parseAppendix("A"|"C")`,預期 304 / 181,不符就停手;處理跨行英文名、巢狀括號、三行頁尾)。
7. **渲染**:畫面只讀 bundle 裡的 `boardTags`(core 分片),不讀 staging;查不到 = 不顯示考綱標記,不准用 `exam_star` 之類頂替。UI 由 Codex 做。

- **第一期已做**:CH Appendix A 304/304、Appendix C 179/181,共 484 筆紀錄;缺卡 2:Gui Zhi Jia Long Gu Mu Li Tang、Juan Bi Tang。
  Ling Jiao Gou Teng Yin → `formula.ling_jiao_gou_teng_tang`(Ting 2026-12-16 原話:「羚角鉤藤飲跟湯是同一首方」),湯卡 `on_board_list` 隨之改 true。
  別名表在 `scripts/lib/ncbahm-ch-appendix-c.js` 的 `ALIASES`,產生器、方劑旗標修正器、validate-formula-board-list 共用。
- **第二期(2026-12-21,架構已上;內容對照未審)**:解析器 `scripts/lib/ncbahm-outline-lists.js`。ACPL Appendix A 27/28(缺卡:Jianqian)、BIO Appendix A 條目 55/118 +
  括號舉例 72/110(其餘多是「Thyroid disorders」這種類別名,不自動對)、BIO Appendix C 舉例 18/35。舉例用 `example_of` 標明;英文名相等的 `match` 值是 `name`。
  ACPL/BIO 附錄原文寫「not exclusively limited to」,**不是窮舉**,畫面不得顯示「不在考綱」。BIO Appendix B 是藥物類別,只列不標,等 P12 分類落庫後對 `drugclass.*`。
  別名可以指到別類的卡(2026-12-23:Dysuria → 症狀卡 `sym.dysuria`);名稱比對仍只在該附錄自己的類別裡做。
  P06 Track A 的 domain 對照改存 `data/exams/board_topic_map.json`(300 列,全部 draft;3 個退役證型 id 已改指正名、28 個過期 exam id 用課程編號對回);
  只有 `approved` 且寫了 `approved_by` 的列會變成 `topic_mapped` 標記。
- **Reconsider only if**:考綱改版(換副本、重跑產生器、`outline_version` 換新);或需要逐卡人工覆寫考綱標記(那時才加一個手寫的覆寫檔,仍不寫進卡片)。

## D41 — 病人衛教(P08 / R4):掛在 AVS v3 上,不另建系統;一本臨床狀態帳 · ACCEPTED(Claude 設計 2026-12-22;Ting 2026-12-24 看過原型後核准原話:「核准 D41」)

全文:`docs/PATIENT_EDUCATION_CONTRACT.md`;可執行版 `scripts/patient-education-contract.js`。Production Authorization = NOT_GRANTED。

**核准的範圍是下面七條架構。** 不含:任何衛教內容、正式開放給病人、Mode B 開關。這三件各自要另外核准。

1. 衛教選擇存在 `soap.avsSnapshots[]`,追蹤用下一次 SOAP 的既有欄位;不新開病例或選擇紀錄表。
2. 疾病用既有 `cond.*`,功能限制放 `functionalStatus`,只有當下安全狀態與醫囑才是 `safety.*`。八個提案收 4、退 4。
3. 臨床狀態一本帳 `case.clinicalStates[]`,append-only;「有」要有確認人與理由才能解除;不知道一律擋。
4. DOMS 不是疾病,不建 `cond.doms`;新卡只有 `cond.rhabdomyolysis` 與 `sym.myalgia`,走一般 `add_record` 審核。
5. 外部 AI:Mode A(無字插圖)為預設;Mode B(整張海報草稿)受控、預設關。兩者都用允許清單,收不到病例資料。
6. 8 個語言;沒經合格譯者審過的翻譯不給病人,也不默默改印英文。
7. `edu.*` 集合開檔時整筆列為安全層,要 SOL 與臨床安全兩個核准。

**2026-12-25 Ting 裁定:Mode B 維持關閉。** R4、P23 不因同日的治理授權取得上線權限;`patient_education` 的正式建置與畫面接線保持隔離,
直到內容雙審、`SAFETY_COLLECTIONS` 註冊(已完成)與 Ting 上線授權三項都齊。

**2026-12-28 Ting 授權上線**(原話:「做進正式網站」):結帳視窗可以選衛教並列印,只含核准紀錄對得上的主題。
其中三個主題(下背痛、頭痛、經痛)依 Ting 2026-12-25「不審 直接過」沒有 SOL 審,核准紀錄有寫明。同時核准可以自己挑主題、回答先不存進病例。Mode B 仍然關閉。

## D42 — 理學檢查分兩層:Core Exam 50 固定,Clinical Extension 另外算 · ACCEPTED(Antigravity 提案 2026-12-24;Ting 2026-12-25 核准:「SWCS Two-Tier Architecture — APPROVED」)

Context: D38 §10 只收 SWCS2 Lab 50 項。P22 送來 10 張課件以外、臨床常用的檢查,當時因為超出範圍全退。提案原文在分支
`antigravity/p22-swcs-clinical-integration-20261223` @ `65f8f540` 的 `swcs_two_tier_architecture_proposal.json`。

1. **Core Exam = 50 項,分母固定。** 就是 D38 §10 那 50 張,名單不因擴充而變。
2. **Clinical Extension = 9 項候選**(2026-12-29 更正,原寫 10),自己的統計與學習進度:Neer、Hawkins-Kennedy、Jobe、Lachman、Thessaly、Phalen、腕部 Tinel、10 g 單絲、128 Hz 音叉。
   Spurling 不另立卡:SOL 2026-12-28 核准去重,就是 Core 的 `exam.cervical_compression`(別名搜得到)。
3. **兩層不混算。** Extension 不進 Core 的成績、完成率、考試範圍。Extension 卡不寫 `curriculum_refs: swcs2_lab#…`(`validate-study-cee.js` 靠這個字首認 Core)。
4. **核准的是架構。** 10 張可以進 SOL 內容與臨床安全審核;沒核准的不入正式庫。
5. **第一張 Extension 入庫之前**,Claude 要先加 `tier` 欄位(`core_exam` / `clinical_extension`)、讓 `validate-exam-standard.js` 收得下第二層、讓學習中心的分母只算 Core,並附「加一張 Extension,Core 仍是 50」的測試。
   **2026-12-29 已做**:`tier` 必填;`node scripts/validate-exam-standard.js` 分開報 Core 50/50 與 Extension 0;`node scripts/test-exam-tiers.js` 用 9 張合成延伸卡測,Core 畫面與題庫不變。9 張真卡都還沒入庫。學習中心的「臨床延伸」區塊交 Codex。
- **Reconsider only if**:學校改 SWCS2 Lab 的項目,或要開第三層(SWCS1 技能、SWCS3 檢驗)。
