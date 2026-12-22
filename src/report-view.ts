// @ts-nocheck — server-rendered, deterministic report presentation.
export function renderWorkoutReportPage(report, days, lang, t, esc) {
  const pt = lang === "pt";
  const s = report.summary;
  const n = value => Number(value || 0).toLocaleString(pt ? "pt-BR" : "en-US", { maximumFractionDigits: 1 });
  const duration = s.durationMinutes ? `${Math.floor(s.durationMinutes / 60)}h ${String(s.durationMinutes % 60).padStart(2, "0")}min` : "—";
  const volumeDelta = s.volumeChange == null ? (pt ? "Sem comparação" : "No comparison") : `${s.volumeChange >= 0 ? "+" : ""}${n(s.volumeChange)}% ${pt ? "vs. período anterior" : "vs. previous period"}`;
  const exerciseCards = report.exercises.length ? report.exercises.map(item => `
    <article class="exercise-card" data-status="${esc(item.comparison.status)}">
      <div class="exercise-card-head"><div class="exercise-title-wrap"><h4>${esc(item.name)}</h4><span class="exercise-meta">${item.sessions} ${pt ? "sessões" : "sessions"} · ${item.sets} ${pt ? "séries" : "sets"} · ${item.reps} reps</span></div><span class="progress-pill ${esc(item.comparison.status)}">${esc(item.comparison.label)}</span></div>
      <div class="exercise-comparison">
        <div><span>${pt ? "ANTERIOR" : "PREVIOUS"}</span><strong>${esc(item.priorSetLabel)}</strong><small>${esc(item.priorDate || (pt ? "Sem histórico" : "No history"))}</small></div>
        <div class="comparison-arrow" aria-hidden="true">→</div>
        <div><span>${pt ? "ATUAL" : "CURRENT"}</span><strong>${esc(item.currentSetLabel)}</strong><small>${esc(item.latestDate || "—")}</small></div>
      </div>
      <div class="exercise-stats"><span>${pt ? "Carga máxima" : "Max load"} <strong>${n(item.maxWeight)} kg</strong></span><span>Volume <strong>${n(item.volume)} kg</strong></span></div>
    </article>`).join("") : `<p class="empty-state">${pt ? "Nenhum exercício registrado neste período." : "No exercises recorded in this period."}</p>`;
  const workoutRows = report.workouts.map(workout => `<div class="workout-row"><span>${esc(workout.date)}</span><strong>${esc(workout.title)}</strong><span>${workout.durationMinutes ? `${workout.durationMinutes} min` : "—"}</span></div>`).join("");
  const copyLabel = esc(pt ? "Copiar resumo para WhatsApp" : "Copy WhatsApp summary");
  const copiedLabel = esc(pt ? "Copiado!" : "Copied!");
  const copyFail = esc(pt ? "Selecione e copie o texto manualmente" : "Select and copy the text manually");
  const i = report.insights || {};
  const insightCards = [
    [pt ? "Músculo mais treinado" : "Most trained muscle", i.topMuscle ? `${i.topMuscle.name} · ${i.topMuscle.sets} ${pt ? "séries" : "sets"}` : "—"],
    [pt ? "Exercício mais frequente" : "Most frequent exercise", i.topExercise ? `${i.topExercise.name} · ${i.topExercise.sessions} ${pt ? "sessões" : "sessions"}` : "—"],
    [pt ? "Divisão mais realizada" : "Most repeated split", i.topSplit ? `${i.topSplit.name} · ${i.topSplit.sessions} ${pt ? "vezes" : "times"}` : "—"],
    [i.personalBest?.verifiedAllTime ? (pt ? "Recorde pessoal de carga" : "All-time heaviest load") : (pt ? "Maior carga no período" : "Heaviest load in period"), i.personalBest ? `${i.personalBest.name} · ${n(i.personalBest.weight)} kg` : "—"]
  ];
  const insightMarkup = insightCards.filter(([,value]) => value !== "—").map(([label,value]) => `<div class="insight-item"><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join("");
  const storyData = JSON.stringify({
    pt, days, sessions:s.sessions, sets:s.sets, volume:n(s.volume), duration,
    muscle: i.topMuscle?.name || null, muscleSets: i.topMuscle?.sets || 0,
    best: i.personalBest ? { name:i.personalBest.name, weight:n(i.personalBest.weight), allTime:i.personalBest.verifiedAllTime } : null,
    volumeDelta, highlight: report.highlights?.[0] ? {
      name:report.highlights[0].name, before:report.highlights[0].priorSetLabel,
      after:report.highlights[0].currentSetLabel
    } : null
  }).replace(/</g, "\\u003c");
  return `
    <section class="hero"><span class="eyebrow">${esc(t(lang, "report_eyebrow"))}</span><h2>${esc(t(lang, "report_title"))}</h2><p>${esc(t(lang, "report_intro"))}</p></section>
    <div class="section-head"><h3>${esc(t(lang, "period"))}</h3><span class="section-note">${esc(t(lang, "hevy_history"))}</span></div>
    <div class="periods"><a href="/report?days=${days}&refresh=1" data-loading-nav data-loading-label="${pt ? "Buscando dados…" : "Loading data…"}">${pt ? "↻ Atualizar dados" : "↻ Refresh data"}</a><a data-loading-nav data-loading-label="${pt ? "Buscando dados…" : "Loading data…"}" class="${days === 7 ? "active" : ""}" href="/report?days=7">${esc(t(lang, "days7"))}</a><a data-loading-nav data-loading-label="${pt ? "Buscando dados…" : "Loading data…"}" class="${days === 15 ? "active" : ""}" href="/report?days=15">${esc(t(lang, "days15"))}</a><a data-loading-nav data-loading-label="${pt ? "Buscando dados…" : "Loading data…"}" class="${days === 30 ? "active" : ""}" href="/report?days=30">${esc(t(lang, "days30"))}</a></div>
    <div class="report-summary-grid">
      <div class="report-stat"><span>${esc(t(lang, "sessions"))}</span><strong>${s.sessions}</strong><small>${pt ? `${s.previousSessions} no período anterior` : `${s.previousSessions} in previous period`}</small></div>
      <div class="report-stat"><span>${esc(t(lang, "sets"))}</span><strong>${s.sets}</strong><small>${s.exercises} ${pt ? "exercícios" : "exercises"}</small></div>
      <div class="report-stat"><span>${pt ? "Tempo total" : "Total time"}</span><strong>${duration}</strong><small>${s.averageDurationMinutes ? `${s.averageDurationMinutes} min ${pt ? "por treino" : "per workout"}` : "—"}</small></div>
      <div class="report-stat"><span>${pt ? "Volume estimado" : "Estimated volume"}</span><strong>${n(s.volume)} <em>kg</em></strong><small>${esc(volumeDelta)}</small></div>
    </div>
    ${insightMarkup ? `<section class="report-insights"><div class="section-head"><h3>${pt ? "Destaques do período" : "Period highlights"}</h3><span class="section-note">${pt ? "Dados registrados no Hevy" : "Based on Hevy records"}</span></div><div class="insight-grid">${insightMarkup}</div></section>` : ""}
    <section class="share-panel"><div><span class="eyebrow">${pt ? "PRONTO PARA COMPARTILHAR" : "READY TO SHARE"}</span><h3>${pt ? "Resumo para o treinador" : "Coach-ready summary"}</h3><p class="small">${pt ? "Texto compacto, organizado para copiar e enviar pelo WhatsApp." : "A compact, readable summary to copy and send via WhatsApp."}</p></div>
      <textarea id="report-text" rows="12" readonly aria-label="${pt ? "Resumo do relatório" : "Report summary"}">${esc(report.text)}</textarea>
      <div class="action-row"><button type="button" id="copy-report" data-copied="${copiedLabel}" data-failed="${copyFail}">${copyLabel}</button><a class="btn secondary" href="/">${esc(t(lang, "home"))}</a></div>
    </section>
    <section class="share-panel story-panel" style="margin-top:18px">
      <div><span class="eyebrow">${pt ? "SEU TREINO EM UMA IMAGEM" : "YOUR TRAINING IN ONE IMAGE"}</span><h3>${pt ? "Compartilhe sua evolução" : "Share your progress"}</h3><p class="small">${pt ? "Gere um card vertical com os números do período, pronto para baixar ou compartilhar nos Stories." : "Create a vertical card with your training stats, ready to download or share to Stories."}</p></div>
      <button type="button" id="generate-story" style="margin-top:12px">${pt ? "✦ Gerar imagem para Stories" : "✦ Generate Stories image"}</button>
      <div id="story-result" hidden style="margin-top:16px">
        <img id="story-preview" alt="${pt ? "Prévia do card de treino para Stories" : "Preview of training Stories card"}" style="display:block;width:min(100%,360px);height:auto;margin:0 auto 14px;border-radius:14px;border:1px solid var(--line)">
        <div class="action-row"><button type="button" id="download-story">${pt ? "Baixar imagem" : "Download image"}</button><button type="button" id="share-story" class="secondary">${pt ? "Compartilhar" : "Share"}</button></div>
        <p class="small" id="story-status" aria-live="polite"></p>
      </div>
    </section>
    <section class="report-section"><div class="section-head"><h3>${pt ? "Evolução dos exercícios" : "Exercise progress"}</h3><span class="section-note">${pt ? "Última exposição × anterior" : "Latest exposure × previous"}</span></div>
      <p class="small">${pt ? "Comparação da melhor série registrada em cada exposição. Equipamentos e exercícios diferentes não são comparados entre si." : "Comparison of the best logged set in each exposure. Different exercises and equipment are never compared."}</p>
      <div class="exercise-list">${exerciseCards}</div>
    </section>
    <section class="report-section"><div class="section-head"><h3>${pt ? "Treinos realizados" : "Completed workouts"}</h3><span class="section-note">${report.workouts.length}</span></div><div class="workout-list">${workoutRows || `<p class="empty-state">${pt ? "Nenhum treino neste período." : "No workouts in this period."}</p>`}</div></section>
    <script id="story-data" type="application/json">${storyData}</script>
    <script>
      // Prevent duplicate report requests while navigation is loading.
      document.querySelectorAll("[data-loading-nav]").forEach(link => {
        link.dataset.originalLabel = link.textContent;
        link.addEventListener("click", event => {
          if (link.dataset.loading) { event.preventDefault(); return; }
          link.dataset.loading = "1";
          link.setAttribute("aria-disabled", "true");
          link.style.pointerEvents = "none";
          link.style.opacity = ".7";
          link.textContent = link.dataset.loadingLabel;
          setTimeout(() => {
            link.dataset.loading = "";
            link.removeAttribute("aria-disabled");
            link.style.pointerEvents = "";
            link.style.opacity = "";
            link.textContent = link.dataset.originalLabel;
          }, 20000);
        });
      });

      document.getElementById("copy-report")?.addEventListener("click", async function () {
        const field = document.getElementById("report-text");
        try {
          if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(field.value);
          else { field.focus(); field.select(); if (!document.execCommand("copy")) throw new Error("copy failed"); }
          this.textContent = this.dataset.copied;
        } catch (_) { field.focus(); field.select(); this.textContent = this.dataset.failed; }
      });

      const storyData = JSON.parse(document.getElementById("story-data").textContent);
      const generateStory = document.getElementById("generate-story");
      const storyResult = document.getElementById("story-result");
      const storyPreview = document.getElementById("story-preview");
      const storyStatus = document.getElementById("story-status");
      let storyBlob = null;
      const drawStory = async () => {
        const canvas = document.createElement("canvas");
        canvas.width = 1080; canvas.height = 1920;
        const ctx = canvas.getContext("2d");
        const bg = ctx.createLinearGradient(0,0,1080,1920);
        bg.addColorStop(0,"#101d2b"); bg.addColorStop(1,"#07111c");
        ctx.fillStyle = bg; ctx.fillRect(0,0,1080,1920);
        ctx.strokeStyle = "rgba(117,166,220,.12)"; ctx.lineWidth = 2;
        for(let i=0;i<8;i++){ctx.beginPath();ctx.arc(930,170,120+i*52,0,Math.PI*2);ctx.stroke();}
        ctx.fillStyle="#8dbaff"; ctx.font="700 28px system-ui"; ctx.letterSpacing="5px";
        ctx.fillText("COACHLINK FOR HEVY",76,112);
        ctx.fillStyle="#f4f7fb"; ctx.font="800 68px system-ui"; ctx.letterSpacing="-2px";
        ctx.fillText(storyData.days===7?(storyData.pt?"MINHA SEMANA DE TREINO":"MY TRAINING WEEK"):(storyData.pt?"MEU TREINO NOS ÚLTIMOS "+storyData.days+" DIAS":"MY TRAINING IN THE LAST "+storyData.days+" DAYS"),76,250);
        ctx.fillStyle="#9fb2c7"; ctx.font="600 30px system-ui"; ctx.letterSpacing="3px";
        ctx.fillText((storyData.pt?"ÚLTIMOS ":"LAST ")+storyData.days+(storyData.pt?" DIAS":" DAYS"),80,312);
        const cards=[
          {label:storyData.pt?"TREINOS":"WORKOUTS",value:String(storyData.sessions),sub:storyData.pt?"sessões concluídas":"sessions completed"},
          {label:storyData.pt?"SÉRIES":"SETS",value:String(storyData.sets),sub:storyData.pt?"séries válidas":"valid sets"},
          {label:storyData.pt?"TEMPO TOTAL":"TOTAL TIME",value:storyData.duration,sub:storyData.pt?"tempo em atividade":"time training"},
          {label:storyData.pt?"VOLUME ESTIMADO":"ESTIMATED VOLUME",value:storyData.volume+" kg",sub:storyData.volumeDelta}
        ];
        cards.forEach((card,i)=>{
          const x=76+(i%2)*480, y=410+Math.floor(i/2)*288;
          ctx.beginPath();ctx.roundRect(x,y,448,260,28);
          ctx.fillStyle="#142538";ctx.fill();ctx.strokeStyle="rgba(141,186,255,.2)";ctx.lineWidth=2;ctx.stroke();
          ctx.fillStyle="#9fb2c7";ctx.font="700 23px system-ui";ctx.letterSpacing="3px";ctx.fillText(card.label,x+30,y+52);
          ctx.fillStyle="#f4f7fb";ctx.font="800 66px system-ui";ctx.letterSpacing="-2px";
          if(ctx.measureText(card.value).width>388)ctx.font="800 48px system-ui";
          ctx.fillText(card.value,x+30,y+145);
          ctx.fillStyle="#8dbaff";ctx.font="500 22px system-ui";ctx.letterSpacing="0px";
          ctx.fillText(card.sub.slice(0,36),x+30,y+202);
        });
        if(storyData.muscle || storyData.best){
          ctx.beginPath();ctx.roundRect(76,1000,928,112,24);ctx.fillStyle="#142538";ctx.fill();
          if(storyData.muscle){
            ctx.fillStyle="#9fb2c7";ctx.font="700 19px system-ui";ctx.letterSpacing="1px";
            ctx.fillText(storyData.pt?"MÚSCULO MAIS TREINADO":"MOST TRAINED MUSCLE",108,1040);
            ctx.fillStyle="#f4f7fb";ctx.font="800 29px system-ui";ctx.letterSpacing="0px";
            const muscleText=storyData.muscle+" · "+storyData.muscleSets+(storyData.pt?" séries":" sets");
            ctx.fillText(muscleText.length>29?muscleText.slice(0,28)+"…":muscleText,108,1085);
          }
          if(storyData.best){
            ctx.fillStyle="#9fb2c7";ctx.font="700 19px system-ui";ctx.letterSpacing="1px";
            ctx.fillText(storyData.pt?(storyData.best.allTime?"RECORDE DE CARGA":"MAIOR CARGA NO PERÍODO"):(storyData.best.allTime?"ALL-TIME LOAD RECORD":"HEAVIEST LOAD IN PERIOD"),610,1040);
            ctx.fillStyle="#f4f7fb";ctx.font="800 29px system-ui";ctx.letterSpacing="0px";
            const bestText=storyData.best.weight+" kg · "+storyData.best.name;
            ctx.fillText(bestText.length>27?bestText.slice(0,26)+"…":bestText,610,1085);
          }
        }
        ctx.beginPath();ctx.roundRect(76,1140,928,310,30);ctx.fillStyle="#1a3045";ctx.fill();
        ctx.fillStyle="#8dbaff";ctx.font="700 24px system-ui";ctx.letterSpacing="4px";
        ctx.fillText(storyData.days===7?(storyData.pt?"DESTAQUE DA SEMANA":"WEEKLY HIGHLIGHT"):(storyData.pt?"DESTAQUE DO PERÍODO":"PERIOD HIGHLIGHT"),116,1210);
        if(storyData.highlight){
          ctx.fillStyle="#f4f7fb";ctx.font="800 42px system-ui";ctx.letterSpacing="-1px";
          const name=storyData.highlight.name.length>28?storyData.highlight.name.slice(0,27)+"…":storyData.highlight.name;
          ctx.fillText(name,116,1300);
          ctx.fillStyle="#9fb2c7";ctx.font="500 27px system-ui";ctx.letterSpacing="0px";
          ctx.fillText(storyData.highlight.before+"   →",116,1370);
          ctx.fillStyle="#73dfb0";ctx.font="800 36px system-ui";
          ctx.fillText(storyData.highlight.after,116,1430);
        }else{
          ctx.fillStyle="#f4f7fb";ctx.font="700 38px system-ui";ctx.letterSpacing="0px";
          ctx.fillText(storyData.pt?"Consistência também é evolução.":"Consistency is progress, too.",116,1335);
          ctx.fillStyle="#9fb2c7";ctx.font="500 26px system-ui";
          ctx.fillText(storyData.pt?"Cada treino conta. Continue!":"Every workout counts. Keep going!",116,1400);
        }
        ctx.fillStyle="#71869d";ctx.font="500 22px system-ui";ctx.letterSpacing="1px";
        ctx.fillText(storyData.pt?"DADOS REGISTRADOS NO HEVY":"LOGGED WITH HEVY",80,1810);
        ctx.fillStyle="#8dbaff";ctx.font="700 26px system-ui";ctx.textAlign="right";
        ctx.fillText("COACHLINK",1000,1810);ctx.textAlign="left";
        return await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      };
      generateStory?.addEventListener("click",async()=>{
        generateStory.disabled=true;
        generateStory.textContent=storyData.pt?"Gerando imagem…":"Generating image…";
        try{
          storyBlob=await drawStory();
          if(!storyBlob)throw new Error("Image export failed");
          storyPreview.src=URL.createObjectURL(storyBlob);
          storyResult.hidden=false;
          generateStory.textContent=storyData.pt?"Gerar novamente":"Generate again";
        }catch(_){
          storyStatus.textContent=storyData.pt?"Não foi possível gerar a imagem neste dispositivo.":"Could not generate the image on this device.";
          generateStory.textContent=storyData.pt?"Tentar novamente":"Try again";
        }finally{generateStory.disabled=false;}
      });
      const downloadStory=()=>{
        if(!storyBlob)return;
        const url=URL.createObjectURL(storyBlob),a=document.createElement("a");
        a.href=url;a.download="coachlink-treino-stories.png";a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1500);
      };
      document.getElementById("download-story")?.addEventListener("click",downloadStory);
      document.getElementById("share-story")?.addEventListener("click",async()=>{
        if(!storyBlob)return;
        try{
          const file=new File([storyBlob],"coachlink-treino-stories.png",{type:"image/png"});
          if(navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file],title:"CoachLink training"});
          else{downloadStory();storyStatus.textContent=storyData.pt?"Compartilhamento direto indisponível; imagem baixada.":"Direct sharing unavailable; image downloaded.";}
        }catch(error){
          if(error.name!=="AbortError"){downloadStory();storyStatus.textContent=storyData.pt?"Não foi possível compartilhar; imagem baixada.":"Could not share; image downloaded.";}
        }
      });
    </script>`;
}
