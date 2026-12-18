const normalizeHeader = (value) => String(value ?? "")
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function splitTableLine(line, delimiter) {
  let cells = [], cell = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (delimiter === "|" && ch === "\\") { cell += line[++i] || ""; continue; }
    if (ch === '"') { if (quoted && line[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
    else if (ch === delimiter && !quoted) cells.push(cell.trim().replace(/^\\*\\*(.*)\\*\\*$/,"$1").replace(/^\\*(.*)\\*$/,"$1").replace(/^\x60(.*)\x60$/,"$1"));
    else cell += ch;
  }
  cells.push(cell.trim());
  if (delimiter === "|") {
    if (cells[0] === "") cells.shift();
    if (cells.at(-1) === "") cells.pop();
  }
  return cells;
}

function parseDelimited(text, delimiter) {
  const rows = []; let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') { if (quoted && text[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
    else if (ch === delimiter && !quoted) { row.push(cell); cell = ""; }
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some(v => v.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell); if (row.some(v => v.trim())) rows.push(row);
  return rows;
}

const ALIASES = {
  exercise: ["exercicio", "exercise", "nome do exercicio", "nome", "movimento"],
  sets: ["series", "serie", "sets"], reps: ["repeticoes", "repeticao", "reps"],
  prescription: ["prescricao", "series repeticoes", "sets reps"],
  rest: ["descanso", "intervalo", "rest"], notes: ["observacao", "observacoes", "notas", "notes"],
};

function weekNumber(header) {
  const m = normalizeHeader(header).match(/^(?:semana|week)\s*(\d+)$/);
  return m ? Number(m[1]) : null;
}

export function parseWorkoutTable(input) {
  const text = String(input ?? "").replace(/^\uFEFF/, "").trim();
  if (!text) throw new Error("Cole uma tabela com cabeçalho e pelo menos um exercício.");
  const lines = text.split(/\r?\n/).map(v => v.trim()).filter(Boolean);
  const pipeRows = lines.filter(v => v.includes("|") && !/^\|?\s*:?-{3,}/.test(v));
  let rows;
  if (pipeRows.length >= 2) {
    rows = pipeRows.map(line => splitTableLine(line, "|"));
    const headerLineIndex = lines.findIndex(v => v.includes("|"));
    const next = lines[headerLineIndex + 1] || "";
    if (/^\|?\s*:?-{3,}/.test(next)) { /* markdown separator intentionally skipped */ }
  } else {
    const delimiter = (lines[0].match(/;/g)||[]).length > (lines[0].match(/,/g)||[]).length ? ";" : ",";
    rows = parseDelimited(text, delimiter);
  }
  if (rows.length < 2) throw new Error("Não encontrei linhas de exercícios na tabela.");
  const headers = rows[0].map(normalizeHeader);
  const exerciseCol = headers.findIndex(h => ALIASES.exercise.includes(h));
  if (exerciseCol < 0) throw new Error("Não identifiquei a coluna Exercício.");
  const weeks = headers.map((h, i) => ({ week: weekNumber(h), col: i })).filter(x => x.week !== null);
  const rowsOut = rows.slice(1).map(row => ({
    exercise: String(row[exerciseCol] ?? "").trim(),
    prescriptions: Object.fromEntries(weeks.map(w => [w.week, String(row[w.col] ?? "").trim()])),
  })).filter(r => r.exercise && Object.values(r.prescriptions).some(Boolean));
  if (!rowsOut.length) throw new Error("Não encontrei exercícios com prescrições preenchidas.");
  if (!weeks.length) {
    const setsCol = headers.findIndex(h => ALIASES.sets.includes(h));
    const repsCol = headers.findIndex(h => ALIASES.reps.includes(h));
    const presCol = headers.findIndex(h => ALIASES.prescription.includes(h));
    const restCol = headers.findIndex(h => ALIASES.rest.includes(h));
    const notesCol = headers.findIndex(h => ALIASES.notes.includes(h));
    if (setsCol < 0 && presCol < 0) throw new Error("Não encontrei colunas Semana 1, Semana 2... nem Séries/Prescrição.");
    return { weeks: [], rows: rowsOut.map((r, i) => ({...r, simple: true, sets: rows[i+1]?.[setsCol], reps: rows[i+1]?.[repsCol], prescription: rows[i+1]?.[presCol], rest: rows[i+1]?.[restCol], notes: rows[i+1]?.[notesCol]})) };
  }
  return { weeks: weeks.map(w => w.week), rows: rowsOut };
}

export function spreadsheetToCoachText(input, filename = "treino.csv", selectedWeek = 1) {
  const extension = filename.toLowerCase().split(".").pop();
  if (!["csv", "tsv", "txt"].includes(extension)) throw new Error("Por enquanto, use texto copiado ou CSV/TSV.");
  const text = String(input ?? "").replace(/^\uFEFF/, "").trim();
  if (!text) throw new Error("A tabela está vazia.");
  if (text.includes("|") && /(?:Semana|Week)\s*\d+/i.test(text)) {
    const table = parseWorkoutTable(text);
    if (!table.weeks.includes(Number(selectedWeek))) throw new Error("A semana selecionada não existe nessa tabela.");
    const lines = table.rows.map(row => {
      const prescription = row.prescriptions[Number(selectedWeek)];
      return prescription ? `${row.exercise} ${prescription}` : "";
    }).filter(Boolean);
    if (!lines.length) throw new Error(`Não encontrei exercícios para a Semana ${selectedWeek}.`);
    return lines.join("\n");
  }
  const delimiter = extension === "tsv" ? "\t" : ((text.split(/\r?\n/,1)[0].match(/;/g)||[]).length > (text.split(/\r?\n/,1)[0].match(/,/g)||[]).length ? ";" : ",");
  const rows = parseDelimited(text, delimiter);
  if (rows.length < 2) throw new Error("Não encontrei linhas de dados.");
  const headers = rows[0].map(normalizeHeader);
  const exerciseCol = headers.findIndex(h => ALIASES.exercise.includes(h));
  const setsCol = headers.findIndex(h => ALIASES.sets.includes(h));
  const repsCol = headers.findIndex(h => ALIASES.reps.includes(h));
  const presCol = headers.findIndex(h => ALIASES.prescription.includes(h));
  const restCol = headers.findIndex(h => ALIASES.rest.includes(h));
  const notesCol = headers.findIndex(h => ALIASES.notes.includes(h));
  const weekCols = headers.map((h,i)=>({week:weekNumber(h),col:i})).filter(x=>x.week!==null);
  if (exerciseCol < 0) throw new Error("Não identifiquei a coluna Exercício.");
  const lines = [];
  for (const row of rows.slice(1)) {
    const exercise = String(row[exerciseCol] ?? "").trim(); if (!exercise) continue;
    let prescription = weekCols.length ? String(row[weekCols.find(w=>w.week===Number(selectedWeek))?.col] ?? "").trim() : String(row[presCol] ?? "").trim();
    if (!prescription && setsCol >= 0 && repsCol >= 0) prescription = `${row[setsCol]}x${row[repsCol]}`;
    if (!prescription) continue;
    const rest = restCol >= 0 ? String(row[restCol] ?? "").trim() : "";
    const notes = notesCol >= 0 ? String(row[notesCol] ?? "").trim() : "";
    lines.push(`${exercise} ${prescription}${rest ? ` descanso ${rest}` : ""}${notes ? ` — ${notes}` : ""}`);
  }
  if (!lines.length) throw new Error(`Não encontrei prescrições preenchidas para a Semana ${selectedWeek}.`);
  return lines.join("\n");
}
