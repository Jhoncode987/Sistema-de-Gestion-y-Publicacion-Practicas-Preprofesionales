# Sistema Web para la Gestión y Publicación de Prácticas Preprofesionales de la UNSCH

## Despliegue en Producción (Sprint 3)

La aplicación se encuentra integrada y desplegada públicamente sobre **HTTPS**:

| Componente | Plataforma | Enlace directo |
|---|---|---|
| **Portal Web (Frontend)** | Vercel (Plan Hobby · CDN Global · Dominio propio HTTPS) | [`https://www.practicasunsch.online`](https://www.practicasunsch.online) *(respaldo Vercel: [`https://practicas-unsch.vercel.app`](https://practicas-unsch.vercel.app))* |
| **API REST (Salud del servicio)** | Render (Web Service · Plan Free · US East) | [`https://practicas-unsch-api.onrender.com/api/v1/salud`](https://practicas-unsch-api.onrender.com/api/v1/salud) |
| **Documentación OpenAPI / Swagger UI** | Render (`swagger-ui-dist` local) | [`https://practicas-unsch-api.onrender.com/api-docs`](https://practicas-unsch-api.onrender.com/api-docs) |
| **Base de datos (PostgreSQL 18)** | Neon (Plan Free · AWS US East 1 · `practicas-unsch` / `production`) | Privada vía TLS (`DATABASE_URL`) |

Ver topología completa, variables de entorno, procedimiento de integración/despliegue continuo y nota sobre *cold start* en **[docs/02-arquitectura/despliegue.md](docs/02-arquitectura/despliegue.md)**.

## Descripción
Propuesta de sistema web para la Universidad Nacional de San Cristóbal de Huamanga (UNSCH), elaborada como parte del curso de Arquitectura de Software. Busca centralizar la gestión de prácticas preprofesionales para estudiantes, empresas y coordinadores.

## Estilo arquitectónico
Se propone un **monolito modular** con una API REST y **Clean Architecture** como enfoque interno. El backend será una única aplicación desplegable organizada en módulos de Usuarios y Autenticación, Ofertas, Postulaciones, Convenios, Notificaciones, Integración Académica y Reportes y Auditoría. PostgreSQL es la persistencia de la primera versión; PostgreSQL es la única base de datos; no se incluyen caché externa, brokers ni microservicios. Se conservan los siete módulos originales. Como referencia funcional se toma el portal de empleo Bumeran (ver [Arquitectura inicial](docs/02-arquitectura/arquitectura-inicial.md)).

## Documentación
La documentación del proyecto se organiza en `docs/` y los ejemplos tecnológicos en `tecnologia/`.

- [Actores](docs/01-analisis-de-sistema/01-actores.md)
- [Historias de usuario](docs/01-analisis-de-sistema/02-historias-del-usuario.md)
- [Requisitos funcionales](docs/01-analisis-de-sistema/03-requisitos-funcionales.md)
- [Atributos de calidad](docs/01-analisis-de-sistema/04-atributos-de-calidad.md)
- [Restricciones](docs/01-analisis-de-sistema/05-restricciones.md)
- [Drivers arquitectónicos](docs/01-analisis-de-sistema/06-driver-arquitectonicos.md)
- [Escenarios medibles de atributos de calidad](docs/01-analisis-de-sistema/08-escenarios-atributos-calidad.md)
- [Arquitectura inicial](docs/02-arquitectura/arquitectura-inicial.md)
- [API REST con referencia funcional Bumeran](docs/02-arquitectura/api-rest.md)
- [Estilo arquitectónico](docs/02-arquitectura/estilo-arquitectonico.md)
- [Enfoque de Clean Architecture](docs/02-arquitectura/enfoque/enfoque-arquitectonico.md)
- [Decisiones arquitectónicas (ADR)](docs/02-arquitectura/decisiones-arquitectonicas.md)
- [Diagramas C4](docs/02-arquitectura/diagramas-c4/diagramas-c4.md)
- [Análisis de base de datos y estrategia de caché](docs/02-arquitectura/analisis-base-de-datos-y-cache.md)
- [Principios SOLID y patrones de diseño](docs/02-arquitectura/solid-y-patrones.md)
- [Despliegue](docs/02-arquitectura/despliegue.md)
- [Estado del sistema y trabajo futuro](docs/02-arquitectura/estado-y-trabajo-futuro.md)
- [Diseño interno](docs/03-diseno-de-software/diseno-interno/01-diseno-interno.md)
- [Especificaciones SDD (Sprint 2)](docs/04-especificaciones-sdd/especificaciones.md)
- [Informe de validación de atributos de calidad (Sprint 2)](docs/05-validacion/informe-validacion.md)
- [Matriz de trazabilidad Sprint 1 vs. Sprint 2](docs/05-validacion/matriz-trazabilidad.md)
- [Ejemplos tecnológicos de Clean Architecture](tecnologia/clean-architecture/README.md)

## Tecnología
- **Backend:** Node.js con Express 5 y el cliente `pg` (SQL explícito, sin ORM).
- **Frontend:** React 19 con Vite.
- **Base de datos:** PostgreSQL, con un esquema por módulo.

La decisión está registrada en el [ADR-006](docs/02-arquitectura/decisiones-arquitectonicas.md).

## Ejecución local
1. Crea una base de datos en PostgreSQL y carga el esquema y los datos de prueba:
   ```
   psql -d nombre_de_la_base -f backend/migrations/001_crear_empresas_y_ofertas.sql
   psql -d nombre_de_la_base -f backend/migrations/002_indices_ofertas.sql
   psql -d nombre_de_la_base -f backend/migrations/003_crear_usuarios.sql
   psql -d nombre_de_la_base -f backend/migrations/004_vincular_empresa_con_usuario.sql
   psql -d nombre_de_la_base -f backend/migrations/005_revision_del_coordinador.sql
   psql -d nombre_de_la_base -f backend/migrations/006_motivo_de_cierre.sql
   psql -d nombre_de_la_base -f backend/migrations/007_perfil_academico_estudiante.sql
   psql -d nombre_de_la_base -f backend/migrations/008_crear_postulaciones.sql
   psql -d nombre_de_la_base -f backend/migrations/009_finalizar_practica.sql
   psql -d nombre_de_la_base -f backend/migrations/010_piso_creditos_practicas.sql
   psql -d nombre_de_la_base -f backend/migrations/011_docente_asesor.sql
   psql -d nombre_de_la_base -f backend/migrations/012_verificacion_creditos.sql
   psql -d nombre_de_la_base -f backend/database/001_datos_prueba.sql
   psql -d nombre_de_la_base -f backend/database/002_datos_prueba_ofertas.sql   # opcional: ~23 ofertas para probar filtros y paginación
   psql -d nombre_de_la_base -f backend/database/003_limpiar_datos_demo.sql     # opcional: borra solo los datos de demostración (RUC 00000000001 a 00000000009)
   ```
2. Backend (puerto 3000):
   ```
   cd backend
   cp .env.example .env     # completa los datos de tu PostgreSQL y JWT_SECRET
   npm install
   npm start                # o npm run dev para reiniciar al guardar
   npm test                 # pruebas automáticas con Jest (no necesitan la base de datos)
   npm run test:cobertura   # igual, con reporte de cobertura en backend/coverage
   # Documentación de la API (Swagger UI offline): http://localhost:3000/api-docs
   ```
   Comprueba que responde en `http://localhost:3000/api/v1/salud`.

   `JWT_SECRET` es obligatorio (mínimo 32 caracteres); sin él el servidor no inicia. Genera uno con:
   ```
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   Estudiantes y empresas se registran desde el portal. El coordinador se crea por script (PowerShell):
   ```
   $env:COORDINADOR_CLAVE="una-clave-segura"
   node scripts/crear-coordinador.cjs coordinador@unsch.edu.pe "Nombre Apellido"
   ```
3. Frontend (puerto 5173):
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Abre `http://localhost:5173`. Vite redirige `/api` al backend.

## Estado
Versión funcional integrada, validada y **desplegada en producción (Sprint 3)** sobre **Vercel** (frontend), **Render** (backend) y **Neon** (PostgreSQL 18). Los tres módulos núcleo (`identidad`, `ofertas` y `postulaciones`) están implementados sobre el monolito modular con las cuatro capas de Clean Architecture (`dominio`, `aplicacion`, `infraestructura` y `presentacion`), API REST documentada en OpenAPI 3 / Swagger UI offline (`/api-docs`) y portal web en React 19. Las pruebas automatizadas comprenden **18 suites y 112 pruebas en Jest** (**92,68 % de cobertura de líneas**) ejecutadas en GitHub Actions (incluyendo `oxlint` y compilación del frontend). Los escenarios de atributos de calidad (**EQ-01**, **EQ-02**, ráfaga de 25, estrés hasta **2 000 VUs**, **EQ-03** de seguridad, **EQ-04** de mantenibilidad y `EXPLAIN ANALYZE` de PostgreSQL) están documentados en [`docs/05-validacion/informe-validacion.md`](docs/05-validacion/informe-validacion.md) y [`docs/05-validacion/matriz-trazabilidad.md`](docs/05-validacion/matriz-trazabilidad.md). Los cuatro módulos restantes (Convenios, Notificaciones, Integración Académica con SIGA y Reportes/Auditoría) quedan documentados como trabajo futuro.
