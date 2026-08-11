# DocsAI — Ticket Backlog

Audit date: Aug 11, 2026 · Auditor: audit sub-agent (read-only except this file)
Repo: `Week 5/docs-ai` (Next.js 16.3.0, TS strict, Tailwind v4, Turso/LibSQL, 27 API tests)

## Verification results (ran as-is, nothing fixed)

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | PASS (no output) |
| Typecheck | `npx tsc --noEmit` | PASS (exit 0) |
| Tests | `npm test` (node --test tests/api.test.mjs) | PASS 27/27, ~43s |
| Build | `npm run build` | FAIL on first run: `EPERM: unlink .next/server/app/api/activity/route` (stale `next dev` child from the test run still held `.next`). PASS after killing the leftover process and deleting `.next`; 24 routes built |
| Retrieval probe | local harness: crawl `/demo-site` (8 pages, 37 chunks) then `answerFor()` | Mis-answers 5 of 8 sample questions (see TICKET-001) |

Checks that could not run:
- Real browser checks (widget embed on a third-party site, dashboard iframe, real Google OAuth round trip, Lighthouse/a11y tree) — no browser in this environment; the widget JS is only assertions-verified.
- E2E/playwright — no e2e deps installed.
- CI run — no CI exists (verified: no `.github/`).

Summary: lint/typecheck/tests/build all green; the untested surfaces (ranking quality, widget UX, abuse surfaces, ops behavior) carry most of the debt below. 16 tickets: 1 P0, 4 P1, 5 P2, 6 P3.

---

## TICKET-001: Fix retrieval ranking — stopwords, question-sentence penalty, golden answer set

- Priority: P0
- Type: Bug
- Area: `lib/retrieval.ts`, `app/api/ask/route.ts`, `tests/`
- Effort: L
- Confidence: High
- Evidence: Empirical probe against the real storefront (crawl 8 demo-site pages → 37 chunks → `answerFor`):
  - "Do you cater?" → "What time do you open? When do you close? Do you have vegan options?" (a list of FAQ questions)
  - "What time do you open on Sundays?" → "What people ask / Try any of these in the widget…" (demo landing chunk)
  - "Where are you located?" → the FAQ questions list
  - "Do you host events?" → the FAQ questions list
  - "Is the banana bread gluten-free?" → "Almond croissant is $4.00…" (menu chunk; missed the FAQ answer)
  - "Do you have vegan options?" → questions list first, real answer second
  Root causes visible in code: no stopword filtering (lib/retrieval.ts:67-76 scores "do/you/is/are" equally with content words), loose prefix matching (lib/retrieval.ts:44-50), whole-chunk ranking vs per-sentence answer extraction (lib/retrieval.ts:121-170), FAQ-bullet filtering only drops sentences after the chunk already won ranking (lib/retrieval.ts:131-140).
- Plain English: The headline feature gets common questions wrong: it answers "Do you cater?" with a list of other questions. Wrong answers are the #1 fear the business plan names for owners ("Owners fear AI giving wrong answers", docs/business-plan.md:75). The live demo storefront picks this up today, and real owners' sites would inherit the same behavior.
- Learning brief (layman terms):
  - What is happening now: When a visitor asks "Do you cater?", the engine scores whole pages on word overlap, then pulls sentences that merely contain filler words like "is" or "do". A page that lists questions ("Do you have vegan options?") beats the page that actually answers them ("Yes. Minimum $75 order…") because the list contains more matching question words.
  - Why it matters: The product's promise is "accurate answers with the source linked". Every wrong answer erodes the trust the business plan calls make-or-break, and a wrong-hours or wrong-offer answer actively costs a café owner customers.
  - What changing it means: Stopwords stop influencing scores, question-shaped sentences stop winning, and answer quality becomes testable against a fixed golden Q/A set so future engine changes can't silently regress the demo.
  - Concept to learn: BM25 term weighting assumes terms are meaningful. "Is", "do", "you" appear in nearly every document (near-zero idf) but still contribute raw term frequency, so a question list and an answer page tie. Classic fix: a stopword list plus treating "sentence that answers" differently from "sentence that asks".
- Engineering framing: `rankChunks` (lib/retrieval.ts:53) computes idf over one assistant's ~tens of chunks, so a term in 3 of 40 chunks still gets meaningful weight and stopwords are never filtered. `answerFor` walks the ranked list but only rejects question-shaped sentences; it never downgrades chunks whose dominant content is questions (the FAQ page's `<details><summary>` headers, the landing page's "What people ask" sample list). Intended direction:
  1. Add a small English stopword set, excluded from query and chunk tokens.
  2. In `rankChunks`, compute per-chunk "question density" (share of sentences matching `isFaqBullet`'s pattern) and apply a penalty, or add it as a tiebreak in `answerFor`'s walk-down so a question-list chunk never precedes an answer chunk with nonzero score.
  3. Tighten `termMatch`'s `q.startsWith(t)` arm (a 3-letter query prefix matching any longer token is how noise leaks); keep `t.startsWith(q)` for known stems (month→monthly, cater→catering) or a small explicit stem table.
  4. `scoreSentence` must require at least one non-stopword content hit.
  5. Add `tests/retrieval.test.mjs` golden set using the audit's sample questions against the crawled storefront (pure functions — no DB).
- Scope: ranking and sentence-selection changes in `lib/retrieval.ts`, stopword list, golden retrieval tests. `app/api/ask/route.ts` changes only if the response shape changes (it should not); sources/snippet behavior stays.
- Out of scope: real embeddings, OpenAI answer mode (TICKET-013), query-log changes, per-owner relevance tuning UI.
- Acceptance criteria:
  - The six failing questions above all return an answer that starts with an answer sentence (not a question), with sources pointing at the page containing the fact (faq / pricing / hours).
  - Existing tests keep passing (`npm test`); new golden tests pass; `npm run lint && npx tsc --noEmit && npm run build` clean.
  - No answer consists solely of question-shaped sentences.
- Suggested files: `lib/retrieval.ts`, `tests/retrieval.test.mjs` (new), `tests/fixtures/site/*.html` (extend), possibly `scripts/fetch-demo-storefront.mjs` for golden pages.
- Validation: `node --test tests/retrieval.test.mjs`; rerun the probe questions against the crawled storefront; `npm test`; confirm "How much does Bluebird charge per month?" still matches /ninety nine/i.
- Delegation prompt:
  > Implement TICKET-001 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-002: Isolate API tests from the production Turso database

- Priority: P1
- Type: Test
- Area: `tests/api.test.mjs`, `scripts/`, env setup
- Effort: M
- Confidence: High
- Evidence: tests/api.test.mjs:45-58 spawns `next dev` in the repo root with `env: { ...process.env }` plus 3 test vars; `next dev` loads `.env.local` (lib/config.ts:27-32 requires `DATABASE_URL`/`DATABASE_AUTH_TOKEN`). The suite registers ~12+ owners, creates assistants, crawls, and writes a `queries` row per ask — all into whatever DB `.env.local` points at, i.e. the shared prod Turso instance. Commit `4b139e8 "seed-demo: update site_url on re-seed so stale test URLs self-heal"` already shows tests having written stale URLs into the shared DB. Retention is not enforced (schema.sql:35 comment vs TICKET-004), so rows accumulate.
- Plain English: Running `npm test` on a laptop quietly floods the real production database with fake owners, assistants, and chat logs. Demo analytics and the program metrics snapshot get polluted by test data, and anyone cloning without prod credentials cannot run the tests at all — which is exactly why there is no CI.
- Learning brief (layman terms):
  - What is happening now: The test suite inherits the developer's real credentials because it reuses the app's env file, so every test run writes fake users into the real customer database.
  - Why it matters: Test data hides real usage, can trip uniqueness keys, and locks the project out of CI (CI must never hold prod tokens).
  - What changing it means: Tests get a throwaway database created, used, and destroyed per run. The same `npm test` then works for anyone anywhere with zero prod credentials, and becomes safe to run in CI.
  - Concept to learn: Environment injection. The harness must control `DATABASE_URL` for the child process instead of inheriting it — a per-run local file DB (`file:` URL; the libsql client supports a local file driver) torn down after the suite.
- Engineering framing: The harness already overrides `SEED_TOKEN`/Google vars; extend it to force `DATABASE_URL=file:<tmpdir>/test.db` and an empty `DATABASE_AUTH_TOKEN`, so `config.ts` stays satisfied but nothing remote is touched. Apply schema before the suite (reuse `lib/db.ts migrate()` — currently dead, see TICKET-012 — or `scripts/db-bootstrap.mjs`). Add a preflight guard: refuse a remote `DATABASE_URL` unless explicitly overridden (`TEST_DATABASE_URL` escape hatch).
- Scope: harness env + schema bootstrap wiring; preflight guard; README and `.env.local.example` doc note.
- Out of scope: migrating prod data, schema changes, hosting a separate test cluster (the file driver suffices for this suite).
- Acceptance criteria:
  - `npm test` passes against a clean, local, per-run DB; row counts of `owners`/`assistants`/`queries` on the shared instance are unchanged before/after the run.
  - `npm test` works in a fresh clone with no `DATABASE_URL`/`DATABASE_AUTH_TOKEN` set.
  - Preflight refuses a remote DB by default.
- Suggested files: `tests/api.test.mjs`, `lib/db.ts`, `scripts/db-bootstrap.mjs`, `README.md`, `.env.local.example`.
- Validation: run `npm test` twice; count `owners`/`queries` on the remote DB before and after (unchanged, local DB used instead); fresh-clone simulation with empty env succeeds.
- Delegation prompt:
  > Implement TICKET-002 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.
---

## TICKET-003: Add CI (lint + typecheck + tests + build) on GitHub Actions

- Priority: P1
- Type: Ops
- Area: repo tooling / `.github/workflows/ci.yml`
- Effort: M
- Confidence: High
- Evidence: `git log` shows 16 commits of sprint work; `Test-Path .github` → False (no workflows). `package.json` defines `lint`/`build`/`test`. Tests currently require prod credentials (TICKET-002), the apparent blocker for CI so far.
- Plain English: Every commit is verified only by hand on one machine; AGENTS.md:6's verify line is enforced by nobody. One bad merge would break the program submission. CI makes the gate automatic per push/PR.
- Learning brief (layman terms):
  - What is happening now: The "verify before you ship" checklist is a habit, not a system. Nothing runs on push.
  - Why it matters: Regressions are only found when someone remembers to run the checks; the submission is one silent break away from a failed merge.
  - What changing it means: Every push/PR gets lint, types, tests, and a production build on a clean machine, visible in the PR thread.
  - Concept to learn: CI as a merge gate — a workflow file that runs the same commands a developer runs on a clean checkout, needing only committed config plus (post TICKET-002) zero secrets.
- Engineering framing: `.github/workflows/ci.yml` with `on: [push, pull_request]`, `ubuntu-latest` (prod targets Vercel/Linux; note Windows-only flakiness in TICKET-016), steps: `npm ci`, `npm run lint`, `npx tsc --noEmit`, `npm test` (lands cleanly only after TICKET-002), `npm run build` with `NODE_ENV=production` parity with Vercel. Cache `~/.npm` and `.next`. Avoid double builds.
- Scope: one workflow file (+ optional README badge), shipping after TICKET-002 in the same PR series.
- Out of scope: E2E browsers, deploy automation, secrets management.
- Acceptance criteria:
  - A push/PR triggers lint, tsc, tests, and build; all green on the current tree.
  - The workflow needs no repository secrets.
  - Any failing check exits non-zero and is annotated on the PR.
- Suggested files: `.github/workflows/ci.yml`, `README.md` (badge, optional).
- Validation: push a branch and observe the run; introduce a trivial lint break to prove the gate fails, then revert.
- Delegation prompt:
  > Implement TICKET-003 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-004: Enforce usage guardrails and rate-limit the public /api/ask path

- Priority: P1
- Type: Security
- Area: `app/api/ask/route.ts`, `app/api/widget/[key]/route.ts`, `lib/config.ts`, `scripts/`
- Effort: M
- Confidence: High
- Evidence: app/api/ask/route.ts:16-80 — anyone holding the (public by design) embed_key can POST unlimited questions with no per-key cap, per-IP limit, or daily counter; every request does a 250-chunk SELECT plus an INSERT into `queries`. `lib/config.ts:37-39` defines `DATABASE_RETENTION_DAYS=30`, `CUSTOMER_CHAT_DAILY_CAP=20`, `MAX_ANSWER_TOKENS=400`; grep shows zero usages outside config.ts (only definitions). Business plan promises "hard daily cap per assistant (20), max 400 tokens" as risk mitigation (docs/business-plan.md:77) and free tier caps "50 visitor queries/mo" (docs/business-plan.md:28) — none exist. schema.sql:35 claims retention "capped at DATABASE_RETENTION_DAYS=30" — never enforced, `queries` grows forever.
- Plain English: The front door of the product — the API every widget calls — has no bouncer and no janitor. The cost caps the plan promises are config values nobody reads. Hammering is free for an abuser and grows an unbounded chat-log table and noisy owner dashboards for DocsAI.
- Learning brief (layman terms):
  - What is happening now: The widget endpoint is open by design (it runs on customers' sites), so any scraper or competitor can ask unlimited questions, and every question inserts a permanent row into the chat log.
  - Why it matters: Cost control and abuse resistance are the difference between "the free tier is an acquisition loop" and "the free tier is an attack surface". Unbounded rows also inflate the demo analytics the program gate reads.
  - What changing it means: Each assistant gets its promised daily question budget; old chat logs are swept after 30 days; a burst limiter amortizes the first wall of abuse; the dashboard's numbers stop lying.
  - Concept to learn: Serverless abuse economics — a public write-path endpoint with no budget is a lease on your database; cheap defenses are (1) a per-assistant daily counter (one COUNT query), (2) a TTL sweep (DELETE by created_at), and (3) a fixed-window burst limiter for embed_key + IP.
- Engineering framing: In `POST /api/ask` (embed path), enforce `CUSTOMER_CHAT_DAILY_CAP` per assistant per UTC day (COUNT on `queries` with `visitor` prefix `embed:` and `created_at >= dayStart`) returning 429 JSON (widget already surfaces non-OK as a friendly retry message, widget route lines 88-112). Cap still applies to the session path (owner testing) but from the config the plan intends only customer-facing limits. Add a scripts/retention job (`DELETE FROM queries WHERE created_at < now - retention`) runnable on a schedule (Vercel cron or a guarded endpoint), and gate `MAX_ANSWER_TOKENS` in the openai path when TICKET-013 lands. Keep the counter cheap: reuse the existing `idx_queries_assistant` index (schema.sql:46).
- Scope: daily cap + 429 handling in the ask route; retention sweep script + scheduling hook; config wiring; tests for the 429 and retention behavior.
- Out of scope: per-plan billing enforcement, multi-tier limits, IP reputation systems.
- Acceptance criteria:
  - Exceeding the daily cap returns 429 with a clear error; the widget renders its existing friendly failure message; the owner-session path is unaffected (or shares the cap per the product decision).
  - A retention script run deletes rows older than `DATABASE_RETENTION_DAYS`; test asserts it only removes old rows.
  - All existing tests pass; new tests cover 429 + retention.
- Suggested files: `app/api/ask/route.ts`, `scripts/retention.mjs` (new), `vercel.json` (cron route if used), `lib/config.ts`, `tests/api.test.mjs`.
- Validation: `npm test` with a cap-override test var; run retention script against the test DB and assert counts; verify the widget still answers normally under the cap.
- Delegation prompt:
  > Implement TICKET-004 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.
---

## TICKET-005: Harden the crawler against SSRF (private/link-local targets, redirects)

- Priority: P1
- Type: Security
- Area: `lib/crawler.ts`, `app/api/crawl/route.ts`, `app/api/assistants/route.ts`, `app/api/seed-demo/route.ts`
- Effort: M
- Confidence: High
- Evidence: app/api/assistants/route.ts:50-58 validates `site_url` only as parseable http(s); the crawler (lib/crawler.ts:20-34) fetches any host with `redirect: "follow"`, and crawl/seed-demo routes pass the stored URL straight through. Nothing blocks loopback (127.0.0.1), link-local, or cloud metadata ranges (169.254.169.254). A paying (or free) owner — or anyone with the SEED_TOKEN header value, which some deploys may set weakly — can point the crawler at internal targets reachable from the Vercel function, including cloud metadata endpoints (IMDS, credentials) and internal services. `crawlSite` also never limits fetched response size (lib/crawler.ts:30).
- Plain English: Any user-supplied "your website URL" field is an open door for the server to fetch whatever the user names. Since crawling happens from DocsAI's own infrastructure, a malicious URL can reach private networks and cloud metadata that normal visitors can't — a classic SSRF hole in a product whose core action is "user types a URL, we fetch it".
- Learning brief (layman terms):
  - What is happening now: When you paste a website URL, the app's server goes and downloads that website itself — from inside its own cloud account. "Download whatever URL I say" is exactly the primitive attackers want.
  - Why it matters: An attacker who can make the server fetch their URL can read things only the server can reach (the cloud's secret management, internal services), or use the server as a proxy to scan the company's private network.
  - What changing it means: A validation layer rejects clearly-private targets (localhost, 127.0.0.1, 10.x, 192.168.x, 169.254.169.254 metadata), caps redirect hops and re-checks each hop, and bounds download size. Legitimate customer sites still work.
  - Concept to learn: SSRF (Server-Side Request Forgery) — the server becomes the attacker's browser. Defense is a "URL firewall": parse the URL, resolve the host, reject private/link-local/loopback ranges, and re-validate on every redirect hop.
- Engineering framing: Add a `validateFetchTarget(url)` helper in `lib/crawler.ts` (or `lib/ssrf.ts`): require http(s); resolve DNS and reject loopback/private/link-local/ULA/multicast and the 169.254.0.0/16 metadata block (and 100.64.0.0/10 CGNAT); reject raw-IP literals unless they pass the same checks; follow at most N=3 redirects, re-validating each hop; cap `res.text()` by checking `content-length` and aborting past ~2MB. Wire it into `crawlSite` (all pages, all hops) and into `app/api/assistants/route.ts` at creation time (fail-fast with a friendly error). Also enforce https-or-http choice with a preference warning for plain http (related iframe/mixed-content issue on `/d/[slug]`, app/d/[slug]/page.tsx:95-99). Keep behavior for legit SMB sites (shared hosts, subdomains) intact.
- Scope: URL/host validation helper, redirect re-validation, size cap, creation-time validation with owner-facing errors.
- Out of scope: proxy services, IP allowlisting for internal legit crawling, authentication of crawled origins.
- Acceptance criteria:
  - Creating an assistant whose `site_url` resolves to loopback/private/metadata ranges is rejected with a clear error (400); crawling an existing assistant repointed to such a URL fails fast without any outbound request.
  - Redirect chains to private addresses are cut at the first offending hop.
  - Normal public sites (including the fixture server on 127.0.0.1 used by tests — exempt via a test-only env flag or by using a public-loopback-free approach for the fixture, e.g. binding to a non-loopback hostname) still crawl and all tests pass.
- Suggested files: `lib/crawler.ts` (or new `lib/ssrf.ts`), `app/api/crawl/route.ts`, `app/api/assistants/route.ts`, `app/api/seed-demo/route.ts`, `tests/api.test.mjs` (+ unit tests).
- Validation: unit tests for the validator table (loopback, metadata, private ranges, public, redirect chain); run the suite; manual test creating an assistant pointing at `http://169.254.169.254/` → 400.
- Delegation prompt:
  > Implement TICKET-005 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-006: Return a clean error instead of a 500 when a Google-only owner tries the email login

- Priority: P2
- Type: Bug
- Area: `app/api/login/route.ts`
- Effort: S
- Confidence: High
- Evidence: Owners created via Google OAuth have `password_hash = NULL` (app/api/auth/google/callback/route.ts:82-88, schema.sql:7). `POST /api/login` calls `verifyPassword(password, decodeHash(record.password_hash))` (app/api/login/route.ts:25) — `decodeHash(null)` throws on `null.split(":")` (lib/auth.ts:29), producing an unhandled 500 for a real user who signed up with Google and later tries the email/password form.
- Plain English: A customer who signed in with Google once and comes back to the login page with "Continue with Google" and the email form sees a server crash instead of a helpful message. It's a quiet crash on a normal path.
- Learning brief (layman terms):
  - What is happening now: Accounts created through Google have no password stored. If that person later fills in the email/password form, the login code assumes a password hash exists and crashes trying to read one that isn't there.
  - Why it matters: Crashes confuse owners and erode trust in a product selling automation reliability; and a 500 tells an attacker more than a clean rejection does.
  - What changing it means: The login route detects a Google-only account and returns a friendly "use Continue with Google" 401/error instead of crashing.
  - Concept to learn: Defensive null handling at data-model seams — a column made nullable by a later migration created a second account type, and every consumer of that column must handle both.
- Engineering framing: In app/api/login/route.ts, before verifying, check `record.password_hash`; if falsy, return 401 with `{ error: "this account uses Google sign-in" }` (and mirror handling on the client pages if desired). Also guard `decodeHash` itself (throw a typed error) so future callers fail predictably. Consider a `login_flow` hint field so the login page can highlight the Google button when the account is Google-only (optional, scope-lite).
- Scope: login route guard + optional same-page hint; unit test for the NULL-hash path.
- Out of scope: merging password/Google identities, account recovery flows.
- Acceptance criteria:
  - A Google-created owner hitting `/api/login` with the right email + any password gets 401 with a clear message (not 500).
  - Normal password accounts still log in; all existing tests pass.
- Suggested files: `app/api/login/route.ts`, `lib/auth.ts`, `tests/api.test.mjs` (add a NULL-hash case via direct DB insert or the Google code path mock).
- Validation: `npm test` with a new case seeding an owner with `password_hash = NULL` then asserting 401; `npm run lint && npx tsc --noEmit`.
- Delegation prompt:
  > Implement TICKET-006 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-007: Give each visitor a per-browser id so activity "unique visitors" is real

- Priority: P2
- Type: Bug
- Area: `lib/widget.ts`/`app/api/widget/[key]/route.ts` (script), `app/api/ask/route.ts`, `app/api/activity/route.ts`
- Effort: M
- Confidence: High
- Evidence: The widget never sends a visitor id; the ask route sets `visitor = "embed:" + embedKey` (app/api/ask/route.ts:37), so every visitor of a given widget row logs the same visitor key. The dashboard's `unique` count (`COUNT(DISTINCT visitor)`, app/api/activity/route.ts:43) is therefore always ≤1 per assistant, and the schema's "anonymous session key (never PII)" (schema.sql:40) is never actually per-session. Test "activity: answered counts…" only asserts `unique >= 1` (tests/api.test.mjs:546), so the defect is invisible to the suite.
- Plain English: The dashboard promises owners "how many people asked questions", but because every visitor shares one label, the number is meaningless — one visitor, or one thousand, both count as 1. The demo analytics and the program metrics snapshot inherit the lie.
- Learning brief (layman terms):
  - What is happening now: Every chat on a widget writes its log entry under the same anonymous nametag, so the system can't tell visitors apart even though it stores a "visitor" field for exactly that.
  - Why it matters: Unique-visitor counts are the "is this widget working?" number owners and the metrics gate look at first. A constant can also mask real abuse in per-visitor dashboards.
  - What changing it means: The embed script mints a random id once per browser (localStorage-backed), sends it as `visitor_id` with each ask, and the server logs it. Still anonymous, still no PII, but distinct per device.
  - Concept to learn: Anonymous identity via client-generated id (a UUID per browser stored locally) is the standard low-touch way to measure unique users without tracking anyone — the server only ever sees random ids.
- Engineering framing: Add to `WIDGET_JS` (app/api/widget/[key]/route.ts:13) a `visitor_id` creation: `localStorage["docsai_vid"] ||= crypto.randomUUID()` (fall back to a Math.random-based string where crypto.randomUUID is missing — older browsers); include it in the `POST /api/ask` body (widget route lines 83-87). In the ask route, use `embed:<visitor_id>` (hash of it) or a dedicated `visitor` value from the body (validate: /^[A-Za-z0-9_-]{8,64}$/). Update `app/api/activity/route.ts`'s unique metric semantics only if the product wants per-device uniques (it already counts DISTINCT visitor). Test: two asks with different visitor_ids on the same embed_key yield `unique == 2`; missing/invalid id falls back to the current behavior without breaking.
- Scope: widget script id minting + send; ask route validation + storage; activity test update.
- Out of scope: per-visitor session history UI, cross-device identity, fingerprinting.
- Acceptance criteria:
  - Two simulated browsers (two visitor_id values) asking the same assistant produce `unique == 2` in `/api/activity`.
  - The widget still works where localStorage/crypto.randomUUID is unavailable (graceful fallback).
  - All tests pass.
- Suggested files: `app/api/widget/[key]/route.ts`, `app/api/ask/route.ts`, `tests/api.test.mjs`.
- Validation: `npm test` with the two-visitor case; manual: open the demo page in two incognito windows, ask, check activity=2.
- Delegation prompt:
  > Implement TICKET-007 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.
---

## TICKET-008: Make indexing job-safe — async crawl with status, transactional replace, concurrency guard

- Priority: P2
- Type: Ops
- Area: `app/api/crawl/route.ts`, `app/api/seed-demo/route.ts`, `lib/crawler.ts`, dashboard status UI
- Effort: L
- Confidence: Medium
- Evidence: `POST /api/crawl` (app/api/crawl/route.ts:35-76) runs the whole crawl inline in the HTTP request: up to 8 pages sequentially, each with a 10s fetch timeout (lib/crawler.ts:8, 22-26) → worst-case ~80s inside a serverless function (Vercel function duration limits will kill it long before return; on Hobby the ceiling is well under that). It then `DELETE FROM sources` and inserts row-by-row (route lines 48-76) with no transaction: a mid-failure leaves a partially-deleted index while status stays whatever it was; two concurrent POSTs interleave destructively. There is no "indexing" state — status is `pending|ready|failed` only (schema.sql:18), and a test even asserts the UI must not say "indexing in progress" (tests/api.test.mjs:484), so long crawls show as "pending" with no feedback.
- Plain English: When an owner clicks "Index site", the server does the whole job while the owner's browser waits — on a platform that will usually time out a request this big, leaving a half-replaced index and no message. It also silently strips the URL path at creation (app/api/assistants/route.ts:67 stores `parsed.origin`, dropping `/store`), which surprises owners whose site lives at a subpath.
- Learning brief (layman terms):
  - What is happening now: "Index my site" means "fetch up to 8 pages, one after another, and rebuild the brain in one go, inside a single website request that the hosting platform can kill at any moment." If it dies halfway, the assistant is left brainless mid-surgery.
  - Why it matters: This is the second most important owner action (after pasting the URL). A timeout makes the product look broken at the exact moment of first-time setup, and racing re-indexes can permanently desync status from content.
  - What changing it means: Clicking "Index" enqueues a job, the page shows "indexing…", and the actual work happens in a step that isn't the owner's open browser tab. The swap of new content for old happens atomically — all-or-nothing.
  - Concept to learn: Distributed job vs. request/response. Long work doesn't belong in an HTTP handler you don't control the timeout of; you acknowledge the job, then either poll a status or run it in a worker that outlives the request. Atomic replace uses a transaction (delete + insert commit together) so readers never see a half-built index.
- Engineering framing: Minimal viable direction without new infra: (1) wrap the delete+insert+status update in a single transaction (libsql supports multi-statement batch); (2) seed a per-assistant "indexing" marker (add `indexing_at INTEGER` column via ALTER, or reuse `status='pending'` + a `last_crawl_at` column) so the workspace button shows in-progress state and the ask route can 503 during a swap; (3) guard concurrency with `UPDATE assistants SET status='pending' ... WHERE id=? AND (indexing flag not set)` (compare-and-swap) so two tabs don't double-crawl; (4) keep synchronous execution for the MVP but bound it (e.g. global per-assistant concurrency mutex table, cap parallel fetches with Promise.allSettled to wall-clock ~2×timeout) and document the Vercel constraint; the longer-term option (a `cron`-like job table + polling GET /api/assistants status) stays out of scope unless the product grows. Also preserve user-entered paths (store full URL, or keep origin-only but tell the owner "we index from <origin>") — decide explicitly and update copy.
- Scope: transactional replace, concurrency guard, indexing state surfaced in workspace UI and tests, bounded wall-clock crawl (parallelize fetches).
- Out of scope: background job queues (QStash/Redis), multi-region workers, progress bars per page.
- Acceptance criteria:
  - A crawl that fails mid-way leaves the previous index intact (transaction rollback) and status set correctly.
  - Two concurrent `POST /api/crawl` for the same assistant: exactly one runs; the other returns 409 (or waits and shares the result).
  - Workspace UI shows an in-progress state during crawl; no test regressions; crawl wall-clock drops (parallel fetches).
- Suggested files: `app/api/crawl/route.ts`, `lib/crawler.ts`, `app/api/ask/route.ts` (503 during swap, optional), `app/api/assistants/route.ts` (path decision), `components/assistant-actions.tsx`, `schema.sql` (appended ALTER), `tests/api.test.mjs`.
- Validation: kill/fail a crawl mid-way (fixture page that hangs then 500s) and assert the old index still answers; fire two crawls concurrently and assert the guard; `npm test`.
- Delegation prompt:
  > Implement TICKET-008 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-009: Accessibility pass on the embed widget (dialog, keyboard, live region)

- Priority: P2
- Type: A11y
- Area: `app/api/widget/[key]/route.ts` (WIDGET_JS)
- Effort: S
- Confidence: Medium
- Evidence: The widget script (app/api/widget/[key]/route.ts:13-134) renders `role="dialog"` (line 55) but never sets `aria-modal`, never moves/restores focus except focusing the input on open (line 118), never traps focus, has no Escape-to-close handler (close is only the ✕ button, lines 123-126), and appends messages (lines 67-72, 93-104) with no `aria-live` region — a screen-reader user hears nothing when the answer arrives. `prefers-reduced-motion` is handled (line 48). These are standard ARIA-Authoring-Practices baseline gaps.
- Plain English: The widget is the entire product surface for end customers, and a meaningful share of them use keyboards and screen readers. Right now the chat announces itself as a dialog but doesn't behave like one: no way to dismiss by keyboard, no announcement of incoming answers, and page focus is left dangling behind an open panel.
- Learning brief (layman terms):
  - What is happening now: It says "dialog" to assistive tech but acts like a plain div: answers stream in silently, and the only ways to close are mouse clicks.
  - Why it matters: Assistive tech users can't complete the core loop (ask a question, hear the answer, close) — that's a lost customer interaction for the owner and a credibility problem for the product.
  - What changing it means: Opening the chat traps keyboard focus inside it, Escape closes it and returns focus to the open button, and a live region announces each new bot message as it lands.
  - Concept to learn: Modal dialog semantics — `aria-modal` + focus trap + Escape close + `aria-live="polite"` on the message container are the four pillars of accessible chat.
- Engineering framing: In `WIDGET_JS`: add `aria-modal="true"` and `aria-live="polite"` (or `aria-atomic="false"` region) to the `.ds-body` container; on open, move focus to the input (done) and stash the opener (`document.activeElement`) to restore on close; add a `keydown` listener for Escape on the chat root; on close, call `openBtn.focus()`. Keep the JS dependency-free vanilla style; guard all DOM lookups on the `chat` element already held. Tests stay string-based (widget route lines 136-164) + assert new attributes.
- Scope: the widget script only (a11y attributes, focus management, Escape). Dashboard a11y is out of scope here.
- Out of scope: visual redesign, i18n, virtual scrolling.
- Acceptance criteria:
  - Widget markup includes `aria-modal`, a live region around bot messages, and an Escape handler; closing restores focus to the launcher button.
  - No test regressions; string tests assert the new attributes.
- Suggested files: `app/api/widget/[key]/route.ts`, `tests/api.test.mjs`.
- Validation: extend the widget string tests (assert `aria-modal`, `aria-live`, `keydown`); ideally manual NVDA/VoiceOver spot check (blocked in this environment).
- Delegation prompt:
  > Implement TICKET-009 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-010: Unit-test chunker/crawler edge cases and the widget script contract

- Priority: P3
- Type: Test
- Area: `tests/`, `lib/chunker.ts`, `lib/crawler.ts`, `app/api/widget/[key]/route.ts`
- Effort: S
- Confidence: High
- Evidence: The suite covers HTTP seams well (27 tests), but pure engine functions have zero direct tests: `chunkLines`/`htmlToLines` edge cases (heading flush boundaries, MAX_CHUNK_CHARS packing — lib/chunker.ts:75-101), crawler link extraction (relative, hashed, mailto/tel drop, query strings — lib/crawler.ts:36-50), and the widget script is only checked via substring assertions (tests/api.test.mjs:435-497). The mis-ranking bug (TICKET-001) shipped because ranking quality was never unit-tested; chunker/crawler correctness gaps (e.g. `q.startsWith`-class token noise comes from tokenization) have the same exposure.
- Plain English: The pure logic that builds and ranks the index has no safety net of its own; only the happy-path HTTP tests protect it. Small, fast unit tests would have caught the ranking bug in seconds instead of on the live demo.
- Learning brief (layman terms):
  - What is happening now: Every behavior check happens through the network: boot a server, hit endpoints, check the result. Pure text-processing logic is only covered indirectly.
  - Why it matters: Pure functions are the cheapest and fastest things to test — milliseconds, no server — and they're where this week's worst bug lived.
  - What changing it means: The chunker, crawler, and widget script get direct tests so edge cases are pinned the moment they're written.
  - Concept to learn: Unit vs integration testing split — pure functions tested directly (fast, deterministic), integration tests reserved for seams (HTTP, DB, sessions).
- Engineering framing: `tests/unit/*.test.mjs` importing `lib/chunker.ts`/`crawler.ts`/`retrieval.ts` (already pure, no DB): fixed fixtures for tag stripping, entity decoding, heading-line packing, flush-on-size, link normalization, same-origin pruning, widget script emitted attributes/events. Node 22 type-stripping works like the API suite's approach. Wire into the same `npm test` runner (node --test tests/).
- Scope: new unit test files + package.json test glob update.
- Out of scope: migration of existing integration tests to unit, e2e.
- Acceptance criteria:
  - `node --test tests/` runs unit + API suites; chunker/crawler edge tables pass; widget contract tests assert the TICKET-009 attributes when landed.
- Suggested files: `tests/unit/chunker.test.mjs`, `tests/unit/crawler.test.mjs`, `tests/unit/widget-script.test.mjs` (new), `package.json`.
- Validation: run the suite; break a deliberately wrong expectation once to prove the tests bite.
- Delegation prompt:
  > Implement TICKET-010 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-011: Assistant lifecycle — rename, delete, and honest failed-state messaging

- Priority: P3
- Type: Feature
- Area: `app/api/assistants/route.ts`, `app/app/[id]/page.tsx`, `app/app/page.tsx`
- Effort: M
- Confidence: Medium
- Evidence: There is no way to delete, rename, or update an assistant's site (only create + list exist — app/api/assistants/route.ts:19-83); orphan rows live forever and cascade nothing (schema has FKs but no ON DELETE rules, schema.sql:16,25,38). A failed crawl sets `status='failed'` (app/api/crawl/route.ts:37-40) but the workspace never explains why or offers guidance (components/assistant-actions.tsx:62-77), and the list shows a bare "failed" chip (app/app/page.tsx:69-75). The business plan tiers imply multiple assistants per owner and plan changes (docs/business-plan.md:26-33) — none of that is manageable today.
- Plain English: Once an owner creates an assistant, they can't fix it, remove it, or correct the URL — the product's data model has a door in and no door out. If indexing fails, the only message is the word "failed".
- Learning brief (layman terms):
  - What is happening now: An assistant is created, and that's the whole lifecycle. A typo'd website URL is permanent; a bad assistant shows "failed" with no reason.
  - Why it matters: First impression trust depends on owners being able to correct mistakes; and unbounded org rows quietly grow the same prod DB the tests were flooding.
  - What changing it means: Owners rename/delete assistants from the dashboard, get a real reason for failed indexing, and deletion cleans up sources and chat logs with it.
  - Concept to learn: Lifecycle completeness — create/read/update/delete plus state explanation; DB cleanup via ON DELETE CASCADE or explicit transactional deletes.
- Engineering framing: Add `PATCH /api/assistants/:id` (name, site_url with re-crawl trigger) and `DELETE /api/assistants/:id` (transactional delete of sources → queries → assistant, owner-scoped), plus UI (rename inline, delete with confirm). Persist a `last_crawl_error` column (appended ALTER) set on crawl failure so the workspace can show "we couldn't reach your site (HTTP 502)" style guidance. Keep scopes tight.
- Scope: delete + rename endpoints/UI, failed-error surfacing, migration ALTER.
- Out of scope: plan/seat management, billing, multi-owner teams.
- Acceptance criteria:
  - Rename and delete work end-to-end from the dashboard with confirmation; deleting an assistant removes its sources and queries.
  - Failed crawl reason (e.g. "0 pages reachable") appears on the workspace and list.
  - All tests pass; new tests cover delete ownership boundaries (foreign owner → 404).
- Suggested files: `app/api/assistants/route.ts` (or `app/api/assistants/[id]/route.ts`), `app/app/[id]/page.tsx`, `app/app/page.tsx`, `components/assistant-actions.tsx`, `schema.sql`.
- Validation: manual dashboard flow + owner-scoped delete tests; `npm test`.
- Delegation prompt:
  > Implement TICKET-011 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.
---

## TICKET-012: Remove dead stub modules and unused schema/code, reconcile naming

- Priority: P3
- Type: Refactor
- Area: `lib/` (`chunk.ts`, `embed.ts`, `rag.ts`, `widget.ts`, `db.ts` migrate), `schema.sql` (`words`), `lib/config.ts` (`allowedOrigins`)
- Effort: S
- Confidence: High
- Evidence: Grep shows nothing imports `lib/chunk.ts`, `lib/embed.ts`, `lib/rag.ts`, or `lib/widget.ts` (all four are empty stubs returning `[]`/`""`); real implementations live in `lib/chunker.ts` and `lib/retrieval.ts`. `lib/db.ts migrate()` is never called (bootstrap uses `scripts/db-bootstrap.mjs` instead). The `words` column is written at crawl time (app/api/crawl/route.ts:66, seed-demo route:91) and never read (ask route selects only id/text/url, and retrieval tokenizes text client-side). `config.allowedOrigins` (lib/config.ts:33) is defined and advertised in `.env.local.example` ("embedding best-effort allowlist") but never consumed — CORS is unconditionally `*` (lib/cors.ts:8-15), which may be the right product decision, but the setting is a lie either way.
- Plain English: The repo carries four "phase 3" placeholder modules that nothing calls, a schema column that nothing reads, a migration function nothing invokes, and a config flag nothing honors. Every one of these is a trap for the next developer (and for an AI agent) who greps for "the chunker" and finds the wrong, empty file.
- Learning brief (layman terms):
  - What is happening now: Earlier phases left behind empty placeholder files with real-sounding names alongside the working implementations, plus a data column that indexing writes but answering never reads.
  - Why it matters: Dead code is free confusion — it hides the truth, breaks greps, and makes audits (like this one) cost time. Naming collisions (`chunk.ts` vs `chunker.ts`) are the worst kind.
  - What changing it means: One canonical module per concern, one writer+reader per column, and config that matches behavior (or a documented decision for the CORS allowlist).
  - Concept to learn: Single source of truth + garbage collection for code: a stub that outlives its phase is debt; a column with one writer and zero readers is a schema smell.
- Engineering framing: Delete `lib/chunk.ts`, `lib/embed.ts`, `lib/rag.ts`, `lib/widget.ts` (and their docs/README mentions if any). Decide `migrate()` fate: either have `db-bootstrap.mjs` delegate to it or delete it (prefer: keep schema.sql as the one authority; route the bootstrap through a single function to prevent drift). Drop `words` from `schema.sql` + inserts (append a migration only if prod data exists, or leave the column and stop writing it — choose per DB state) or, if keeping, actually use it for retrieval later. For `allowedOrigins`: either implement an optional strict-CORS mode (env `WIDGET_CORS=origins`) or delete the config + example line with a comment explaining intentional wildcard (product decision).
- Scope: deletions, a single bootstrap path, column/insert cleanup, config decision + doc.
- Out of scope: rewriting retrieval to use `words`, adding CORS features beyond the documented decision.
- Acceptance criteria:
  - Grep for `chunk|embed|rag|widget` in `lib/` finds exactly one canonical module each; lint/tsc/build/tests green; `.env.local.example` matches config reality.
- Suggested files: `lib/chunk.ts` (del), `lib/embed.ts` (del), `lib/rag.ts` (del), `lib/widget.ts` (del), `lib/db.ts`, `scripts/db-bootstrap.mjs`, `schema.sql`, `lib/config.ts`, `.env.local.example`.
- Validation: `npm run lint && npx tsc --noEmit && npm test && npm run build`.
- Delegation prompt:
  > Implement TICKET-012 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-013: Implement or honestly gate the OpenAI answer mode the plan and env advertise

- Priority: P2
- Type: Feature
- Area: `lib/rag.ts`/`lib/embed.ts` (currently stubs), `app/api/ask/route.ts`, `lib/config.ts`, docs
- Effort: M
- Confidence: High
- Evidence: `.env.local.example:22-23` says `OPENAI_API_KEY` "enables dense embedding + LLM answer path when present"; the business plan sells tier "Coffee Shop" with "both answer modes (bring-your-own key)" and "two answer modes" as a product differentiator (docs/business-plan.md:29, 9); README.md:16 states "No external LLM". Actually setting `OPENAI_API_KEY` changes nothing: `lib/rag.ts` and `lib/embed.ts` are unreferenced stubs (TICKET-012), and `POST /api/ask` hardcodes `mode: 'template'` (app/api/ask/route.ts:68). A customer who buys the tier promise — or just sets the env var, as the example file invites — gets exactly the same answers as free.
- Plain English: The product advertises an upgrade path ("bring your own key, get grounded LLM answers") that doesn't exist yet, and the setup file invites owners to paste a key that changes nothing. That's a gap between claims and reality that outreach — the driver of this week's metrics gate — would surface embarrassingly fast.
- Learning brief (layman terms):
  - What is happening now: The config file and business plan promise "with your API key, answers get smarter"; paste the key and behavior is byte-for-byte identical.
  - Why it matters: Selling a feature that doesn't run is a trust break for the exact audience (owners) whose trust the plan protects; and the "keyless" claim is true, but the "upgrades" claim is not.
  - What changing it means: Either a real, capped, grounded LLM path (retrieval → prompt with top chunks → answer + sources, honoring `MAX_ANSWER_TOKENS=400` and the per-assistant daily cap from TICKET-004) or — the minimum honest step — copy/UI/env behavior that says "available soon" and ignores the key untouched.
  - Concept to learn: Feature promise vs. feature flag — an env var is a contract with users; make it deliver or make it labeled.
- Engineering framing: Recommend the honest-minimum first (label the mode on dashboards/copy as "template answers active; LLM upgrade coming"; do not read `OPENAI_API_KEY` yet in a way that implies effect). Then, as a follow-up slice, implement `answerQuestion` in the real `lib/rag.ts`: `answerFor` top-k chunks → system+user prompt with source URLs → `fetch` to OpenAI chat completions (no new dep needed beyond `fetch`), 400-token cap, `mode: 'openai'` in the queries row, key per owner (a new `openai_api_key` column on assistants or a plan-aware config) — only after TICKET-004's cap lands, since tokens cost money.
- Scope: (slice A) honest labeling + config docs; (slice B, optional) minimal grounded LLM path with caps.
- Out of scope: dense embeddings/vector DB, streaming chat, key management UI.
- Acceptance criteria:
  - (A) Setting or unsetting `OPENAI_API_KEY` changes nothing silently; product copy and env comments say the upgrade is not yet active; no behavior regressions.
  - (B, if taken) With a key present, `/api/ask` returns mode `openai` answers grounded in the same sources, capped at `MAX_ANSWER_TOKENS`; without a key, mode stays `template`.
- Suggested files: `lib/rag.ts`, `app/api/ask/route.ts`, `.env.local.example`, `docs/business-plan.md` (claim note), components copy.
- Validation: (A) run suite with and without `OPENAI_API_KEY` set — identical responses; (B) integration test with a stubbed/mocked completion endpoint.
- Delegation prompt:
  > Implement TICKET-013 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-014: Harden the auth surface — login/register rate limit, session rotation, security headers

- Priority: P3
- Type: Security
- Area: `app/api/login/route.ts`, `app/api/register/route.ts`, `lib/session.ts`, `next.config.ts`
- Effort: M
- Confidence: Medium
- Evidence: `/api/login` and `/api/register` have no rate limiting or lockout (app/api/login/route.ts:8-33, register route:11-51) — online brute force is slowish only because PBKDF2 210k iters (lib/auth.ts:3) is expensive per attempt. Sessions are never rotated on login/register (the old JWT stays valid until expiry; 12h TTL, lib/session.ts:6). There is no CSP, no `X-Content-Type-Options`, no frame protection on dashboard pages (only the widget route is touched in vercel.json:7-16), and cookie `secure` is prod-only (session.ts:40) with no `Priority` hint. Nothing here is critical at MVP scale; all of it is cheap hardening.
- Plain English: The password door has a strong lock (slow hashing) but no bouncer and no expiry-of-keys-on-login ceremony, and dashboard pages don't announce what they'll accept. For a product about to be advertised to local businesses, these are the "small stuff" that graders and buyers notice.
- Learning brief (layman terms):
  - What is happening now: Anyone can try passwords against /api/login as fast as they like; logging in from a new device doesn't invalidate older sessions; dashboard responses don't carry basic browser-safety headers.
  - Why it matters: Rate limits turn brute force from a weekend project into a multi-year one; session rotation contains leaked-cookie damage; headers prevent mislabeled downloads and clickjacking.
  - What changing it means: A small fixed-window limiter per email/IP, a fresh session issued on every login (nexted TTL), and security headers served on dashboard routes (CSP via `next.config.ts` headers or Vercel config).
  - Concept to learn: Defense in depth on auth: slow hashing (present) + throttling + credential reinitialization + response headers are four independent layers; each raises the cost of the cheapest realistic attack.
- Engineering framing: In-memory fixed-window limiter (per email+IP, e.g. 10/min login, 5/min register) in the two routes (stateless enough for a single-region MVP; document the Vercel multi-instance caveat). In `setSessionCookie`, pass a `bump` nonce in the JWT and always issue a new token on successful login (drop old: just overwrite — JWT sessions can't be revoked server-side, so rotation = reduced window; note this limitation in a comment). Add headers config: `X-Content-Type-Options: nosniff`, `frame-ancestors 'self'` CSP on `/app/*` and `/login`, `/signup`. Tests: burst login requests → 429; header assertions on dashboard responses.
- Scope: the three route/header changes + tests.
- Out of scope: Redis-backed limits, account recovery, TOTP/MFA.
- Acceptance criteria:
  - >8 rapid failed logins (same email) → 429 with a clear message; register likewise.
  - Successful login issues a fresh cookie and old cookie no longer authenticates (documented limitation if a small window remains).
  - `/app` responses carry the security headers; widget and ask routes keep their intentional wildcard behavior.
- Suggested files: `app/api/login/route.ts`, `app/api/register/route.ts`, `lib/session.ts`, `next.config.ts` (or `vercel.json`), `tests/api.test.mjs`.
- Validation: `npm test` with new 429 + header cases; manual curl checks.
- Delegation prompt:
  > Implement TICKET-014 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-015: Small UX polish — copy snippet button, answer layout, failed-index guidance

- Priority: P3
- Type: UX
- Area: `app/app/[id]/page.tsx`, `components/assistant-actions.tsx`, `components/demo-playground.tsx`
- Effort: S
- Confidence: Medium
- Evidence: The embed snippet is a read-only `<pre>` — owners must hand-select and copy (app/app/[id]/page.tsx:60-64); this is the single most important install step. Test answers render inline in a `flex items-center gap-3` row beside the button (components/assistant-actions.tsx:91-99): a 420-char answer (retrieval cap, lib/retrieval.ts:170) wraps awkwardly beside the button. A failed crawl shows only status "pending — not indexed yet" wording (assistant-actions.tsx:62-67) even when status is `failed` (crawl route:37-40) — the boolean branch reads `ready` vs everything-else.
- Plain English: The three moments owners touch most — copying the widget, testing a question, and seeing if indexing worked — each has a small friction: no one-click copy, a cramped answer read-out, and no acknowledgement that indexing actually failed.
- Learning brief (layman terms):
  - What is happening now: Copying the install snippet is a manual select-and-copy chore; test answers squeeze next to the Ask button; a failed index shows the same "not indexed yet" text as a fresh one.
  - Why it matters: Setup is the promise of the product ("five minutes"); every extra step or unclear state leaks activation. These are the cheapest wins in the backlog.
  - What changing it means: One click copies the snippet; answers get room to breathe; "failed" text says what happened and offers re-index.
  - Concept to learn: Micro-friction UX — clipboard API + layout stacking + explicit ternary states on status text are trivial changes with outsized setup-flow impact.
- Engineering framing: Add a small client component (or inline script) with `navigator.clipboard.writeText` (fallback: select+execCommand) and a "Copied" affordance next to the `<pre>`. Change answer render to a stacked block (`flex-col` + wrap) with a max-width. Fix the status text branch to handle `failed` specifically (`status === "failed" ? "indexing failed — re-index or check your site" : ...`) — this also overlaps TICKET-011's failed-state messaging; keep this ticket to text/ternary fixes only.
- Scope: the three component-level changes above.
- Out of scope: redesigns, toast systems, error-page redesign (TICKET-011).
- Acceptance criteria:
  - Clicking the snippet copies it (clipboard API + fallback) with visible feedback; answers wrap cleanly under the button; failed assistants show failure copy.
- Suggested files: `app/app/[id]/page.tsx` (+ tiny new `components/copy-snippet.tsx`), `components/assistant-actions.tsx`, `components/demo-playground.tsx`.
- Validation: manual click-through in dev; `npm run lint && npx tsc --noEmit && npm run build`.
- Delegation prompt:
  > Implement TICKET-015 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.

---

## TICKET-016: Fix Windows test teardown — leftover dev server locks `.next` for the next build

- Priority: P3
- Type: DevEx
- Area: `tests/api.test.mjs` (after hook)
- Effort: S
- Confidence: High
- Evidence: After `npm test`, `npm run build` failed with `EPERM: unlink .next/server/app/api/activity/route` until the leftover `next dev` child was killed and `.next` deleted (this audit reproduced it). The harness's `after()` kills by port owner via `Get-NetTCPConnection` (tests/api.test.mjs:88-101) which on this machine caught idle sockets and printed `Stop-Process: Access is denied` noise twice per run (seen in the test output) — the actual `next` process tree survived. This is the exact failure mode CI would hit on Windows runners (TICKET-003).
- Plain English: After running the tests, the next build on the same machine fails for a mysterious file-lock reason, and the teardown prints scary red errors that aren't real failures. It cost this audit two build attempts and would eat a developer's time daily.
- Learning brief (layman terms):
  - What is happening now: The test teardown tries to find the server by its port, sometimes kills the wrong (idle) handle, prints an "Access is denied" error, and leaves the real server process alive holding files in `.next`.
  - Why it matters: A flaky, noisy teardown breaks the verify loop (test → build) on Windows and masks the noise of real CI failures.
  - What changing it means: The harness kills the spawned process tree deterministically (process-group kill / spawn with stdio detached + taskkill /T on Windows), and the suite ends quietly.
  - Concept to learn: Process tree management and deterministic teardown — hold the child handle and exit it explicitly rather than hunting it by port; teardown should be silent or it hides real issues.
- Engineering framing: In `spinUpServer` (tests/api.test.mjs:43-61), keep the child reference (already kept as `server`); in `after()`, call `server.kill()` then, on win32, `taskkill /pid <pid> /T /F` via `execSync` as the reliable tree-kill, removing the `Get-NetTCPConnection` port hunt (keep it only as a fallback for pre-existing orphans). Suppress expected teardown noise (capture stderr of the kill) so a pass is visibly clean.
- Scope: teardown logic only.
- Out of scope: moving tests off `next dev`, parallel runners.
- Acceptance criteria:
  - `npm test` then `npm run build` back-to-back succeeds on Windows without manual cleanup; teardown prints no Access-denied noise on a passing run.
- Suggested files: `tests/api.test.mjs`.
- Validation: run `npm test` twice, then `npm run build` immediately; observe clean output.
- Delegation prompt:
  > Implement TICKET-016 using the repository context and applicable project instructions. Preserve product intent and the design system, stay within the acceptance criteria, add focused tests when appropriate, and report validation results.
