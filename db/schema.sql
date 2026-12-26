-- Phase 3: Neon pgvector schema for the Contact Mirror RAG backend (/api/arrodes)
-- Run once in the Neon SQL Editor or via: psql "$DATABASE_URL" -f db/schema.sql

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS arrodes_chunks (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL,
  content     TEXT NOT NULL,
  source_url  TEXT,
  embedding   vector(768) NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fast approximate nearest-neighbor cosine search (matches outputDimensionality = 768)
CREATE INDEX IF NOT EXISTS arrodes_chunks_embedding_hnsw_idx
  ON arrodes_chunks
  USING hnsw (embedding vector_cosine_ops);
