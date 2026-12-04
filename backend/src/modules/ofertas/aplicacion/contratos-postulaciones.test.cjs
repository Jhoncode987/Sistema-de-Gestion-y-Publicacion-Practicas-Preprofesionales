const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const {
  crearContratosParaPostulaciones,
  MOTIVO_CUPO_LLENO
} = require("./contratos-postulaciones.cjs");

test("la fachada delega las cuatro operaciones al repositorio de ofertas", async () => {
  const llamadas = [];
  const ofertasRepository = {
    async obtenerOfertaParaPostular(id) {
      llamadas.push(["paraPostular", id]);
      return { id, vigente: true };
    },
    async obtenerOfertasPorIds(ids) {
      llamadas.push(["porIds", ids]);
      return [{ id: "1" }, { id: "2" }];
    },
    async obtenerOfertaDePropietario(usuarioId, ofertaId) {
      llamadas.push(["propietario", usuarioId, ofertaId]);
      return { id: ofertaId, vacantes: 2 };
    },
    async cerrarOfertaPorCupoLleno(id, motivo) {
      llamadas.push(["cerrarCupo", id, motivo]);
      return { id, estado: "cerrada" };
    }
  };

  const contratos = crearContratosParaPostulaciones({ ofertasRepository });

  assert.deepEqual(await contratos.obtenerOfertaParaPostular("10"), { id: "10", vigente: true });
  assert.deepEqual(await contratos.obtenerOfertasPorIds(["1", "2"]), [{ id: "1" }, { id: "2" }]);
  assert.deepEqual(await contratos.obtenerOfertaDeEmpresaUsuario("5", "10"), { id: "10", vacantes: 2 });
  assert.deepEqual(await contratos.cerrarPorCupoLleno("10"), { id: "10", estado: "cerrada" });

  assert.deepEqual(llamadas, [
    ["paraPostular", "10"],
    ["porIds", ["1", "2"]],
    ["propietario", "5", "10"],
    ["cerrarCupo", "10", MOTIVO_CUPO_LLENO]
  ]);
});
