-- Módulo Asistente RAG (Retrieval-Augmented Generation) sobre PostgreSQL único (ADR-003).
-- Utiliza la extensión pgvector dentro del esquema propio `asistente`, sin claves foráneas
-- hacia otros esquemas (aislamiento del monolito modular).
CREATE EXTENSION IF NOT EXISTS vector;

CREATE SCHEMA IF NOT EXISTS asistente;

CREATE TABLE IF NOT EXISTS asistente.documentos (
    id BIGSERIAL PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL,
    fuente VARCHAR(255) NOT NULL UNIQUE,
    hash_contenido VARCHAR(64) NOT NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS asistente.fragmentos (
    id BIGSERIAL PRIMARY KEY,
    documento_id BIGINT NOT NULL REFERENCES asistente.documentos(id) ON DELETE CASCADE,
    indice INTEGER NOT NULL CHECK (indice >= 0),
    seccion VARCHAR(200) NOT NULL DEFAULT '',
    contenido TEXT NOT NULL,
    embedding vector(768) NOT NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fragmentos_documento_indice_unico UNIQUE (documento_id, indice)
);

CREATE INDEX IF NOT EXISTS idx_asistente_fragmentos_documento
    ON asistente.fragmentos (documento_id);

-- Índice HNSW para búsqueda aproximada de vecinos más cercanos por similitud coseno (<=>).
CREATE INDEX IF NOT EXISTS idx_asistente_fragmentos_embedding_hnsw
    ON asistente.fragmentos
    USING hnsw (embedding vector_cosine_ops);
