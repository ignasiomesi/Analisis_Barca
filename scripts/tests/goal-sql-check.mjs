// Optional SQL integration check: node scripts/tests/goal-sql-check.mjs <path-to-pglite-dist-index.js>
// Uses only synthetic data and an in-memory PostgreSQL. No credentials or remote writes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { STAT_COLUMNS } from '../lib/goal-api.mjs';

const { PGlite } = await import(pathToFileURL(process.argv[2]).href);
const pg = await PGlite.create();
try {
  await pg.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create table equipos(id bigserial primary key,nombre text not null,pais text,escudo_url text);
    create table competiciones(id bigserial primary key,nombre text not null,pais text,tipo text);
    create table temporadas(id bigserial primary key,nombre text not null,anio_inicio integer,anio_fin integer);
    create table fuentes_datos(id bigserial primary key,nombre text not null,base_url text);
    create table partidos(id bigserial primary key,temporada_id bigint references temporadas,competicion_id bigint references competiciones,
      equipo_local_id bigint references equipos,equipo_visitante_id bigint references equipos,fecha timestamptz not null,
      goles_local integer,goles_visitante integer,estado text,jornada text,fase text,estadio text,arbitro text,updated_at timestamptz default now());
    create table partido_fuentes(id bigserial primary key,partido_id bigint references partidos,fuente_id bigint references fuentes_datos,
      external_id text,last_synced_at timestamptz default now());
    create table eventos_partido(id bigserial primary key,partido_id bigint references partidos,fuente_id bigint references fuentes_datos,
      tipo text,minuto integer,minuto_extra integer,equipo_id bigint references equipos,jugador text,asistente text,detalle text);
    create table estadisticas_partido(id bigserial primary key,partido_id bigint references partidos,
      ${STAT_COLUMNS.filter(c => /^(corners|posesion|tiros_local|tiros_visitante|tiros_arco|faltas|offsides|amarillas|rojas)/u.test(c)).map(c => `${c} numeric`).join(',')},updated_at timestamptz default now());
    grant all on all tables in schema public to service_role;
    grant all on all sequences in schema public to service_role;
  `);
  const sql = fs.readFileSync('supabase/migrations/202609190001_goal_analysis.sql', 'utf8');
  await pg.exec(sql);
  await pg.exec(sql); // migration itself is repeatable
  const now = Date.now();
  const fixtures = Array.from({ length: 40 }, (_, i) => ({ external: `f${i}`,
    home: i < 20 ? 'Barcelona' : 'Sevilla', away: 'Other', competition: 'LaLiga',
    season: '2026/27', year: 2026, date: new Date(now - (i + 1) * 86400000).toISOString(),
    homeScore: 1, awayScore: 0, status: 'FINISHED', signature: 'FINISHED:1:0',
    events: [{ tipo: 'gol', minuto: 90, minuto_extra: 3, side: 'home', jugador: 'Player', asistente: null, detalle: null }],
    statistics: Object.fromEntries(STAT_COLUMNS.map(k => [k, k === 'corners_local' ? 0 : null])),
  }));
  fixtures.push({ external: 'next', home: 'Sevilla', away: 'Barcelona', competition: 'LaLiga', season: '2026/27',year: 2026,
    date: new Date(now + 86400000).toISOString(),homeScore: null,awayScore: null,status: 'SCHEDULED' });
  const payload = { fixtures, barcelona: fixtures.slice(0,20).map(f => f.external), rival: fixtures.slice(20,40).map(f => f.external),
    next: 'next',barcaName: 'Barcelona',rivalName: 'Sevilla' };
  // Seed one historical API-Football match matching the first fixture (different kickoff time).
  await pg.exec(`insert into equipos(nombre) values('Barcelona'),('Other');
    insert into competiciones(nombre) values('LaLiga');
    insert into temporadas(nombre,anio_inicio,anio_fin) values('2026/27',2026,2027);
    insert into fuentes_datos(nombre) values('API-Football');`);
  await pg.query(`insert into partidos(temporada_id,competicion_id,equipo_local_id,equipo_visitante_id,fecha) values(1,1,1,2,$1)`,[fixtures[0].date]);
  await pg.exec(`insert into partido_fuentes(partido_id,fuente_id,external_id) values(1,1,'api-football-existing'); set role service_role;`);
  const run = async p => (await pg.query('select import_goal_window($1::jsonb) as result',[JSON.stringify(p)])).rows[0].result;
  const first = await run(payload);
  assert.equal(first.inserted,40); assert.equal(first.reused,1); assert.equal(first.fixtures.f0,1);
  const snapshot = async () => (await pg.query(`select
    (select count(*) from partidos) as matches,(select count(*) from partido_fuentes) as sources,
    (select count(*) from eventos_partido) as events,(select count(*) from estadisticas_partido) as stats,
    (select count(*) from analisis_partidos) as memberships`)).rows[0];
  const before = await snapshot();
  const second = await run(payload);
  assert.equal(second.inserted,0); assert.equal(second.reused,41);
  assert.deepEqual(await snapshot(),before);
  const cached = structuredClone(payload);
  cached.fixtures.forEach(f => { delete f.events; delete f.statistics; });
  assert.equal((await run(cached)).inserted,0);
  assert.deepEqual(await snapshot(),before);
  const stats = (await pg.query('select corners_local,rojas_local from estadisticas_partido where partido_id=1')).rows[0];
  assert.equal(Number(stats.corners_local),0); assert.equal(stats.rojas_local,null);
  const broken = structuredClone(payload); broken.rival[19]='missing';
  await assert.rejects(run(broken));
  assert.deepEqual(await snapshot(),before); // publication and event replacements rolled back
  await pg.exec('reset role; set role anon;');
  await assert.rejects(run(payload));
  console.log(JSON.stringify({ sqlMigration: 'OK', crossProviderReuse: true, repeatImport: true, cachedRepeat: true,
    rollback: true, anonymousWriteDenied: true, counts: before }));
} finally { await pg.close(); }
