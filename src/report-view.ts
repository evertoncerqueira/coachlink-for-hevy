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
  return `
    <section class="hero"><span class="eyebrow">${esc(t(lang, "report_eyebrow"))}</span><h2>${esc(t(lang, "report_title"))}</h2><p>${esc(t(lang, "report_intro"))}</p></section>
    <div class="section-head"><h3>${esc(t(lang, "period"))}</h3><span class="section-note">${esc(t(lang, "hevy_history"))}</span></div>
    <div class="periods"><a class="${days === 7 ? "active" : ""}" href="/report?days=7">${esc(t(lang, "days7"))}</a><a class="${days === 15 ? "active" : ""}" href="/report?days=15">${esc(t(lang, "days15"))}</a><a class="${days === 30 ? "active" : ""}" href="/report?days=30">${esc(t(lang, "days30"))}</a></div>
    <div class="report-summary-grid">
      <div class="report-stat"><span>${esc(t(lang, "sessions"))}</span><strong>${s.sessions}</strong><small>${pt ? `${s.previousSessions} no período anterior` : `${s.previousSessions} in previous period`}</small></div>
      <div class="report-stat"><span>${esc(t(lang, "sets"))}</span><strong>${s.sets}</strong><small>${s.exercises} ${pt ? "exercícios" : "exercises"}</small></div>
      <div class="report-stat"><span>${pt ? "Tempo total" : "Total time"}</span><strong>${duration}</strong><small>${s.averageDurationMinutes ? `${s.averageDurationMinutes} min ${pt ? "por treino" : "per workout"}` : "—"}</small></div>
      <div class="report-stat"><span>${pt ? "Volume estimado" : "Estimated volume"}</span><strong>${n(s.volume)} <em>kg</em></strong><small>${esc(volumeDelta)}</small></div>
    </div>
    <section class="report-section"><div class="section-head"><h3>${pt ? "Evolução dos exercícios" : "Exercise progress"}</h3><span class="section-note">${pt ? "Última exposição × anterior" : "Latest exposure × previous"}</span></div>
      <p class="small">${pt ? "Comparação da melhor série registrada em cada exposição. Equipamentos e exercícios diferentes não são comparados entre si." : "Comparison of the best logged set in each exposure. Different exercises and equipment are never compared."}</p>
      <div class="exercise-list">${exerciseCards}</div>
    </section>
    <section class="report-section"><div class="section-head"><h3>${pt ? "Treinos realizados" : "Completed workouts"}</h3><span class="section-note">${report.workouts.length}</span></div><div class="workout-list">${workoutRows || `<p class="empty-state">${pt ? "Nenhum treino neste período." : "No workouts in this period."}</p>`}</div></section>
    <section class="share-panel"><div><span class="eyebrow">${pt ? "PRONTO PARA COMPARTILHAR" : "READY TO SHARE"}</span><h3>${pt ? "Resumo para o treinador" : "Coach-ready summary"}</h3><p class="small">${pt ? "Texto compacto, organizado para copiar e enviar pelo WhatsApp." : "A compact, readable summary to copy and send via WhatsApp."}</p></div>
      <textarea id="report-text" rows="12" readonly aria-label="${pt ? "Resumo do relatório" : "Report summary"}">${esc(report.text)}</textarea>
      <div class="action-row"><button type="button" id="copy-report" data-copied="${copiedLabel}" data-failed="${copyFail}">${copyLabel}</button><a class="btn secondary" href="/">${esc(t(lang, "home"))}</a></div>
    </section>
    <script>
      document.getElementById("copy-report")?.addEventListener("click", async function () {
        const field = document.getElementById("report-text");
        try {
          if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(field.value);
          else { field.focus(); field.select(); if (!document.execCommand("copy")) throw new Error("copy failed"); }
          this.textContent = this.dataset.copied;
        } catch (_) { field.focus(); field.select(); this.textContent = this.dataset.failed; }
      });
    </script>`;
}
