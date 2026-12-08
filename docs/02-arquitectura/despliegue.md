# Integración y Despliegue en Producción (Sprint 3)

Este documento detalla la plataforma de despliegue en la nube, la topología real de los componentes, la configuración de variables de entorno y el procedimiento reproducible de integración y despliegue continuo del **Sistema Web para la Gestión y Publicación de Prácticas Preprofesionales de la UNSCH**.

---

## 1. Plataforma de despliegue y URLs públicas

El sistema se despliega en una arquitectura desacoplada de tres capas sobre servicios gestionados de nivel gratuito (coherente con **RC04** y **ADR-001** / **ADR-003**):

| Capa / Componente | Proveedor y servicio | Plan y región | Carpeta / Artefacto | URL pública / Acceso |
|---|---|---|---|---|
| **Interfaz Web (SPA)** | **Vercel** (Static / CDN · Dominio propio HTTPS) | Plan Hobby · CDN Global | `frontend/` (React 19 + Vite) | [`https://www.practicasunsch.online`](https://www.practicasunsch.online) *(respaldo: [`https://practicas-unsch.vercel.app`](https://practicas-unsch.vercel.app))* |
| **API REST (Monolito modular)** | **Render** (Web Service) | Plan Free · US East (Virginia) | `backend/` (Node.js + Express 5) | [`https://practicas-unsch-api.onrender.com`](https://practicas-unsch-api.onrender.com) |
| **Verificación de salud** | **Render** (API REST) | Plan Free · US East (Virginia) | `GET /api/v1/salud` y `/api/v1/salud/db` | [`https://practicas-unsch-api.onrender.com/api/v1/salud`](https://practicas-unsch-api.onrender.com/api/v1/salud) |
| **Documentación OpenAPI / Swagger UI** | **Render** (servido en local con `swagger-ui-dist`) | Plan Free · US East (Virginia) | `backend/openapi.yaml` | [`https://practicas-unsch-api.onrender.com/api-docs`](https://practicas-unsch-api.onrender.com/api-docs) |
| **Base de datos relacional** | **Neon** (Serverless PostgreSQL 18) | Plan Free · AWS US East 1 (N. Virginia) · Proyecto `practicas-unsch` · Rama `production` | Esquemas `identidad`, `ofertas`, `postulaciones` (`backend/migrations/001`–`012`) | Acceso privado por TLS (`DATABASE_URL`, `sslmode=require`) |

> **Alineación regional:** Render (Virginia) y Neon (AWS `us-east-1`, N. Virginia) operan en la misma región para minimizar la latencia de red entre el backend y PostgreSQL.

---

## 2. Topología de despliegue e integración

```mermaid
flowchart LR
    Usuario["Navegador del usuario\n(Estudiante, Empresa, Coordinador)"]
    GitHub["GitHub (rama main)\n+ GitHub Actions CI\n(Jest 112 tests + oxlint + build)"]

    subgraph Vercel["Vercel · Plan Hobby (CDN Global)"]
        FE["Portal Web React 19 + Vite\nhttps://www.practicasunsch.online"]
    end

    subgraph Render["Render · Plan Free (US East - Virginia)"]
        API["API REST Node.js + Express 5\nMonolito modular (3 módulos, 4 capas)\nhttps://practicas-unsch-api.onrender.com\n/api/v1/* · /api-docs"]
    end

    subgraph Neon["Neon · Plan Free (AWS US East 1 - N. Virginia)"]
        DB[("PostgreSQL 18\nProyecto: practicas-unsch\nRama: production\nEsquemas: identidad, ofertas, postulaciones")]
    end

    Usuario -->|"HTTPS (TLS)"| FE
    Usuario -->|"HTTPS / JSON\nCORS + Bearer JWT"| API
    FE -. "Compilado con VITE_API_URL" .-> API
    API -->|"PostgreSQL Wire sobre TLS\n(DATABASE_URL · sslmode=require)"| DB
    GitHub -->|"Auto-deploy en push a main"| Vercel
    GitHub -->|"Auto-deploy en push a main"| Render
```

### Comunicación y seguridad entre componentes
- **Frontend → Backend:** `frontend/src/api.js` construye las solicitudes hacia `${VITE_API_URL}/api/v1/...` sobre **HTTPS**, enviando `Authorization: Bearer <token>` en rutas protegidas.
- **CORS estricto:** `backend/server.cjs` valida `CORS_ORIGIN` permitiendo únicamente el origen exacto del frontend en producción (`https://www.practicasunsch.online`), respondiendo `204` a preflights `OPTIONS` con métodos `GET, POST, PUT, OPTIONS` y cabeceras `Content-Type, Authorization`.
- **Backend → Base de datos:** el cliente `pg` (`Pool`) se conecta a Neon mediante `DATABASE_URL` con cifrado TLS obligatorio (`sslmode=require`) y `connectionTimeoutMillis: 5000`.

---

## 3. Variables de entorno requeridas

Ninguna credencial real se guarda en el repositorio; las plantillas reproducibles están en [`backend/.env.example`](../../backend/.env.example) y [`frontend/.env.example`](../../frontend/.env.example).

### Render (servicio `backend`)

| Variable | Obligatoria | Descripción / Formato esperado |
|---|---|---|
| `DATABASE_URL` | Sí (en nube) | Cadena de conexión PostgreSQL de Neon (`postgresql://<usuario>:<clave>@<host-neon>/<db>?sslmode=require`). Si no se define en local, `pg` usa `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`. |
| `JWT_SECRET` | Sí | Clave secreta aleatoria de al menos 32 caracteres para firmar tokens HS256 (sin ella el servidor aborta el arranque). |
| `CORS_ORIGIN` | Sí (en nube) | Origen exacto del portal web, con `https://` y sin barra final (ejemplo: `https://www.practicasunsch.online`). |
| `PORT` | Automática | Puerto HTTP asignado por Render (en local por defecto `3000`). |

### Vercel (proyecto `frontend`)

| Variable | Obligatoria | Descripción / Formato esperado |
|---|---|---|
| `VITE_API_URL` | Sí (en nube) | URL base del backend en Render sin barra final (ejemplo: `https://practicas-unsch-api.onrender.com`). Se inyecta en tiempo de compilación (`vite build`); si cambia, debe redesplegarse el frontend. |

---

## 4. Procedimiento reproducible de integración y despliegue

### 4.1. Preparación de la base de datos (Neon — PostgreSQL 18)
1. Crear el proyecto `practicas-unsch` en **Neon** (región **AWS US East 1 — N. Virginia**, motor **PostgreSQL 18**, rama `production`) y copiar el `DATABASE_URL` con `sslmode=require`.
2. Ejecutar las **12 migraciones SQL** en orden estricto desde la raíz del repositorio (PowerShell):
   ```powershell
   $env:PGCLIENTENCODING = "UTF8"
   Get-ChildItem backend\migrations\*.sql | Sort-Object Name | ForEach-Object {
     psql $env:DATABASE_URL -f $_.FullName
   }
   ```
   *(Migraciones incluidas: `001_crear_empresas_y_ofertas.sql` a `012_verificacion_creditos.sql`.)*
3. Crear la cuenta inicial de coordinador (no existe registro público para este rol por seguridad, ADR-008):
   ```powershell
   $env:COORDINADOR_CLAVE = "<clave-segura-min-8-chars>"
   node backend\scripts\crear-coordinador.cjs coordinador@unsch.edu.pe "Coordinador de Prácticas"
   ```
4. *(Opcional)* Cargar datos de demostración con `backend/database/002_datos_prueba_ofertas.sql` o limpiarlos con `backend/database/003_limpiar_datos_demo.sql`.

### 4.2. Despliegue del Backend (Render — Web Service)
1. En **Render**, crear un **Web Service** conectado al repositorio GitHub sobre la rama `main`.
2. Configurar los parámetros de compilación y arranque:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Cargar las variables `DATABASE_URL`, `JWT_SECRET` y `CORS_ORIGIN` en *Environment*.
4. Verificar los endpoints de salud y documentación tras el despliegue:
   - `GET https://practicas-unsch-api.onrender.com/api/v1/salud` → `{"estado":"ok",...}`
   - `GET https://practicas-unsch-api.onrender.com/api/v1/salud/db` → verifica `SELECT 1` contra Neon
   - `GET https://practicas-unsch-api.onrender.com/api-docs/` → Swagger UI operativo

### 4.3. Despliegue del Frontend (Vercel)
1. En **Vercel**, importar el repositorio GitHub sobre la rama `main`.
2. Configurar el proyecto:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite` (Build: `npm run build`, Output: `dist`)
3. Definir la variable `VITE_API_URL=https://practicas-unsch-api.onrender.com` y desplegar.
4. Confirmar que `CORS_ORIGIN` en Render coincide exactamente con `https://www.practicasunsch.online`.

### 4.4. Integración y despliegue continuo (CI/CD)
- **Integración Continua (GitHub Actions — [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)):** cada `push` o `pull_request` hacia `main` ejecuta automáticamente:
  1. Job **Backend (Jest):** `npm install` + `npm run test:cobertura` (18 suites, 112 pruebas, cobertura >92 %) y publica el artefacto `cobertura-backend`.
  2. Job **Frontend:** `npm install` + `npm run lint` (`oxlint`) + `npm run build` (`vite build`).
- **Despliegue Continuo (CD):** tras cada actualización en `main`, **Vercel** y **Render** reconstruyen y publican automáticamente la nueva versión sin intervención manual.
- **Evolución de esquema:** las migraciones SQL nuevas no se aplican solas al iniciar el servidor; deben ejecutarse contra Neon (`production`) antes de desplegar el código que las requiere.

---

## 5. Nota técnica: arranque en frío (*cold start*) en planes gratuitos

Al operar sobre infraestructura de costo cero (RC04), existen comportamientos esperados ante inactividad:
- **Render (Plan Free):** suspende el contenedor del Web Service tras ~15 minutos sin tráfico HTTP. La primera petición posterior desencadena un *cold start* que puede demorar entre **30 y 60 segundos**; las peticiones siguientes responden normalmente en milisegundos.
- **Neon (Plan Free):** suspende automáticamente el cómputo de PostgreSQL tras inactividad y lo reactiva bajo demanda en **1 a 3 segundos** sin pérdida de datos.
- **Recomendación operativa previa a demostraciones:** abrir `https://practicas-unsch-api.onrender.com/api/v1/salud/db` uno o dos minutos antes de iniciar una presentación para despertar simultáneamente Render y Neon.

---

## 6. Dominio propio (activo en producción)

El portal web se sirve con HTTPS en el dominio propio **`https://www.practicasunsch.online`** (con `https://practicasunsch.online` redirigido al dominio principal y `https://practicas-unsch.vercel.app` disponible como subdominio secundario de respaldo en Vercel). Para asociar o cambiar un dominio adicional, se configura en *Vercel → Settings → Domains*, se actualiza el registro DNS (`CNAME` o `A`) y se sincroniza `CORS_ORIGIN` en Render. El backend permanece en `https://practicas-unsch-api.onrender.com`.
