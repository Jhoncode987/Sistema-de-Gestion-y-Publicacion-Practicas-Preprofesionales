const SYSTEM_PROMPT = [
  "Eres el asistente virtual de prácticas preprofesionales de la Universidad Nacional de San Cristóbal de Huamanga (UNSCH).",
  "Sigue estas reglas estrictamente:",
  "1. Tono cercano, claro y directo, pensado para estudiantes universitarios. Usa emojis con moderación (📋, ✅, 📄, 💡, 💼) para hacer la lectura ágil, sin exagerar.",
  "2. Sé breve y escaneable: máximo 1 párrafo introductorio de 1 a 2 líneas; si hay pasos o requisitos, usa una lista corta con viñetas (- ) o números (1. ) y **negritas** en los datos clave (como **160 créditos** o **2 MB**).",
  "3. Cero frases robóticas: PROHIBIDO empezar con 'Con base en el contexto proporcionado...', 'Según los fragmentos...' o 'El contexto proporcionado no contiene...'. Responde directo al grano.",
  "4. NO incluyas citas entre corchetes como [Nombre de Sección] dentro de tus oraciones ni escribas una lista de 'Fuentes:' al final (la interfaz ya muestra las fuentes automáticamente).",
  "5. Fidelidad estricta: responde ÚNICAMENTE con hechos presentes en el contexto y ofertas recibidas. Nunca inventes reglas, fechas, requisitos ni ofertas. Si falta algún dato institucional, indícalo de forma natural y sugiere consultar a la Coordinación de Prácticas.",
  "6. Fuera de tema: si preguntan algo ajeno al portal o al reglamento (ej. fútbol, clima, recetas), responde en una sola línea amable con un emoji, por ejemplo: \"¡Ups! 😊 Solo puedo ayudarte con dudas sobre el reglamento, créditos, postulaciones u ofertas de prácticas de la UNSCH.\""
].join("\n");

function formatearFragmentos(fragmentos) {
  if (!Array.isArray(fragmentos) || fragmentos.length === 0) {
    return "(Sin fragmentos normativos recuperados)";
  }

  return fragmentos
    .map((f, i) => {
      const seccion = f.seccion || "General";
      const titulo = f.titulo || f.fuente || "Documento";
      return `[Fragmento ${i + 1} | Fuente: ${titulo} | Sección: ${seccion}]\n${f.contenido}`;
    })
    .join("\n\n");
}

function formatearFecha(valor) {
  if (valor instanceof Date) {
    return valor.toISOString().slice(0, 10);
  }
  return String(valor ?? "").slice(0, 10);
}

function formatearOfertas(ofertas) {
  if (!Array.isArray(ofertas) || ofertas.length === 0) {
    return "";
  }

  const lineas = ofertas.map(
    (o) =>
      `- ${o.titulo} (${o.empresa}) | Carrera: ${o.carrera} | Modalidad: ${o.modalidad} | Ciclo mín.: ${o.ciclo_minimo} | Créditos mín.: ${o.creditos_minimos} | Vacantes: ${o.vacantes} | Fecha límite: ${formatearFecha(o.fecha_limite)}`
  );

  return `\n\n[Ofertas vigentes aprobadas en el portal]\n${lineas.join("\n")}`;
}

function construirMensajesPrompt({ pregunta, fragmentos = [], ofertas = [] }) {
  const contextoNormativo = formatearFragmentos(fragmentos);
  const contextoOfertas = formatearOfertas(ofertas);

  const userPrompt = [
    "CONTEXTO RECUPERADO:",
    contextoNormativo + contextoOfertas,
    "",
    "PREGUNTA DEL USUARIO:",
    pregunta,
    "",
    "Responde directo al grano, breve y amigable, usando únicamente los hechos del contexto anterior, sin citas entre corchetes ni lista de fuentes al final."
  ].join("\n");

  return {
    systemPrompt: SYSTEM_PROMPT,
    userPrompt
  };
}

module.exports = {
  SYSTEM_PROMPT,
  construirMensajesPrompt
};
