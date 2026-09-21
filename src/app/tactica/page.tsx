import Link from "next/link";

import PlayersPanel from "@/components/tactics/PlayersPanel";

import {
  getLiveTacticalAnalysis,
} from "@/lib/tactics/live-matchup-analysis";

export const dynamic =
  "force-dynamic";

// =========================================================
// TEXTOS / FORMATOS
// =========================================================

function qualityLabel(
  quality: string
) {
  if (
    quality ===
    "sufficient"
  ) {
    return "Evidencia suficiente";
  }

  if (
    quality ===
    "limited"
  ) {
    return "Evidencia limitada";
  }

  return "Datos insuficientes";
}

function qualityClasses(
  quality: string
) {
  if (
    quality ===
    "sufficient"
  ) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (
    quality ===
    "limited"
  ) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-slate-200 bg-slate-100 text-slate-500";
}

function qualityWeight(
  quality: string
) {
  if (
    quality ===
    "sufficient"
  ) {
    return 0;
  }

  if (
    quality ===
    "limited"
  ) {
    return 1;
  }

  return 2;
}

function trendSymbol(
  direction: string
) {
  if (
    direction ===
    "up"
  ) {
    return "↑";
  }

  if (
    direction ===
    "down"
  ) {
    return "↓";
  }

  if (
    direction ===
    "stable"
  ) {
    return "→";
  }

  return "—";
}

function relationLabel(
  relation: string
) {
  const labels:
    Record<
      string,
      string
    > = {
      left_wide_vs_right_back:
        "Extremo izquierdo vs lateral derecho",

      right_wide_vs_left_back:
        "Extremo derecho vs lateral izquierdo",

      attacker_vs_centre_back:
        "Delantero vs central",

      attacking_midfield_vs_defensive_midfield:
        "Mediapunta vs mediocentro defensivo",

      attacking_midfield_vs_central_midfield:
        "Mediapunta vs mediocampista central",

      central_midfield_vs_defensive_midfield:
        "Mediocampista vs mediocentro defensivo",

      central_midfield_vs_central_midfield:
        "Mediocampista vs mediocampista",
    };

  return (
    labels[
      relation
    ] ??
    relation
  );
}

function tacticalRoleLabel(
  role:
    string | null | undefined
) {
  const labels:
    Record<
      string,
      string
    > = {
      goalkeeper:
        "Portero",

      right_back:
        "Lateral derecho",

      left_back:
        "Lateral izquierdo",

      centre_back:
        "Defensa central",

      defensive_midfield:
        "Mediocentro defensivo",

      central_midfield:
        "Mediocampista central",

      attacking_midfield:
        "Mediapunta",

      right_wide:
        "Extremo derecho",

      left_wide:
        "Extremo izquierdo",

      attacker:
        "Delantero",

      unknown:
        "Rol no clasificado",
    };

  if (!role) {
    return "Rol no disponible";
  }

  return (
    labels[
      role
    ] ??
    role
  );
}

function providerPositionLabel(
  position:
    string | null | undefined
) {
  if (!position) {
    return "Posición base no disponible";
  }

  const normalized =
    position
      .trim()
      .toLowerCase();

  const labels:
    Record<
      string,
      string
    > = {
      goalkeeper:
        "Portero",

      defender:
        "Defensa",

      midfielder:
        "Mediocampista",

      attacker:
        "Atacante",
    };

  return (
    labels[
      normalized
    ] ??
    position
  );
}

function sampleQualityLabel(
  quality: string
) {
  const labels:
    Record<
      string,
      string
    > = {
      strong:
        "Fuerte",

      moderate:
        "Moderada",

      low:
        "Baja",

      very_low:
        "Muy baja",

      unavailable:
        "No disponible",
    };

  return (
    labels[
      quality
    ] ??
    quality
  );
}

function narrativeStatusLabel(
  status: string
) {
  if (
    status ===
    "available"
  ) {
    return "Lectura disponible";
  }

  if (
    status ===
    "limited"
  ) {
    return "Lectura con cautela";
  }

  return "Lectura no disponible";
}

function narrativeStatusClasses(
  status: string
) {
  if (
    status ===
    "available"
  ) {
    return "border-indigo-200 bg-indigo-50 text-indigo-700";
  }

  if (
    status ===
    "limited"
  ) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-slate-200 bg-slate-100 text-slate-500";
}

// =========================================================
// PRIORIDAD VISUAL DE MATCHUPS
// =========================================================

function relationPriority(
  relation: string
) {
  const priorities:
    Record<
      string,
      number
    > = {
      right_wide_vs_left_back:
        0,

      attacker_vs_centre_back:
        1,

      attacking_midfield_vs_central_midfield:
        2,

      left_wide_vs_right_back:
        3,

      attacking_midfield_vs_defensive_midfield:
        4,

      central_midfield_vs_defensive_midfield:
        5,

      central_midfield_vs_central_midfield:
        6,
    };

  return (
    priorities[
      relation
    ] ??
    99
  );
}

// =========================================================
// PAGE
// =========================================================

export default async function TacticaPage() {
  const analysis =
    await getLiveTacticalAnalysis();

  /*
   * El orden es solamente de presentación.
   *
   * No puntúa rendimiento ni decide
   * quién "gana" un enfrentamiento.
   */
  const orderedMatchups =
    [
      ...analysis
        .matchups
        .items,
    ].sort(
      (
        a,
        b
      ) => {
        const qualityDifference =
          qualityWeight(
            a.dataQuality
              .status
          ) -
          qualityWeight(
            b.dataQuality
              .status
          );

        if (
          qualityDifference !==
          0
        ) {
          return qualityDifference;
        }

        const directionA =
          a.direction ===
          "team_a_attacking"
            ? 0
            : 1;

        const directionB =
          b.direction ===
          "team_a_attacking"
            ? 0
            : 1;

        if (
          directionA !==
          directionB
        ) {
          return (
            directionA -
            directionB
          );
        }

        const relationDifference =
          relationPriority(
            a.relation
          ) -
          relationPriority(
            b.relation
          );

        if (
          relationDifference !==
          0
        ) {
          return relationDifference;
        }

        const attackerDifference =
          a.attacker.name.localeCompare(
            b.attacker.name,
            "es"
          );

        if (
          attackerDifference !==
          0
        ) {
          return attackerDifference;
        }

        return (
          a.defender.name.localeCompare(
            b.defender.name,
            "es"
          )
        );
      }
    );

  const sufficient =
    orderedMatchups.filter(
      matchup =>
        matchup.dataQuality
          .status ===
        "sufficient"
    );

  const limited =
    orderedMatchups.filter(
      matchup =>
        matchup.dataQuality
          .status ===
        "limited"
    );

  /*
   * Mostramos:
   *
   * - todos los sufficient
   * - máximo 12 limited
   *
   * El total real siempre queda visible
   * en el resumen superior.
   */
  const visibleMatchups = [
    ...sufficient,

    ...limited.slice(
      0,
      12
    ),
  ];

  return (
    <main className="min-h-screen bg-slate-100 text-slate-950">

      {/* =================================================
          TOP BAR
      ================================================= */}

      <div className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">

          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-blue-600">
              FC Barcelona Stats
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
          >
            ← Volver al análisis principal
          </Link>

        </div>
      </div>

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12">

        {/* =================================================
            HEADER
        ================================================= */}

        <section>

          <p className="text-xs font-black uppercase tracking-[0.24em] text-blue-600">
            Motor táctico v1
          </p>

          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
            Análisis táctico
          </h1>

          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            Análisis construido con actividad
            reciente, estadísticas individuales,
            formaciones observadas y cruces
            posicionales entre Barcelona y su
            rival actual.
          </p>

        </section>

        {/* =================================================
            PARTIDO / HERO
        ================================================= */}

        <section className="mt-9 overflow-hidden rounded-3xl bg-gradient-to-r from-blue-950 via-indigo-900 to-red-800 px-7 py-8 text-white shadow-lg sm:px-8">

          <div className="flex flex-col gap-7">

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

              <div>

                <p className="text-xs font-bold uppercase tracking-[0.22em] text-blue-200">
                  Análisis actual
                </p>

                <p className="mt-2 text-xs text-white/70">
                  Datos individuales desde API-Football
                  almacenados en Supabase
                </p>

              </div>

              <div className="w-fit rounded-xl border border-white/15 bg-black/20 px-4 py-2 text-xs text-blue-100 backdrop-blur-sm">

                Actualizado{" "}

                <span className="font-semibold text-white">
                  {new Date(
                    analysis.generatedAt
                  ).toLocaleString(
                    "es-CL"
                  )}
                </span>

              </div>

            </div>

            <div className="grid items-center gap-6 sm:grid-cols-3">

              {/* TEAM A */}

              <div>

                <p className="text-3xl font-black tracking-tight">
                  {
                    analysis
                      .teamA
                      .name
                  }
                </p>

                <p className="mt-2 text-sm text-blue-200">
                  Barcelona · Equipo A
                </p>

              </div>

              {/* VS */}

              <div className="text-left sm:text-center">

                <p className="text-xl font-black text-white">
                  VS
                </p>

                <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-blue-200">
                  Ventana de datos
                </p>

                <p className="mt-1 text-sm font-medium text-white">
                  {
                    analysis
                      .range
                      .start
                  }

                  {" → "}

                  {
                    analysis
                      .range
                      .end
                  }
                </p>

              </div>

              {/* TEAM B */}

              <div className="text-left sm:text-right">

                <p className="text-3xl font-black tracking-tight">
                  {
                    analysis
                      .teamB
                      .name
                  }
                </p>

                <p className="mt-2 text-sm text-red-200">
                  Rival actual · Equipo B
                </p>

              </div>

            </div>

          </div>

        </section>

        {/* =================================================
            EQUIPOS
        ================================================= */}

        <section className="mt-8">

          <div>

            <p className="text-xs font-black uppercase tracking-[0.22em] text-blue-600">
              Datos de análisis
            </p>

            <h2 className="mt-2 text-2xl font-black">
              Muestra por equipo
            </h2>

            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              Volumen de partidos, jugadores y
              formaciones disponibles para el
              análisis individual y táctico.
            </p>

          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-2">

            {/* EQUIPO A */}

            <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">

              <div className="flex items-center justify-between gap-4">

                <div>

                  <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                    Equipo A
                  </p>

                  <h3 className="mt-2 text-2xl font-black">
                    {
                      analysis
                        .teamA
                        .name
                    }
                  </h3>

                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-sm font-black text-blue-700">
                  A
                </div>

              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">

                <StatCard
                  label="Partidos analizados"
                  value={
                    analysis
                      .teamA
                      .fixtures
                  }
                />

                <StatCard
                  label="Observaciones"
                  value={
                    analysis
                      .teamA
                      .observations
                  }
                />

                <StatCard
                  label="Jugadores detectados"
                  value={
                    analysis
                      .teamA
                      .playersDetected
                  }
                />

                <StatCard
                  label="Jugadores relevantes"
                  value={
                    analysis
                      .teamA
                      .playersSelected
                  }
                />

                <StatCard
                  label="Partidos con grid"
                  value={`${analysis.teamA.tacticalCoverage.matches}/${analysis.teamA.fixtures}`}
                  helper="Cobertura táctica"
                />

                <StatCard
                  label="Titularidades con grid"
                  value={
                    analysis
                      .teamA
                      .tacticalCoverage
                      .starterObservations
                  }
                  helper={`${analysis.teamA.tacticalCoverage.profiles} perfiles tácticos`}
                />

              </div>

            </article>

            {/* EQUIPO B */}

            <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">

              <div className="flex items-center justify-between gap-4">

                <div>

                  <p className="text-xs font-bold uppercase tracking-wider text-red-600">
                    Equipo B
                  </p>

                  <h3 className="mt-2 text-2xl font-black">
                    {
                      analysis
                        .teamB
                        .name
                    }
                  </h3>

                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-sm font-black text-red-700">
                  B
                </div>

              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">

                <StatCard
                  label="Partidos analizados"
                  value={
                    analysis
                      .teamB
                      .fixtures
                  }
                />

                <StatCard
                  label="Observaciones"
                  value={
                    analysis
                      .teamB
                      .observations
                  }
                />

                <StatCard
                  label="Jugadores detectados"
                  value={
                    analysis
                      .teamB
                      .playersDetected
                  }
                />

                <StatCard
                  label="Jugadores relevantes"
                  value={
                    analysis
                      .teamB
                      .playersSelected
                  }
                />

                <StatCard
                  label="Partidos con grid"
                  value={`${analysis.teamB.tacticalCoverage.matches}/${analysis.teamB.fixtures}`}
                  helper="Cobertura táctica"
                />

                <StatCard
                  label="Titularidades con grid"
                  value={
                    analysis
                      .teamB
                      .tacticalCoverage
                      .starterObservations
                  }
                  helper={`${analysis.teamB.tacticalCoverage.profiles} perfiles tácticos`}
                />

              </div>

            </article>

          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-5 py-4">

            <p className="text-sm leading-6 text-slate-600">
              La cobertura táctica indica en
              cuántos partidos se pudo reconstruir
              la ubicación inicial mediante
              formación y grid. Una cobertura menor
              no invalida las estadísticas
              individuales; solamente reduce la
              cantidad de observaciones disponibles
              para definir el rol táctico reciente.
            </p>

          </div>

        </section>

        {/* =================================================
            JUGADORES
        ================================================= */}

        <PlayersPanel
          teamA={{
            id:
              analysis
                .teamA
                .id,

            name:
              analysis
                .teamA
                .name,

            players:
              analysis
                .teamA
                .players,

            signals:
              analysis
                .teamA
                .signals,

            selectedRoles:
              analysis
                .teamA
                .selectedRoles,
          }}
          teamB={{
            id:
              analysis
                .teamB
                .id,

            name:
              analysis
                .teamB
                .name,

            players:
              analysis
                .teamB
                .players,

            signals:
              analysis
                .teamB
                .signals,

            selectedRoles:
              analysis
                .teamB
                .selectedRoles,
          }}
        />

        {/* =================================================
            RESUMEN MATCHUPS
        ================================================= */}

        <section className="mt-12">

          <p className="text-xs font-black uppercase tracking-[0.22em] text-blue-600">
            Análisis rival
          </p>

          <h2 className="mt-2 text-2xl font-black">
            Matchups tácticos
          </h2>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            Cruces construidos a partir de roles
            tácticos recientes. Cuando existe
            cobertura de formación, el rol proviene
            de la ubicación observada en los grids;
            de lo contrario el motor utiliza la
            posición general disponible.
          </p>

          <p className="mt-2 max-w-3xl text-xs leading-5 text-slate-500">
            Las lecturas automáticas describen la
            evidencia estadística disponible y el
            contexto posicional del cruce. No
            seleccionan un ganador ni predicen el
            resultado del enfrentamiento.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

            <SummaryCard
              label="Cruces detectados"
              value={
                analysis
                  .matchups
                  .total
              }
            />

            <SummaryCard
              label="Evidencia suficiente"
              value={
                analysis
                  .matchups
                  .sufficient
              }
              tone="green"
            />

            <SummaryCard
              label="Evidencia limitada"
              value={
                analysis
                  .matchups
                  .limited
              }
              tone="amber"
            />

            <SummaryCard
              label="Datos insuficientes"
              value={
                analysis
                  .matchups
                  .unavailable
              }
              tone="slate"
            />

          </div>

          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">

            <p className="text-sm leading-6 text-amber-900">
              <span className="font-bold">
                Evidencia limitada
              </span>{" "}
              no significa que el enfrentamiento
              sea poco importante. Significa que
              una o más de las señales requeridas
              por el motor no tienen todavía la
              cobertura necesaria para clasificar
              el cruce como evidencia suficiente.
            </p>

          </div>

        </section>

        {/* =================================================
            MATCHUPS
        ================================================= */}

        <section className="mt-7 space-y-5">

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">

            <p className="text-sm font-semibold text-slate-700">
              Cruces destacados
            </p>

            <p className="text-xs text-slate-500">
              Mostrando{" "}
              <span className="font-bold text-slate-700">
                {visibleMatchups.length}
              </span>{" "}
              de{" "}
              <span className="font-bold text-slate-700">
                {
                  analysis
                    .matchups
                    .total
                }
              </span>
            </p>

          </div>

          {visibleMatchups.map(
            matchup => (
              <article
                key={
                  matchup.id
                }
                className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
              >

                {/* CABECERA MATCHUP */}

                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">

                  <div>

                    <p className="text-xs font-black uppercase tracking-widest text-blue-600">
                      {matchup.direction ===
                      "team_a_attacking"
                        ? `${analysis.teamA.name} atacando`
                        : `${analysis.teamB.name} atacando`}
                    </p>

                    <h3 className="mt-2 text-xl font-black text-slate-950">

                      {
                        matchup
                          .attacker
                          .name
                      }

                      <span className="mx-3 font-medium text-slate-400">
                        vs
                      </span>

                      {
                        matchup
                          .defender
                          .name
                      }

                    </h3>

                    <p className="mt-2 text-sm font-medium text-slate-600">
                      {relationLabel(
                        matchup.relation
                      )}
                    </p>

                    <p className="mt-2 text-xs text-slate-500">
                      Señales disponibles:{" "}

                      <span className="font-semibold text-slate-700">
                        {
                          matchup
                            .dataQuality
                            .attacker
                            .availableSignals
                        }
                        /
                        {
                          matchup
                            .dataQuality
                            .attacker
                            .requestedSignals
                        }
                      </span>

                      {" ataque · "}

                      <span className="font-semibold text-slate-700">
                        {
                          matchup
                            .dataQuality
                            .defender
                            .availableSignals
                        }
                        /
                        {
                          matchup
                            .dataQuality
                            .defender
                            .requestedSignals
                        }
                      </span>

                      {" oposición"}
                    </p>

                  </div>

                  <span
                    className={`w-fit rounded-full border px-3 py-1.5 text-xs font-bold ${qualityClasses(
                      matchup
                        .dataQuality
                        .status
                    )}`}
                  >
                    {qualityLabel(
                      matchup
                        .dataQuality
                        .status
                    )}
                  </span>

                </div>

                {/* EVIDENCIA */}

                <div className="mt-6 grid gap-4 lg:grid-cols-2">

                  {/* ATACANTE */}

                  <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-5">

                    <div>

                      <p className="text-xs font-black uppercase tracking-widest text-blue-600">
                        Atacante / progresión
                      </p>

                      <h4 className="mt-2 font-bold text-slate-950">
                        {
                          matchup
                            .attacker
                            .name
                        }
                      </h4>

                      <p className="mt-1 text-sm font-semibold text-blue-700">
                        {tacticalRoleLabel(
                          matchup
                            .attacker
                            .role
                        )}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Posición base:{" "}
                        {providerPositionLabel(
                          matchup
                            .attacker
                            .position
                        )}
                      </p>

                    </div>

                    <div className="mt-5 space-y-3">

                      {matchup.attackerEvidence.map(
                        evidence => (
                          <EvidenceRow
                            key={
                              evidence
                                .signalKey
                            }
                            label={
                              evidence
                                .signalLabel
                            }
                            value={
                              evidence
                                .last20
                            }
                            recent={
                              evidence
                                .last5
                            }
                            trend={
                              evidence
                                .trend5Vs20
                            }
                            coverage={
                              evidence
                                .coveragePct
                            }
                          />
                        )
                      )}

                    </div>

                  </div>

                  {/* DEFENSOR */}

                  <div className="rounded-2xl border border-red-100 bg-red-50/40 p-5">

                    <div>

                      <p className="text-xs font-black uppercase tracking-widest text-red-600">
                        Defensor / oposición
                      </p>

                      <h4 className="mt-2 font-bold text-slate-950">
                        {
                          matchup
                            .defender
                            .name
                        }
                      </h4>

                      <p className="mt-1 text-sm font-semibold text-red-700">
                        {tacticalRoleLabel(
                          matchup
                            .defender
                            .role
                        )}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Posición base:{" "}
                        {providerPositionLabel(
                          matchup
                            .defender
                            .position
                        )}
                      </p>

                    </div>

                    <div className="mt-5 space-y-3">

                      {matchup.defenderEvidence.map(
                        evidence => (
                          <EvidenceRow
                            key={
                              evidence
                                .signalKey
                            }
                            label={
                              evidence
                                .signalLabel
                            }
                            value={
                              evidence
                                .last20
                            }
                            recent={
                              evidence
                                .last5
                            }
                            trend={
                              evidence
                                .trend5Vs20
                            }
                            coverage={
                              evidence
                                .coveragePct
                            }
                          />
                        )
                      )}

                    </div>

                  </div>

                </div>

                {/* =========================================
                    LECTURA DEL CRUCE
                ========================================= */}

                <div className="mt-6 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-blue-50 p-5">

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">

                    <div>

                      <p className="text-xs font-black uppercase tracking-[0.18em] text-indigo-700">
                        Lectura del cruce
                      </p>

                      <h4 className="mt-2 text-base font-black text-slate-950">
                        {
                          matchup
                            .narrative
                            .headline
                        }
                      </h4>

                    </div>

                    <span
                      className={`w-fit rounded-full border px-3 py-1.5 text-[11px] font-bold ${narrativeStatusClasses(
                        matchup
                          .narrative
                          .status
                      )}`}
                    >
                      {narrativeStatusLabel(
                        matchup
                          .narrative
                          .status
                      )}
                    </span>

                  </div>

                  <p className="mt-4 text-sm leading-7 text-slate-700">
                    {
                      matchup
                        .narrative
                        .text
                    }
                  </p>

                  <div className="mt-5 flex flex-wrap gap-2">

                    <span className="rounded-full border border-indigo-100 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                      Referencia: últimos 20
                    </span>

                    <span className="rounded-full border border-indigo-100 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                      Cobertura mínima:{" "}
                      {
                        matchup
                          .narrative
                          .coveragePct ??
                        "N/D"
                      }
                      {
                        matchup
                          .narrative
                          .coveragePct !==
                        null
                          ? "%"
                          : ""
                      }
                    </span>

                    <span className="rounded-full border border-indigo-100 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                      Calidad de muestra:{" "}
                      {sampleQualityLabel(
                        matchup
                          .narrative
                          .sampleQuality
                      )}
                    </span>

                    <span className="rounded-full border border-indigo-100 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600">
                      Sin scoring
                    </span>

                  </div>

                </div>

              </article>
            )
          )}

        </section>

        {/* =================================================
            METODOLOGÍA
        ================================================= */}

        <section className="mt-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">

          <p className="text-xs font-black uppercase tracking-[0.22em] text-blue-600">
            Transparencia
          </p>

          <h2 className="mt-2 text-xl font-black">
            Metodología actual
          </h2>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            El objetivo de esta pantalla es
            organizar evidencia estadística y
            táctica, manteniendo visibles las
            limitaciones de los datos disponibles.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

            <MethodCard
              label="Fuente individual"
              value="API-Football"
            />

            <MethodCard
              label="Roles tácticos"
              value="Grids recientes"
            />

            <MethodCard
              label="Datos espaciales x/y"
              value="Todavía no"
            />

            <MethodCard
              label="Scoring automático"
              value="No utilizado"
            />

          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-3">

            <div className="rounded-2xl border border-blue-100 bg-blue-50 px-5 py-4">

              <p className="text-xs font-black uppercase tracking-wider text-blue-700">
                Tendencias
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Las flechas comparan el dato
                reciente con la ventana de 20
                partidos. No significan
                automáticamente que un jugador
                esté jugando mejor o peor.
              </p>

            </div>

            <div className="rounded-2xl border border-indigo-100 bg-indigo-50 px-5 py-4">

              <p className="text-xs font-black uppercase tracking-wider text-indigo-700">
                Lecturas del cruce
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                El texto se genera de forma
                determinística utilizando las
                señales disponibles, las tendencias
                recientes y el tipo de cruce
                posicional. No utiliza un modelo
                generativo ni selecciona un ganador.
              </p>

            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4">

              <p className="text-xs font-black uppercase tracking-wider text-slate-700">
                Selección de jugadores
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                El Squad Selector utiliza
                participación y actividad reciente.
                No ordena jugadores por goles,
                rating ni una puntuación de
                rendimiento.
              </p>

            </div>

          </div>

        </section>

        {/* =================================================
            FOOTER V1
        ================================================= */}

        <section className="mt-8 rounded-3xl bg-slate-950 px-6 py-5 text-white">

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

            <div>

              <p className="text-xs font-black uppercase tracking-[0.2em] text-blue-300">
                Motor táctico
              </p>

              <p className="mt-1 text-sm text-slate-300">
                Player Engine → Player Signals →
                Tactical Roles → Squad Selector →
                Matchup Engine → Lectura del cruce
              </p>

            </div>

            <span className="w-fit rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200">
              V1
            </span>

          </div>

        </section>

      </div>

    </main>
  );
}

// =========================================================
// STAT CARD
// =========================================================

function StatCard({
  label,
  value,
  helper,
}: {
  label:
    string;

  value:
    string | number;

  helper?:
    string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">

      <p className="text-xs font-medium text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-2xl font-black text-slate-950">
        {value}
      </p>

      {helper ? (
        <p className="mt-1 text-[11px] font-medium text-slate-400">
          {helper}
        </p>
      ) : null}

    </div>
  );
}

// =========================================================
// SUMMARY CARD
// =========================================================

function SummaryCard({
  label,
  value,
  tone = "blue",
}: {
  label:
    string;

  value:
    string | number;

  tone?:
    | "blue"
    | "green"
    | "amber"
    | "slate";
}) {
  const tones = {
    blue:
      "border-blue-200 bg-blue-50",

    green:
      "border-emerald-200 bg-emerald-50",

    amber:
      "border-amber-200 bg-amber-50",

    slate:
      "border-slate-200 bg-white",
  };

  return (
    <div
      className={`rounded-2xl border p-5 shadow-sm ${tones[tone]}`}
    >

      <p className="text-xs font-semibold text-slate-600">
        {label}
      </p>

      <p className="mt-2 text-3xl font-black text-slate-950">
        {value}
      </p>

    </div>
  );
}

// =========================================================
// METHOD CARD
// =========================================================

function MethodCard({
  label,
  value,
}: {
  label:
    string;

  value:
    string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">

      <p className="text-xs font-medium text-slate-500">
        {label}
      </p>

      <p className="mt-2 font-bold text-slate-950">
        {value}
      </p>

    </div>
  );
}

// =========================================================
// EVIDENCE ROW
// =========================================================

function EvidenceRow({
  label,
  value,
  recent,
  trend,
  coverage,
}: {
  label:
    string;

  value:
    number | null;

  recent:
    number | null;

  trend:
    string;

  coverage:
    number | null;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">

      <div className="flex items-center justify-between gap-3">

        <span className="text-sm font-medium text-slate-600">
          {label}
        </span>

        <span className="font-black text-slate-950">
          {value ?? "N/D"}
        </span>

      </div>

      <div className="mt-2 flex items-center justify-between gap-4 text-xs text-slate-500">

        <span>

          Últimos 5:{" "}

          <span className="font-semibold text-slate-700">
            {recent ?? "N/D"}
          </span>{" "}

          <span className="font-bold text-blue-600">
            {trendSymbol(
              trend
            )}
          </span>

        </span>

        <span>

          Cobertura:{" "}

          <span className="font-semibold text-slate-700">
            {coverage ?? "?"}%
          </span>

        </span>

      </div>

    </div>
  );
}