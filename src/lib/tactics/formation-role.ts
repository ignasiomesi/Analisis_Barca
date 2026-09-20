import type {
  TacticalRole,
} from "./matchup-engine.ts";

export type FormationRoleInput = {
  /*
   * Posición general del proveedor:
   *
   * G / Goalkeeper
   * D / Defender
   * M / Midfielder
   * F / Attacker
   */
  position:
    string | null | undefined;

  /*
   * API-Football grid:
   *
   * "2:1"
   * "3:2"
   * etc.
   */
  grid:
    string | null | undefined;

  /*
   * Cantidad de jugadores por línea.
   *
   * Ejemplo 4-3-3:
   *
   * {
   *   2: 4,
   *   3: 3,
   *   4: 3
   * }
   */
  lineSizes:
    Record<number, number>;
};

// =========================================================
// HELPERS
// =========================================================

function normalizeText(
  value:
    string | null | undefined
) {
  return String(
    value ?? ""
  )
    .normalize("NFD")
    .replace(
      /[\u0300-\u036f]/g,
      ""
    )
    .trim()
    .toLowerCase();
}

function normalizeGenericPosition(
  position:
    string | null | undefined
):
  "G" | "D" | "M" | "F" | null {
  const value =
    normalizeText(
      position
    );

  if (
    value === "g" ||
    value.includes(
      "goalkeeper"
    ) ||
    value.includes(
      "portero"
    ) ||
    value.includes(
      "arquero"
    )
  ) {
    return "G";
  }

  if (
    value === "d" ||
    value.includes(
      "defender"
    ) ||
    value.includes(
      "defensa"
    )
  ) {
    return "D";
  }

  if (
    value === "m" ||
    value.includes(
      "midfielder"
    ) ||
    value.includes(
      "midfield"
    ) ||
    value.includes(
      "mediocamp"
    )
  ) {
    return "M";
  }

  if (
    value === "f" ||
    value.includes(
      "attacker"
    ) ||
    value.includes(
      "forward"
    ) ||
    value.includes(
      "delanter"
    )
  ) {
    return "F";
  }

  return null;
}

function parseGrid(
  grid:
    string | null | undefined
) {
  const value =
    String(
      grid ?? ""
    ).trim();

  const match =
    value.match(
      /^(\d+):(\d+)$/
    );

  if (!match) {
    return null;
  }

  const field =
    Number(
      match[1]
    );

  const slot =
    Number(
      match[2]
    );

  if (
    !Number.isFinite(
      field
    ) ||
    !Number.isFinite(
      slot
    )
  ) {
    return null;
  }

  return {
    field,
    slot,
  };
}

function sortedFields(
  lineSizes:
    Record<number, number>
) {
  return Object.keys(
    lineSizes
  )
    .map(Number)
    .filter(
      value =>
        Number.isFinite(
          value
        )
    )
    .sort(
      (a, b) =>
        a - b
    );
}

// =========================================================
// DEFENSA
// =========================================================

function defenderRole({
  slot,
  lineSize,
}: {
  slot: number;

  lineSize: number;
}):
  TacticalRole {
  /*
   * Línea de 3:
   *
   * CB - CB - CB
   */
  if (
    lineSize <= 3
  ) {
    return "centre_back";
  }

  /*
   * Línea de 4:
   *
   * LB - CB - CB - RB
   *
   * Línea de 5:
   *
   * LWB - CB - CB - CB - RWB
   *
   * Como todavía no tenemos rol
   * wing-back específico, los extremos
   * se aproximan a lateral.
   */
  if (
    slot === 1
  ) {
    return "left_back";
  }

  if (
    slot === lineSize
  ) {
    return "right_back";
  }

  return "centre_back";
}

// =========================================================
// ATAQUE
// =========================================================

function forwardRole({
  slot,
  lineSize,
}: {
  slot: number;

  lineSize: number;
}):
  TacticalRole {
  /*
   * Una punta:
   *
   * ST
   */
  if (
    lineSize === 1
  ) {
    return "attacker";
  }

  /*
   * Dos delanteros:
   *
   * ST - ST
   *
   * No inventamos LW/RW.
   */
  if (
    lineSize === 2
  ) {
    return "attacker";
  }

  /*
   * Tres o más:
   *
   * LW - ST - RW
   *
   * Para líneas mayores de tres,
   * conservamos extremos y tratamos
   * los interiores como atacantes.
   */
  if (
    slot === 1
  ) {
    return "left_wide";
  }

  if (
    slot === lineSize
  ) {
    return "right_wide";
  }

  return "attacker";
}

// =========================================================
// MEDIOCAMPO
// =========================================================

function midfielderRole({
  field,
  slot,
  lineSize,
  lineSizes,
}: {
  field: number;

  slot: number;

  lineSize: number;

  lineSizes:
    Record<number, number>;
}):
  TacticalRole {
  const fields =
    sortedFields(
      lineSizes
    );

  const index =
    fields.indexOf(
      field
    );

  if (
    index < 0
  ) {
    return "central_midfield";
  }

  const firstOutfieldField =
    fields[0];

  const lastField =
    fields[
      fields.length - 1
    ];

  const previousField =
    index > 0
      ? fields[
          index - 1
        ]
      : null;

  const previousLineSize =
    previousField !== null
      ? lineSizes[
          previousField
        ]
      : null;

  const laterFields =
    fields.filter(
      value =>
        value > field
    );

  /*
   * Caso de defensa de 3.
   *
   * Ej:
   * 3-4-3
   * 3-5-2
   *
   * Los jugadores exteriores de la
   * línea siguiente suelen funcionar
   * como carrileros.
   */
  if (
    previousLineSize === 3 &&
    (
      lineSize === 4 ||
      lineSize === 5
    )
  ) {
    if (
      slot === 1
    ) {
      return "left_back";
    }

    if (
      slot === lineSize
    ) {
      return "right_back";
    }

    return "central_midfield";
  }

  /*
   * Primer bloque de mediocampo estrecho.
   *
   * 4-2-3-1:
   *
   * XXXX
   *  XX     ← DM
   * XXX
   *  X
   *
   * 4-1-4-1:
   *
   * XXXX
   *  X      ← DM
   * XXXX
   *  X
   */
  if (
    index === 1 &&
    lineSize <= 2 &&
    laterFields.length >= 2
  ) {
    return "defensive_midfield";
  }

  /*
   * Mediocampista único justo detrás
   * de un delantero.
   *
   * Ejemplo aproximado:
   *
   * 4-4-1-1
   *
   * XXXX
   * XXXX
   *  X      ← AM
   *  X
   */
  if (
    lineSize === 1 &&
    field !==
      firstOutfieldField &&
    laterFields.length === 1
  ) {
    return "attacking_midfield";
  }

  /*
   * Línea de tres justo detrás
   * de un delantero.
   *
   * 4-2-3-1:
   *
   * LW - AM - RW
   */
  if (
    lineSize === 3 &&
    laterFields.length === 1 &&
    lineSizes[
      lastField
    ] === 1
  ) {
    if (
      slot === 1
    ) {
      return "left_wide";
    }

    if (
      slot === 3
    ) {
      return "right_wide";
    }

    return "attacking_midfield";
  }

  /*
   * Línea de cuatro o cinco.
   *
   * Extremos:
   * izquierda / derecha.
   *
   * Interiores:
   * mediocampistas centrales.
   */
  if (
    lineSize >= 4
  ) {
    if (
      slot === 1
    ) {
      return "left_wide";
    }

    if (
      slot === lineSize
    ) {
      return "right_wide";
    }

    return "central_midfield";
  }

  /*
   * 4-3-3 y otros mediocampos
   * de tres se mantienen como CM.
   */
  return "central_midfield";
}

// =========================================================
// API PÚBLICA
// =========================================================

export function classifyFormationGridRole({
  position,
  grid,
  lineSizes,
}: FormationRoleInput):
  TacticalRole {
  const generic =
    normalizeGenericPosition(
      position
    );

  /*
   * Portero es seguro incluso sin grid.
   */
  if (
    generic === "G"
  ) {
    return "goalkeeper";
  }

  const parsed =
    parseGrid(
      grid
    );

  /*
   * Para jugadores sin grid
   * —principalmente suplentes—
   * no inventamos un rol específico.
   */
  if (!parsed) {
    return "unknown";
  }

  const {
    field,
    slot,
  } =
    parsed;

  const lineSize =
    Number(
      lineSizes[
        field
      ]
    );

  if (
    !Number.isFinite(
      lineSize
    ) ||
    lineSize <= 0
  ) {
    return "unknown";
  }

  if (
    generic === "D"
  ) {
    return defenderRole({
      slot,
      lineSize,
    });
  }

  if (
    generic === "M"
  ) {
    return midfielderRole({
      field,
      slot,
      lineSize,
      lineSizes,
    });
  }

  if (
    generic === "F"
  ) {
    return forwardRole({
      slot,
      lineSize,
    });
  }

  return "unknown";
}