import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCycleInput, expandCycle, parseCyclePrescription, applyAbdominalEveryOtherDay, importCycleBatch } from "../src/cycle-import.ts";

const fixtureA = `TREINO A
EXERCÍCIO                SEMANA 1   SEMANA 2   SEMANA 3
Supino Inclinado Smith   3x8a12     3x5a9      3x5a9
Crossover Press          3x8a12     3x5a9 (Backoffset última série)      3x5a9 (Pico de contração 1\")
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

test("batch import reuses matching folders and skips routines already in that folder",async()=>{
  const cycle={folders:[{week:1,name:"Antifofista 04 s01",routines:[{title:"A"},{title:"B"}]}]};
  const folders=[{id:11,title:"Antifofista 04 s01"}];
  const routines=[{id:21,title:"A",folder_id:11}];
  const created=[];
  const report=await importCycleBatch(cycle,{
    listFolders:async()=>folders,
    createFolder:async title=>{const f={id:12,title};folders.push(f);return f.id;},
    listRoutines:async()=>routines,
    createRoutine:async routine=>{created.push(routine);routines.push({id:30+created.length,title:routine.title,folder_id:routine.folder_id});}
  });
  assert.equal(report.created,1);
  assert.equal(report.skipped,1);
  assert.equal(report.failed,0);
  assert.equal(created[0].title,"B");
});

test("batch import retries 429 with backoff and continues after an item error",async()=>{
  const cycle={folders:[{week:1,name:"s01",routines:[{title:"A"},{title:"B"}]}]};
  let creates=0;const waits=[];
  const report=await importCycleBatch(cycle,{
    listFolders:async()=>[],
    createFolder:async()=>9,
    listRoutines:async()=>[],
    createRoutine:async routine=>{
      creates++;
      if(routine.title==="A"&&creates===1){const e=new Error("rate");e.status=429;throw e;}
      if(routine.title==="B") throw new Error("invalid exercise");
      return {};
    }
  },{wait:async ms=>waits.push(ms),maxRetries:2});
  assert.deepEqual(waits,[1000]);
  assert.equal(report.created,1);
  assert.equal(report.failed,1);
  assert.match(report.folders[0].items[1].reason,/invalid exercise/);
});

test("Antifofista workout blocks and week-by-week AI text parse consistently",()=>{
  const blocks="TREINO A\nSupino Inclinado Smith 3x8a12\nCrossover Press 3x8a12 (Backoffset última série)";
  const parsedBlocks=parseCycleInput(blocks);
  assert.equal(parsedBlocks.entries.length,2);
  assert.equal(parsedBlocks.entries[0].week,1);
  const ai="Semana 1\nTREINO A\nSupino Inclinado Smith 3x8a12\nSemana 2\nTREINO A\nSupino Inclinado Smith 3x5a9";
  const parsedAi=parseCycleInput(ai);
  assert.deepEqual(parsedAi.entries.map(e=>[e.week,e.prescription]),[[1,"3x8a12"],[2,"3x5a9"]]);
});

test("quoted CSV matrix parses and preserves comma inside exercise names",()=>{
  const csv='EXERCÍCIO,SEMANA 1,SEMANA 2\n"Remada, unilateral",3x8a12,3x5a9';
  const parsed=parseCycleInput(csv);
  assert.equal(parsed.entries.length,2);
  assert.equal(parsed.entries[0].exercise,"Remada, unilateral");
});

test("PDF-like wrapped exercise names are joined to their prescription",()=>{
  const pdf="Semana 1\nTREINO A\nSupino Inclinado\nSmith 3×8 a 12\nCrossover Press 3x8a12";
  const parsed=parseCycleInput(pdf);
  assert.ok(parsed.entries.some(e=>e.exercise==="Supino Inclinado Smith"));
});


test("restores week-specific matrix notes without shifting the next week",()=>{
  const parsed=parseCycleInput(fixtureA);
  const cycle=expandCycle(parsed);
  const crossover=cycle.folders.find(f=>f.week===2).routines.find(r=>r.workout==="A").exercises.find(e=>e.exercise==="Crossover Press");
  assert.match(crossover.notes||"",/Backoffset última série/);
  assert.equal(crossover.prescription,"3x5a9");
  const week3=cycle.folders.find(f=>f.week===3).routines.find(r=>r.workout==="A").exercises.find(e=>e.exercise==="Crossover Press");
  assert.match(week3.notes||"",/Pico de contração/);
});

test("restores all 48 cardio entries in an eight-week A-F cycle",()=>{
  const parsed=parseCycleInput(fullFixture());
  const cycle=expandCycle(parsed);
  assert.equal(parsed.entries.length,264);
  assert.equal(cycle.counts.folders,8);
  assert.equal(cycle.counts.routines,48);
  assert.equal(cycle.counts.exercises,264);
  const cardio=parsed.entries.filter(e=>/cardio escada/i.test(e.exercise));
  assert.equal(cardio.length,48);
  assert.ok(cardio.every(e=>e.prescription==="30min"));
  assert.equal(parsed.entries.filter(e=>/abdominal máquina/i.test(e.exercise)).length,24);
});
