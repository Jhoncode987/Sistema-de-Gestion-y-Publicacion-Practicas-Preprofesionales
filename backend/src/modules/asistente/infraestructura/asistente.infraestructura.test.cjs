const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const { crearVectoresRepository, formatearVector } = require("./vectores.repository.cjs");
const { crearAdaptadorGemini, calcularHashSha256 } = require("./gemini.adapter.cjs");
const { ServicioIaNoDisponibleError } = require("../dominio/errores.cjs");

test("formatearVector valida dimensión y valores finitos", () => {
  assert.equal(formatearVector([0.1, -0.2, 0.3], 3), "[0.1,-0.2,0.3]");
  assert.throws(() => formatearVector([1, 2], 3), /exactamente 3/);
  assert.throws(() => formatearVector([1, Number.NaN, 3], 3), /no numéricos/);
});

test("vectores.repository ejecuta upsert transaccional, rollback en error y búsqueda coseno <=>", async () => {
  const consultasPool = [];
  const consultasCliente = [];
  let liberado = false;

  const cliente = {
    async query(sql, valores) {
      consultasCliente.push({ sql, valores });
      if (sql.includes("INSERT INTO asistente.documentos")) {
        return { rows: [{ id: "9", titulo: "Reglamento", fuente: "docs-rag/r.md", hashContenido: "abc" }] };
      }
      return { rows: [] };
    },
    release() { liberado = true; }
  };

  const pool = {
    async connect() { return cliente; },
    async query(sql, valores) {
      consultasPool.push({ sql, valores });
      if (sql.includes("FROM asistente.documentos")) {
        return { rows: [{ id: "9", titulo: "Reglamento", fuente: "docs-rag/r.md", hashContenido: "abc" }] };
      }
      return {
        rows: [{ id: "1", titulo: "Reglamento", fuente: "docs-rag/r.md", seccion: "Requisitos", contenido: "160", similitud: 0.92 }]
      };
    }
  };

  const repo = crearVectoresRepository(pool, { dimension: 3 });

  const doc = await repo.buscarPorFuente("docs-rag/r.md");
  assert.equal(doc.id, "9");

  const guardado = await repo.reemplazarDocumento({
    titulo: "Reglamento",
    fuente: "docs-rag/r.md",
    hashContenido: "abc",
    fragmentos: [{ indice: 0, seccion: "Requisitos", contenido: "160", embedding: [0.1, 0.2, 0.3] }]
  });
  assert.equal(guardado.id, "9");
  assert.equal(consultasCliente[0].sql, "BEGIN");
  assert.equal(consultasCliente.at(-1).sql, "COMMIT");
  assert.equal(liberado, true);

  const similares = await repo.buscarSimilares([0.1, 0.2, 0.3], { limite: 5 });
  assert.equal(similares.length, 1);
  assert.match(consultasPool[1].sql, /<=> \$1::vector/);
  assert.deepEqual(consultasPool[1].valores, ["[0.1,0.2,0.3]", 5]);

  // Error en transacción -> ROLLBACK y release
  let rollbackHecho = false;
  let liberadoErr = false;
  const repoErr = crearVectoresRepository({
    async connect() {
      return {
        async query(sql) {
          if (sql === "ROLLBACK") { rollbackHecho = true; return {}; }
          if (sql.includes("INSERT INTO asistente.documentos")) throw new Error("pg fail");
          return {};
        },
        release() { liberadoErr = true; }
      };
    }
  }, { dimension: 3 });

  await assert.rejects(
    repoErr.reemplazarDocumento({ titulo: "T", fuente: "f", hashContenido: "h", fragmentos: [] }),
    /pg fail/
  );
  assert.equal(rollbackHecho, true);
  assert.equal(liberadoErr, true);
});

test("gemini.adapter devuelve 503 controlado si falta GEMINI_API_KEY o falla la API remota", async () => {
  const sinClave = crearAdaptadorGemini({ apiKey: "" });
  await assert.rejects(sinClave.generarEmbedding("hola"), ServicioIaNoDisponibleError);
  await assert.rejects(sinClave.generarRespuesta({ systemPrompt: "s", userPrompt: "u" }), ServicioIaNoDisponibleError);

  const errorRed = crearAdaptadorGemini({
    apiKey: "clave-test",
    fetchImpl: async () => { throw new Error("network"); }
  });
  await assert.rejects(errorRed.generarEmbedding("hola"), ServicioIaNoDisponibleError);

  const errorHttp = crearAdaptadorGemini({
    apiKey: "clave-test",
    fetchImpl: async () => ({ ok: false, json: async () => ({ error: "quota" }) })
  });
  await assert.rejects(errorHttp.generarRespuesta({ systemPrompt: "s", userPrompt: "u" }), ServicioIaNoDisponibleError);

  const vacio = crearAdaptadorGemini({
    apiKey: "clave-test",
    dimension: 3,
    fetchImpl: async () => ({ ok: true, json: async () => ({ embedding: { values: [1] }, candidates: [] }) })
  });
  await assert.rejects(vacio.generarEmbedding("hola"), ServicioIaNoDisponibleError);
  await assert.rejects(vacio.generarRespuesta({ systemPrompt: "s", userPrompt: "u" }), ServicioIaNoDisponibleError);
});

test("gemini.adapter llama a gemini-embedding-001 (outputDimensionality 768 por defecto) y gemini-3.5-flash-lite con x-goog-api-key", async () => {
  const llamadas = [];
  const vector768 = Array(768).fill(0.01);
  const adaptador = crearAdaptadorGemini({
    apiKey: "mi-api-key",
    fetchImpl: async (url, init) => {
      llamadas.push({ url, headers: init.headers, body: JSON.parse(init.body) });
      if (url.includes(":embedContent")) {
        return { ok: true, json: async () => ({ embedding: { values: vector768 } }) };
      }
      return {
        ok: true,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: "Mínimo 160 créditos [Requisitos]." }] } }]
        })
      };
    }
  });

  const vec = await adaptador.generarEmbedding("créditos", { tipoTarea: "RETRIEVAL_QUERY" });
  assert.equal(vec.length, 768);
  assert.match(llamadas[0].url, /gemini-embedding-001:embedContent/);
  assert.equal(llamadas[0].headers["x-goog-api-key"], "mi-api-key");
  assert.equal(llamadas[0].body.model, "models/gemini-embedding-001");
  assert.equal(llamadas[0].body.outputDimensionality, 768);

  const resp = await adaptador.generarRespuesta({ systemPrompt: "sys", userPrompt: "usr" });
  assert.equal(resp, "Mínimo 160 créditos [Requisitos].");
  assert.match(llamadas[1].url, /gemini-3\.5-flash-lite:generateContent/);
  assert.equal(calcularHashSha256("hola").length, 64);
});
