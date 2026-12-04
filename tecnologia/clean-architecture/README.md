# Ejemplo tecnológico de Clean Architecture

Esta carpeta explica cómo se aplica Clean Architecture en el código real del backend (Node.js con Express 5 y PostgreSQL, ADR-002 y ADR-006) para los tres módulos implementados en el Sprint 2: **`identidad`**, **`ofertas`** y **`postulaciones`**.

## Dónde está cada capa

| Capa | Ubicación | Qué hace |
|---|---|---|
| **Dominio** | `backend/src/modules/<modulo>/dominio/` (`usuario.cjs`, `oferta.cjs`, `elegibilidad.cjs`, `postulacion.cjs`, `errores.cjs`) | Reglas puras del negocio, invariantes (piso de 160 créditos, elegibilidad, validación de ofertas/perfiles/decisiones) y errores de dominio. **Sin dependencias externas** (`express`, `pg`, `node:crypto`). |
| **Aplicación** | `backend/src/modules/<modulo>/aplicacion/` | Casos de uso como fábricas con inyección de dependencias (`crearRegistrarUsuario`, `crearListarOfertas`, `crearPublicarOferta`, `crearPostular`, etc.) y fachadas de contrato entre módulos (`contratos-postulaciones.cjs`). |
| **Infraestructura** | `backend/src/modules/<modulo>/infraestructura/` (`*.repository.cjs`, `claves.cjs`, `tokens.cjs`) | Adaptadores técnicos: consultas SQL parametrizadas con `pg` (un esquema PostgreSQL por módulo, sin claves foráneas cruzadas) y servicios criptográficos (`scrypt`, JWT HS256). |
| **Presentación** | `backend/src/modules/<modulo>/presentacion/` (`*.routes.cjs`, `*.manejadores.cjs`, `errores-http.cjs`, `autenticacion.middleware.cjs`) | Routers de Express, middlewares de autenticación/rol y manejadores puros `(req, res)` que traducen resultados y errores de dominio a respuestas HTTP. |
| **Composición** | `backend/server.cjs` | Raíz de composición: crea el `Pool` de PostgreSQL, instancia adaptadores, casos de uso, fachadas y routers, y monta `/api-docs` (Swagger UI offline). |

## Flujo de una petición (ejemplo: `POST /api/v1/postulaciones`)

1. El portal React envía `POST /api/v1/postulaciones` con token Bearer.
2. El middleware `autenticar` y `requerirRol("estudiante")` validan sesión y rol en `presentacion/`.
3. El manejador puro llama al caso de uso `postular` en `postulaciones/aplicacion/postulaciones.cjs`.
4. El caso de uso consulta identidad (`obtenerPerfilUsuario`) y ofertas (`contratosOfertas`), evalúa las reglas de `postulaciones/dominio/{postulacion,elegibilidad}.cjs` y persiste mediante `postulaciones.repository.cjs` protegido por `UNIQUE (oferta_id, estudiante_id)`.
5. El manejador devuelve `201 Created` o traduce el error de dominio (`400`, `403`, `404`, `409`, `503`).

## Verificación automatizada

- **18 suites / 112 pruebas unitarias y de contrato en Jest** (`npm run test:cobertura` en `backend/`, **92,68 % de cobertura de líneas**), incluyendo pruebas de los casos de uso, manejadores, routers, contrato OpenAPI y repositorios con `pool` simulado.
- Verificación en GitHub Actions (`.github/workflows/ci.yml`) y validación de carga/seguridad en [`docs/05-validacion/informe-validacion.md`](../../docs/05-validacion/informe-validacion.md).

## Trabajo futuro (Sprint 3)

- Replicar esta misma estructura de 4 capas en los cuatro módulos diferidos: **Convenios**, **Notificaciones**, **Integración Académica (adaptador SIGA)** y **Reportes y Auditoría**.
