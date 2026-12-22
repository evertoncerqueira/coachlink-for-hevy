import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWorkoutReport } from "../src/report.ts";

test("builds a deterministic report and excludes warm-up sets", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const workouts = [{
    title: "Costas e bíceps",
    start_time: "2026-12-17T10:00:00Z",
    end_time: "2026-12-17T11:00:00Z",
    exercises: [{
      title: "Puxada Aberta",
      sets: [
        { type: "normal", weight_kg: 50, reps: 10 },
        { type: "warmup", weight_kg: 20, reps: 12 }
      ]
    }]
  }];
  const result = buildWorkoutReport(workouts, 7, now, "pt");
  assert.equal(result.summary.sessions, 1);
  assert.equal(result.summary.sets, 1);
  assert.equal(result.summary.volume, 500);
  assert.equal(result.summary.durationMinutes, 60);
  assert.equal(result.exercises[0].currentSetLabel, "50 kg × 10 reps");
  assert.equal(result.exercises[0].name, "Puxada Aberta");
  assert.match(result.text, /500 kg/);
  assert.doesNotMatch(result.text, /EVOLUÇÃO POR EXERCÍCIO/);
});

test("compares the latest exercise exposure with the previous one", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const workouts = [
    { title: "Treino A", start_time: "2026-12-12T10:00:00Z", exercises: [
      { title: "Cadeira extensora", sets: [{ type: "normal", weight_kg: 100, reps: 10 }] }
    ]},
    { title: "Treino B", start_time: "2026-12-17T10:00:00Z", exercises: [
      { title: "Cadeira extensora", sets: [{ type: "normal", weight_kg: 110, reps: 10 }] }
    ]}
  ];
  const result = buildWorkoutReport(workouts, 7, now, "pt");
  assert.equal(result.exercises[0].comparison.status, "up");
  assert.equal(result.exercises[0].priorSetLabel, "100 kg × 10 reps");
  assert.equal(result.exercises[0].currentSetLabel, "110 kg × 10 reps");
  assert.equal(result.highlights.length, 1);
  assert.match(result.text, /100 kg × 10 reps → 110 kg × 10 reps/);
});

test("report body follows selected language", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  assert.match(buildWorkoutReport([], 7, now, "en").text, /TRAINING REPORT/);
  assert.match(buildWorkoutReport([], 7, now, "pt").text, /RELATÓRIO DE TREINO/);
});

test("does not label the heaviest load across exercises as a personal record", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  const workouts = [
    { title:"Treino A", start_time:"2026-12-15T10:00:00Z", exercises:[{exercise_template_id:"ex-1",title:"Supino reto",sets:[
      {type:"normal",weight_kg:80,reps:8}
    ]}]},
    { title:"Treino B", start_time:"2026-12-17T10:00:00Z", exercises:[{exercise_template_id:"ex-2",title:"Leg press",sets:[
      {type:"normal",weight_kg:200,reps:10}
    ]}]}
  ];
  const result=buildWorkoutReport(workouts,7,now,"pt",[
    {id:"ex-1",primary_muscle_group:"chest"},
    {id:"ex-2",primary_muscle_group:"quadriceps"}
  ],{"ex-1":120,"ex-2":250});
  assert.deepEqual(result.insights.topMuscle,{name:"Quadríceps",sets:1});
  assert.deepEqual(result.insights.topExercise,{name:"Supino reto",sessions:1});
  assert.deepEqual(result.insights.topSplit,{name:"Treino A",sessions:1});
  assert.equal(Object.hasOwn(result.insights,"personalBest"),false);
  assert.doesNotMatch(result.text,/recorde pessoal|personal best|all-time load record/i);
});
