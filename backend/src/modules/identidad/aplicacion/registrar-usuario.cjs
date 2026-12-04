const {
  validarBase,
  validarRegistro,
  validarPerfilAcademico
} = require("../dominio/usuario.cjs");

function crearRegistrarUsuario({ usuariosRepository, tokens, claves }) {
  return async function registrarUsuario(entrada) {
    const { clave, ...datos } = validarRegistro(entrada);
    const usuario = await usuariosRepository.crear({
      ...datos,
      hashClave: await claves.hashearClave(clave)
    });

    return { usuario, token: tokens.emitir(usuario) };
  };
}

// El coordinador no se registra desde la web: lo crea un administrador por script.
function crearCrearCoordinador({ usuariosRepository, claves }) {
  return async function crearCoordinador(entrada) {
    const { clave, ...datos } = validarBase(entrada ?? {});

    return usuariosRepository.crear({
      ...datos,
      rol: "coordinador",
      hashClave: await claves.hashearClave(clave)
    });
  };
}

module.exports = {
  crearRegistrarUsuario,
  crearCrearCoordinador,
  validarRegistro,
  validarPerfilAcademico
};
