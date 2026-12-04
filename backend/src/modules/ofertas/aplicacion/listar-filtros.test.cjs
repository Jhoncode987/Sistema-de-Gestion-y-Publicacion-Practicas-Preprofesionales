const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const { crearListarFiltros } = require("./listar-filtros.cjs");
const { MODALIDADES } = require("../dominio/oferta.cjs");

test("devuelve las carreras vigentes del repositorio y las modalidades permitidas", async () => {
  const ofertasRepository = {
    async listarCarreras() {
      return ["Ingeniería Civil", "Ingeniería de Sistemas"];
    }
  };

  const listarFiltros = crearListarFiltros(ofertasRepository);
  const resultado = await listarFiltros();

  assert.deepEqual(resultado, {
    carreras: ["Ingeniería Civil", "Ingeniería de Sistemas"],
    modalidades: MODALIDADES
  });
});
