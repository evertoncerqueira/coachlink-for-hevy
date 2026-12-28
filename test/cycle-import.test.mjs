import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCycleInput, expandCycle, parseCyclePrescription, applyAbdominalEveryOtherDay, applyLooseNotes, importCycleBatch } from "../src/cycle-import.ts";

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

test("real Antifofista planilha copy: 8 folders, 48 routines, 360 exercises",()=>{
  const parsed=parseCycleInput(`Exercício Semana 1 Semana 2 Semana 3 Semana 4 Semana 5 Semana 6 Semana 7 Semana 8
Observação
Treino A
Supino Inclinado Smith 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Crossover Press 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Cross Over 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Elevação Lateral 45º 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Desenvolvimento (H) 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Tríceps Pulley 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Backoffset última série
Pico de contração 1"
Backoffset última série
Treino B
Remada Sentado aberta 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Puxada Triângulo 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Remada Unilateral 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Crucifixo Reverso Cross 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Facepull Corda 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Rosca Concentrada s/ apoio 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Pico de contração 2"
Pico de contração 2"
Treino C
Agachamento Smith 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Leg Press 45º Cadeira extensora 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Mesa Flexora Sóleo 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Gemeos Leg Press 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Treino D
Supino Inclinado Dinâmico (H) 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Supino Reto Máquina 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Cross Over Reverso 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Elevação Lateral Uni Cross 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Elevação Frontal Barra 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Tríceps Francês Corda 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Pausa Excêntrica 1"
Polia na altura da cintura
Pronada
Treino E
Pendlay Row 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Puxada Supinada Fechada 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Pulldown Corda 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Rosca Direta W 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Rosca Reversa Cross 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Crucifixo Reverso 45º (H) 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Treino F
Búlgaro Cadeira Abdutora Cadeira Flexora Stiff 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Cadeira Extensora 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Gêmeos Leg Press 3x8a12 3x5a9 3x5a9 4x3a7 4x3a7 4x3a7 3x3a5 3x3a5
Alongamento após cada série
ABDÔMEN
Abdominal Máquina 3x15 3x15 3x15 3x15 3x15 3x15 3x15 3x15 DSDN
Cardio
Escada/Bike/Transport 30 min 30 min 30 min 30 min 30 min 30 min 30 min 30 min
TSD`);
  const cycle=expandCycle(parsed);
  assert.equal(parsed.format,"planilha-real");
  assert.deepEqual([cycle.counts.folders,cycle.counts.routines,cycle.counts.exercises],[8,48,360]);
  assert.equal(parsed.entries.filter(e=>/abdominal/i.test(e.exercise)).length,24);
  assert.ok(parsed.entries.filter(e=>/abdominal/i.test(e.exercise)).every(e=>["A","C","E"].includes(e.workout)&&e.prescription==="3x15"));
  assert.equal(parsed.entries.filter(e=>/cardio escada/i.test(e.exercise)).length,48);
  const wk1=cycle.folders[0].routines;
  assert.deepEqual(wk1.find(r=>r.workout==="C").exercises.map(e=>e.exercise),
    ["Agachamento Smith","Leg Press 45º","Cadeira extensora","Mesa Flexora","Sóleo","Gemeos Leg Press","Abdominal Máquina","Cardio Escada"]);
  assert.deepEqual(wk1.find(r=>r.workout==="F").exercises.map(e=>e.exercise),
    ["Búlgaro","Cadeira Abdutora","Cadeira Flexora","Stiff","Cadeira Extensora","Gêmeos Leg Press","Cardio Escada"]);
  assert.equal(wk1.find(r=>r.workout==="B").exercises.length,7);
  // prescriptions not shifted by loose observations
  const s8=cycle.folders[7].routines.find(r=>r.workout==="A").exercises[0];
  assert.equal(s8.prescription,"3x3a5");
  assert.equal(parsed.unparsed.length,0);
  // loose observations kept named, with their workout block
  assert.equal(parsed.looseNotes.length,9);
  assert.deepEqual(parsed.looseNotes.map(n=>[n.workout,n.text]),[
    ["A","Backoffset última série"],["A",'Pico de contração 1"'],["A","Backoffset última série"],
    ["B",'Pico de contração 2"'],["B",'Pico de contração 2"'],
    ["D",'Pausa Excêntrica 1"'],["D","Polia na altura da cintura"],["D","Pronada"],
    ["F","Alongamento após cada série"]]);
  // attaching is by explicit choice only: all weeks vs one week, no silent guess
  const attached=applyLooseNotes(cycle,[
    {text:"Backoffset última série",workout:"A",target:"Crossover Press",weeks:"all"},
    {text:'Pico de contração 1"',workout:"A",target:"Cross Over",weeks:3},
    {text:'Pico de contração 2"',workout:"B",target:"",weeks:"all"}]);
  assert.equal(attached,9); // 8 weeks Crossover Press + 1 week Cross Over
  assert.ok(cycle.folders.every(f=>f.routines.find(r=>r.workout==="A").exercises.find(e=>e.exercise==="Crossover Press").notes==="Backoffset última série"));
  assert.equal(cycle.folders[2].routines.find(r=>r.workout==="A").exercises.find(e=>e.exercise==="Cross Over").notes,'Pico de contração 1"');
  assert.equal(cycle.folders[0].routines.find(r=>r.workout==="A").exercises.find(e=>e.exercise==="Cross Over").notes,null);
});

test("week-by-week batches stay far below the Worker subrequest budget",async()=>{
  const {cleanErrorReason}=await import("../src/cycle-import.ts");
  const cycle={folders:Array.from({length:8},(_,i)=>({week:i+1,name:`Antifofista 04 s0${i+1}`,
    routines:["A","B","C","D","E","F"].map(title=>({title}))}))};
  const folders=[],routines=[];
  for(let week=1;week<=8;week++){
    let calls=0;const count=fn=>async(...a)=>{calls++;return fn(...a);};
    const progress=[];
    const report=await importCycleBatch(cycle,{
      listFolders:count(async()=>folders),
      createFolder:count(async title=>{const f={id:100+week,title};folders.push(f);return f.id;}),
      listRoutines:count(async()=>[...routines]),
      createRoutine:count(async r=>{routines.push({title:r.title,folder_id:r.folder_id});}),
    },{selectedWeeks:[week],onProgress:p=>progress.push(p)});
    assert.equal(report.created,6);
    // 1 folder list + 1 folder create + 6 routine creates. A just-created
    // folder is empty, so routines are not listed at all (28/12 fix).
    assert.equal(calls,8,`week ${week} subrequests`);
    assert.deepEqual(progress.map(p=>p.title),["A","B","C","D","E","F"]);
    assert.equal(progress.at(-1).routine,6);assert.equal(progress.at(-1).routines,6);
    assert.ok(calls<50);
  }
  assert.equal(routines.length,48);
  // Resume: everything exists, nothing recreated.
  const again=await importCycleBatch(cycle,{
    listFolders:async()=>folders,createFolder:async()=>{throw new Error("must not create");},
    listRoutines:async()=>[...routines],createRoutine:async()=>{throw new Error("must not create");},
  },{selectedWeeks:[1]});
  assert.equal(again.skipped,6);assert.equal(again.created,0);
  const reason=cleanErrorReason(new Error("Too many subrequests by single Worker invocation. To configure this limit, refer to https://developers.cloudflare.com/workers/wrangler/configuration/#limits"),"pt");
  assert.doesNotMatch(reason,/https?:\/\//);
  assert.match(reason,/retome a importação/);
});

test("client state resume lists nothing; partial scans are reported, not hidden",async()=>{
  const cycle={folders:[{week:1,name:"Antifofista 04 s01",routines:[{title:"A"},{title:"B"}]}]};
  // Resume with folder id + done titles: zero listing calls.
  let lists=0;
  const resumed=await importCycleBatch(cycle,{
    findFolder:async()=>{lists++;throw new Error("must not scan");},
    createFolder:async()=>{throw new Error("must not create");},
    listRoutines:async()=>{lists++;throw new Error("must not scan");},
    createRoutine:async()=>{throw new Error("must not create");},
  },{knownState:{1:{folderId:42,doneTitles:["A","B"]}}});
  assert.equal(lists,0);assert.equal(resumed.skipped,2);assert.equal(resumed.created,0);
  assert.equal(resumed.folders[0].duplicateCheck,"client-state");
  // Truncated bounded scans: proceeds, but flags partial checks.
  const partial=await importCycleBatch(cycle,{
    findFolder:async()=>({id:null,truncated:true}),
    createFolder:async()=>77,
    listRoutines:async()=>{throw new Error("fresh folder must not list routines");},
    createRoutine:async()=>({routine:{id:1}}),
  });
  assert.equal(partial.created,2);
  assert.equal(partial.folders[0].folderCheck,"partial");
  assert.equal(partial.folders[0].duplicateCheck,"fresh-folder");
  assert.deepEqual(partial.folders[0].doneTitles,["A","B"]);
});

test("429 failure carries Retry-After and creates are paced",async()=>{
  const cycle={folders:[{week:7,name:"Antifofista 04 s07",routines:[{title:"E"},{title:"F"}]}]};
  const waits=[];
  const report=await importCycleBatch(cycle,{
    findFolder:async()=>({id:9}),
    createFolder:async()=>9,
    listRoutines:async()=>({routines:[],truncated:false}),
    createRoutine:async r=>{ if(r.title==="F"){const e=new Error("rate");e.status=429;e.retryAfter="20";throw e;} return {routine:{id:1}}; },
  },{maxRetries:0,routineDelayMs:400,wait:async ms=>{waits.push(ms);}});
  assert.equal(report.created,1);assert.equal(report.failed,1);
  assert.equal(report.retryAfterSeconds,20);
  assert.match(report.folders[0].items[1].reason,/pausa.*20s.*Tentar novamente/);
  assert.deepEqual(waits,[400]); // paced after the created routine
  assert.deepEqual(report.folders[0].doneTitles,["E"]); // retry skips E, only F pending
});
