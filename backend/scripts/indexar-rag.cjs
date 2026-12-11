// Script de ingesta inicial del Agente RAG (módulo Asistente).
// Lee todos los archivos .md de backend/docs-rag/, aplica la migración 013 si hace falta
// e indexa sus fragmentos con embeddings de 768 dimensiones en PostgreSQL (pgvector).
// Uso:
//   cd backend
//   node scripts/indexar-rag.cjs            # omite documentos sin cambios
//   node scripts/indexar-rag.cjs --forzar   # reindexa todos los documentos
const fs = require("node:fs");
const path = require("node:path");

require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { Pool } = require("pg");
const { crearVectoresRepository } = require("../src/modules/asistente/infraestructura/vectores.repository.cjs");
const { crearAdaptadorGemini, calcularHashSha256 } = require("../src/modules/asistente/infraestructura/gemini.adapter.cjs");
const { crearIndexarDocumento } = require("../src/modules/asistente/aplicacion/indexar-documento.cjs");

const CARPETA_DOCS = path.join(__dirname, "..", "docs-rag");
const ARCHIVO_MIGRACION = path.join(__dirname, "..", "migrations", "013_esquema_asistente.sql");

function extraerTitulo(contenido, nombreArchivo) {
  const match = /^#\s+(.+)$/m.exec(contenido);
  return match ? match[1].trim() : nombreArchivo.replace(/\.md$/i, "");
}

async function principal() {
  const forzar = process.argv.includes("--forzar");

  if (!process.env.GEMINI_API_KEY) {
    console.error("Falta GEMINI_API_KEY en backend/.env o en el entorno.");
    process.exitCode = 1;
    return;
  }

  if (!fs.existsSync(CARPETA_DOCS)) {
    console.error(`No se encontró la carpeta de documentos RAG: ${CARPETA_DOCS}`);
    process.exitCode = 1;
    return;
  }

  const archivos = fs
    .readdirSync(CARPETA_DOCS)
    .filter((f) => f.toLowerCase().endsWith(".md"))
    .sort();

  if (archivos.length === 0) {
    console.error("No hay archivos .md en backend/docs-rag/ para indexar.");
    process.exitCode = 1;
    return;
  }

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || undefined,
    connectionTimeoutMillis: 10000
  });

  try {
    // Asegura extensión pgvector, esquema asistente y tablas antes de indexar.
    const sqlMigracion = fs.readFileSync(ARCHIVO_MIGRACION, "utf8");
    await pool.query(sqlMigracion);

    const vectoresRepo = crearVectoresRepository(pool);
    const gemini = crearAdaptadorGemini({ apiKey: process.env.GEMINI_API_KEY });
    const indexar = crearIndexarDocumento({
      embeddingsPuerto: gemini,
      vectoresRepo,
      calcularHash: calcularHashSha256
    });

    for (const archivo of archivos) {
      const ruta = path.join(CARPETA_DOCS, archivo);
      const contenido = fs.readFileSync(ruta, "utf8");
      const titulo = extraerTitulo(contenido, archivo);

      const resultado = await indexar(null, {
        titulo,
        fuente: `docs-rag/${archivo}`,
        contenido,
        forzar
      });

      if (resultado.omitido) {
        console.log(`Sin cambios (omitido): ${archivo} (doc #${resultado.documentoId})`);
      } else {
        console.log(
          `Indexado: ${archivo} -> ${resultado.fragmentosIndexados} fragmentos (doc #${resultado.documentoId})`
        );
      }
    }
  } catch (error) {
    console.error(`Error durante la ingesta RAG: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

principal();
