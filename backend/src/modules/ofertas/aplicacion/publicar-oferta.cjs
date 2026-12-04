const {
  AccesoDenegadoError,
  NoEncontradoError,
  TransicionInvalidaError
} = require("../dominio/errores.cjs");
const { validarOferta, hoyEnLima } = require("../dominio/oferta.cjs");

// Devuelve la empresa del usuario o falla si la cuenta no es de empresa.
// Se consulta la base (no solo el token) para respetar cuentas desactivadas.
async function empresaDelUsuario({ ofertasRepository, obtenerPerfilUsuario }, usuarioId) {
  const perfil = await obtenerPerfilUsuario(usuarioId);

  if (!perfil || perfil.rol !== "empresa") {
    throw new AccesoDenegadoError();
  }

  return ofertasRepository.obtenerOCrearEmpresa({
    usuarioId: perfil.id,
    ruc: perfil.ruc,
    razonSocial: perfil.razonSocial
  });
}

function crearPublicarOferta({ ofertasRepository, obtenerPerfilUsuario, ahora = () => Date.now() }) {
  return async function publicarOferta(usuarioId, entrada) {
    // Se valida primero: no se crea la empresa si los datos están mal.
    const datos = validarOferta(entrada, hoyEnLima(ahora));
    const empresa = await empresaDelUsuario(
      { ofertasRepository, obtenerPerfilUsuario },
      usuarioId
    );

    // Toda oferta nueva queda pendiente de revisión por la coordinación (RF01).
    return ofertasRepository.crearOferta({ empresaId: empresa.id, ...datos });
  };
}

function crearListarMisOfertas({ ofertasRepository, obtenerPerfilUsuario }) {
  return async function listarMisOfertas(usuarioId) {
    const empresa = await empresaDelUsuario(
      { ofertasRepository, obtenerPerfilUsuario },
      usuarioId
    );

    return {
      empresa: {
        razonSocial: empresa.razonSocial,
        ruc: empresa.ruc,
        estado: empresa.estado,
        motivoRechazo: empresa.motivoRechazo ?? null
      },
      items: await ofertasRepository.listarPorEmpresa(empresa.id)
    };
  };
}

function crearCerrarMiOferta({ ofertasRepository, obtenerPerfilUsuario }) {
  return async function cerrarMiOferta(usuarioId, id) {
    if (!/^\d{1,18}$/.test(String(id))) {
      throw new NoEncontradoError("La oferta no existe");
    }

    const empresa = await empresaDelUsuario(
      { ofertasRepository, obtenerPerfilUsuario },
      usuarioId
    );
    const cerrada = await ofertasRepository.cerrarOfertaDeEmpresa({
      id: String(id),
      empresaId: empresa.id
    });

    if (cerrada) {
      return cerrada;
    }

    // Una oferta ajena responde igual que una inexistente: no revela su existencia.
    if (!(await ofertasRepository.obtenerOfertaDeEmpresa(String(id), empresa.id))) {
      throw new NoEncontradoError("La oferta no existe");
    }

    throw new TransicionInvalidaError(
      "TRANSICION_INVALIDA",
      "Solo se pueden cerrar ofertas en revisión o publicadas"
    );
  };
}

module.exports = {
  crearPublicarOferta,
  crearListarMisOfertas,
  crearCerrarMiOferta,
  validarOferta,
  hoyEnLima
};
