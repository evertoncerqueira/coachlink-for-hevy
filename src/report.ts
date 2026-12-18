const kg = n => Number.isFinite(n) ? n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "0";
const dateBR = value => new Date(value).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

export function buildWorkoutReport(workouts, days, now = new Date()) {
  const end = now.getTime(), start = end - days * 86400000, previousStart = start - days * 86400000;
  const current = workouts.filter(w => { const t = Date.parse(w.start_time); return t >= start && t <= end; });
  const previous = workouts.filter(w => { const t = Date.parse(w.start_time); return t >= previousStart && t < start; });
  const aggregate = list => {
    let totalSets = 0, volume = 0;
    const exercises = new Map();
    for (const workout of list) for (const ex of workout.exercises || []) {
      const name = ex.title || "Exercício";
      const item = exercises.get(name) || { sets: 0, volume: 0, maxWeight: 0, reps: 0, sessions: 0 };
      let touched = false;
      for (const set of ex.sets || []) {
        if (set.type === "warmup") continue;
        const weight = Number(set.weight_kg) || 0, reps = Number(set.reps) || 0;
        item.sets++; totalSets++; item.reps += reps;
        item.volume += weight * reps; volume += weight * reps;
        item.maxWeight = Math.max(item.maxWeight, weight); touched = true;
      }
      if (touched) item.sessions++;
      exercises.set(name, item);
    }
    return { sessions: list.length, sets: totalSets, volume, exercises };
  };
  const cur = aggregate(current), prev = aggregate(previous);
  const sorted = current.slice().sort((a,b)=>Date.parse(b.start_time)-Date.parse(a.start_time));
  const lines = [
    `RELATÓRIO DE TREINO — ÚLTIMOS ${days} DIAS`,
    `Período: ${dateBR(new Date(start).toISOString())} a ${dateBR(now.toISOString())}`,
    "",
    "RESUMO",
    `• Treinos realizados: ${cur.sessions} (período anterior: ${prev.sessions})`,
    `• Séries válidas: ${cur.sets}`,
    `• Volume estimado: ${kg(cur.volume)} kg (soma de carga × repetições)`,
    `• Comparação de volume: ${prev.volume ? `${cur.volume >= prev.volume ? "+" : ""}${kg(((cur.volume-prev.volume)/prev.volume)*100)}% vs. período anterior` : "sem base anterior suficiente"}`,
    "",
    "EVOLUÇÃO POR EXERCÍCIO"
  ];
  const entries = [...cur.exercises.entries()].sort((a,b)=>b[1].volume-a[1].volume);
  if (!entries.length) lines.push("• Nenhum exercício registrado no período.");
  for (const [name, v] of entries) lines.push(`• ${name}: ${v.sessions} sessões, ${v.sets} séries, ${v.reps} reps, maior carga ${kg(v.maxWeight)} kg, volume ${kg(v.volume)} kg`);
  lines.push("", "TREINOS REGISTRADOS");
  for (const w of sorted) lines.push(`• ${dateBR(w.start_time)} — ${w.title || "Treino"}${w.end_time ? ` (${Math.max(0,Math.round((Date.parse(w.end_time)-Date.parse(w.start_time))/60000))} min)` : ""}`);
  lines.push("", "Relatório gerado pelo CoachLink a partir dos registros do Hevy.");
  return { text: lines.join("\\n"), summary: { sessions: cur.sessions, sets: cur.sets, volume: cur.volume, exercises: entries.length } };
}
