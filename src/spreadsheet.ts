// @ts-nocheck — plain JS module; types added incrementally.
const MESSAGES = {
  en: {emptyTable:"Paste a table with a header and at least one exercise.",noRows:"No exercise rows found in the table.",noExerciseCol:"Could not identify the Exercise column.",noPrescriptions:"No exercises with filled prescriptions found.",noWeekOrSets:"Could not find Week 1, Week 2... columns or Sets/Prescription columns.",badExtension:"For now, use copied text or CSV/TSV.",empty:"The table is empty.",weekMissing:"The selected week does not exist in this table.",noWeekExercises:w=>`No exercises found for Week ${w}.`,noDataRows:"No data rows found.",noWeekPrescriptions:w=>`No filled prescriptions found for Week ${w}.`},
  pt: {emptyTable:"Cole uma tabela com cabeçalho e pelo menos um exercício.",noRows:"Não encontrei linhas de exercícios na tabela.",noExerciseCol:"Não identifiquei a coluna Exercício.",noPrescriptions:"Não encontrei exercícios com prescrições preenchidas.",noWeekOrSets:"Não encontrei colunas Semana 1, Semana 2... nem Séries/Prescrição.",badExtension:"Por enquanto, use texto copiado ou CSV/TSV.",empty:"A tabela está vazia.",weekMissing:"A semana selecionada não existe nessa tabela.",noWeekExercises:w=>`Não encontrei exercícios para a Semana ${w}.`,noDataRows:"Não encontrei linhas de dados.",noWeekPrescriptions:w=>`Não encontrei prescrições preenchidas para a Semana ${w}.`},
};
const msgs = lang => MESSAGES[lang] || MESSAGES.en;
const normalizeHeader = (value) => String(value ?? "")
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function splitTableLine(line, delimiter) {
  let cells = [], cell = "", quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (delimiter === "|" && ch === "\\") { cell += line[++i] || ""; continue; }
    if (ch === '"') { if (quoted && line[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
    else if (ch === delimiter && !quoted) { cells.push(cell.trim().replace(/^\\*\\*(.*)\\*\\*$/,"$1").replace(/^\\*(.*)\\*$/,"$1").replace(/^\x60(.*)\x60$/,"$1")); cell = ""; }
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

export function parseWorkoutTable(input, lang = "en") {
  const m = msgs(lang);
  const text = String(input ?? "").replace(/^\uFEFF/, "").trim();
  if (!text) throw new Error(m.emptyTable);
  const lines = text.split(/\r?\n/).map(v => v.trim()).filter(Boolean);
  const pipeRows = lines.filter(v => v.includes("|") && !/^\|?\s*:?-+/.test(v));
  let rows;
  if (pipeRows.length >= 2) {
    rows = pipeRows.map(line => splitTableLine(line, "|"));
    const headerLineIndex = lines.findIndex(v => v.includes("|"));
    const next = lines[headerLineIndex + 1] || "";
    if (/^\|?\s*:?-+/.test(next)) { /* markdown separator intentionally skipped */ }
  } else {
    const delimiter = (lines[0].match(/;/g)||[]).length > (lines[0].match(/,/g)||[]).length ? ";" : ",";
    rows = parseDelimited(text, delimiter);
  }
  if (rows.length < 2) throw new Error(m.noRows);
  const headers = rows[0].map(normalizeHeader);
  const exerciseCol = headers.findIndex(h => ALIASES.exercise.includes(h));
  if (exerciseCol < 0) throw new Error(m.noExerciseCol);
  const weeks = headers.map((h, i) => ({ week: weekNumber(h), col: i })).filter(x => x.week !== null);
  const rowsOut = rows.slice(1).map(row => ({
    exercise: String(row[exerciseCol] ?? "").trim(),
    prescriptions: Object.fromEntries(weeks.map(w => [w.week, String(row[w.col] ?? "").trim()])),
    source: row,
  })).filter(r => r.exercise && (!weeks.length || Object.values(r.prescriptions).some(Boolean)));
  if (!rowsOut.length) throw new Error(m.noPrescriptions);
  if (!weeks.length) {
    const setsCol = headers.findIndex(h => ALIASES.sets.includes(h));
    const repsCol = headers.findIndex(h => ALIASES.reps.includes(h));
    const presCol = headers.findIndex(h => ALIASES.prescription.includes(h));
    const restCol = headers.findIndex(h => ALIASES.rest.includes(h));
    const notesCol = headers.findIndex(h => ALIASES.notes.includes(h));
    if (setsCol < 0 && presCol < 0) throw new Error(m.noWeekOrSets);
    return { weeks: [], rows: rowsOut.map(r => ({...r, simple: true, sets: r.source[setsCol], reps: r.source[repsCol], prescription: r.source[presCol], rest: r.source[restCol], notes: r.source[notesCol]})) };
  }
  return { weeks: weeks.map(w => w.week), rows: rowsOut };
}

export function spreadsheetToCoachText(input, filename = "treino.csv", selectedWeek = 1, lang = "en") {
  const m = msgs(lang);
  const extension = filename.toLowerCase().split(".").pop();
  if (!["csv", "tsv", "txt"].includes(extension)) throw new Error(m.badExtension);
  const text = String(input ?? "").replace(/^\uFEFF/, "").trim();
  if (!text) throw new Error(m.empty);
  if (text.includes("|") && /(?:Semana|Week)\s*\d+/i.test(text)) {
    const table = parseWorkoutTable(text, lang);
    if (!table.weeks.includes(Number(selectedWeek))) throw new Error(m.weekMissing);
    const lines = table.rows.map(row => {
      const prescription = row.prescriptions[Number(selectedWeek)];
      return prescription ? `${row.exercise} ${prescription}` : "";
    }).filter(Boolean);
    if (!lines.length) throw new Error(m.noWeekExercises(selectedWeek));
    return lines.join("\n");
  }
  const delimiter = extension === "tsv" ? "\t" : ((text.split(/\r?\n/,1)[0].match(/;/g)||[]).length > (text.split(/\r?\n/,1)[0].match(/,/g)||[]).length ? ";" : ",");
  const rows = parseDelimited(text, delimiter);
  if (rows.length < 2) throw new Error(m.noDataRows);
  const headers = rows[0].map(normalizeHeader);
  const exerciseCol = headers.findIndex(h => ALIASES.exercise.includes(h));
  const setsCol = headers.findIndex(h => ALIASES.sets.includes(h));
  const repsCol = headers.findIndex(h => ALIASES.reps.includes(h));
  const presCol = headers.findIndex(h => ALIASES.prescription.includes(h));
  const restCol = headers.findIndex(h => ALIASES.rest.includes(h));
  const notesCol = headers.findIndex(h => ALIASES.notes.includes(h));
  const weekCols = headers.map((h,i)=>({week:weekNumber(h),col:i})).filter(x=>x.week!==null);
  if (exerciseCol < 0) throw new Error(m.noExerciseCol);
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
  if (!lines.length) throw new Error(m.noWeekPrescriptions(selectedWeek));
  return lines.join("\n");
}
