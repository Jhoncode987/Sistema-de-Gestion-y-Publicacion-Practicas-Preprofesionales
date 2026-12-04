const fs = require("node:fs");
const path = require("node:path");

const DIRECTORIO_SWAGGER_UI = path.dirname(require.resolve("swagger-ui-dist/package.json"));

// Página de Swagger UI servida 100% en local usando swagger-ui-dist (funciona offline).
// Usa rutas absolutas bajo /api-docs/ para funcionar igual en /api-docs y /api-docs/ sin redirecciones.
const PAGINA = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>API de Prácticas Preprofesionales UNSCH</title>
    <link rel="stylesheet" href="/api-docs/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/api-docs/swagger-ui-bundle.js"></script>
    <script>
      window.ui = SwaggerUIBundle({ url: "/api-docs/openapi.yaml", dom_id: "#swagger-ui" });
    </script>
  </body>
</html>
`;

// Manejadores puros (req, res) de la documentación OpenAPI de la API.
function crearDocumentacionApi({ archivo = path.join(__dirname, "..", "..", "openapi.yaml") } = {}) {
  const especificacion = fs.readFileSync(archivo, "utf8");

  return {
    directorioAssets: DIRECTORIO_SWAGGER_UI,

    pagina(req, res) {
      res.set("Content-Type", "text/html; charset=utf-8");
      res.send(PAGINA);
    },

    especificacion(req, res) {
      res.set("Content-Type", "application/yaml; charset=utf-8");
      res.send(especificacion);
    }
  };
}

module.exports = { crearDocumentacionApi };
