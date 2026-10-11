import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildPostmatchValidation } from "../lib/postmatch-persistence.mjs";
import { selectSavedPostmatchValidation } from "../../src/lib/postmatch-validation.ts";
import { PostmatchValidation } from "../../src/components/PostmatchValidation.tsx";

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
  assert.deepEqual(record.prematch, fixture.record.prematch);
});

test("legacy or malformed validation remains hidden", () => {
  const record = saved();
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [{ ...record, validacion: true }]), null);
  delete record.validacion.models["simulation-v1.2"];
  assert.equal(selectSavedPostmatchValidation(99, "FINISHED", [record]), null);
});
