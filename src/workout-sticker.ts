// @ts-nocheck — client-rendered transparent PNG workout stickers.
export function renderWorkoutStickerPage(workout, lang, esc) {
  const pt = lang === "pt";
  const date = workout.start_time ? new Date(workout.start_time).toLocaleDateString(pt ? "pt-BR" : "en-US", { day:"2-digit", month:"short", year:"numeric" }) : "";
  const start = Date.parse(workout.start_time), end = Date.parse(workout.end_time);
  const durationMinutes = Number.isFinite(start) && Number.isFinite(end) && end >= start ? Math.round((end-start)/60000) : 0;
  const exercises = Array.isArray(workout.exercises) ? workout.exercises : [];
  let sets = 0, volume = 0;
  for (const exercise of exercises) for (const set of (exercise.sets || [])) {
    if (String(set.type || "").toLowerCase() === "warmup") continue;
    sets++;
    volume += (Number(set.weight_kg) || 0) * (Number(set.reps) || 0);
  }
  const calories = Number(workout.calories ?? workout.calories_kcal ?? workout.energy_kcal);
  const heartRate = Number(workout.average_heart_rate_bpm ?? workout.avg_heart_rate_bpm ?? workout.average_heart_rate);
  const metrics = [
    { key:"duration", label:pt?"TEMPO":"DURATION", value:durationMinutes ? (durationMinutes >= 60 ? Math.floor(durationMinutes/60)+"h "+String(durationMinutes%60).padStart(2,"0")+"m" : durationMinutes+" min") : null },
    { key:"calories", label:pt?"CALORIAS":"CALORIES", value:Number.isFinite(calories) && calories > 0 ? Math.round(calories)+" kcal" : null },
    { key:"volume", label:pt?"VOLUME TOTAL":"TOTAL VOLUME", value:volume > 0 ? Math.round(volume).toLocaleString(pt?"pt-BR":"en-US")+" kg" : null },
    { key:"sets", label:pt?"SÉRIES":"SETS", value:sets > 0 ? String(sets) : null },
    { key:"exercises", label:pt?"EXERCÍCIOS":"EXERCISES", value:exercises.length > 0 ? String(exercises.length) : null },
    { key:"heartRate", label:pt?"FC MÉDIA":"AVG. HEART RATE", value:Number.isFinite(heartRate) && heartRate > 0 ? Math.round(heartRate)+" bpm" : null }
  ].filter(item => item.value);
  const data = JSON.stringify({ title:String(workout.title || (pt?"Treino":"Workout")), date, metrics, pt }).replace(/</g,"\\u003c");
  const labels = pt
    ? { eyebrow:"SEU TREINO. SUA FOTO.", intro:"Escolha um estilo e gere um PNG transparente para sobrepor à sua foto.", minimal:"Minimal", athlete:"Athlete", social:"Social", generate:"Gerar sticker", generating:"Gerando…", download:"Salvar PNG", share:"Compartilhar", back:"Voltar", complete:"TRAINING COMPLETE", recap:"COACHLINK — WORKOUT RECAP", empty:"Este treino não tem métricas suficientes para gerar um sticker." }
    : { eyebrow:"YOUR WORKOUT. YOUR PHOTO.", intro:"Choose a style and create a transparent PNG overlay for your photo.", minimal:"Minimal", athlete:"Athlete", social:"Social", generate:"Generate sticker", generating:"Generating…", download:"Save PNG", share:"Share", back:"Back", complete:"TRAINING COMPLETE", recap:"COACHLINK — WORKOUT RECAP", empty:"This workout does not have enough metrics to create a sticker." };
  return `
    <section class="hero"><span class="eyebrow">${labels.eyebrow}</span><h2>${pt?"Sticker do último treino":"Last workout sticker"}</h2><p>${labels.intro}</p></section>
    <section class="share-panel">
      <div class="section-head"><h3>${esc(data ? workout.title || (pt?"Treino":"Workout") : "")}</h3><span class="section-note">${esc(date)}</span></div>
      <div class="sticker-style-picker" role="group" aria-label="${pt?"Estilo do sticker":"Sticker style"}">
        <button type="button" class="sticker-style active" data-style="minimal">${labels.minimal}</button>
        <button type="button" class="sticker-style" data-style="athlete">${labels.athlete}</button>
        <button type="button" class="sticker-style" data-style="social">${labels.social}</button>
      </div>
      <div class="sticker-preview-wrap" id="sticker-preview-wrap"><img id="sticker-preview" alt="${pt?"Prévia do sticker transparente":"Transparent sticker preview"}" hidden></div>
      <div class="action-row"><button type="button" id="generate-sticker">${labels.generate}</button><a class="btn secondary" href="/report">${labels.back}</a></div>
      <div class="action-row" id="sticker-actions" hidden><button type="button" id="download-sticker">${labels.download}</button><button type="button" class="secondary" id="share-sticker">${labels.share}</button></div>
      <p class="small" id="sticker-status" aria-live="polite"></p>
    </section>
    <script id="sticker-data" type="application/json">${data}</script>
    <style>
      .sticker-style-picker{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0}
      .sticker-style{min-height:42px;padding:8px 10px;background:#101d2b;border:1px solid var(--line);color:var(--muted);font-size:13px}
      .sticker-style.active{border-color:#8dbaff;color:#f4f7fb;background:#172b40}
      .sticker-preview-wrap{min-height:260px;margin:14px 0;padding:18px;display:grid;place-items:center;border:1px solid var(--line);border-radius:14px;background-color:#111923;background-image:linear-gradient(45deg,#1a2633 25%,transparent 25%),linear-gradient(-45deg,#1a2633 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#1a2633 75%),linear-gradient(-45deg,transparent 75%,#1a2633 75%);background-size:24px 24px;background-position:0 0,0 12px,12px -12px,-12px 0}
      #sticker-preview{width:min(100%,360px);height:auto;max-height:560px;object-fit:contain}
      #sticker-actions[hidden]{display:none}
      @media(max-width:420px){.sticker-style{font-size:12px;padding:7px 4px}}
    </style>
    <script>
      (() => {
        const data=JSON.parse(document.getElementById("sticker-data").textContent);
        const preview=document.getElementById("sticker-preview");
        const generate=document.getElementById("generate-sticker");
        const actions=document.getElementById("sticker-actions");
        const status=document.getElementById("sticker-status");
        const styleButtons=[...document.querySelectorAll("[data-style]")];
        let style="minimal", blob=null, objectUrl=null;
        const text=(value,max=28)=>value.length>max?value.slice(0,max-1)+"…":value;
        const draw=async()=>{
          const canvas=document.createElement("canvas"); canvas.width=1080; canvas.height=1350;
          const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("Canvas unavailable");
          const blue="#8dbaff", white="#f4f7fb", muted="#a9bbce";
          ctx.save(); ctx.lineJoin="round"; ctx.lineCap="round";
          if(style==="athlete"){
            ctx.shadowColor="rgba(85,153,230,.55)";ctx.shadowBlur=24;
            ctx.strokeStyle=blue;ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(72,90);ctx.lineTo(72,1260);ctx.stroke();ctx.shadowBlur=0;
            ctx.fillStyle=blue;ctx.font="800 28px system-ui";ctx.letterSpacing="6px";ctx.fillText("COACHLINK / HEVY",112,142);
            ctx.fillStyle=white;ctx.font="900 92px system-ui";ctx.letterSpacing="-4px";
            ctx.fillText("TRAINING",108,270);ctx.fillText("COMPLETE",108,366);
            ctx.fillStyle=blue;ctx.font="800 42px system-ui";ctx.letterSpacing="-1px";ctx.fillText(text(data.title.toUpperCase(),24),112,450);
          }else if(style==="social"){
            ctx.strokeStyle=white;ctx.lineWidth=13;ctx.strokeText("TRAINING COMPLETE",76,220,930);
            ctx.fillStyle=blue;ctx.font="900 82px system-ui";ctx.letterSpacing="-3px";ctx.fillText("TRAINING",76,214);
            ctx.fillStyle=white;ctx.font="900 82px system-ui";ctx.fillText("COMPLETE",76,306);
            ctx.save();ctx.translate(830,130);ctx.rotate(.13);ctx.strokeStyle=blue;ctx.lineWidth=5;ctx.strokeRect(-150,-48,300,96);ctx.fillStyle=blue;ctx.font="800 26px system-ui";ctx.textAlign="center";ctx.fillText("WORKOUT RECAP",0,10);ctx.restore();ctx.textAlign="left";
            ctx.fillStyle=white;ctx.font="800 48px system-ui";ctx.fillText(text(data.title,28),80,410);
          }else{
            ctx.fillStyle=blue;ctx.font="700 26px system-ui";ctx.letterSpacing="5px";ctx.fillText("COACHLINK",80,150);
            ctx.fillStyle=white;ctx.font="800 72px system-ui";ctx.letterSpacing="-2px";ctx.fillText("TRAINING",80,250);ctx.fillText("COMPLETE",80,330);
            ctx.fillStyle=muted;ctx.font="600 38px system-ui";ctx.letterSpacing="0px";ctx.fillText(text(data.title,30),82,410);
          }
          const top=style==="athlete"?530:style==="social"?520:500;
          const cols=2, gap=34, cellW=440, cellH=170;
          data.metrics.forEach((m,i)=>{
            const col=i%cols,row=Math.floor(i/cols),x=style==="athlete"?112+col*(cellW+26):80+col*(cellW+36),y=top+row*(cellH+30);
            ctx.fillStyle=style==="minimal"?"rgba(141,186,255,.08)":style==="athlete"?"rgba(141,186,255,.12)":"rgba(255,255,255,.06)";
            ctx.beginPath();ctx.roundRect(x,y,cellW,cellH,18);ctx.fill();
            ctx.strokeStyle=style==="athlete"?blue:"rgba(141,186,255,.55)";ctx.lineWidth=style==="athlete"?3:2;ctx.beginPath();ctx.roundRect(x,y,cellW,cellH,18);ctx.stroke();
            ctx.fillStyle=muted;ctx.font="700 21px system-ui";ctx.letterSpacing="3px";ctx.fillText(m.label,x+22,y+43);
            ctx.fillStyle=white;ctx.font="800 43px system-ui";ctx.letterSpacing="-1px";
            let value=m.value;if(ctx.measureText(value).width>cellW-44)ctx.font="800 34px system-ui";
            ctx.fillText(value,x+22,y+112);
          });
          const footerY=Math.min(1270,top+Math.ceil(data.metrics.length/2)*(cellH+30)+42);
          ctx.fillStyle=style==="athlete"?blue:muted;ctx.font="700 23px system-ui";ctx.letterSpacing="3px";
          ctx.fillText("COACHLINK — WORKOUT RECAP",style==="athlete"?112:80,footerY);
          if(data.date){ctx.fillStyle=muted;ctx.font="500 22px system-ui";ctx.letterSpacing="1px";ctx.fillText(data.date,style==="athlete"?112:80,footerY+42);}
          ctx.restore();
          return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("PNG export failed")),"image/png"));
        };
        const render=async()=>{
          generate.disabled=true;generate.textContent="${labels.generating}";
          try{
            blob=await draw();if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(blob);
            preview.src=objectUrl;preview.hidden=false;actions.hidden=false;status.textContent="";
          }catch(e){status.textContent=String(e.message||e);}
          finally{generate.disabled=false;generate.textContent="${labels.generate}";}
        };
        styleButtons.forEach(button=>button.addEventListener("click",()=>{style=button.dataset.style;styleButtons.forEach(b=>b.classList.toggle("active",b===button));if(blob)render();}));
        generate.addEventListener("click",render);
        document.getElementById("download-sticker").addEventListener("click",()=>{if(!blob)return;const a=document.createElement("a");a.href=objectUrl;a.download="coachlink-workout-recap.png";a.click();});
        document.getElementById("share-sticker").addEventListener("click",async()=>{if(!blob)return;try{const file=new File([blob],"coachlink-workout-recap.png",{type:"image/png"});if(navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file],title:"CoachLink — Workout Recap"});else status.textContent="${pt?"Compartilhamento de arquivos não disponível neste navegador. Use Salvar PNG.":"File sharing is not available in this browser. Use Save PNG."}";}catch(e){if(e.name!=="AbortError")status.textContent=String(e.message||e);}});
        render();
      })();
    </script>`;
}
