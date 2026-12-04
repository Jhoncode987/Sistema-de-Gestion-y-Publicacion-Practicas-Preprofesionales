const { DatosInvalidosError, ReglaDeNegocioError } = require("./errores.cjs");

const ESTADOS_POSTULACION = ["pendiente", "aceptada", "rechazada", "retirada", "finalizada"];
const MOTIVO_CUPO_LLENO = "Las vacantes de la oferta ya fueron cubiertas";

function validarPerfilParaPostular(perfil) {
  if (perfil.carrera == null || perfil.ciclo == null || perfil.creditosAprobados == null) {
    throw new ReglaDeNegocioError(
      "PERFIL_INCOMPLETO",
      "Completa tu perfil académico (carrera, ciclo y créditos) para postular"
    );
  }

  // Mientras no exista SIGA, solo valen los créditos que la coordinación verificó.
  if (!perfil.creditosVerificados) {
    throw new ReglaDeNegocioError(
      "CREDITOS_NO_VERIFICADOS",
      perfil.tieneReporte
        ? "Tus créditos aún no están verificados. La coordinación está revisando tu reporte de notas"
        : "Sube tu reporte de notas para que la coordinación verifique tus créditos"
    );
  }
}

function validarMotivoRechazo(entrada) {
  const motivo = typeof entrada?.motivo === "string" ? entrada.motivo.trim() : "";

  if (motivo.length > 500) {
    throw new DatosInvalidosError("El motivo no puede superar 500 caracteres");
  }

  return motivo || null;
}

function validarNombreAsesor(entrada) {
  const nombre =
    typeof entrada?.nombre === "string" ? entrada.nombre.trim().replace(/\s+/g, " ") : "";

  if (nombre.length < 3 || nombre.length > 120) {
    throw new DatosInvalidosError("El nombre del docente asesor debe tener entre 3 y 120 caracteres");
  }

  return nombre;
}

function validarEstadoFiltro(valor) {
  const estado = valor === undefined || valor === "" ? null : valor;

  if (estado !== null && !ESTADOS_POSTULACION.includes(estado)) {
    throw new DatosInvalidosError("El estado indicado no es válido");
  }

  return estado;
}

module.exports = {
  ESTADOS_POSTULACION,
  MOTIVO_CUPO_LLENO,
  validarPerfilParaPostular,
  validarMotivoRechazo,
  validarNombreAsesor,
  validarEstadoFiltro
};
