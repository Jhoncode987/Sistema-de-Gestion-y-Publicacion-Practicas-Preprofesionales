# Análisis de la base de datos y estrategia de caché

Sprint 2, actividad 5. Responde dos preguntas: ¿cómo se comporta PostgreSQL con las consultas reales del sistema? y ¿hace falta una caché?

## Método

- Las consultas analizadas son exactamente las que ejecutan los repositorios de Identidad, Ofertas y Postulaciones (`backend/src/modules/*/infraestructura`).
- Se ejecutó `EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)` mediante [`backend/pruebas/analisis-bd.sql`](../../backend/pruebas/analisis-bd.sql) sobre la base local `practicas_carga` (PostgreSQL 18.6, mismo equipo de las pruebas k6: AMD Ryzen AI 7 350, 16 hilos, 31.1 GB RAM), con la semilla del protocolo de carga tras `ANALYZE`: **104 empresas, 1 005 ofertas, 2 109 usuarios y 5 000 postulaciones**.
- La salida completa sin editar está registrada en [`backend/pruebas/k6/resultados/analisis-bd.txt`](../../backend/pruebas/k6/resultados/analisis-bd.txt).
- Como referencia de escalado, se evaluó además el plan de búsqueda a **100 000 ofertas** (100× la semilla) frente a índices parciales candidatos.

## Índices existentes

| Tabla | Índice | Para qué |
|---|---|---|
| `ofertas.ofertas` | `(estado, fecha_limite)` | Ofertas publicadas y vigentes |
| `ofertas.ofertas` | `(empresa_id)` | Ofertas de una empresa |
| `postulaciones.postulaciones` | `UNIQUE (oferta_id, estudiante_id)` | Regla RF05 (sin duplicados) y postulantes de una oferta |
| `postulaciones.postulaciones` | `(estudiante_id)` | Mis postulaciones y "¿ya tiene una práctica aceptada?" |
| `postulaciones.postulaciones` | `(oferta_id, estado)` | Conteo de vacantes ocupadas y resumen por estado (`Index Only Scan`) |

## Resultados reales en el equipo de pruebas (PostgreSQL 18.6, caché de buffers tibia)

| # | Consulta | Plan observado (`EXPLAIN ANALYZE`) | Tiempo de ejecución |
|---|---|---|---|
| 1 | Búsqueda de ofertas, página 5 (`modalidad` + `carrera`) | `Hash Join` + `Seq Scan` sobre 1 005 ofertas y 104 empresas + `top-N heapsort` (`shared hit=46`) | **0,770 ms** |
| 2 | Conteo total del mismo filtro | `Aggregate` + `Hash Join` + `Seq Scan` (`shared hit=43`) | **0,415 ms** |
| 3 | Búsqueda por texto (`ILIKE '%práctica 77%'`) | `Hash Join` + `Seq Scan` (un índice B-Tree estándar no acelera `%texto%`) | **1,807 ms** |
| 4 | ¿Ya tiene práctica aceptada? (`estudiante_id = 500`) | `Bitmap Index Scan` en `idx_postulaciones_estudiante` + `Bitmap Heap Scan` | **0,097 ms** |
| 5 | Inserción de postulación (comprobación índice único) | `Insert` con verificación en `postulaciones_unica` (`BEGIN ... ROLLBACK`) | **0,479 ms** |
| 6 | Mis postulaciones del estudiante | `Bitmap Index Scan` en `idx_postulaciones_estudiante` + `Sort` | **0,066 ms** |
| 7 | Postulantes de una oferta (vista empresa) | `Bitmap Index Scan` en `idx_postulaciones_oferta_estado` + `Sort` | **0,149 ms** |
| 8a | Resumen de coordinación (`GROUP BY estado`) | `HashAggregate` sobre `Index Only Scan` en `idx_postulaciones_oferta_estado` | **1,449 ms** |
| 8b | Listado de coordinación por estado (página 1 de 20) | `Seq Scan` sobre 5 000 filas + `top-N heapsort` | **2,264 ms** |
| 9 | Verificación de créditos: estudiantes pendientes | `Seq Scan` sobre 2 109 usuarios + `Sort` | **0,529 ms** |

Con tablas de ~1 000 ofertas (41 páginas en disco) PostgreSQL elige lecturas secuenciales porque resultan más baratas que un recorrido aleatorio por índice. Todas las consultas están **entre 0,07 ms y 2,26 ms** —tres órdenes de magnitud por debajo de los objetivos de p95 (2 s y 3 s)—, lo que se confirma en las pruebas k6 (EQ-01 p95 = 4,43 ms; EQ-02 p95 = 74,32 ms).

## Escalado: referencia a 100 000 ofertas

| Consulta | Con los índices actuales | Con índices parciales candidatos |
|---|---|---|
| Página de resultados (`ORDER BY id DESC LIMIT 20`) | **0,18 ms**: recorre la clave primaria hacia atrás y se detiene al juntar los resultados | 21 ms (empeora: lee por el índice de filtro y luego ordena) |
| Conteo del filtro | 16 ms (lectura secuencial paralela) | 9,6 ms |

Conclusiones:

1. La página de resultados escala bien sin cambios: el orden por `id` descendente aprovecha la clave primaria y termina pronto.
2. El conteo total (para la paginación) crece de forma lineal con los datos; a 100 000 ofertas cuesta 16 ms, muy por debajo del objetivo.
3. Los índices parciales probados **no se adoptan**: ahorran ~6 ms en el conteo pero degradan la consulta principal de 0,18 ms a 21 ms y añaden costo de escritura.

## Postulaciones y concurrencia

- La unicidad estudiante–oferta la garantiza la restricción única `postulaciones_unica (oferta_id, estudiante_id)`, no el código: ante una ráfaga de 25 solicitudes idénticas (`eq02-rafaga.js`), PostgreSQL aceptó exactamente **1 inserción (`201`)** y rechazó **24 (`409`)**, con `0` errores `5xx`.
- Aceptar a un postulante usa bloqueos consultivos de transacción (`pg_advisory_xact_lock`) por oferta y por estudiante. Serializan únicamente decisiones sobre la misma oferta o el mismo estudiante; no bloquean búsquedas ni nuevas postulaciones.
- La transacción ejecuta solo consultas indexadas (< 1 ms), manteniendo el candado durante milisegundos.

## Estrategia de caché

**Decisión: no incorporar caché externa ni en memoria en esta entrega**, coherente con **RC05** y **ADR-003** (PostgreSQL como única persistencia, sin Redis ni cachés adicionales).

Razones técnicas respaldadas por las mediciones:

- La búsqueda completa de ofertas (`consulta + conteo`) tarda **~1,19 ms** en PostgreSQL (`0,770 ms + 0,415 ms`). Incluso bajo estrés progresivo hasta **2 000 usuarios virtuales concurrentes** (`507 req/s`), el p95 fue de **720,21 ms** con **0,00% de errores**, muy por debajo del umbral de 2 000 ms.
- Los resultados cambian cuando la coordinación publica o cierra ofertas y cuando se cubren vacantes; una caché introduciría riesgo de mostrar ofertas cerradas o sin cupo e impondría lógica de invalidación innecesaria.
- Una caché en memoria dentro de un único proceso dificultaría un eventual escalado horizontal futuro.

Criterios objetivos para reevaluar la introducción de caché:

1. Si en tráfico real o estrés mixto el p95 de búsqueda supera **2 s** y el perfilado confirma que el cuello de botella está en PostgreSQL (y no en el tamaño del pool de conexiones de `pg`, hoy en el valor por defecto de 10).
2. Si el conteo total de ofertas supera **100 ms** con crecimiento real de datos.

Opciones ordenadas de menor a mayor complejidad si se alcanza alguno de los criterios anteriores: (a) elevar `max` del `Pool` de `pg` (de 10 a 25–50 conexiones); (b) caché en memoria de 30–60 s solo para `/ofertas/filtros` y el conteo total; (c) paginación por cursor para eliminar `COUNT(*)`; (d) Redis únicamente si se despliegan múltiples instancias del backend.

## Alcance y límites del análisis

- Los datos son sintéticos con distribución uniforme; datos reales con carreras muy concentradas podrían alterar la selectividad.
- `EXPLAIN ANALYZE` mide consultas individuales sin contención; el comportamiento concurrente queda validado por separado mediante k6 (EQ-01, EQ-02, ráfaga y estrés a 2 000 VUs) en [`docs/05-validacion/informe-validacion.md`](../05-validacion/informe-validacion.md).
