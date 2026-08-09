# PRD — DocsAI: AI customer-service assistant for local businesses

**Week 5 · Startup Sprint (Hult Cohort, Summer Pilot 2026) · Venture Package**
**Author:** @codingwcal · **Status:** Draft for execution · **Delivery mode:** phased (prototype → public beta → venture package)

---

## 0. Executive Summary

DocsAI lets a local business (a café, salon, gym, auto shop, therapy office) stand up a customer-facing AI answer assistant in under five minutes: paste your website, get a widget that answers visitors' questions from your own content, with the exact source linked. Businesses win (fewer repeat calls, closes the "is it open?" funnel), visitors win (instant accurate answers), and DocsAI wins recurring SaaS revenue.

The venture package includes: market research, business plan, investor materials (deck + pitch email), a production application, and **≥25 verified external users** with a traceable, date-stamped metrics snapshot from our own self-hosted instance of the Ludwitt/Hult reference API (one of the two program-accepted metric sources), plus evidence of at least one real investor engagement (redacted in the PR).

---

## 1. Problem Statement

Small businesses answer the same questions hundreds of times a year: *"What are your hours?" "Do you do X?" "How much does Y cost?" "Do you deliver?"* When the answer is wrong or slow, they lose the customer mid-funnel. Existing solutions are enterprise-grade and unpriced: Zendesk, Intercom, and Dify are built for teams with support queues, not single-owner mom-and-pop operations, and general LLM chatbots answer from thin memory or hallucinate. A simple, install-in-minutes assistant grounded in the owner's own pages, with a lite "best-match answer + source link" default when no LLM API key is set, closes this gap: no setup, no enterprise price, no hallucination floor.

Why now: LLM tooling and cheap embedding costs have reached a point where a 20-minute, no-cloud setup for a sole owner is feasible; SMBs are actively searching "AI assistant for my business website" (rising in search volume and SMB Facebook-group threads). If we don't build it, a generic chatbot or nothing occupies the floor.

## 2. Product Vision

Pitch: *"DocsAI puts a knowledgeable copy of your business on every page of your website in five minutes — answers grounded in your own content, priced for a coffee shop, no enterprise needed."*

Success looks like: 25+ verified external users (business owners) served from a real, working product; at least one investor conversation (evidence documented, PII-redacted) that produced useful feedback; a business plan that states a believable path to $2.5k MRR in 12 months.

## 3. Target Users

| User type | Description |
|---|---|
| Local business owner (primary) | Solo/micro business (café, salon, gym, boutique, auto) who wants a simple answer to "hours / offer / booking" questions without hiring support software |
| Website visitor of the business (secondary) | Asks the widget; never signs up; their queries drive the value story (content) |
| Investor/partner (tertiary) | Reads the plan + deck; needs a sharp, honest, investable package |

Primary measure for the week's pass gate: **number of verified external business owner signups** (each owner = 1 user). See **Metrics & Evidence** section.

## 4. MVP Scope

- Owner sign-up (email + password), dashboard
- Assistant creation from a business website URL → crawl → chunk → index
- Embeddable chat widget (copyable `<script>`) with default and LLM-powered answer paths
- Owner dashboard: sources, recent visitor questions, widget snippet + install instructions, test-chat pane
- Demo assistants (public `/d/*` pages) to generate walkthrough evidence
- Metrics: instrumented on the self-hosted reference Ludwitt API (one accepted source), events fire per real action, snapshot script + date-stamped snapshot file inside repo docs
- Venture package: market-research notes, business plan, pitch deck (HTML + printable), pitch-email template + one sent email documented

**Explicit non-goals (MVP):** invoicing/payments; multi-assistant scaling features beyond one widget; training on PDFs; multi-user teams; API SDKs; mobile apps; storefront themes; support ticket system; FAQ editor UI (sources come from pages).

## 5. Core Features

### 5.1 Owner signup & session
**P0** — `POST /api/register` with email + password (PBKDF2-sha256 hashed via `node:crypto`), an owner row; session issued as HttpOnly signed cookie (pattern: week-4 session infra). E-mail verification: skip (document assumption). SHA security guardrails per Security section.

### 5.2 Assistant creation from a URL
**P0** — Dashboard "New assistant" takes a site URL; server fetches (respecting robots + timeout), extracts text from HTML (strip scripts/styles), splits into chunks (~700 chars w/ overlap), dedupes (simhash-ish digest), stores chunks. `status: pending → ready`. Max 3 sources (P0), wiki-format.

### 5.3 Embeddable widget
**P0** — GET `/api/widget/:slug.js` emits a tiny UMD snippet (chat bubble + iframe? no — inline module with panel) that posts to `/api/chat/:slug` with session-id; no cookies required for widget visitors; in-page source-link rendering. Works on any doc site (whitelist not enforced in MVP except exact `site_url` prefix best-effort for CSRF — see Security).

### 5.4 Chat / QA engine
**P0** — Chunk retrieval: exact & fuzzy keyword scoring (BM25-lite, deterministic, no API key) + optional dense embeddings via `EMBEDDING_PROVIDER=api` (OpenAI text-embedding-3-small) when a key is present. Answer path: `LLM_PROVIDER=template` — returns top-1/3 chunk text + source link + "I found these FAQs" card (always works, zero cost); `LLM_PROVIDER=openai` — grounded answer prompt (cite-only), log-to-cost guardrails (max tokens 400, max 20 calls/day/assistant, no streaming).

### 5.5 Owner dashboard
**P1** — Lead feed of widget queries (question, ts, has_answer), assistant status, snippet copy, "test chat" pane using same `/api/chat` handler.

### 6.1 (numbered to keep 5.x) — Keep numbering flat: this is 5.5 above.

### 6. Metrics & evidence (program gate)
**P0** — After signup, fire `assistant_created`; per widget query `assistant_queried`; per widget load `widget_loaded`; per 60s `session_heartbeat`. All events POST to our own instance of the Ludlet reference API (`https://ludwitt-api.vercel.app/v1/apps/:app_id/events`) with `user_id` = masked-owner UUID (never email raw), `session_id` client-generated. `scripts/snapshot.mjs` prints official metrics + exports CSV into `docs/metrics-YYYY-MM-DD.csv`, and a snapshot Markdown. Gate = **≥25 unique external users by program deadline per program rules** (cohort me & own handle blocked by API automatically; no self-counting).

## 6. Out of Scope (MVP)

- Payments/billing, invoices, trials, churn logic
- PDFs / docs upload; multiple sites; team roles; SSO
- iOS/Android; Webhook/API plugins
- Theming of the widget (fixed polished theme)
- Recap emails & outbound campaigns
- Human takeover/transfers; negative-feedback scoring in MVP

## 7. Tech Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js 16 (App Router, RSC default) | Matches prior weeks' tooling |
| Language | TypeScript 5.x (strict) | |
| Styling | Tailwind CSS v4 | Tokens in globals.css |
| Database | Turso (LibSQL) via `@libsql/client` | Same instance/credentials pattern as wk-4 API; two tables + view |
| ORM | None — thin `lib/db.ts` | Keep SQL explicit, matching week-4 provenance |
| Auth/Session | `node:crypto` PBKDF2 + signed cookie (HMAC, jose) | Reuse week-4 `lib/session.ts` style |
| Embeddings | local BM25/word-hash (default) OR OpenAI embeddings (env key) | Env-switchable for keyless ops |
| LLM | none (template path) OR OpenAI chat | Env-switchable; cost caps |
| Deployment | Vercel (Node), alias `docs-ai-hult.vercel.app` |
| Analytics | Self-hosted leverage (Ludlet reference API) | Event POSTs + `snapshot.mjs` |
| Scraper | fetch + cheerio (server-side, fallback plain HTML regex) | P0: single-entry pages |

## 8. Deployment Target

| Field | Value | Notes |
|---|---|---|
| Platform | Vercel | serverless functions; functions/min 300s |
| Runtime | Node.js v22.x | pin via `vercel.json` |
| env strategy | Dashboard + `.env.local.example` | list in §17 |
| alias | `docs-ai-hult.vercel.app` | set via `vercel alias` |
| branch previews | off (early) | keep merge train simple |

## 9. Data Models

```sql
-- owner account
CREATE TABLE owners (
  id            TEXT PRIMARY KEY,          -- uuid
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,             -- PBKDF2 hex
  created_at    INTEGER NOT NULL
);

CREATE TABLE assistants (
  id            TEXT PRIMARY KEY,          -- uuid
  owner_id      TEXT NOT NULL REFERENCES owners(id),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,      -- public demo slug
  site_url      TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending',  -- pending|ready|failed
  embed_key     TEXT NOT NULL UNIQUE,      -- random id for widget/js auth
  created_at    INTEGER NOT NULL
);

CREATE TABLE sources (
  id            TEXT PRIMARY KEY,
  assistant_id  TEXT NOT NULL REFERENCES assistants(id),
  chunk_index   INTEGER NOT NULL,
  text          TEXT NOT NULL,
  url           TEXT NOT NULL,
  words         TEXT,                       -- derived searchable text for BM25-lite
  created_at    INTEGER NOT NULL
);
CREATE INDEX idx_sources_assistant ON sources(assistant_id);

-- visitor chats (P1; capped retention 30 days)
CREATE TABLE queries (
  id            TEXT PRIMARY KEY,
  assistant_id  TEXT NOT NULL REFERENCES assistants(id),
  visitor       TEXT NOT NULL,             -- anonymous session key
  question      TEXT NOT NULL,
  answer        TEXT,
  source_url    TEXT,
  mode          TEXT NOT NULL,             -- template|openai
  created_at    INTEGER NOT NULL
);
CREATE INDEX idx_queries_assistant ON queries(assistant_id, created_at DESC);
```

(Enum values expressed as CHECK constraints omitted for brevity; enforce in app layer. Migration: sequential `ALTER` script in repo `schema.sql`.)

## 9b. Design Direction

### Palette
| Token | Hex | Usage |
|---|---|---|
| `--background` | `#faf6ef` | Page bg — warm "storefront" cream |
| `--surface` | `#ffffff` | Cards, modal |
| `--ink` | `#1c1a23` | Text, near-black |
| `--muted` | `#6e6a72` | Secondary text |
| `--accent` | `#ff7a3d` | CTA, brand coral |
| `--accent-2` | `#2f7d60` | Success / online indicator |
| `--border` | `rgba(28,26,35,0.12)` | Hairlines |

### Typography
- Display: **Fraunces** (serif, warm) via `next/font/google`
- Body: **Inter**; mono: **IBM Plex Mono** for snippets/URLs
- Sizes: headings clamp(1.6rem→2.6rem); body 1rem/1.6; small 0.85rem

### Layout Patterns
- Max-width 1120px; single-column marketing; dashboard = sidebar (240px) + content
- Radius: 14px cards, 999px pills; shadows subtle (`0 1px 3px rgba(28,26,35,.08)`)
- Spacing: 4px base grid

### Tone and Mood
Warm, neighborhood, competent. Feels like a handcrafted storefront — not a fintech dashboard. Every screen answers "what do I do next" in one sentence.

### Motion
100–150ms ease-out transitions on hover/overlay; no bounce; no infinite animations.

## 10. Route Map

```
/                        Marketing page (copy, 2-min setup panel via 3 steps, CTA → /signup)
/signup                  Owner sign-up (email/password)
/login                   Login
/logout                  POST logout
/app                     Dashboard (list assistants [+ create])
/app/:id                 Assistant workspace: sources, widget snippet, visitor Qs, test chat
/d/:slug                 Public demo chat page (used for evidence/walkthrough)
/api/register            POST owner register
/api/session             GET → me
/api/assistants          POST create (fetch+chunk starts) 
/api/assistants/:id      GET patch
/api/sources             POST trigger re-index
/api/chat/:slug          POST question → {answer, source, mode} (widget + demo)
/api/widget/:id.js       GET → widget script
/api/metrics-events      POST → fire event to LUDWITT_EVENTS_URL (server-side, session-aware)
/api/health
/robots.txt, /icon.png   (marketing static)

## 11. Folder Structure

docs-ai/
  app/
    layout.tsx  globals.css
    page.tsx  signup/page.tsx  login/page.tsx  logout/route.ts
    app/dashboard/page.tsx        app/dashboard/[id]/page.tsx
    d/[slug]/page.tsx
    api/ register/route.ts  logout/route.ts  session/route.ts
    api/assistants/route.ts  api/assistants/[id]/route.ts
    api/sources/route.ts
    api/chat/[slug]/route.ts  api/widget/[id]/route.ts
    api/events/route.ts
  components/  (assistant-card, chat-box, widget-frame, log-list, source-list…)
  lib/ db.ts  auth.ts  session.ts  events.ts  chunk.ts  embed.ts  rag.ts  widget.ts
  scripts/ snapshot.mjs  seed-demo.mjs  smoke.mjs
  docs/  business-plan.md  market-research.md  investor-email.md  pitch-deck.md  metrics-snapshot-YYYY-MM-DD.md
  tests/ fixtures + node --test
  schema.sql  .env.local.example  AGENTS.md  .cursor/rules  PRD.md

## 12. MVP Success Criteria

| Category | Testable |
|---|---|
| Signup/login | New user registers → cookie session; logout kills it |
| Assistant from URL | Creating from example.com yields ≥3 chunks & status ready ≤ 30s |
| Widget serves | `/api/widget/:id.js` 200 text/javascript; script renders bubble + open panel |
| QA template | Any question hits 200 with top source + cite; health check for empty corpus |
| QA LLM | With `LLM_PROVIDER=openai` key: answer contains cite URL to source chunk |
| Dashboard | Assistant shows snippet + question log after queries |
| Events | `assistant_created` + `widget_loaded` + `assistant_queried` recorded on mini-API; snapshot shows ≥1 user |
| Retention Qs | Deletion path: `queries` rows capped 30d via cron/logic |
| Build hardware | `npm run lint` 0, `npx tsc --noEmit` 0, `npm run build` passes |
| Acquisition | ≥25 unique external owners by deadline; snapshot date-stamped + CSV |

## 13. AGENTS.md (project root, copy from here)

```markdown
# AGENTS.md
DocsAI = SMB Q&A widget (Next 16 + TS strict + Tailwind v4 + Turso/LibSQL).
- Run: npm run dev (needs .env.local — see .env.local.example)
- Verify: npm run lint && npx tsc --noEmit && npm run build
- Auth: lib/auth.ts PBKDF2; session cookie HMAC 24h; never log passwords
- DB: raw SQL in lib/db.ts only; schema.sql source of truth
- Design: tokens globals.css; Fraunces/Inter; no inline styles
- Events: lib/events.ts -> LUDWITT_EVENTS_URL (self-hosted ref API); user_id never raw email
- Do not: add dependencies w/o owner OK; put secrets in code; mock events in prod path
```

## 14. .cursor/rules (equivalent)

```markdown
- TS strict, no any escaping
- Tailwind only; tokens; max 2-ring levels
- Server components; use 'use client' only for interactive leafs
- /api/* routes: validate inputs, single exit per module
- Schema changes: append to schema.sql before migration; keep alive for old rows
- Env: never log keys; missing env → descriptive import-time error in lib/config
```

## 15. Agentic Dev Workflow

- **Design-in-chat first**: validate routes/payloads and widget snippet before writing code.
- **Scaffold task sets** (§16) then explicit **verify** (lint/tsc/build/route smoke).
- Feature tasks single-concern with scope guard ("Do not modify files outside this task.").
- Human checkpoints: creating Turso table; adding OpenAI/embedding keys; writing real investor email; merging submission PR; any send of external marketing.

## 16. Phase-by-Phase Task Prompts

### Phase 0 — Venture Package (research + investor materials)
**Task 0.1 — Market research doc**
Scope: `docs/market-research.md` only
Acceptance: PEST-ish + TAM/SAM/SOM (with sources+dates), competitor matrix (≥6, frontall features + tool pricing), 6-8 interview/survey notes of target owner
Verification: doc has dated sources; computes TAM 1.6B→$4.5M range… numbers grounded in sources.
- … (rest of tasks below in deployment doc — see §18 milestones for sequence written on PRD usage)

**Task 0.2 — Business plan** (docs/business-plan.md + revenue model tiers list pricing inclusive)
**Task 0.3 — Deck** (docs/pitch-deck.html art-directed by the section 9b palette + print → PDF)
**Task 0.4 — Investor pitch email template + send evidence** (docs/investor-email.md, engagement log PII-redacted)

### Phase 1 — Scaffolding
All skills in one prompt to run bootstrap (Next scaffold, schema.sql, lib stubs, vercel.json, env example, AGENTS.md, README) — acceptance: `npm run dev` boots with /health.

### Phase 2 — Auth + dashboard
- Task 2.1: `lib/auth.ts` + `/api/register` + `/api/logout` + signup page
- Task 2.2: `/app/dashboard` list + create form (no chunking yet) (defer to 2.3)

### Phase 3 — Assistant engine
- Task 3.1: chunker + fetcher (URL → chunks) + schema insert
- Task 3.2: `/api/chat/:slug` template path + retrieval
- Task 3.3: LLM path (by env), cost caps, cite — plus queries table writes

### Phase 4 — Widget + Demo + metrics
- Task 4.1: widget JS + demo page + tests
- Task 4.2: events integration (`events.ts`, env, events fire); `scripts/snapshot.mjs`
- Task 4.3: seed demo assistant (sample café site) + E2E smoke

### Phase 5 — Venture evidence
- Task 5.1: METRICS DRIVE: onboarding outreach mission (≥25 owners by date), snapshot date-stamped
- Task 5.2: send investor pitch (1 real recipient, redacted) + log

### Phase 6 — Submission
- Task 6.1: open PR `[P3-Venture] Submission — codingwcal` w/ all required sections; merge before deadline

## 17. Environment Variables Reference

```env
DATABASE_URL=                   # Turso URL (from dashboard of turso)
DATABASE_AUTH_TOKEN=            # Turso auth token
SESSION_SECRET=                 # HMAC session signing (>=32 chars)
LUDWITT_API_URL=                # default https://ludwitt-api.vercel.app/v1
LUDWITT_API_KEY=                # example: prod_key_docsai (register via /v1/auth keys) — self-hosted
ALLOWED_ORIGINS=                # comma list: widget datasources
DATABASE_RETENTION_DAYS=30      # queries retention
OPENAI_API_KEY=                 # optional; enables embedding + LLM (else default template)
CUSTOMER_CHAT_DAILY_CAP=20      # per assistant
MAX_ANSWER_TOKENS=400           # per response
```

## 18. Milestones

Target: **elivery in 6 days** before program deadline (Aug 16-18; confirm). 

| Phase | Scope | Method | Target |
|---|---|---|---|
| 1 | research + venture docs | chat + docs | Fri Aug 8-9 |
| 2 | App scaffold + accounts | agent tasks | Aug 9-10 |
| 3 | Assistant engine + widget | tasks + smoke | Aug 10-11 |
| 4 | Events + snapshot | tasks | Aug 11-12 |
| 5 | External users ≥25 + investor contact | outreach (real) | Aug 12-17 |
| 6 | PR open, required sections, MERGE | PR + fix loop | by deadline |

## 19. Open Questions

- Program: confirm exact Week 5 deadline + whether submission window opens (Mon Aug 10 9am EDT) — assumption: submit window Mon Aug 10; deadline Aug 18 Sun reassign **verify**.
- Funding: OpenAI keys available? (default template path means NO)
- Do cohort rules consider "owners via our outreach" as external? (they said: cohort members excluded; owners are external)
- Widget embedding on third-party sites without credentials in MVP (CORS intent) — accept best-effort whitelist, note in Security.
- Host areas: verify `ludwitt-api.vercel.app` still counts an app when metrics event names differ from lesson‑events whitelist — our instance allowed extension (documented; fallback: unique_users counts all events anyway).

### Security notes (must include)
- PBKDF2 (SHA-256, 210k iters) — never plaintext
- Session cookie: HttpOnly, SameSite=Lax, Secure in prod
- Widget script: no secrets embedded (external auto-sourcing only, CSRF = static site cross-check)
- Cost guardrails: per-assistant daily caps; template mode default (zero-cost)
- Queries retention 30 days + delete by script

### Reliability
- All writes idempotent bumps; dependency checklist; rollback = `vercel rollback` on regression
- Snapshot CLI shares README testing; date-stamped naming

[End PRD]