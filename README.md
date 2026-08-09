# DocsAI

AI customer service for local businesses. Paste a website URL, and DocsAI
indexes the pages, then hands you a copy-paste chat widget that answers
visitor questions — grounded in your own content, with sources linked.
No API keys, no setup marathon.

**Live:** https://docsai-hult.vercel.app — live demo: https://docsai-hult.vercel.app/d/demo

## Stack

- **Next.js 16** (App Router, server components) + TypeScript strict
- **Tailwind CSS v4** with warm editorial tokens (Fraunces / Inter / IBM Plex Mono)
- **Turso (LibSQL)** — remote database, shared instance with the Week 4 Ludwitt API
- **jose** — HMAC session cookies; **PBKDF2** (SHA-256, 210k iters) password hashes
- No external LLM: the answer engine is self-hosted BM25-lite + extractive sentences (PRD Phase 3; `queries.mode = 'template'`)

## Architecture

```
app/
  page.tsx            landing page
  d/[slug]/page.tsx   public demo page (embeds the widget)
  app/                owner dashboard (assistant list + workspace)
  login | signup      owner auth pages
  api/
    register login logout session   owner auth (cookie: docsai_session, 12h)
    assistants        create + list (per owner)
    crawl             index site -> sources (depth 1, max 8 pages)
    ask               BM25 answer; owner (session) or widget (embed_key) path
    activity          owner-scoped query stats + recent log
    widget/[key].js   public embed script (vanilla, key baked in)
    seed-demo         provisions /d/demo (guarded by SEED_TOKEN)
lib/
  db.ts               libsql client + all()/one()
  session.ts auth.ts  cookies / PBKDF2
  crawler.ts          same-origin crawl (regex-based MVP)
  chunker.ts          heading-aware HTML -> text chunks
  retrieval.ts        BM25-lite ranking + extractive answers
  cors.ts             wildcard CORS for the widget surface
schema.sql            source of truth (migrations appended, never rewritten)
tests/api.test.mjs    HTTP-seam integration suite (real dev server + fixture site)
```

## Local development

```bash
npm install
# copy .env.local.example -> .env.local and fill DATABASE_URL / DATABASE_AUTH_TOKEN / SESSION_SECRET
npm run db:bootstrap   # idempotent schema apply (remote Turso)
npm run dev            # http://localhost:3000
npm test               # node --test; boots its own dev server on :3017
npm run lint && npx tsc --noEmit && npm run build
```

## Deploy

```bash
npx vercel link && npx vercel deploy --prod
```

Env vars are stored on the Vercel project (production target). Note: set them
via the REST API (`/v10/projects/<id>/env`) or dashboard UI — piping values
through PowerShell adds a trailing CRLF that breaks the Turso URL.

The `/api/ask` and `/api/widget/*` surfaces are intentionally open (CORS `*`)
because the widget runs on customer sites; everything under the dashboard
requires the owner session cookie.

## Sprint context

Week 5 venture (Hult Summer Pilot): venture packet lives in `docs/`
(market research, business plan, pitch deck, investor email). Cursor Boston
submission ships via PR on the cohort fork, window Aug 10–18.
