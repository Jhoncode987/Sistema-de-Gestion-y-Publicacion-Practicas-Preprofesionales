const { validarDocumento, fragmentarMarkdown } = require("../dominio/fragmentador.cjs");
const { AccesoDenegadoError } = require("../dominio/errores.cjs");

// Hash determinístico ligero en JS puro (fallback si no se inyecta hasher criptográfico).
function hashBasico(texto) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0"));
}

// Caso de uso de indexación de documentos Markdown en el esquema `asistente`.
function crearIndexarDocumento({
  embeddingsPuerto,
  vectoresRepo,
  obtenerPerfilUsuario = null,
  calcularHash = hashBasico
}) {
  return async function indexarDocumento(usuarioId, entrada) {
    if (obtenerPerfilUsuario) {
      const perfil = await obtenerPerfilUsuario(usuarioId);
      if (!perfil || perfil.rol !== "coordinador") {
        throw new AccesoDenegadoError("Solo la coordinación puede indexar documentos del asistente");
      }
    }

    const { titulo, fuente, contenido } = validarDocumento(entrada);
    const hashContenido = calcularHash(contenido);
    const forzar = Boolean(entrada?.forzar);

    if (!forzar && typeof vectoresRepo.buscarPorFuente === "function") {
      const existente = await vectoresRepo.buscarPorFuente(fuente);
      if (existente && existente.hashContenido === hashContenido) {
        return {
          documentoId: existente.id,
          titulo: existente.titulo,
          fuente: existente.fuente,
          fragmentosIndexados: 0,
          omitido: true
        };
      }
    }

    const piezas = fragmentarMarkdown(contenido);
    const fragmentosConVector = [];

    for (const pieza of piezas) {
      const embedding = await embeddingsPuerto.generarEmbedding(pieza.contenido, {
        tipoTarea: "RETRIEVAL_DOCUMENT"
      });
      fragmentosConVector.push({
        indice: pieza.indice,
        seccion: pieza.seccion,
        contenido: pieza.contenido,
        embedding
      });
    }

    const guardado = await vectoresRepo.reemplazarDocumento({
      titulo,
      fuente,
      hashContenido,
      fragmentos: fragmentosConVector
    });

    return {
      documentoId: guardado.id,
      titulo: guardado.titulo,
      fuente: guardado.fuente,
      fragmentosIndexados: fragmentosConVector.length,
      omitido: false
    };
  };
}

module.exports = { crearIndexarDocumento };
