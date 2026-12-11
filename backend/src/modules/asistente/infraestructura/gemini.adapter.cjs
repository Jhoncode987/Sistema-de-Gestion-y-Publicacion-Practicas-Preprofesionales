const crypto = require("node:crypto");
const { ServicioIaNoDisponibleError } = require("../dominio/errores.cjs");

const URL_BASE_DEFECTO = "https://generativelanguage.googleapis.com/v1beta";
const MODELO_EMBEDDINGS_DEFECTO = "gemini-embedding-001";
const MODELO_LLM_DEFECTO = "gemini-3.5-flash-lite";
const DIMENSION_DEFECTO = 768;

function calcularHashSha256(texto) {
  return crypto.createHash("sha256").update(String(texto), "utf8").digest("hex");
}

// Adaptador HTTP nativo (Node fetch) para Google Gemini REST API.
// Si no hay GEMINI_API_KEY, el servidor arranca normalmente y solo falla con 503 al consultar.
function crearAdaptadorGemini({
  apiKey = process.env.GEMINI_API_KEY,
  modeloEmbeddings = MODELO_EMBEDDINGS_DEFECTO,
  modeloLlm = MODELO_LLM_DEFECTO,
  dimension = DIMENSION_DEFECTO,
  urlBase = URL_BASE_DEFECTO,
  timeoutMs = 20000,
  fetchImpl = globalThis.fetch
} = {}) {
  function exigirClave() {
    if (typeof apiKey !== "string" || apiKey.trim() === "") {
      throw new ServicioIaNoDisponibleError(
        "El asistente de IA no está configurado en el servidor (falta GEMINI_API_KEY)"
      );
    }
    return apiKey.trim();
  }

  async function solicitarJson(ruta, cuerpo) {
    const clave = exigirClave();
    let respuesta;

    try {
      respuesta = await fetchImpl(`${urlBase}${ruta}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": clave
        },
        body: JSON.stringify(cuerpo),
        signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout
          ? AbortSignal.timeout(timeoutMs)
          : undefined
      });
    } catch {
      throw new ServicioIaNoDisponibleError(
        "No se pudo conectar con el servicio de IA. Intenta nuevamente más tarde"
      );
    }

    const datos = await respuesta.json().catch(() => null);

    if (!respuesta.ok || !datos) {
      throw new ServicioIaNoDisponibleError(
        "El servicio de IA respondió con un error temporal. Intenta nuevamente más tarde"
      );
    }

    return datos;
  }

  return {
    async generarEmbedding(texto, { tipoTarea = "RETRIEVAL_QUERY" } = {}) {
      const datos = await solicitarJson(`/models/${modeloEmbeddings}:embedContent`, {
        model: `models/${modeloEmbeddings}`,
        content: { parts: [{ text: String(texto) }] },
        taskType: tipoTarea,
        outputDimensionality: dimension
      });

      const valores = datos?.embedding?.values;
      if (!Array.isArray(valores) || valores.length !== dimension) {
        throw new ServicioIaNoDisponibleError("La respuesta de embeddings de IA no es válida");
      }

      return valores;
    },

    async generarRespuesta({ systemPrompt, userPrompt }) {
      const datos = await solicitarJson(`/models/${modeloLlm}:generateContent`, {
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }]
          }
        ],
        generationConfig: {
          temperature: 0.2
        }
      });

      const partes = datos?.candidates?.[0]?.content?.parts;
      const texto = Array.isArray(partes)
        ? partes.map((p) => p?.text ?? "").join("").trim()
        : "";

      if (!texto) {
        throw new ServicioIaNoDisponibleError("El asistente no pudo generar una respuesta en este momento");
      }

      return texto;
    }
  };
}

module.exports = {
  crearAdaptadorGemini,
  calcularHashSha256,
  MODELO_EMBEDDINGS_DEFECTO,
  MODELO_LLM_DEFECTO
};
