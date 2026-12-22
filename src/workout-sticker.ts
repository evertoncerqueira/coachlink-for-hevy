// @ts-nocheck — client-rendered transparent PNG workout stickers.
export function renderWorkoutStickerPage(workout, lang, esc) {
  const pt = lang === "pt";
  const date = workout.start_time ? new Date(workout.start_time).toLocaleDateString(pt ? "pt-BR" : "en-US", { day:"2-digit", month:"short", year:"numeric" }) : "";
  const start = Date.parse(workout.start_time), end = Date.parse(workout.end_time);
  const durationMinutes = Number.isFinite(start) && Number.isFinite(end) && end >= start ? Math.round((end-start)/60000) : 0;
  const exercises = Array.isArray(workout.exercises) ? workout.exercises : [];
  let sets = 0, reps = 0, volume = 0;
  for (const exercise of exercises) for (const set of (exercise.sets || [])) {
    if (String(set.type || "").toLowerCase() === "warmup") continue;
    sets++;
    reps += Number(set.reps) > 0 ? Number(set.reps) : 0;
    volume += (Number(set.weight_kg) || 0) * (Number(set.reps) || 0);
  }
  // Only show metrics directly supported by the workout's logged sets and timestamps.
  const metrics = [
    { key:"duration", label:pt?"DURAÇÃO":"DURATION", value:durationMinutes ? (durationMinutes >= 60 ? Math.floor(durationMinutes/60)+"h "+String(durationMinutes%60).padStart(2,"0")+"min" : durationMinutes+" min") : null },
    { key:"exercises", label:pt?"EXERCÍCIOS":"EXERCISES", value:exercises.length > 0 ? String(exercises.length) : null },
    { key:"sets", label:pt?"SÉRIES":"SETS", value:sets > 0 ? String(sets) : null },
    { key:"reps", label:pt?"REPETIÇÕES":"REPS", value:reps > 0 ? reps.toLocaleString(pt?"pt-BR":"en-US") : null },
    { key:"volume", label:pt?"VOLUME":"VOLUME", value:volume > 0 ? Math.round(volume).toLocaleString(pt?"pt-BR":"en-US")+" kg" : null }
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
      <div class="action-row"><button type="button" id="generate-sticker">${labels.generate}</button><a class="btn secondary" href="/sticker?refresh=1" id="refresh-sticker" data-loading-label="${pt?"Buscando treino…":"Loading workout…"}">${pt?"↻ Buscar treino novo":"↻ Check for a new workout"}</a><a class="btn secondary" href="/report">${labels.back}</a></div>
      <div class="action-row" id="sticker-actions" hidden><button type="button" id="share-sticker">${labels.share}</button></div>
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
        const refreshSticker=document.getElementById("refresh-sticker");
        refreshSticker?.addEventListener("click",event=>{
          if(refreshSticker.dataset.loading){event.preventDefault();return;}
          refreshSticker.dataset.originalLabel=refreshSticker.textContent;
          refreshSticker.dataset.loading="1";
          refreshSticker.setAttribute("aria-disabled","true");
          refreshSticker.style.pointerEvents="none";
          refreshSticker.style.opacity=".7";
          refreshSticker.textContent=refreshSticker.dataset.loadingLabel;
          setTimeout(()=>{
            refreshSticker.dataset.loading="";
            refreshSticker.removeAttribute("aria-disabled");
            refreshSticker.style.pointerEvents="";
            refreshSticker.style.opacity="";
            refreshSticker.textContent=refreshSticker.dataset.originalLabel;
          },20000);
        });

        let style="minimal", blob=null, objectUrl=null;
        const styleDescription=document.getElementById("sticker-style-description");
        const descriptions={minimal:"${pt?"Minimal: assinatura discreta com duração e exercícios.":"Minimal: a discreet signature with duration and exercise count."}",athlete:"${pt?"Athlete: badge esportivo com duração, exercícios e séries em destaque.":"Athlete: sports badge highlighting duration, exercises and sets."}",social:"${pt?"Social: resumo completo com duração em destaque e indicadores complementares.":"Social: fuller recap with duration in focus and supporting stats."}"};
        const text=(value,max=28)=>value.length>max?value.slice(0,max-1)+"…":value;
        const draw=async()=>{
          const compact=style==="minimal";
          const canvas=document.createElement("canvas");
          canvas.width=compact?760:1080; canvas.height=compact?210:520;
          const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("Canvas unavailable");
          const blue="#3187f6", blueLight="#8dbaff", white="#f4f7fb", muted="#a9bbce", orange="#ff7138";
          const metrics=data.metrics.slice(0,6), title=text(data.title,34);
          const rounded=(x,y,w,h,r,fill,stroke,line=2)=>{
            ctx.beginPath();ctx.roundRect(x,y,w,h,r);
            if(fill){ctx.fillStyle=fill;ctx.fill();}
            if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
          };
          const fit=(value,maxWidth,size,weight=800)=>{
            let s=size;ctx.font=weight+" "+s+"px system-ui";
            while(ctx.measureText(value).width>maxWidth&&s>18){s-=2;ctx.font=weight+" "+s+"px system-ui";}
            return s;
          };
          ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
          if(style==="minimal"){
            // A genuinely small floating signature: no card, no frame, just a title and two compact facts.
            const chosen=metrics.slice(0,2);
            ctx.shadowColor="rgba(0,0,0,.45)";ctx.shadowBlur=8;ctx.shadowOffsetY=2;
            ctx.fillStyle=white;ctx.font="800 34px system-ui";
            const titleSize=fit(title,650,34,800);ctx.font="800 "+titleSize+"px system-ui";ctx.fillText(title,30,65);
            ctx.shadowBlur=0;ctx.shadowOffsetY=0;
            ctx.fillStyle=blueLight;ctx.font="700 16px system-ui";ctx.letterSpacing="2px";
            ctx.fillText(data.date||"COACHLINK",32,94);ctx.letterSpacing="0px";
            chosen.forEach((m,i)=>{
              const x=32+i*350;
              if(i){ctx.fillStyle=muted;ctx.fillText("·",350,151);}
              ctx.fillStyle=muted;ctx.font="600 15px system-ui";ctx.fillText(m.label,x,139);
              ctx.fillStyle=white;const size=fit(m.value,285,29,800);ctx.font="800 "+size+"px system-ui";ctx.fillText(m.value,x,179);
            });
            ctx.fillStyle=blue;ctx.beginPath();ctx.arc(15,55,5,0,Math.PI*2);ctx.fill();
          }else if(style==="athlete"){
            // Rounded training badge: softer silhouette, orange outline and a simple dumbbell emblem.
            // Keep the outer transparent area clean: no canvas shadow or glow.
            ctx.shadowColor="transparent";ctx.shadowBlur=0;ctx.shadowOffsetX=0;ctx.shadowOffsetY=0;
            rounded(18,24,1044,472,48,"rgba(7,13,21,.97)",orange,6);
            // Dumbbell icon inside a circular orange badge.
            ctx.fillStyle="rgba(255,113,56,.14)";
            ctx.beginPath();ctx.arc(104,112,48,0,Math.PI*2);ctx.fill();
            ctx.strokeStyle=orange;ctx.lineWidth=4;ctx.beginPath();ctx.arc(104,112,48,0,Math.PI*2);ctx.stroke();
            ctx.strokeStyle=orange;ctx.lineWidth=9;ctx.lineCap="round";
            ctx.beginPath();ctx.moveTo(78,112);ctx.lineTo(130,112);ctx.stroke();
            rounded(72,96,10,32,4,orange,null);rounded(86,88,9,48,4,orange,null);
            rounded(113,88,9,48,4,orange,null);rounded(127,96,10,32,4,orange,null);
            ctx.fillStyle=white;let size=fit(title,790,72,900);ctx.font="italic 900 "+size+"px system-ui";ctx.fillText(title,174,145);
            ctx.fillStyle=orange;ctx.font="900 19px system-ui";ctx.letterSpacing="3px";ctx.fillText("TRAINING COMPLETE",178,190);ctx.letterSpacing="0px";
            ctx.fillStyle=muted;ctx.font="600 23px system-ui";ctx.textAlign="right";ctx.fillText(data.date||"",1000,190);ctx.textAlign="left";
            ctx.strokeStyle="rgba(255,113,56,.55)";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(74,226);ctx.lineTo(1006,226);ctx.stroke();
            const shown=metrics.slice(0,3), cell=920/Math.max(1,shown.length);
            shown.forEach((m,i)=>{
              const x=74+i*cell;
              if(i){ctx.strokeStyle="rgba(255,113,56,.38)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-18,258);ctx.lineTo(x-18,410);ctx.stroke();}
              ctx.fillStyle=orange;ctx.font="800 18px system-ui";ctx.fillText(m.label,x,292);
              size=fit(m.value,cell-40,56,900);ctx.fillStyle=white;ctx.font="italic 900 "+size+"px system-ui";ctx.fillText(m.value,x,366);
            });
            ctx.fillStyle=muted;ctx.font="800 16px system-ui";ctx.letterSpacing="3px";ctx.fillText("COACHLINK  /  WORKOUT RECAP",76,458);ctx.letterSpacing="0px";
          }else{
            // Social: retain the approved editorial card, now using up to six real metrics.
            rounded(18,24,1044,472,42,"rgba(12,24,40,.96)",null);
            rounded(18,24,14,472,7,blue,null);
            ctx.fillStyle=blueLight;ctx.font="800 20px system-ui";ctx.letterSpacing="4px";ctx.fillText("TODAY'S WIN",64,82);ctx.letterSpacing="0px";
            ctx.fillStyle=white;ctx.font="900 62px system-ui";ctx.fillText(data.pt?"TREINO CONCLUÍDO":"WORKOUT DONE",64,154);
            ctx.fillStyle=muted;ctx.font="600 25px system-ui";ctx.fillText(title,66,198);
            const hero=metrics[0], supporting=metrics.slice(1,6);
            if(hero){
              ctx.fillStyle=blueLight;ctx.font="700 19px system-ui";ctx.fillText(hero.label,66,290);
              size=fit(hero.value,420,82,900);ctx.fillStyle=white;ctx.font="900 "+size+"px system-ui";ctx.fillText(hero.value,64,382);
            }
            if(supporting.length){
              ctx.strokeStyle="rgba(169,187,206,.35)";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(530,236);ctx.lineTo(530,432);ctx.stroke();
              const cols=supporting.length>2?2:1;
              supporting.forEach((m,i)=>{
                const col=i>=3?1:0, row=i%3, x=col?800:574, y=270+row*76;
                if(col===1&&i===3){ctx.strokeStyle="rgba(169,187,206,.22)";ctx.beginPath();ctx.moveTo(778,250);ctx.lineTo(778,430);ctx.stroke();}
                ctx.fillStyle=muted;ctx.font="700 15px system-ui";ctx.fillText(m.label,x,y-12);
                size=fit(m.value,190,31,800);ctx.fillStyle=white;ctx.font="800 "+size+"px system-ui";ctx.fillText(m.value,x,y+25);
              });
            }
            ctx.fillStyle=blueLight;ctx.font="700 17px system-ui";ctx.fillText("COACHLINK  ·  "+(data.date||"").toUpperCase(),66,460);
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
        document.getElementById("share-sticker").addEventListener("click",async()=>{
          if(!blob)return;
          const file=new File([blob],"coachlink-workout-recap.png",{type:"image/png"});
          try{
            if(navigator.share && (!navigator.canShare || navigator.canShare({files:[file]}))){
              await navigator.share({files:[file],title:"CoachLink — Workout Recap",text:""});
              status.textContent="";
              return;
            }
          }catch(e){
            if(e.name==="AbortError")return;
            status.textContent=String(e.message||e);
            return;
          }
          // Fallback only for browsers without native file sharing.
          const fallbackUrl=URL.createObjectURL(blob);
          const a=document.createElement("a");
          a.href=fallbackUrl;a.download="coachlink-workout-recap.png";a.click();
          setTimeout(()=>URL.revokeObjectURL(fallbackUrl),1500);
          status.textContent="${pt?"Este navegador não oferece o menu de compartilhamento. A imagem foi baixada.":"This browser does not support the share sheet. The image was downloaded."}";
        });
        render();
      })();
    </script>`;
}
