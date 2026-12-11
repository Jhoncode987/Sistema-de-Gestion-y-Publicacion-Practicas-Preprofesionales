const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const { crearManejadores, obtenerIdentificadorConsulta } = require("./asistente.manejadores.cjs");
const { crearAsistenteRouter } = require("./asistente.routes.cjs");
const {
  PreguntaInvalidaError,
  DocumentoInvalidoError,
  AccesoDenegadoError,
  DemasiadasConsultasError,
  ServicioIaNoDisponibleError
} = require("../dominio/errores.cjs");

function respuestaFalsa() {
  return {
    estado: 200,
    cuerpo: undefined,
    status(n) { this.estado = n; return this; },
    json(c) { this.cuerpo = c; return this; }
  };
}

test("manejadores soportan consultas autenticadas (usuario:id) y anónimas (ip) e indexar con coordinador", async () => {
  const m = crearManejadores({
    consultarAsistente: async (identificador, body) => ({
      respuesta: `ok:${identificador}:${body.pregunta}`,
      fuentes: []
    }),
    indexarDocumento: async (uid, body) => ({
      documentoId: "1",
      titulo: body.titulo,
      fragmentosIndexados: 3,
      omitido: false
    })
  });

  // Consulta autenticada
  let res = respuestaFalsa();
  await m.consultar({ usuario: { id: "7" }, ip: "10.0.0.1", body: { pregunta: "hola" } }, res);
  assert.equal(res.estado, 200);
  assert.equal(res.cuerpo.respuesta, "ok:usuario:7:hola");

  // Consulta anónima (usa req.ip para rate limit)
  res = respuestaFalsa();
  await m.consultar({ ip: "190.12.34.56", body: { pregunta: "créditos" } }, res);
  assert.equal(res.estado, 200);
  assert.equal(res.cuerpo.respuesta, "ok:ip:190.12.34.56:créditos");

  // Fallbacks de identificador
  assert.equal(obtenerIdentificadorConsulta({ socket: { remoteAddress: "127.0.0.1" } }), "ip:127.0.0.1");
  assert.equal(obtenerIdentificadorConsulta({}), "ip:anonimo");

  // Indexar (coordinador)
  res = respuestaFalsa();
  await m.indexar({ usuario: { id: "1" }, body: { titulo: "Doc" } }, res);
  assert.equal(res.estado, 201);
  assert.equal(res.cuerpo.documentoId, "1");
});

test("errores del módulo asistente se traducen al código HTTP correcto sin filtrar detalles internos", async () => {
  const casos = [
    [new PreguntaInvalidaError(), 400, "PREGUNTA_INVALIDA"],
    [new DocumentoInvalidoError(), 400, "DOCUMENTO_INVALIDO"],
    [new AccesoDenegadoError(), 403, "ACCESO_DENEGADO"],
    [new DemasiadasConsultasError(), 429, "DEMASIADAS_CONSULTAS"],
    [new ServicioIaNoDisponibleError(), 503, "SERVICIO_IA_NO_DISPONIBLE"],
    [Object.assign(new Error("sql secreto"), { code: "ECONNREFUSED" }), 503, "SERVICIO_NO_DISPONIBLE"]
  ];

  const silencio = console.error;
  console.error = () => {};
  try {
    for (const [err, estadoEsperado, codigoEsperado] of casos) {
      const falla = async () => { throw err; };
      const m = crearManejadores({ consultarAsistente: falla, indexarDocumento: falla });

      for (const accion of ["consultar", "indexar"]) {
        const res = respuestaFalsa();
        await m[accion]({ usuario: { id: "1" }, ip: "127.0.0.1", body: {} }, res);
        assert.equal(res.estado, estadoEsperado);
        assert.equal(res.cuerpo.codigo, codigoEsperado);
        assert.ok(!JSON.stringify(res.cuerpo).includes("secreto"));
      }
    }
  } finally {
    console.error = silencio;
  }
});

test("asistente.routes monta /consultar con auth opcional (o público) e /indexar con autenticar + soloCoordinador", () => {
  const mw = (req, res, next) => next();
  const noop = async () => ({});

  const conOpcional = crearAsistenteRouter({
    autenticar: mw,
    autenticarOpcional: mw,
    soloCoordinador: mw,
    consultarAsistente: noop,
    indexarDocumento: noop
  });

  const rutasConOpcional = conOpcional.stack
    .filter((c) => c.route)
    .map((c) => [Object.keys(c.route.methods)[0], c.route.path, c.route.stack.length]);

  assert.deepEqual(rutasConOpcional, [
    ["post", "/consultar", 2],
    ["post", "/indexar", 3]
  ]);

  const sinOpcional = crearAsistenteRouter({
    autenticar: mw,
    soloCoordinador: mw,
    consultarAsistente: noop,
    indexarDocumento: noop
  });

  const rutasSinOpcional = sinOpcional.stack
    .filter((c) => c.route)
    .map((c) => [Object.keys(c.route.methods)[0], c.route.path, c.route.stack.length]);

  assert.deepEqual(rutasSinOpcional, [
    ["post", "/consultar", 1],
    ["post", "/indexar", 3]
  ]);
});
