import { createClient } from '@supabase/supabase-js';

import { loadEnv } from './lib/goal-api.mjs';

import { analyzeSnapshot } from '../src/lib/statistics/core.ts';

import { readStatisticalSnapshot } from '../src/lib/statistics/read-snapshot.ts';

loadEnv();

if (
  !process.env.SUPABASE_URL ||
  !process.env.SUPABASE_SECRET_KEY
) {
  throw new Error('Falta configuración de Supabase');
}

const db = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  {
    auth: {
      persistSession: false,
    },
  }
);

function value(metric) {
  if (!metric || metric.value === null) {
    return 'N/D';
  }

  return metric.value;
}

function coverage(metric) {
  if (!metric) {
    return '';
  }

  return `${metric.sampleSize}/${metric.sampleSize === 0 ? 0 : Math.round(
    (metric.sampleSize / (metric.coveragePct / 100)) || 0
  )}`;
}

function printWindow(label, summary) {
  const m = summary.metrics;

  console.log(`\n${label}`);
  console.log('----------------------------------------');

  console.log(`PJ: ${value(m.played)}`);
  console.log(`V-E-D: ${value(m.wins)}-${value(m.draws)}-${value(m.losses)}`);

  console.log(`GF total: ${value(m.goalsFor)}`);
  console.log(`GC total: ${value(m.goalsAgainst)}`);

  console.log(`GF promedio: ${value(m.goalsForAverage)}`);
  console.log(`GC promedio: ${value(m.goalsAgainstAverage)}`);

  console.log(`Porterías a cero: ${value(m.cleanSheets)}`);
  console.log(`Partidos marcando: ${value(m.matchesScoring)}`);

  console.log(`Tiros promedio: ${value(m.shotsAverage)}`);
  console.log(`Tiros al arco: ${value(m.shotsOnTargetAverage)}`);

  console.log(`Córners: ${value(m.cornersAverage)}`);
  console.log(`Faltas: ${value(m.foulsAverage)}`);
  console.log(`Offsides: ${value(m.offsidesAverage)}`);

  console.log(`Amarillas: ${value(m.yellowCardsAverage)}`);
  console.log(`Rojas: ${value(m.redCardsAverage)}`);

  console.log(`Pases: ${value(m.passesAverage)}`);
  console.log(`Pases correctos: ${value(m.accuratePassesAverage)}`);
  console.log(`Precisión pases: ${value(m.passAccuracyPct)}%`);

  console.log(`Atajadas: ${value(m.savesAverage)}`);

  console.log(
    `Posesión: ${value(m.possessionAverage)}% ` +
    `(muestra ${m.possessionAverage.sampleSize}, ` +
    `cobertura ${m.possessionAverage.coveragePct}%)`
  );
}

function printTeam(title, analysis) {
  console.log('\n========================================');
  console.log(title);
  console.log('========================================');

  printWindow(
    'Últimos 5',
    analysis.overall.windows[5]
  );

  printWindow(
    'Últimos 10',
    analysis.overall.windows[10]
  );

  printWindow(
    'Últimos 20',
    analysis.overall.windows[20]
  );

  const venue =
    analysis.contextualVenue === 'home'
      ? 'LOCAL'
      : 'VISITANTE';

  printWindow(
    `Contexto ${venue} dentro de últimos 5`,
    analysis.contextual.windows[5]
  );

  printWindow(
    `Contexto ${venue} dentro de últimos 10`,
    analysis.contextual.windows[10]
  );

  printWindow(
    `Contexto ${venue} dentro de últimos 20`,
    analysis.contextual.windows[20]
  );
}

try {
  const snapshot =
    await readStatisticalSnapshot(db);

  const analysis =
    analyzeSnapshot(snapshot);

  console.log('\n========================================');
  console.log('PRÓXIMO PARTIDO');
  console.log('========================================');

  console.log(
    `${analysis.nextMatch.home.nombre} vs ${analysis.nextMatch.away.nombre}`
  );

  console.log(
    `Competición: ${analysis.nextMatch.competition.nombre}`
  );

  console.log(
    `Fecha: ${analysis.nextMatch.date}`
  );

  printTeam(
    'FC BARCELONA',
    analysis.barcelona
  );

  printTeam(
    analysis.rival.team.nombre.toUpperCase(),
    analysis.rival
  );

} catch (error) {
  console.error(
    error instanceof Error
      ? error.message
      : 'No se pudo ejecutar el motor'
  );

  process.exitCode = 1;
}