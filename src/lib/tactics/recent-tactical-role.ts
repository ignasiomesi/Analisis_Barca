import {
  classifyFormationGridRole,
} from "./formation-role.ts";

import type {
  TacticalRole,
} from "./matchup-engine.ts";

export type TacticalRoleObservation = {
  fixtureId: string;

  date: string;

  playerId: string;

  playerName: string;

  position:
    string | null;

  formationField:
    number | null;

  formationPosition:
    number | null;
};

export type TacticalRoleDistribution = {
  role:
    TacticalRole;

  starts:
    number;

  lastSeen:
    string | null;
};

export type PlayerTacticalRoleProfile = {
  player: {
    id: string;

    name: string;
  };

  role:
    TacticalRole;

  totalStarterObservations:
    number;

  classifiedStarts:
    number;

  distribution:
    TacticalRoleDistribution[];

  methodology: {
    basis:
      "formation_grid";

    selection:
      "most_starts_then_recency";

    description:
      string;
  };
};

// =========================================================
// FECHA
// =========================================================

function dateValue(
  value:
    string | null | undefined
) {
  const timestamp =
    new Date(
      value ?? ""
    ).getTime();

  return Number.isFinite(
    timestamp
  )
    ? timestamp
    : 0;
}

// =========================================================
// LINE SIZES POR PARTIDO
// =========================================================

function buildFixtureLineSizes(
  observations:
    TacticalRoleObservation[]
) {
  const output =
    new Map<
      string,
      Record<number, number>
    >();

  for (
    const observation
    of observations
  ) {
    const field =
      observation
        .formationField;

    const position =
      observation
        .formationPosition;

    if (
      field === null ||
      position === null
    ) {
      continue;
    }

    /*
     * El field 1 corresponde al portero.
     *
     * Las reglas de formación trabajan
     * únicamente con las líneas de campo:
     *
     * 2 = defensa
     * 3+ = mediocampo / ataque
     */
    if (
      field === 1
    ) {
      continue;
    }

    let lineSizes =
      output.get(
        observation.fixtureId
      );

    if (!lineSizes) {
      lineSizes = {};

      output.set(
        observation.fixtureId,
        lineSizes
      );
    }

    lineSizes[
      field
    ] =
      Math.max(
        lineSizes[
          field
        ] ?? 0,
        position
      );
  }

  return output;
}

// =========================================================
// CLASIFICAR OBSERVACIONES
// =========================================================

type ClassifiedObservation =
  TacticalRoleObservation & {
    role:
      TacticalRole;
  };

function classifyObservations(
  observations:
    TacticalRoleObservation[]
):
  ClassifiedObservation[] {
  const lineSizesByFixture =
    buildFixtureLineSizes(
      observations
    );

  return observations.map(
    observation => {
      const field =
        observation
          .formationField;

      const position =
        observation
          .formationPosition;

      const lineSizes =
        lineSizesByFixture.get(
          observation.fixtureId
        ) ?? {};

      let role:
        TacticalRole =
        "unknown";

      if (
        field !== null &&
        position !== null
      ) {
        role =
          classifyFormationGridRole({
            position:
              observation.position,

            grid:
              `${field}:${position}`,

            lineSizes,
          });
      }

      return {
        ...observation,

        role,
      };
    }
  );
}

// =========================================================
// PERFIL DE UN JUGADOR
// =========================================================

function buildPlayerProfile(
  observations:
    ClassifiedObservation[]
):
  PlayerTacticalRoleProfile {
  const first =
    observations[0];

  /*
   * Todas las observaciones clasificadas.
   * Las usamos para conservar la distribución
   * histórica completa.
   */
  const classified =
    observations
      .filter(
        observation =>
          observation.role !==
          "unknown"
      )
      .sort(
        (a, b) =>
          dateValue(
            b.date
          ) -
          dateValue(
            a.date
          )
      );

  // =======================================================
  // DISTRIBUCIÓN HISTÓRICA
  // =======================================================

  const counts =
    new Map<
      TacticalRole,
      {
        starts: number;

        lastSeen:
          string | null;
      }
    >();

  for (
    const observation
    of classified
  ) {
    const current =
      counts.get(
        observation.role
      ) ?? {
        starts: 0,
        lastSeen: null,
      };

    current.starts +=
      1;

    if (
      !current.lastSeen ||
      dateValue(
        observation.date
      ) >
        dateValue(
          current.lastSeen
        )
    ) {
      current.lastSeen =
        observation.date;
    }

    counts.set(
      observation.role,
      current
    );
  }

  const distribution:
    TacticalRoleDistribution[] =
    [
      ...counts.entries(),
    ]
      .map(
        ([
          role,
          value,
        ]) => ({
          role,

          starts:
            value.starts,

          lastSeen:
            value.lastSeen,
        })
      )
      .sort(
        (a, b) => {
          if (
            a.starts !==
            b.starts
          ) {
            return (
              b.starts -
              a.starts
            );
          }

          const dateDifference =
            dateValue(
              b.lastSeen
            ) -
            dateValue(
              a.lastSeen
            );

          if (
            dateDifference !==
            0
          ) {
            return dateDifference;
          }

          return a.role.localeCompare(
            b.role
          );
        }
      );

  // =======================================================
  // ROL RECIENTE
  //
  // Para el análisis táctico del próximo partido
  // usamos las últimas 5 TITULARIDADES clasificadas.
  // =======================================================

  const recent =
    classified.slice(
      0,
      5
    );

  const recentCounts =
    new Map<
      TacticalRole,
      {
        starts: number;

        lastSeen:
          string | null;
      }
    >();

  for (
    const observation
    of recent
  ) {
    const current =
      recentCounts.get(
        observation.role
      ) ?? {
        starts: 0,
        lastSeen: null,
      };

    current.starts +=
      1;

    if (
      !current.lastSeen ||
      dateValue(
        observation.date
      ) >
        dateValue(
          current.lastSeen
        )
    ) {
      current.lastSeen =
        observation.date;
    }

    recentCounts.set(
      observation.role,
      current
    );
  }

  const recentDistribution =
    [
      ...recentCounts.entries(),
    ]
      .map(
        ([
          role,
          value,
        ]) => ({
          role,

          starts:
            value.starts,

          lastSeen:
            value.lastSeen,
        })
      )
      .sort(
        (a, b) => {
          if (
            a.starts !==
            b.starts
          ) {
            return (
              b.starts -
              a.starts
            );
          }

          const dateDifference =
            dateValue(
              b.lastSeen
            ) -
            dateValue(
              a.lastSeen
            );

          if (
            dateDifference !==
            0
          ) {
            return dateDifference;
          }

          return a.role.localeCompare(
            b.role
          );
        }
      );

  const role =
    recentDistribution[0]
      ?.role ??
    distribution[0]
      ?.role ??
    "unknown";

  const classifiedStarts =
    classified.length;

  return {
    player: {
      id:
        first.playerId,

      name:
        first.playerName,
    },

    role,

    totalStarterObservations:
      observations.length,

    classifiedStarts,

    distribution,

    methodology: {
      basis:
        "formation_grid",

      selection:
        "most_starts_then_recency",

      description:
        "El rol táctico utilizado para el análisis se obtiene de las últimas cinco titularidades clasificadas del jugador. Se selecciona el rol más frecuente en esa muestra reciente y, en caso de empate, el utilizado más recientemente. La distribución conserva todas las titularidades disponibles de la ventana de 20 partidos.",
    },
  };
}

// =========================================================
// API PÚBLICA
// =========================================================

export function buildRecentTacticalRoleProfiles(
  observations:
    TacticalRoleObservation[]
):
  PlayerTacticalRoleProfile[] {
  const classified =
    classifyObservations(
      observations
    );

  const byPlayer =
    new Map<
      string,
      ClassifiedObservation[]
    >();

  for (
    const observation
    of classified
  ) {
    const current =
      byPlayer.get(
        observation.playerId
      ) ?? [];

    current.push(
      observation
    );

    byPlayer.set(
      observation.playerId,
      current
    );
  }

  return [
    ...byPlayer.values(),
  ]
    .map(
      buildPlayerProfile
    )
    .sort(
      (a, b) =>
        a.player.name.localeCompare(
          b.player.name,
          "es"
        )
    );
}