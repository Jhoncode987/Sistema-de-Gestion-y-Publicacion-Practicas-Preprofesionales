class PreguntaInvalidaError extends Error {
  constructor(mensaje = "La pregunta debe tener entre 3 y 500 caracteres") {
    super(mensaje);
    this.name = "PreguntaInvalidaError";
    this.codigo = "PREGUNTA_INVALIDA";
  }
}

class DocumentoInvalidoError extends Error {
  constructor(mensaje = "El documento para indexar no es válido") {
    super(mensaje);
    this.name = "DocumentoInvalidoError";
    this.codigo = "DOCUMENTO_INVALIDO";
  }
}

class AccesoDenegadoError extends Error {
  constructor(mensaje = "No tienes permiso para esta acción") {
    super(mensaje);
    this.name = "AccesoDenegadoError";
    this.codigo = "ACCESO_DENEGADO";
  }
}

class DemasiadasConsultasError extends Error {
  constructor(mensaje = "Has realizado demasiadas consultas seguidas. Intenta de nuevo en un minuto") {
    super(mensaje);
    this.name = "DemasiadasConsultasError";
    this.codigo = "DEMASIADAS_CONSULTAS";
  }
}

class ServicioIaNoDisponibleError extends Error {
  constructor(mensaje = "El asistente de IA no está disponible en este momento") {
    super(mensaje);
    this.name = "ServicioIaNoDisponibleError";
    this.codigo = "SERVICIO_IA_NO_DISPONIBLE";
  }
}

module.exports = {
  PreguntaInvalidaError,
  DocumentoInvalidoError,
  AccesoDenegadoError,
  DemasiadasConsultasError,
  ServicioIaNoDisponibleError
};
