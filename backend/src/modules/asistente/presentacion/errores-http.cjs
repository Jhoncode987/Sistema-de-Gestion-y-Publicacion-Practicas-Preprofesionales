const {
  PreguntaInvalidaError,
  DocumentoInvalidoError,
  AccesoDenegadoError,
  DemasiadasConsultasError,
  ServicioIaNoDisponibleError
} = require("../dominio/errores.cjs");

function responderError(res, error, contexto) {
  const conocidos = [
    [PreguntaInvalidaError, 400],
    [DocumentoInvalidoError, 400],
    [AccesoDenegadoError, 403],
    [DemasiadasConsultasError, 429],
    [ServicioIaNoDisponibleError, 503]
  ];

  for (const [Clase, estado] of conocidos) {
    if (error instanceof Clase) {
      return res.status(estado).json({
        codigo: error.codigo,
        mensaje: error.message
      });
    }
  }

  console.error(`Error al ${contexto}:`, error.code ?? error.name);

  return res.status(503).json({
    codigo: "SERVICIO_NO_DISPONIBLE",
    mensaje: "No se pudo completar la solicitud del asistente"
  });
}

module.exports = { responderError };
