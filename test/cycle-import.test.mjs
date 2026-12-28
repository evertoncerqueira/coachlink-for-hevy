import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCycleInput, expandCycle, parseCyclePrescription, applyAbdominalEveryOtherDay } from "../src/cycle-import.ts";

const fixtureA = `TREINO A
EXERCÍCIO                SEMANA 1   SEMANA 2   SEMANA 3
Supino Inclinado Smith   3x8a12     3x5a9      3x5a9
Crossover Press          3x8a12     3x5a9      3x5a9   (Backoffset última série)
Cross Over               3x8a12     3x5a9      3x5a9   (Pico de contração 1")
Elevação Lateral 45°     3x8a12     3x5a9      3x5a9
Desenvolvimento (H)      3x8a12     3x5a9      3x5a9
Tríceps Pulley           3x8a12     3x5a9      3x5a9`;

function fullFixture() {
  const lines=[];
  for(let week=1;week<=8;week++) {
    lines.push(`Semana ${week}`);
    for(const workout of ["A","B","C","D","E","F"]) {
      lines.push(`TREINO ${workout}`);
      const items=[`Exercício ${workout} 3x8a12`,`Remada ${workout} 3x5a9`,`Desenvolvimento ${workout} 4x3a7`,`Rosca ${workout} 3x3a5`,`Cardio Escada 30min TSD`];
      if(["A","C","E"].includes(workout)) items.push("Abdominal Máquina 3x12");
      for(const item of items) lines.push(item);
    }
  }
  return lines.join("\n");
}

test("fixture real Treino A expands 3 week folders and preserves week-specific prescriptions and notes",()=>{
  const parsed=parseCycleInput(fixtureA);
  assert.equal(parsed.entries.length,18);
  const cycle=expandCycle(parsed,"Antifofista 04");
  assert.deepEqual(cycle.counts,{folders:3,routines:3,exercises:18,sets:54});
  assert.deepEqual(cycle.folders.map(f=>f.name),["Antifofista 04 s01","Antifofista 04 s02","Antifofista 04 s03"]);
  assert.equal(cycle.folders[0].routines[0].exercises[0].parsed.rep_range.end,12);
  assert.equal(cycle.folders[1].routines[0].exercises[0].parsed.rep_range.end,9);
  assert.match(cycle.folders[1].routines[0].exercises[1].notes,/Backoffset/);
  assert.match(cycle.folders[1].routines[0].exercises[2].notes,/Pico de contração/);
});

test("full synthetic 8-week cycle expands 8 folders and 48 routines, abdominal only A/C/E",()=>{
  const parsed=parseCycleInput(fullFixture());
  assert.equal(parsed.entries.length,8*(6*5+3));
  const cycle=expandCycle(parsed);
  assert.deepEqual(cycle.counts,{folders:8,routines:48,exercises:264,sets:8*(6*(3+3+4+3)+3*3)});
  const warnings=applyAbdominalEveryOtherDay(cycle);
  assert.equal(warnings.length,0);
  let abdominal=0;
  for(const folder of cycle.folders) for(const routine of folder.routines) {
    const count=routine.exercises.filter(e=>/abdominal/i.test(e.exercise)).length;
    abdominal+=count;
    if(["B","D","F"].includes(routine.workout)) assert.equal(count,0);
    else assert.equal(count,1);
    assert.equal(routine.exercises.find(e=>/cardio/i.test(e.exercise)).parsed.kind,"duration");
  }
  assert.equal(abdominal,24);
});

test("abdominal in B/D/F is detected and removable in one action",()=>{
  const parsed=parseCycleInput("Semana 1\nTREINO B\nAbdominal Máquina 3x12\nTREINO A\nAbdominal Máquina 3x12");
  const cycle=expandCycle(parsed);
  const warnings=applyAbdominalEveryOtherDay(cycle);
  assert.equal(warnings.length,1);
  assert.equal(cycle.folders[0].routines.find(r=>r.workout==="B").exercises.length,0);
});

test("normalizes common prescription spellings and duration",()=>{
  assert.deepEqual(parseCyclePrescription("3 × 5 a 9"),{kind:"reps",sets:3,reps:"5-9",rep_range:{start:5,end:9},raw:"3 x 5 a 9",error:null});
  assert.equal(parseCyclePrescription("4x3a7").rep_range.end,7);
  assert.equal(parseCyclePrescription("3x12").reps,"12");
  assert.equal(parseCyclePrescription("Cardio Escada 30min TSD").kind,"duration");
});

test("matrix supports TSV and CSV-like comma delimiters",()=>{
  const tsv="EXERCÍCIO\tSEMANA 1\tSEMANA 2\nSupino\t3x8a12\t3x5a9";
  const parsed=parseCycleInput(tsv);
  assert.equal(parsed.entries.length,2);
  assert.equal(parsed.entries[1].week,2);
});
