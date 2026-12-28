import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { createHmac } from "node:crypto";
import worker, { parseCoachText, buildPreview, buildRoutinePayload, guessExerciseMeta, ensureFresh, hevyRequest } from "../src/index.ts";
import { renderWorkoutStickerPage } from "../src/workout-sticker.ts";

const ENV = { COACHLINK_MOCK_MODE: "1", COACHLINK_SESSION_SECRET: "test-only", HEVY_CLIENT_SECRET: "test-client-secret" };
const req = (path, init) => worker.fetch(new Request("https://coachlink.evertonlima.net" + path, init), ENV);

test("parser extracts sets/reps/rest PT+EN", () => {
  const p = parseCoachText("Treino A\nSupino inclinado halter 3x8-12 descanso 60s\nTríceps corda 3x12");
  assert.equal(p.title, "Treino A");
  assert.equal(p.exercises.length, 2);
  assert.deepEqual([p.exercises[0].sets, p.exercises[0].reps, p.exercises[0].rest_seconds], [3, "8-12", 60]);
});

test("preview matches alias with high confidence", () => {
  const catalog = [{ id: "mock-1", title: "Supino Inclinado (Halter)" }];
  const prev = buildPreview("Push\nSupino inclinado 3x10", catalog);
  assert.equal(prev.exercises[0].match, "Supino Inclinado (Halter)");
  assert.equal(prev.exercises[0].exercise_template_id, "mock-1");
  assert.equal(prev.exercises[0].needs_check, false);
});

test("routine payload shape", () => {
  const payload = buildRoutinePayload("Treino A", [
    { exercise_template_id: "x1", sets: 3, reps: "8-12", rest_seconds: 60, notes: null },
  ]);
  assert.equal(payload.routine.exercises[0].sets.length, 3);
  assert.deepEqual(payload.routine.exercises[0].sets[0].rep_range, { start: 8, end: 12 });
  assert.equal(payload.routine.folder_id, null);
});

test("security headers are applied to application responses", async () => {
  const res = await req("/healthz");
  assert.equal(res.headers.get("X-Content-Type-Options"), "nosniff");
  assert.equal(res.headers.get("X-Frame-Options"), "DENY");
  assert.equal(res.headers.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  assert.match(res.headers.get("Content-Security-Policy") || "", /frame-ancestors 'none'/);
});

test("oversized webhook payload is rejected before signature processing", async () => {
  const body = "x".repeat(64 * 1024 + 1);
  const res = await req("/hevy-webhook", { method: "POST", body });
  assert.equal(res.status, 413);
  assert.deepEqual(await res.json(), { ok: false, error: "payload_too_large" });
});

test("healthz + home + webhook + oauth redirect", async () => {
  const h = await (await req("/healthz")).json();
  assert.equal(h.ok, true); assert.equal(h.mock_mode, true); assert.equal(h.oauth_ready, true);
  const home = await req("/");
  assert.equal(home.status, 200);
  assert.match(await home.text(), /CoachLink/);
  const payload = JSON.stringify({ type: "workout.created", workoutId: "w1", userId: "u1" });
  const signature = createHmac("sha256", ENV.HEVY_CLIENT_SECRET).update(payload).digest("hex");
  const wh = await req("/hevy-webhook", { method: "POST", body: payload,
    headers: { "Content-Type": "application/json", "Hevy-Signature": `sha256=${signature}` } });
  assert.equal(wh.status, 200);
  assert.deepEqual(await wh.json(), { ok: true, duplicate: false, workout_id: "w1", user_id: "u1" });
  const login = await req("/auth/login");
  assert.equal(login.status, 302);
  assert.match(login.headers.get("Location"), /^https:\/\/hevy\.com\/oauth\/authorize\?/);
  assert.match(login.headers.get("Location"), /redirect_uri=https%3A%2F%2Fcoachlink\.evertonlima\.net%2Foauth%2Fcallback/);
});

test("preview -> approve dry-run in mock mode", async () => {
  const home = await req("/");
  const cookie = home.headers.get("Set-Cookie").split(";")[0];
  const csrf = (await home.text()).match(/name='csrf' value='([^']+)'/)[1];
  const body = new URLSearchParams({ csrf, text: "Treino A\nSupino inclinado 3x8-12 descanso 60s" });
  const prev = await req("/preview", { method: "POST", body, headers: { Cookie: cookie } });
  assert.equal(prev.status, 200);
  assert.match(await prev.text(), /Supino Inclinado \(Halter\)/);
  const approve = await req("/approve", { method: "POST", headers: { Cookie: cookie }, body: new URLSearchParams({
    csrf, title: "Treino A", count: "1", ex_0: "mock-032|Supino Inclinado (Halter)",
    sets_0: "3", reps_0: "8-12", rest_0: "60", notes_0: "" }) });
  assert.match(await approve.text(), /Dry-run/);
});

test("PWA manifest and social metadata are localized without changing the app icon", async () => {
  const home = await req("/");
  const html = await home.text();
  assert.match(html, /name='color-scheme' content='dark'/);
  assert.match(html, /name='apple-mobile-web-app-title' content='CoachLink'/);
  assert.match(html, /name='mobile-web-app-capable' content='yes'/);
  assert.match(html, /property='og:type' content='website'/);
  assert.match(html, /property='og:site_name' content='CoachLink for Hevy'/);
  assert.match(html, /name='twitter:card' content='summary'/);
  assert.match(html, /Bring your coach’s workouts into Hevy/);

  const manifestResponse = await req("/manifest.webmanifest");
  assert.equal(manifestResponse.status, 200);
  const manifest = await manifestResponse.json();
  assert.equal(manifest.name, "CoachLink for Hevy");
  assert.equal(manifest.short_name, "CoachLink");
  assert.equal(manifest.lang, "en");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.orientation, "portrait");
  assert.ok(manifest.categories.includes("fitness"));
  assert.deepEqual(manifest.icons.map(icon => icon.src), ["/icon.svg", "/apple-touch-icon.png"]);

  const switched = await req("/language?lang=pt");
  const cookie = switched.headers.get("Set-Cookie").split(";")[0];
  const ptHome = await req("/", { headers: { Cookie: cookie } });
  const ptHtml = await ptHome.text();
  assert.match(ptHtml, /<html lang='pt-BR'/);
  assert.match(ptHtml, /Conecte os treinos do seu coach ao Hevy/);
  assert.match(ptHtml, /property='og:title' content='CoachLink — treinos do seu coach no Hevy'/);

  const ptManifestResponse = await req("/manifest.webmanifest", { headers: { Cookie: cookie } });
  const ptManifest = await ptManifestResponse.json();
  assert.equal(ptManifest.lang, "pt-BR");
  assert.match(ptManifest.description, /Conecte os treinos do seu coach ao Hevy/);
});

test("privacy policy is public in both languages and linked from the footer", async () => {
  const home = await req("/");
  const homeHtml = await home.text();
  assert.match(homeHtml, /href="\/privacy"/);
  const privacy = await req("/privacy");
  assert.equal(privacy.status, 200);
  const en = await privacy.text();
  assert.match(en, /Privacy Policy/);
  assert.match(en, /Stories cards/);
  assert.match(en, /does not automatically send your workout data/);
  const switched = await req("/language?lang=pt");
  const cookie = switched.headers.get("Set-Cookie").split(";")[0];
  const pt = await req("/privacy", { headers: { Cookie: cookie } });
  assert.match(await pt.text(), /Política de Privacidade/);
});

test("language defaults to English, switches and persists in cookie", async () => {
  const home = await req("/");
  assert.match(await home.text(), /<html lang='en'/);
  const switched = await req("/language?lang=pt");
  const cookie = switched.headers.get("Set-Cookie").split(";")[0];
  const pt = await req("/", { headers: { Cookie: cookie } });
  assert.match(await pt.text(), /<html lang='pt-BR'/);
});

test("POST without CSRF token is rejected", async () => {
  const res = await req("/approve", { method: "POST", body: new URLSearchParams({ count: "0" }) });
  assert.equal(res.status, 403);
});

test("desenvolvimento com halteres matches militar/shoulder press alias", () => {
  const catalog = [{ id: "a", title: "Rosca Simultânea Halteres" },
                   { id: "b", title: "Desenvolvimento Militar (Halter)" }];
  const prev = buildPreview("Treino D\nDesenvolvimento com Halteres 4x8-10 descanso 90s", catalog);
  assert.equal(prev.exercises[0].match, "Desenvolvimento Militar (Halter)");
  assert.equal(prev.exercises[0].exercise_template_id, "b");
  assert.equal(prev.exercises[0].needs_check, false);
  const en = buildPreview("Push\nDumbbell shoulder press 3x10",
    [{ id: "c", title: "Shoulder Press (Dumbbell)" }]);
  assert.equal(en.exercises[0].exercise_template_id, "c");
});

test("guessExerciseMeta for custom exercise creation", () => {
  assert.deepEqual(guessExerciseMeta("Desenvolvimento com Halteres"),
    { exercise_type: "weight_reps", equipment_category: "dumbbell",
      muscle_group: "shoulders", other_muscles: [] });
});

test("preview offers manual catalog search + create option; approve dry-run keeps new-exercise placeholder", async () => {
  const home = await req("/");
  const cookie = home.headers.get("Set-Cookie").split(";")[0];
  const csrf = (await home.text()).match(/name='csrf' value='([^']+)'/)[1];
  const prev = await req("/preview", { method: "POST", headers: { Cookie: cookie },
    body: new URLSearchParams({ csrf, text: "Treino D\nDesenvolvimento com Halteres 4x8-10 descanso 90s" }) });
  const html = await prev.text();
  assert.match(html, /ex-search/);
  assert.match(html, /preview-row/);
  assert.match(html, /rx-cell/);
  assert.match(html, /\.rx-cell\{[^}]*align-items:end/);
  assert.match(html, /\.rx-field label\{[^}]*white-space:nowrap/);
  assert.doesNotMatch(html, /Descanso \(s\)|Rest \(s\)/);
  assert.match(html, /ex-clear/);
  assert.match(html, /role='listbox'/);
  assert.match(html, /catalog-data/);
  assert.match(html, /Desenvolvimento Militar \(Halter\)/);
  const approve = await req("/approve", { method: "POST", headers: { Cookie: cookie },
    body: new URLSearchParams({ csrf, title: "Treino D", count: "1",
      ex_0: "create|Meu Exercício Novo", sets_0: "4", reps_0: "8-10", rest_0: "90", notes_0: "" }) });
  assert.match(await approve.text(), /new-exercise:Meu Exercício Novo/);
});

test("auth/login requests portal scopes incl. modify-exercise, no read-exercise/dup", async () => {
  for (const path of ["/auth/login", "/auth/login?extra=modify-exercise"]) {
    const login = await req(path);
    const scope = new URL(login.headers.get("Location")).searchParams.get("scope");
    assert.deepEqual(scope.split(" ").sort(),
      ["modify-exercise", "modify-routine", "read-routine", "read-workout"]);
  }
});

test("routine folder selector + payload folder_id", async () => {
  const payload = buildRoutinePayload("Treino D",
    [{ exercise_template_id: "x1", sets: 3, reps: "10", rest_seconds: 60, notes: null }], 42);
  assert.equal(payload.routine.folder_id, 42);
  const home = await req("/");
  const cookie = home.headers.get("Set-Cookie").split(";")[0];
  const csrf = (await home.text()).match(/name='csrf' value='([^']+)'/)[1];
  const prev = await req("/preview", { method: "POST", headers: { Cookie: cookie },
    body: new URLSearchParams({ csrf, text: "Treino D\nDesenvolvimento com Halteres 4x8-10" }) });
  assert.match(await prev.text(), /name='folder_id'/);
  const approve = await req("/approve", { method: "POST", headers: { Cookie: cookie },
    body: new URLSearchParams({ csrf, title: "Treino D", count: "1",
      ex_0: "mock-012|Desenvolvimento Militar (Halter)", sets_0: "4", reps_0: "8-10",
      rest_0: "90", notes_0: "", folder_id: "create", new_folder_title: "Antifofista Semana 6" }) });
  assert.match(await approve.text(), /new-folder:Antifofista Semana 6/);
});

test("PT names match official EN catalog, not user's custom PT exercises", () => {
  // Real Hevy catalog shape: official templates in English (is_custom:false)
  // mixed with the account's own PT custom exercises (is_custom:true).
  const catalog = [
    { id: "custom-supino", title: "Supino Reto (Halter)", is_custom: true },
    { id: "79D0BB3A", title: "Bench Press (Barbell)", is_custom: false },
    { id: "3601968B", title: "Bench Press (Dumbbell)", is_custom: false },
    { id: "custom-rosca", title: "Rosca Direta (Cabo)", is_custom: true },
    { id: "off-curl", title: "Bicep Curl (Barbell)", is_custom: false },
    { id: "off-lat", title: "Lat Pulldown (Cable)", is_custom: false },
    { id: "off-legpress", title: "Leg Press (Machine)", is_custom: false },
    { id: "off-legext", title: "Leg Extension (Machine)", is_custom: false },
    { id: "off-seatedcurl", title: "Seated Leg Curl (Machine)", is_custom: false },
    { id: "off-lyingcurl", title: "Lying Leg Curl (Machine)", is_custom: false },
    { id: "off-rdl", title: "Romanian Deadlift (Barbell)", is_custom: false },
    { id: "off-calf", title: "Standing Calf Raise", is_custom: false },
    { id: "off-crunch", title: "Crunch (Machine)", is_custom: false },
    { id: "off-shoulder", title: "Shoulder Press (Dumbbell)", is_custom: false },
    { id: "off-lat-raise", title: "Lateral Raise (Dumbbell)", is_custom: false },
    { id: "off-triceps", title: "Triceps Rope Pushdown", is_custom: false },
    { id: "off-squat", title: "Squat (Barbell)", is_custom: false },
    { id: "off-row", title: "Bent Over Row (Barbell)", is_custom: false },
    { id: "off-fly", title: "Chest Fly (Dumbbell)", is_custom: false },
    { id: "off-revfly", title: "Rear Delt Reverse Fly (Dumbbell)", is_custom: false },
  ];
  const prev = buildPreview([
    "Treino D",
    "Desenvolvimento com Halteres 4x8-10 descanso 90s",
    "Elevação Lateral 3x12-15 descanso 45s",
    "Crucifixo Invertido 3x12 descanso 60s",
    "Rosca Direta 3x10 descanso 60s",
    "Tríceps Corda 3x12 descanso 45s",
    "Supino Reto 4x8",
    "Puxada Alta 3x10",
    "Remada Curvada 3x10",
    "Agachamento Livre 4x6",
    "Leg Press 45 3x12",
    "Cadeira Extensora 3x12",
    "Cadeira Flexora 3x12",
    "Mesa Flexora 3x10",
    "Stiff 3x10",
    "Panturrilha em Pé 4x15",
    "Abdominal Máquina 3x12",
    "Crucifixo 3x12",
  ].join("\n"), catalog);
  const byRaw = Object.fromEntries(prev.exercises.map(e => [e.raw_name, e]));
  const expected = {
    "Desenvolvimento com Halteres": "off-shoulder",
    "Elevação Lateral": "off-lat-raise",
    "Crucifixo Invertido": "off-revfly",
    "Rosca Direta": "off-curl",
    "Tríceps Corda": "off-triceps",
    "Supino Reto": "79D0BB3A",
    "Puxada Alta": "off-lat",
    "Remada Curvada": "off-row",
    "Agachamento Livre": "off-squat",
    "Leg Press 45": "off-legpress",
    "Cadeira Extensora": "off-legext",
    "Cadeira Flexora": "off-seatedcurl",
    "Mesa Flexora": "off-lyingcurl",
    "Stiff": "off-rdl",
    "Panturrilha em Pé": "off-calf",
    "Abdominal Máquina": "off-crunch",
    "Crucifixo": "off-fly",
  };
  for (const [raw, id] of Object.entries(expected)) {
    assert.equal(byRaw[raw].exercise_template_id, id, raw);
    assert.equal(byRaw[raw].is_custom, false, raw);
    assert.equal(byRaw[raw].needs_check, false, raw);
  }
});

test("no reasonable match -> match null (no silent fuzzy/custom pick)", () => {
  const prev = buildPreview("Treino X\nExercício Inventado do Coach 3x10",
    [{ id: "a", title: "Bench Press (Barbell)", is_custom: false }]);
  assert.equal(prev.exercises[0].match, null);
  assert.equal(prev.exercises[0].exercise_template_id, null);
  assert.equal(prev.exercises[0].needs_check, true);
});

test("approve with unresolved exercise is blocked with clear message", async () => {
  const home = await req("/");
  const cookie = home.headers.get("Set-Cookie").split(";")[0];
  const csrf = (await home.text()).match(/name='csrf' value='([^']+)'/)[1];
  const approve = await req("/approve", { method: "POST", headers: { Cookie: cookie },
    body: new URLSearchParams({ csrf, title: "Treino X", count: "1", ex_0: "",
      raw_0: "Exercício Inventado do Coach", sets_0: "3", reps_0: "10", rest_0: "", notes_0: "" }) });
  assert.equal(approve.status, 400);
  assert.match(await approve.text(), /Exercício Inventado do Coach/);
});

test("concurrent expired sessions share one OAuth refresh per Worker isolate", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    await new Promise(resolve => setTimeout(resolve, 15));
    return new Response(JSON.stringify({ access_token: "fresh-access", refresh_token: "fresh-refresh", expires_in: 3600 }), {
      status: 200, headers: { "Content-Type": "application/json" }
    });
  };
  try {
    const config = { tokenUrl: "https://hevy.example/token", clientId: "client", clientSecret: "secret" };
    const expired = { access_token: "old-access", refresh_token: "same-refresh", expires_at: 0 };
    const [a, b] = await Promise.all([ensureFresh(config, expired), ensureFresh(config, { ...expired })]);
    assert.equal(calls, 1);
    assert.equal(a.access_token, "fresh-access");
    assert.equal(b.access_token, "fresh-access");
    assert.equal(a.refresh_token, "fresh-refresh");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("internal cache refresh header is never forwarded to Hevy", async () => {
  const originalFetch = globalThis.fetch;
  let receivedHeaders;
  globalThis.fetch = async (_url, init) => {
    receivedHeaders = new Headers(init.headers);
    return new Response(JSON.stringify({ workouts: [] }), { status: 200 });
  };
  try {
    await hevyRequest("https://hevy.example/v1/workouts?page=1", {
      headers: { Authorization: "Bearer header-test", "X-CoachLink-Refresh": "1" }
    });
    assert.equal(receivedHeaders.get("Authorization"), "Bearer header-test");
    assert.equal(receivedHeaders.has("X-CoachLink-Refresh"), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("workout GET responses are cached until local-day expiry and explicit refresh bypasses cache", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => new Response(JSON.stringify({ workouts: [{ id: "cache-test-" + (++calls) }] }), {
    status: 200, headers: { "Content-Type": "application/json" }
  });
  try {
    const url = "https://hevy.example/v1/workouts?page=1&pageSize=10";
    const headers = { Authorization: "Bearer cache-test-token" };
    const first = await hevyRequest(url, { headers });
    const second = await hevyRequest(url, { headers });
    assert.equal(calls, 1);
    assert.equal(second.workouts[0].id, first.workouts[0].id);
    const refreshed = await hevyRequest(url, { headers: { ...headers, "X-CoachLink-Refresh": "1" } });
    assert.equal(calls, 2);
    assert.notEqual(refreshed.workouts[0].id, first.workouts[0].id);
    const afterRefresh = await hevyRequest(url, { headers });
    assert.equal(calls, 2);
    assert.equal(afterRefresh.workouts[0].id, refreshed.workouts[0].id);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("simultaneous identical Hevy reads share one in-flight request", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    await new Promise(resolve => setTimeout(resolve, 20));
    return new Response(JSON.stringify({ workouts: [{ id: "coalesced" }] }), { status: 200 });
  };
  try {
    const url = "https://hevy.example/v1/workouts?page=coalesce";
    const headers = { Authorization: "Bearer coalesce-token" };
    const [a, b, c] = await Promise.all([
      hevyRequest(url, { headers }), hevyRequest(url, { headers }), hevyRequest(url, { headers })
    ]);
    assert.equal(calls, 1);
    assert.equal(a.workouts[0].id, "coalesced");
    assert.equal(b.workouts[0].id, "coalesced");
    assert.equal(c.workouts[0].id, "coalesced");
  } finally { globalThis.fetch = originalFetch; }
});


test("sticker renderer keeps the three modes and displays the supplied Hevy summary", () => {
  const workout = {
    title: "Upper",
    start_time: "2026-12-24T10:00:00Z",
    end_time: "2026-12-24T10:57:00Z",
    summary: { exercise_count: 7, set_count: 21, rep_count: 216, volume_kg: 8970 },
    exercises: [{ title: "Bench Press", sets: [{ reps: 10, weight_kg: 80, type: "normal" }] }],
  };
  const html = renderWorkoutStickerPage(workout, "pt", value => String(value));
  assert.match(html, /data-style="minimal"/);
  assert.match(html, /data-style="athlete"/);
  assert.match(html, /data-style="social"/);
  assert.match(html, /"exercises":"7"/);
  assert.match(html, /"sets":"21"/);
  assert.match(html, /"reps":"216"/);
  assert.match(html, /"volume":"8.970 kg"/);
  assert.doesNotMatch(html, /"volume":"800 kg"/);
  assert.match(html, /data-bg="transparent"/);
  assert.match(html, /data-bg="surface"/);
  assert.match(html, /Bench Press/);
  const inlineScript = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1];
  assert.ok(inlineScript, "sticker runtime script should be present");
  assert.doesNotThrow(() => new vm.Script(inlineScript), "sticker runtime script must parse before the browser runs it");
});

test("sticker renderer derives missing metrics from logged Hevy sets", () => {
  const workout = {
    title: "Upper",
    start_time: "2026-12-24T10:00:00Z",
    end_time: "2026-12-24T10:57:00Z",
    exercises: [
      { title: "Bench Press", sets: [
        { type: "normal", reps: 10, weight_kg: 80 },
        { type: "warmup", reps: 5, weight_kg: 40 },
      ] },
      { title: "Lat Pulldown", sets: [
        { type: "normal", reps: 8, weight_kg: 50 },
      ] },
    ],
  };
  const html = renderWorkoutStickerPage(workout, "pt", value => String(value));
  assert.match(html, /"exercises":"2"/);
  assert.match(html, /"sets":"3"/);
  assert.match(html, /"reps":"23"/);
  assert.match(html, /"volume":"1\.400 kg"/);
});
test("sticker renderer omits duration when workout timestamps are incomplete", () => {
  const html = renderWorkoutStickerPage({ title: "Upper", start_time: "2026-12-24T10:00:00Z" }, "pt", value => String(value));
  assert.doesNotMatch(html, /57 min/);
  assert.match(html, /COACHLINK/);
});


test("sticker counters are optional and included in the shared render payload", () => {
  const workout = {
    title: "Upper",
    start_time: "2026-12-24T10:00:00Z",
    end_time: "2026-12-24T10:57:00Z",
    stickerCounters: { weekly: 3, lifetime: 34 },
    exercises: [{ title: "Bench Press", sets: [{ reps: 10, weight_kg: 80, type: "normal" }] }],
  };
  const html = renderWorkoutStickerPage(workout, "pt", value => String(value));
  assert.match(html, /"counters":\{"weekly":3,"lifetime":34\}/);
  assert.match(html, /TREINO DA SEMANA/);
  assert.match(html, /º TREINO/);
  assert.match(html, /WORKOUT #/);
  assert.match(html, /WEEK /);
  assert.doesNotThrow(() => new vm.Script(html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1] || ""));
});

test("sticker counters remain safely omitted when Hevy counter reads are unavailable", () => {
  const workout = {
    title: "Upper",
    start_time: "2026-12-24T10:00:00Z",
    end_time: "2026-12-24T10:57:00Z",
  };
  const html = renderWorkoutStickerPage(workout, "pt", value => String(value));
  assert.match(html, /"counters":\{"weekly":null,"lifetime":null\}/);
});

test("full-cycle import: page, preview tree and mock dry-run", async () => {
  const pageRes = await req("/cycle?lang=pt");
  assert.equal(pageRes.status, 200);
  const html = await pageRes.text();
  assert.match(html, /Importar ciclo completo/);
  const csrf = html.match(/name='csrf' value='([^']+)'/)[1];
  const cookie = pageRes.headers.get("set-cookie").split(";")[0];
  const text = "Semana 1\nTREINO A\nSupino Inclinado Smith 3x8a12\nAbdominal Máquina 3x12\nCardio Escada 30min\nTREINO B\nRemada Sentada 3x8a12\nAbdominal Máquina 3x12\nSemana 2\nTREINO A\nSupino Inclinado Smith 3x5a9 (Backoffset última série)";
  const post = (path, fields) => req(path, { method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookie },
    body: new URLSearchParams({ csrf, prefix: "Antifofista 04", text, ...fields }) });
  const preview = await post("/cycle/preview", {});
  assert.equal(preview.status, 200);
  const previewHtml = await preview.text();
  assert.match(previewHtml, /Antifofista 04 s01/);
  assert.match(previewHtml, /Antifofista 04 s02/);
  assert.match(previewHtml, /Backoffset última série/);
  assert.match(previewHtml, /removido de B\/D\/F/);
  const dry = await post("/cycle/import", { week: "1" });
  assert.equal(dry.status, 200);
  const dryHtml = await dry.text();
  assert.match(dryHtml, /1<\/strong> pastas/);
  assert.match(dryHtml, /duration_seconds/);
  const noWeek = await post("/cycle/import", {});
  assert.equal(noWeek.status, 400);
});

test("regression 28/12: Smith, crossover press vs cross over, 45, (H), cardio", () => {
  const catalog=[
    {id:"smith",title:"Incline Bench Press (Smith Machine)",is_custom:false},
    {id:"db",title:"Incline Bench Press (Dumbbell)",is_custom:false},
    {id:"cablepress",title:"Bench Press (Cable)",is_custom:false},
    {id:"flycross",title:"Cable Fly Crossovers",is_custom:false},
    {id:"lat",title:"Lateral Raise (Dumbbell)",is_custom:false},
    {id:"shoulder",title:"Shoulder Press (Dumbbell)",is_custom:false},
    {id:"stair",title:"Stair Machine (Steps)",is_custom:false},
  ];
  const prev=buildPreview(["Treino A","Supino Inclinado Smith 3x8a12","Crossover Press 3x10a12","Cross Over 3x12a15","Elevação Lateral 45° 3x12a15","Desenvolvimento (H) 3x8a12","Cardio Escada 30min"].join("\n"),catalog);
  const byRaw=Object.fromEntries(prev.exercises.map(e=>[e.raw_name,e]));
  assert.equal(byRaw["Supino Inclinado Smith"].exercise_template_id,"smith");
  assert.equal(byRaw["Crossover Press"].exercise_template_id,"cablepress");
  assert.equal(byRaw["Cross Over"].exercise_template_id,"flycross");
  assert.notEqual(byRaw["Crossover Press"].exercise_template_id,byRaw["Cross Over"].exercise_template_id);
  assert.equal(byRaw["Elevação Lateral 45°"].exercise_template_id,"lat");
  assert.ok(byRaw["Elevação Lateral 45°"].confidence<0.9);
  assert.equal(byRaw["Desenvolvimento (H)"].exercise_template_id,"shoulder");
  assert.equal(byRaw["Cardio Escada"].exercise_template_id,"stair");
  assert.equal(byRaw["Cardio Escada"].duration_seconds,1800);
  const payload=buildRoutinePayload("A",prev.exercises);
  const cardio=payload.routine.exercises.find(e=>e.exercise_template_id==="stair");
  assert.equal(cardio.sets[0].duration_seconds,1800);
});

test("production mock off + not connected shows connect banner, not demo mode", async () => {
  const env={COACHLINK_MOCK_MODE:"0",COACHLINK_SESSION_SECRET:"test-only",HEVY_CLIENT_SECRET:"test-client-secret"};
  const res=await worker.fetch(new Request("https://coachlink.evertonlima.net/cycle?lang=pt"),env);
  const html=await res.text();
  assert.match(html,/não está conectado ao Hevy/);
  assert.doesNotMatch(html,/Modo demonstração/);
  const health=await (await worker.fetch(new Request("https://coachlink.evertonlima.net/healthz"),env)).json();
  assert.equal(health.mock_mode,false);
});

test("Búlgaro matches Bulgarian Split Squat variant in real catalog", () => {
  const catalog=[
    {id:"bul-db",title:"Bulgarian Split Squat (Dumbbell)",is_custom:false},
    {id:"bul-bb",title:"Bulgarian Split Squat (Barbell)",is_custom:false},
  ];
  const prev=buildPreview("Treino F\nBúlgaro 3x8a12",catalog);
  assert.equal(prev.exercises[0].exercise_template_id,"bul-db");
  assert.equal(prev.exercises[0].match,"Bulgarian Split Squat (Dumbbell)");
});

test("cycle preview lists loose observations by name with target picker", async () => {
  const pageRes = await req("/cycle?lang=pt");
  const html = await pageRes.text();
  const csrf = html.match(/name='csrf' value='([^']+)'/)[1];
  const cookie = pageRes.headers.get("set-cookie").split(";")[0];
  const text = ["Exercício Semana 1 Semana 2 Semana 3 Semana 4 Semana 5 Semana 6 Semana 7 Semana 8","Observação","Treino A",
    "Supino Inclinado Smith 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5",
    "Crossover Press 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5",
    "Backoffset última série"].join("\n");
  const post = (path, fields) => req(path, { method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookie },
    body: new URLSearchParams({ csrf, prefix: "Antifofista 04", text, ...fields }) });
  const previewHtml = await (await post("/cycle/preview", {})).text();
  assert.match(previewHtml, /Observações da planilha/);
  assert.match(previewHtml, /Backoffset última série/);
  assert.match(previewHtml, /name='note_target_0'/);
  assert.match(previewHtml, /Não anexar/);
  const dryHtml = await (await post("/cycle/import", { week: "1", note_target_0: "Crossover Press", note_weeks_0: "all" })).text();
  assert.match(dryHtml, /Backoffset última série/);
});

test("cycle import runs one week per request under the subrequest budget (28/12 regression)", async () => {
  const env={COACHLINK_MOCK_MODE:"0",COACHLINK_SESSION_SECRET:"test-lotes",HEVY_CLIENT_SECRET:"test-client-secret"};
  const originalFetch=globalThis.fetch;
  const folders=[],routines=[];
  let calls=0;
  const jsonRes=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{"Content-Type":"application/json"}});
  globalThis.fetch=async(url,init={})=>{
    calls++;
    const u=new URL(url),method=init.method||"GET";
    if(u.pathname==="/api/token") return jsonRes({access_token:"tok-lotes-"+Date.now(),refresh_token:"r",expires_in:3600});
    if(u.pathname==="/v1/exercise_templates"&&method==="GET"){
      const page=+u.searchParams.get("page");
      const templates=page===1?[{id:"smith",title:"Incline Bench Press (Smith Machine)",is_custom:false}]
        :Array.from({length:100},(_,i)=>({id:`filler-${page}-${i}`,title:`Filler ${page} ${i}`,is_custom:false}));
      return jsonRes({exercise_templates:templates,page_count:6});
    }
    // Faithful Hevy pageSize caps (28/12 regression): routines/folders max
    // 10, templates max 100; exceeding is a hard 400, not a clamp.
    if(method==="GET"&&u.searchParams.has("pageSize")){
      const cap=u.pathname==="/v1/exercise_templates"?100:10;
      if(+u.searchParams.get("pageSize")>cap)
        return jsonRes({error:`pageSize must be less than or equal to ${cap}`},400);
    }
    const paginate=(items,key)=>{
      const page=+u.searchParams.get("page")||1,size=+u.searchParams.get("pageSize")||10;
      return jsonRes({[key]:items.slice((page-1)*size,page*size),page,page_count:Math.max(1,Math.ceil(items.length/size))});
    };
    if(u.pathname==="/v1/routine_folders"&&method==="GET") return paginate(folders,"routine_folders");
    if(u.pathname==="/v1/routine_folders"&&method==="POST"){
      const title=JSON.parse(init.body).routine_folder.title;
      const folder={id:folders.length+1,title};folders.push(folder);
      return jsonRes({routine_folder:folder});
    }
    if(u.pathname==="/v1/routines"&&method==="GET") return paginate(routines,"routines");
    if(u.pathname==="/v1/routines"&&method==="POST"){
      const routine=JSON.parse(init.body).routine;
      routines.push({id:routines.length+1,title:routine.title,folder_id:routine.folder_id});
      return jsonRes({routine});
    }
    throw new Error("unexpected fetch "+method+" "+url);
  };
  try{
    const wreq=(path,init)=>worker.fetch(new Request("https://coachlink.evertonlima.net"+path,init),env);
    const pageRes=await wreq("/cycle?lang=pt");
    const csrf=(await pageRes.text()).match(/name='csrf' value='([^']+)'/)[1];
    let cookie=pageRes.headers.get("set-cookie").split(";")[0];
    const login=await wreq("/auth/login",{headers:{Cookie:cookie}});
    cookie=login.headers.get("set-cookie").split(";")[0];
    const state=new URL(login.headers.get("Location")).searchParams.get("state");
    const callback=await wreq(`/oauth/callback?code=x&state=${state}`,{headers:{Cookie:cookie}});
    cookie=callback.headers.get("set-cookie").split(";")[0];
    const text=Array.from({length:8},(_,i)=>`Semana ${i+1}\n`+["A","B","C","D","E","F"]
      .map(w=>`TREINO ${w}\nSupino Inclinado Smith 3x8a12`).join("\n")).join("\n");
    const postWeek=async week=>{
      calls=0;
      const res=await wreq("/cycle/import-week",{method:"POST",
        headers:{"Content-Type":"application/x-www-form-urlencoded",Cookie:cookie},
        body:new URLSearchParams({csrf,prefix:"Antifofista 04",text,week:String(week)})});
      cookie=res.headers.get("set-cookie").split(";")[0];
      return {res,data:await res.json(),calls};
    };
    for(let week=1;week<=8;week++){
      const {res,data,calls:weekCalls}=await postWeek(week);
      assert.equal(res.status,200);
      assert.equal(data.created,6,`week ${week} created`);
      assert.equal(data.failed,0);
      // Worst case week 1: 6 catalog pages + 1 folder list + 1 folder create
      // + 1 routines list + 6 routine creates = 15, far below the ~50 cap.
      // Later weeks reuse the isolate catalog cache, so they cost less.
      assert.ok(weekCalls<=15,`week ${week} used ${weekCalls} subrequests`);
      assert.ok(weekCalls<50);
    }
    assert.equal(folders.length,8);assert.equal(routines.length,48);
    const resume=await postWeek(1);
    assert.equal(resume.data.created,0);assert.equal(resume.data.skipped,6);
    assert.equal(routines.length,48);
    const bad=await wreq("/cycle/import-week",{method:"POST",
      headers:{"Content-Type":"application/x-www-form-urlencoded",Cookie:cookie},
      body:new URLSearchParams({csrf,prefix:"Antifofista 04",text,week:"9"})});
    assert.equal(bad.status,400);
  }finally{ globalThis.fetch=originalFetch; }
});

test("cycle preview wires sequential per-week progress; no-JS import does one week and offers continue", async () => {
  const pageRes=await req("/cycle?lang=pt");
  const csrf=(await pageRes.text()).match(/name='csrf' value='([^']+)'/)[1];
  const cookie=pageRes.headers.get("set-cookie").split(";")[0];
  const text="Semana 1\nTREINO A\nSupino Inclinado Smith 3x8a12\nSemana 2\nTREINO A\nSupino Inclinado Smith 3x5a9";
  const post=(path,fields)=>req(path,{method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded",Cookie:cookie},
    body:new URLSearchParams({csrf,prefix:"Antifofista 04",text,...fields})});
  const previewHtml=await (await post("/cycle/preview",{})).text();
  assert.match(previewHtml,/id='cycle-import-form'/);
  assert.match(previewHtml,/id='cycle-progress'/);
  assert.match(previewHtml,/\/cycle\/import-week/);
  const weekRes=await post("/cycle/import-week",{week:"1"});
  assert.equal(weekRes.status,200);
  const weekData=await weekRes.json();
  assert.equal(weekData.dry_run,true);assert.equal(weekData.routines,1);
  const body=new URLSearchParams({csrf,prefix:"Antifofista 04",text});
  body.append("week","1");body.append("week","2");
  const multi=await req("/cycle/import",{method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded",Cookie:cookie},body});
  const multiHtml=await multi.text();
  assert.match(multiHtml,/Antifofista 04 s01/);
  assert.doesNotMatch(multiHtml,/Antifofista 04 s02/);
  assert.match(multiHtml,/Continuar: importar semana 2/);
});

test("cycle import shows immediate loading, spinner, bar and streams routine progress", async () => {
  const pageRes=await req("/cycle?lang=pt");
  const csrf=(await pageRes.text()).match(/name='csrf' value='([^']+)'/)[1];
  const cookie=pageRes.headers.get("set-cookie").split(";")[0];
  const text="Semana 1\nTREINO A\nSupino Inclinado Smith 3x8a12\nTREINO B\nRemada Sentada 3x8a12";
  const post=(path,fields)=>req(path,{method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded",Cookie:cookie},
    body:new URLSearchParams({csrf,prefix:"Antifofista 04",text,...fields})});
  const previewHtml=await (await post("/cycle/preview",{})).text();
  // Immediate feedback wiring: button id, spinner CSS, progress bar, status.
  assert.match(previewHtml,/id='cycle-import-btn'/);
  assert.match(previewHtml,/cycle-spinner/);
  assert.match(previewHtml,/cycle-bar-fill/);
  assert.match(previewHtml,/aria-busy/);
  assert.match(previewHtml,/btn\.disabled=true/);
  assert.match(previewHtml,/scrollIntoView/);
  // Streaming endpoint emits start -> done in mock dry-run.
  const streamRes=await post("/cycle/import-week",{week:"1",stream:"1"});
  assert.equal(streamRes.status,200);
  assert.match(streamRes.headers.get("Content-Type"),/application\/x-ndjson/);
  const events=(await streamRes.text()).trim().split("\n").map(line=>JSON.parse(line));
  assert.equal(events[0].type,"start");
  assert.equal(events.at(-1).type,"done");
  assert.equal(events.at(-1).dry_run,true);
  assert.equal(events.at(-1).routines,2);
});

test("cycle import on a huge account stays bounded (28/12 third failure)", async () => {
  const env={COACHLINK_MOCK_MODE:"0",COACHLINK_SESSION_SECRET:"test-big",HEVY_CLIENT_SECRET:"test-client-secret"};
  const originalFetch=globalThis.fetch;
  // Huge account: 300 folders (30 pages), 600 routines (60 pages).
  let folders=Array.from({length:300},(_,i)=>({id:1000+i,title:`Pasta antiga ${i}`}));
  let routines=Array.from({length:600},(_,i)=>({id:5000+i,title:`Rotina antiga ${i}`,folder_id:1000+(i%300)}));
  let calls=0; const byPath={};
  const jsonRes=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{"Content-Type":"application/json"}});
  globalThis.fetch=async(url,init={})=>{
    calls++; const u=new URL(url),method=init.method||"GET";
    byPath[method+" "+u.pathname]=(byPath[method+" "+u.pathname]||0)+1;
    if(u.pathname==="/api/token") return jsonRes({access_token:"tok-big-"+Date.now(),refresh_token:"r",expires_in:3600});
    if(method==="GET"&&u.searchParams.has("pageSize")){
      const cap=u.pathname==="/v1/exercise_templates"?100:10;
      if(+u.searchParams.get("pageSize")>cap)
        return jsonRes({error:`pageSize must be less than or equal to ${cap}`},400);
    }
    const paginate=(items,key)=>{
      const page=+u.searchParams.get("page")||1,size=+u.searchParams.get("pageSize")||10;
      return jsonRes({[key]:items.slice((page-1)*size,page*size),page,page_count:Math.max(1,Math.ceil(items.length/size))});
    };
    if(u.pathname==="/v1/exercise_templates"&&method==="GET")
      return jsonRes({exercise_templates:[{id:"smith",title:"Incline Bench Press (Smith Machine)",is_custom:false}],page_count:6});
    if(u.pathname==="/v1/routine_folders"&&method==="GET") return paginate(folders,"routine_folders");
    if(u.pathname==="/v1/routine_folders"&&method==="POST"){
      const title=JSON.parse(init.body).routine_folder.title;
      const folder={id:9000+folders.length,title};folders.unshift(folder); // new folder at index 0
      return jsonRes({routine_folder:folder});
    }
    if(u.pathname==="/v1/routines"&&method==="GET") return paginate(routines,"routines");
    if(u.pathname==="/v1/routines"&&method==="POST"){
      const routine=JSON.parse(init.body).routine;
      routines.unshift({id:90000+routines.length,title:routine.title,folder_id:routine.folder_id});
      return jsonRes({routine:{...routine,id:90000+routines.length}});
    }
    throw new Error("unexpected fetch "+method+" "+url);
  };
  try{
    const wreq=(path,init)=>worker.fetch(new Request("https://coachlink.evertonlima.net"+path,init),env);
    const pageRes=await wreq("/cycle?lang=pt");
    const csrf=(await pageRes.text()).match(/name='csrf' value='([^']+)'/)[1];
    let cookie=pageRes.headers.get("set-cookie").split(";")[0];
    const login=await wreq("/auth/login",{headers:{Cookie:cookie}});
    cookie=login.headers.get("set-cookie").split(";")[0];
    const state=new URL(login.headers.get("Location")).searchParams.get("state");
    const callback=await wreq(`/oauth/callback?code=x&state=${state}`,{headers:{Cookie:cookie}});
    cookie=callback.headers.get("set-cookie").split(";")[0];
    const text="Semana 1\n"+["A","B","C","D","E","F"].map(w=>`TREINO ${w}\nSupino Inclinado Smith 3x8a12`).join("\n");
    const templateIds=JSON.stringify({"Supino Inclinado Smith":"smith"});
    const postWeek=async extra=>{
      calls=0; for(const k of Object.keys(byPath)) delete byPath[k];
      const res=await wreq("/cycle/import-week",{method:"POST",
        headers:{"Content-Type":"application/x-www-form-urlencoded",Cookie:cookie},
        body:new URLSearchParams({csrf,prefix:"Antifofista 04",text,week:"1",template_ids:templateIds,...extra})});
      cookie=res.headers.get("set-cookie").split(";")[0];
      return {res,data:await res.json(),calls,byPath:{...byPath}};
    };
    // Week 1, target folder not in the 3 scanned pages: bounded scan,
    // create folder, no routine listing (fresh folder), 6 creates.
    const first=await postWeek({});
    assert.equal(first.res.status,200);
    assert.equal(first.data.created,6);assert.equal(first.data.failed,0);
    assert.equal(first.data.folder_check,"partial");
    assert.equal(first.byPath["GET /v1/routine_folders"],3);
    assert.equal(first.byPath["GET /v1/routines"]||0,0);
    assert.equal(first.byPath["GET /v1/exercise_templates"]||0,0);
    assert.equal(first.calls,10);assert.ok(first.calls<50);
    // Resume with client state: lists nothing at all.
    const resumed=await postWeek({known_folder_id:String(first.data.folder_id),
      known_done:JSON.stringify(first.data.done_titles)});
    assert.equal(resumed.data.created,0);assert.equal(resumed.data.skipped,6);
    assert.equal(resumed.calls,0);
    // Resume without client state (reload): target folder + its routines
    // are recent (index 0 / grouped first), found on page 1 of each scan.
    const reloaded=await postWeek({});
    assert.equal(reloaded.data.created,0);assert.equal(reloaded.data.skipped,6);
    assert.equal(reloaded.byPath["GET /v1/routine_folders"],1);
    assert.equal(reloaded.byPath["GET /v1/routines"],1);
    assert.equal(reloaded.calls,2);assert.ok(reloaded.calls<50);
  }finally{ globalThis.fetch=originalFetch; }
});

test("loading overlay covers JS, no-JS and continue paths", async () => {
  const pageRes=await req("/cycle?lang=pt");
  const html=await pageRes.text();
  const csrf=html.match(/name='csrf' value='([^']+)'/)[1];
  const cookie=pageRes.headers.get("set-cookie").split(";")[0];
  // Global overlay + submit listener on every page.
  assert.match(html,/id='global-loading'/);
  assert.match(html,/global-spinner/);
  assert.match(html,/Não feche esta tela/);
  assert.match(html,/addEventListener\('submit'/);
  assert.match(html,/data-loading='Montando o preview do ciclo…'/);
  const text="Semana 1\nTREINO A\nSupino Inclinado Smith 3x8a12\nSemana 2\nTREINO A\nSupino Inclinado Smith 3x5a9";
  const post=(path,fields)=>req(path,{method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded",Cookie:cookie},
    body:new URLSearchParams({csrf,prefix:"Antifofista 04",text,...fields})});
  const previewHtml=await (await post("/cycle/preview",{})).text();
  assert.match(previewHtml,/id='cycle-import-form'[^>]*data-loading='Cadastrando…'/);
  assert.match(previewHtml,/name='template_ids'/);
  assert.match(previewHtml,/__coachlinkLoading\.set/);
  assert.match(previewHtml,/__coachlinkLoading\.hide/);
  assert.match(previewHtml,/known_folder_id/);
  // No-JS continue form carries its own loading label + template ids.
  const body=new URLSearchParams({csrf,prefix:"Antifofista 04",text});
  body.append("week","1");body.append("week","2");
  const multiHtml=await (await req("/cycle/import",{method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded",Cookie:cookie},body})).text();
  assert.match(multiHtml,/data-loading='Cadastrando semana 2…'/);
  assert.match(multiHtml,/Continuar: importar semana 2/);
  assert.match(multiHtml,/name='template_ids'/);
});

test("hevyRequest surfaces sanitized Hevy error detail (28/12 pageSize 400)", async () => {
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(
    JSON.stringify({error:"pageSize must be less than or equal to 10 https://example.com/secret?token=abc"}),
    {status:400,headers:{"Content-Type":"application/json"}});
  try{
    await assert.rejects(
      hevyRequest("https://hevy.example/v1/routines?page=1&pageSize=100"),
      err=>err.status===400
        && /pageSize must be less than or equal to 10/.test(err.message)
        && !/example\.com|token=/.test(err.message));
  }finally{ globalThis.fetch=originalFetch; }
});

// --- sticker regression 28/12: logged-in /sticker, faithful Hevy mock ---
async function sealedCookie(session) {
  const enc = new TextEncoder();
  const hash = await crypto.subtle.digest("SHA-256", enc.encode("coachlink-session:test-only"));
  const key = await crypto.subtle.importKey("raw", hash, { name: "AES-GCM" }, false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(session)));
  const out = new Uint8Array(iv.length + ct.byteLength); out.set(iv); out.set(new Uint8Array(ct), iv.length);
  return "cl_sid=" + Buffer.from(out).toString("base64url");
}
const stickerEnv = { COACHLINK_SESSION_SECRET: "test-only", HEVY_CLIENT_SECRET: "s", HEVY_API_BASE: "https://hevy.example", HEVY_TOKEN_URL: "https://hevy.example/token" };
const bigWorkout = { id: "w-big", title: "Treino A", start_time: new Date().toISOString(), end_time: new Date().toISOString(),
  summary: { exercise_count: 1, set_count: 3, rep_count: 30, volume_kg: 1000 },
  exercises: [{ title: "Bench Press", sets: [{ type: "normal", weight_kg: 50, reps: 10 }] }] };

test("sticker logged-in renders from page 1 only on a huge account", async () => {
  const originalFetch = globalThis.fetch; const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    const u = new URL(url);
    if (u.pathname === "/v1/workouts/count") return Response.json({ workout_count: 475 });
    if (u.pathname === "/v1/workouts") {
      assert.ok(Number(u.searchParams.get("pageSize")) <= 10, "pageSize cap");
      return Response.json({ page: 1, page_count: 48, workouts: [bigWorkout] });
    }
    return Response.json({ error: "unexpected " + u.pathname }, { status: 500 });
  };
  try {
    const cookie = await sealedCookie({ lang: "pt", tokens: { access_token: "tok-big", expires_at: Date.now()/1000 + 3600 } });
    const res = await worker.fetch(new Request("https://coachlink.evertonlima.net/sticker", { headers: { Cookie: cookie } }), stickerEnv);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /Treino A|Bench Press/);
    assert.ok(urls.length <= 8, "no full-account pagination: " + urls.join(","));
  } finally { globalThis.fetch = originalFetch; }
});

test("sticker 403 shows reconnect-with-permissions, 5xx shows sanitized detail", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ error: "insufficient scope" }, { status: 403 });
    let cookie = await sealedCookie({ lang: "pt", tokens: { access_token: "tok-403", expires_at: Date.now()/1000 + 3600 } });
    let res = await worker.fetch(new Request("https://coachlink.evertonlima.net/sticker", { headers: { Cookie: cookie } }), stickerEnv);
    assert.equal(res.status, 403);
    assert.match(await res.text(), /Reconecte concedendo as permissões/);

    globalThis.fetch = async () => Response.json({ error: "boom https://internal.example/x" }, { status: 503 });
    cookie = await sealedCookie({ lang: "pt", tokens: { access_token: "tok-503", expires_at: Date.now()/1000 + 3600 } });
    res = await worker.fetch(new Request("https://coachlink.evertonlima.net/sticker", { headers: { Cookie: cookie } }), stickerEnv);
    assert.equal(res.status, 502);
    const html = await res.text();
    assert.match(html, /Hevy API request failed \(503\): boom/);
    assert.doesNotMatch(html, /internal\.example/);
  } finally { globalThis.fetch = originalFetch; }
});

test("sticker stale-if-error: transient 429/5xx serves last good workouts, 403 does not", async () => {
  const originalFetch = globalThis.fetch;
  const url = "https://hevy.example/v1/workouts?page=1&pageSize=10";
  const headers = { Authorization: "Bearer tok-stale" };
  try {
    globalThis.fetch = async () => Response.json({ page: 1, page_count: 1, workouts: [bigWorkout] });
    const first = await hevyRequest(url, { headers });
    assert.equal(first.workouts[0].id, "w-big");
    // Force revalidation past the fresh cache via refresh flag path is not
    // cached; instead simulate expiry by requesting with refresh=0 after
    // a failing upstream and a manually aged entry is not accessible, so
    // verify the error path through a second token that first succeeds.
    globalThis.fetch = async () => Response.json({ error: "slow down" }, { status: 429, headers: { "Retry-After": "30" } });
    const stale = await hevyRequest(url, { headers: { ...headers, "X-CoachLink-Refresh": "1" } });
    assert.equal(stale.workouts[0].id, "w-big");
    globalThis.fetch = async () => Response.json({ error: "scope" }, { status: 403 });
    await assert.rejects(() => hevyRequest(url, { headers: { ...headers, "X-CoachLink-Refresh": "1" } }), /403/);
  } finally { globalThis.fetch = originalFetch; }
});

test("sticker refresh failure surfaces detail instead of bare generic", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ error: "invalid_grant" }, { status: 400 });
  try {
    const cookie = await sealedCookie({ lang: "pt", tokens: { access_token: "old", refresh_token: "dead", expires_at: Date.now()/1000 - 10 } });
    const res = await worker.fetch(new Request("https://coachlink.evertonlima.net/sticker", { headers: { Cookie: cookie } }), stickerEnv);
    assert.equal(res.status, 502);
    assert.match(await res.text(), /invalid_grant/);
  } finally { globalThis.fetch = originalFetch; }
});

test("oauth state: signed stateless callback works without the starting cookie", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ access_token: "tok-oauth", refresh_token: "r", expires_in: 3600 });
  try {
    // Start login in "browser A" (cookie kept), finish in "browser B" (no cookie).
    const login = await worker.fetch(new Request("https://coachlink.evertonlima.net/auth/login?next=/sticker&lang=pt"), stickerEnv);
    assert.equal(login.status, 302);
    const state = new URL(login.headers.get("Location")).searchParams.get("state");
    assert.ok(state.includes("."), "signed state");
    const cb = await worker.fetch(new Request("https://coachlink.evertonlima.net/oauth/callback?code=abc&state=" + encodeURIComponent(state)), stickerEnv);
    assert.equal(cb.status, 302);
    assert.equal(cb.headers.get("Location"), "/sticker");
    assert.ok(cb.headers.get("Set-Cookie")?.includes("cl_sid="), "session set in finishing browser");
    // Replay of the same state is rejected with guidance + clean retry.
    const replay = await worker.fetch(new Request("https://coachlink.evertonlima.net/oauth/callback?code=abc&state=" + encodeURIComponent(state)), stickerEnv);
    assert.equal(replay.status, 400);
    const html = await replay.text();
    assert.match(html, /navegador/);
    assert.match(html, /\/auth\/login\?next=/);
  } finally { globalThis.fetch = originalFetch; }
});

test("oauth state: mismatch and expired state rejected with same-browser guidance", async () => {
  const bad = await worker.fetch(new Request("https://coachlink.evertonlima.net/oauth/callback?code=abc&state=lixo.assinatura&lang=pt"), stickerEnv);
  assert.equal(bad.status, 400);
  assert.match(await bad.text(), /sem trocar de navegador/);
  const { makeOAuthState, verifyOAuthState } = await import("../src/index.ts");
  const expired = await makeOAuthState("test-only", "/sticker", "pt", Date.now() - 11 * 60 * 1000);
  assert.equal(await verifyOAuthState("test-only", expired), null);
  const fresh = await makeOAuthState("test-only", "/sticker", "pt");
  assert.equal((await verifyOAuthState("test-only", fresh))?.next, "/sticker");
  assert.equal(await verifyOAuthState("wrong-secret", await makeOAuthState("test-only", "/", "pt")), null);
});

test("sticker title fit: shrink, wrap 2 lines, ellipsis only as last resort (all styles)", () => {
  const html = renderWorkoutStickerPage({ title: "Bíceps, tríceps e deltóides" }, "pt", v => String(v));
  const script = html.match(/<script>\s*([\s\S]*?)<\/script>/)?.[1] || "";
  // Extract the pure fit helpers from the inline runtime and exercise them directly.
  const helpers = script.match(/const estWidth=[\s\S]*?const names=/)?.[0].replace(/const names=$/, "");
  assert.ok(helpers, "fit helpers present");
  const fitTitle = new Function(helpers + "; return fitTitle;")();
  const estWidth = new Function(helpers + "; return estWidth;")();
  // Style geometries: [maxWidth, baseSize, minSize]
  const styles = { minimal: [924, 62, 36], athlete: [478, 82, 40], social: [928, 94, 46] };
  for (const [style, [maxWidth, base, min]] of Object.entries(styles)) {
    const short = fitTitle("Upper", maxWidth, base, min);
    assert.deepEqual(short, { lines: ["Upper"], size: base }, style + " short keeps base size");
    const long = fitTitle("Bíceps, tríceps e deltóides", maxWidth, base, min);
    assert.ok(long.lines.length <= 2, style + " long <=2 lines");
    assert.ok(long.lines.every(line => estWidth(line, long.size) <= maxWidth), style + " long fits width, no metric overlap");
    assert.equal(long.lines.join(" "), "Bíceps, tríceps e deltóides", style + " long keeps full title, no ellipsis");
    const huge = fitTitle("Treino completo de membros superiores com ênfase em peito ombros tríceps e costas ".repeat(2), maxWidth, base, min);
    assert.ok(huge.lines.length <= 2 && huge.size === min, style + " huge at min size, <=2 lines");
    assert.ok(huge.lines.every(line => estWidth(line, huge.size) <= maxWidth), style + " huge fits width");
    assert.match(huge.lines[huge.lines.length - 1], /…$/, style + " huge ellipsis last resort");
  }
  // Athlete title is confined to the left column (metrics start at x=620).
  assert.match(script, /titleText\(78,196,title,478,82,40\)/);
  assert.match(script, /titleText\(78,108,title,924,62,36,900\)/);
  assert.match(script, /titleText\(76,222,title,928,94,46\)/);
  // Preview and PNG share the SVG; export rasterizes at 2x for story legibility.
  assert.match(script, /const scale=2,baseHeight=style==="social"\?1920:style==="athlete"\?760:590/);
  assert.match(script, /canvas\.width=1080\*scale;canvas\.height=baseHeight\*scale/);
  assert.match(script, /ctx\.drawImage\(image,0,0,canvas\.width,canvas\.height\)/);
  // Small labels bumped for readability at story size, layout unchanged.
  assert.match(script, /athleteLabel=\(x,y,value,size=16\)/);
  assert.match(script, /const label=\(x,y,value\)=>text\(x,y,value,20/);
});

test("pwa oauth: callback from installed app yields single-use transfer code that activates another browser", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ access_token: "tok-pwa", refresh_token: "r", expires_in: 3600 });
  try {
    // PWA connect screen explains the Safari detour and offers paste form.
    const screen = await worker.fetch(new Request("https://coachlink.evertonlima.net/auth/pwa?next=/sticker&lang=pt"), stickerEnv);
    assert.equal(screen.status, 200);
    const screenHtml = await screen.text();
    assert.match(screenHtml, /app instalado e o Safari não compartilham/);
    assert.match(screenHtml, /\/auth\/login\?pwa=1&next=%2Fsticker/);
    assert.match(screenHtml, /action='\/auth\/transfer'/);
    const csrf = screenHtml.match(/name='csrf' value='([^']+)'/)?.[1];
    const pwaCookie = screen.headers.get("Set-Cookie")?.split(";")[0];
    assert.ok(csrf && pwaCookie, "pwa session cookie + csrf");

    // Login starts in PWA (pwa=1 in signed state), callback lands in Safari.
    const login = await worker.fetch(new Request("https://coachlink.evertonlima.net/auth/login?pwa=1&next=/sticker&lang=pt"), stickerEnv);
    const state = new URL(login.headers.get("Location")).searchParams.get("state");
    const cb = await worker.fetch(new Request("https://coachlink.evertonlima.net/oauth/callback?code=abc&state=" + encodeURIComponent(state)), stickerEnv);
    assert.equal(cb.status, 200, "pwa callback shows transfer page instead of redirecting in Safari");
    const cbHtml = await cb.text();
    assert.match(cbHtml, /Copiar código/);
    const code = cbHtml.match(/id='transfer-code'[^>]*>([^<]+)</)?.[1];
    assert.ok(code && code.length > 40, "sealed transfer code present");
    assert.doesNotMatch(cbHtml, /tok-pwa/, "raw token never rendered");

    // Redeem in the PWA browser: session cookie now carries the tokens.
    const form = new URLSearchParams({ csrf, code, next: "/sticker" });
    const redeem = await worker.fetch(new Request("https://coachlink.evertonlima.net/auth/transfer", {
      method: "POST", headers: { Cookie: pwaCookie, "Content-Type": "application/x-www-form-urlencoded" }, body: form,
    }), stickerEnv);
    assert.equal(redeem.status, 302);
    assert.equal(redeem.headers.get("Location"), "/sticker");
    const activatedCookie = redeem.headers.get("Set-Cookie")?.split(";")[0];
    globalThis.fetch = async (url) => {
      const u = new URL(url);
      if (u.pathname === "/v1/workouts/count") return Response.json({ workout_count: 1 });
      if (u.pathname === "/v1/workouts") return Response.json({ page: 1, page_count: 1, workouts: [bigWorkout] });
      return Response.json({ error: "unexpected" }, { status: 500 });
    };
    const sticker = await worker.fetch(new Request("https://coachlink.evertonlima.net/sticker", { headers: { Cookie: activatedCookie } }), stickerEnv);
    assert.equal(sticker.status, 200, "PWA session works after transfer");

    // Single use: replaying the same code is rejected.
    const replay = await worker.fetch(new Request("https://coachlink.evertonlima.net/auth/transfer", {
      method: "POST", headers: { Cookie: pwaCookie, "Content-Type": "application/x-www-form-urlencoded" }, body: form,
    }), stickerEnv);
    assert.equal(replay.status, 400);
    assert.match(await replay.text(), /já usado/);
  } finally { globalThis.fetch = originalFetch; }
});

test("pwa transfer code: expired, tampered and wrong-secret codes rejected; standalone links rewritten", async () => {
  const { makeTransferCode, redeemTransferCode } = await import("../src/index.ts");
  const tokens = { access_token: "tok-x", refresh_token: "r", expires_at: Date.now()/1000 + 3600 };
  const expired = await makeTransferCode("test-only", tokens, "pt", Date.now() - 11 * 60 * 1000);
  assert.equal(await redeemTransferCode("test-only", expired), null);
  const fresh = await makeTransferCode("test-only", tokens, "pt");
  assert.equal(await redeemTransferCode("wrong-secret", fresh), null);
  assert.equal(await redeemTransferCode("test-only", fresh.slice(0, -4) + "AAAA"), null);
  assert.equal((await redeemTransferCode("test-only", fresh))?.tokens.access_token, "tok-x");
  assert.equal(await redeemTransferCode("test-only", fresh), null, "single use");
  // Normal (non-PWA) callback still redirects; home page carries the
  // standalone rewrite that sends connect links to /auth/pwa.
  const home = await worker.fetch(new Request("https://coachlink.evertonlima.net/?lang=pt"), stickerEnv);
  const html = await home.text();
  assert.match(html, /display-mode: standalone/);
  assert.match(html, /\/auth\/pwa\?next=/);
});

test("partial duplicate check note is plain and neutral, not a yellow warning", async () => {
  const html=await (await req("/cycle?lang=pt")).text();
  assert.match(html,/\.note\{color:var\(--muted\)/);
  const src=await (await import("node:fs/promises")).readFile(new URL("../src/index.ts",import.meta.url),"utf8");
  assert.match(src,/conferimos só as pastas recentes/);
  assert.match(src,/pode ter duplicado — dá uma olhada no Hevy/);
  assert.doesNotMatch(src,/Checagem de duplicidade parcial/);
});

test("partial duplicate check note is plain and neutral, not a yellow warning", async () => {
  const html=await (await req("/cycle?lang=pt")).text();
  assert.match(html,/\.note\{color:var\(--muted\)/);
  const src=await (await import("node:fs/promises")).readFile(new URL("../src/index.ts",import.meta.url),"utf8");
  assert.match(src,/conferimos só as pastas recentes/);
  assert.match(src,/pode ter duplicado — dá uma olhada no Hevy/);
  assert.doesNotMatch(src,/Checagem de duplicidade parcial/);
});

test("standalone detection: browser keeps direct login, PWA screen button not rewritten into loop", async () => {
  const src = await (await import("node:fs/promises")).readFile(new URL("../src/index.ts", import.meta.url), "utf8");
  const script = src.match(/\(\(\)=>\{const standalone=matchMedia\('\(display-mode: standalone\)'\)[^<]*?\}\)\(\);/)?.[0];
  assert.ok(script, "standalone rewrite script present");
  const run = ({ standalone, pathname, href }) => {
    const a = { href, getAttribute: () => href };
    const document = { querySelectorAll: () => [a] };
    const location = { origin: "https://coachlink.evertonlima.net", pathname };
    const matchMedia = () => ({ matches: standalone });
    const navigator = { standalone };
    new Function("document", "location", "matchMedia", "navigator", script)(document, location, matchMedia, navigator);
    return a.href;
  };
  // Browser normal: OAuth direto, sem aviso/fluxo PWA.
  assert.equal(run({ standalone: false, pathname: "/sticker", href: "/auth/login?next=/sticker" }), "/auth/login?next=/sticker");
  // PWA real fora da tela de aviso: vai pra explicação/transferência.
  assert.equal(run({ standalone: true, pathname: "/sticker", href: "/auth/login?next=/sticker" }), "/auth/pwa?next=%2Fsticker");
  // Na tela /auth/pwa o botão Conectar (pwa=1) NÃO pode ser reescrito de volta (loop).
  assert.equal(run({ standalone: true, pathname: "/auth/pwa", href: "/auth/login?pwa=1&next=%2Fsticker" }), "/auth/login?pwa=1&next=%2Fsticker");
  // Link já marcado pwa=1 em qualquer página fica intacto.
  assert.equal(run({ standalone: true, pathname: "/", href: "/auth/login?pwa=1&next=%2F" }), "/auth/login?pwa=1&next=%2F");
});
