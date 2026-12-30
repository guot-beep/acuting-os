/* AcuTing OS — Clinical Store(Phase C 薄 repository 層,2026-08-12)
 *
 * 這一層存在的唯一理由:讓 Clinical UI 不再直接摸 localStorage,之後換
 * SQLite / D1 / 任何後端時只換 backend,不重寫 UI(SPRINT brief Phase C;
 * SQLite 實裝明確不在 9/5 範圍 —— 見 docs/MIGRATION_LOCALSTORAGE_TO_SQLITE.md)。
 *
 * 邊界(跟 app.js 的分工,故意的):
 *   - 這裡只管「原始 JSON 進出後端」+ 純函式查詢/變更助手。
 *   - normalize(normalizeClinicalCase/normalizeSoapNote)留在 app.js —— 那是
 *     資料契約層,不是儲存層;store 不重複它,也絕不半套地另寫一份。
 *   - 這檔案沒有任何 DOM 依賴,可以被 node 直接 require 做測試。
 *
 * Append-only 不變量(AUDIT_PHASE_B_2026-08-12 B-1 的機器強制面):
 *   applyExposureChange() 是「改 ledger 現況」唯一被認可的路徑 —— 它同時
 *   append 事件與更新快照,回傳新物件,從不就地改動,也沒有任何刪改事件的
 *   API。UI 程式碼一律經過它;直接改 row 欄位 = 違規,validator/audit 抓。
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "acuting-clinical-cases-v1";

  /* 後端介面:{ read(): string|null, write(serialized: string): void }。
   * 未來的 SQLite/D1 adapter 實作同介面(或直接改成 async 版本時,load/save
   * 的呼叫點只有 app.js 兩處 seam,遷移面已經縮到最小)。 */
  const localStorageBackend = {
    read() { return global.localStorage.getItem(STORAGE_KEY); },
    write(serialized) { global.localStorage.setItem(STORAGE_KEY, serialized); }
  };

  let backend = localStorageBackend;

  /* Pointer-aware runtime contract(2026-08-11,INDEPENDENT_AUDIT 修復;
   * 待 Codex R9 覆核)。切換前(pointer 缺席/v1):行為與從前逐位元相同。
   * 切換後(pointer === "v2"):
   *   - load() 讀 STAGING envelope 的 .cases;envelope 缺失/毀損 = THROW
   *     (fail-loud —— 靜默回 v1 會造成雙世界分叉,靜默回 [] 會讓下一次
   *     save 清空真資料;兩種靜默都比爆炸更危險)。
   *   - save() 更新 envelope.cases、同步既有 Patient 的 caseIds、把「沒有
   *     Patient 的新 patientCode」記進 envelope.pending_patient_codes ——
   *     不在同步路徑鑄造 patient id(sha256 是 async;臨床存檔不等雜湊)。
   *     UI 存檔後呼叫 syncPendingPatients() 補建。
   *   - v1 key 在 v2 模式下永不再寫 —— 它從切換那一刻起是凍結的回滾備份。 */
  /* R9 gate A:pointer 讀取是明確三態,絕不吞例外。只有「可靠讀到 absent/
   * v1」才走 v1;讀取例外或非法值一律 throw —— 猜錯世界比爆炸更危險。 */
  function readPointerState() {
    let v;
    try { v = readKey(POINTER_KEY); }
    catch (e) { throw new Error("clinical-store: POINTER read failed (" + e.message + ") — refusing to guess the active world; no v1/staging write will occur."); }
    if (v === null || v === undefined || v === "" || v === "v1") return "v1";
    if (v === "v2") return "v2";
    throw new Error(`clinical-store: POINTER holds invalid value "${v}" — refusing to guess the active world.`);
  }
  function activeIsV2() { return readPointerState() === "v2"; }

  /* R9 gate C:runtime 與 migration 共用唯一 id 推導(同鹽同前綴)。 */
  async function canonicalPatientIdOf(code, sha256hex) {
    return "patient." + (await sha256hex("acuting-patient:" + code)).slice(0, 12);
  }

  /* R11-E3:runtime_revision 型別鐵則 —— 缺席合法(migration-era);存在
   * 就必須是 safe integer ≥ 1。字串 "2" 會讓 (rev||0)+1 變成 "21" 字串
   * 串接,整個 revision 語義崩壞,所以在讀取邊界就擋。 */
  function assertRevisionShape(env, context) {
    if (env.runtime_revision === undefined || env.runtime_revision === null) return;
    if (!Number.isSafeInteger(env.runtime_revision) || env.runtime_revision < 1) {
      throw new Error(`clinical-store: runtime_revision has invalid type/value ${JSON.stringify(env.runtime_revision)} (${context}) — must be a safe integer >= 1 or absent`);
    }
  }

  /* R14-H1:唯一的 minimum-envelope 形狀驗證器 —— load/save 邊界、restore
   * 的 incoming、restore 的 active 三處共用同一把尺。任何一項不合格的
   * envelope 都不得作為讀寫對象或比較基準。 */
  function minimumEnvelopeShapeError(env) {
    if (!env || typeof env !== "object" || Array.isArray(env)) return "not a plain object";
    if (env.schema_version !== 2) return `schema_version is ${JSON.stringify(env.schema_version)} (must be 2)`;
    if (!env.journal || typeof env.journal !== "object" || Array.isArray(env.journal)) return "journal missing or not a plain object";
    if (!Array.isArray(env.patients)) return "patients is not an array";
    if (!Array.isArray(env.cases)) return "cases is not an array";
    if (env.pending_patient_codes !== undefined && env.pending_patient_codes !== null && !Array.isArray(env.pending_patient_codes)) return "pending_patient_codes present but not an array";
    if (env.runtime_revision !== undefined && env.runtime_revision !== null
        && (!Number.isSafeInteger(env.runtime_revision) || env.runtime_revision < 1)) return `runtime_revision invalid (${JSON.stringify(env.runtime_revision)})`;
    return null;
  }

  /* PHI-safe 解析失敗描述(Codex P4 seam HIGH-1 修復,2026-08-12)。
   *
   * `JSON.parse` 的錯誤訊息會**內嵌一段原始輸入**(V8:`Unexpected token 'x',
   * "PATIENT_SE"... is not valid JSON`)。這些 throw 的訊息會被 app 的 load
   * catch 放進 alert、也會被 W1 patient view 印到頁面 —— 於是壞掉的病歷儲存
   * 內容會直接顯示在螢幕上。fail-loud 是對的,但**錯誤輸出不得攜帶內容**。
   *
   * 因此:一律不轉述 parser 訊息。只給診斷得上、又不含內容的事實 ——
   * 哪一個 key、多少位元組。長度不是 PHI,卻足以分辨「空字串」「被截斷」
   * 「整份還在但格式壞」三種情況。 */
  function parseFailureDetail(raw) {
    const bytes = typeof raw === "string" ? raw.length : 0;
    return `unparseable JSON, ${bytes} char(s) present (內容不轉述,避免病歷資料出現在錯誤訊息)`;
  }

  /* 上面那個 helper 只在「我記得要用它」的地方生效。HIGH-1 修的是 load 路徑,
   * 但 migration/verify 路徑還有五處裸 `JSON.parse`,而它們的外層 catch 會把
   * `e.message` 串進 failures —— 於是被繞過的正是同一個洞:
   *   executeMigration  JSON.parse(existing) / JSON.parse(rawText)
   *   verifyStagingObject / verifyStaging / buildMigrationPlan
   * 這些吃的都是病歷原文。與其逐處審「這個 catch 會不會轉述」,不如讓
   * 「原始 parser 訊息不可能逸出這個檔案」變成結構上為真:所有解析走這裡,
   * 由 scripts/validate-clinical-store-phi-boundary.js 擋住新的裸 parse。 */
  function parseJsonOrThrow(raw, label) {
    try {
      return JSON.parse(raw);
    } catch (e) {
      throw new Error(`clinical-store: ${label} is CORRUPT (${parseFailureDetail(raw)})`);
    }
  }

  function readStagingEnvelopeOrThrow(context) {
    const raw = readKey(STAGING_KEY);
    if (!raw) throw new Error(`clinical-store: pointer=v2 but staging envelope is MISSING (${context}) — refusing v1 fallback to prevent silent fork. Run rollback or restore.`);
    let env;
    try { env = JSON.parse(raw); } catch (e) { throw new Error(`clinical-store: pointer=v2 but staging envelope is CORRUPT (${context}): ${parseFailureDetail(raw)}`); }
    const shapeErr = minimumEnvelopeShapeError(env);
    if (shapeErr) throw new Error(`clinical-store: pointer=v2 but staging envelope shape is invalid (${context}): ${shapeErr}`);
    return env;
  }

  function load() {
    if (activeIsV2()) {
      const cases = readStagingEnvelopeOrThrow("load").cases;
      lastSyncedRaw = readKey(STAGING_KEY);                       // 樂觀鎖基準(走 seam)
      return cases;
    }
    const saved = backend.read();
    lastSyncedRaw = saved;                                        // 樂觀鎖基準(null 也算)
    if (!saved) return [];
    // R15(Dry Clinic #9):v1 與 v2 同等 fail-loud。「不存在→[]」是新機;
    // 「存在但壞→丟錯」—— 靜默回 [] 會讓下一次 save 把還救得回來的原始
    // 位元組永久蓋掉(2026-08-11 演練中真實發生,靠未重載分頁才救回)。
    let parsed;
    try {
      parsed = JSON.parse(saved);
    } catch (e) {
      throw new Error(`clinical-store: v1 store present but CORRUPT (${parseFailureDetail(saved)}) — 拒絕載入。原始位元組仍在 localStorage["${STORAGE_KEY}"],請先匯出備份再修復;在此之前任何存檔都會被唯讀保護擋下`);
    }
    if (!Array.isArray(parsed)) {
      throw new Error(`clinical-store: v1 store present but has invalid shape (${typeof parsed}, expected array) — 拒絕載入。原始內容仍在 localStorage["${STORAGE_KEY}"],請先匯出備份再修復`);
    }
    return parsed;
  }

  /* save() 與 renamePatientCodes() 共用:把 cases 放進 envelope、重算 Patient↔Case 隸屬、
   * revision +1、單一 writeKey。呼叫端已做過 assertOwnsWrite 並讀好 env。 */
  function writeEnvelopeWithCases(env, cases) {
      env.cases = cases;
      // Patient↔Case 同步:既有 patient 的 caseIds 重算(patientCode 隸屬);
      // case.patientId 對得上的維持;沒有 patient 的 code 進 pending 清單。
      const byCode = new Map(env.patients.map((p) => [p.patientCode, p]));
      for (const p of env.patients) p.caseIds = [];
      const pending = new Set();
      for (const c of cases) {
        const code = String(c.patientCode || "").trim();
        // R9 gate C:blank code 強制 patientId=null(stale FK 違反
        // verifyStagingObject 的 blank→null invariant,不得保留)。
        if (!code) { c.patientId = null; continue; }
        const p = byCode.get(code);
        if (p) { p.caseIds.push(c.id); c.patientId = p.id; }
        // R10-D1:pending 態的 case 明確 patientId=null(而非殘留舊值/
        // undefined)—— verifier 承認「code ∈ pending 且 patientId=null」
        // 為唯一合法 transient,export 出的 pending envelope 才可還原。
        else { pending.add(code); c.patientId = null; }
      }
      env.pending_patient_codes = [...pending].sort();
      // R9 gate C:runtime revision — 每次寫入遞增;syncPendingPatients 以
      // 「await 全部完成後重讀+同步套用」消除 lost-update,revision 供偵測。
      const nextRevision = (env.runtime_revision || 0) + 1;
      // R12-F2:revision 上界 fail-closed —— overflow 時零寫入丟錯,
      // 不產生「寫一次就自鎖」的 staging(load 端型別契約會拒讀它)。
      if (!Number.isSafeInteger(nextRevision) || nextRevision < 1) {
        throw new Error("clinical-store: runtime_revision overflow/invalid (next=" + nextRevision + ") — write refused (F2 fail-closed)");
      }
      env.runtime_revision = nextRevision;
      env.last_runtime_save_at = new Date().toISOString();
      writeKey(STAGING_KEY, JSON.stringify(env));   // 單一 setItem = 原子替換
  }

  function save(cases) {
    // 樂觀鎖:任何寫入之前先確認沒有別的分頁在本分頁載入之後寫過(見 writeKey 上方)
    assertOwnsWrite(cases);
    if (activeIsV2()) {
      const env = readStagingEnvelopeOrThrow("save");
      writeEnvelopeWithCases(env, cases);
      return;
    }
    const serialized = JSON.stringify(cases, null, 2);
    backend.write(serialized);
    lastSyncedRaw = serialized;   // v1 不走 writeKey,基準要自己同步
  }

  /* 病人編號轉換(2026-11-20;規則與預覽在 js/patient-id-migration.js)。
   * cases = 已經換好 patientCode 的整份病例;renames = [{from, to}];
   * idByCode = Map(新編號 → canonicalPatientIdOf(新編號)),呼叫端先 await 算好 ——
   * 這個函式本身全同步、單一 writeKey,跟 save() 一樣原子。
   *
   * 為什麼不能直接 save():v2 的 patient.id 是 patientCode 的雜湊(R10-D3 immutable 契約)。
   * 直接 save 會讓舊病人物件留下 caseIds=[] 的空殼、新編號進 pending、再鑄一位新病人 ——
   * 病人層的欄位(含遷移時人工裁決過的 fields/adjudicationsApplied)全留在空殼上。
   * 這裡改成「同一個病人物件換 id 與 code」,舊的 id/code 記在 renamedFrom。
   * 任何檢查不過 = throw,零寫入。v1 世界沒有病人層,就是一般 save()。 */
  function renamePatientCodes(cases, renames, idByCode) {
    const list = Array.isArray(renames) ? renames : [];
    const froms = new Set(), tos = new Set();
    for (const r of list) {
      const from = String((r && r.from) || "").trim(), to = String((r && r.to) || "").trim();
      if (!from || !to || from === to) throw new Error("renamePatientCodes: each rename needs a distinct non-blank from/to — write refused");
      if (froms.has(from) || tos.has(to)) throw new Error("renamePatientCodes: duplicate from/to in renames — write refused");
      froms.add(from); tos.add(to);
    }
    if (!list.length) throw new Error("renamePatientCodes: nothing to rename — write refused");
    for (const c of cases) {
      if (froms.has(String(c.patientCode || "").trim())) throw new Error("renamePatientCodes: a case still carries an old code — write refused");
    }
    if (!activeIsV2()) { save(cases); return { ok: true, world: "v1", rekeyed: 0 }; }
    assertOwnsWrite(cases);
    const env = readStagingEnvelopeOrThrow("renamePatientCodes");
    const byCode = new Map(env.patients.map((p) => [String(p.patientCode || "").trim(), p]));
    const byId = new Map(env.patients.map((p) => [p.id, p]));
    const moves = [];
    for (const r of list) {
      const from = String(r.from).trim(), to = String(r.to).trim();
      if (byCode.has(to)) throw new Error(`renamePatientCodes: new code "${to}" already belongs to patient ${byCode.get(to).id} — write refused`);
      const p = byCode.get(from);
      if (!p) continue;   // 還在 pending 的病人:下面重算隸屬時新編號自然進 pending,syncPendingPatients 補鑄
      const newId = idByCode && typeof idByCode.get === "function" ? idByCode.get(to) : undefined;
      if (typeof newId !== "string" || !/^patient\.[0-9a-f]{12}$/.test(newId)) throw new Error(`renamePatientCodes: no canonical id supplied for "${to}" — write refused`);
      const clash = byId.get(newId);
      if (clash && clash !== p) throw new Error(`renamePatientCodes: canonical id ${newId} for "${to}" collides with patient code "${clash.patientCode}" — write refused`);
      moves.push({ p, from, to, newId });
    }
    const at = new Date().toISOString();
    for (const m of moves) {
      m.p.renamedFrom = (Array.isArray(m.p.renamedFrom) ? m.p.renamedFrom : []).concat([{ patientCode: m.from, id: m.p.id, at }]);
      m.p.id = m.newId;
      m.p.patientCode = m.to;
    }
    writeEnvelopeWithCases(env, cases);
    return { ok: true, world: "v2", rekeyed: moves.length };
  }

  /* 存檔後補建 pending 病人(async — sha256 與遷移同款 deterministic id)。
   * 冪等:pending 清空即 no-op。UI fire-and-forget 呼叫,失敗不影響已存病歷
   * (cases 已落盤;病人補建下次再試)。 */
  async function syncPendingPatients(sha256hex) {
    if (!activeIsV2()) return { ok: true, created: 0 };
    // R9 gate C(lost-update 消除):所有 await(雜湊)先完成,之後才重讀
    // 最新 envelope 並「同步、不間斷」地套用+寫回 —— JS 單執行緒下,同步
    // 區段內不可能插入其他 save,stale-envelope 覆寫在結構上不可能發生。
    // 雜湊以 code 為輸入、deterministic,先算後用不影響正確性。
    const first = readStagingEnvelopeOrThrow("syncPendingPatients:prefetch");
    const prefetchCodes = first.pending_patient_codes || [];
    if (!prefetchCodes.length) return { ok: true, created: 0 };
    const idByCode = new Map();
    for (const code of prefetchCodes) idByCode.set(code, await canonicalPatientIdOf(code, sha256hex));
    // ---- 從這裡到 writeKey 全同步,絕無 await ----
    const env = readStagingEnvelopeOrThrow("syncPendingPatients:apply");
    const codes = (env.pending_patient_codes || []).filter((c) => idByCode.has(c));
    const leftover = (env.pending_patient_codes || []).filter((c) => !idByCode.has(c));  // await 期間新出現的 code 留給下一輪
    if (!codes.length) return { ok: true, created: 0, deferred: leftover.length };
    const derived = derivePatientsFromCases(env.cases);
    const existingIds = new Set(env.patients.map((p) => p.id));
    let created = 0;
    for (const code of codes) {
      const d = derived.find((p) => p.patientCode === code);
      if (!d) continue;
      const id = idByCode.get(code);
      // R9 gate C:collision fail-closed —— 同 id 已存在但 code 不同 = 截斷
      // 雜湊撞車,拒絕鑄造(code 留在 pending,人工處理),絕不寫入重複 id。
      const clash = env.patients.find((p) => p.id === id);
      if (clash && clash.patientCode !== code) {
        leftover.push(code);
        // 不寫病人編號:console 會被截圖、貼給別人。要知道是哪一位,看 pending_patient_codes。
        console.error(`syncPendingPatients: patient id collision at ${id} — minting refused, 1 code left pending`);
        continue;
      }
      if (existingIds.has(id)) continue;   // 已存在同 code 同 id:冪等
      d.id = id;
      env.patients.push(d);
      existingIds.add(id);
      for (const c of env.cases) if (String(c.patientCode || "").trim() === code) c.patientId = id;
      created++;
    }
    env.pending_patient_codes = leftover.sort();
    const nextRevision = (env.runtime_revision || 0) + 1;
      // R12-F2:revision 上界 fail-closed —— overflow 時零寫入丟錯,
      // 不產生「寫一次就自鎖」的 staging(load 端型別契約會拒讀它)。
      if (!Number.isSafeInteger(nextRevision) || nextRevision < 1) {
        throw new Error("clinical-store: runtime_revision overflow/invalid (next=" + nextRevision + ") — write refused (F2 fail-closed)");
      }
      env.runtime_revision = nextRevision;
    writeKey(STAGING_KEY, JSON.stringify(env));
    return { ok: true, created, deferred: leftover.length };
  }

  function makeId(prefix) {
    return `${prefix}.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 8)}`;
  }

  /* initial_recorded(SOL Phase C review item 2):intake 當下病人「已經在用」
   * 的藥/暴露,第一筆事件不是 started(那會謊報開始時間)而是 initial_recorded
   * ——「我們從這一刻開始知道」。規則:post-D17 新建的 snapshot 必須帶一筆
   * started 或 initial_recorded 初始事件(createExposure 強制);legacy 資料的
   * events=[] 保持原樣 —— 那是「完整歷史未被記錄」的誠實標記,絕不回填假事件。 */
  const AGENT_EVENT_TYPES = new Set(["started", "initial_recorded", "stopped", "dose_changed", "frequency_changed", "status_changed", "confirmed_unchanged"]);
  const ENV_EVENT_TYPES = new Set(["started", "initial_recorded", "stopped", "certainty_changed", "timing_changed", "confirmed_unchanged"]);

  /* 唯一認可的 ledger 變更路徑。
   * exposure:現有 ledger row(agentExposures[] 或 environmentalExposures[] 的
   * 一筆);event:{eventType, visitId?, doseText?, frequencyText?, status?,
   * certainty?, timing?, effectiveApprox?, note?}。
   * 回傳【新物件】:events 多一筆(append,絕不動舊事件),快照欄位只被
   * event 帶了值的欄位更新(空字串=「這個事件沒改它」,不覆寫)。 */
  function applyExposureChange(exposure, event, kind) {
    const isEnv = kind === "environmental";
    const allowed = isEnv ? ENV_EVENT_TYPES : AGENT_EVENT_TYPES;
    if (!event || !allowed.has(event.eventType)) {
      throw new Error(`applyExposureChange: invalid eventType "${event && event.eventType}" for ${isEnv ? "environmental" : "agent"} exposure`);
    }
    const stamped = {
      id: makeId("expevt"),
      visitId: String(event.visitId || ""),
      eventType: event.eventType,
      effectiveApprox: String(event.effectiveApprox || ""),
      note: String(event.note || ""),
      createdAt: new Date().toISOString(),
      ...(isEnv
        ? { certainty: String(event.certainty || ""), timing: String(event.timing || "") }
        : { doseText: String(event.doseText || ""), frequencyText: String(event.frequencyText || ""), status: String(event.status || "") })
    };
    const next = { ...exposure, events: [...(exposure.events || []), stamped] };
    // 快照更新:只有事件帶值的欄位;changeSinceLast 永遠反映最後一次事件。
    if (!isEnv) {
      if (stamped.doseText) next.doseText = stamped.doseText;
      if (stamped.frequencyText) next.frequencyText = stamped.frequencyText;
      if (stamped.status) next.status = stamped.status;
      if (stamped.eventType === "started" && !next.startApprox) next.startApprox = stamped.effectiveApprox;
      if (stamped.eventType === "stopped" && !next.stopApprox) next.stopApprox = stamped.effectiveApprox;
    } else {
      if (stamped.certainty) next.certainty = stamped.certainty;
      if (stamped.timing) next.timing = stamped.timing;
    }
    next.changeSinceLast = stamped.eventType === "confirmed_unchanged" ? "unchanged" : stamped.eventType;
    if (stamped.visitId) next.lastConfirmedVisitId = stamped.visitId;
    return next;
  }

  /* 新 ledger row 的唯一認可建立路徑:強制第一筆事件(started 或
   * initial_recorded),讓「post-D17 新資料必有事件史」成為 API 保證而不是
   * UI 紀律。fields 不可帶 events —— 事件只能從 initialEvent 進。 */
  function createExposure(fields, initialEvent, kind) {
    if (!initialEvent || (initialEvent.eventType !== "started" && initialEvent.eventType !== "initial_recorded")) {
      throw new Error('createExposure: initialEvent must be "started" or "initial_recorded"');
    }
    const { events, ...rest } = fields || {};
    return applyExposureChange({ ...rest, events: [] }, initialEvent, kind);
  }

  /* Codex 重審 gate#1:append-only 的結構化比對器 —— 單一來源,R8 CLI 與
   * app import merge guard 都用這個。舊版把 event id 串成字串再 startsWith,
   * 產生兩類 false negative:evt-1 → evt-10 被當前綴;同 id 原地改寫 payload
   * 也放行。這裡改成逐 index 結構相等:before 的每一筆事件,id 與 canonical
   * payload 都必須與 after 同位置完全一致,新事件只能接在尾端。直接比
   * canonical JSON 而不是 hash —— 等價且零碰撞。 */
  function canonicalEventPayload(ev) {
    const keys = ["eventType", "visitId", "doseText", "frequencyText", "status", "certainty", "timing", "effectiveApprox", "note", "createdAt"];
    return JSON.stringify(keys.map((k) => [k, String((ev && ev[k]) ?? "")]));
  }

  function exposureHistoryExtends(beforeRow, afterRow) {
    const b = beforeRow.events || [], a = afterRow.events || [];
    if (a.length < b.length) return { ok: false, reason: `history truncated (${b.length} → ${a.length} events)` };
    for (let i = 0; i < b.length; i++) {
      if (String(b[i].id || "") !== String(a[i].id || "")) {
        return { ok: false, reason: `event #${i} id changed ("${b[i].id}" → "${a[i].id}")` };
      }
      if (canonicalEventPayload(b[i]) !== canonicalEventPayload(a[i])) {
        return { ok: false, reason: `event #${i} ("${b[i].id}") payload rewritten in place` };
      }
    }
    return { ok: true };
  }

  /* 臨床狀態帳本 append-only:原有每一列都要以同樣內容、同樣順序留在最前面,只能往後加。
   * 少一列「有」,下次重放就可能變成「沒有」或「不知道」,所以改寫與截斷一律拒絕。 */
  function clinicalStatesExtend(before, after) {
    const b = before || [], a = after || [];
    if (a.length < b.length) return { ok: false, reason: `clinical states truncated (${b.length} → ${a.length})` };
    const row = (e) => JSON.stringify(["key", "state", "asOf", "visitId", "source", "confirmedBy", "reason"].map((k) => String((e && e[k]) ?? "")));
    for (let i = 0; i < b.length; i++) if (row(b[i]) !== row(a[i])) return { ok: false, reason: `clinical state #${i} rewritten in place` };
    return { ok: true };
  }

  /* Clinical 契約不變量(Codex audit §2/§4)——單一來源:
   * scripts/validate-clinical-invariants.js(CI)與 app.js 的 import 前驗證
   * 都呼叫這裡,規則只寫一份。回傳 {failures:[], warnings:[]}。 */
  function checkClinicalInvariants(cases) {
    const failures = [], warnings = [];
    for (const c of cases || []) {
      const label = c.id || "(no id)";
      for (const note of c.soapNotes || []) {
        const sel = note.tcmPatternSelections || [];
        const ids = new Set();
        let primaries = 0;
        for (const e of sel) {
          if (ids.has(e.patternId)) failures.push(`${label}/${note.id}: duplicate patternId ${e.patternId} (R3)`);
          ids.add(e.patternId);
          if (e.isPrimary) primaries++;
          const role = String(e.role || "");
          if (role === "primary" && !e.isPrimary) failures.push(`${label}/${note.id}/${e.patternId}: role=primary but isPrimary=false (R1)`);
          if (role !== "primary" && role !== "" && e.isPrimary) failures.push(`${label}/${note.id}/${e.patternId}: role=${role} but isPrimary=true (R2)`);
          if (role === "") warnings.push(`${label}/${note.id}/${e.patternId}: legacy empty role (R4)`);
        }
        if (primaries > 1) failures.push(`${label}/${note.id}: ${primaries} primary patterns in one visit (R3)`);
        for (const f of note.lifestyleFactors || []) {
          const fid = String(f.factorId || "");
          if (fid && !fid.startsWith("life.")) failures.push(`${label}/${note.id}: lifestyle factorId "${fid}" outside life.* (R7)`);
        }
      }
      for (const [kind, allowed, rows] of [["agent", AGENT_EVENT_TYPES, c.agentExposures || []], ["environmental", ENV_EVENT_TYPES, c.environmentalExposures || []]]) {
        for (const row of rows) {
          const evs = row.events || [];
          if (evs.length && evs[0].eventType !== "started" && evs[0].eventType !== "initial_recorded") {
            failures.push(`${label}/${kind}/${row.id || row.agentId || row.exposureId}: first event "${evs[0].eventType}" not started|initial_recorded (R5)`);
          }
          for (const ev of evs) {
            if (!allowed.has(ev.eventType)) failures.push(`${label}/${kind}: eventType "${ev.eventType}" not in ${kind} whitelist (R6)`);
          }
        }
      }
    }
    return { failures, warnings };
  }

  /* ---- 純查詢助手(Patient Now / Over Time 與 Phase E 走查都吃這些) ---- */

  function getCurrentExposures(caseObj) {
    return (caseObj.agentExposures || []).filter((e) => e.status === "current" || e.status === "prn");
  }

  function getExposureTimeline(exposure) {
    return [...(exposure.events || [])].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  }

  /* metric 軌跡:跨 visits 取同一 metricId 的數值,依 visitDate(缺則
   * visitNumber)排序 —— 「pain 8→7→5→4」的資料來源。 */
  function getOutcomeHistory(caseObj, metricId) {
    return (caseObj.soapNotes || [])
      .map((note) => {
        const hit = (note.outcomeMetrics || []).find((m) => m.metricId === metricId);
        return hit ? { visitId: note.id, visitDate: note.visitDate || "", visitNumber: note.visitNumber || "", valueNumber: hit.valueNumber, relatedSymId: hit.relatedSymId || "" } : null;
      })
      .filter(Boolean)
      .sort((a, b) => (a.visitDate && b.visitDate) ? a.visitDate.localeCompare(b.visitDate) : Number(a.visitNumber || 0) - Number(b.visitNumber || 0));
  }

  /* 生活型態軌跡:同 factorId 跨 visits 的行(sleep 5h→6h→7h)。 */
  function getLifestyleHistory(caseObj, factorId) {
    return (caseObj.soapNotes || [])
      .map((note) => {
        const hit = (note.lifestyleFactors || []).find((f) => f.factorId === factorId);
        return hit ? { visitId: note.id, visitDate: note.visitDate || "", valueNumber: hit.valueNumber, unit: hit.unit, valueText: hit.valueText } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.visitDate.localeCompare(b.visitDate));
  }

  /* ---- Phase C2a:Patient 衍生層(read-only,不落盤) --------------------
   * 現況:patientCode 在 app 裡有唯一性 guard(一 code 一 case),所以它事實上
   * 已經是 patient 身分鍵,且每個 case 都帶著它 —— FK 早就存在,只是沒有實體。
   * C2a 只做「從 cases 衍生 Patient 視圖」的純函式:零持久化、零遷移、零
   * 真實資料風險。C2b(Codex audit 之後)才做:patients 落盤、多 case 共用
   * patientCode 的 guard 語意調整、case 建立時的 patient picker。
   * 衝突原則(D4):同 code 多 case 欄位不一致時,取 updatedAt 最新的非空值,
   * 但把全部相異值記進 conflicts —— 衍生層記錄分歧,不消滅分歧。 */
  /* Codex 審計 HIGH#8 修正(docs/AI_REVIEW_FEEDBACK.md §8):
   * 1) 補 birthYear —— legacy case 只有 birthYear 沒有 birthYearMonth,漏了它
   *    抬升時這個值就永久丟失。
   * 2) set-like 欄位(raceEthnicity)canonicalize 後再比 —— [a,b] 與 [b,a]
   *    是同一事實,不是 conflict;但 winner 保留原順序,不重排使用者輸入。
   * 3) conflict entry 帶 {value, caseId, updatedAt} 來源 —— 沒有出處的
   *    conflict 清單無法人工裁決。
   * 4) 缺 timestamp 或同 timestamp 時不自動選 winner —— latest-wins 需要
   *    「latest」真實存在;比不出先後就把欄位留空 + needsReview,輸出人工
   *    裁決清單,絕不假裝知道答案(D4)。 */
  /* 衛教契約 §4 的三個「人」層物件欄位。沒有值時**整個鍵不出現**(不是 ""),
   * 這樣沒填過的舊病例,推導出來的 patient 與 migration plan 跟加欄位之前逐位元組相同。 */
  const PATIENT_OBJECT_FIELDS = ["functionalStatus", "handoutPreference", "foodPreference"];
  /* 合併匯入:備份裡的空白是「那時還沒問」,不是「改成沒有」,不能洗掉已經回答過的。
   * 溫覺兩邊的列都留:只要有一列 impaired 就照樣擋,寧可多擋。 */
  function keepAnswered(current, incoming) {
    const cur = current || {}, inc = incoming || {}, out = { ...cur };
    for (const k of Object.keys(inc)) {
      if (k === "thermalSensation") {
        const rows = [...(cur[k] || []), ...(inc[k] || [])], seen = new Set();
        out[k] = rows.filter((r) => { const id = JSON.stringify([r.site, r.state, r.asOf]); return !seen.has(id) && seen.add(id); });
      } else if (Array.isArray(inc[k]) ? inc[k].length : inc[k]) out[k] = inc[k];
      else if (!(k in out)) out[k] = inc[k];
    }
    return out;
  }
  const PATIENT_FIELDS = ["birthYearMonth", "birthYear", "sex", "genderIdentity", "raceEthnicity", "raceEthnicityDetail", "occupation", "allergyStatus", "allergies", ...PATIENT_OBJECT_FIELDS];
  const SET_LIKE_FIELDS = new Set(["raceEthnicity"]);

  // 物件欄位:鍵排序、空值不算;全空 = 沒填過。"unknown" 是問過的答案,不是空。
  function canonicalObject(v) {
    if (Array.isArray(v)) return v.map(canonicalObject).filter((x) => x !== undefined).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    if (!v || typeof v !== "object") return v === "" || v === null ? undefined : v;
    const out = {};
    for (const k of Object.keys(v).sort()) {
      const x = canonicalObject(v[k]);
      if (x !== undefined && !(typeof x === "object" && !Object.keys(x).length)) out[k] = x;
    }
    return out;
  }

  function canonicalValue(field, raw) {
    const v = raw ?? "";
    if (PATIENT_OBJECT_FIELDS.includes(field)) return JSON.stringify(canonicalObject(v) ?? "");
    if (SET_LIKE_FIELDS.has(field) && Array.isArray(v)) return JSON.stringify([...v].map(String).sort());
    return JSON.stringify(v);
  }
  function isEmptyCanonical(cv) { return cv === '""' || cv === "[]" || cv === "{}" || cv === "0" || cv === "null"; }

  function derivePatientsFromCases(cases) {
    const byCode = new Map();
    for (const c of cases || []) {
      const code = String(c.patientCode || "").trim();
      if (!code) continue;                      // 無 code 的 case 不屬於任何 patient,誠實跳過
      if (!byCode.has(code)) byCode.set(code, []);
      byCode.get(code).push(c);
    }
    return [...byCode.entries()].map(([code, group]) => {
      const sorted = [...group].sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
      const patient = { patientCode: code, caseIds: sorted.map((c) => c.id), caseCount: sorted.length, conflicts: {}, needsReview: [] };
      for (const f of PATIENT_FIELDS) {
        const nonEmpty = sorted
          .map((c) => ({ caseId: c.id, updatedAt: String(c.updatedAt || ""), value: c[f] ?? "", canonical: canonicalValue(f, c[f]) }))
          .filter((e) => !isEmptyCanonical(e.canonical));
        const distinct = [...new Set(nonEmpty.map((e) => e.canonical))];
        if (distinct.length === 0) { if (!PATIENT_OBJECT_FIELDS.includes(f)) patient[f] = ""; continue; }
        if (distinct.length === 1) { patient[f] = nonEmpty[0].value; continue; }
        // 真 conflict:記錄全部來源。
        patient.conflicts[f] = nonEmpty.map((e) => ({ value: e.value, caseId: e.caseId, updatedAt: e.updatedAt }));
        const candidates = nonEmpty.filter((e) => e.canonical !== nonEmpty[0].canonical);
        const top = nonEmpty[0];
        const rival = candidates[0];
        // winner 只在「最新那筆有真實 timestamp 且嚴格晚於對手」時成立。
        if (top.updatedAt && rival && rival.updatedAt && top.updatedAt > rival.updatedAt) {
          patient[f] = top.value;
        } else {
          patient[f] = "";
          patient.needsReview.push(f);
        }
      }
      return patient;
    });
  }

  /* ---- Patient Longitudinal Workspace W1(docs/PATIENT_WORKSPACE_DESIGN_v1.md
   * §1)the ONE bridge:UI 只認這個出口,不知道自己活在哪個世界。
   * 切換前(v1/absent):即時 derive(不落盤)。切換後(v2):讀 staging
   * envelope 的 patients(syncPendingPatients 寫入的 canonical-id 版)。
   * 純加法 —— 不改動上面 derivePatientsFromCases 或任何既有函式一個字;
   * 複用 readStagingEnvelopeOrThrow 走同一套 fail-loud 邊界(envelope 缺失/
   * 毀損一樣 throw,不靜默回空清單)。零寫入:只讀,不碰 backend/writeKey。 */
  function getPatientsView(cases) {
    if (activeIsV2()) return readStagingEnvelopeOrThrow("getPatientsView").patients;
    return derivePatientsFromCases(cases);
  }

  /* M3 對策:pending_patient_codes 的唯讀出口。
   * 症狀來源:病例存檔是同步的,病人 id 鑄造是 async(sha256)。若雜湊失敗
   * (file:// 下 crypto.subtle 不可用、collision fail-closed、envelope 讀取
   * 例外),code 會留在 pending —— 病例存進去了,病人列表卻看不到那個人,而
   * 唯一的痕跡只有 console.error。「少一個病人」和「還沒建過病人」在畫面上
   * 長得一模一樣,這正是最危險的靜默失敗。
   * 出口與 getPatientsView 同一套 fail-loud 邊界:v2 才有意義,envelope 毀損
   * 一樣 throw(呼叫端的 try/catch 會把它渲染成既有的錯誤區塊),絕不回空陣列
   * 假裝佇列是乾淨的。v1/absent 沒有這個機制,回空陣列是事實而非猜測。 */
  function getPendingPatientCodes() {
    if (!activeIsV2()) return [];
    return [...(readStagingEnvelopeOrThrow("getPendingPatientCodes").pending_patient_codes || [])];
  }

  /* ---- C2b P3:shadow writer(Codex P3 規格,docs/AI_REVIEW_FEEDBACK.md)----
   * 鐵律:
   *   1. v1 key 永不寫。這個區塊唯一可寫的 keys = STAGING_KEY 與 POINTER_KEY
   *      (白名單,rollback 也只准刪這兩個)。
   *   2. executeMigration 冪等:staging 已存在且 source_sha256+migration_version
   *      相同 → 回報 creates/updates/deletes = 0/0/0,不動任何東西。
   *   3. pointer 只在 verifyStaging 全綠後才准切;任何錯誤/中斷都不會留下
   *      指向半成品的 pointer(先寫 staging、驗證、最後一步才寫 pointer)。
   *   4. case 物件從 raw 原樣攜帶(絕不 normalize —— HIGH#6),只additive加
   *      patientId FK。
   * hasher 由呼叫端注入(node: crypto;browser: subtle wrapper)—— store 本體
   * 保持零依賴。 */
  const STAGING_KEY = "acuting-clinical-v2-staging";
  const POINTER_KEY = "acuting-clinical-active";
  const CANDIDATE_KEY = "acuting-clinical-v2-staging-candidate";

  /* Codex C2B-R5 P3.3 修正:plan 生成搬進 store(單一來源)。
   * migrate-c2b.js 的 CLI 委派這裡;app 的 v2 匯入驗證也用這裡 —— 同一個
   * deterministic plan,兩個消費者,不可能漂移。sha256 以 async 函式注入
   * (node 包同步 crypto;browser 用 crypto.subtle)。純函數:無 Date.now、
   * 無 Math.random,同 source 必得同 plan。 */
  async function buildMigrationPlan(rawText, adjudications, sha256) {
    const patientIdOf = async (code) => "patient." + (await sha256("acuting-patient:" + code)).slice(0, 12);
    const cases = parseJsonOrThrow(rawText, "v1 snapshot (buildMigrationPlan)");
    if (!Array.isArray(cases)) throw new Error("raw snapshot must be a JSON array of cases");
    const caseIds = new Set();
    for (const c of cases) {
      if (caseIds.has(c.id)) throw new Error(`duplicate case id in source: ${c.id} — migration cannot proceed`);
      caseIds.add(c.id);
    }
    const codeByPid = new Map();
    for (const c of cases) {
      const code = String(c.patientCode || "").trim();
      if (!code) continue;
      const pid = await patientIdOf(code);
      if (codeByPid.has(pid) && codeByPid.get(pid) !== code) throw new Error(`patient id collision: "${codeByPid.get(pid)}" and "${code}" both map to ${pid}`);
      codeByPid.set(pid, code);
    }
    const derived = derivePatientsFromCases(cases);
    const patients = [];
    for (const p of derived) {
      const fields = Object.fromEntries(PATIENT_FIELDS.filter((f) => f in p).map((f) => p.needsReview.includes(f) ? [f, null] : [f, p[f]]));
      const applied = [];
      for (const adj of adjudications || []) {
        if (adj.patientCode === p.patientCode && p.needsReview.includes(adj.field)) {
          fields[adj.field] = adj.value;
          applied.push({ field: adj.field, value: adj.value, reason: String(adj.reason || "") });
        }
      }
      patients.push({
        id: await patientIdOf(p.patientCode),
        patientCode: p.patientCode, caseIds: p.caseIds, caseCount: p.caseCount,
        fields, conflicts: p.conflicts,
        needsReview: p.needsReview.filter((f) => !applied.some((a) => a.field === f)),
        adjudicationsApplied: applied
      });
    }
    const caseAssignments = [];
    for (const c of cases) {
      const code = String(c.patientCode || "").trim();
      caseAssignments.push({ caseId: c.id, patientCode: code, patientId: code ? await patientIdOf(code) : null });
    }
    const blankCodeCases = caseAssignments.filter((a) => !a.patientId).map((a) => a.caseId);
    const reviewQueue = patients.filter((p) => p.needsReview.length || Object.keys(p.conflicts).length);
    const enc = typeof TextEncoder !== "undefined" ? new TextEncoder().encode(rawText).length : rawText.length;
    return {
      migration_version: "c2b-1",
      source_sha256: await sha256(rawText),
      source_bytes: enc,
      counts: { cases: cases.length, soapNotes: cases.reduce((s, c) => s + (Array.isArray(c.soapNotes) ? c.soapNotes.length : 0), 0), patients: patients.length, blankCodeCases: blankCodeCases.length, conflictPatients: reviewQueue.length },
      patients, caseAssignments, blankCodeCases,
      manualReviewQueue: reviewQueue.map((p) => ({ patientId: p.id, patientCode: p.patientCode, needsReview: p.needsReview, conflicts: p.conflicts }))
    };
  }

  /* Codex R5 修正 gate:v2 匯入唯一認可路徑 —— 非 active candidate → 以
   * 「當下 v1 raw + 重建的 deterministic plan」做完整 verifyStaging → 全綠才
   * 原子替換 active staging。任何失敗:active staging/pointer 原封不動。 */
  /* R9 gate D:runtime-era envelope(runtime_revision ≥ 1)的自洽性驗證。
   * 切換後的合法備份含 runtime 新增/編輯的病例,「等同凍結 v1 plan」在
   * 定義上不可能成立 —— 改驗自身完整性,標準不降:
   *   1. patients↔cases 雙向 referential integrity(與 verifyStagingObject
   *      同款斷言:nonblank code → patientId 存在且 code 相符;blank →
   *      null;patient.caseIds 與反向指集合完全相等;patient id 唯一)。
   *   2. case id 唯一。
   *   3. R1-R7 臨床不變量(checkClinicalInvariants)。
   *   4. 若現有 active staging 存在:逐 case 逐 exposure append-only
   *      (exposureHistoryExtends)—— 匯入的備份不得截斷現存歷史。
   *   5. pending_patient_codes 自洽(非空字串、無已存在 patient 的 code)。 */
  async function verifyRuntimeEnvelope(env, sha256hex, currentValidated) {
    const failures = [];
    const pendingSet = new Set(env.pending_patient_codes || []);
    const pById = new Map();
    const byNormCode = new Map();
    for (const p of env.patients) {
      if (pById.has(p.id)) failures.push(`duplicate patient id ${p.id}`);
      pById.set(p.id, p);
      // R10-D4:duplicate normalized patientCode = Patient 分裂,必拒。
      const nc = String(p.patientCode || "").trim();
      if (byNormCode.has(nc)) failures.push(`duplicate patientCode "${nc}" across patients ${byNormCode.get(nc)} and ${p.id}`);
      byNormCode.set(nc, p.id);
      // R10-D3:immutable ID 契約 —— id 必須等於 canonical 推導,竄改必拒。
      if (sha256hex) {
        const expected = await canonicalPatientIdOf(nc, sha256hex);
        if (p.id !== expected) failures.push(`patient ${p.id}: id does not match canonical derivation for code "${nc}" (expected ${expected})`);
      }
    }
    const caseIds = new Set();
    const casesByPatient = new Map();
    for (const c of env.cases) {
      if (caseIds.has(c.id)) failures.push(`duplicate case id ${c.id}`);
      caseIds.add(c.id);
      const code = String(c.patientCode || "").trim();
      if (!code) {
        if (c.patientId !== null && c.patientId !== undefined) failures.push(`case ${c.id}: blank patientCode but patientId "${c.patientId}" (must be null)`);
        continue;
      }
      // R10-D1:唯一合法 transient —— code 在 pending 清單且 patientId=null
      // (export 於 sync 前是合法狀態;還原後由 syncPendingPatients 收尾)。
      if (c.patientId === null || c.patientId === undefined) {
        if (!pendingSet.has(code)) failures.push(`case ${c.id}: nonblank code "${code}" has null patientId but code is NOT in pending_patient_codes`);
        continue;
      }
      if (!pById.has(c.patientId)) { failures.push(`case ${c.id}: patientId "${c.patientId}" does not resolve`); continue; }
      if (pById.get(c.patientId).patientCode !== code) failures.push(`case ${c.id}: patientCode "${code}" != patient ${c.patientId} code "${pById.get(c.patientId).patientCode}"`);
      if (!casesByPatient.has(c.patientId)) casesByPatient.set(c.patientId, new Set());
      casesByPatient.get(c.patientId).add(c.id);
    }
    for (const p of env.patients) {
      const expected = casesByPatient.get(p.id) || new Set();
      const actual = new Set(p.caseIds || []);
      if (expected.size !== actual.size || [...expected].some((id) => !actual.has(id))) {
        failures.push(`patient ${p.id}: caseIds ${JSON.stringify([...actual].sort())} != cases pointing to it ${JSON.stringify([...expected].sort())}`);
      }
    }
    const inv = checkClinicalInvariants(env.cases);
    for (const f of inv.failures || []) failures.push(`invariant: ${typeof f === "string" ? f : JSON.stringify(f)}`);
    // R11-E4:pending 集合必須與「nonblank code 且 patientId=null 的 case
    // code 集合」精確互等 —— ghost code、漏列、重複、已有 Patient 全都拒。
    const pendingList = env.pending_patient_codes || [];
    const pendingNorm = pendingList.map((c) => String(c || "").trim());
    if (new Set(pendingNorm).size !== pendingNorm.length) failures.push("pending_patient_codes contains duplicates");
    const nullFkCodes = new Set(env.cases
      .filter((c) => String(c.patientCode || "").trim() && (c.patientId === null || c.patientId === undefined))
      .map((c) => String(c.patientCode).trim()));
    for (const code of pendingNorm) {
      if (!code) failures.push("pending_patient_codes contains blank code");
      else if (env.patients.some((p) => p.patientCode === code)) failures.push(`pending code "${code}" already has a patient`);
      else if (!nullFkCodes.has(code)) failures.push(`pending code "${code}" has NO matching null-FK case (ghost entry)`);
    }
    for (const code of nullFkCodes) {
      if (!pendingNorm.includes(code)) failures.push(`case code "${code}" has null patientId but is MISSING from pending_patient_codes`);
    }
    // append-only vs 現有 active staging(存在才比;wipe 後還原無比較基準)。
    // R13-G2:比較基準由呼叫端(restoreV2Envelope)傳入 —— 它已對 active
    // 做過 corrupt/shape 三態驗證;這裡不再自行吞錯重讀(吞錯 = corrupt
    // active 被靜默當 absent,append-only 防線形同虛設)。
    const current = currentValidated;
    if (current && Array.isArray(current.cases)) {
      const newById = new Map(env.cases.map((c) => [c.id, c]));
      for (const oldCase of current.cases) {
        const newCase = newById.get(oldCase.id);
        if (!newCase) { failures.push(`case ${oldCase.id} present in current staging but missing from imported envelope (history truncation)`); continue; }
        const states = clinicalStatesExtend(oldCase.clinicalStates, newCase.clinicalStates);
        if (!states.ok) failures.push(`case ${oldCase.id}: ${states.reason}`);
        for (const kind of ["agentExposures", "environmentalExposures"]) {
          const oldRows = oldCase[kind] || [];
          const newRows = new Map((newCase[kind] || []).map((r) => [r.id, r]));
          for (const oldRow of oldRows) {
            const newRow = newRows.get(oldRow.id);
            if (!newRow) { failures.push(`case ${oldCase.id} ${kind} row ${oldRow.id} missing from import (append-only violated)`); continue; }
            const ext = exposureHistoryExtends(oldRow, newRow);
            if (!ext.ok) failures.push(`case ${oldCase.id} ${kind} row ${oldRow.id}: ${ext.reason}`);
          }
        }
      }
    }
    return { ok: failures.length === 0, failures };
  }

  async function restoreV2Envelope(envelopeText, sha256) {
    // Codex R6 修正 gate:本函式的失敗契約是「絕不讓例外外洩」——任何
    // rejection/exception(含 candidate write、plan/hash、active 替換、
    // cleanup 自身)都收斂成 {ok:false, failures},candidate 一律 best-effort
    // 清除,active staging/pointer 保持原值。呼叫端永遠拿到可顯示的結果。
    // Codex R7 修正 gate:cleanup 不是 best-effort 裝飾 —— 它有明示的
    // success/error 回傳,且在成功路徑上「先清 candidate 並確認成功,才做
    // active 替換」。允許一次 retry;清不掉就 {ok:false},絕不吞錯回 ok:true。
    const cleanupCandidate = () => {
      try { removeKey(CANDIDATE_KEY); return { ok: true }; }
      catch (e1) {
        try { removeKey(CANDIDATE_KEY); return { ok: true, retried: true }; }
        catch (e2) { return { ok: false, error: (e2 && e2.message) || String(e2) }; }
      }
    };
    // R11-E5:結構化失敗碼 —— 呼叫端(app)依 code 分流,不猜字串。
    // REJECTED_UNCHANGED = 拒收且 active 兩鍵確定未動;
    // INCONSISTENT_STATE = 部分寫入且回滾失敗,兩鍵狀態見 failures 描述。
    const fail = (failures) => {
      const c = cleanupCandidate();
      if (!c.ok) failures = [...failures, "additionally, candidate cleanup failed: " + c.error];
      return { ok: false, code: "REJECTED_UNCHANGED", failures };
    };
    try {
      let env;
      try { env = JSON.parse(envelopeText); } catch { return fail(["envelope is not valid JSON"]); }
      const incomingShapeErr = minimumEnvelopeShapeError(env);   // R14-H1:incoming 同一把尺
      if (incomingShapeErr) {
        return fail(["incoming envelope shape invalid: " + incomingShapeErr]);
      }
      try { writeKey(CANDIDATE_KEY, JSON.stringify(env)); }
      catch (e) { return fail(["candidate write failed: " + e.message]); }
      // R11-E3:incoming 的 revision 型別先驗(字串/小數/NaN 一律拒,零寫入)。
      try { assertRevisionShape(env, "restore:incoming"); }
      catch (e) { return fail([e.message]); }
      const incomingRev = env.runtime_revision === undefined || env.runtime_revision === null ? 0 : env.runtime_revision;
      const isRuntimeEra = incomingRev >= 1;
      // R10-D2 + R11-E2:revision 秩序 —— 讀取當下 active 狀態作為驗證錨。
      const anchorRaw = readKey(STAGING_KEY);   // R11-E1 的 TOCTOU 錨(exact bytes)
      // R13-G1/G2:active 三態 —— absent(合法,無比較基準)/ CORRUPT
      // (raw 在但解析失敗)/ 形狀非法。後兩者不得被當成 absent:那會讓
      // revision 排序與 append-only 驗證失去基準,ordinary restore 就能
      // 覆寫可能較新的資料。一律拒收、零寫入,先修復 active 再說。
      let currentEnv = null;
      if (anchorRaw !== null && anchorRaw !== undefined) {
        try { currentEnv = JSON.parse(anchorRaw); }
        catch (e) { return fail(["ACTIVE staging exists but is CORRUPT (" + parseFailureDetail(anchorRaw) + ") — cannot order revisions or verify append-only; repair/rollback the active staging first (restore refused, nothing written)"]); }
        const activeShapeErr = minimumEnvelopeShapeError(currentEnv);   // R14-H1:active 同一把尺
        if (activeShapeErr) {
          return fail(["ACTIVE staging exists but has INVALID SHAPE (" + activeShapeErr + ") — cannot verify append-only/order against it; repair the active staging first (restore refused, nothing written)"]);
        }
      }
      // R12-F1:active 的 revision 欄位「存在但非法」不得被當成 0(那會讓
      // anti-downgrade 對可能較新的 active 失效)。缺席 = 合法 migration-era;
      // 存在就必須是 safe integer ≥1,否則整個 restore 拒收、active 不動。
      if (currentEnv && currentEnv.runtime_revision !== undefined && currentEnv.runtime_revision !== null
          && (!Number.isSafeInteger(currentEnv.runtime_revision) || currentEnv.runtime_revision < 1)) {
        return fail([`ACTIVE staging has invalid runtime_revision ${JSON.stringify(currentEnv.runtime_revision)} — cannot order revisions safely; repair the active envelope first (restore refused, active/pointer untouched)`]);
      }
      const currentRev = (currentEnv && Number.isSafeInteger(currentEnv.runtime_revision)) ? currentEnv.runtime_revision : 0;
      if (currentRev >= 1 && incomingRev < currentRev) {
        return fail([`incoming envelope revision ${incomingRev} is OLDER than active runtime revision ${currentRev} — refusing downgrade (would erase post-switch edits); disaster-restore requires the authorized rollback flow`]);
      }
      // R11-E2:同 revision 在單調 journal 裡必須代表同一狀態 —— 只准
      // canonical-equal 的冪等 no-op;內容不同 = branch/竄改,必拒。
      if (currentRev >= 1 && incomingRev === currentRev) {
        // R12-F4:契約 = exact bytes,實作就比原始位元組(envelopeText vs
        // anchorRaw)。pretty-print 重排版的「同物不同字」一律拒 —— 要放寬
        // 成 canonical-object equality 需 Ting 明改契約,不得實作偷跑。
        if (currentEnv && envelopeText === anchorRaw) {
          const c0 = cleanupCandidate();
          if (!c0.ok) return { ok: false, code: "REJECTED_UNCHANGED", failures: ["idempotent no-op but candidate cleanup failed: " + c0.error] };
          return { ok: true, idempotent_noop: true, patients: env.patients.length, cases: env.cases.length, runtime_era: true };
        }
        return fail([`incoming envelope has SAME revision ${incomingRev} as active but DIFFERENT content — same revision must mean same state (branch/tamper suspected); refusing`]);
      }
      if (isRuntimeEra) {
        // R9 gate D:runtime-era 走自洽性驗證(R10-D3/D4:含 canonical id
        // 重算與 duplicate code 檢查,故為 async 並需要 sha256)。
        const v = await verifyRuntimeEnvelope(env, sha256, currentEnv);
        if (!v.ok) return fail(v.failures);
      } else {
        // migration-era(revision 缺/0):原 plan-anchored 路徑,逐字不變。
        const rawText = backend.read();
        if (rawText === null) return fail(["v1 raw store absent — cannot anchor verification"]);
        let plan;
        try { plan = await buildMigrationPlan(rawText, env.journal.adjudicationsApplied || [], sha256); }
        catch (e) { return fail(["plan rebuild failed: " + e.message]); }
        let rawHash;
        try { rawHash = await sha256(rawText); }
        catch (e) { return fail(["hashing failed: " + e.message]); }
        const v = verifyStagingObject(env, rawText, rawHash, plan);
        if (!v.ok) return fail(v.failures);
      }
      // 順序是 gate 本體:cleanup 先行且必須確認成功,active 替換才准發生
      // (Codex R7)。cleanup 失敗 → active 原封不動地 fail closed。
      const c = cleanupCandidate();
      if (!c.ok) return { ok: false, failures: ["candidate cleanup failed before active swap — active staging/pointer untouched: " + c.error] };
      // R10-D5:兩鍵替換必須整體成敗一致 —— 先快照兩鍵原值;staging 寫入後
      // 若 pointer 寫入失敗,回滾 staging 至原值再回報失敗;回滾也失敗才
      // 回報「狀態不一致」並精確描述兩鍵現值。回 {ok:false} 時呼叫端拿到的
      // 敘述必須與實際 storage 狀態相符,絕不再有「說沒動、其實動了」。
      // R11-E1:TOCTOU 錨定 —— 驗證期間含 await(canonical hashing),期間
      // 可能有 save/sync 推進 active。寫入前(此處起至 writeKey 全同步)
      // 重讀 exact bytes 與驗證錨比對;不同即結構化拒絕、零寫入,呼叫端
      // 可重試(重試會以新狀態重新驗證)。
      const prevStagingRaw = readKey(STAGING_KEY);   // null = 原本不存在
      if (prevStagingRaw !== anchorRaw) {
        return fail(["active staging CHANGED during restore validation (concurrent save/sync advanced it) — no writes performed; retry the restore to re-validate against the new state"]);
      }
      try { writeKey(STAGING_KEY, JSON.stringify(env)); }   // 單一 setItem = 原子替換
      catch (e) { return { ok: false, code: "REJECTED_UNCHANGED", failures: ["active staging replacement failed — original staging/pointer untouched: " + e.message] }; }
      if (isRuntimeEra) {
        // runtime-era envelope 的存在即證明 active world = v2;wipe 後還原
        // 不補 pointer,load 會靜默讀 v1(R9 §5 的分叉)。
        try { writeKey(POINTER_KEY, "v2"); }
        catch (e) {
          try {
            if (prevStagingRaw === null) removeKey(STAGING_KEY);
            else writeKey(STAGING_KEY, prevStagingRaw);
            return { ok: false, code: "REJECTED_UNCHANGED", failures: ["POINTER write failed — staging ROLLED BACK to prior value; storage state unchanged: " + e.message] };
          } catch (e2) {
            return { ok: false, code: "INCONSISTENT_STATE", failures: ["POINTER write failed AND staging rollback failed — INCONSISTENT STATE: staging now holds the imported envelope, pointer unchanged. Do not save; export both keys and repair manually. (" + e.message + " / " + e2.message + ")"] };
          }
        }
      }
      return { ok: true, patients: env.patients.length, cases: env.cases.length, runtime_era: isRuntimeEra };
    } catch (e) {
      return fail(["unexpected restore failure: " + (e && e.message || String(e))]);
    }
  }

  function executeMigration(rawText, plan, { sha256 }) {
    const actualHash = sha256(rawText);
    if (actualHash !== plan.source_sha256) {
      throw new Error(`executeMigration: raw hash ${actualHash.slice(0, 12)}… does not match plan.source_sha256 — refusing`);
    }
    const existing = backend === localStorageBackend ? global.localStorage.getItem(STAGING_KEY) : null;
    const existingStaging = existing ? parseJsonOrThrow(existing, "existing staging envelope (executeMigration)") : (backend.readKey ? parseJsonOrThrow(backend.readKey(STAGING_KEY) || "null", "existing staging envelope (executeMigration)") : null);
    if (existingStaging && existingStaging.journal &&
        existingStaging.journal.source_sha256 === plan.source_sha256 &&
        existingStaging.journal.migration_version === plan.migration_version) {
      // Codex P3.2 FAIL 修正:noop 綠燈必須以「現有 staging 通過完整 verify」
      // 為前提 —— 壞 staging 靜默回 0/0/0 就是把竄改洗白。fail closed。
      const v = verifyStaging(rawText, { sha256 }, plan);
      if (!v.ok) {
        throw new Error("executeMigration: staging exists for this source but FAILS verification — refusing idempotent noop (fail closed): " + v.failures.join("; "));
      }
      return { creates: 0, updates: 0, deletes: 0, idempotent_noop: true };
    }
    const rawCases = parseJsonOrThrow(rawText, "v1 snapshot (executeMigration)");
    const pidByCase = new Map(plan.caseAssignments.map((a) => [a.caseId, a.patientId]));
    const staging = {
      schema_version: 2,
      journal: {
        migration_version: plan.migration_version,
        source_sha256: plan.source_sha256,
        source_bytes: plan.source_bytes,
        counts: plan.counts,
        adjudicationsApplied: plan.patients.flatMap((p) => (p.adjudicationsApplied || []).map((a) => ({ patientCode: p.patientCode, ...a })))
      },
      patients: plan.patients,
      // raw 原樣 + additive patientId(可為 null:blank-code case 誠實保留)。
      cases: rawCases.map((c) => ({ ...c, patientId: pidByCase.get(c.id) ?? null }))
    };
    writeKey(STAGING_KEY, JSON.stringify(staging));
    return { creates: staging.patients.length + staging.cases.length, updates: 0, deletes: 0, idempotent_noop: false };
  }

  /* 同步核心:對「記憶體中的 staging 物件」做 plan 錨定全驗證。key 版
   * verifyStaging 與 async 匯入路徑 restoreV2Envelope 都委派到這裡 ——
   * 驗證邏輯永遠只有一份(Codex R5:rehearsal 綠燈必須與 UI 行為等價)。 */
  function verifyStagingObject(staging, rawText, rawHash, plan) {
    const failures = [];
    if (!staging) return { ok: false, failures: ["staging absent"] };
    if (!staging.journal) return { ok: false, failures: ["staging.journal absent"] };
    if (staging.journal.source_sha256 !== rawHash) failures.push("journal hash != raw hash");
    // Codex C2B-R4 P3.1/P3.2 修正:verify 必須以 deterministic plan 為錨。
    if (!plan) return { ok: false, failures: ["verifyStaging requires the deterministic plan as anchor — refusing anchorless verification"] };
    if (plan.source_sha256 !== rawHash) failures.push("plan hash != raw hash");
    if (staging.journal.migration_version !== plan.migration_version) failures.push("journal.migration_version != plan");
    if (staging.journal.source_bytes !== plan.source_bytes) failures.push("journal.source_bytes != plan");
    if (JSON.stringify(staging.journal.counts) !== JSON.stringify(plan.counts)) failures.push("journal.counts != plan.counts");
    const planAdj = plan.patients.flatMap((p) => (p.adjudicationsApplied || []).map((a) => ({ patientCode: p.patientCode, ...a })));
    if (JSON.stringify(staging.journal.adjudicationsApplied) !== JSON.stringify(planAdj)) failures.push("journal.adjudicationsApplied != plan");
    // patients:九欄+conflicts+needsReview+caseIds 逐筆深度相等(順序即 plan 順序)。
    if (JSON.stringify(staging.patients) !== JSON.stringify(plan.patients)) failures.push("staged patients differ from plan (deep parity)");
    // assignments:每個 staged case 的 patientId 必須等於 plan.caseAssignments。
    const planPid = new Map(plan.caseAssignments.map((a) => [a.caseId, a.patientId]));
    for (const c of staging.cases || []) {
      if ((planPid.get(c.id) ?? null) !== (c.patientId ?? null)) failures.push(`${c.id}: patientId differs from plan assignment`);
    }
    const rawCases = parseJsonOrThrow(rawText, "v1 snapshot (verifyStagingObject)");
    if (staging.cases.length !== rawCases.length) failures.push(`case count ${staging.cases.length} != raw ${rawCases.length}`);
    const rawById = new Map(rawCases.map((c) => [c.id, c]));
    for (const c of staging.cases) {
      const orig = rawById.get(c.id);
      if (!orig) { failures.push(`staged case ${c.id} not in raw`); continue; }
      const { patientId, ...rest } = c;
      if (JSON.stringify(rest) !== JSON.stringify(orig)) failures.push(`case ${c.id} altered beyond patientId`);
      for (const field of ["agentExposures", "environmentalExposures"]) {
        (orig[field] || []).forEach((row, i) => {
          const stagedRow = (c[field] || [])[i];
          const check = stagedRow ? exposureHistoryExtends(row, stagedRow) : { ok: false, reason: "row missing" };
          if (!check.ok || (stagedRow.events || []).length !== (row.events || []).length) failures.push(`${c.id}/${field}[${i}]: events not exact`);
        });
      }
    }
    const nonBlank = new Set(rawCases.map((c) => String(c.patientCode || "").trim()).filter(Boolean));
    if (staging.patients.length !== nonBlank.size) failures.push(`patients ${staging.patients.length} != unique codes ${nonBlank.size}`);
    // SOL 審查 BLOCKER(2026-08-11):「patientId 存在」不等於「patientId 正確」
    // —— 兩個 case 的 patientId 互換仍全員存在、無 orphan,舊檢查會放行。
    // 修正 = 三條 referential assertions + Patient→Case 反向集合相等,
    // Case↔Patient 兩個方向互相鎖死,交換/錯接/漏接都會被抓。
    const patientById = new Map(staging.patients.map((p) => [p.id, p]));
    for (const c of staging.cases) {
      const code = String(c.patientCode || "").trim();
      if (code) {
        if (!c.patientId) { failures.push(`${c.id}: nonblank patientCode but patientId null`); continue; }
        const p = patientById.get(c.patientId);
        if (!p) failures.push(`${c.id}: patientId ${c.patientId} not among staged patients`);
        else if (p.patientCode !== code) failures.push(`${c.id}: cross-wired — patientId belongs to "${p.patientCode}", case says "${code}"`);
      } else if (c.patientId !== null) {
        failures.push(`${c.id}: blank patientCode must carry patientId null`);
      }
    }
    for (const p of staging.patients) {
      const pointing = staging.cases.filter((c) => c.patientId === p.id).map((c) => c.id).sort();
      const declared = [...(p.caseIds || [])].sort();
      if (JSON.stringify(pointing) !== JSON.stringify(declared)) {
        failures.push(`${p.id}: caseIds set mismatch — declared [${declared}] vs actually-pointing [${pointing}]`);
      }
    }
    return { ok: failures.length === 0, failures };
  }

  // key 版包裝(rehearse/switch 用,同步 hasher)。
  function verifyStaging(rawText, { sha256 }, plan) {
    const staging = parseJsonOrThrow(readKey(STAGING_KEY) || "null", "staging envelope (verifyStaging)");
    return verifyStagingObject(staging, rawText, sha256(rawText), plan);
  }

  function switchPointer(rawText, hasher, plan) {
    const v = verifyStaging(rawText, hasher, plan);
    if (!v.ok) throw new Error("switchPointer refused — verifyStaging failures: " + v.failures.join("; "));
    writeKey(POINTER_KEY, "v2");
    return { switched: true };
  }

  function rollbackMigration() {
    // 白名單刪除:只碰本 migration 建立的兩個 keys,v1 與其他一切不動。
    removeKey(POINTER_KEY);
    removeKey(STAGING_KEY);
    removeKey(CANDIDATE_KEY);
    return { removed: [POINTER_KEY, STAGING_KEY, CANDIDATE_KEY] };
  }

  // backend 介面擴充(P3 需要 per-key 讀寫;localStorage 版直接對應)。
  function readKey(k) { return backend.readKey ? backend.readKey(k) : global.localStorage.getItem(k); }
  /* ── 多分頁併發保護(2026-08-31)────────────────────────────────────
   * 實測過的資料遺失情境:同一台機器開兩個分頁(診間很常見 —— 一頁查方劑、
   * 一頁寫病歷)。兩頁都在開機時讀到同一份清單;A 頁存了新病例;B 頁存檔時
   * 把**它開機時那份**整個寫回去,A 頁的病例就沒了。而 persistClinicalCases()
   * 還回傳 true —— 靜默遺失,畫面上看不出來。
   *
   * 不能用「合併」解:deleteCurrentCase 是真的從陣列移除(app.js),
   * 依 id 合併會讓另一頁剛刪掉的病例復活 —— 在病歷裡復活一筆已刪紀錄,
   * 是另一種同樣嚴重的錯。
   *
   * 所以是樂觀鎖:記住本分頁最後一次讀到/寫出的**原始位元組**,存檔前比對。
   * 不一致就拒絕寫入,但**先把本分頁的內容存進另一個備份鍵**再拒絕 ——
   * 拒絕存檔而讓她剛打的病歷消失,等於用一種資料遺失換掉另一種。
   * 錯誤訊息由 app.js 既有的 alert 路徑大聲印出(「存檔失敗 —— 資料尚未寫入!」)。 */
  const CONFLICT_BACKUP_KEY = "acuting-clinical-conflict-backup";
  /* 三態,不是兩態 —— 這裡踩過一次:
   *   undefined  本分頁從來沒有讀過(工具/測試直接餵 backend)→ 沒有基準可比
   *   null       讀過,而且當時 store 是空的  ← 這一態最容易被誤當成「沒讀過」
   *   string     讀過,當時的原始位元組
   * 第一版把「讀過但當時是空的」也寫成 null 並放行,結果正是要防的情境
   * (B 分頁開機時 store 空 → A 分頁寫入 → B 存檔覆蓋)被自己放行了,
   * 瀏覽器實測才發現,單元測試全綠。 */
  let lastSyncedRaw;   // undefined = 沒有基準
  /* 一律走 backend seam(readKey/writeKey/read),不直接碰 global.localStorage ——
   * 那層正是未來 SQLite/D1 adapter 要插進來的地方。第一版寫成
   * `global.localStorage.getItem(...)`,被 rehearse-runtime-restore.js 當場擋下
   * (它刻意把 localStorage 打樁成會拋錯,就是為了守這條)。 */
  const activeKey = () => (activeIsV2() ? STAGING_KEY : STORAGE_KEY);
  const rawNow = () => (activeIsV2() ? readKey(STAGING_KEY) : backend.read());
  const looksEmpty = (s) => !s || !String(s).trim() || String(s).trim() === "[]";
  function stashConflict(cases, why) {
    // 備份本身失敗(配額滿)不可以把衝突錯誤吃掉 —— 那才是要讓她看到的那一個。
    try {
      writeKey(CONFLICT_BACKUP_KEY, JSON.stringify({
        stashed_at: new Date().toISOString(), reason: why, cases,
      }));
      return true;
    } catch (e) { return false; }
  }
  function assertOwnsWrite(cases) {
    /* 沒有基準(undefined)就不比對 —— 遷移/演練工具直接餵 backend、不走
     * load 就 save,對它們拒絕並不會多防到什麼,只會讓工具動不了
     * (rehearse-runtime-restore 當場擋下過第一版)。
     * 但「讀過、當時是空的」(null)**要**比對:那正是兩個分頁同時開著、
     * 都從空的開始的情境。 */
    if (lastSyncedRaw === undefined) return;
    const now = rawNow();
    // null 與 "" 與 "[]" 都算空;兩邊都空就沒有衝突
    if (now === lastSyncedRaw || (looksEmpty(now) && looksEmpty(lastSyncedRaw))) return;
    const ok = stashConflict(cases, "另一個分頁在本分頁載入之後寫入過");
    throw new Error(
      `拒絕寫入:另一個分頁在這之後存過檔,直接寫入會蓋掉它的內容。\n` +
      `本分頁的內容${ok ? `已備份到病例儲存的 "${CONFLICT_BACKUP_KEY}"(沒有遺失;這個分頁用的是 localStorage 就在 localStorage,用雲端就在雲端)` : "**備份也失敗了**(配額滿或服務沒回應?)"}。\n` +
      `做法:先在另一個分頁按「匯出病例」備份,再重新載入本頁。`);
  }

  function writeKey(k, v) {
    backend.writeKey ? backend.writeKey(k, v) : global.localStorage.setItem(k, v);
    // 遷移/還原/切 pointer 都走這裡而不走 save() —— 它們本來就該整份替換。
    // 寫完同步基準,否則下一次 save() 會拿舊基準比對而誤判成分頁衝突。
    if (k === activeKey()) lastSyncedRaw = v;
  }
  function removeKey(k) { backend.removeKey ? backend.removeKey(k) : global.localStorage.removeItem(k); }

  global.AcuTingClinicalStore = {
    STAGING_KEY,
    POINTER_KEY,
    CANDIDATE_KEY,
    executeMigration,
    verifyStaging,
    verifyStagingObject,
    buildMigrationPlan,
    restoreV2Envelope,
    switchPointer,
    rollbackMigration,
    derivePatientsFromCases,
    getPatientsView,
    getPendingPatientCodes,
    STORAGE_KEY,
    load,
    save,
    renamePatientCodes,
    canonicalPatientIdOf,
    syncPendingPatients,
    activeIsV2,
    verifyRuntimeEnvelope,
    // 換 backend = 換一個世界,樂觀鎖的基準跟著作廢(拿舊世界的位元組去比
    // 新世界的,只會產生假衝突)。
    setBackend(b) { backend = b; lastSyncedRaw = undefined; },   // SQLite/D1 adapter 的插入點
    checkClinicalInvariants,
    canonicalEventPayload,
    exposureHistoryExtends,
    clinicalStatesExtend, keepAnswered, PATIENT_OBJECT_FIELDS,
    createExposure,
    applyExposureChange,
    getCurrentExposures,
    getExposureTimeline,
    getOutcomeHistory,
    getLifestyleHistory
  };
})(typeof window !== "undefined" ? window : globalThis);
