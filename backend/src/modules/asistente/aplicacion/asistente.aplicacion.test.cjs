const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const { crearConsultarAsistente } = require("./consultar-asistente.cjs");
const { crearIndexarDocumento } = require("./indexar-documento.cjs");
const { crearLimitadorConsultas } = require("./limitador-consultas.cjs");
const { crearListarOfertas } = require("../../ofertas/aplicacion/listar-ofertas.cjs");
const {
  PreguntaInvalidaError,
  AccesoDenegadoError,
  DemasiadasConsultasError
} = require("../dominio/errores.cjs");

const VECTOR_PRUEBA = Array(4).fill(0.25);

test("consultarAsistente recupera Top-5 fragmentos, deduplica fuentes y no consulta ofertas si no aplica", async () => {
  let llamadasOfertas = 0;
  let promptRecibido = null;

  const consultar = crearConsultarAsistente({
    embeddingsPuerto: {
      async generarEmbedding(texto, opts) {
        assert.equal(opts.tipoTarea, "RETRIEVAL_QUERY");
        return VECTOR_PRUEBA;
      }
    },
    vectoresRepo: {
      async buscarSimilares(vec, { limite }) {
        assert.deepEqual(vec, VECTOR_PRUEBA);
        assert.equal(limite, 5);
        return [
          { id: "1", titulo: "Reglamento", fuente: "docs-rag/r.md", seccion: "Requisitos", contenido: "160 créditos", similitud: 0.9123 },
          { id: "2", titulo: "Reglamento", fuente: "docs-rag/r.md", seccion: "Requisitos", contenido: "Correo @unsch.edu.pe", similitud: 0.85 }
        ];
      }
    },
    llmPuerto: {
      async generarRespuesta(prompts) {
        promptRecibido = prompts;
        return "Necesitas 160 créditos [Requisitos].";
      }
    },
    fachadaOfertas: {
      async listarVigentes() {
        llamadasOfertas++;
        return { items: [] };
      }
    },
    limitador: crearLimitadorConsultas({ maximo: 5 })
  });

  const r = await consultar("10", { pregunta: "¿Cuántos créditos mínimos se exigen?" });
  assert.equal(r.respuesta, "Necesitas 160 créditos [Requisitos].");
  assert.equal(r.ofertasConsultadas, 0);
  assert.equal(llamadasOfertas, 0);
  assert.equal(r.fuentes.length, 1);
  assert.equal(r.fuentes[0].similitud, 0.912);
  assert.match(promptRecibido.userPrompt, /160 créditos/);
});

test("consultarAsistente incluye ofertas vigentes cuando la pregunta trata sobre vacantes/ofertas", async () => {
  const consultar = crearConsultarAsistente({
    embeddingsPuerto: { async generarEmbedding() { return VECTOR_PRUEBA; } },
    vectoresRepo: { async buscarSimilares() { return []; } },
    llmPuerto: {
      async generarRespuesta({ userPrompt }) {
        assert.match(userPrompt, /Practicante QA/);
        return "Hay 1 oferta vigente [Ofertas vigentes].";
      }
    },
    fachadaOfertas: {
      async listarVigentes() {
        return {
          items: [{
            titulo: "Practicante QA", empresa: "Acme", carrera: "Sistemas",
            modalidad: "remota", ciclo_minimo: 8, creditos_minimos: 160, vacantes: 2, fecha_limite: "2026-12-31"
          }]
        };
      }
    }
  });

  const r = await consultar("10", { pregunta: "¿Qué ofertas remotas vigentes hay?" });
  assert.equal(r.ofertasConsultadas, 1);
  assert.equal(r.fuentes.at(-1).seccion, "Ofertas vigentes");
});

test("consultarAsistente integra con el caso de uso real listarOfertas (parámetros string y Date de PostgreSQL)", async () => {
  const listarOfertas = crearListarOfertas({
    async listarPublicadas(consulta) {
      assert.equal(consulta.page, 1);
      assert.equal(consulta.pageSize, 20);
      return {
        total: 1,
        items: [{
          id: "5",
          titulo: "Practicante Remoto Node",
          empresa: "UNSCH Labs",
          carrera: "Ingeniería de Sistemas",
          modalidad: "remota",
          ciclo_minimo: 8,
          creditos_minimos: 160,
          vacantes: 3,
          fecha_limite: new Date("2026-12-30T00:00:00.000Z")
        }]
      };
    }
  });

  const consultar = crearConsultarAsistente({
    embeddingsPuerto: { async generarEmbedding() { return VECTOR_PRUEBA; } },
    vectoresRepo: { async buscarSimilares() { return []; } },
    llmPuerto: {
      async generarRespuesta({ userPrompt }) {
        assert.match(userPrompt, /Practicante Remoto Node/);
        assert.match(userPrompt, /2026-12-30/);
        return "Existe la oferta Practicante Remoto Node [Ofertas vigentes].";
      }
    },
    fachadaOfertas: {
      listarVigentes: () => listarOfertas({ page: "1", pageSize: "20" })
    }
  });

  const r = await consultar("10", { pregunta: "¿Qué ofertas remotas hay disponibles?" });
  assert.equal(r.ofertasConsultadas, 1);
  assert.match(r.respuesta, /Practicante Remoto Node/);
});

test("consultarAsistente aplica validación y rate limit por usuario", async () => {
  let ahora = 1000;
  const limitador = crearLimitadorConsultas({ maximo: 2, ventanaMs: 10000, ahora: () => ahora });
  const consultar = crearConsultarAsistente({
    embeddingsPuerto: { async generarEmbedding() { return VECTOR_PRUEBA; } },
    vectoresRepo: { async buscarSimilares() { return []; } },
    llmPuerto: { async generarRespuesta() { return "ok"; } },
    limitador
  });

  await assert.rejects(consultar("7", { pregunta: "a" }), PreguntaInvalidaError);
  await consultar("7", { pregunta: "Consulta uno válida" });
  await consultar("7", { pregunta: "Consulta dos válida" });
  await assert.rejects(consultar("7", { pregunta: "Consulta tres bloqueada" }), DemasiadasConsultasError);

  ahora += 11000;
  const ok = await consultar("7", { pregunta: "Consulta tras expirar ventana" });
  assert.equal(ok.respuesta, "ok");
});

test("indexarDocumento exige coordinador, omite sin cambios y reindexa con embeddings", async () => {
  const guardados = [];
  let existente = null;
  const indexar = crearIndexarDocumento({
    obtenerPerfilUsuario: async (id) => (id === "1" ? { id: "1", rol: "coordinador" } : { id, rol: "estudiante" }),
    embeddingsPuerto: {
      async generarEmbedding(txt, opts) {
        assert.equal(opts.tipoTarea, "RETRIEVAL_DOCUMENT");
        return VECTOR_PRUEBA;
      }
    },
    vectoresRepo: {
      async buscarPorFuente() { return existente; },
      async reemplazarDocumento(doc) {
        guardados.push(doc);
        existente = { id: "42", titulo: doc.titulo, fuente: doc.fuente, hashContenido: doc.hashContenido };
        return existente;
      }
    }
  });

  const entrada = {
    titulo: "Reglamento UNSCH",
    fuente: "docs-rag/reglamento.md",
    contenido: "# Reglamento\n\n## Requisitos\nMínimo 160 créditos aprobados y correo @unsch.edu.pe."
  };

  await assert.rejects(indexar("2", entrada), AccesoDenegadoError);

  const primero = await indexar("1", entrada);
  assert.equal(primero.documentoId, "42");
  assert.equal(primero.omitido, false);
  assert.equal(primero.fragmentosIndexados, 1);
  assert.equal(guardados.length, 1);

  const repetido = await indexar("1", entrada);
  assert.equal(repetido.omitido, true);
  assert.equal(repetido.fragmentosIndexados, 0);

  const forzado = await indexar("1", { ...entrada, forzar: true });
  assert.equal(forzado.omitido, false);
  assert.equal(guardados.length, 2);
});
