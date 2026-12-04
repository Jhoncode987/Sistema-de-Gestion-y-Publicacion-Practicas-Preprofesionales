# API REST propia con referencia funcional Bumeran

## Referencia y alcance

Se toman como referencia los flujos observables de empresas, avisos, candidatos y postulaciones. Las capacidades están documentadas en [publicación y gestión de candidatos](https://www.bumeran.com.pe/productos/talento/) y [seguimiento de postulaciones](https://www.bumeran.com.pe/blog/buscar-trabajo/que-hacer-despues-de-postular-a-un-empleo-en-bumeran/), consultados durante la revisión funcional del proyecto.

Las rutas siguientes son **propuestas de nuestro sistema UNSCH**, no endpoints oficiales de Bumeran. No se consume su API privada ni se atribuye a Bumeran nuestro stack técnico.

La API es la entrada del mismo backend monolítico. Conserva los siete módulos originales y PostgreSQL como única base. Los módulos no se llaman por HTTP entre sí.

## Correspondencia y operaciones

| Flujo funcional | Ruta propuesta | Módulo y permiso |
|---|---|---|
| Cuenta de candidato/empresa | POST /api/v1/usuarios | Usuarios y Autenticación: registro de estudiante/representante, sin autoasignación de roles institucionales. |
| Inicio de sesión | POST /api/v1/sesiones | Usuarios y Autenticación: verificar credenciales. |
| Perfil empresarial | POST /api/v1/empresas | Ofertas: registrar perfil pendiente vinculado a cuenta. Es un recurso HTTP, no un módulo nuevo. |
| Validación institucional propia | PATCH /api/v1/empresas/{id}/validacion | Ofertas: coordinador aprueba o rechaza empresa. |
| Publicación de aviso | POST /api/v1/ofertas | Ofertas: empresa validada envía oportunidad a revisión. |
| Revisión institucional propia | PATCH /api/v1/ofertas/{id}/validacion | Ofertas: coordinador decide publicación por separado. |
| Edición y cierre de aviso | PATCH /api/v1/ofertas/{id} | Ofertas: solo empresa propietaria; cambios de requisitos publicados vuelven a revisión. |
| Búsqueda de oportunidades | GET /api/v1/ofertas?modalidad=remota&page=1&pageSize=20 | Ofertas: filtrar por carrera/ciclo de la identidad autenticada y vigencia. |
| Postulación a aviso | POST /api/v1/postulaciones | Postulaciones: estudiante autenticado; cuerpo con ofertaId, identidad derivada de credenciales. |
| Mis postulaciones | GET /api/v1/me/postulaciones | Postulaciones: solo candidaturas propias. |
| Administración de candidatos | GET /api/v1/ofertas/{id}/postulaciones | Postulaciones: empresa propietaria o coordinador autorizado. |
| Evaluación empresarial | PATCH /api/v1/postulaciones/{id}/estado | Postulaciones: revisión, selección o rechazo por empresa propietaria. |
| Convenio institucional propio | POST /api/v1/convenios | Convenios: coordinador autorizado; requiere selección confirmada. |
| Seguimiento institucional propio | PATCH /api/v1/convenios/{id}/estado | Convenios: transiciones del documento. |
| Seguimiento de práctica propio | PATCH /api/v1/convenios/{id}/practica/estado | Convenios: transiciones de práctica separadas del documento. |
| Avisos internos propios | GET /api/v1/me/notificaciones | Notificaciones: solo avisos del destinatario. |
| Lectura de aviso propio | PATCH /api/v1/me/notificaciones/{id} | Notificaciones: destinatario marca lectura. |
| Reportes propios | GET /api/v1/reportes?periodo=2026-II&carrera=sistemas&formato=pdf | Reportes y Auditoría: permiso de reportes; json para dashboard, pdf o xlsx para exportación. |

El contrato académico es interno: Postulaciones llama a Integración Académica y esta usa el adaptador SIGA si se autoriza. No es una API de Bumeran.

## Respuestas y validación del backend

- HTTPS y JSON; los reportes exportados usan su tipo de archivo. Listados con items, page, pageSize y total; pageSize máximo 20.
- 200 para consulta/actualización; 201 para creación; 400 para formato inválido; 401 sin credenciales válidas; 403 sin permiso, propiedad o ámbito; 404 para recurso inexistente.
- 409 para duplicidad, transición inválida u oferta cerrada/cambiada concurrentemente.
- 422 si los requisitos académicos no se cumplen; 503 si una verificación necesaria no está disponible. No confundir no elegible con falla técnica.
- Error JSON con codigo, mensaje y correlationId; no exponer SQL ni secretos.
- Antes del registro: consultar oferta, validar elegibilidad y revalidar vigencia/requisitos dentro de la transacción por contrato de Ofertas.
- RF05 se protege mediante restricción única estudiante–oferta. Una ráfaga de 25 solicitudes idénticas crea una sola fila.
- Notificaciones y auditoría obligatorias se coordinan mediante la unidad de trabajo del mismo backend.

## Estado

El backend usa Node.js con Express 5 (ADR-006). Estado de implementación:

| Ruta | Estado | Observaciones |
|---|---|---|
| GET /api/v1/salud | Implementada | Comprobación de que el backend responde; no forma parte del contrato de negocio. |
| GET /api/v1/salud/db | Implementada | Diagnóstico de la conexión con PostgreSQL. |
| GET /api/v1/ofertas | Implementada de forma parcial | Ofertas publicadas, de empresas aprobadas y con fecha límite vigente. Filtros: `q` (título, empresa o descripción), `modalidad` (presencial, remota o hibrida), `carrera` y `ciclo` (ofertas con ciclo mínimo igual o menor). Paginación con `page` y `pageSize` (9 por defecto, máximo 50). Responde `{ items, page, pageSize, total }`. Requiere sesión iniciada (cualquier rol): el portal muestra primero el inicio de sesión y las ofertas aparecen al ingresar. Sin token responde 401 `NO_AUTENTICADO`. |
| GET /api/v1/ofertas/filtros | Implementada | Requiere sesión iniciada. Carreras con ofertas vigentes y modalidades disponibles, para llenar los filtros del portal. |
| POST /api/v1/auth/registro | Implementada | Crea una cuenta institucional de estudiante (`codigoEstudiante`; el correo debe ser `@unsch.edu.pe`) o una cuenta de empresa (`ruc`, `razonSocial`; correo libre) y devuelve `{ usuario, token }` con 201. El coordinador no se registra aquí. Errores: 400 `DATOS_INVALIDOS`, 409 `CUENTA_DUPLICADA`. |
| POST /api/v1/auth/login | Implementada | Recibe `{ correo, clave }` y devuelve `{ usuario, token }`. Errores: 401 `CREDENCIALES_INVALIDAS` (mismo mensaje para correo inexistente, clave incorrecta o cuenta inactiva) y 429 `DEMASIADOS_INTENTOS`. |
| GET /api/v1/auth/yo | Implementada | Con `Authorization: Bearer <token>` devuelve `{ usuario }`; 401 `NO_AUTENTICADO` si falta o venció. |
| POST /api/v1/ofertas | Implementada | Solo rol empresa. Recibe `titulo`, `descripcion`, `carrera`, `ciclo_minimo` (1 a 10), `creditos_minimos` (160 a 250; 160 si se omite, por la norma de la Escuela), `modalidad`, `vacantes` (1 a 100) y `fecha_limite` (AAAA-MM-DD, posterior a hoy y máximo 365 días). Responde 201 con la oferta en estado `pendiente_revision`; la empresa se toma de la cuenta, nunca del cuerpo. Errores: 400 `DATOS_INVALIDOS`, 403 `ACCESO_DENEGADO`, 409 `RUC_EN_USO`. |
| GET /api/v1/ofertas/mias | Implementada | Solo rol empresa. Devuelve `{ empresa: { razonSocial, ruc, estado }, items }` con todas sus ofertas, en cualquier estado. |
| GET /api/v1/coordinacion/pendientes | Implementada | Solo rol coordinador. Devuelve `{ empresas, ofertas }` con las empresas en `pendiente` y las ofertas en `pendiente_revision`. |
| POST /api/v1/coordinacion/empresas/{id}/aprobar y /rechazar | Implementada | Solo coordinador. Rechazar exige `{ motivo }` (5 a 500 caracteres). Solo cambia empresas `pendiente`; guarda quién decidió y cuándo. Errores: 404 `NO_ENCONTRADO`, 409 `TRANSICION_INVALIDA`. |
| POST /api/v1/coordinacion/ofertas/{id}/aprobar y /rechazar | Implementada | Solo coordinador. Publicar exige empresa aprobada y fecha límite vigente (409 `EMPRESA_NO_APROBADA` u `OFERTA_VENCIDA`); rechazar siempre es posible. La decisión es atómica: si dos coordinadores deciden a la vez, uno recibe 409 `TRANSICION_INVALIDA`. |
| POST /api/v1/ofertas/{id}/cerrar | Implementada | Solo rol empresa. Cierra una oferta propia en `pendiente_revision` o `publicada`; una oferta ajena responde 404 igual que una inexistente. Errores: 404 `NO_ENCONTRADO`, 409 `TRANSICION_INVALIDA`. |
| POST /api/v1/coordinacion/ofertas/{id}/cerrar | Implementada | Solo coordinador. Retira una oferta `publicada` con `{ motivo }` obligatorio, que la empresa ve. Las ofertas nunca se borran: pasan a `cerrada` y conservan su historial. |
| PUT /api/v1/auth/perfil-academico | Implementada | Solo estudiante. Guarda `carrera`, `ciclo` (1–10) y `creditosAprobados` (0–250), declarados hasta integrar SIGA. El registro del estudiante también los pide. |
| PUT /api/v1/auth/reporte-notas | Implementada | Solo estudiante. Cuerpo: el PDF tal cual (`Content-Type: application/pdf`, máximo 2 MB, debe empezar con `%PDF-`). Reemplaza el reporte anterior. 400 `DATOS_INVALIDOS` si no es un PDF válido. |
| GET /api/v1/auth/estudiantes | Implementada | Solo coordinador. Parámetros `estado` (`pendientes` por defecto, `verificados`, `todos`) y `page`. Lista estudiantes con `creditosVerificados` y `tieneReporte`; los pendientes con reporte van primero. |
| GET /api/v1/auth/estudiantes/{id}/reporte | Implementada | Solo coordinador. Devuelve el PDF del estudiante (`no-store`). 404 si no existe o no subió reporte. |
| PUT /api/v1/auth/estudiantes/{id}/verificacion | Implementada | Solo coordinador. Cuerpo `{ "creditos": 0–250 }`: el total que sumó del reporte. Guarda los créditos, quién verificó y cuándo. 404 si el estudiante no existe o no subió reporte. Si el estudiante cambia después sus créditos declarados, la verificación se pierde. |
| POST /api/v1/postulaciones | Implementada | Solo estudiante. Cuerpo `{ ofertaId }`. 409: `YA_TIENE_PRACTICA`, `PERFIL_INCOMPLETO`, `OFERTA_NO_VIGENTE`, `NO_ELEGIBLE` (con `motivos`), `POSTULACION_DUPLICADA`. |
| GET /api/v1/postulaciones/mias | Implementada | Solo estudiante. Sus postulaciones con el detalle de cada oferta. |
| POST /api/v1/postulaciones/{id}/retirar | Implementada | Solo estudiante, solo si está `pendiente`. |
| GET /api/v1/postulaciones/oferta/{ofertaId} | Implementada | Solo la empresa dueña de la oferta: postulantes con su perfil académico. Una oferta ajena responde 404. |
| POST /api/v1/postulaciones/{id}/aceptar y /rechazar | Implementada | Solo la empresa dueña. Aceptar controla las vacantes con candado (409 `SIN_CUPO`); al cubrirlas, la oferta se cierra y las pendientes se rechazan. Un estudiante solo puede tener una práctica aceptada (409 `ESTUDIANTE_YA_ACEPTADO`); al aceptarlo se retiran sus demás postulaciones pendientes. Rechazar admite `{ motivo }` opcional. |
| POST /api/v1/postulaciones/{id}/finalizar | Implementada | Empresa dueña o coordinador. Solo una postulación `aceptada` pasa a `finalizada` (409 `TRANSICION_INVALIDA` en otro caso). Libera al estudiante para postular de nuevo. |
| PUT /api/v1/postulaciones/{id}/asesor | Implementada | Solo coordinador. Recibe `nombre` (3 a 120 caracteres) del docente asesor y lo registra (o cambia) en una postulación `aceptada`. 404 si no existe, 409 `TRANSICION_INVALIDA` si no está aceptada. El nombre se muestra al estudiante, a la empresa y en la vista de coordinación (`asesorNombre`). |
| GET /api/v1/postulaciones/coordinacion | Implementada | Solo coordinador. Resumen por estado (`resumen`) y listado paginado (20 por página) con estudiante y oferta. Parámetros opcionales `estado` y `page`. |
| Resto de rutas de la tabla | Pendientes | |

**Alineación y diferencias documentadas respecto a la propuesta inicial del Sprint 1:**

- **Nomenclatura de rutas (alineadas con `backend/openapi.yaml`):** durante la implementación del Sprint 2 se simplificaron los prefijos para reflejar cada módulo (`POST /api/v1/auth/registro`, `POST /api/v1/auth/login`, `GET /api/v1/auth/yo`, `PUT /api/v1/auth/perfil-academico`, `GET /api/v1/postulaciones/mias`, `GET /api/v1/postulaciones/oferta/{ofertaId}`, `POST /api/v1/coordinacion/empresas/{id}/aprobar|rechazar`, `POST /api/v1/coordinacion/ofertas/{id}/aprobar|rechazar|cerrar`, `POST /api/v1/postulaciones/{id}/aceptar|rechazar|retirar|finalizar`, `PUT /api/v1/postulaciones/{id}/asesor`). Todas las rutas implementadas están verificadas automáticamente contra `backend/openapi.yaml` mediante `documentacion-api.test.cjs`.
- **Códigos HTTP de error (`400`, `401`, `403`, `404`, `409`, `429`, `503`):** todos los códigos de seguridad, autorización, inexistencia, conflicto y límite de intentos ya están implementados con estructura uniforme `{ codigo, mensaje }` (más `motivos[]` en `NO_ELEGIBLE`).
- **Uso de `409 Conflict` en lugar de `422 Unprocessable Entity` para elegibilidad (`NO_ELEGIBLE`):** todas las reglas de negocio de `POST /api/v1/postulaciones` (`PERFIL_INCOMPLETO`, `CREDITOS_NO_VERIFICADOS`, `YA_TIENE_PRACTICA`, `OFERTA_NO_VIGENTE`, `NO_ELEGIBLE`, `POSTULACION_DUPLICADA`) devuelven `409` con código estable (`ReglaDeNegocioError`) y lista detallada `motivos[]`, reservando `400` para errores de formato de entrada (`DatosInvalidosError`). Así el cliente distingue de forma homogénea validación sintáctica (`400`) frente a estado/reglas de negocio (`409`).
- **`correlationId` fuera del alcance del Sprint 2:** el trazado distribuido con `correlationId` en las respuestas de error queda diferido para el módulo de Reportes y Auditoría (Sprint 3).
- **RF03 (perfil académico y filtros):** `carrera`, `ciclo` y `creditosAprobados` ya forman parte del perfil del estudiante (`PUT /api/v1/auth/perfil-academico`) y se validan en la postulación junto con la verificación manual de créditos (ADR-011). En `GET /api/v1/ofertas`, los filtros siguen siendo seleccionables desde la URL para facilitar la exploración; el prefiltrado automático obligatorio desde SIGA queda sujeto a RC02/ADR-004.

La especificación OpenAPI 3 está en `backend/openapi.yaml` y se muestra con Swagger UI **servido en local (offline)** con `swagger-ui-dist` en `/api-docs` del backend; una prueba automática verifica que toda ruta implementada esté documentada. Un cambio de adaptador conserva estos contratos mientras no cambie el comportamiento del negocio (AC03).
