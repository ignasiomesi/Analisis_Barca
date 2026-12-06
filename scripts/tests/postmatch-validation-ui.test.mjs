import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildPostmatchValidation } from "../lib/postmatch-persistence.mjs";
import { selectSavedPostmatchValidation } from "../../src/lib/postmatch-validation.ts";
import { PostmatchValidation } from "../../src/components/PostmatchValidation.tsx";
import { MatchCard } from "../../src/components/MatchCard.tsx";
import { getPostmatchValidationHref } from "../../src/lib/postmatch-links.ts";

const fixture = JSON.parse(readFileSync(new URL("./fixtures/postmatch-barcelona-getafe-99.json", import.meta.url), "utf8"));
function saved() {
  return { ...structuredClone(fixture.record), ...buildPostmatchValidation(fixture.record, fixture.match, "2026-10-11T23:00:00Z") };
}

test("visual section is unavailable without a finished match, snapshot and saved validation", () => {
  assert.equal(selectSavedPostmatchValidation(99, "SCHEDULED", [saved()]), null);
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [fixture.record]), null);
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [{ ...saved(), prematch: null }]), null);
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [{ ...saved(), resultado_real: null }]), null);
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [{ ...saved(), validado_at: null }]), null);
  assert.equal(selectSavedPostmatchValidation(10, "FINISHED", [saved()]), null);
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [{ ...saved(), snapshot_at: "2026-10-11T23:00:00Z" }]), null);
  const badDate = saved(); badDate.validacion.evaluatedAt = "invalid";
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [badDate]), null);
});

test("table renders stored four-model validation, unavailable probabilities and goal errors", () => {
  const record = saved();
  const validation = selectSavedPostmatchValidation(99, "FINISHED", [record]);
  assert.ok(validation);
  const html = renderToStaticMarkup(React.createElement(PostmatchValidation, { validation, homeName: "Barcelona", awayName: "Getafe" }));
  assert.match(html, /Validación postpartido/);
  assert.match(html, /Barcelona vs Getafe/);
  assert.match(html, /simulation-v1.2/);
  assert.match(html, /dixon-coles-v1/);
  assert.match(html, /recency-poisson-v1/);
  assert.match(html, /historical-bootstrap-v1/);
  assert.match(html, /71,96/);
  assert.match(html, /9,34/);
  assert.match(html, /0,57/);
  assert.match(html, /N\/D/);
  assert.match(html, /Acertado/);
  assert.match(html, /Fallado/);
  assert.match(html, /2-0 \/ 2-1/);
  assert.match(html, /id="postmatch-validation"/);
  for (const heading of [
    "Resultado pronosticado (1X2)",
    "¿Acertó el resultado?",
    "Marcador pronosticado",
    "¿Acertó el marcador exacto?",
    "Resultado real",
    "Marcador real",
    "Probabilidad del resultado real",
    "Probabilidad del marcador real",
    "Goles esperados — Barcelona \/ Getafe",
    "Error absoluto de goles — Barcelona \/ Getafe",
    "Córners pronosticados — Barcelona \/ Getafe",
    "Amarillas pronosticadas — Barcelona \/ Getafe",
  ]) assert.ok(html.includes(heading), `missing heading: ${heading}`);
  assert.match(html, /N\/D/); // historical match 99 has no new prediction/stat fields in its frozen record
  assert.deepEqual(record.prematch, fixture.record.prematch);
});

test("historical validation keeps real corners separate from missing corner predictions", () => {
  const record = saved();
  const validation = selectSavedPostmatchValidation(99, "FINISHED", [record]);
  assert.ok(validation);
  const html = renderToStaticMarkup(React.createElement(PostmatchValidation, {
    validation,
    homeName: "Barcelona",
    awayName: "Getafe",
    actualStatistics: {
      corners: { home: 9, away: 2 },
      yellowCards: { home: 2, away: 4 },
    },
  }));
  assert.match(html, /9 \/ 2/);
  assert.match(html, /C.rners reales . Barcelona \/ Getafe/);
  assert.match(html, /Error absoluto de c.rners . Barcelona \/ Getafe/);
  assert.match(html, /N\/D \/ N\/D/); // prediction and absolute error remain unavailable
  assert.match(html, /Amarillas reales . Barcelona \/ Getafe/);
  assert.match(html, /2 \/ 4/);
  assert.deepEqual(record.prematch, fixture.record.prematch);
});

test("MatchCard links directly to the postmatch comparison anchor", () => {
  const html = renderToStaticMarkup(React.createElement(MatchCard, {
    match: {
      id: "99", season: "2026", competition: "LaLiga", round: "", date: "2026-10-10",
      homeTeam: { name: "Barcelona", score: 3 }, awayTeam: { name: "Getafe", score: 0 },
      scoreLabel: "3-0", goals: [], source: "mock",
    },
  }));
  assert.match(html, /Comparar predicciones/);
  assert.match(html, /href="\/partidos\/99#postmatch-validation"/);
});

test("postmatch headers and model names expose accessible explanations", () => {
  const record = saved();
  const validation = selectSavedPostmatchValidation(99, "FINISHED", [record]);
  assert.ok(validation);
  const html = renderToStaticMarkup(React.createElement(PostmatchValidation, { validation, homeName: "Barcelona", awayName: "Getafe" }));
  for (const explanation of [
    "1 significa victoria local, X empate y 2 victoria visitante.",
    "Indica si el modelo acertó quién ganó o si hubo empate.",
    "Marcador con mayor probabilidad según el modelo.",
    "Indica si el marcador pronosticado coincidió exactamente con el resultado.",
    "Probabilidad que el modelo había asignado al resultado que finalmente ocurrió.",
    "Probabilidad que el modelo había asignado al marcador exacto final.",
    "Promedio de goles que el modelo esperaba para cada equipo.",
    "Distancia entre el valor pronosticado y el valor real.",
    "Cantidad de córners registrados oficialmente en el partido.",
    "Cantidad de tarjetas amarillas registradas oficialmente en el partido.",
    "Combina estadísticas y datos tácticos.",
    "Modelo estadístico especializado en resultados y marcadores de pocos goles.",
    "Da más peso a los partidos recientes.",
    "Reutiliza patrones observados en partidos históricos.",
  ]) assert.ok(html.includes(explanation), `missing tooltip: ${explanation}`);
  assert.match(html, /role="tooltip"/);
  assert.match(html, /aria-describedby="postmatch-column-tooltip-/);
  assert.match(html, /aria-describedby="postmatch-model-tooltip-/);
});

test("the main dashboard builds the comparison link from the last finished match ID", () => {
  assert.equal(getPostmatchValidationHref(99), "/partidos/99#postmatch-validation");
  assert.equal(getPostmatchValidationHref(null), null);
});

test("legacy or malformed validation remains hidden", () => {
  const record = saved();
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [{ ...record, validacion: true }]), null);
  delete record.validacion.models["simulation-v1.2"];
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [record]), null);
});
