const normalizeHeader = (value) => String(value ?? "")
  .normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function detectDelimiter(text) {
  const first = text.split(/\\r?\\n/, 1)[0] || "";
  const candidates = [",", ";", "\\t"];
  return candidates.map((delimiter) => ({
    delimiter,
    count: first.split(delimiter).length - 1,
  })).sort((a, b) => b.count - a.count)[0].delimiter;
}

function parseDelimited(text, delimiter) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(cell); cell = "";
    } else if ((char === "\\n" || char === "\\r") && !quoted) {
      if (char === "\\r" && text[i + 1] === "\\n") i++;
      row.push(cell); cell = "";
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    } else cell += char;
  }
  row.push(cell);
  if (row.some((value) => value.trim())) rows.push(row);
  return rows;
}

const HEADER_ALIASES = {
  exercise: ["exercicio", "exercise", "nome do exercicio", "nome", "movimento"],
  sets: ["series", "serie", "sets", "n series", "quantidade de series"],
  reps: ["repeticoes", "repeticao", "reps", "repetitions", "faixa de repeticoes"],
  setsReps: ["series repeticoes", "series x repeticoes", "sets reps", "sets x reps", "prescricao"],
  rest: ["descanso", "intervalo", "rest", "rest time", "descanso segundos"],
  notes: ["observacao", "observacoes", "notas", "notes", "detalhes"],
  routine: ["treino", "divisao", "grupo", "rotina", "routine", "workout", "dia"],
};

function findColumn(headers, aliases) {
  return headers.findIndex((header) => aliases.includes(header));
}

export function spreadsheetToCoachText(input, filename = "treino.csv") {
  const extension = filename.toLowerCase().split(".").pop();
  if (!["csv", "tsv", "txt"].includes(extension)) {
    throw new Error("Por enquanto, envie CSV/TSV. No Excel ou Google Sheets, use Exportar/Salvar como CSV UTF-8. O suporte direto a XLSX depende de conhecermos o modelo exportado.");
  }
  const text = String(input ?? "").replace(/^\\uFEFF/, "").trim();
  if (!text) throw new Error("A planilha está vazia.");
  const delimiter = extension === "tsv" ? "\\t" : detectDelimiter(text);
  const rows = parseDelimited(text, delimiter);
  if (rows.length < 2) throw new Error("Não encontrei linhas de dados. A planilha precisa ter cabeçalho e pelo menos um exercício.");
  const headers = rows[0].map(normalizeHeader);
  const columns = Object.fromEntries(Object.entries(HEADER_ALIASES).map(([key, aliases]) => [key, findColumn(headers, aliases)]));
  if (columns.exercise < 0) throw new Error("Não identifiquei a coluna do exercício. Use um cabeçalho como Exercício, Nome ou Movimento.");
  if (columns.sets < 0 && columns.setsReps < 0) throw new Error("Não identifiquei séries/repetições. Use colunas Séries e Repetições, ou uma coluna Prescrição (ex.: 3x8-12).");

  const get = (row, index) => index >= 0 ? String(row[index] ?? "").trim() : "";
  const output = [];
  let activeRoutine = "";
  const routines = new Set();
  for (const row of rows.slice(1)) {
    const exercise = get(row, columns.exercise);
    if (!exercise) continue;
    const routine = get(row, columns.routine);
    if (routine) routines.add(routine);
    if (routines.size > 1) throw new Error("A planilha contém mais de uma divisão/treino. Importe uma divisão por vez para não misturar rotinas.");
    if (routine && routine !== activeRoutine) {
      activeRoutine = routine;
      output.push(routine);
    }
    let prescription = get(row, columns.setsReps);
    if (!prescription) {
      const sets = get(row, columns.sets);
      const reps = get(row, columns.reps);
      if (!sets || !reps) continue;
      prescription = `${sets}x${reps.replace(/^x/i, "")}`;
    } else if (!/\\d+\\s*(?:x|×)/i.test(prescription)) {
      const sets = get(row, columns.sets);
      if (sets) prescription = `${sets}x${prescription}`;
    }
    const rest = get(row, columns.rest);
    const notes = get(row, columns.notes);
    output.push(`${exercise} ${prescription}${rest ? ` descanso ${rest}` : ""}${notes ? ` — ${notes}` : ""}`);
  }
  const result = output.join("\\n");
  if (!result || !/\\d+\\s*(?:x|×)/i.test(result)) {
    throw new Error("Não encontrei exercícios com séries e repetições preenchidas. Confira as colunas da planilha.");
  }
  return result;
}
