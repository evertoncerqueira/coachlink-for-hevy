// CoachLink workout stickers — round two.
// SVG is the source of truth for both preview and PNG export. No workout metrics
// are derived: only title, timestamps and exercise names supplied by Hevy are used.
type StickerSet = { weight_kg?: number | null; reps?: number | null; type?: string | null };
type StickerExercise = { title?: string | null; sets?: StickerSet[] | null };
type StickerWorkout = {
  title?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  exercises?: StickerExercise[] | null;
};
export function renderWorkoutStickerPage(workout: StickerWorkout, lang: string, esc: (value: unknown) => string) {
  const pt = lang === "pt";
  const validStart = Boolean(workout.start_time && Number.isFinite(Date.parse(workout.start_time ?? "")));
  const validEnd = Boolean(workout.end_time && Number.isFinite(Date.parse(workout.end_time ?? "")));
  const date = validStart ? new Date(workout.start_time as string).toLocaleDateString(pt ? "pt-BR" : "en-US", { day: "2-digit", month: "short", year: "numeric" }) : "";
  const start = validStart ? Date.parse(workout.start_time as string) : NaN;
  const end = validEnd ? Date.parse(workout.end_time as string) : NaN;
  const mins = Number.isFinite(start) && Number.isFinite(end) && end > start ? Math.round((end - start) / 60000) : null;
  const duration = mins === null ? "" : mins >= 60 ? Math.floor(mins / 60) + "h " + String(mins % 60).padStart(2, "0") + "min" : mins + " min";
  const title = String(workout.title || (pt ? "Treino" : "Workout")).slice(0, 80);
  const sourceExercises = Array.isArray(workout.exercises) ? workout.exercises : [];
  const exercises = sourceExercises.filter(x => x && typeof x.title === "string" && x.title.trim()).map(x => String(x.title).slice(0, 64));
  const sets = sourceExercises.flatMap(exercise => Array.isArray(exercise?.sets) ? exercise.sets : []);
  const validSets = sets.filter(set => Number.isFinite(set?.reps) && Number(set.reps) >= 0);
  const summary = {
    exercise_count: exercises.length,
    set_count: sets.length,
    rep_count: validSets.reduce((total, set) => total + Number(set.reps), 0),
    volume_kg: sets.reduce((total, set) => total + (Number.isFinite(set?.weight_kg) && Number.isFinite(set?.reps) ? Number(set.weight_kg) * Number(set.reps) : 0), 0),
  };
  const payload = JSON.stringify({ title, date, duration, pt, exercises, summary }).replace(/</g, "\\u003c");
  const labels = pt
    ? { minimal:"Minimal", athlete:"Athlete", social:"Social", generate:"Gerar sticker", generating:"Gerando…", download:"Salvar PNG", share:"Compartilhar", back:"Voltar", bg:"Superfície", transparent:"Sem fundo", surface:"Com fundo", status:"Treino concluído", duration:"TEMPO DE TREINO", roster:"MOVIMENTOS DA SESSÃO", footer:"SEU TRABALHO. SUA HISTÓRIA." }
    : { minimal:"Minimal", athlete:"Athlete", social:"Social", generate:"Generate sticker", generating:"Generating…", download:"Save PNG", share:"Share", back:"Back", bg:"Surface", transparent:"No background", surface:"With background", status:"Workout complete", duration:"WORKOUT DURATION", roster:"SESSION MOVEMENTS", footer:"YOUR WORK. YOUR STORY." };
  return `
    <section class="hero"><span class="eyebrow">COACHLINK / STICKER LAB</span><h2>${pt ? "Sticker do último treino" : "Last workout sticker"}</h2><p>${pt ? "Três identidades. Uma sessão. Pronto para compartilhar." : "Three identities. One session. Ready to share."}</p></section>
    <section class="share-panel sticker-workspace">
      <div class="section-head"><h3>${esc(title)}</h3><span class="section-note">${esc(date)}</span></div>
      <div class="sticker-style-picker" role="group" aria-label="${pt ? "Estilo do sticker" : "Sticker style"}">
        <button type="button" class="sticker-style" data-style="minimal" aria-pressed="false">Minimal</button>
        <button type="button" class="sticker-style" data-style="athlete" aria-pressed="false">Athlete</button>
        <button type="button" class="sticker-style active" data-style="social" aria-pressed="true">Social</button>
      </div>
      <div class="sticker-options">
        <span class="sticker-option-label">${labels.bg}</span>
        <div class="sticker-background-picker" role="group" aria-label="${labels.bg}">
          <button type="button" class="sticker-bg active" data-bg="transparent" aria-pressed="true">${labels.transparent}</button>
          <button type="button" class="sticker-bg" data-bg="surface" aria-pressed="false">${labels.surface}</button>
        </div>
      </div>
      <p class="small sticker-style-description" id="sticker-style-description"></p>
      <div class="sticker-preview-wrap" id="sticker-preview-wrap"><img id="sticker-preview" alt="${pt ? "Prévia do sticker" : "Sticker preview"}"></div>
      <div class="action-row"><button type="button" id="generate-sticker">${labels.generate}</button><a class="btn secondary" href="/sticker?refresh=1" id="refresh-sticker" data-loading-label="${pt ? "Buscando treino…" : "Loading workout…"}">${pt ? "↻ Buscar treino novo" : "↻ Check for a new workout"}</a><a class="btn secondary" href="/report">${labels.back}</a></div>
      <div class="action-row" id="sticker-actions"><button type="button" id="share-sticker">${labels.share}</button><a class="btn secondary" id="download-sticker" download="coachlink-workout.png">${labels.download}</a></div>
      <p class="small" id="sticker-status" aria-live="polite"></p>
    </section>
    <script id="sticker-data" type="application/json">${payload}</script>
    <style>
      .sticker-workspace{overflow:hidden}
      .sticker-style-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:16px 0 12px}
      .sticker-style,.sticker-bg{min-height:42px;padding:8px 12px;background:#101d2b;border:1px solid var(--line);color:var(--muted);font-size:13px;font-weight:750}
      .sticker-style.active{border-color:#3b82f6;color:#f8fafc;background:#142b46;box-shadow:inset 0 -2px #3b82f6}
      .sticker-options{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 10px}
      .sticker-option-label{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
      .sticker-background-picker{display:inline-flex;padding:3px;gap:3px;border:1px solid var(--line);border-radius:10px;background:#0c1723}
      .sticker-bg{min-height:32px;padding:5px 11px;border:0;border-radius:7px;font-size:12px}
      .sticker-bg.active{background:#213a55;color:#fff}
      .sticker-style-description{min-height:18px}
      .sticker-preview-wrap{min-height:300px;margin:16px 0;padding:18px;display:grid;place-items:center;border:1px solid var(--line);border-radius:16px;background-color:#111923;background-image:linear-gradient(45deg,#1a2633 25%,transparent 25%),linear-gradient(-45deg,#1a2633 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#1a2633 75%),linear-gradient(-45deg,transparent 75%,#1a2633 75%);background-size:24px 24px;background-position:0 0,0 12px,12px -12px,-12px 0}
      #sticker-preview{display:block;width:auto;height:auto;max-width:100%;max-height:min(72vh,760px);object-fit:contain}
      #sticker-actions{display:flex}#download-sticker{display:inline-flex;align-items:center;justify-content:center}
      @media(max-width:520px){.sticker-preview-wrap{min-height:260px;padding:10px}.sticker-style{font-size:12px;padding:8px 4px}#sticker-preview{max-height:68vh}.sticker-options{gap:8px}}
    </style>
    <script>
      (() => {
        const data=JSON.parse(document.getElementById("sticker-data").textContent);
        const preview=document.getElementById("sticker-preview"), generate=document.getElementById("generate-sticker");
        const download=document.getElementById("download-sticker"), status=document.getElementById("sticker-status");
        const styleButtons=[...document.querySelectorAll("[data-style]")], bgButtons=[...document.querySelectorAll("[data-bg]")];
        const description=document.getElementById("sticker-style-description"), refresh=document.getElementById("refresh-sticker");
        const pt=data.pt, copy=(pt?{minimal:"Minimal: assinatura leve, sem módulos nem excesso.",athlete:"Athlete: badge de treino com cortes, ritmo e contraste de competição.",social:"Social: pôster editorial vertical com duração e movimentos da sessão."}:{minimal:"Minimal: a light signature, with no extra modules.",athlete:"Athlete: a training badge with cuts, rhythm and competition contrast.",social:"Social: a vertical editorial poster with duration and session movements."});
        let style="social", background="transparent", blob=null, objectUrl=null;
        const xml=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
        const shorten=(s,n)=>String(s||"").length>n?String(s).slice(0,n-1).trimEnd()+"…":String(s||"");
        const text=(x,y,value,size,fill="#F8FAFC",weight=800,extra="")=>'<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-family="Arial,Helvetica,sans-serif" font-size="'+size+'" font-weight="'+weight+'" '+extra+'>'+xml(value)+'</text>';
        const line=(x1,y1,x2,y2,fill,width,opacity=1)=>'<path d="M'+x1+' '+y1+'H'+x2+'" stroke="'+fill+'" stroke-width="'+width+'" opacity="'+opacity+'"/>';
        const surface=(kind)=> {
          if(background!=="surface") return "";
          if(kind==="minimal") return '<rect x="24" y="24" width="1032" height="312" rx="24" fill="#0B1420" fill-opacity=".9" stroke="#FFFFFF" stroke-opacity=".12" stroke-width="2"/>';
          if(kind==="athlete") return '<path d="M45 62L980 24 1035 500 95 560 22 470Z" fill="#0B1420" fill-opacity=".94"/>';
          return '<path d="M40 38H1040V1880H40Z" fill="#0B1420" fill-opacity=".94"/>';
        };
        const svgFor=()=>{
          const title=xml(shorten(data.title,style==="social"?22:28)), date=xml((data.date||"").toUpperCase()), dur=xml(data.duration);
          const hasDuration=!!data.duration, names=data.exercises||[], summary=data.summary||{};
          const fmt=n=>Number(n||0).toLocaleString(pt?"pt-BR":"en-US");
          const setCount=fmt(summary.set_count), repCount=fmt(summary.rep_count), volume=fmt(summary.volume_kg);
          if(style==="minimal"){
            return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="360" viewBox="0 0 1080 360">'+surface("minimal")+
              '<circle cx="78" cy="104" r="8" fill="#3B82F6"/>'+text(108,124,title,62,"#F8FAFC",850,'letter-spacing="-2"')+
              (hasDuration?text(108,226,dur,58,"#F8FAFC",850,'letter-spacing="-1"'):"")+
              text(110,266,hasDuration?(pt?"TEMPO DE TREINO":"WORKOUT DURATION"):(pt?"TREINO CONCLUÍDO":"WORKOUT COMPLETE"),17,"#AFC0D2",800,'letter-spacing="3"')+
              text(108,318,date,18,"#9AABBE",700,'letter-spacing="1"')+text(972,318,"COACHLINK",17,"#B8C7D8",850,'text-anchor="end" letter-spacing="3"')+'</svg>';
          }
          if(style==="athlete"){
            return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="600" viewBox="0 0 1080 600">'+surface("athlete")+
              text(76,66,"COACHLINK  /  TRAINING DIVISION",18,"#B9C7D5",950,'letter-spacing="4"')+
              '<path d="M28 102L1000 48 1040 98 100 152Z" fill="#FF713F"/><path d="M58 110L968 62" stroke="#F8FAFC" stroke-width="3" opacity=".8"/>'+
              '<path d="M76 194h92m-112 18h92" stroke="#FF713F" stroke-width="7"/>'+
              text(76,292,title,78,"#F8FAFC",950,'font-style="italic" letter-spacing="-3"')+
              (hasDuration?text(70,420,dur,116,"#FF713F",950,'font-style="italic" letter-spacing="-6"'):"")+
              text(78,460,pt?"TEMPO DE TREINO":"WORKOUT TIME",16,"#F8FAFC",850,'letter-spacing="4"')+
              '<path d="M720 232l250 0-70 70H650Z" fill="none" stroke="#FF713F" stroke-width="5"/><path d="M760 255h190m-215 22h180m-205 22h165" stroke="#F8FAFC" stroke-width="5" opacity=".7"/>'+
              '<path d="M78 500h922" stroke="#FF713F" stroke-width="2" opacity=".7"/>'+
              text(78,552,date,18,"#B9C7D5",750,'letter-spacing="2"')+text(1000,552,"COACHLINK  /  BUILT TO SHOW UP",16,"#FF713F",950,'text-anchor="end" letter-spacing="2"')+'</svg>';
          }
          const rows=names.slice(0,8).map((name,i)=>{
            const col=i%2, row=Math.floor(i/2), x=80+col*470, y=1200+row*116;
            return '<path d="M'+x+' '+(y-38)+'h420" stroke="#40546A" stroke-width="2"/>'+text(x,y,("0"+(i+1)).slice(-2),17,"#FF713F",900,'letter-spacing="2"')+text(x+54,y,shorten(name,27),23,"#F8FAFC",800);
          }).join("");
          const rosterBlock=names.length?'<path d="M76 1140H1004" stroke="#40546A" stroke-width="2"/>'+text(78,1060,pt?"MOVIMENTOS DA SESSÃO":"SESSION MOVEMENTS",19,"#FF713F",900,'letter-spacing="5"')+rows:"";
          return '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">'+surface("social")+
            '<path d="M70 120H1010" stroke="#3B82F6" stroke-width="5"/><path d="M70 120H310" stroke="#FF713F" stroke-width="5"/>'+
            text(76,84,"COACHLINK  /  TRAINING JOURNAL",20,"#DCE8F6",900,'letter-spacing="5"')+
            text(76,250,title,100,"#F8FAFC",950,'letter-spacing="-5"')+
            text(80,310,pt?"TREINO CONCLUÍDO":"WORKOUT COMPLETE",20,"#AFC0D2",850,'letter-spacing="5"')+
            text(82,430,setCount+(pt?" SÉRIES":" SETS"),30,"#FF713F",950,'letter-spacing="1"')+
            text(998,430,volume+" KG",30,"#F8FAFC",950,'text-anchor="end" letter-spacing="1"')+
            line(80,470,1000,470,"#40546A",2)+
            (hasDuration?text(64,690,dur,210,"#F8FAFC",950,'letter-spacing="-10"'):"")+
            text(82,760,pt?"TEMPO DE TREINO":"WORKOUT DURATION",22,"#3B82F6",900,'letter-spacing="6"')+
            '<path d="M80 830H1000" stroke="#40546A" stroke-width="3"/><path d="M80 830H430" stroke="#FF713F" stroke-width="8"/>'+
            text(82,910,repCount+(pt?" REPETIÇÕES":" REPS"),24,"#F8FAFC",900,'letter-spacing="2"')+
            text(998,910,fmt(summary.exercise_count)+(pt?" EXERCÍCIOS":" EXERCISES"),20,"#AFC0D2",850,'text-anchor="end" letter-spacing="2"')+
            text(82,970,date,20,"#B9C7D5",800,'letter-spacing="3"')+
            (names.length?text(82,1060,(pt?"SESSÃO":"SESSION")+"  /  "+(pt?"EXERCÍCIOS":"EXERCISES"),18,"#AFC0D2",850,'letter-spacing="4"'):"")+
            rosterBlock+
            '<g transform="translate(78 1700)" fill="#FF713F"><rect x="28" y="27" width="112" height="12" rx="6"/><rect x="12" y="10" width="14" height="46" rx="4"/><rect x="0" y="18" width="10" height="30" rx="3"/><rect x="142" y="10" width="14" height="46" rx="4"/><rect x="158" y="18" width="10" height="30" rx="3"/></g>'+
            text(1000,1790,"COACHLINK",28,"#F8FAFC",950,'text-anchor="end" letter-spacing="6"')+
            text(1000,1840,pt?"SEU TRABALHO. SUA HISTÓRIA.":"YOUR WORK. YOUR STORY.",17,"#AFC0D2",800,'text-anchor="end" letter-spacing="3"')+'</svg>';
        };
        const createPng=async()=>{
          await document.fonts.ready;
          const svg=svgFor(), image=new Image();
          image.decoding="async"; image.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
          await image.decode();
          const canvas=document.createElement("canvas");
          canvas.width=1080; canvas.height=style==="social"?1920:style==="athlete"?600:360;
          const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("Canvas unavailable");
          ctx.clearRect(0,0,canvas.width,canvas.height); ctx.drawImage(image,0,0);
          return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("PNG export failed")),"image/png"));
        };
        const render=async()=>{
          generate.disabled=true; generate.textContent="${labels.generating}";
          try{
            blob=await createPng(); if(objectUrl) URL.revokeObjectURL(objectUrl);
            objectUrl=URL.createObjectURL(blob); preview.src=objectUrl; download.href=objectUrl;
            download.download="coachlink-"+style+(background==="surface"?"-surface":"-transparent")+".png"; status.textContent="";
          }catch(error){status.textContent=String(error.message||error);}
          finally{generate.disabled=false;generate.textContent="${labels.generate}";}
        };
        styleButtons.forEach(button=>button.addEventListener("click",()=>{
          style=button.dataset.style; styleButtons.forEach(b=>{const active=b===button;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));});
          description.textContent=copy[style]; render();
        }));
        bgButtons.forEach(button=>button.addEventListener("click",()=>{
          background=button.dataset.bg; bgButtons.forEach(b=>{const active=b===button;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));}); render();
        }));
        refresh?.addEventListener("click",()=>{if(refresh.dataset.loading)return;refresh.dataset.loading="1";refresh.style.pointerEvents="none";refresh.style.opacity=".7";refresh.textContent=refresh.dataset.loadingLabel;});
        generate.addEventListener("click",render);
        document.getElementById("share-sticker").addEventListener("click",async()=>{
          if(!blob)return; const file=new File([blob],"coachlink-"+style+".png",{type:"image/png"});
          try{if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){await navigator.share({files:[file],title:"CoachLink — Workout"});status.textContent="";return;}}
          catch(error){if(error.name==="AbortError")return;status.textContent=String(error.message||error);return;}
          download.click(); status.textContent="${pt?"Este navegador não oferece compartilhamento de arquivos. A imagem foi preparada para salvar.":"This browser does not support file sharing. The image is ready to save."}";
        });
        description.textContent=copy[style]; render();
      })();
    </script>`;
}