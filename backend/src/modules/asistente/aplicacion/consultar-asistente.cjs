const { validarPregunta, preguntaSobreOfertas } = require("../dominio/fragmentador.cjs");
const { construirMensajesPrompt } = require("../dominio/politica-prompt.cjs");
const { DemasiadasConsultasError } = require("../dominio/errores.cjs");

const TOP_K = 5;

function resumirFuentes(fragmentos, incluyeOfertas) {
  const vistas = new Set();
  const fuentes = [];

  for (const f of fragmentos) {
    const seccion = f.seccion || "General";
    const clave = `${f.fuente ?? ""}::${seccion}`;
    if (!vistas.has(clave)) {
      vistas.add(clave);
      fuentes.push({
        titulo: f.titulo ?? f.fuente ?? "Documento",
        fuente: f.fuente ?? "",
        seccion,
        similitud: typeof f.similitud === "number" ? Number(f.similitud.toFixed(3)) : null
      });
    }
  }

  if (incluyeOfertas) {
    fuentes.push({
      titulo: "Ofertas vigentes del portal",
      fuente: "ofertas.vigentes",
      seccion: "Ofertas vigentes",
      similitud: null
    });
  }

  return fuentes;
}

// Caso de uso principal RAG: valida, genera embedding, recupera Top-5 y genera respuesta.
// Recibe todos los puertos por inyección de dependencias (sin importar express, pg ni fetch).
function crearConsultarAsistente({
  embeddingsPuerto,
  llmPuerto,
  vectoresRepo,
  fachadaOfertas = null,
  limitador = null,
  topK = TOP_K
}) {
  return async function consultarAsistente(usuarioId, entrada) {
    const pregunta = validarPregunta(entrada?.pregunta);

    if (limitador && !limitador.registrarYVerificar(usuarioId)) {
      throw new DemasiadasConsultasError();
    }

    const vectorConsulta = await embeddingsPuerto.generarEmbedding(pregunta, {
      tipoTarea: "RETRIEVAL_QUERY"
    });

    const fragmentos = await vectoresRepo.buscarSimilares(vectorConsulta, { limite: topK });

    let ofertas = [];
    if (fachadaOfertas && preguntaSobreOfertas(pregunta)) {
      const resultado = await fachadaOfertas.listarVigentes();
      if (Array.isArray(resultado)) {
        ofertas = resultado;
      } else if (Array.isArray(resultado?.items)) {
        ofertas = resultado.items;
      } else if (Array.isArray(resultado?.ofertas)) {
        ofertas = resultado.ofertas;
      }
    }

    const { systemPrompt, userPrompt } = construirMensajesPrompt({
      pregunta,
      fragmentos,
      ofertas
    });

    const respuesta = await llmPuerto.generarRespuesta({ systemPrompt, userPrompt });

    return {
      respuesta,
      fuentes: resumirFuentes(fragmentos, ofertas.length > 0),
      ofertasConsultadas: ofertas.length
    };
  };
}

module.exports = { crearConsultarAsistente };
