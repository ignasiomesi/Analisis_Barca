import assert from "node:assert/strict";

import {
  classifyFormationGridRole,
} from "../../src/lib/tactics/formation-role.ts";

let passed = 0;

function test(
  name,
  callback
) {
  try {
    callback();

    passed += 1;

    console.log(
      `✅ ${name}`
    );
  } catch (error) {
    console.error(
      `❌ ${name}`
    );

    throw error;
  }
}

// =========================================================
// 4-3-3 · BARCELONA
// =========================================================

const barca433 = {
  2: 4,
  3: 3,
  4: 3,
};

test(
  "4-3-3 · lateral izquierdo",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position: "D",
        grid: "2:1",
        lineSizes:
          barca433,
      }),
      "left_back"
    );
  }
);

test(
  "4-3-3 · centrales",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position: "D",
        grid: "2:2",
        lineSizes:
          barca433,
      }),
      "centre_back"
    );

    assert.equal(
      classifyFormationGridRole({
        position: "D",
        grid: "2:3",
        lineSizes:
          barca433,
      }),
      "centre_back"
    );
  }
);

test(
  "4-3-3 · lateral derecho",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position: "D",
        grid: "2:4",
        lineSizes:
          barca433,
      }),
      "right_back"
    );
  }
);

test(
  "4-3-3 · mediocampistas centrales",
  () => {
    for (
      const grid
      of [
        "3:1",
        "3:2",
        "3:3",
      ]
    ) {
      assert.equal(
        classifyFormationGridRole({
          position: "M",
          grid,
          lineSizes:
            barca433,
        }),
        "central_midfield"
      );
    }
  }
);

test(
  "4-3-3 · extremo izquierdo",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position: "F",
        grid: "4:1",
        lineSizes:
          barca433,
      }),
      "left_wide"
    );
  }
);

test(
  "4-3-3 · delantero centro",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position: "F",
        grid: "4:2",
        lineSizes:
          barca433,
      }),
      "attacker"
    );
  }
);

test(
  "4-3-3 · extremo derecho",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position: "F",
        grid: "4:3",
        lineSizes:
          barca433,
      }),
      "right_wide"
    );
  }
);

// =========================================================
// 4-2-3-1 · SEVILLA
// =========================================================

const sevilla4231 = {
  2: 4,
  3: 2,
  4: 3,
  5: 1,
};

test(
  "4-2-3-1 · doble pivote",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position: "M",
        grid: "3:1",
        lineSizes:
          sevilla4231,
      }),
      "defensive_midfield"
    );

    assert.equal(
      classifyFormationGridRole({
        position: "M",
        grid: "3:2",
        lineSizes:
          sevilla4231,
      }),
      "defensive_midfield"
    );
  }
);

test(
  "4-2-3-1 · línea de tres ofensiva",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position: "M",
        grid: "4:1",
        lineSizes:
          sevilla4231,
      }),
      "left_wide"
    );

    assert.equal(
      classifyFormationGridRole({
        position: "M",
        grid: "4:2",
        lineSizes:
          sevilla4231,
      }),
      "attacking_midfield"
    );

    assert.equal(
      classifyFormationGridRole({
        position: "M",
        grid: "4:3",
        lineSizes:
          sevilla4231,
      }),
      "right_wide"
    );
  }
);

test(
  "4-2-3-1 · delantero",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position: "F",
        grid: "5:1",
        lineSizes:
          sevilla4231,
      }),
      "attacker"
    );
  }
);

// =========================================================
// PORTERO / SUPLENTE
// =========================================================

test(
  "portero sin necesidad de grid",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position:
          "Goalkeeper",
        grid: null,
        lineSizes: {},
      }),
      "goalkeeper"
    );
  }
);

test(
  "suplente sin grid no recibe rol inventado",
  () => {
    assert.equal(
      classifyFormationGridRole({
        position:
          "Defender",
        grid: null,
        lineSizes:
          barca433,
      }),
      "unknown"
    );
  }
);

console.log("");
console.log(
  `${passed}/12 tests pasaron ✅`
);