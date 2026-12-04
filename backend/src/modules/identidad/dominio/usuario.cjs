const { DatosInvalidosError } = require("./errores.cjs");

const ROLES_PUBLICOS = ["estudiante", "empresa"];
const FILTROS_ESTUDIANTES = ["pendientes", "verificados", "todos"];
const TAMANO_MAXIMO_REPORTE = 2 * 1024 * 1024;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Cuenta institucional: correos @unsch.edu.pe (o de un subdominio de unsch.edu.pe).
const CORREO_INSTITUCIONAL = /@([a-z0-9-]+\.)*unsch\.edu\.pe$/;

function texto(valor, campo, { min = 1, max }) {
  if (typeof valor !== "string") {
    throw new DatosInvalidosError(`${campo} es obligatorio`);
  }

  const limpio = valor.trim().replace(/\s+/g, " ");

  if (limpio.length < min || limpio.length > max) {
    throw new DatosInvalidosError(
      `${campo} debe tener entre ${min} y ${max} caracteres`
    );
  }

  return limpio;
}

function entero(valor, campo, min, max) {
  const numero = typeof valor === "string" && valor.trim() !== "" ? Number(valor) : valor;

  if (!Number.isInteger(numero) || numero < min || numero > max) {
    throw new DatosInvalidosError(`${campo} debe ser un número entre ${min} y ${max}`);
  }

  return numero;
}

// Perfil académico declarado por el estudiante (carrera, ciclo y créditos aprobados).
function validarPerfilAcademico(datos) {
  if (datos === null || typeof datos !== "object") {
    throw new DatosInvalidosError("Solicitud inválida");
  }

  return {
    carrera: texto(datos.carrera, "La carrera", { min: 3, max: 150 }),
    ciclo: entero(datos.ciclo, "El ciclo", 1, 10),
    creditosAprobados: entero(datos.creditosAprobados, "Los créditos aprobados", 0, 250)
  };
}

function validarBase(datos) {
  const correo = texto(datos.correo, "El correo", { max: 254 }).toLowerCase();

  if (!CORREO.test(correo)) {
    throw new DatosInvalidosError("El correo no es válido");
  }

  const clave = datos.clave;

  if (typeof clave !== "string" || clave.length < 8 || clave.length > 128) {
    throw new DatosInvalidosError(
      "La contraseña debe tener entre 8 y 128 caracteres"
    );
  }

  return { correo, clave, nombre: texto(datos.nombre, "El nombre", { min: 2, max: 120 }) };
}

// Normaliza y valida el registro; devuelve los datos listos para guardar.
function validarRegistro(entrada) {
  if (entrada === null || typeof entrada !== "object") {
    throw new DatosInvalidosError("Solicitud inválida");
  }

  if (!ROLES_PUBLICOS.includes(entrada.rol)) {
    throw new DatosInvalidosError("El rol debe ser estudiante o empresa");
  }

  const base = validarBase(entrada);

  if (entrada.rol === "estudiante") {
    if (!CORREO_INSTITUCIONAL.test(base.correo)) {
      throw new DatosInvalidosError(
        "Los estudiantes deben usar su correo institucional (@unsch.edu.pe)"
      );
    }

    const codigo = texto(entrada.codigoEstudiante, "El código de estudiante", { max: 10 });

    if (!/^\d{6,10}$/.test(codigo)) {
      throw new DatosInvalidosError(
        "El código de estudiante debe tener entre 6 y 10 dígitos"
      );
    }

    return {
      ...base,
      rol: "estudiante",
      codigoEstudiante: codigo,
      ...validarPerfilAcademico(entrada)
    };
  }

  const ruc = texto(entrada.ruc, "El RUC", { max: 11 });

  if (!/^\d{11}$/.test(ruc)) {
    throw new DatosInvalidosError("El RUC debe tener 11 dígitos");
  }

  return {
    ...base,
    rol: "empresa",
    ruc,
    razonSocial: texto(entrada.razonSocial, "La razón social", { min: 2, max: 150 })
  };
}

function validarReportePdf(contenido) {
  if (!Buffer.isBuffer(contenido) || contenido.length === 0) {
    throw new DatosInvalidosError("Adjunta tu reporte de notas en formato PDF");
  }

  if (contenido.length > TAMANO_MAXIMO_REPORTE) {
    throw new DatosInvalidosError("El archivo no puede superar 2 MB");
  }

  if (contenido.subarray(0, 5).toString("latin1") !== "%PDF-") {
    throw new DatosInvalidosError("El archivo debe ser un PDF");
  }

  return contenido;
}

function validarCreditosVerificados(creditos) {
  if (!Number.isInteger(creditos) || creditos < 0 || creditos > 250) {
    throw new DatosInvalidosError("Los créditos deben ser un número entero entre 0 y 250");
  }

  return creditos;
}

module.exports = {
  ROLES_PUBLICOS,
  FILTROS_ESTUDIANTES,
  TAMANO_MAXIMO_REPORTE,
  validarBase,
  validarRegistro,
  validarPerfilAcademico,
  validarReportePdf,
  validarCreditosVerificados
};
