// CoachLink workout stickers.
// SVG is the single source of truth for preview and PNG export.
// Prefer Hevy-provided aggregates when present; otherwise derive totals from logged sets.
type StickerSummary = {
  exercise_count?: number | null;
  set_count?: number | null;
  rep_count?: number | null;
  volume_kg?: number | null;
};
type StickerWorkout = {
  title?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  duration?: string | number | null;
  summary?: StickerSummary | null;
  stickerCounters?: { weekly?: number | null; lifetime?: number | null } | null;
  exercises?: Array<{ title?: string | null; sets?: Array<{ type?: string | null; reps?: number | null; weight_kg?: number | null }> | null }> | null;
};

const xml = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
}[ch] as string));

const metricValue = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
};

export function renderWorkoutStickerPage(workout: StickerWorkout, lang: string, esc: (value: unknown) => string) {
  const pt = lang === "pt";
  const locale = pt ? "pt-BR" : "en-US";
  const source = workout.summary || {};
  const exerciseRecords = Array.isArray(workout.exercises) ? workout.exercises : [];
  const loggedSets = exerciseRecords.flatMap(exercise => Array.isArray(exercise?.sets) ? exercise.sets : []);
  const calculated = {
    exercises: exerciseRecords.filter(exercise => typeof exercise?.title === "string" && exercise.title.trim()).length,
    // Count every set recorded by Hevy, including warmups, failure and dropsets.
    sets: loggedSets.length,
    // Sum only explicitly logged non-negative rep counts; null reps are not guessed.
    reps: loggedSets.reduce((total, set) => total + (metricValue(set?.reps) ?? 0), 0),
    // External logged volume only: weight_kg × reps when both values exist.
    // Bodyweight-only and assisted sets without a logged weight are not estimated.
    volume: loggedSets.reduce((total, set) => {
      const weight = metricValue(set?.weight_kg);
      const reps = metricValue(set?.reps);
      return weight === null || reps === null ? total : total + weight * reps;
    }, 0),
  };
  const summary = {
    exercises: metricValue(source.exercise_count) ?? (exerciseRecords.length ? calculated.exercises : null),
    sets: metricValue(source.set_count) ?? (loggedSets.length ? calculated.sets : null),
    reps: metricValue(source.rep_count) ?? (loggedSets.length ? calculated.reps : null),
    volume: metricValue(source.volume_kg) ?? (loggedSets.length ? calculated.volume : null),
  };
  const fmt = (value: number | null) => value === null ? null : new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  const start = workout.start_time && Number.isFinite(Date.parse(workout.start_time)) ? new Date(workout.start_time) : null;
  const end = workout.end_time && Number.isFinite(Date.parse(workout.end_time)) ? Date.parse(workout.end_time) : NaN;
  const date = start ? start.toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" }) : "";
  const elapsed = start && Number.isFinite(end) && end > start.getTime() ? Math.round((end - start.getTime()) / 60000) : null;
  const duration = typeof workout.duration === "string" && workout.duration.trim()
    ? workout.duration.trim()
    : typeof workout.duration === "number" && Number.isFinite(workout.duration)
      ? Math.round(workout.duration) + (pt ? " min" : " min")
      : elapsed === null ? "" : elapsed >= 60
        ? Math.floor(elapsed / 60) + "h " + String(elapsed % 60).padStart(2, "0") + "min"
        : elapsed + " min";
  const title = String(workout.title || (pt ? "Treino" : "Workout")).trim().slice(0, 80);
  const exercises = Array.isArray(workout.exercises)
    ? workout.exercises.filter(item => item && typeof item.title === "string" && item.title.trim()).map(item => item.title!.trim())
    : [];
  const payload = JSON.stringify({
    title, date, duration, pt, exercises,
    counters: {
      weekly: metricValue(workout.stickerCounters?.weekly),
      lifetime: metricValue(workout.stickerCounters?.lifetime)
    },
    summary: {
      exercises: fmt(summary.exercises), sets: fmt(summary.sets),
      reps: fmt(summary.reps), volume: summary.volume === null ? null : fmt(summary.volume) + " kg"
    }
  }).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

  const labels = pt
    ? { generate: "Gerar sticker", generating: "Gerando…", download: "Salvar PNG", share: "Compartilhar", back: "Voltar", bg: "Superfície", transparent: "Sem fundo", surface: "Com fundo", refresh: "↻ Buscar treino novo", preview: "Prévia do sticker" }
    : { generate: "Generate sticker", generating: "Generating…", download: "Save PNG", share: "Share", back: "Back", bg: "Surface", transparent: "No background", surface: "With background", refresh: "↻ Check for a new workout", preview: "Sticker preview" };

  return [
    '<section class="hero"><span class="eyebrow">COACHLINK / STICKER LAB</span><h2>', pt ? "Sticker do último treino" : "Last workout sticker",
    '</h2><p>', pt ? "Três identidades. Uma sessão. Pronto para compartilhar." : "Three identities. One session. Ready to share.",
    '</p></section><section class="share-panel sticker-workspace">',
    '<div class="section-head"><h3>', esc(title), '</h3><span class="section-note">', esc(date), '</span></div>',
    '<div class="sticker-style-picker" role="group" aria-label="', pt ? "Estilo do sticker" : "Sticker style", '">',
    '<button type="button" class="sticker-style" data-style="minimal" aria-pressed="false">Minimal</button>',
    '<button type="button" class="sticker-style" data-style="athlete" aria-pressed="false">Athlete</button>',
    '<button type="button" class="sticker-style active" data-style="social" aria-pressed="true">Social</button></div>',
    '<div class="athlete-calories-control visible" id="athlete-calories-control"><label for="athlete-calories-input">' + (pt ? 'Calorias gastas (opcional)' : 'Calories burned (optional)') + '</label><input id="athlete-calories-input" type="number" min="1" step="1" inputmode="numeric" placeholder="' + (pt ? 'Ex.: 315 kcal' : 'e.g. 315 kcal') + '" aria-describedby="athlete-calories-help"><span id="athlete-calories-help" class="small">' + (pt ? 'Aparece em qualquer estilo.' : 'Shown in every style.') + '</span></div>',
    '<div class="sticker-options"><span class="sticker-option-label">', labels.bg, '</span><div class="sticker-background-picker" role="group" aria-label="', labels.bg, '">',
    '<button type="button" class="sticker-bg active" data-bg="transparent" aria-pressed="true">', labels.transparent, '</button>',
    '<button type="button" class="sticker-bg" data-bg="surface" aria-pressed="false">', labels.surface, '</button></div></div>',
    '<p class="small sticker-style-description" id="sticker-style-description"></p>',
    '<div class="sticker-preview-wrap" id="sticker-preview-wrap"><img id="sticker-preview" alt="', labels.preview, '"></div>',
    '<div class="action-row"><button type="button" id="generate-sticker">', labels.generate, '</button>',
    '<a class="btn secondary" href="/sticker?refresh=1" id="refresh-sticker" data-loading-label="', pt ? "Buscando treino…" : "Loading workout…", '">', labels.refresh, '</a>',
    '<a class="btn secondary" href="/report">', labels.back, '</a></div>',
    '<div class="action-row" id="sticker-actions"><button type="button" id="share-sticker">', labels.share, '</button>',
    '<a class="btn secondary" id="download-sticker" download="coachlink-workout.png">', labels.download, '</a></div>',
    '<p class="small" id="sticker-status" aria-live="polite"></p></section>',
    '<script id="sticker-data" type="application/json">', payload, '</script>',
    `<style>
      :root{--sticker-ink:#f8fafc;--sticker-muted:#a9bacd;--sticker-blue:#4b91ff;--sticker-orange:#ff7548;--sticker-line:rgba(178,202,230,.22);--sticker-radius:22px}
      .sticker-workspace{overflow:hidden}
      .sticker-style-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:16px 0 12px}
      .sticker-style,.sticker-bg{min-height:42px;padding:8px 12px;background:#101d2b;border:1px solid var(--line);color:var(--muted);font-size:13px;font-weight:750}
      .sticker-style.active{border-color:var(--sticker-blue);color:#f8fafc;background:#142b46;box-shadow:inset 0 -2px var(--sticker-blue)}
      .sticker-options{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 10px}
      .sticker-option-label{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
      .sticker-background-picker{display:inline-flex;padding:3px;gap:3px;border:1px solid var(--line);border-radius:10px;background:#0c1723}
      .sticker-bg{min-height:32px;padding:5px 11px;border:0;border-radius:7px;font-size:12px}
      .sticker-bg.active{background:#213a55;color:#fff}
      .athlete-calories-control{display:none;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0 12px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:rgba(12,23,35,.55)}
      .athlete-calories-control{display:grid;grid-template-columns:minmax(0,1fr);max-width:320px}
      .athlete-calories-control label{font-size:12px;font-weight:800;letter-spacing:.04em;color:var(--muted)}
      .athlete-calories-control input{width:100%;min-height:40px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#0c1723;color:#f8fafc;font:inherit}
      .athlete-calories-control .small{font-size:11px;color:var(--muted)}
      .sticker-style-description{min-height:18px}
      .sticker-preview-wrap{min-height:300px;margin:16px 0;padding:18px;display:grid;place-items:center;border:1px solid var(--line);border-radius:16px;background-color:#111923;background-image:linear-gradient(45deg,#1a2633 25%,transparent 25%),linear-gradient(-45deg,#1a2633 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#1a2633 75%),linear-gradient(-45deg,transparent 75%,#1a2633 75%);background-size:24px 24px;background-position:0 0,0 12px,12px -12px,-12px 0}
      #sticker-preview{display:block;width:auto;height:auto;max-width:100%;max-height:min(76vh,820px);object-fit:contain}
      #sticker-actions{display:flex}#download-sticker{display:inline-flex;align-items:center;justify-content:center}
      @media(max-width:520px){.sticker-preview-wrap{min-height:260px;padding:10px}.sticker-style{font-size:12px;padding:8px 4px}#sticker-preview{max-height:68vh}.sticker-options{gap:8px}}
    </style>`,
    `<script>
      (() => {
        const data=JSON.parse(document.getElementById("sticker-data").textContent);
        const preview=document.getElementById("sticker-preview"), generate=document.getElementById("generate-sticker");
        const download=document.getElementById("download-sticker"), status=document.getElementById("sticker-status");
        const styleButtons=[...document.querySelectorAll("[data-style]")], bgButtons=[...document.querySelectorAll("[data-bg]")];
        const description=document.getElementById("sticker-style-description"), refresh=document.getElementById("refresh-sticker");
        const caloriesControl=document.getElementById("athlete-calories-control"), caloriesInput=document.getElementById("athlete-calories-input");
        const pt=data.pt, locale=pt?"pt-BR":"en-US";
        const copy=pt?{
          minimal:"Minimal: composição editorial compacta, com todos os indicadores.",
          athlete:"Athlete: painel técnico de performance, com grid e precisão.",
          social:"Social: retrospectiva vertical completa, pronta para Stories."
        }:{
          minimal:"Minimal: compact editorial layout with every key metric.",
          athlete:"Athlete: technical performance panel with a precise grid.",
          social:"Social: complete vertical workout recap, ready for Stories."
        };
        let style="social", background="transparent", blob=null, objectUrl=null, renderVersion=0, athleteCalories=null;
        const athleteFooterPhrases=["training done.","work done","another one logged.","done for today.","session complete.","kept moving.","part of the routine."];
        let previousAthleteFooterPhrase=null;
        const pickAthleteFooterPhrase=()=>{
          const options=athleteFooterPhrases.filter(phrase=>phrase!==previousAthleteFooterPhrase);
          const phrase=options[Math.floor(Math.random()*options.length)];
          previousAthleteFooterPhrase=phrase;
          return phrase;
        };
        const escapeXml=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[ch]));
        const defs='<defs><linearGradient id="surfaceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#182b40" stop-opacity=".94"/><stop offset="1" stop-color="#030912" stop-opacity=".92"/></linearGradient><filter id="textShadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="blur"/><feOffset dy="1.5" result="offset"/><feComponentTransfer><feFuncA type="linear" slope=".58"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
        const text=(x,y,value,size,fill="#F8FAFC",weight=800,extra="")=>'<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-family="Barlow Condensed,Arial Narrow,Arial,sans-serif" font-size="'+size+'" font-weight="'+weight+'" filter="url(#textShadow)" '+extra+'>'+escapeXml(value)+'</text>';
        const label=(x,y,value)=>text(x,y,value,20,"#C9D8E8",850,'letter-spacing="3"');
        const rule=(x1,y1,x2,y2,color="rgba(169,194,222,.28)",width=2)=>'<path d="M'+x1+' '+y1+'H'+x2+'" stroke="'+color+'" stroke-width="'+width+'"/>';
        const surface=(w,h)=>background==="surface"?'<rect x="22" y="22" width="'+(w-44)+'" height="'+(h-44)+'" rx="28" fill="url(#surfaceFill)" stroke="#d8e7f7" stroke-opacity=".25" stroke-width="2"/><path d="M48 25H'+(w-48)+'" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>':"";
        const startSvg=(w,h)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+defs+surface(w,h);
        const endSvg='</svg>';
        const metricCell=(x,y,value,name,accent=false)=>value===null||value===undefined||value===""?"":'<g>'+text(x,y,value,54,accent?"#FF7548":"#F8FAFC",900,'letter-spacing="-1"')+label(x,y+34,name)+'</g>';

        // Title fit: shrink first, wrap to 2 lines, ellipsis only as last resort.
        // Width is estimated per character class for Barlow Condensed bold so the
        // SVG (single source for preview + PNG) never overlaps the metrics.
        const estWidth=(value,size)=>[...String(value)].reduce((sum,ch)=>{
          const f="iljtfI.,:;!|' ".includes(ch)?0.30:"mwMW".includes(ch)?0.74:ch>="A"&&ch<="Z"?0.58:ch>="0"&&ch<="9"?0.50:0.48;
          return sum+f*size;
        },0);
        const fitTitle=(raw,maxWidth,baseSize,minSize)=>{
          const words=String(raw||"").trim().split(/\\s+/).filter(Boolean);
          const wrap=size=>{
            const lines=[];let line="";
            for(const word of words){
              const candidate=line?line+" "+word:word;
              if(line&&estWidth(candidate,size)>maxWidth){lines.push(line);line=word;}
              else line=candidate;
            }
            if(line)lines.push(line);
            return lines;
          };
          for(let size=baseSize;size>=minSize;size-=2){
            const lines=wrap(size);
            if(lines.length<=2&&lines.every(line=>estWidth(line,size)<=maxWidth))return{lines,size};
          }
          const size=minSize,lines=wrap(size).slice(0,2);
          let last=lines[1]||lines[0]||"";
          while(last&&estWidth(last+"…",size)>maxWidth)last=last.slice(0,-1).trimEnd();
          if(lines.length>1)lines[1]=last+"…";else lines[0]=last+"…";
          return{lines,size};
        };
        const titleText=(x,firstBaseline,raw,maxWidth,baseSize,minSize,weight=950)=>{
          const fit=fitTitle(raw,maxWidth,baseSize,minSize);
          const lineHeight=Math.round(fit.size*0.98);
          return fit.lines.map((line,index)=>text(x,firstBaseline+index*lineHeight,line,fit.size,"#F8FAFC",weight,'letter-spacing="-2" data-title-line="'+index+'" data-title-size="'+fit.size+'"')).join("");
        };
        const names=Array.isArray(data.exercises)?data.exercises:[];
        const roster=(startY,rowGap,maxItems,fontSize)=>{
          if(!names.length)return "";
          const visible=names.length>maxItems?names.slice(0,maxItems-1):names;
          let out=rule(76,startY-46,1004,startY-46)+text(78,startY-12,pt?"MOVIMENTOS DA SESSÃO":"SESSION MOVEMENTS",19,"#FF7548",900,'letter-spacing="4"');
          visible.forEach((name,index)=>{
            const y=startY+42+index*rowGap;
            out+=text(82,y,String(index+1).padStart(2,"0"),17,"#FF7548",900,'letter-spacing="1"');
            out+=text(132,y,name,fontSize,"#F8FAFC",750,name.length>58?"textLength=\'850\' lengthAdjust=\'spacingAndGlyphs\'":"");
            out+=rule(130,y+15,1000,y+15,"rgba(169,194,222,.16)",1);
          });
          if(names.length>maxItems){
            const remaining=names.length-visible.length;
            out+=text(132,startY+42+visible.length*rowGap,"+"+remaining+(pt?" EXERCÍCIOS":" EXERCISES"),19,"#FF7548",900,'letter-spacing="2"');
          }
          return out;
        };
        const svgFor=()=>{
          const title=data.title|| (pt?"Treino":"Workout"), date=(data.date||"").toUpperCase(), dur=data.duration||"";
          const m=data.summary;
          const statLabels=pt?["EXERCÍCIOS","SÉRIES","REPETIÇÕES","VOLUME TOTAL"]:["EXERCISES","SETS","REPS","TOTAL VOLUME"];
          const calorieValue=Number(athleteCalories);
          const calorieText=Number.isFinite(calorieValue)&&calorieValue>0?new Intl.NumberFormat(locale,{maximumFractionDigits:0}).format(calorieValue)+" kcal":"";
          const calorieMinimal=calorieText?text(560,535,calorieText,30,"#FF7548",900)+label(560,560,pt?"CALORIAS GASTAS":"CALORIES BURNED"):"";
          const calorieSocial=calorieText?text(82,720,calorieText,32,"#FF7548",900)+label(82,746,pt?"CALORIAS GASTAS":"CALORIES BURNED"):"";
          if(style==="minimal"){
            const w=1080,h=590;
            return startSvg(w,h)+titleText(78,108,title,924,62,36,900)+
              (dur?text(74,258,dur,128,"#F8FAFC",950,'letter-spacing="-5"'):"")+
              label(82,294,pt?"TEMPO DE TREINO":"WORKOUT DURATION")+rule(78,344,1000,344)+
              metricCell(80,420,m.exercises,statLabels[0])+metricCell(320,420,m.sets,statLabels[1],true)+
              metricCell(560,420,m.reps,statLabels[2])+metricCell(800,420,m.volume,statLabels[3])+calorieMinimal+
              text(80,492,date,17,"#B8C7D8",750,'letter-spacing="2"')+
              (data.counters.weekly!==null||data.counters.lifetime!==null?text(80,550,[data.counters.weekly!==null?(pt?data.counters.weekly+"º TREINO DA SEMANA":"WEEK "+String(data.counters.weekly).padStart(2,"0")):null,data.counters.lifetime!==null?(pt?"💪 "+data.counters.lifetime+"º TREINO":"💪 WORKOUT #"+data.counters.lifetime):null].filter(Boolean).join("  ·  "),15,"#A9BACD",800,'letter-spacing="1"'):"")+
              text(1000,490,"COACHLINK",17,"#F8FAFC",900,'text-anchor="end" letter-spacing="4"')+endSvg;
          }
          if(style==="athlete"){
            const w=1080,h=760;
            const footerPhrase=pickAthleteFooterPhrase();
            const panel='<rect x="64" y="112" width="952" height="548" rx="22" fill="#030912" fill-opacity=".88" stroke="#9eb6d0" stroke-opacity=".18" stroke-width="1"/>'+
              '<path d="M86 136H994M86 636H994" stroke="#91a9c4" stroke-opacity=".14"/>'+
              '<path d="M570 150V612" stroke="#91a9c4" stroke-opacity=".15"/>'+
              '<path d="M86 112H340" stroke="#FF7548" stroke-width="5"/>'+
              '<path d="M340 112H994" stroke="#4B91FF" stroke-opacity=".8" stroke-width="2"/>';
            const metricIcon=(kind,x,y)=>{
              const paths={
                time:'<circle cx="14" cy="15" r="10"/><path d="M14 9v6l4 3M11 2h6M14 2v3"/>',
                exercise:'<path d="M3 10v8M7 7v14M21 7v14M25 10v8M7 14h14"/>',
                sets:'<path d="M5 6h18M5 14h18M5 22h18M9 3v6M17 11v6M13 19v6"/>',
                reps:'<path d="M5 9a10 10 0 0 1 17-3l2 2M24 8V3M24 8h-5M23 19a10 10 0 0 1-17 3l-2-2M4 20v5M4 20h5"/>',
                volume:'<path d="M4 24V14h5v10M12 24V7h5v17M20 24V3h5v21"/>'
              };
              return '<g transform="translate('+x+' '+y+')" fill="none" stroke="#FF7548" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">'+paths[kind]+'</g>';
            };
            const metricGrid={columns:2,columnGap:24,columnWidth:173,iconSize:26,labelGap:8};
            const athleteLabel=(x,y,value,size=16)=>text(x,y,value,size,"#C9D8E8",850,'letter-spacing="1.1" style="white-space:nowrap"');
            const metricLabel=(x,y,value)=>athleteLabel(x,y,value,16);
            const statCard=(x,y,value,name,kind,accent=false)=>value===null||value===undefined||value===""?"":'<g data-metric-column-width="'+metricGrid.columnWidth+'" style="min-width:0">'+
              text(x,y+34,value,Math.max(32,Math.min(58,58-Math.max(0,String(value).length-4)*4)),accent?"#FF7548":"#F8FAFC",950,'letter-spacing="-1.5" style="font-variant-numeric:tabular-nums"')+
              '<g style="flex-shrink:0">'+metricIcon(kind,x,y+44)+'</g>'+
              metricLabel(x+metricGrid.iconSize+metricGrid.labelGap,y+66,name)+'</g>';
            const durationMatch=String(dur||"").match(/^(\\d+)(.*)$/);
            const durationMarkup=durationMatch
              ? text(72,378,durationMatch[1],142,"#FF7548",950,'letter-spacing="-7" style="font-variant-numeric:tabular-nums"')+text(72+String(durationMatch[1]).length*75,378,durationMatch[2],92,"#F8FAFC",850,'letter-spacing="-3" style="font-variant-numeric:tabular-nums"')
              : (dur?text(72,378,dur,142,"#FF7548",950,'letter-spacing="-7" style="font-variant-numeric:tabular-nums"'):"");
            const durationParts=dur?durationMarkup+metricIcon("time",82,392)+athleteLabel(118,420,pt?"DURAÇÃO DA SESSÃO":"SESSION DURATION",18):"";
            const calorieValue=Number(athleteCalories);
            const calorieMarkup=Number.isFinite(calorieValue)&&calorieValue>0
              ? '<g><path d="M90 520c-8 10-7 21 2 25 11 5 22-6 15-17-2-3-5-6-5-11-5 4-7 8-7 12-3-2-4-5-5-9Z" fill="none" stroke="#FF7548" stroke-width="3" stroke-linejoin="round"/><text x="126" y="540" fill="#F8FAFC" font-family="Barlow Condensed,Arial Narrow,Arial,sans-serif" font-size="34" font-weight="900" style="font-variant-numeric:tabular-nums">'+escapeXml(new Intl.NumberFormat(locale,{maximumFractionDigits:0}).format(calorieValue))+' kcal</text><text x="126" y="565" fill="#B8C7D8" font-family="Barlow Condensed,Arial Narrow,Arial,sans-serif" font-size="15" font-weight="800" letter-spacing="1.1" style="white-space:nowrap">'+(pt?"CALORIAS GASTAS":"CALORIES BURNED")+'</text></g>' : "";
            return startSvg(w,h)+panel+
              text(78,76,"COACHLINK  /  ATHLETE",18,"#D7E3F1",900,'letter-spacing="4"')+
              text(1000,76,date,16,"#A9BACD",750,'text-anchor="end" letter-spacing="2"')+
              titleText(78,196,title,478,82,40)+
              durationParts+
              '<path d="M78 474H520" stroke="#FF7548" stroke-opacity=".8" stroke-width="2"/>'+
              '<path d="M78 488H360" stroke="#4B91FF" stroke-opacity=".8" stroke-width="2"/>'+
              statCard(620,214,m.exercises,statLabels[0],"exercise")+
              statCard(810,214,m.sets,statLabels[1],"sets")+
              statCard(620,402,m.reps,statLabels[2],"reps",true)+
              statCard(810,402,m.volume,statLabels[3],"volume")+calorieMarkup+
              '<path d="M620 492H990" stroke="#91a9c4" stroke-opacity=".18"/>'+
              text(626,550,[data.counters.weekly!==null?(pt?data.counters.weekly+"º TREINO DA SEMANA":"WEEK "+String(data.counters.weekly).padStart(2,"0")):null,data.counters.lifetime!==null?(pt?"💪 "+data.counters.lifetime+"º TREINO":"💪 WORKOUT #"+data.counters.lifetime):null].filter(Boolean).join("  ·  ")||(pt?"SESSÃO REGISTRADA":"SESSION LOGGED"),15,"#A9BACD",850,'letter-spacing="1"')+
              '<text x="640" y="604" fill="#A9BACD" opacity=".72" font-family="Barlow Condensed,Arial Narrow,Arial,sans-serif" font-size="14" font-weight="750" letter-spacing="1.5">'+escapeXml(footerPhrase)+'</text>'+
              text(990,604,"COACHLINK",18,"#F8FAFC",900,'text-anchor="end" letter-spacing="4"')+endSvg;
          }
          const w=1080,h=1920, statY=1000;
          const stats=[
            {x:82,y:statY,v:m.exercises,n:statLabels[0]},
            {x:550,y:statY,v:m.sets,n:statLabels[1]},
            {x:82,y:statY+190,v:m.reps,n:statLabels[2]},
            {x:550,y:statY+190,v:m.volume,n:statLabels[3]}
          ];
          const statMarkup=stats.map(item=>item.v===null||item.v===undefined||item.v===""?"":'<g>'+text(item.x,item.y,item.v,76,"#F8FAFC",950,'letter-spacing="-2"')+label(item.x,item.y+42,item.n)+'</g>').join("");
          const rosterMarkup=names.length?roster(1350,54,7,22):"";
          return startSvg(w,h)+text(76,86,"COACHLINK  /  TRAINING JOURNAL",19,"#DCE8F6",900,'letter-spacing="4"')+
            rule(76,126,1004,126,"#4B91FF",4)+rule(76,126,320,126,"#FF7548",4)+
            titleText(76,222,title,928,94,46)+
            label(82,fitTitle(title,928,94,46).lines.length>1?368:302,pt?"TREINO CONCLUÍDO":"WORKOUT COMPLETE")+
            (dur?text(68,620,dur,208,"#F8FAFC",950,'letter-spacing="-9"')+text(82,676,pt?"TEMPO DE TREINO":"WORKOUT DURATION",18,"#4B91FF",900,'letter-spacing="4"'):"")+
            text(82,770,date,20,"#A9BACD",800,'letter-spacing="3"')+calorieSocial+rule(76,850,1004,850)+statMarkup+
            rosterMarkup+rule(76,1810,1004,1810)+
            (data.counters.weekly!==null||data.counters.lifetime!==null?text(78,1840,[data.counters.weekly!==null?(pt?data.counters.weekly+"º TREINO DA SEMANA":"WEEK "+String(data.counters.weekly).padStart(2,"0")):null,data.counters.lifetime!==null?(pt?"💪 "+data.counters.lifetime+"º TREINO":"💪 WORKOUT #"+data.counters.lifetime):null].filter(Boolean).join("  ·  "),18,"#FF7548",900,'letter-spacing="2"'):"")+
            text(78,1870,pt?"TREINO DO DIA.":"YOUR WORK. YOUR STORY.",18,"#A9BACD",850,'letter-spacing="3"')+
            text(1000,1870,"COACHLINK",24,"#F8FAFC",950,'text-anchor="end" letter-spacing="5"')+endSvg;
        };
        const createPng=async()=>{
          await document.fonts.ready;
          const svg=svgFor(), image=new Image(), source=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));
          try{
            image.decoding="async";image.src=source;await image.decode();
            // Export at 2x: sticker sits at ~60% of story width and Instagram
            // recompresses, so 1080px source read soft. SVG rasterizes crisp.
            const scale=2,baseHeight=style==="social"?1920:style==="athlete"?760:590;
            const canvas=document.createElement("canvas");
            canvas.width=1080*scale;canvas.height=baseHeight*scale;
            const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas unavailable");
            ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
            ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
            return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("PNG export failed")),"image/png"));
          }finally{URL.revokeObjectURL(source);}
        };
        const render=async()=>{
          const version=++renderVersion;generate.disabled=true;generate.textContent=pt?"Gerando…":"Generating…";
          try{
            const nextBlob=await createPng();if(version!==renderVersion)return;
            blob=nextBlob;if(objectUrl)URL.revokeObjectURL(objectUrl);
            objectUrl=URL.createObjectURL(blob);preview.src=objectUrl;download.href=objectUrl;
            download.download="coachlink-"+style+(background==="surface"?"-surface":"-transparent")+".png";status.textContent="";
          }catch(error){if(version===renderVersion)status.textContent=String(error.message||error);}
          finally{if(version===renderVersion){generate.disabled=false;generate.textContent=pt?"Gerar sticker":"Generate sticker";}}
        };
        styleButtons.forEach(button=>button.addEventListener("click",()=>{
          style=button.dataset.style;styleButtons.forEach(item=>{const active=item===button;item.classList.toggle("active",active);item.setAttribute("aria-pressed",String(active));});
          description.textContent=copy[style];render();
        }));
        caloriesInput.addEventListener("input",()=>{const value=caloriesInput.value.trim();const parsed=Number(value);athleteCalories=value!==""&&Number.isFinite(parsed)&&parsed>0?parsed:null;render();});
        bgButtons.forEach(button=>button.addEventListener("click",()=>{
          background=button.dataset.bg;bgButtons.forEach(item=>{const active=item===button;item.classList.toggle("active",active);item.setAttribute("aria-pressed",String(active));});render();
        }));
        refresh?.addEventListener("click",()=>{if(refresh.dataset.loading)return;refresh.dataset.loading="1";refresh.style.pointerEvents="none";refresh.style.opacity=".7";refresh.textContent=refresh.dataset.loadingLabel;});
        generate.addEventListener("click",render);
        document.getElementById("share-sticker").addEventListener("click",async()=>{
          if(!blob)return;const file=new File([blob],"coachlink-"+style+".png",{type:"image/png"});
          try{
            if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){await navigator.share({files:[file],title:"CoachLink — Workout"});status.textContent="";return;}
          }catch(error){if(error.name==="AbortError")return;status.textContent=String(error.message||error);return;}
          download.click();status.textContent=pt?"Este navegador não oferece compartilhamento de arquivos. A imagem está pronta para salvar.":"This browser does not support file sharing. The image is ready to save.";
        });
        description.textContent=copy[style];render();
      })();
    </script>`
  ].join("");
}
