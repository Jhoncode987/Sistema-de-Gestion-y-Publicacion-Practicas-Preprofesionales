const {
  AccesoDenegadoError,
  NoEncontradoError,
  TransicionInvalidaError
} = require("../dominio/errores.cjs");
const {
  ACCIONES_REVISION,
  validarDecision,
  diagnosticarRechazoPublicacion
} = require("../dominio/oferta.cjs");

// Se consulta la base (no solo el token) para respetar cuentas desactivadas.
async function exigirCoordinador(obtenerPerfilUsuario, usuarioId) {
  const perfil = await obtenerPerfilUsuario(usuarioId);

  if (!perfil || perfil.rol !== "coordinador") {
    throw new AccesoDenegadoError("Solo la coordinación puede revisar empresas y ofertas");
  }

  return perfil;
}

function validarId(id) {
  if (!/^\d{1,18}$/.test(String(id))) {
    throw new NoEncontradoError();
  }

  return String(id);
}

function crearListarPendientes({ ofertasRepository, obtenerPerfilUsuario }) {
  return async function listarPendientes(usuarioId) {
    await exigirCoordinador(obtenerPerfilUsuario, usuarioId);

    const [empresas, ofertas] = await Promise.all([
      ofertasRepository.listarEmpresasPorEstado("pendiente"),
      ofertasRepository.listarOfertasPorEstado("pendiente_revision")
    ]);

    return { empresas, ofertas };
  };
}

function crearDecidirEmpresa({ ofertasRepository, obtenerPerfilUsuario }) {
  return async function decidirEmpresa(usuarioId, id, accion, motivo) {
    const motivoValido = validarDecision(accion, motivo);
    const empresaId = validarId(id);
    const coordinador = await exigirCoordinador(obtenerPerfilUsuario, usuarioId);

    const actualizada = await ofertasRepository.decidirEmpresa({
      id: empresaId,
      estado: ACCIONES_REVISION[accion].empresa,
      motivo: motivoValido,
      decididoPor: coordinador.id
    });

    if (actualizada) {
      return actualizada;
    }

    // No se actualizó nada: no existe o ya tenía una decisión.
    if (!(await ofertasRepository.obtenerEmpresa(empresaId))) {
      throw new NoEncontradoError("La empresa no existe");
    }

    throw new TransicionInvalidaError(
      "TRANSICION_INVALIDA",
      "La empresa ya fue revisada por la coordinación"
    );
  };
}

function crearDecidirOferta({ ofertasRepository, obtenerPerfilUsuario }) {
  return async function decidirOferta(usuarioId, id, accion, motivo) {
    const motivoValido = validarDecision(accion, motivo);
    const ofertaId = validarId(id);
    const coordinador = await exigirCoordinador(obtenerPerfilUsuario, usuarioId);

    const actualizada = await ofertasRepository.decidirOferta({
      id: ofertaId,
      estado: ACCIONES_REVISION[accion].oferta,
      motivo: motivoValido,
      decididoPor: coordinador.id
    });

    if (actualizada) {
      return actualizada;
    }

    const oferta = await ofertasRepository.obtenerOfertaParaRevision(ofertaId);

    if (!oferta) {
      throw new NoEncontradoError("La oferta no existe");
    }

    throw diagnosticarRechazoPublicacion(oferta);
  };
}

function crearCerrarOferta({ ofertasRepository, obtenerPerfilUsuario }) {
  return async function cerrarOferta(usuarioId, id, motivo) {
    const motivoValido = validarDecision("rechazar", motivo);
    const ofertaId = validarId(id);
    const coordinador = await exigirCoordinador(obtenerPerfilUsuario, usuarioId);

    const cerrada = await ofertasRepository.cerrarOfertaPorCoordinador({
      id: ofertaId,
      motivo: motivoValido,
      decididoPor: coordinador.id
    });

    if (cerrada) {
      return cerrada;
    }

    if (!(await ofertasRepository.obtenerOfertaParaRevision(ofertaId))) {
      throw new NoEncontradoError("La oferta no existe");
    }

    throw new TransicionInvalidaError(
      "TRANSICION_INVALIDA",
      "Solo se pueden cerrar ofertas publicadas; las pendientes se rechazan"
    );
  };
}

module.exports = {
  crearCerrarOferta,
  crearListarPendientes,
  crearDecidirEmpresa,
  crearDecidirOferta,
  validarDecision
};
