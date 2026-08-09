-- DocsAI — schema (source of truth)

-- Owner accounts
CREATE TABLE IF NOT EXISTS owners (
  id            TEXT PRIMARY KEY,          -- uuid
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT,                      -- PBKDF2 hex (sha256, 210k iters, salt embedded); NULL for Google-only owners
  created_at    INTEGER NOT NULL
);

-- Assistants (one per owner website)
CREATE TABLE IF NOT EXISTS assistants (
  id            TEXT PRIMARY KEY,          -- uuid
  owner_id      TEXT NOT NULL REFERENCES owners(id),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,      -- public demo slug (/d/:slug)
  site_url      TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending',  -- pending|ready|failed
  embed_key     TEXT NOT NULL UNIQUE,      -- random id used by widget script
  created_at    INTEGER NOT NULL
);

-- Chunked content index per assistant
CREATE TABLE IF NOT EXISTS sources (
  id            TEXT PRIMARY KEY,
  assistant_id  TEXT NOT NULL REFERENCES assistants(id),
  chunk_index   INTEGER NOT NULL,
  text          TEXT NOT NULL,
  url           TEXT NOT NULL,
  words         TEXT,                       -- normalized searchable text for BM25-lite
  created_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sources_assistant ON sources(assistant_id);

-- Visitor chat log (P1; retention capped at DATABASE_RETENTION_DAYS=30)
CREATE TABLE IF NOT EXISTS queries (
  id            TEXT PRIMARY KEY,
  assistant_id  TEXT NOT NULL REFERENCES assistants(id),
  visitor       TEXT NOT NULL,             -- anonymous session key (never PII)
  question      TEXT NOT NULL,
  answer        TEXT,
  source_url    TEXT,
  mode          TEXT NOT NULL,             -- template|openai
  created_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_queries_assistant ON queries(assistant_id, created_at DESC);

-- Migrations are appended here as ALTER statements, never rewritten in place.
