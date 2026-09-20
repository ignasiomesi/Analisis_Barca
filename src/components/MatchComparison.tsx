import type { getStatisticalAnalysis } from "@/lib/statistical-engine";

type Analysis = Awaited<
  ReturnType<typeof getStatisticalAnalysis>
>;

type Metric = {
  value: number | null;
  sampleSize: number;
  coveragePct: number;
  reliability: string;
  sampleQuality: string;
};

type Insight = {
  title: string;
  text: string;
  tone: "blue" | "emerald" | "amber" | "slate";
};

function format(
  value: number | null,
  digits = 2
) {
  if (value === null) return "N/D";

  return Number(
    value.toFixed(digits)
  ).toString();
}

function metricValue(
  metric: Metric
): number | null {
  if (
    metric.value === null ||
    metric.reliability === "unavailable"
  ) {
    return null;
  }

  return metric.value;
}

function MetricRow({
  label,
  home,
  away,
  suffix = "",
}: {
  label: string;
  home: Metric;
  away: Metric;
  suffix?: string;
}) {
  return (
    <div className="grid grid-cols-[1fr_1.4fr_1fr] items-center gap-3 border-b border-slate-200 py-3 last:border-0">
      <div className="text-left text-lg font-black text-slate-900">
        {format(home.value)}
        {home.value !== null ? suffix : ""}
      </div>

      <div className="text-center text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </div>

      <div className="text-right text-lg font-black text-slate-900">
        {format(away.value)}
        {away.value !== null ? suffix : ""}
      </div>
    </div>
  );
}

function qualityLabel(
  quality: string
) {
  switch (quality) {
    case "strong":
      return "Fuerte";

    case "moderate":
      return "Moderada";

    case "low":
      return "Baja";

    case "very_low":
      return "Muy baja";

    default:
      return "Sin muestra";
  }
}

function SampleBadge({
  teamName,
  context,
  quality,
  count,
}: {
  teamName: string;
  context: string;
  quality: string;
  count: number;
}) {
  return (
    <div className="rounded-xl bg-slate-100 px-3 py-2">
      <p className="text-xs font-bold text-slate-800">
        {teamName} · {context}
      </p>

      <p className="mt-0.5 text-[11px] text-slate-500">
        {count} partidos · Muestra{" "}
        {qualityLabel(quality).toLowerCase()}
      </p>
    </div>
  );
}

function insightClasses(
  tone: Insight["tone"]
) {
  switch (tone) {
    case "blue":
      return "border-blue-200 bg-blue-50";

    case "emerald":
      return "border-emerald-200 bg-emerald-50";

    case "amber":
      return "border-amber-200 bg-amber-50";

    default:
      return "border-slate-200 bg-slate-50";
  }
}

function InsightCard({
  insight,
}: {
  insight: Insight;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 ${insightClasses(
        insight.tone
      )}`}
    >
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
        {insight.title}
      </p>

      <p className="mt-2 text-sm font-semibold leading-6 text-slate-800">
        {insight.text}
      </p>
    </div>
  );
}

function generateInsights({
  homeName,
  awayName,
  homeRecent,
  awayRecent,
  homeContext,
  awayContext,
  homeVenue,
  awayVenue,
}: {
  homeName: string;
  awayName: string;

  homeRecent: Analysis["barcelona"]["overall"]["windows"][5];
  awayRecent: Analysis["barcelona"]["overall"]["windows"][5];

  homeContext: Analysis["barcelona"]["contextual"]["windows"][20];
  awayContext: Analysis["barcelona"]["contextual"]["windows"][20];

  homeVenue: string;
  awayVenue: string;
}): Insight[] {
  const insights: Insight[] = [];

  // =====================================================
  // PRODUCCIÓN GOLEADORA RECIENTE
  // =====================================================

  const homeGoals = metricValue(
    homeRecent.metrics.goalsForAverage
  );

  const awayGoals = metricValue(
    awayRecent.metrics.goalsForAverage
  );

  if (
    homeGoals !== null &&
    awayGoals !== null &&
    Math.abs(homeGoals - awayGoals) >= 0.5
  ) {
    const leader =
      homeGoals > awayGoals
        ? homeName
        : awayName;

    const leaderValue =
      Math.max(homeGoals, awayGoals);

    const otherValue =
      Math.min(homeGoals, awayGoals);

    insights.push({
      title: "Producción ofensiva",
      text: `${leader} llega con mayor producción goleadora reciente: ${format(
        leaderValue
      )} goles por partido frente a ${format(
        otherValue
      )}.`,
      tone: "blue",
    });
  }

  // =====================================================
  // TIROS AL ARCO
  // =====================================================

  const homeShotsOnTarget =
    metricValue(
      homeRecent.metrics
        .shotsOnTargetAverage
    );

  const awayShotsOnTarget =
    metricValue(
      awayRecent.metrics
        .shotsOnTargetAverage
    );

  if (
    homeShotsOnTarget !== null &&
    awayShotsOnTarget !== null
  ) {
    const high =
      Math.max(
        homeShotsOnTarget,
        awayShotsOnTarget
      );

    const low =
      Math.min(
        homeShotsOnTarget,
        awayShotsOnTarget
      );

    if (
      high - low >= 1.5 &&
      (low === 0 || high / low >= 1.35)
    ) {
      const leader =
        homeShotsOnTarget >
        awayShotsOnTarget
          ? homeName
          : awayName;

      insights.push({
        title: "Generación de ocasiones",
        text: `${leader} registra una producción claramente superior de tiros al arco: ${format(
          high
        )} frente a ${format(low)} por partido en los últimos 5.`,
        tone: "emerald",
      });
    }
  }

  // =====================================================
  // PRODUCCIÓN OFENSIVA SEGÚN LOCAL / VISITANTE
  // =====================================================

  const homeContextGoals =
    metricValue(
      homeContext.metrics
        .goalsForAverage
    );

  const awayContextGoals =
    metricValue(
      awayContext.metrics
        .goalsForAverage
    );

  if (
    homeContextGoals !== null &&
    awayContextGoals !== null
  ) {
    if (
      homeContextGoals <= 0.75 &&
      homeContext.sampleQuality !==
        "very_low"
    ) {
      insights.push({
        title: "Contexto local",
        text: `${homeName} promedia solo ${format(
          homeContextGoals
        )} goles por partido jugando como ${homeVenue.toLowerCase()} dentro de la ventana analizada.`,
        tone: "amber",
      });
    }

    if (
      awayContextGoals <= 0.75 &&
      awayContext.sampleQuality !==
        "very_low"
    ) {
      insights.push({
        title: "Contexto visitante",
        text: `${awayName} promedia solo ${format(
          awayContextGoals
        )} goles por partido jugando como ${awayVenue.toLowerCase()} dentro de la ventana analizada.`,
        tone: "amber",
      });
    }
  }

  // =====================================================
  // PRECISIÓN DE PASE
  // =====================================================

  const homePassing =
    metricValue(
      homeRecent.metrics
        .passAccuracyPct
    );

  const awayPassing =
    metricValue(
      awayRecent.metrics
        .passAccuracyPct
    );

  if (
    homePassing !== null &&
    awayPassing !== null &&
    Math.abs(
      homePassing - awayPassing
    ) >= 8
  ) {
    const leader =
      homePassing > awayPassing
        ? homeName
        : awayName;

    const high =
      Math.max(
        homePassing,
        awayPassing
      );

    const low =
      Math.min(
        homePassing,
        awayPassing
      );

    insights.push({
      title: "Circulación de balón",
      text: `${leader} presenta una precisión de pase claramente mayor: ${format(
        high
      )}% frente a ${format(low)}% en la forma reciente.`,
      tone: "blue",
    });
  }

  // =====================================================
  // TARJETAS AMARILLAS
  // =====================================================

  const homeCards =
    metricValue(
      homeRecent.metrics
        .yellowCardsAverage
    );

  const awayCards =
    metricValue(
      awayRecent.metrics
        .yellowCardsAverage
    );

  if (
    homeCards !== null &&
    awayCards !== null &&
    Math.abs(homeCards - awayCards) >=
      0.8
  ) {
    const higherTeam =
      homeCards > awayCards
        ? homeName
        : awayName;

    const high =
      Math.max(
        homeCards,
        awayCards
      );

    const low =
      Math.min(
        homeCards,
        awayCards
      );

    insights.push({
      title: "Disciplina",
      text: `${higherTeam} registra una frecuencia mayor de tarjetas amarillas: ${format(
        high
      )} por partido frente a ${format(
        low
      )}.`,
      tone: "amber",
    });
  }

  // =====================================================
  // DEFENSA CONTEXTUAL
  // =====================================================

  const homeAgainst =
    metricValue(
      homeContext.metrics
        .goalsAgainstAverage
    );

  const awayAgainst =
    metricValue(
      awayContext.metrics
        .goalsAgainstAverage
    );

  if (
    homeAgainst !== null &&
    awayAgainst !== null &&
    Math.abs(
      homeAgainst - awayAgainst
    ) >= 0.35
  ) {
    const stronger =
      homeAgainst < awayAgainst
        ? homeName
        : awayName;

    const low =
      Math.min(
        homeAgainst,
        awayAgainst
      );

    const high =
      Math.max(
        homeAgainst,
        awayAgainst
      );

    insights.push({
      title: "Solidez defensiva",
      text: `${stronger} concede menos goles en su contexto actual de local/visitante: ${format(
        low
      )} frente a ${format(high)} por partido.`,
      tone: "emerald",
    });
  }

  // =====================================================
  // CALIDAD DE LAS MUESTRAS CONTEXTUALES
  // =====================================================

  if (
    homeContext.sampleQuality ===
      "strong" &&
    awayContext.sampleQuality ===
      "strong"
  ) {
    insights.push({
      title: "Calidad de la muestra",
      text: `La comparación contextual utiliza muestras fuertes: ${homeContext.sampleSize} partidos de ${homeName} como ${homeVenue.toLowerCase()} y ${awayContext.sampleSize} de ${awayName} como ${awayVenue.toLowerCase()}.`,
      tone: "slate",
    });
  }

  return insights.slice(0, 6);
}

export function MatchComparison({
  analysis,
}: {
  analysis: Analysis;
}) {
  const homeIsBarcelona =
    analysis.nextMatch.home.id ===
    analysis.barcelona.team.id;

  const homeTeam =
    homeIsBarcelona
      ? analysis.barcelona
      : analysis.rival;

  const awayTeam =
    homeIsBarcelona
      ? analysis.rival
      : analysis.barcelona;

  const homeRecent =
    homeTeam.overall.windows[5];

  const awayRecent =
    awayTeam.overall.windows[5];

  const homeContext =
    homeTeam.contextual.windows[20];

  const awayContext =
    awayTeam.contextual.windows[20];

  const insights =
    generateInsights({
      homeName:
        homeTeam.team.nombre,

      awayName:
        awayTeam.team.nombre,

      homeRecent,
      awayRecent,

      homeContext,
      awayContext,

      homeVenue: "Local",
      awayVenue: "Visitante",
    });

  return (
    <section className="mb-12 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
          Comparación
        </p>

        <h3 className="mt-2 text-2xl font-black text-slate-950">
          Cara a cara estadístico
        </h3>

        <p className="mt-2 text-sm text-slate-500">
          Forma reciente y rendimiento según condición de local o visitante.
        </p>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 rounded-2xl bg-slate-950 p-5 text-white">
        <div>
          <p className="text-2xl font-black">
            {homeTeam.team.nombre}
          </p>

          <p className="mt-1 text-xs uppercase tracking-wider text-slate-400">
            Local
          </p>
        </div>

        <div className="font-black text-slate-400">
          VS
        </div>

        <div className="text-right">
          <p className="text-2xl font-black">
            {awayTeam.team.nombre}
          </p>

          <p className="mt-1 text-xs uppercase tracking-wider text-slate-400">
            Visitante
          </p>
        </div>
      </div>

      {/* ================================================= */}
      {/* CLAVES ESTADÍSTICAS */}
      {/* ================================================= */}

      {insights.length > 0 && (
        <div className="mt-8">
          <div className="mb-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700">
              Lectura automática
            </p>

            <h4 className="mt-1 text-xl font-black text-slate-950">
              Claves estadísticas
            </h4>

            <p className="mt-1 text-sm text-slate-500">
              Generadas directamente a partir de los datos y reglas del motor, sin IA.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {insights.map(
              (insight, index) => (
                <InsightCard
                  key={`${insight.title}-${index}`}
                  insight={insight}
                />
              )
            )}
          </div>
        </div>
      )}

      {/* ================================================= */}
      {/* COMPARACIÓN DETALLADA */}
      {/* ================================================= */}

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 p-5">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Forma reciente
            </p>

            <h4 className="mt-1 text-lg font-black text-slate-900">
              Últimos 5 partidos
            </h4>
          </div>

          <MetricRow
            label="Goles / partido"
            home={
              homeRecent.metrics
                .goalsForAverage
            }
            away={
              awayRecent.metrics
                .goalsForAverage
            }
          />

          <MetricRow
            label="Goles recibidos"
            home={
              homeRecent.metrics
                .goalsAgainstAverage
            }
            away={
              awayRecent.metrics
                .goalsAgainstAverage
            }
          />

          <MetricRow
            label="Tiros"
            home={
              homeRecent.metrics
                .shotsAverage
            }
            away={
              awayRecent.metrics
                .shotsAverage
            }
          />

          <MetricRow
            label="Tiros al arco"
            home={
              homeRecent.metrics
                .shotsOnTargetAverage
            }
            away={
              awayRecent.metrics
                .shotsOnTargetAverage
            }
          />

          <MetricRow
            label="Córners"
            home={
              homeRecent.metrics
                .cornersAverage
            }
            away={
              awayRecent.metrics
                .cornersAverage
            }
          />

          <MetricRow
            label="Amarillas"
            home={
              homeRecent.metrics
                .yellowCardsAverage
            }
            away={
              awayRecent.metrics
                .yellowCardsAverage
            }
          />

          <MetricRow
            label="Precisión pases"
            home={
              homeRecent.metrics
                .passAccuracyPct
            }
            away={
              awayRecent.metrics
                .passAccuracyPct
            }
            suffix="%"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 p-5">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Contexto del partido
            </p>

            <h4 className="mt-1 text-lg font-black text-slate-900">
              Local vs visitante
            </h4>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <SampleBadge
                teamName={
                  homeTeam.team.nombre
                }
                context="Local"
                quality={
                  homeContext.sampleQuality
                }
                count={
                  homeContext.sampleSize
                }
              />

              <SampleBadge
                teamName={
                  awayTeam.team.nombre
                }
                context="Visitante"
                quality={
                  awayContext.sampleQuality
                }
                count={
                  awayContext.sampleSize
                }
              />
            </div>
          </div>

          <MetricRow
            label="Goles / partido"
            home={
              homeContext.metrics
                .goalsForAverage
            }
            away={
              awayContext.metrics
                .goalsForAverage
            }
          />

          <MetricRow
            label="Goles recibidos"
            home={
              homeContext.metrics
                .goalsAgainstAverage
            }
            away={
              awayContext.metrics
                .goalsAgainstAverage
            }
          />

          <MetricRow
            label="Tiros"
            home={
              homeContext.metrics
                .shotsAverage
            }
            away={
              awayContext.metrics
                .shotsAverage
            }
          />

          <MetricRow
            label="Tiros al arco"
            home={
              homeContext.metrics
                .shotsOnTargetAverage
            }
            away={
              awayContext.metrics
                .shotsOnTargetAverage
            }
          />

          <MetricRow
            label="Córners"
            home={
              homeContext.metrics
                .cornersAverage
            }
            away={
              awayContext.metrics
                .cornersAverage
            }
          />

          <MetricRow
            label="Amarillas"
            home={
              homeContext.metrics
                .yellowCardsAverage
            }
            away={
              awayContext.metrics
                .yellowCardsAverage
            }
          />

          <MetricRow
            label="Precisión pases"
            home={
              homeContext.metrics
                .passAccuracyPct
            }
            away={
              awayContext.metrics
                .passAccuracyPct
            }
            suffix="%"
          />
        </div>
      </div>
    </section>
  );
}