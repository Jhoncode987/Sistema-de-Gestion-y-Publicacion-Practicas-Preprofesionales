const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const { crearPostulacionesRepository } = require("./postulaciones.repository.cjs");

function crearPool(respuestas = [], clienteFalso = null) {
  const llamadas = [];
  let i = 0;

  return {
    llamadas,
    async query(sql, valores) {
      llamadas.push({ sql, valores });
      const r = respuestas[i++];
      if (r instanceof Error) throw r;
      return r ?? { rows: [], rowCount: 0 };
    },
    async connect() {
      return clienteFalso;
    }
  };
}

function crearCliente(respuestas = []) {
  const llamadas = [];
  let i = 0;
  let liberado = false;

  return {
    llamadas,
    get liberado() {
      return liberado;
    },
    async query(sql, valores) {
      llamadas.push({ sql, valores });
      const r = respuestas[i++];
      if (r instanceof Error) throw r;
      return r ?? { rows: [] };
    },
    release() {
      liberado = true;
    }
  };
}

test("operaciones CRUD y de estado sobre postulaciones ejecutan SQL esperado", async () => {
  const fila = { id: "10", ofertaId: "2", estudianteId: "7", estado: "pendiente" };
  const pool = crearPool([
    { rows: [fila] },
    { rows: [] },
    { rows: [fila] },
    { rows: [] },
    { rows: [{ estado: "pendiente", n: 3 }] },
    { rows: [fila] },
    { rows: [{ n: 1 }] },
    { rows: [fila] },
    { rows: [fila] },
    { rows: [{ ...fila, estado: "retirada" }] },
    { rows: [] },
    { rows: [{ ...fila, estado: "finalizada" }] },
    { rows: [] },
    { rows: [{ ...fila, asesorNombre: "Ing. Pérez" }] },
    { rows: [] },
    { rows: [{ ...fila, estado: "rechazada" }] },
    { rows: [] },
    { rows: [{ "?column?": 1 }] },
    { rows: [] },
    { rowCount: 4 }
  ]);
  const repo = crearPostulacionesRepository(pool);

  assert.deepEqual(await repo.crear({ ofertaId: "2", estudianteId: "7" }), fila);
  assert.equal(await repo.crear({ ofertaId: "2", estudianteId: "7" }), null);

  assert.deepEqual(await repo.obtener("10"), fila);
  assert.equal(await repo.obtener("99"), null);

  assert.deepEqual(await repo.contarPorEstado(), [{ estado: "pendiente", n: 3 }]);
  assert.deepEqual(await repo.listarTodas({ estado: "pendiente", limite: 20, desplazamiento: 0 }), {
    items: [fila],
    total: 1
  });
  assert.deepEqual(await repo.listarPorEstudiante("7"), [fila]);
  assert.deepEqual(await repo.listarPorOferta("2"), [fila]);

  assert.equal((await repo.retirar({ id: "10", estudianteId: "7" })).estado, "retirada");
  assert.equal(await repo.retirar({ id: "10", estudianteId: "9" }), null);

  assert.equal((await repo.finalizar("10")).estado, "finalizada");
  assert.equal(await repo.finalizar("99"), null);

  assert.equal((await repo.asignarAsesor({ id: "10", nombre: "Ing. Pérez" })).asesorNombre, "Ing. Pérez");
  assert.equal(await repo.asignarAsesor({ id: "99", nombre: "Ing. Pérez" }), null);

  assert.equal((await repo.rechazar({ id: "10", motivo: "perfil" })).estado, "rechazada");
  assert.equal(await repo.rechazar({ id: "99", motivo: null }), null);

  assert.equal(await repo.tieneAceptada("7"), true);
  assert.equal(await repo.tieneAceptada("8"), false);

  assert.equal(await repo.rechazarPendientesDeOferta("2", "Cupo lleno"), 4);
});

test("aceptar usa candados consultivos y cubre YA_ACEPTADO, SIN_CUPO, TRANSICION, ACEPTADA y rollback", async () => {
  const params = { id: "10", ofertaId: "2", estudianteId: "7", vacantes: 2 };

  // 1. YA_ACEPTADO
  const c1 = crearCliente([
    {}, {}, {}, // BEGIN + 2 locks
    { rows: [{ "?column?": 1 }] }, // yaAceptado
    {} // ROLLBACK
  ]);
  assert.deepEqual(await crearPostulacionesRepository(crearPool([], c1)).aceptar(params), {
    resultado: "YA_ACEPTADO"
  });
  assert.equal(c1.liberado, true);
  assert.match(c1.llamadas[1].sql, /pg_advisory_xact_lock\(\$1::bigint\)/);
  assert.match(c1.llamadas[2].sql, /pg_advisory_xact_lock\(-\(\$1::bigint\)\)/);

  // 2. SIN_CUPO
  const c2 = crearCliente([
    {}, {}, {},
    { rows: [] },
    { rows: [{ n: 2 }] },
    {}
  ]);
  assert.deepEqual(await crearPostulacionesRepository(crearPool([], c2)).aceptar(params), {
    resultado: "SIN_CUPO"
  });
  assert.equal(c2.liberado, true);

  // 3. TRANSICION
  const c3 = crearCliente([
    {}, {}, {},
    { rows: [] },
    { rows: [{ n: 0 }] },
    { rows: [] },
    {}
  ]);
  assert.deepEqual(await crearPostulacionesRepository(crearPool([], c3)).aceptar(params), {
    resultado: "TRANSICION"
  });
  assert.equal(c3.liberado, true);

  // 4. ACEPTADA
  const aceptada = { id: "10", estado: "aceptada" };
  const c4 = crearCliente([
    {}, {}, {},
    { rows: [] },
    { rows: [{ n: 1 }] },
    { rows: [aceptada] },
    { rows: [{ "?column?": 1 }, { "?column?": 1 }] },
    {} // COMMIT
  ]);
  assert.deepEqual(await crearPostulacionesRepository(crearPool([], c4)).aceptar(params), {
    resultado: "ACEPTADA",
    retiradas: 2,
    postulacion: aceptada,
    aceptadas: 2
  });
  assert.equal(c4.llamadas.at(-1).sql, "COMMIT");
  assert.equal(c4.liberado, true);

  // 5. Error -> ROLLBACK y release
  const c5 = crearCliente([{}, new Error("deadlock"), {}]);
  await assert.rejects(
    crearPostulacionesRepository(crearPool([], c5)).aceptar(params),
    /deadlock/
  );
  assert.equal(c5.llamadas.at(-1).sql, "ROLLBACK");
  assert.equal(c5.liberado, true);
});
