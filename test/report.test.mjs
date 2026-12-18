import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWorkoutReport } from "../src/report.ts";

test("builds a deterministic report from workout sessions and sets", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const workouts = [{
    title: "Costas e bíceps",
    start_time: "2026-12-17T10:00:00Z",
    end_time: "2026-12-17T11:00:00Z",
    exercises: [{
      title: "Puxada Aberta",
      sets: [
        { type: "normal", weight_kg: 50, reps: 10 },
        { type: "warmup", weight_kg: 20, reps: 12 },
      ],
    }],
  }];
  const result = buildWorkoutReport(workouts, 7, now);
  assert.equal(result.summary.sessions, 1);
  assert.equal(result.summary.sets, 1);
  assert.equal(result.summary.volume, 500);
  assert.match(result.text, /Puxada Aberta/);
  assert.match(result.text, /500 kg/);
});

test("report body follows selected language", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  assert.match(buildWorkoutReport([], 7, now, "en").text, /TRAINING REPORT/);
  assert.match(buildWorkoutReport([], 7, now, "pt").text, /RELATÓRIO DE TREINO/);
});
