import { test } from "node:test";
import assert from "node:assert/strict";
import { spreadsheetToCoachText } from "../src/spreadsheet.ts";

test("imports a semicolon-separated Portuguese workout CSV", () => {
  const csv = "Exercício;Séries;Repetições;Descanso\nSupino inclinado;3;8-12;60s\nTríceps corda;3;12;45s";
  const text = spreadsheetToCoachText(csv, "antifofista.csv");
  assert.match(text, /Supino inclinado 3x8-12 descanso 60s/);
  assert.match(text, /Tríceps corda 3x12 descanso 45s/);
});

test("supports quoted delimiters and notes", () => {
  const csv = 'Exercício,Séries,Repetições,Observações\n"Remada, unilateral",3,10,"controlar a descida"';
  const text = spreadsheetToCoachText(csv, "treino.csv");
  assert.match(text, /Remada, unilateral 3x10/);
  assert.match(text, /controlar a descida/);
});

test("imports copied markdown table and selects one week", () => {
  const table = [
    "| Exercício | Semana 1 | Semana 2 | Semana 3 |",
    "| :-- | --: | --: | --: |",
    "| Puxada Aberta | 3x5a9 | 3x3a7 | 4x5a9 |",
    "| Remada Curvada Pronada | 3x5a9 | 3x3a7 | 4x5a9 |",
  ].join("\n");
  const text = spreadsheetToCoachText(table, "treino.csv", 2);
  assert.match(text, /Puxada Aberta 3x3a7/);
  assert.match(text, /Remada Curvada Pronada 3x3a7/);
  assert.doesNotMatch(text, /3x5a9/);
});
