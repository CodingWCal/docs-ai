# AGENTS.md

DocsAI = SMB Q&A widget (Next 16 + TS strict + Tailwind v4 + Turso/LibSQL).

- Run: `npm run dev` (needs `.env.local` — see `.env.local.example`)
- Verify: `npm run lint && npx tsc --noEmit && npm run build`
- Auth: `lib/auth.ts` PBKDF2 (sha256, 210k iters); session cookie HMAC 24h; never log passwords
- DB: raw SQL in `lib/db.ts` only; `schema.sql` is the source of truth; migrations appended, never rewritten
- Design: tokens in `app/globals.css`; Fraunces/Inter; no inline styles; no new deps without owner OK
- Events: `lib/events.ts` -> LUDWITT (self-hosted reference API); `user_id` never a raw email
- Do not: put secrets in code; mock events in the prod path; send external marketing without owner approval
- Human checkpoints: creating Turso tables, adding OpenAI keys, sending the investor email, merging the submission PR

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
