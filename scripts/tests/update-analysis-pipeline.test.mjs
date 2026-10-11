import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import test from "node:test";

const source = readFileSync(new URL("../update-analysis-pipeline.mjs", import.meta.url), "utf8")
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*"[^"]+";/g, "");

function pipeline(mode, { failStep, incomplete = false } = {}) {
  const calls = []; const logs = [];
  const process = { argv: ["node", "pipeline", mode], execPath: "node", cwd: () => ".", env: {},
    stdout: { write: value => logs.push(value) }, stderr: { write: value => logs.push(value) } };
  vm.runInNewContext(source, {
    process,
    console: { log: value => logs.push(value ?? ""), error: value => logs.push(value ?? "") },
    spawnSync(_executable, args) {
      calls.push(Array.from(args));
      return { status: calls.length === failStep ? 1 : 0, stdout: incomplete && calls.length === 5 ? "Snapshots incompletos: 1" : "", stderr: "" };
    },
  });
  return { calls, logs: logs.join("\n"), exitCode: process.exitCode ?? 0 };
}

test("WRITE pipeline appends step 5 --all --write after prematch snapshots", () => {
  const result = pipeline("--write");
  assert.equal(result.calls.length, 5);
  assert.ok(result.calls[3].includes("scripts/save-analysis-snapshot.mjs"));
  assert.deepEqual(result.calls[4], ["scripts/save-postmatch-validation.mjs", "--all", "--write"]);
  assert.match(result.logs, /PASO 5.*POST-MATCH VALIDATION/);
  assert.equal(result.exitCode, 0);
});

test("PREVIEW pipeline enumerates step 5 without --write anywhere", () => {
  const result = pipeline("--preview");
  assert.equal(result.calls.length, 5);
  assert.deepEqual(result.calls[4], ["scripts/save-postmatch-validation.mjs", "--all", "--preview"]);
  assert.ok(result.calls.every(args => !args.includes("--write")));
  assert.ok(result.calls[0].includes("--preview"));
  assert.ok(result.calls[3].includes("--preview"));
  assert.equal(result.exitCode, 0);
});

test("incomplete snapshots are warnings, not a fatal pipeline exit", () => {
  const result = pipeline("--write", { incomplete: true });
  assert.equal(result.exitCode, 0);
  assert.match(result.logs, /PASO 5 COMPLETADO CON PENDIENTES/);
});

test("a fatal postmatch validation error fails the pipeline", () => {
  assert.equal(pipeline("--write", { failStep: 5 }).exitCode, 1);
});

test("an earlier fatal step prevents postmatch execution", () => {
  const result = pipeline("--write", { failStep: 4 });
  assert.equal(result.calls.length, 4);
  assert.equal(result.exitCode, 1);
});
