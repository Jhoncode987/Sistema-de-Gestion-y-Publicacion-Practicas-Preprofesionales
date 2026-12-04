const {
  ConsultaInvalidaError,
  OfertaInvalidaError,
  TransicionInvalidaError
} = require("./errores.cjs");
const { CREDITOS_MINIMOS_PRACTICAS } = require("../../../compartido/normativa.cjs");

const MODALIDADES = ["presencial", "remota", "hibrida"];
const TAMANO_PAGINA_PREDETERMINADO = 9;
const TAMANO_PAGINA_MAXIMO = 50;
const CICLO_MAXIMO = 10;
const DIAS_MAXIMOS = 365;
const DESFASE_LIMA_MS = 5 * 60 * 60 * 1000; // UTC-5, sin horario de verano

const ACCIONES_REVISION = {
  aprobar: { empresa: "aprobada", oferta: "publicada" },
  rechazar: { empresa: "rechazada", oferta: "rechazada" }
};

function leerTextoConsulta(valor, nombre, maximo) {
  if (valor === undefined) {
    return undefined;
  }

  if (typeof valor !== "string") {
    throw new ConsultaInvalidaError(`El parámetro ${nombre} no es válido.`);
  }

  const texto = valor.trim();

  if (texto === "") {
    return undefined;
  }

  if (texto.length > maximo) {
    throw new ConsultaInvalidaError(
      `El parámetro ${nombre} es demasiado largo.`
    );
  }

  return texto;
}

function leerEnteroConsulta(valor, nombre, minimo, maximo) {
  const texto = leerTextoConsulta(valor, nombre, 10);

  if (texto === undefined) {
    return undefined;
  }

  const numero = Number(texto);

  if (!/^\d+$/.test(texto) || numero < minimo || numero > maximo) {
    throw new ConsultaInvalidaError(
      `El parámetro ${nombre} debe ser un número entre ${minimo} y ${maximo}.`
    );
  }

  return numero;
}

// Valida los parámetros de búsqueda de ofertas y completa los valores por defecto.
function normalizarConsulta(entrada = {}) {
  const modalidad = leerTextoConsulta(entrada.modalidad, "modalidad", 20)?.toLowerCase();

  if (modalidad !== undefined && !MODALIDADES.includes(modalidad)) {
    throw new ConsultaInvalidaError(
      `El parámetro modalidad debe ser: ${MODALIDADES.join(", ")}.`
    );
  }

  return {
    q: leerTextoConsulta(entrada.q, "q", 100),
    modalidad,
    carrera: leerTextoConsulta(entrada.carrera, "carrera", 150),
    ciclo: leerEnteroConsulta(entrada.ciclo, "ciclo", 1, CICLO_MAXIMO),
    page: leerEnteroConsulta(entrada.page, "page", 1, 100000) ?? 1,
    pageSize:
      leerEnteroConsulta(entrada.pageSize, "pageSize", 1, TAMANO_PAGINA_MAXIMO) ??
      TAMANO_PAGINA_PREDETERMINADO
  };
}

function textoOferta(valor, campo, min, max) {
  if (typeof valor !== "string") {
    throw new OfertaInvalidaError(`${campo} es obligatorio`);
  }

  const limpio = valor.trim();

  if (limpio.length < min || limpio.length > max) {
    throw new OfertaInvalidaError(
      `${campo} debe tener entre ${min} y ${max} caracteres`
    );
  }

  return limpio;
}

function enteroOferta(valor, campo, min, max) {
  const numero = typeof valor === "string" && valor.trim() !== "" ? Number(valor) : valor;

  if (!Number.isInteger(numero) || numero < min || numero > max) {
    throw new OfertaInvalidaError(`${campo} debe ser un número entero entre ${min} y ${max}`);
  }

  return numero;
}

// Fecha de hoy en Perú como "AAAA-MM-DD".
function hoyEnLima(ahora) {
  return new Date(ahora() - DESFASE_LIMA_MS).toISOString().slice(0, 10);
}

function validarFecha(valor, hoy) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    throw new OfertaInvalidaError("La fecha límite debe tener el formato AAAA-MM-DD");
  }

  const fecha = new Date(`${valor}T00:00:00Z`);

  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) {
    throw new OfertaInvalidaError("La fecha límite no es válida");
  }

  if (valor <= hoy) {
    throw new OfertaInvalidaError("La fecha límite debe ser posterior a hoy");
  }

  const limite = new Date(`${hoy}T00:00:00Z`).getTime() + DIAS_MAXIMOS * 86400000;

  if (fecha.getTime() > limite) {
    throw new OfertaInvalidaError(
      `La fecha límite no puede superar los ${DIAS_MAXIMOS} días desde hoy`
    );
  }

  return valor;
}

function validarOferta(entrada, hoy) {
  if (entrada === null || typeof entrada !== "object") {
    throw new OfertaInvalidaError("Solicitud inválida");
  }

  const modalidad =
    typeof entrada.modalidad === "string" ? entrada.modalidad.trim().toLowerCase() : "";

  if (!MODALIDADES.includes(modalidad)) {
    throw new OfertaInvalidaError("La modalidad debe ser presencial, remota o hibrida");
  }

  return {
    titulo: textoOferta(entrada.titulo, "El título", 5, 200).replace(/\s+/g, " "),
    descripcion: textoOferta(entrada.descripcion, "La descripción", 20, 2000),
    carrera: textoOferta(entrada.carrera, "La carrera", 3, 150).replace(/\s+/g, " "),
    ciclo_minimo: enteroOferta(entrada.ciclo_minimo, "El ciclo mínimo", 1, CICLO_MAXIMO),
    creditos_minimos: enteroOferta(
      entrada.creditos_minimos ?? CREDITOS_MINIMOS_PRACTICAS,
      "Los créditos mínimos",
      CREDITOS_MINIMOS_PRACTICAS,
      250
    ),
    modalidad,
    vacantes: enteroOferta(entrada.vacantes, "Las vacantes", 1, 100),
    fecha_limite: validarFecha(entrada.fecha_limite, hoy)
  };
}

function validarDecision(accion, motivo) {
  if (!(accion in ACCIONES_REVISION)) {
    throw new OfertaInvalidaError("La acción debe ser aprobar o rechazar");
  }

  if (accion === "aprobar") {
    return null;
  }

  const texto = typeof motivo === "string" ? motivo.trim() : "";

  if (texto.length < 5 || texto.length > 500) {
    throw new OfertaInvalidaError(
      "Indica el motivo del rechazo (entre 5 y 500 caracteres)"
    );
  }

  return texto;
}

// Regla de dominio: explica por qué una oferta no puede pasar a publicada.
function diagnosticarRechazoPublicacion(oferta) {
  if (oferta.estado !== "pendiente_revision") {
    return new TransicionInvalidaError(
      "TRANSICION_INVALIDA",
      "La oferta ya fue revisada por la coordinación"
    );
  }

  if (oferta.empresaEstado !== "aprobada") {
    return new TransicionInvalidaError(
      "EMPRESA_NO_APROBADA",
      "Aprueba primero a la empresa para poder publicar su oferta"
    );
  }

  return new TransicionInvalidaError(
    "OFERTA_VENCIDA",
    "La fecha límite de la oferta ya pasó; solo se puede rechazar"
  );
}

module.exports = {
  MODALIDADES,
  ACCIONES_REVISION,
  normalizarConsulta,
  hoyEnLima,
  validarOferta,
  validarDecision,
  diagnosticarRechazoPublicacion
};
