const { responderError } = require("./errores-http.cjs");

// Identifica al usuario autenticado o, si es consulta pública, usa la IP para el rate limit.
function obtenerIdentificadorConsulta(req) {
  if (req.usuario?.id) {
    return `usuario:${req.usuario.id}`;
  }
  const ip = req.ip || req.socket?.remoteAddress || "anonimo";
  return `ip:${ip}`;
}

// Manejadores HTTP puros (req, res) del módulo Asistente RAG.
function crearManejadores({ consultarAsistente, indexarDocumento }) {
  return {
    async consultar(req, res) {
      try {
        res.json(await consultarAsistente(obtenerIdentificadorConsulta(req), req.body));
      } catch (error) {
        responderError(res, error, "consultar asistente");
      }
    },

    async indexar(req, res) {
      try {
        res.status(201).json(await indexarDocumento(req.usuario.id, req.body));
      } catch (error) {
        responderError(res, error, "indexar documento del asistente");
      }
    }
  };
}

module.exports = { crearManejadores, obtenerIdentificadorConsulta };
