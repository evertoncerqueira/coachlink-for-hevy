import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import worker from "../src/index.ts";
import { CYCLE_DRAFT_KEY, cycleDraftScript, sanitizeCycleDraft } from "../src/cycle-draft.ts";

const ENV = { COACHLINK_MOCK_MODE: "1", COACHLINK_SESSION_SECRET: "test-only", HEVY_CLIENT_SECRET: "test-client-secret" };
const req = (path, init) => worker.fetch(new Request("https://coachlink.evertonlima.net" + path, init), ENV);

// --- minimal fake DOM/storage, enough for the inline draft script ---
class El {
  constructor(props = {}) {
    Object.assign(this, { value: "", checked: false, type: "text", name: "", id: "",
      dataset: {}, options: [], hidden: false, textContent: "", innerHTML: "", listeners: {} }, props);
  }
  addEventListener(type, fn, opts) { (this.listeners[type] ||= []).push({ fn, once: opts?.once }); }
  dispatch(type) {
    for (const l of [...(this.listeners[type] || [])]) {
      l.fn({ target: this });
      if (l.once) this.listeners[type] = this.listeners[type].filter(x => x !== l);
    }
  }
}
class Form extends El {
  constructor(id, fields) { super({ id }); this.fields = fields; }
  querySelector(sel) {
    const m = sel.match(/\[name="([^"]+)"\]/);
    return m ? this.fields.find(f => f.name === m[1]) || null : null;
  }
  querySelectorAll(sel) {
    if (sel.includes('name="week"')) return this.fields.filter(f => f.name === "week");
    if (sel.includes('name^="note_target_"')) return this.fields.filter(f => f.name.startsWith("note_target_"));
    return [];
  }
}
function runDraft({ form, stored, initial = null, extraIds = {} }) {
  const data = new Map(stored ? [[CYCLE_DRAFT_KEY, JSON.stringify(stored)]] : []);
  const localStorage = {
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: k => data.delete(k),
  };
  const notice = new El({ id: "cycle-draft-notice", hidden: true });
  const noticeText = new El({ id: "cycle-draft-notice-text" });
  const clearBtn = new El({ id: "cycle-draft-clear" });
  const ids = { "cycle-draft-notice": notice, "cycle-draft-notice-text": noticeText,
    "cycle-draft-clear": clearBtn, ...extraIds };
  const document = {
    querySelector: sel => (form && sel === "#" + form.id ? form : null),
    getElementById: id => ids[id] || null,
  };
  const window = {};
  const code = cycleDraftScript(true, initial).replace(/^<script>|<\/script>$/g, "");
  vm.runInNewContext(code, { window, document, localStorage, console });
  return { window, data, notice, noticeText, clearBtn,
    storedDraft: () => JSON.parse(data.get(CYCLE_DRAFT_KEY) || "null") };
}
const draftFixture = (over = {}) => ({
  version: 1, savedAt: Date.now(), text: "PLANILHA", prefix: "Antifofista 04",
  weeks: [1, 2, 3], createUnresolved: false,
  notes: [
    { text: "Backoffset última série", workout: "A", target: "Crossover Press", weeks: "all" },
    { text: 'Pico de contração 1"', workout: "A", target: "Cross Over", weeks: "2" },
  ],
  progress: { weeks: { 1: { folder_id: 11, done_titles: ["A", "B"], created: 6, skipped: 0, failed: 0 } },
    totals: { created: 6, skipped: 0, failed: 0 }, pendingWeeks: [2, 3] },
  ...over,
});

test("draft sanitizer is a strict whitelist: never token/session/csrf/template ids", () => {
  const clean = sanitizeCycleDraft({ ...draftFixture(),
    access_token: "SECRET", refresh_token: "SECRET", csrf: "SECRET",
    template_ids: { Supino: "abc" }, session: { tokens: {} } });
  assert.deepEqual(Object.keys(clean).sort(),
    ["createUnresolved", "notes", "prefix", "progress", "savedAt", "text", "version", "weeks"]);
  assert.doesNotMatch(JSON.stringify(clean), /SECRET|template_ids|csrf/);
  assert.equal(sanitizeCycleDraft(draftFixture({ savedAt: Date.now() - 31 * 24 * 3600 * 1000 })), null);
  assert.equal(sanitizeCycleDraft({ version: 2, savedAt: Date.now() }), null);
  assert.deepEqual(sanitizeCycleDraft(draftFixture({ weeks: [1, 1, 9, 0, "2"] })).weeks, [1, 2]);
});

test("entry page restores text/prefix with 'rascunho restaurado' notice; clear wipes it", () => {
  const text = new El({ name: "text", value: "" });
  const prefix = new El({ name: "prefix", value: "Antifofista 04" });
  const form = new Form("cycle-form", [text, prefix]);
  const { notice, noticeText, clearBtn, data } = runDraft({ form, stored: draftFixture() });
  assert.equal(text.value, "PLANILHA");
  assert.equal(notice.hidden, false);
  assert.match(noticeText.textContent, /Rascunho restaurado de/);
  assert.match(noticeText.textContent, /Progresso salvo: 6 criadas/);
  assert.match(noticeText.textContent, /pendentes s02, s03/);
  clearBtn.dispatch("click");
  assert.equal(data.has(CYCLE_DRAFT_KEY), false);
  assert.equal(text.value, "");
  assert.equal(notice.hidden, true);
  // Typing after clear starts a fresh draft with only whitelisted fields.
  text.value = "NOVA PLANILHA";
  form.dispatch("input");
  const fresh = JSON.parse(data.get(CYCLE_DRAFT_KEY));
  assert.equal(fresh.text, "NOVA PLANILHA");
  assert.equal(fresh.progress, null);
});

test("preview restores associations by observation identity, pending weeks and progress", () => {
  // Note selects intentionally reordered vs the stored draft.
  const target0 = new El({ name: "note_target_0", value: "",
    dataset: { noteText: 'Pico de contração 1"', noteWorkout: "A" },
    options: [{ value: "" }, { value: "Cross Over" }, { value: "Crossover Press" }] });
  const weeks0 = new El({ name: "note_weeks_0", value: "all", options: [{ value: "all" }, { value: "2" }] });
  const target1 = new El({ name: "note_target_1", value: "",
    dataset: { noteText: "Backoffset última série", noteWorkout: "A" },
    options: [{ value: "" }, { value: "Cross Over" }, { value: "Crossover Press" }] });
  const weeks1 = new El({ name: "note_weeks_1", value: "all", options: [{ value: "all" }, { value: "2" }] });
  const boxes = [1, 2, 3].map(w => new El({ name: "week", type: "checkbox", value: String(w), checked: true }));
  const form = new Form("cycle-import-form", [
    new El({ name: "text", value: "PLANILHA" }), new El({ name: "prefix", value: "Antifofista 04" }),
    ...boxes, target0, weeks0, target1, weeks1,
  ]);
  const btn = new El({ id: "cycle-import-btn", textContent: "Importar" });
  const box = new El({ id: "cycle-progress" });
  const { notice, window } = runDraft({ form, stored: draftFixture(),
    initial: { text: "PLANILHA", prefix: "Antifofista 04" },
    extraIds: { "cycle-import-btn": btn, "cycle-progress": box } });
  assert.equal(target0.value, "Cross Over");
  assert.equal(weeks0.value, "2");
  assert.equal(target1.value, "Crossover Press");
  assert.deepEqual(boxes.map(b => b.checked), [false, true, true]); // pending only
  assert.match(btn.textContent, /Retomar importação/);
  assert.match(box.innerHTML, /Progresso salvo: 6 criadas/);
  assert.equal(notice.hidden, false);
  // Resume state seeds from the draft: created week 1 is skippable.
  assert.equal(JSON.stringify(window.__coachlinkCycleDraft.getProgress().weeks[1].done_titles), '["A","B"]');
});

test("a different spreadsheet resets old associations and progress", () => {
  const form = new Form("cycle-import-form", [
    new El({ name: "text", value: "OUTRA" }), new El({ name: "prefix", value: "Antifofista 04" }),
    new El({ name: "week", type: "checkbox", value: "1", checked: true }),
  ]);
  const { storedDraft, notice } = runDraft({ form, stored: draftFixture(),
    initial: { text: "OUTRA", prefix: "Antifofista 04" } });
  const saved = storedDraft();
  assert.equal(saved.text, "OUTRA");
  assert.deepEqual(saved.notes, []);
  assert.equal(saved.progress, null);
  assert.equal(notice.hidden, true);
});

test("saveProgress persists created/pending without any credential fields", () => {
  const form = new Form("cycle-import-form", [
    new El({ name: "text", value: "PLANILHA" }), new El({ name: "prefix", value: "Antifofista 04" }),
    new El({ name: "week", type: "checkbox", value: "7", checked: true }),
    new El({ name: "week", type: "checkbox", value: "8", checked: true }),
  ]);
  const { window, data } = runDraft({ form, stored: draftFixture(),
    initial: { text: "PLANILHA", prefix: "Antifofista 04" } });
  window.__coachlinkCycleDraft.saveProgress({
    weeks: { 7: { folder_id: 77, done_titles: ["A", "B", "C", "D"], created: 4, skipped: 0, failed: 2 } },
    totals: { created: 40, skipped: 0, failed: 8 }, pendingWeeks: [7, 8],
    access_token: "SECRET",
  });
  const raw = data.get(CYCLE_DRAFT_KEY);
  assert.doesNotMatch(raw, /SECRET|access_token|csrf|template_ids/);
  const saved = JSON.parse(raw);
  assert.deepEqual(saved.progress.pendingWeeks, [7, 8]);
  assert.equal(saved.progress.weeks[7].folder_id, 77);
  assert.ok(saved.savedAt > 0);
});

test("cycle pages ship the draft notice/script and note identity attributes", async () => {
  const pageRes = await req("/cycle?lang=pt");
  const html = await pageRes.text();
  assert.match(html, /id='cycle-form'/);
  assert.match(html, /id='cycle-draft-notice'/);
  assert.match(html, /Limpar rascunho/);
  assert.match(html, /coachlink:cycle-draft:v1/);
  assert.match(html, /Rascunho restaurado de/);
  const csrf = html.match(/name='csrf' value='([^']+)'/)[1];
  const cookie = pageRes.headers.get("set-cookie").split(";")[0];
  const text = ["Exercício Semana 1 Semana 2 Semana 3 Semana 4 Semana 5 Semana 6 Semana 7 Semana 8", "Observação", "Treino A",
    "Supino Inclinado Smith 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5",
    "Crossover Press 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5",
    "Backoffset última série"].join("\n");
  const previewHtml = await (await req("/cycle/preview", { method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookie },
    body: new URLSearchParams({ csrf, prefix: "Antifofista 04", text }) })).text();
  assert.match(previewHtml, /data-note-text='Backoffset última série'/);
  assert.match(previewHtml, /data-note-workout='A'/);
  assert.match(previewHtml, /__coachlinkCycleDraft/);
  assert.match(previewHtml, /saveProgress/);
});
