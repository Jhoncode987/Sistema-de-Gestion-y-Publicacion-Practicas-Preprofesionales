const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const { crearOfertasRouter } = require("./ofertas.routes.cjs");
const { crearCoordinacionRouter } = require("./coordinacion.routes.cjs");

function listarRutas(router) {
  return router.stack
    .filter((capa) => capa.route)
    .map((capa) => ({
      ruta: capa.route.path,
      metodos: Object.keys(capa.route.methods),
      manejadores: capa.route.stack.length
    }));
}

test("ofertas.routes registra las rutas esperadas y aplica el middleware de empresa donde corresponde", () => {
  const soloEmpresa = (req, res, next) => next();
  const noop = async () => ({});
  const router = crearOfertasRouter({
    soloEmpresa,
    listarOfertas: noop,
    listarFiltros: noop,
    publicarOferta: noop,
    listarMisOfertas: noop,
    cerrarMiOferta: noop
  });

  assert.deepEqual(listarRutas(router), [
    { ruta: "/filtros", metodos: ["get"], manejadores: 1 },
    { ruta: "/mias", metodos: ["get"], manejadores: 2 },
    { ruta: "/", metodos: ["get"], manejadores: 1 },
    { ruta: "/", metodos: ["post"], manejadores: 2 },
    { ruta: "/:id/cerrar", metodos: ["post"], manejadores: 2 }
  ]);
});

test("coordinacion.routes registra todas las rutas de revisión y cierre institucional", () => {
  const noop = async () => ({});
  const router = crearCoordinacionRouter({
    listarPendientes: noop,
    decidirEmpresa: noop,
    decidirOferta: noop,
    cerrarOferta: noop
  });

  assert.deepEqual(listarRutas(router), [
    { ruta: "/pendientes", metodos: ["get"], manejadores: 1 },
    { ruta: "/empresas/:id/aprobar", metodos: ["post"], manejadores: 1 },
    { ruta: "/empresas/:id/rechazar", metodos: ["post"], manejadores: 1 },
    { ruta: "/ofertas/:id/aprobar", metodos: ["post"], manejadores: 1 },
    { ruta: "/ofertas/:id/rechazar", metodos: ["post"], manejadores: 1 },
    { ruta: "/ofertas/:id/cerrar", metodos: ["post"], manejadores: 1 }
  ]);
});
