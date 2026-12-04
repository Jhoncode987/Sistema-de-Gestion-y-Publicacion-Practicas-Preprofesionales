const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const { crearPostulacionesRouter } = require("./postulaciones.routes.cjs");

test("postulaciones.routes monta las 9 rutas con sus middlewares de rol", () => {
  const mw = (req, res, next) => next();
  const noop = async () => ({});
  const router = crearPostulacionesRouter({
    soloEstudiante: mw,
    soloEmpresa: mw,
    empresaOCoordinador: mw,
    soloCoordinador: mw,
    postular: noop,
    listarMisPostulaciones: noop,
    retirarPostulacion: noop,
    listarPostulantes: noop,
    decidirPostulacion: { aceptar: noop, rechazar: noop },
    finalizarPractica: noop,
    asignarAsesor: noop,
    verPostulacionesCoordinacion: noop
  });

  const rutas = router.stack
    .filter((c) => c.route)
    .map((c) => [Object.keys(c.route.methods)[0], c.route.path, c.route.stack.length]);

  assert.deepEqual(rutas, [
    ["post", "/", 2],
    ["get", "/mias", 2],
    ["post", "/:id/retirar", 2],
    ["get", "/oferta/:ofertaId", 2],
    ["post", "/:id/aceptar", 2],
    ["post", "/:id/rechazar", 2],
    ["get", "/coordinacion", 2],
    ["put", "/:id/asesor", 2],
    ["post", "/:id/finalizar", 2]
  ]);
});
