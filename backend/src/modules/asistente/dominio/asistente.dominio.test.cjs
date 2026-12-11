const test = require("../../../compartido/pruebas.cjs");
const assert = require("node:assert/strict");

const {
  validarPregunta,
  validarDocumento,
  preguntaSobreOfertas,
  fragmentarMarkdown
} = require("./fragmentador.cjs");
const { SYSTEM_PROMPT, construirMensajesPrompt } = require("./politica-prompt.cjs");
const { PreguntaInvalidaError, DocumentoInvalidoError } = require("./errores.cjs");

test("validarPregunta normaliza espacios y rechaza entradas vacías o fuera de rango", () => {
  assert.equal(validarPregunta("  ¿Cuántos   créditos necesito? "), "¿Cuántos créditos necesito?");
  for (const mala of [null, undefined, 123, "", "  ", "ab", "x".repeat(501)]) {
    assert.throws(() => validarPregunta(mala), PreguntaInvalidaError);
  }
});

test("validarDocumento valida título, fuente y contenido", () => {
  const valido = validarDocumento({
    titulo: "  Reglamento  UNSCH ",
    fuente: "docs-rag/reglamento.md",
    contenido: "Contenido normativo suficientemente largo para pasar validación."
  });
  assert.equal(valido.titulo, "Reglamento UNSCH");

  for (const malo of [
    null,
    { titulo: "ab", fuente: "doc.md", contenido: "x".repeat(30) },
    { titulo: "Título válido", fuente: "a", contenido: "x".repeat(30) },
    { titulo: "Título válido", fuente: "doc.md", contenido: "muy corto" }
  ]) {
    assert.throws(() => validarDocumento(malo), DocumentoInvalidoError);
  }
});

test("preguntaSobreOfertas detecta consultas sobre vacantes u ofertas y descarta normativa pura", () => {
  assert.equal(preguntaSobreOfertas("¿Qué ofertas remotas vigentes hay?"), true);
  assert.equal(preguntaSobreOfertas("¿Cuántas vacantes quedan en empresas?"), true);
  assert.equal(preguntaSobreOfertas("¿Cuál es el mínimo de créditos para prácticas?"), false);
});

test("fragmentarMarkdown respeta encabezados ## y aplica solapamiento en bloques largos", () => {
  assert.deepEqual(fragmentarMarkdown(""), []);

  const largo = Array.from({ length: 14 }, (_, i) => `Regla académica número ${i + 1} sobre verificación y prácticas UNSCH.`).join(" ");
  const md = `# Reglamento UNSCH\n\nIntroducción breve del documento.\n\n## Requisitos\nSe exigen 160 créditos.\n\n## Procedimiento\n${largo}`;
  const chunks = fragmentarMarkdown(md, { tamano: 300, solapamiento: 60 });

  assert.ok(chunks.length >= 4);
  assert.equal(chunks[0].indice, 0);
  assert.ok(chunks.some((c) => c.seccion === "Requisitos" && c.contenido.includes("160 créditos")));
  const proc = chunks.filter((c) => c.seccion === "Procedimiento");
  assert.ok(proc.length >= 2);
  // Verifica que el índice es consecutivo
  assert.deepEqual(chunks.map((c) => c.indice), chunks.map((_, i) => i));
});

test("construirMensajesPrompt incluye reglas estrictas, tono cercano, brevedad y ofertas cuando existen", () => {
  const sinOfertas = construirMensajesPrompt({
    pregunta: "¿Cuántos créditos piden?",
    fragmentos: [{ titulo: "Reglamento", seccion: "Requisitos del Estudiante", contenido: "Mínimo 160 créditos." }]
  });
  assert.equal(sinOfertas.systemPrompt, SYSTEM_PROMPT);
  assert.match(sinOfertas.systemPrompt, /ÚNICAMENTE/);
  assert.match(sinOfertas.systemPrompt, /NO incluyas citas entre corchetes/);
  assert.match(sinOfertas.systemPrompt, /Fuera de tema/);
  assert.match(sinOfertas.userPrompt, /Requisitos del Estudiante/);
  assert.ok(!sinOfertas.userPrompt.includes("[Ofertas vigentes aprobadas"));

  const conOfertas = construirMensajesPrompt({
    pregunta: "¿Qué ofertas hay?",
    fragmentos: [],
    ofertas: [
      {
        titulo: "Practicante Backend",
        empresa: "Tech SAC",
        carrera: "Ingeniería de Sistemas",
        modalidad: "remota",
        ciclo_minimo: 8,
        creditos_minimos: 160,
        vacantes: 2,
        fecha_limite: "2026-12-30"
      }
    ]
  });
  assert.match(conOfertas.userPrompt, /Sin fragmentos normativos/);
  assert.match(conOfertas.userPrompt, /Practicante Backend/);
});
