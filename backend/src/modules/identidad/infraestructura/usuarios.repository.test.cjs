const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const { crearUsuariosRepository } = require("./usuarios.repository.cjs");
const { CuentaDuplicadaError } = require("../dominio/errores.cjs");

function crearPoolFalso(respuestas = []) {
  const llamadas = [];
  let indice = 0;

  return {
    llamadas,
    async query(sql, valores) {
      llamadas.push({ sql, valores });
      const respuesta = respuestas[indice++];
      if (respuesta instanceof Error) {
        throw respuesta;
      }
      return respuesta ?? { rows: [] };
    }
  };
}

test("crear inserta el usuario y traduce código 23505 a CuentaDuplicadaError", async () => {
  const poolOk = crearPoolFalso([{ rows: [{ id: "1", correo: "ana@unsch.edu.pe", rol: "estudiante" }] }]);
  const repoOk = crearUsuariosRepository(poolOk);

  const creado = await repoOk.crear({
    correo: "ana@unsch.edu.pe",
    hashClave: "hash",
    rol: "estudiante",
    nombre: "Ana Quispe",
    codigoEstudiante: "20180123",
    carrera: "Ingeniería de Sistemas",
    ciclo: 8,
    creditosAprobados: 180
  });

  assert.equal(creado.id, "1");
  assert.match(poolOk.llamadas[0].sql, /INSERT INTO identidad\.usuarios/);
  assert.equal(poolOk.llamadas[0].valores.length, 10);

  const errorDuplicado = Object.assign(new Error("unique"), { code: "23505" });
  const repoDup = crearUsuariosRepository(crearPoolFalso([errorDuplicado]));
  await assert.rejects(
    repoDup.crear({ correo: "ana@unsch.edu.pe", hashClave: "h", rol: "estudiante", nombre: "Ana" }),
    CuentaDuplicadaError
  );

  const errorBd = Object.assign(new Error("db down"), { code: "08006" });
  const repoErr = crearUsuariosRepository(crearPoolFalso([errorBd]));
  await assert.rejects(
    repoErr.crear({ correo: "ana@unsch.edu.pe", hashClave: "h", rol: "estudiante", nombre: "Ana" }),
    /db down/
  );
});

test("actualizarPerfilAcademico, reportes y verificación ejecutan consultas parametrizadas", async () => {
  const pdf = Buffer.from("%PDF-1.4");
  const pool = crearPoolFalso([
    { rows: [{ id: "1", carrera: "Sistemas", ciclo: 9, creditosAprobados: 190 }] },
    { rows: [] },
    { rows: [] },
    { rows: [{ contenido: pdf }] },
    { rows: [] },
    { rows: [{ id: "1", creditosVerificados: true }] },
    { rows: [] }
  ]);
  const repo = crearUsuariosRepository(pool);

  const actualizado = await repo.actualizarPerfilAcademico("1", {
    carrera: "Sistemas",
    ciclo: 9,
    creditosAprobados: 190
  });
  assert.equal(actualizado.ciclo, 9);
  assert.equal(await repo.actualizarPerfilAcademico("99", { carrera: "X", ciclo: 1, creditosAprobados: 0 }), null);

  await repo.guardarReporte("1", pdf);
  assert.match(pool.llamadas[2].sql, /ON CONFLICT \(usuario_id\) DO UPDATE/);

  assert.equal(await repo.obtenerReporte("1"), pdf);
  assert.equal(await repo.obtenerReporte("2"), null);

  const verificado = await repo.verificarCreditos({ id: "1", creditos: 190, coordinadorId: "5" });
  assert.equal(verificado.creditosVerificados, true);
  assert.equal(await repo.verificarCreditos({ id: "9", creditos: 190, coordinadorId: "5" }), null);
});

test("listarEstudiantes, buscarPorIds, buscarPorCorreo y buscarPorId manejan datos y entradas inválidas", async () => {
  const pool = crearPoolFalso([
    { rows: [{ id: "1", nombre: "Ana" }] },
    { rows: [{ n: 12 }] },
    { rows: [{ id: "1" }, { id: "2" }] },
    { rows: [{ id: "1", hashClave: "h" }] },
    { rows: [] },
    { rows: [{ id: "1", hashClave: "h" }] },
    { rows: [] }
  ]);
  const repo = crearUsuariosRepository(pool);

  const lista = await repo.listarEstudiantes({ estado: "pendientes", limite: 20, desplazamiento: 0 });
  assert.deepEqual(lista, { items: [{ id: "1", nombre: "Ana" }], total: 12 });

  assert.deepEqual(await repo.buscarPorIds(["abc", ""]), []);
  assert.equal(pool.llamadas.length, 2);

  const varios = await repo.buscarPorIds(["1", "invalido", "2"]);
  assert.equal(varios.length, 2);
  assert.deepEqual(pool.llamadas[2].valores, ["{1,2}"]);

  assert.equal((await repo.buscarPorCorreo("ana@unsch.edu.pe")).id, "1");
  assert.equal(await repo.buscarPorCorreo("nadie@unsch.edu.pe"), null);

  assert.equal(await repo.buscarPorId("no-es-numero"), null);
  assert.equal((await repo.buscarPorId("1")).id, "1");
  assert.equal(await repo.buscarPorId("99"), null);
});
