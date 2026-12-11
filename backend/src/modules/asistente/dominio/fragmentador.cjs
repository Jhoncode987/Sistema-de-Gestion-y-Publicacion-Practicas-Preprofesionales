const { PreguntaInvalidaError, DocumentoInvalidoError } = require("./errores.cjs");

const TAMANO_FRAGMENTO_DEFECTO = 600;
const SOLAPAMIENTO_DEFECTO = 100;

const PALABRAS_OFERTAS = [
  "oferta",
  "ofertas",
  "vacante",
  "vacantes",
  "convocatoria",
  "convocatorias",
  "puesto",
  "puestos",
  "plaza",
  "plazas",
  "disponible",
  "disponibles",
  "vigente",
  "vigentes",
  "remota",
  "presencial",
  "hibrida",
  "empresa",
  "empresas"
];

function normalizarTexto(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function validarPregunta(valor) {
  if (typeof valor !== "string") {
    throw new PreguntaInvalidaError("La pregunta es obligatoria");
  }

  const limpia = valor.trim().replace(/\s+/g, " ");

  if (limpia.length < 3 || limpia.length > 500) {
    throw new PreguntaInvalidaError("La pregunta debe tener entre 3 y 500 caracteres");
  }

  return limpia;
}

function validarDocumento(entrada) {
  if (entrada === null || typeof entrada !== "object") {
    throw new DocumentoInvalidoError("Solicitud de documento inválida");
  }

  const titulo = typeof entrada.titulo === "string" ? entrada.titulo.trim().replace(/\s+/g, " ") : "";
  const fuente = typeof entrada.fuente === "string" ? entrada.fuente.trim() : "";
  const contenido = typeof entrada.contenido === "string" ? entrada.contenido.trim() : "";

  if (titulo.length < 3 || titulo.length > 200) {
    throw new DocumentoInvalidoError("El título debe tener entre 3 y 200 caracteres");
  }

  if (fuente.length < 3 || fuente.length > 255) {
    throw new DocumentoInvalidoError("La fuente debe tener entre 3 y 255 caracteres");
  }

  if (contenido.length < 20 || contenido.length > 100000) {
    throw new DocumentoInvalidoError("El contenido debe tener entre 20 y 100 000 caracteres");
  }

  return { titulo, fuente, contenido };
}

function preguntaSobreOfertas(pregunta) {
  const normalizada = normalizarTexto(pregunta);
  return PALABRAS_OFERTAS.some((palabra) => new RegExp(`\\b${palabra}\\b`).test(normalizada));
}

// Corta un bloque largo en fragmentos de ~tamano caracteres con solapamiento,
// procurando cortar en saltos de párrafo, punto seguido o espacio.
function dividirBloque(texto, tamano, solapamiento) {
  const limpio = texto.trim();
  if (limpio.length <= tamano) {
    return [limpio];
  }

  const partes = [];
  let inicio = 0;

  while (inicio < limpio.length) {
    let fin = Math.min(inicio + tamano, limpio.length);

    if (fin < limpio.length) {
      const ventana = limpio.slice(inicio, fin);
      const corteParrafo = ventana.lastIndexOf("\n\n");
      const corteOracion = ventana.lastIndexOf(". ");
      const corteEspacio = ventana.lastIndexOf(" ");
      const minimo = Math.floor(tamano * 0.55);

      if (corteParrafo >= minimo) {
        fin = inicio + corteParrafo;
      } else if (corteOracion >= minimo) {
        fin = inicio + corteOracion + 1;
      } else if (corteEspacio >= minimo) {
        fin = inicio + corteEspacio;
      }
    }

    const fragmento = limpio.slice(inicio, fin).trim();
    if (fragmento.length > 0) {
      partes.push(fragmento);
    }

    if (fin >= limpio.length) {
      break;
    }

    const siguiente = Math.max(fin - solapamiento, inicio + 1);
    const espacio = limpio.indexOf(" ", siguiente);
    inicio = espacio !== -1 && espacio < fin ? espacio + 1 : siguiente;
  }

  return partes;
}

// Fragmenta un documento Markdown respetando encabezados `##` (y `#` como título general).
function fragmentarMarkdown(
  markdown,
  { tamano = TAMANO_FRAGMENTO_DEFECTO, solapamiento = SOLAPAMIENTO_DEFECTO } = {}
) {
  if (typeof markdown !== "string" || markdown.trim().length === 0) {
    return [];
  }

  const tamanoValido = Math.max(120, Math.floor(tamano));
  const solapamientoValido = Math.max(0, Math.min(Math.floor(solapamiento), Math.floor(tamanoValido / 2)));

  const lineas = markdown.replace(/\r\n/g, "\n").split("\n");
  const secciones = [];
  let tituloGeneral = "General";
  let seccionActual = null;
  let buffer = [];

  function volcar() {
    const texto = buffer.join("\n").trim();
    if (texto.length > 0) {
      secciones.push({
        seccion: seccionActual || tituloGeneral,
        texto
      });
    }
    buffer = [];
  }

  for (const linea of lineas) {
    const matchH1 = /^#\s+(.+)$/.exec(linea);
    const matchH2 = /^##\s+(.+)$/.exec(linea);

    if (matchH1) {
      volcar();
      tituloGeneral = matchH1[1].trim();
      seccionActual = tituloGeneral;
    } else if (matchH2) {
      volcar();
      seccionActual = matchH2[1].trim();
    } else {
      buffer.push(linea);
    }
  }
  volcar();

  const fragmentos = [];
  let indice = 0;

  for (const { seccion, texto } of secciones) {
    const piezas = dividirBloque(texto, tamanoValido, solapamientoValido);
    for (const pieza of piezas) {
      fragmentos.push({
        indice: indice++,
        seccion,
        contenido: `## ${seccion}\n${pieza}`
      });
    }
  }

  return fragmentos;
}

module.exports = {
  TAMANO_FRAGMENTO_DEFECTO,
  SOLAPAMIENTO_DEFECTO,
  validarPregunta,
  validarDocumento,
  preguntaSobreOfertas,
  fragmentarMarkdown
};
