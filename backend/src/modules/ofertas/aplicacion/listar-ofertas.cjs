const { ConsultaInvalidaError } = require("../dominio/errores.cjs");
const { MODALIDADES, normalizarConsulta } = require("../dominio/oferta.cjs");

function crearListarOfertas(ofertasRepository) {
  return async function listarOfertas(entrada) {
    const consulta = normalizarConsulta(entrada);
    const { items, total } = await ofertasRepository.listarPublicadas(consulta);

    return {
      items,
      page: consulta.page,
      pageSize: consulta.pageSize,
      total
    };
  };
}

module.exports = {
  crearListarOfertas,
  normalizarConsulta,
  ConsultaInvalidaError,
  MODALIDADES
};
