import { useState } from "react";

const ESTADOS_VALIDOS = new Set(["idle", "saludo", "pensando", "feliz"]);

export default function RobotAvatar({
  estado = "idle",
  tamano = 72,
  flotando = true,
  mostrarSombra = false,
  alt = "Asistente UNSCH"
}) {
  const [rutaFallida, setRutaFallida] = useState(null);

  const estadoValido = ESTADOS_VALIDOS.has(estado) ? estado : "idle";
  const rutaPreferida = `/robot/${estadoValido}.png`;
  const src = rutaFallida === rutaPreferida ? "/robot/idle.png" : rutaPreferida;

  const clases = [
    "robot-avatar",
    `robot-avatar--${estadoValido}`,
    flotando ? "robot-avatar--flotando" : "",
    mostrarSombra ? "robot-avatar--con-sombra" : ""
  ]
    .filter(Boolean)
    .join(" ");

  function alFallarCarga() {
    if (rutaPreferida !== "/robot/idle.png") {
      setRutaFallida(rutaPreferida);
    }
  }

  return (
    <span className={clases} style={{ width: tamano, height: tamano }}>
      <img
        src={src}
        alt={alt}
        width={tamano}
        height={tamano}
        className="robot-avatar__img"
        draggable={false}
        decoding="async"
        onError={alFallarCarga}
      />
      {mostrarSombra && <span className="robot-avatar__sombra" aria-hidden="true" />}
    </span>
  );
}
