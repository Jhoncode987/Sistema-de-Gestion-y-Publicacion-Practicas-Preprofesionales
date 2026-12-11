import { useEffect, useRef, useState } from "react";
import { pedirApi } from "./api.js";
import RobotAvatar from "./RobotAvatar.jsx";

const SUGERENCIAS = [
  "¿Cuántos créditos mínimos necesito para hacer prácticas?",
  "¿Cómo subo y verifico mi reporte de notas en PDF?",
  "¿Qué ofertas vigentes hay disponibles?"
];

const MENSAJE_BIENVENIDA = {
  id: "bienvenida",
  autor: "asistente",
  texto:
    "¡Hola! 👋 Soy tu asistente de prácticas UNSCH. Pregúntame sobre créditos, cómo subir tu PDF o las ofertas activas.",
  fuentes: []
};

// Convierte **negritas** y `código` en elementos JSX seguros (sin HTML crudo).
function renderizarEnLinea(texto, claveBase) {
  const partes = texto.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return partes.map((parte, idx) => {
    if (parte.startsWith("**") && parte.endsWith("**") && parte.length > 4) {
      return <strong key={`${claveBase}-b-${idx}`}>{parte.slice(2, -2)}</strong>;
    }
    if (parte.startsWith("`") && parte.endsWith("`") && parte.length > 2) {
      return <code key={`${claveBase}-c-${idx}`}>{parte.slice(1, -1)}</code>;
    }
    return parte;
  });
}

// Renderiza Markdown básico seguro: párrafos, **negritas**, listas con viñetas y numeradas.
function ContenidoMensaje({ texto }) {
  const lineas = String(texto ?? "").replace(/\r\n/g, "\n").split("\n");
  const bloques = [];
  let parrafo = [];
  let lista = null;

  function cerrarParrafo() {
    if (parrafo.length > 0) {
      bloques.push({ tipo: "p", lineas: parrafo });
      parrafo = [];
    }
  }

  function cerrarLista() {
    if (lista) {
      bloques.push(lista);
      lista = null;
    }
  }

  for (const linea of lineas) {
    const recortada = linea.trim();
    const matchUl = /^[-*•]\s+(.+)$/.exec(recortada);
    const matchOl = /^\d+\.\s+(.+)$/.exec(recortada);

    if (recortada === "") {
      cerrarParrafo();
      cerrarLista();
    } else if (matchUl) {
      cerrarParrafo();
      if (!lista || lista.tipo !== "ul") {
        cerrarLista();
        lista = { tipo: "ul", items: [] };
      }
      lista.items.push(matchUl[1]);
    } else if (matchOl) {
      cerrarParrafo();
      if (!lista || lista.tipo !== "ol") {
        cerrarLista();
        lista = { tipo: "ol", items: [] };
      }
      lista.items.push(matchOl[1]);
    } else {
      cerrarLista();
      parrafo.push(recortada);
    }
  }

  cerrarParrafo();
  cerrarLista();

  return (
    <div className="asistente-msg__cuerpo">
      {bloques.map((b, i) => {
        if (b.tipo === "ul") {
          return (
            <ul key={`ul-${i}`}>
              {b.items.map((item, j) => (
                <li key={`ul-${i}-${j}`}>{renderizarEnLinea(item, `ul-${i}-${j}`)}</li>
              ))}
            </ul>
          );
        }
        if (b.tipo === "ol") {
          return (
            <ol key={`ol-${i}`}>
              {b.items.map((item, j) => (
                <li key={`ol-${i}-${j}`}>{renderizarEnLinea(item, `ol-${i}-${j}`)}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={`p-${i}`}>
            {b.lineas.map((linea, j) => (
              <span key={`p-${i}-${j}`}>
                {j > 0 && <br />}
                {renderizarEnLinea(linea, `p-${i}-${j}`)}
              </span>
            ))}
          </p>
        );
      })}
    </div>
  );
}

const POSES_PRECARGA = [
  "/robot/idle.png",
  "/robot/saludo.png",
  "/robot/pensando.png",
  "/robot/feliz.png"
];

export default function AsistenteChat({ token, alExpirar }) {
  const [abierto, setAbierto] = useState(false);
  const [pregunta, setPregunta] = useState("");
  const [cargando, setCargando] = useState(false);
  const [sobreBoton, setSobreBoton] = useState(false);
  const [estadoTemporal, setEstadoTemporal] = useState(null);
  const [mostrarGlobo, setMostrarGlobo] = useState(false);
  const [mensajes, setMensajes] = useState([MENSAJE_BIENVENIDA]);
  const finListaRef = useRef(null);
  const temporizadorEstadoRef = useRef(null);
  const globoDescartadoRef = useRef(false);

  useEffect(() => {
    for (const ruta of POSES_PRECARGA) {
      const img = new Image();
      img.src = ruta;
    }

    const timerGlobo = setTimeout(() => {
      if (!globoDescartadoRef.current) {
        setMostrarGlobo(true);
      }
    }, 2000);

    function descartarPorScroll() {
      if (window.scrollY > 20) {
        globoDescartadoRef.current = true;
        setMostrarGlobo(false);
      }
    }

    window.addEventListener("scroll", descartarPorScroll, { passive: true });

    return () => {
      clearTimeout(timerGlobo);
      clearTimeout(temporizadorEstadoRef.current);
      window.removeEventListener("scroll", descartarPorScroll);
    };
  }, []);

  useEffect(() => {
    if (abierto) {
      finListaRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [mensajes, cargando, abierto]);

  function cerrarGlobo() {
    globoDescartadoRef.current = true;
    setMostrarGlobo(false);
  }

  function activarEstadoTemporal(nuevoEstado, duracionMs) {
    clearTimeout(temporizadorEstadoRef.current);
    setEstadoTemporal(nuevoEstado);
    temporizadorEstadoRef.current = setTimeout(() => {
      setEstadoTemporal(null);
    }, duracionMs);
  }

  function alternarChat() {
    cerrarGlobo();
    const siguiente = !abierto;
    setAbierto(siguiente);
    if (siguiente) {
      activarEstadoTemporal("saludo", 2000);
    }
  }

  function abrirDesdeGlobo() {
    cerrarGlobo();
    setAbierto(true);
    activarEstadoTemporal("saludo", 2000);
  }

  const estadoRobot = cargando
    ? "pensando"
    : estadoTemporal === "feliz"
      ? "feliz"
      : estadoTemporal === "saludo" || sobreBoton
        ? "saludo"
        : "idle";

  async function enviar(textoPregunta) {
    const limpia = textoPregunta.trim();
    if (!limpia || cargando) return;

    const idBase = Date.now();
    clearTimeout(temporizadorEstadoRef.current);
    setEstadoTemporal(null);
    setMensajes((prev) => [...prev, { id: `u-${idBase}`, autor: "usuario", texto: limpia }]);
    setPregunta("");
    setCargando(true);

    try {
      const datos = await pedirApi("/asistente/consultar", token, {
        metodo: "POST",
        cuerpo: { pregunta: limpia }
      });

      setMensajes((prev) => [
        ...prev,
        {
          id: `a-${idBase}`,
          autor: "asistente",
          texto: datos.respuesta,
          fuentes: Array.isArray(datos.fuentes) ? datos.fuentes : []
        }
      ]);
      activarEstadoTemporal("feliz", 2500);
    } catch (error) {
      if (error.estado === 401 && token && alExpirar) {
        alExpirar();
        return;
      }

      setMensajes((prev) => [
        ...prev,
        {
          id: `e-${idBase}`,
          autor: "asistente",
          esError: true,
          texto: error.message || "No se pudo consultar al asistente en este momento.",
          fuentes: []
        }
      ]);
    } finally {
      setCargando(false);
    }
  }

  function alEnviarFormulario(e) {
    e.preventDefault();
    enviar(pregunta);
  }

  return (
    <div className="asistente-widget" aria-live="polite">
      {abierto && (
        <section className="asistente-panel" aria-label="Asistente de prácticas UNSCH">
          <header className="asistente-panel__cabecera">
            <div className="asistente-panel__titulo">
              <RobotAvatar estado={estadoRobot} tamano={54} flotando={false} />
              <div>
                <div className="asistente-panel__nombre">
                  <span className="asistente-estado-activo" aria-hidden="true" />
                  <strong>Asistente UNSCH</strong>
                </div>
                <span>{cargando ? "Pensando respuesta…" : "En línea · Reglamento y ofertas"}</span>
              </div>
            </div>
            <button
              type="button"
              className="asistente-panel__cerrar"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar asistente"
            >
              ×
            </button>
          </header>

          <div className="asistente-panel__mensajes">
            {mensajes.map((m) => (
              <div
                key={m.id}
                className={`asistente-msg asistente-msg--${m.autor}${m.esError ? " asistente-msg--error" : ""}`}
              >
                {m.autor === "asistente" ? (
                  <ContenidoMensaje texto={m.texto} />
                ) : (
                  <p>{m.texto}</p>
                )}
                {m.fuentes && m.fuentes.length > 0 && (
                  <div className="asistente-fuentes">
                    <span className="asistente-fuentes__etiqueta">Fuentes:</span>
                    {m.fuentes.map((f, idx) => (
                      <span key={`${m.id}-f-${idx}`} className="asistente-fuente-chip">
                        {f.seccion || f.titulo}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {cargando && (
              <div className="asistente-msg asistente-msg--asistente asistente-msg--cargando">
                <p>Consultando el reglamento…</p>
              </div>
            )}

            {mensajes.length === 1 && !cargando && (
              <div className="asistente-sugerencias">
                {SUGERENCIAS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="asistente-sugerencia"
                    onClick={() => enviar(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={finListaRef} />
          </div>

          <form className="asistente-panel__entrada" onSubmit={alEnviarFormulario}>
            <input
              type="text"
              value={pregunta}
              onChange={(e) => setPregunta(e.target.value)}
              placeholder="Escribe tu consulta sobre prácticas…"
              maxLength={500}
              disabled={cargando}
              aria-label="Pregunta para el asistente"
            />
            <button type="submit" disabled={cargando || pregunta.trim().length < 3}>
              Enviar
            </button>
          </form>
        </section>
      )}

      {!abierto && mostrarGlobo && (
        <div className="asistente-globo" role="status">
          <button
            type="button"
            className="asistente-globo__contenido"
            onClick={abrirDesdeGlobo}
          >
            ¡Hola! 👋 ¿Tienes dudas sobre prácticas o créditos? ¡Pregúntame aquí!
          </button>
          <button
            type="button"
            className="asistente-globo__cerrar"
            onClick={cerrarGlobo}
            aria-label="Cerrar mensaje de bienvenida"
          >
            ×
          </button>
        </div>
      )}

      <button
        type="button"
        className="asistente-fab"
        onClick={alternarChat}
        onMouseEnter={() => {
          setSobreBoton(true);
          cerrarGlobo();
        }}
        onMouseLeave={() => setSobreBoton(false)}
        onFocus={() => setSobreBoton(true)}
        onBlur={() => setSobreBoton(false)}
        aria-expanded={abierto}
        aria-label={abierto ? "Ocultar asistente" : "Abrir asistente de prácticas"}
      >
        <RobotAvatar estado={estadoRobot} tamano={110} flotando mostrarSombra />
        <span className="asistente-fab__etiqueta">
          {abierto ? "Cerrar asistente" : "💬 Asistente UNSCH"}
        </span>
      </button>
    </div>
  );
}
