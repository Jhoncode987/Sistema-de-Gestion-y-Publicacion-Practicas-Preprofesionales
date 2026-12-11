const DIMENSION_VECTOR = 768;

// Convierte un arreglo numérico en el literal `[v1,v2,...]` aceptado por pgvector.
function formatearVector(vector, dimension = DIMENSION_VECTOR) {
  if (!Array.isArray(vector) || vector.length !== dimension) {
    throw new Error(`El vector de embedding debe tener exactamente ${dimension} dimensiones`);
  }

  for (const valor of vector) {
    if (typeof valor !== "number" || !Number.isFinite(valor)) {
      throw new Error("El vector de embedding contiene valores no numéricos");
    }
  }

  return `[${vector.join(",")}]`;
}

function crearVectoresRepository(pool, { dimension = DIMENSION_VECTOR } = {}) {
  return {
    async buscarPorFuente(fuente) {
      const { rows } = await pool.query(
        `SELECT id::text AS id, titulo, fuente, hash_contenido AS "hashContenido", creado_en AS "creadoEn"
           FROM asistente.documentos
          WHERE fuente = $1`,
        [fuente]
      );

      return rows[0] ?? null;
    },

    async reemplazarDocumento({ titulo, fuente, hashContenido, fragmentos }) {
      const cliente = await pool.connect();

      try {
        await cliente.query("BEGIN");

        const { rows } = await cliente.query(
          `INSERT INTO asistente.documentos (titulo, fuente, hash_contenido)
           VALUES ($1, $2, $3)
           ON CONFLICT (fuente) DO UPDATE
             SET titulo = EXCLUDED.titulo,
                 hash_contenido = EXCLUDED.hash_contenido,
                 creado_en = now()
           RETURNING id::text AS id, titulo, fuente, hash_contenido AS "hashContenido", creado_en AS "creadoEn"`,
          [titulo, fuente, hashContenido]
        );
        const documento = rows[0];

        await cliente.query(
          `DELETE FROM asistente.fragmentos WHERE documento_id = $1`,
          [documento.id]
        );

        for (const f of fragmentos) {
          await cliente.query(
            `INSERT INTO asistente.fragmentos (documento_id, indice, seccion, contenido, embedding)
             VALUES ($1, $2, $3, $4, $5::vector)`,
            [documento.id, f.indice, f.seccion ?? "", f.contenido, formatearVector(f.embedding, dimension)]
          );
        }

        await cliente.query("COMMIT");
        return documento;
      } catch (error) {
        await cliente.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        cliente.release();
      }
    },

    // Recupera los fragmentos más cercanos usando distancia coseno (<=>) de pgvector.
    async buscarSimilares(embedding, { limite = 5 } = {}) {
      const vectorSql = formatearVector(embedding, dimension);
      const { rows } = await pool.query(
        `SELECT f.id::text AS id,
                d.titulo,
                d.fuente,
                f.seccion,
                f.contenido,
                (1 - (f.embedding <=> $1::vector))::float8 AS similitud
           FROM asistente.fragmentos AS f
           JOIN asistente.documentos AS d
             ON d.id = f.documento_id
          ORDER BY f.embedding <=> $1::vector ASC
          LIMIT $2`,
        [vectorSql, limite]
      );

      return rows;
    }
  };
}

module.exports = { crearVectoresRepository, formatearVector, DIMENSION_VECTOR };
