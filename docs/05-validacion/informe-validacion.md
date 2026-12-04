# Evidencias y resultados de validación de atributos de calidad

Sprint 2, actividad 8. Este informe consolida todas las pruebas ejecutadas y sus evidencias crudas versionadas en [`backend/pruebas/k6/resultados/`](../../backend/pruebas/k6/resultados/), cumpliendo la regla del [protocolo del Sprint 1](../01-analisis-de-sistema/08-escenarios-atributos-calidad.md) de no declarar cumplido ningún objetivo sin evidencia verificable.

## Resumen de estado

| Escenario | Atributo | Herramienta | Evidencia | Estado |
|---|---|---|---|---|
| EQ-01 búsqueda, 20 y 25 usuarios | AC01 Rendimiento | k6 (`eq01-busqueda.js`) | `eq01-20.{json,txt}`, `eq01-25.{json,txt}` | **Cumplido** |
| EQ-02 postulación, 20 y 25 usuarios | AC01 Rendimiento | k6 (`eq02-postulacion.js`) | `eq02-20.{json,txt}`, `eq02-25.{json,txt}` | **Cumplido** |
| EQ-02 ráfaga de 25 solicitudes simultáneas | AC01 / RF05 | k6 (`eq02-rafaga.js`) + PostgreSQL | `eq02-rafaga.{json,txt}` + verificación SQL | **Cumplido** |
| Estrés progresivo hasta 2 000 VUs | AC01 Rendimiento | k6 (`estres-2000.js`) | `estres-2000.{json,txt}` | **Ejecutado (sin degradación > 2 s)** |
| EQ-03 seguridad, 50 denegados y 25 autorizados | AC02 Seguridad | `matriz-seguridad.cjs` | [`eq03-matriz.md`](../../backend/pruebas/k6/resultados/eq03-matriz.md), `eq03-matriz.json` | **Cumplido (alcance Sprint 2)** |
| EQ-04 cambio localizado en adaptador | AC03 Mantenibilidad | Revisión de diff + Jest | `postulaciones.repository.test.cjs`, `usuarios.repository.test.cjs` | **Cumplido** |
| Análisis BD (`EXPLAIN ANALYZE`) | AC01 / Act. 5 | `psql` (`analisis-bd.sql`) | [`analisis-bd.txt`](../../backend/pruebas/k6/resultados/analisis-bd.txt) | **Cumplido** |
| Pruebas automatizadas y cobertura | AC03 / Act. 7 | Jest + GitHub Actions | `npm run test:cobertura` (18 suites, 112 tests) | **Cumplido (92,68 % líneas)** |

---

## Entorno de ejecución

| Dato | Valor |
|---|---|
| Fecha de ejecución | 2026-11-18 (k6, EQ-03, diff EQ-04) y 2026-12-03 (`analisis-bd.sql`, refactor `dominio/`, cobertura Jest final) |
| Commit de referencia | `3acbb36` (corridas k6 y EQ-03) / rama `docs/trazabilidad` integrada en `main` (Sprint 2 final) |
| Equipo (CPU y RAM) | AMD Ryzen AI 7 350 w/ Radeon 860M (16 hilos) · 31,1 GB RAM · Windows 11 (`Windows_NT 10.0.26300`) |
| Versiones | Node.js `v26.13.0` · PostgreSQL `18.6` · k6 `v2.4.0` (`windows/amd64`) · Jest `30.5.2` |
| Semilla (`practicas_carga`) | 104 empresas, 1 005 ofertas, 2 109 usuarios (2 000 estudiantes con créditos verificados), 5 000 postulaciones (`semilla-carga.sql`) |
| Configuración | Backend monolítico Express 5 y PostgreSQL 18.6 locales en el mismo equipo; `Pool` de `pg` con tamaño por defecto (**10 conexiones**) |

---

## EQ-01 — AC01 Rendimiento: búsqueda de ofertas

Protocolo: 1 min de subida + 2 min de calentamiento + 10 min de medición estable, espera de 2 s por iteración. Objetivo: `p95 ≤ 2 000 ms`, fallos `< 1 %` y `0` ofertas no publicadas o de otra carrera/modalidad.

| Corrida | Solicitudes totales (medición) | p50 (medición) | p95 (medición) | Máximo | Caudal | Fallos (medición) | Ofertas incorrectas | Veredicto |
|---|---|---|---|---|---|---|---|---|
| **20 usuarios** (`eq01-20`) | 7 490 (6 000) | 2,72 ms | **4,31 ms** | 42,19 ms | 9,59 req/s | **0,00 %** (0/6 000) | **0** | **Cumple** |
| **25 usuarios** (`eq01-25`) | 9 370 (7 500) | 2,72 ms | **4,43 ms** | 11,72 ms (36,46 ms global) | 12,00 req/s | **0,00 %** (0/7 500) | **0** | **Cumple** |

Las respuestas superan el umbral objetivo con un margen superior a 450×, en coherencia con el tiempo de PostgreSQL (~1,19 ms por búsqueda + conteo según `analisis-bd.txt`).

---

## EQ-02 — AC01 Rendimiento: postulación y ráfaga de concurrencia (RF05)

Protocolo: semilla restaurada entre corridas (`reiniciar-postulaciones.sql`), 1 min subida + 2 min calentamiento + 10 min medición estable. Objetivo: `p95 ≤ 3 000 ms` y fallos `< 1 %` para solicitudes válidas (`201`).

| Corrida | Solicitudes totales (medición) | p50 (medición) | p95 (medición) | Máximo (medición) | Caudal | Fallos (medición) | Veredicto |
|---|---|---|---|---|---|---|---|
| **20 usuarios** (`eq02-20`) | 7 365 (5 855) | 51,79 ms | **73,42 ms** | 2,42 s | 9,42 req/s | **0,00 %** (0/5 855) | **Cumple** |
| **25 usuarios** (`eq02-25`) | 9 184 (7 325) | 49,29 ms | **74,32 ms** | 171,50 ms | 11,76 req/s | **0,00 %** (0/7 325) | **Cumple** |

### Ráfaga concurrente (`eq02-rafaga.js` — 25 solicitudes simultáneas de la misma cuenta a la misma oferta)

| Métrica | Objetivo | Resultado obtenido | Veredicto |
|---|---|---|---|
| Respuestas `201 Created` | Exactamente 1 | **1** | **Cumple** |
| Respuestas `409 Conflict` (duplicado) | Exactamente 24 | **24** | **Cumple** |
| Errores `5xx` | 0 | **0** | **Cumple** |
| Latencia p95 / Máxima | — | 176,36 ms / 214,23 ms | — |
| Comprobación SQL de unicidad (`postulaciones_unica`) | `count(*) = 1` | Verificado en PostgreSQL 18.6: ante doble `INSERT ... ON CONFLICT (oferta_id, estudiante_id) DO NOTHING` sobre `(1, 2100)` produce `INSERT 0 1`, `INSERT 0 0` y `SELECT count(*) = 1` | **Cumple** |

---

## Estrés progresivo hasta 2 000 usuarios virtuales (`estres-2000.js`)

Escenario: rampa progresiva `0 → 200 → 500 → 1 000 → 1 500 → 2 000 VUs` (5 min de subida, 2 min sostenidos en **2 000 VUs**, 1 min de bajada), consultando `GET /api/v1/ofertas` con paginación y filtros, `sleep(2)` entre solicitudes.

| Métrica | Valor obtenido (`estres-2000.txt`) |
|---|---|
| Pico de usuarios virtuales | **2 000 VUs** concurrentes |
| Solicitudes totales completadas | **244 374** |
| Caudal promedio | **507,06 req/s** |
| Latencia mediana (p50) | **26,14 ms** |
| Latencia p90 / p95 | **667,08 ms / 720,21 ms** |
| Latencia máxima | **1,04 s** |
| Tasa de error (`http_req_failed`) | **0,00 %** (0 de 244 374) |
| Checks `responde 200` | **100,00 %** (244 374 / 244 374) |

### Análisis técnico del comportamiento y cuello de botella del pool de `pg`

- **Por qué no superó los 2 s a 2 000 VUs:** con `sleep(2)` por usuario, 2 000 VUs generan un pico efectivo cercano a ~800–900 req/s (507 req/s promediados en toda la rampa). En PostgreSQL, cada consulta `GET /ofertas` ejecuta dos sentencias en paralelo (`SELECT` + `COUNT`, ~0,77 ms + 0,42 ms en buffers calientes).
- **Evidencia del encolamiento en el pool por defecto (`max = 10`):** aunque el 0 % de solicitudes falló, la latencia **p95 saltó 162×** respecto a 25 VUs (de `4,43 ms` a `720,21 ms`) y la mediana subió de `2,72 ms` a `26,14 ms`. Ese crecimiento no proviene de SQL lento (que sigue < 2 ms), sino del **tiempo de espera por una conexión libre en el `Pool` de `pg` (limitado por defecto a 10 conexiones simultáneas)**, más aún considerando que `listarPublicadas` dispara dos consultas con `Promise.all` por cada petición HTTP (demandando hasta 2 conexiones simultáneas por solicitud).
- **Límite estimado y acción futura:** si se elimina el `sleep(2)`, si la tabla crece a >100 000 ofertas o si se mezcla escritura intensiva (`POST /postulaciones`, p95 ~74 ms a 25 VUs), el pool de 10 conexiones se saturaría antes de los 2 000 VUs provocando timeouts (`connectionTimeoutMillis: 5000`). La primera optimización recomendada (antes de pensar en Redis) es ajustar `max` del `Pool` a 25–50 conexiones y evaluar caché de corto TTL únicamente para el conteo total.

---

## EQ-03 — AC02 Seguridad: matriz de autorización (rol, propiedad y ámbito)

Ejecutado con [`backend/pruebas/seguridad/matriz-seguridad.cjs`](../../backend/pruebas/seguridad/matriz-seguridad.cjs) contra el backend real. Detalle caso por caso en [`backend/pruebas/k6/resultados/eq03-matriz.md`](../../backend/pruebas/k6/resultados/eq03-matriz.md).

| Métrica | Objetivo | Resultado obtenido (`eq03-matriz.json`) | Veredicto |
|---|---|---|---|
| Accesos no autorizados rechazados (401/403/404/400) | 50 / 50 | **50 / 50** (`I01`–`I50`) | **Cumple** |
| Controles autorizados exitosos (2xx) | 25 / 25 | **25 / 25** (`V01`–`V25`) | **Cumple** |
| Datos protegidos expuestos en respuestas denegadas | 0 | **0** | **Cumple** |
| Escrituras indebidas (comparación foto antes/después) | 0 | **0** | **Cumple** |

**Aclaración explícita sobre adaptación de alcance (Sprint 1 vs. Sprint 2):** El escenario EQ-03 original del Sprint 1 contemplaba 25 cuentas (incluyendo rol Administrador, cuenta de Oficina de Prácticas con reportes y recursos de al menos 2 escuelas). Dado que en la primera versión funcional (Sprint 2) se implementaron los **3 roles núcleo** (`estudiante`, `empresa`, `coordinador`) sobre una escuela piloto y quedaron diferidos a Sprint 3 los módulos de Reportes/Oficina, edición de ofertas y gestión multi-escuela/Administrador, la matriz conserva exactamente el volumen exigido de **75 casos (50 denegados + 25 autorizados)** repartidos en **5 cuentas reales con sufijo único** (`coord`, `empA`, `empB`, `estA`, `estB`) más peticiones anónimas y con tokens manipulados, cubriendo autenticación, segregación de roles, propiedad cruzada entre empresas y entre estudiantes, anti-autoaprobación y bloqueo de escalada de privilegios en el registro.

---

## EQ-04 — AC03 Mantenibilidad: cambio localizado en adaptador y pruebas de regresión

**Experimento de cambio localizado (commit base `bf80dd9`, 2026-11-18):** Se modificó la consulta SQL de `contarPorEstado` en `postulaciones.repository.cjs` (añadiendo `ORDER BY estado`) manteniendo el contrato del repositorio y la API REST. El cambio afectó **0 archivos fuera de `postulaciones/infraestructura/`** (`git diff --stat`: 1 archivo, +1/-1) y el 100 % de las pruebas de aplicación y presentación siguieron pasando.

**Refuerzo en el cierre del Sprint 2 (2026-12-03):**
1. Se extrajo explícitamente la capa **`dominio/`** en los tres módulos (`identidad`, `ofertas`, `postulaciones`) y se movieron `claves.cjs` y `tokens.cjs` a `identidad/infraestructura/` inyectados como puertos desde `server.cjs`, eliminando toda dependencia de `express`, `pg` y `node:crypto` en `dominio/` y `aplicacion/`.
2. Se añadieron **pruebas unitarias automatizadas de regresión sobre los propios adaptadores** (`usuarios.repository.test.cjs` con 100 % de cobertura, `postulaciones.repository.test.cjs` con 100 % de líneas/ramas incluyendo los candados `pg_advisory_xact_lock`, y `ofertas.repository.test.cjs`), garantizando que futuros cambios SQL validen automáticamente consultas, guardado, conflicto de unicidad y rollback ante fallos de persistencia.

---

## Pruebas automatizadas y reporte de cobertura (Jest + CI)

Comando ejecutado: `npm run test:cobertura` en `backend/` (también automatizado en [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)).

| Indicador | Resultado (`coverage-summary.json`) |
|---|---|
| Suites ejecutadas | **18 passed / 18 total** |
| Pruebas unitarias y de contrato | **112 passed / 112 total** |
| Cobertura de sentencias (`Statements`) | **92,56 %** (872 / 942) |
| Cobertura de ramas (`Branches`) | **90,14 %** (430 / 477) |
| Cobertura de funciones (`Functions`) | **89,02 %** (219 / 246) |
| Cobertura de líneas (`Lines`) | **92,68 %** (861 / 929) |

Desglose por capa:
- `modules/*/dominio`: **100 %** líneas en los 3 módulos.
- `modules/*/aplicacion`: **98,00 %** (`identidad`), **98,87 %** (`ofertas`), **99,25 %** (`postulaciones`).
- `modules/*/infraestructura`: **96,47 %** (`identidad`), **100 %** (`postulaciones`), **32,87 %** (`ofertas.repository.cjs`).
- `modules/*/presentacion`: **92,42 %** (`identidad`), **97,22 %** (`ofertas`), **91,30 %** (`postulaciones`).
- `compartido` (`documentacion-api.cjs`, `normativa.cjs`, `pruebas.cjs`): **94,44 %** (incluye validación de contrato OpenAPI y Swagger UI offline).
