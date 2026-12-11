// Limitador básico por usuario en memoria para proteger cuota del proveedor IA.
function crearLimitadorConsultas({
  maximo = 15,
  ventanaMs = 60 * 1000,
  ahora = () => Date.now()
} = {}) {
  const historial = new Map();

  function registrarYVerificar(usuarioId) {
    const clave = String(usuarioId ?? "anonimo");
    const instante = ahora();
    const limiteTiempo = instante - ventanaMs;
    const marcas = (historial.get(clave) ?? []).filter((t) => t > limiteTiempo);

    if (marcas.length >= maximo) {
      historial.set(clave, marcas);
      return false;
    }

    marcas.push(instante);
    historial.set(clave, marcas);
    return true;
  }

  return { registrarYVerificar };
}

module.exports = { crearLimitadorConsultas };
