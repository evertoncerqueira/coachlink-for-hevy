// @ts-nocheck — plain-JS Worker (zero deps); types added incrementally.
//
// Local draft (cache) for the full-cycle import.
//
// Everton's fear (28/12): refreshing the page to hit "Retomar" would lose
// the spreadsheet text and the observation associations he picked in the
// preview. The draft lives in localStorage on his device only and holds
// a strict whitelist: pasted text, folder prefix, selected weeks,
// observation associations, import progress (folder ids + done titles +
// counters) and a timestamp. NEVER tokens, session data, CSRF values or
// template ids — the preview rebuilds those server-side.

export const CYCLE_DRAFT_KEY = "coachlink:cycle-draft:v1";
export const CYCLE_DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

// Whitelist sanitizer, shared by the tests. The client script below
// carries the same logic inline (it must run in the browser), and the
// test-suite executes that inline copy against a fake DOM/storage.
export function sanitizeCycleDraft(raw, now = Date.now()) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (raw.version !== 1) return null;
  const savedAt = Number(raw.savedAt);
  if (!Number.isFinite(savedAt) || savedAt <= 0 || now - savedAt > CYCLE_DRAFT_MAX_AGE_MS) return null;
  const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  const weeks = [...new Set((Array.isArray(raw.weeks) ? raw.weeks : [])
    .map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 8))].slice(0, 8);
  const notes = (Array.isArray(raw.notes) ? raw.notes : []).slice(0, 50).map(n => ({
    text: str(n?.text, 200), workout: str(n?.workout, 4),
    target: str(n?.target, 120), weeks: str(n?.weeks, 8) || "all",
  })).filter(n => n.text);
  const progress = sanitizeProgress(raw.progress);
  return {
    version: 1, savedAt,
    text: str(raw.text, 200000), prefix: str(raw.prefix, 80),
    weeks, notes, createUnresolved: raw.createUnresolved === true,
    progress,
  };
}

function sanitizeProgress(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const weeks = {};
  for (const [key, value] of Object.entries(raw.weeks || {})) {
    const week = Number(key);
    if (!Number.isInteger(week) || week < 1 || week > 8 || !value || typeof value !== "object") continue;
    weeks[week] = {
      folder_id: Number.isFinite(Number(value.folder_id)) && value.folder_id != null ? Number(value.folder_id) : null,
      done_titles: (Array.isArray(value.done_titles) ? value.done_titles : [])
        .filter(t => typeof t === "string" && t.length <= 80).slice(0, 12),
      created: Math.max(0, Number(value.created) || 0),
      skipped: Math.max(0, Number(value.skipped) || 0),
      failed: Math.max(0, Number(value.failed) || 0),
    };
  }
  const totals = raw.totals && typeof raw.totals === "object" ? {
    created: Math.max(0, Number(raw.totals.created) || 0),
    skipped: Math.max(0, Number(raw.totals.skipped) || 0),
    failed: Math.max(0, Number(raw.totals.failed) || 0),
  } : null;
  const pendingWeeks = [...new Set((Array.isArray(raw.pendingWeeks) ? raw.pendingWeeks : [])
    .map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 8))].slice(0, 8);
  if (!Object.keys(weeks).length && !pendingWeeks.length && !totals) return null;
  return { weeks, totals, pendingWeeks };
}

export function cycleDraftNotice(pt) {
  return `<div id='cycle-draft-notice' hidden role='status' style='border:1px solid var(--line);border-radius:13px;padding:12px 14px;margin:12px 0'>
  <span id='cycle-draft-notice-text'></span>
  <button type='button' id='cycle-draft-clear' class='secondary' style='margin-left:10px'>${pt ? "Limpar rascunho" : "Clear draft"}</button>
  </div>`;
}

// Inline client script. `initial` is server-known state to merge on load
// (preview text/prefix, or a no-JS import result); it is whitelisted by
// the same sanitizer before anything is stored.
export function cycleDraftScript(pt, initial = null) {
  const L = pt ? {
    restored: "Rascunho restaurado de", kept: "texto, prefixo, semanas e observações como você deixou neste aparelho.",
    progress: "Progresso salvo", created: "criadas", skipped: "já existiam", failed: "falhas",
    pending: "pendentes", resumeHint: "Retomar pula as já criadas.", resume: "↻ Retomar importação (pula existentes)",
  } : {
    restored: "Draft restored from", kept: "text, prefix, weeks and observations as you left them on this device.",
    progress: "Saved progress", created: "created", skipped: "already existed", failed: "failed",
    pending: "pending", resumeHint: "Resume skips what was already created.", resume: "↻ Resume import (skips existing)",
  };
  const initialJson = JSON.stringify(initial || null).replace(/</g, "\\u003c");
  return `<script>
(() => {
  const KEY = ${JSON.stringify(CYCLE_DRAFT_KEY)};
  const MAX_AGE = ${CYCLE_DRAFT_MAX_AGE_MS};
  const L = ${JSON.stringify(L)};
  const initial = ${initialJson};
  const str = (v, max) => typeof v === "string" ? v.slice(0, max) : "";
  const cleanWeeks = list => [...new Set((Array.isArray(list) ? list : []).map(Number)
    .filter(n => Number.isInteger(n) && n >= 1 && n <= 8))].slice(0, 8);
  const cleanProgress = raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const weeks = {};
    for (const [key, value] of Object.entries(raw.weeks || {})) {
      const week = Number(key);
      if (!Number.isInteger(week) || week < 1 || week > 8 || !value || typeof value !== "object") continue;
      weeks[week] = {
        folder_id: value.folder_id != null && Number.isFinite(Number(value.folder_id)) ? Number(value.folder_id) : null,
        done_titles: (Array.isArray(value.done_titles) ? value.done_titles : [])
          .filter(t => typeof t === "string" && t.length <= 80).slice(0, 12),
        created: Math.max(0, Number(value.created) || 0),
        skipped: Math.max(0, Number(value.skipped) || 0),
        failed: Math.max(0, Number(value.failed) || 0),
      };
    }
    const totals = raw.totals && typeof raw.totals === "object" ? {
      created: Math.max(0, Number(raw.totals.created) || 0),
      skipped: Math.max(0, Number(raw.totals.skipped) || 0),
      failed: Math.max(0, Number(raw.totals.failed) || 0),
    } : null;
    const pendingWeeks = cleanWeeks(raw.pendingWeeks);
    if (!Object.keys(weeks).length && !pendingWeeks.length && !totals) return null;
    return { weeks, totals, pendingWeeks };
  };
  // Strict whitelist: only these fields ever reach localStorage.
  // Tokens, session data, CSRF and template ids are never read or stored.
  const sanitize = raw => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.version !== 1) return null;
    const savedAt = Number(raw.savedAt);
    if (!Number.isFinite(savedAt) || savedAt <= 0 || Date.now() - savedAt > MAX_AGE) return null;
    return {
      version: 1, savedAt,
      text: str(raw.text, 200000), prefix: str(raw.prefix, 80),
      weeks: cleanWeeks(raw.weeks),
      notes: (Array.isArray(raw.notes) ? raw.notes : []).slice(0, 50).map(n => ({
        text: str(n && n.text, 200), workout: str(n && n.workout, 4),
        target: str(n && n.target, 120), weeks: str(n && n.weeks, 8) || "all",
      })).filter(n => n.text),
      createUnresolved: raw.createUnresolved === true,
      progress: cleanProgress(raw.progress),
    };
  };
  const load = () => {
    try { return sanitize(JSON.parse(localStorage.getItem(KEY) || "null")); }
    catch { return null; }
  };
  let cleared = false;
  const store = draft => {
    // No cleared-gate here: store only runs on user input/change or an
    // explicit saveProgress, so typing after clearing starts a fresh draft.
    const clean = sanitize({ ...draft, version: 1, savedAt: Date.now() });
    if (!clean) return null;
    try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch { /* quota/private mode: draft is best-effort */ }
    return clean;
  };

  const form = document.querySelector("#cycle-import-form")
    || document.querySelector("#cycle-form")
    || document.querySelector("#cycle-resume-form");
  const field = name => form ? form.querySelector('[name="' + name + '"]') : null;
  const weekBoxes = () => form ? [...form.querySelectorAll('input[name="week"]')] : [];
  const noteTargets = () => form ? [...form.querySelectorAll('select[name^="note_target_"]')] : [];

  const collect = (base) => {
    const draft = { ...(base || {}), version: 1 };
    const textEl = field("text"), prefixEl = field("prefix");
    if (textEl) draft.text = textEl.value;
    if (prefixEl) draft.prefix = prefixEl.value;
    const boxes = weekBoxes();
    if (boxes.length && boxes[0].type === "checkbox")
      draft.weeks = boxes.filter(b => b.checked).map(b => Number(b.value));
    else if (boxes.length)
      draft.weeks = boxes.map(b => Number(b.value));
    const targets = noteTargets();
    if (targets.length) {
      draft.notes = targets.map(sel => {
        const i = sel.name.replace("note_target_", "");
        const weeksEl = field("note_weeks_" + i);
        return {
          text: sel.dataset.noteText || "", workout: sel.dataset.noteWorkout || "",
          target: sel.value, weeks: weeksEl ? weeksEl.value : "all",
        };
      });
    }
    const createEl = field("create_unresolved");
    if (createEl && createEl.type === "checkbox") draft.createUnresolved = createEl.checked;
    return draft;
  };

  let draft = load();
  const notice = document.getElementById("cycle-draft-notice");
  const noticeText = document.getElementById("cycle-draft-notice-text");
  const showNotice = d => {
    if (!notice || !noticeText || !d) return;
    let msg = "💾 " + L.restored + " " + new Date(d.savedAt).toLocaleString() + " — " + L.kept;
    const p = d.progress;
    if (p) p.totals = p.totals || Object.values(p.weeks).reduce((a, w) => ({
      created: a.created + w.created, skipped: a.skipped + w.skipped, failed: a.failed + w.failed,
    }), { created: 0, skipped: 0, failed: 0 });
    if (p && (p.totals.created || p.totals.skipped || p.totals.failed))
      msg += " " + L.progress + ": " + p.totals.created + " " + L.created + " · "
        + p.totals.skipped + " " + L.skipped + " · " + p.totals.failed + " " + L.failed
        + (p.pendingWeeks.length ? " · " + L.pending + " " + p.pendingWeeks.map(w => "s" + String(w).padStart(2, "0")).join(", ") : "")
        + ". " + L.resumeHint;
    noticeText.textContent = msg;
    notice.hidden = false;
  };

  const isPreview = !!(form && form.id === "cycle-import-form");
  const isEntry = !!(form && form.id === "cycle-form");
  const sameText = !!(draft && initial && draft.text && draft.text === initial.text);

  if (initial && (initial.text || initial.progress)) {
    // Server-known state (preview / no-JS result): merge into the draft.
    // A different spreadsheet resets weeks/associations/progress — old
    // choices must never leak into a new plan.
    const base = sameText ? draft : { version: 1, weeks: [], notes: [], progress: null };
    const merged = { ...base, text: initial.text || base.text || "", prefix: initial.prefix || base.prefix || "" };
    if (Array.isArray(initial.weeks) && initial.weeks.length) merged.weeks = initial.weeks;
    if (Array.isArray(initial.notes) && initial.notes.length) merged.notes = initial.notes;
    if (initial.progress) {
      const prev = cleanProgress(base.progress) || { weeks: {}, totals: null, pendingWeeks: [] };
      const inc = cleanProgress(initial.progress);
      if (inc) merged.progress = {
        weeks: { ...prev.weeks, ...inc.weeks },
        totals: inc.totals || prev.totals,
        pendingWeeks: inc.pendingWeeks,
      };
    }
    draft = store(merged) || sanitize(merged);
  }

  let restored = false;
  if (draft && form) {
    if (isEntry && draft.text) {
      const textEl = field("text"), prefixEl = field("prefix");
      if (textEl && !textEl.value) { textEl.value = draft.text; restored = true; }
      if (prefixEl && draft.prefix) { prefixEl.value = draft.prefix; restored = true; }
    }
    if (isPreview && sameText) {
      const pending = draft.progress && draft.progress.pendingWeeks.length
        ? draft.progress.pendingWeeks : null;
      const wanted = pending || draft.weeks;
      if (wanted.length) {
        weekBoxes().forEach(b => { b.checked = wanted.includes(Number(b.value)); });
        restored = true;
      }
      // Associations restore by observation identity (workout + text),
      // not by position, so a reordered preview cannot misattach a note.
      const byKey = new Map(draft.notes.map(n => [n.workout + "\\n" + n.text, n]));
      noteTargets().forEach((sel, i) => {
        const saved = byKey.get((sel.dataset.noteWorkout || "") + "\\n" + (sel.dataset.noteText || ""))
          || draft.notes[i];
        if (!saved) return;
        if ([...sel.options].some(o => o.value === saved.target)) sel.value = saved.target;
        const weeksEl = field("note_weeks_" + sel.name.replace("note_target_", ""));
        if (weeksEl && [...weeksEl.options].some(o => o.value === saved.weeks)) weeksEl.value = saved.weeks;
        restored = true;
      });
      const createEl = field("create_unresolved");
      if (createEl && createEl.type === "checkbox") createEl.checked = draft.createUnresolved === true;
      if (draft.progress) {
        restored = true;
        const btn = document.getElementById("cycle-import-btn");
        if (btn && pending) btn.textContent = L.resume;
        const box = document.getElementById("cycle-progress");
        const p = draft.progress;
        if (p && !p.totals) p.totals = Object.values(p.weeks).reduce((a, w) => ({
          created: a.created + w.created, skipped: a.skipped + w.skipped, failed: a.failed + w.failed,
        }), { created: 0, skipped: 0, failed: 0 });
        if (box && p.totals) box.innerHTML = "<p style='font-weight:800'>💾 " + L.progress + ": "
          + p.totals.created + " " + L.created + " · " + p.totals.skipped + " " + L.skipped
          + " · " + p.totals.failed + " " + L.failed
          + (pending ? " · " + L.pending + " " + pending.map(w => "s" + String(w).padStart(2, "0")).join(", ") : "")
          + ". " + L.resumeHint + "</p>";
      }
    }
  }
  if (restored) showNotice(draft);

  const save = () => { if (form) draft = store(collect(draft)) || draft; };
  if (form) {
    form.addEventListener("input", save);
    form.addEventListener("change", save);
  }
  const clearBtn = document.getElementById("cycle-draft-clear");
  if (clearBtn) clearBtn.addEventListener("click", () => {
    cleared = true;
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    draft = null;
    if (notice) notice.hidden = true;
    if (isEntry) {
      const textEl = field("text"), prefixEl = field("prefix");
      if (textEl) textEl.value = "";
      if (prefixEl) prefixEl.value = "Antifofista 04";
    }
    // Typing again after clearing starts a fresh draft.
    if (form) form.addEventListener("input", () => { cleared = false; }, { once: true });
  });

  window.__coachlinkCycleDraft = {
    key: KEY,
    sanitize,
    load,
    save,
    clear() { cleared = true; try { localStorage.removeItem(KEY); } catch { /* ignore */ } draft = null; },
    getProgress() { const d = load(); return d && d.progress ? d.progress : null; },
    saveProgress(progress) {
      const base = load() || draft || { version: 1 };
      draft = store({ ...collect(base), progress }) || draft;
      return draft;
    },
  };
})();
</script>`;
}
