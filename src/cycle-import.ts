// @ts-nocheck — isolated cycle parser/expander; does not alter the single-workout flow.
const clean = value => String(value ?? "").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();
const norm = value => clean(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const weekOf = value => {
  const m = norm(value).match(/(?:semana|week|s)\s*0?(\d{1,2})\b/);
  return m ? Number(m[1]) : null;
};
const workoutOf = value => {
  const m = norm(value).match(/\b(?:treino|workout)\s*([a-f])\b/);
  return m ? m[1].toUpperCase() : null;
};
const splitCells = line => {
  if (line.includes("\t")) return line.split("\t").map(clean);
  if (line.includes("|")) return line.split("|").map(clean).filter((v,i,a)=>!(i===0&&v==="")&&!(i===a.length-1&&v===""));
  if (line.includes(",")) {
    const cells=[]; let cell="",quoted=false;
    for(let i=0;i<line.length;i++){
      const ch=line[i];
      if(ch==='"'){if(quoted&&line[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
      else if(ch===","&&!quoted){cells.push(clean(cell));cell="";}
      else cell+=ch;
    }
    cells.push(clean(cell)); return cells;
  }
  // Fixed-width PDF extraction: columns are separated by 2+ spaces.
  return line.trim().split(/\s{2,}/).map(clean);
};
const prescriptionPattern = /(?:^|\s)(\d+)\s*[x×]\s*(\d+)\s*(?:a|[-–])\s*(\d+)(?=\s|$|\()/i;
const singlePattern = /(?:^|\s)(\d+)\s*[x×]\s*(\d+)(?=\s|$|\()/i;
const durationPattern = /\b(\d+)\s*(?:min(?:uto)?s?|')(?![a-z])/i;

export function parseCyclePrescription(raw) {
  const value = clean(raw).replace(/×/g,"x").replace(/\s+/g," ");
  const duration = value.match(durationPattern);
  if (duration && /\b(?:escada|bike|bicicleta|transport|cardio)\b/i.test(value))
    return { kind:"duration", duration_minutes:Number(duration[1]), raw:value, error:null };
  const range = value.match(prescriptionPattern);
  if (range) return { kind:"reps", sets:Number(range[1]), reps:String(Number(range[2]))+"-"+String(Number(range[3])), rep_range:{start:Number(range[2]),end:Number(range[3])}, raw:value, error:null };
  const single = value.match(singlePattern);
  if (single) return { kind:"reps", sets:Number(single[1]), reps:String(Number(single[2])), rep_range:null, raw:value, error:null };
  if (/^\d+\s*(?:s[eé]rie|set)(?:s)?$/i.test(value)) return {kind:"sets_only",sets:Number(value.match(/\d+/)[0]),reps:"",rep_range:null,raw:value,error:null};
  return {kind:"unparsed",raw:value,error:value ? "Prescrição não reconhecida" : "Prescrição vazia"};
}
function splitExerciseAndPrescription(line) {
  const value = clean(line).replace(/^[•*\-–—]+\s*/,"");
  const match = value.match(/\b\d+\s*[x×]\s*\d+/i) || value.match(/\b\d+\s*(?:min(?:uto)?s?)\b/i);
  if (!match) return null;
  const index = match.index;
  const name = clean(value.slice(0,index).replace(/[|:;–—-]+$/,""));
  let tail = clean(value.slice(index));
  const noteMatches = [...tail.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)];
  const notes = noteMatches.map(m=>clean(m[1] ?? m[2])).filter(v=>!/^\d+\s*(?:min|s)$/i.test(v)).join("; ");
  tail = tail.replace(/\([^)]*\)|\[[^\]]*\]/g," ").trim();
  return {name, prescription:tail, notes:notes || null};
}
function isHeaderRow(cells) { return cells.some(c=>/^(?:exercicio|exercise)$/i.test(norm(c))) && cells.some(c=>weekOf(c)); }
function parseMatrix(text) {
  const lines=String(text).split(/\r?\n/).map(v=>v.replace(/\u00a0/g," ")).filter(v=>v.trim());
  let headerIndex=lines.findIndex(line=>isHeaderRow(splitCells(line)));
  if(headerIndex<0) return null;
  const headerLine=lines[headerIndex];
  const header=splitCells(headerLine);
  // Preserve fixed-width column boundaries: splitting on repeated spaces can
  // detach a parenthesized note and silently shift/drop the final week cell.
  const fixedStarts=[...headerLine.matchAll(/(?:NOME DO EXERC[IÍ]CIO|EXERC[IÍ]CIO|EXERCISE|SEMANA\s+\d+|WEEK\s+\d+)/gi)].map(m=>m.index);
  const fixedWidth=!headerLine.includes("\t")&&!headerLine.includes("|")&&!headerLine.includes(",")&&fixedStarts.length===header.length;
  const exCol=header.findIndex(c=>["exercicio","exercise","nome do exercicio"].includes(norm(c)));
  const weekCols=header.map((c,i)=>({week:weekOf(c),col:i})).filter(x=>x.week && x.week<=8);
  if(!weekCols.length) return null;
  let currentWorkout="A";
  for(let i=headerIndex-1;i>=0;i--){const w=workoutOf(lines[i]);if(w){currentWorkout=w;break;}}
  const entries=[],unparsed=[];
  for(const line of lines.slice(headerIndex+1)){
    if(/^\s*\|?\s*:?-{2,}/.test(line)) continue;
    const w=workoutOf(line); if(w){currentWorkout=w;continue;}
    if(fixedWidth){
      // Read prescriptions in row order: long parenthetical PDF notes may
      // overflow the visual width of a week column and shift later cells.
      const matches=[...line.matchAll(/(\d+\s*[x×]\s*\d+\s*(?:a|[-–])\s*\d+|\d+\s*[x×]\s*\d+)(?:\s*(\([^)]*\)|\[[^\]]*\]))?/gi)];
      if(!matches.length){unparsed.push({source:line,reason:"Linha sem prescrição reconhecida"});continue;}
      const name=clean(line.slice(0,matches[0].index));
      if(!name || /^(exercicio|exercise)$/i.test(norm(name))) continue;
      weekCols.forEach((col,index)=>{
        const match=matches[index]; if(!match) return;
        const notes=clean(match[2]||"").replace(/^[(\[]|[)\]]$/g,"")||null;
        entries.push({week:col.week,workout:currentWorkout,exercise:name,prescription:clean(match[1]),notes,source:line});
      });
      continue;
    }
    const cells=splitCells(line);
    if(cells.length<=exCol) {unparsed.push({source:line,reason:"Linha sem colunas suficientes"});continue;}
    const name=clean(cells[exCol]);
    if(!name || /^(exercicio|exercise)$/i.test(norm(name))) continue;
    for(const col of weekCols){
      const raw=clean(cells[col.col]||""); if(!raw) continue;
      const noteMatches=[...raw.matchAll(/\(([^)]*)\)|\[([^\]]*)\]/g)];
      const notes=noteMatches.map(m=>clean(m[1] ?? m[2])).join("; ")||null;
      const prescription=raw.replace(/\([^)]*\)|\[[^\]]*\]/g," ").trim();
      entries.push({week:col.week,workout:currentWorkout,exercise:name,prescription,notes,source:line});
    }
  }
  return {entries,unparsed,format:"matrix"};
}
function parseWeekBlocks(text) {
  const lines=String(text).split(/\r?\n/).map(clean).filter(Boolean);
  let week=null,workout=null;
  const entries=[],unparsed=[];
  for(const line of lines){
    const w=weekOf(line); if(w && /semana|week/i.test(norm(line))){week=w;workout=workoutOf(line)||null;continue;}
    const t=workoutOf(line); if(t){workout=t;continue;}
    if(/^exercicio\s*(semana|week)?\s*\d*\s*$/i.test(norm(line)) || /^[-_=|]{3,}$/.test(line)) continue;
    if(!week) continue;
    const durationLine=line.match(/^(.*?)\s+(\d+)\s*(min(?:uto)?s?)\b(.*)$/i);
    if(durationLine && workout && week<=8 && /\b(?:cardio|escada|bike|bicicleta|transport)\b/i.test(durationLine[1])){
      entries.push({week,workout,exercise:clean(durationLine[1]),prescription:clean(durationLine[2]+durationLine[3]),notes:clean(durationLine[4])||null,source:line});
      continue;
    }
    const parsed=splitExerciseAndPrescription(line);
    if(parsed && workout && week<=8){
      const rx=parseCyclePrescription(parsed.name+" "+parsed.prescription);
      if(rx.kind==="unparsed") unparsed.push({source:line,reason:rx.error});
      else entries.push({week,workout,exercise:parsed.name,prescription:parsed.prescription,notes:parsed.notes,source:line});
    } else if(line.length>2) unparsed.push({source:line,reason:"Não foi possível identificar treino, exercício e prescrição"});
  }
  return {entries,unparsed,format:"week-blocks"};
}
function parseWorkoutBlocks(text) {
  const lines=String(text).split(/\r?\n/).map(clean).filter(Boolean);
  let week=1,workout=null;
  const entries=[],unparsed=[];
  for(const line of lines){
    const w=weekOf(line); if(w && /semana|week/i.test(norm(line))){week=w;workout=workoutOf(line)||null;continue;}
    const t=workoutOf(line); if(t){workout=t;continue;}
    if(/^exercicio\s*(semana|week)?\s*\d*\s*$/i.test(norm(line)) || /^[-_=|]{3,}$/.test(line)) continue;
    if(!workout) continue;
    const durationLine=line.match(/^(.*?)\s+(\d+)\s*(min(?:uto)?s?)\b(.*)$/i);
    if(durationLine && week<=8 && /\b(?:cardio|escada|bike|bicicleta|transport)\b/i.test(durationLine[1])){
      entries.push({week,workout,exercise:clean(durationLine[1]),prescription:clean(durationLine[2]+durationLine[3]),notes:clean(durationLine[4])||null,source:line});
      continue;
    }
    const parsed=splitExerciseAndPrescription(line);
    if(parsed && week<=8){
      // Include the exercise name when detecting duration-based prescriptions
      // such as "Cardio Escada 30min"; the prescription tail alone has no keyword.
      const rx=parseCyclePrescription(parsed.name+" "+parsed.prescription);
      if(rx.kind==="unparsed") unparsed.push({source:line,reason:rx.error});
      else entries.push({week,workout,exercise:parsed.name,prescription:parsed.prescription,notes:parsed.notes,source:line});
    } else if(line.length>2) unparsed.push({source:line,reason:"Linha não reconhecida como exercício"});
  }
  return {entries,unparsed,format:"workout-blocks"};
}
function parsePdfLike(text) {
  const lines=String(text).split(/\r?\n/).map(clean).filter(Boolean);
  const normalized=lines.map(line=>line.replace(/\s*[×X]\s*/g,"x").replace(/\s+a\s+/gi,"a"));
  // Rejoin PDF-wrapped exercise names when a line has no prescription and the next line does.
  const joined=[];
  let pendingName="";
  for(const line of normalized){
    if(weekOf(line) || workoutOf(line) || /^exercicio\s*(semana|week)?\s*\d*\s*$/i.test(norm(line))){
      if(pendingName) joined.push(pendingName);
      pendingName=""; joined.push(line); continue;
    }
    const hasPrescription=/(?:\d+\s*x\s*\d+|\d+\s*min)/i.test(line);
    if(hasPrescription){ joined.push(clean(pendingName+" "+line)); pendingName=""; }
    else pendingName=clean(pendingName+" "+line);
  }
  if(pendingName) joined.push(pendingName);
  const result=parseWeekBlocks(joined.join("\n"));
  if(result.entries.length) result.format="pdf-text";
  return result;
}
// Real spreadsheet copy (Antifofista planilha): single-space matrix
// "Exercício Semana 1 ... Semana 8", loose observation lines after each
// block, fused exercise names (following lines carry only prescriptions),
// and trailing ABDÔMEN/Cardio sections distributed across workouts.
const KNOWN_NAMES=["Supino Inclinado Smith","Crossover Press","Cross Over Reverso","Cross Over","Elevação Lateral Uni Cross","Elevação Lateral 45º","Desenvolvimento (H)","Tríceps Pulley","Remada Sentado aberta","Puxada Triângulo","Remada Unilateral","Crucifixo Reverso Cross","Facepull Corda","Rosca Concentrada s/ apoio","Agachamento Smith","Leg Press 45º","Cadeira extensora","Cadeira Extensora","Mesa Flexora","Sóleo","Gemeos Leg Press","Gêmeos Leg Press","Supino Inclinado Dinâmico (H)","Supino Reto Máquina","Elevação Frontal Barra","Tríceps Francês Corda","Pendlay Row","Puxada Supinada Fechada","Pulldown Corda","Rosca Direta W","Rosca Reversa Cross","Crucifixo Reverso 45º (H)","Búlgaro","Cadeira Abdutora","Cadeira Flexora","Stiff","Abdominal Máquina","Escada/Bike/Transport"];
function segmentFusedNames(name,count){
  const tokens=name.split(" ");
  const known=KNOWN_NAMES.map(k=>({k,t:norm(k).split(" ")})).sort((a,b)=>b.t.length-a.t.length);
  const memo=new Map();
  const solve=(i,left)=>{
    if(left===0) return i===tokens.length?[]:null;
    if(i>=tokens.length) return null;
    const key=i+":"+left; if(memo.has(key)) return memo.get(key);
    let out=null;
    for(const {k,t} of known){
      if(norm(tokens.slice(i,i+t.length).join(" "))===t.join(" ")){
        const rest=solve(i+t.length,left-1);
        if(rest){out=[tokens.slice(i,i+t.length).join(" "),...rest];break;}
      }
    }
    memo.set(key,out); return out;
  };
  return solve(0,count);
}
function parsePlanilhaReal(text){
  const lines=String(text).split(/\r?\n/).map(clean).filter(Boolean);
  const hi=lines.findIndex(l=>/^exercicio\s+semana\s*1\b/i.test(norm(l))&&/semana\s*8\b/i.test(norm(l)));
  if(hi<0) return null;
  const rxRe=/\d+\s*[x×]\s*\d+(?:\s*a\s*\d+)?|\d+\s*min(?:uto)?s?\b/gi;
  const entries=[],unparsed=[],looseNotes=[];
  let workout=null,section=null;
  for(let i=hi+1;i<lines.length;i++){
    const line=lines[i],n=norm(line);
    if(n==="observacao") continue;
    const w=workoutOf(line);
    if(w&&n===`treino ${w.toLowerCase()}`){workout=w;section=null;continue;}
    if(n==="abdomen"){section="abdomen";workout=null;continue;}
    if(n==="cardio"){section="cardio";workout=null;continue;}
    if(n==="dsdn"||n==="tsd") continue;
    const matches=[...line.matchAll(rxRe)];
    if(!matches.length){
      // Loose observation from the sheet's Observação column: keep it named,
      // with its workout block, for the preview to attach by user choice.
      looseNotes.push({text:line,workout:workout||null,section:section||null});
      continue;
    }
    const name=clean(line.slice(0,matches[0].index));
    const rows=[matches.map(m=>clean(m[0]).replace(/\s+/g,""))];
    // Fused names: following lines carry only prescriptions.
    while(i+1<lines.length){
      const next=lines[i+1],nm=[...next.matchAll(rxRe)];
      if(!nm.length||clean(next.slice(0,nm[0].index))) break;
      rows.push(nm.map(m=>clean(m[0]).replace(/\s+/g,""))); i++;
    }
    let names=[name];
    if(rows.length>1){
      names=segmentFusedNames(name,rows.length)||[name];
      if(names.length!==rows.length){
        unparsed.push({source:line,reason:`Nomes fundidos não separados (${rows.length} exercícios): ${name}`});
        continue;
      }
    }
    names.forEach((exercise,ri)=>{
      const prescriptions=rows[ri];
      if(section==="abdomen"){
        prescriptions.slice(0,8).forEach((p,wi)=>{
          for(const wk of ["A","C","E"]) entries.push({week:wi+1,workout:wk,exercise,prescription:p,notes:"DSDN",source:line});
        });
      }else if(section==="cardio"){
        prescriptions.slice(0,8).forEach((p,wi)=>{
          for(const wk of ["A","B","C","D","E","F"]) entries.push({week:wi+1,workout:wk,exercise:"Cardio Escada",prescription:p,notes:"Escada/Bike/Transport · TSD",source:line});
        });
      }else if(workout){
        prescriptions.slice(0,8).forEach((p,wi)=>{
          entries.push({week:wi+1,workout,exercise,prescription:p,notes:null,source:line});
        });
      }else{
        unparsed.push({source:line,reason:"Exercício fora de Treino A–F/ABDÔMEN/Cardio"});
      }
    });
  }
  return entries.length?{entries,unparsed,looseNotes,format:"planilha-real"}:null;
}
export function parseCycleInput(text) {
  const source=String(text??"");
  if(!source.trim()) return {format:"empty",entries:[],unparsed:[{source:"",reason:"Entrada vazia"}]};
  // Evaluate all supported formats; a partial/empty parse must not hide
  // a better interpretation (notably workout blocks without week labels).
  const candidates=[
    parsePlanilhaReal(source),
    parseMatrix(source),
    parseWeekBlocks(source),
    parseWorkoutBlocks(source),
    parsePdfLike(source)
  ].filter(Boolean);
  // Prefer matrix for tabular input (cell-level notes), then PDF on ties so wrapped names are reconstructed.
  const priority={"planilha-real":5,"matrix":4,"pdf-text":3,"week-blocks":2,"workout-blocks":1};
  const parsed=candidates.reduce((best,candidate)=> {
    if (!best || candidate.entries.length>best.entries.length) return candidate;
    if (candidate.entries.length===best.entries.length && (priority[candidate.format]||0)>(priority[best.format]||0)) return candidate;
    return best;
  }, null) || {entries:[],unparsed:[{source,reason:"Formato de ciclo não reconhecido"}],format:"unknown"};
  // Recover duration-based cardio independently of candidate-format selection
  // (planilha-real already distributes its Cardio section).
  let cardioWeek=1,cardioWorkout=null;
  if(parsed.format!=="planilha-real")
  for(const line of source.split(/\r?\n/).map(clean).filter(Boolean)){
    const detectedWeek=weekOf(line);
    if(detectedWeek && /semana|week/i.test(norm(line))){cardioWeek=detectedWeek;cardioWorkout=workoutOf(line)||null;continue;}
    const detectedWorkout=workoutOf(line);
    if(detectedWorkout){cardioWorkout=detectedWorkout;continue;}
    const match=line.match(/^(.+?)\s+(\d+)\s*(min(?:uto)?s?)\b(.*)$/i);
    if(!match || !cardioWorkout || cardioWeek<1 || cardioWeek>8 || !/\b(?:cardio|escada|bike|bicicleta|transport)\b/i.test(match[1])) continue;
    const exercise=clean(match[1]);
    if(parsed.entries.some(e=>e.week===cardioWeek&&e.workout===cardioWorkout&&norm(e.exercise)===norm(exercise))) continue;
    parsed.entries.push({week:cardioWeek,workout:cardioWorkout,exercise,prescription:clean(match[2]+match[3]),notes:clean(match[4])||null,source:line});
  }
  const valid=parsed.entries.filter(e=>e.week>=1&&e.week<=8&&/^[A-F]$/.test(e.workout));
  const invalid=parsed.entries.filter(e=>!valid.includes(e)).map(e=>({source:e.source,reason:"Semana ou treino fora do intervalo A–F / 1–8"}));
  return {...parsed,entries:valid,unparsed:[...parsed.unparsed,...invalid]};
}
export function expandCycle(parsed, cyclePrefix="Antifofista 04") {
  const weeks=[...new Set(parsed.entries.map(e=>e.week))].sort((a,b)=>a-b);
  const folders=weeks.map(week=>{
    const workouts=[...new Set(parsed.entries.filter(e=>e.week===week).map(e=>e.workout))].sort();
    const routines=workouts.map(workout=>{
      const exercises=parsed.entries.filter(e=>e.week===week&&e.workout===workout).map(e=>{
        const rx=parseCyclePrescription(e.exercise+" "+e.prescription);
        return {...e,parsed:rx,notes:e.notes||null};
      });
      return {workout,title:workout,exercises};
    });
    return {week,name:`${clean(cyclePrefix)} s${String(week).padStart(2,"0")}`,routines};
  });
  const exercises=folders.reduce((n,f)=>n+f.routines.reduce((m,r)=>m+r.exercises.length,0),0);
  const sets=folders.reduce((n,f)=>n+f.routines.reduce((m,r)=>m+r.exercises.reduce((k,e)=>k+(e.parsed.sets||0),0),0),0);
  return {folders,counts:{folders:folders.length,routines:folders.reduce((n,f)=>n+f.routines.length,0),exercises,sets},unparsed:parsed.unparsed||[],looseNotes:parsed.looseNotes||[]};
}
export function applyAbdominalEveryOtherDay(cycle) {
  const warnings=[];
  for(const folder of cycle.folders) for(const routine of folder.routines){
    if(["B","D","F"].includes(routine.workout)){
      const before=routine.exercises.length;
      routine.exercises=routine.exercises.filter(e=>!/abdominal\s*(?:maquina|machine)/i.test(norm(e.exercise)));
      if(before!==routine.exercises.length) warnings.push({week:folder.week,workout:routine.workout,removed:before-routine.exercises.length});
    }
  }
  return warnings;
}

/**
 * Attach loose spreadsheet observations chosen in the preview.
 * choices: [{text, workout, target, weeks}] — target is an exercise name in
 * that workout ("" = do not attach), weeks is "all" or a week number.
 * Nothing is attached without an explicit target: the sheet copy does not
 * say which exercise/week each observation belongs to.
 */
export function applyLooseNotes(cycle, choices) {
  let attached = 0;
  for (const choice of choices || []) {
    if (!choice?.target || !choice?.text) continue;
    for (const folder of cycle.folders) {
      if (choice.weeks !== "all" && Number(choice.weeks) !== folder.week) continue;
      for (const routine of folder.routines) {
        if (choice.workout && routine.workout !== choice.workout) continue;
        for (const exercise of routine.exercises) {
          if (norm(exercise.exercise) !== norm(choice.target)) continue;
          exercise.notes = exercise.notes ? `${exercise.notes}; ${choice.text}` : choice.text;
          attached++;
        }
      }
    }
  }
  return attached;
}

/**
 * Sequential, resumable batch writer. The adapter keeps Hevy HTTP details out
 * of the parser and makes rate-limit/error behavior deterministic in tests.
 * Re-listing before every run makes a retry naturally idempotent.
 */
/**
 * Human-readable failure reason: never dump a giant docs URL per routine
 * (the 28/12 failure repeated the Cloudflare subrequest URL 48 times).
 */
export function cleanErrorReason(error, lang="pt") {
  const raw=String(error?.message||error||"").replace(/https?:\/\/\S+/g,"").replace(/\s+/g," ").trim();
  if(/too many subrequests/i.test(raw))
    return lang==="pt"
      ? "Limite de requisições da Cloudflare atingido nesta invocação — retome a importação; pastas/rotinas já criadas são puladas."
      : "Cloudflare subrequest limit hit in this invocation — resume the import; existing folders/routines are skipped.";
  if(error?.status===429){
    const secs=retryAfterSeconds(error);
    return lang==="pt"
      ? `Hevy pediu uma pausa (limite temporário)${secs?` de uns ${secs}s`:""} — use o botão Tentar novamente, ele só refaz as que faltaram.`
      : `Hevy asked for a pause (temporary limit)${secs?` of about ${secs}s`:""} — use the Retry button, it only redoes the missing ones.`;
  }
  return (raw||(lang==="pt"?"Erro desconhecido":"Unknown error")).slice(0,180);
}

export function retryAfterSeconds(error){
  const raw=error?.retryAfter;
  if(raw==null||raw==="") return null;
  if(/^\d+(?:\.\d+)?$/.test(String(raw))) return Math.max(1,Math.ceil(Number(raw)));
  const at=Date.parse(raw);
  return Number.isFinite(at)?Math.max(1,Math.ceil((at-Date.now())/1000)):null;
}

export async function importCycleBatch(cycle, adapter, options={}) {
  const selectedWeeks=new Set(options.selectedWeeks || cycle.folders.map(f=>f.week));
  const folders=cycle.folders.filter(f=>selectedWeeks.has(f.week));
  const report={folders:[],created:0,skipped:0,failed:0,retryAfterSeconds:null,totalRoutines:folders.reduce((n,f)=>n+f.routines.length,0)};
  const maxRetries=Math.max(0,Math.min(6,options.maxRetries??4));
  const wait=options.wait || (ms=>new Promise(resolve=>setTimeout(resolve,ms)));
  const progress=options.onProgress || (()=>{});
  const retry=async operation=>{
    for(let attempt=0;;attempt++){
      try{return await operation();}
      catch(error){
        if(error?.status!==429 || attempt>=maxRetries) throw error;
        const delay=Math.min(30000,1000*(2**attempt));
        await wait(delay);
      }
    }
  };
  let routineIndex=0;
  for(let folderIndex=0;folderIndex<folders.length;folderIndex++){
    const folder=folders[folderIndex];
    const folderReport={week:folder.week,name:folder.name,status:"pending",created:0,skipped:0,failed:0,items:[],
      folderId:null,folderCheck:"full",duplicateCheck:"full",doneTitles:[]};
    report.folders.push(folderReport);
    try{
      // Bounded duplicate handling (28/12, third failure): Hevy has no
      // folder filter and caps pageSize at 10, so listing every folder and
      // routine of a large account blows the ~50 Worker subrequest budget
      // before anything is created. The adapter therefore scans only a
      // few pages (recent folders/routines first), a just-created folder
      // needs no routine listing at all, and client-carried state
      // (folder id + done titles from a previous attempt in the same
      // session/form) makes resume skip without listing anything.
      const known=options.knownState?.[folder.week]||null;
      const doneTitles=new Set((known?.doneTitles||[]).map(norm));
      let folderId=null,freshFolder=false;
      if(known?.folderId!=null){
        folderId=known.folderId;
        folderReport.status="reused";folderReport.folderCheck="client-state";
      }else if(adapter.findFolder){
        const found=await retry(()=>adapter.findFolder(folder.name));
        if(found?.id!=null){ folderId=found.id;folderReport.status="reused"; }
        else{
          folderId=await retry(()=>adapter.createFolder(folder.name));
          folderReport.status=folderId==null?"fallback":"created";
          freshFolder=folderId!=null;
          if(found?.truncated) folderReport.folderCheck="partial";
        }
      }else{
        const existingFolders=await retry(()=>adapter.listFolders());
        const list=Array.isArray(existingFolders)?existingFolders:(existingFolders.folders||[]);
        if(existingFolders?.truncated) folderReport.folderCheck="partial";
        const existing=list.find(f=>norm(f.title)===norm(folder.name));
        if(existing){ folderId=existing.id;folderReport.status="reused"; }
        else{
          folderId=await retry(()=>adapter.createFolder(folder.name));
          folderReport.status=folderId==null?"fallback":"created";
          freshFolder=folderId!=null;
        }
      }
      folderReport.folderId=folderId;
      const titleOf=routine=>folderId==null?`${folder.name} - ${routine.title}`:routine.title;
      const pending=folder.routines.filter(r=>!doneTitles.has(norm(titleOf(r))));
      let existingRoutines=[];
      if(freshFolder){
        folderReport.duplicateCheck="fresh-folder";
      }else if(!pending.length){
        folderReport.duplicateCheck="client-state";
      }else{
        const expected=pending.map(titleOf);
        const listed=await retry(()=>adapter.listRoutines(folderId,expected));
        existingRoutines=Array.isArray(listed)?listed:(listed.routines||[]);
        if(listed?.truncated) folderReport.duplicateCheck="partial";
      }
      for(const routine of folder.routines){
        routineIndex++;
        const title=titleOf(routine);
        try{
          if(doneTitles.has(norm(title))){
            folderReport.skipped++;report.skipped++;
            folderReport.items.push({title,status:"skipped",reason:"Já criada nesta sessão (estado do cliente)"});
          }else{
            const duplicate=existingRoutines.find(r=>norm(r.title)===norm(title) && String(r.folder_id??r.folder?.id??"")===String(folderId??""));
            if(duplicate){
              folderReport.skipped++;report.skipped++;
              folderReport.items.push({title,status:"skipped",reason:"Rotina já existe nesta pasta",id:duplicate.id});
            }else{
              const created=await retry(()=>adapter.createRoutine({...routine,title,folder_id:folderId}));
              existingRoutines.push({title,folder_id:folderId});
              folderReport.created++;report.created++;
              folderReport.items.push({title,status:"created",id:created?.routine?.id??created?.id??null});
            }
          }
        }catch(error){
          folderReport.failed++;report.failed++;
          const secs=error?.status===429?retryAfterSeconds(error):null;
          if(secs) report.retryAfterSeconds=Math.max(report.retryAfterSeconds||0,secs);
          folderReport.items.push({title,status:"failed",reason:cleanErrorReason(error,options.lang),retryAfterSeconds:secs});
        }
        // Gentle pacing between Hevy writes: bursting 6 creates back to
        // back is what tripped 429 on s07/s08 (28/12).
        if(options.routineDelayMs>0 && folderReport.items.at(-1)?.status==="created")
          await wait(options.routineDelayMs);
        const last=folderReport.items.at(-1);
        if(last&&(last.status==="created"||last.status==="skipped")) folderReport.doneTitles.push(title);
        progress({folder:folderIndex+1,folders:folders.length,week:folder.week,folderName:folder.name,routine:routineIndex,routines:report.totalRoutines,title,status:last?.status,report});
      }
    }catch(error){
      folderReport.status="failed";
      folderReport.reason=cleanErrorReason(error,options.lang);
      const remaining=folder.routines.length;
      folderReport.failed+=remaining;report.failed+=remaining;
      for(const routine of folder.routines) folderReport.items.push({title:routine.title,status:"failed",reason:folderReport.reason});
      routineIndex+=remaining;
      progress({folder:folderIndex+1,folders:folders.length,routine:routineIndex,routines:report.totalRoutines,report});
    }
  }
  return report;
}
