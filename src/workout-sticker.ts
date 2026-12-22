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
      <p class="small sticker-style-description" id="sticker-style-description">${pt?"Minimal: só o essencial. Athlete: badge esportivo. Social: destaque pronto para Stories.":"Minimal: essentials only. Athlete: sports badge. Social: story-ready highlight."}</p>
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
      #sticker-preview{width:min(100%,720px);height:auto;max-height:420px;object-fit:contain}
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
        const styleDescription=document.getElementById("sticker-style-description");
        const descriptions={minimal:"${pt?"Minimal: apenas título e métricas, sem moldura ou decoração.":"Minimal: just title and metrics, without frames or decoration."}",athlete:"${pt?"Athlete: badge esportivo compacto, inspirado na referência enviada.":"Athlete: compact sports badge inspired by your reference."}",social:"${pt?"Social: composição de Stories com uma métrica principal em destaque.":"Social: story layout with one hero metric in focus."}"};
        const text=(value,max=28)=>value.length>max?value.slice(0,max-1)+"…":value;
        const draw=async()=>{
          const canvas=document.createElement("canvas"); canvas.width=1080; canvas.height=520;
          const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("Canvas unavailable");
          const blue="#3187f6", blueLight="#8dbaff", white="#f4f7fb", muted="#a9bbce";
          const metrics=data.metrics.slice(0,3);
          const title=text(data.title,34);
          const rounded=(x,y,w,h,r,fill,stroke,line=2)=>{
            ctx.beginPath();ctx.roundRect(x,y,w,h,r);
            if(fill){ctx.fillStyle=fill;ctx.fill();}
            if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
          };
          const fit=(value,maxWidth,size,weight=800)=>{
            let s=size;ctx.font=weight+" "+s+"px system-ui";
            while(ctx.measureText(value).width>maxWidth&&s>24){s-=2;ctx.font=weight+" "+s+"px system-ui";}
            return s;
          };
          ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
          if(style==="minimal"){
            // Minimal: no card, no decorative frame — only clean typography and a compact metric row.
            ctx.fillStyle=white;ctx.font="800 56px system-ui";fit(title,920,56);ctx.fillText(title,54,112);
            ctx.fillStyle=muted;ctx.font="500 24px system-ui";ctx.fillText(data.date||"COACHLINK",56,154);
            ctx.strokeStyle="rgba(244,247,251,.35)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(56,188);ctx.lineTo(1024,188);ctx.stroke();
            const count=Math.max(1,metrics.length), cell=968/count;
            metrics.forEach((m,i)=>{
              const x=56+i*cell;
              if(i){ctx.strokeStyle="rgba(169,187,206,.35)";ctx.beginPath();ctx.moveTo(x-18,224);ctx.lineTo(x-18,390);ctx.stroke();}
              ctx.fillStyle=blueLight;ctx.font="700 21px system-ui";ctx.fillText(m.label, x, 270);
              ctx.fillStyle=white;const size=fit(m.value,cell-32,52);ctx.font="800 "+size+"px system-ui";ctx.fillText(m.value,x,340);
            });
            ctx.fillStyle=muted;ctx.font="600 18px system-ui";ctx.fillText("COACHLINK",56,456);
          }else if(style==="athlete"){
            // Athlete: bold, framed sports badge inspired by the supplied reference.
            ctx.shadowColor="rgba(49,135,246,.24)";ctx.shadowBlur=24;
            rounded(18,24,1044,472,54,"rgba(9,16,26,.96)",blue,7);ctx.shadowBlur=0;
            ctx.fillStyle=blue;ctx.beginPath();ctx.moveTo(48,72);ctx.lineTo(112,72);ctx.lineTo(48,150);ctx.closePath();ctx.fill();
            ctx.fillStyle=white;ctx.font="italic 900 76px system-ui";fit(title,760,76,900);ctx.fillText(title,140,142);
            ctx.fillStyle=muted;ctx.font="italic 600 32px system-ui";ctx.fillText((data.pt?"Treino":"Workout")+" · "+(data.date||""),142,188);
            ctx.strokeStyle="rgba(169,187,206,.42)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(62,220);ctx.lineTo(1018,220);ctx.stroke();
            const count=Math.max(1,metrics.length), cell=956/count;
            metrics.forEach((m,i)=>{
              const x=62+i*cell;
              if(i){ctx.strokeStyle="rgba(169,187,206,.42)";ctx.beginPath();ctx.moveTo(x,254);ctx.lineTo(x,432);ctx.stroke();}
              ctx.fillStyle=blueLight;ctx.font="700 20px system-ui";ctx.fillText(m.label,x+20,292);
              const size=fit(m.value,cell-42,54);ctx.fillStyle=white;ctx.font="italic 900 "+size+"px system-ui";ctx.fillText(m.value,x+20,366);
            });
            ctx.fillStyle=blueLight;ctx.font="800 18px system-ui";ctx.letterSpacing="3px";ctx.fillText("COACHLINK  /  TRAINING RECAP",64,462);ctx.letterSpacing="0px";
          }else{
            // Social: story-ready editorial layout with one hero stat and supporting metrics.
            rounded(18,24,1044,472,42,"rgba(12,24,40,.96)",null);
            rounded(18,24,14,472,7,blue,null);
            ctx.fillStyle=blueLight;ctx.font="800 20px system-ui";ctx.letterSpacing="4px";ctx.fillText("TODAY'S WIN",64,86);ctx.letterSpacing="0px";
            ctx.fillStyle=white;ctx.font="900 68px system-ui";ctx.fillText(data.pt?"TREINO CONCLUÍDO":"WORKOUT DONE",64,166);
            ctx.fillStyle=muted;ctx.font="600 28px system-ui";ctx.fillText(title,66,212);
            const hero=metrics[0], secondary=metrics.slice(1,3);
            if(hero){
              ctx.fillStyle=blueLight;ctx.font="700 20px system-ui";ctx.fillText(hero.label,66,302);
              const size=fit(hero.value,430,88,900);ctx.fillStyle=white;ctx.font="900 "+size+"px system-ui";ctx.fillText(hero.value,64,400);
            }
            if(secondary.length){
              ctx.strokeStyle="rgba(169,187,206,.35)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(560,258);ctx.lineTo(560,424);ctx.stroke();
              secondary.forEach((m,i)=>{
                const y=310+i*96;
                ctx.fillStyle=muted;ctx.font="700 18px system-ui";ctx.fillText(m.label,602,y-14);
                const size=fit(m.value,390,42,800);ctx.fillStyle=white;ctx.font="800 "+size+"px system-ui";ctx.fillText(m.value,602,y+34);
              });
            }
            ctx.fillStyle=blueLight;ctx.font="700 18px system-ui";ctx.fillText("COACHLINK  ·  "+(data.date||"").toUpperCase(),66,460);
          }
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
        styleButtons.forEach(button=>button.addEventListener("click",()=>{style=button.dataset.style;styleButtons.forEach(b=>b.classList.toggle("active",b===button));styleDescription.textContent=descriptions[style];if(blob)render();}));
        generate.addEventListener("click",render);
        document.getElementById("download-sticker").addEventListener("click",()=>{if(!blob)return;const a=document.createElement("a");a.href=objectUrl;a.download="coachlink-workout-recap.png";a.click();});
        document.getElementById("share-sticker").addEventListener("click",async()=>{if(!blob)return;try{const file=new File([blob],"coachlink-workout-recap.png",{type:"image/png"});if(navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file],title:"CoachLink — Workout Recap"});else status.textContent="${pt?"Compartilhamento de arquivos não disponível neste navegador. Use Salvar PNG.":"File sharing is not available in this browser. Use Save PNG."}";}catch(e){if(e.name!=="AbortError")status.textContent=String(e.message||e);}});
        render();
      })();
    </script>`;
}
