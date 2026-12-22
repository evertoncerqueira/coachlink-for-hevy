import { test } from "node:test";
import assert from "node:assert/strict";
import { renderWorkoutReportPage } from "../src/report-view.ts";

test("places the copyable coach summary before exercise progress", () => {
  const report = {
    summary: { sessions: 3, previousSessions: 2, sets: 24, exercises: 8, reps: 210, volume: 12345, volumeChange: 12, durationMinutes: 180, averageDurationMinutes: 60 },
    text: "Resumo de teste",
    highlights: [{ name: "Supino", priorSetLabel: "60 kg × 8 reps", currentSetLabel: "62 kg × 8 reps" }],
    exercises: [],
    insights: { topMuscle:{name:"Peito",sets:18}, topExercise:{name:"Supino reto",sessions:4}, topSplit:{name:"Treino A",sessions:3}, personalBest:{name:"Supino reto",weight:100,verifiedAllTime:true} },
    workouts: []
  };
  const html = renderWorkoutReportPage(report, 7, "pt", (_lang, key) => key, value => String(value));
  assert.ok(html.indexOf('id="report-text"') < html.indexOf("Evolução dos exercícios"));
  assert.ok(html.indexOf('id="generate-story"') < html.indexOf("Evolução dos exercícios"));
  assert.match(html, /canvas\.width = 1080/);
  assert.match(html, /canvas\.height = 1920/);
  assert.match(html, /navigator\.canShare/);
  assert.match(html, /coachlink-treino-stories\.png/);
  assert.match(html, /Músculo mais treinado/);
  assert.match(html, /Exercício mais frequente/);
  assert.match(html, /Recorde pessoal de carga/);
});
