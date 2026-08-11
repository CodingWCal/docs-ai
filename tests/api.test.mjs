/**
 * API integration tests — public seam = HTTP surface of the running app.
 * Harness spawns `next dev` on a random port (once), exercises real cookies
 * and a real database, then tears the server down.
 *
 * Run: npm test  (node --test tests/)
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, execSync } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createClient } from "@libsql/client";

const PORT = 3017;
const FIXTURE_PORT = 3020;
const BASE = `http://127.0.0.1:${PORT}`;
const SITE = `http://127.0.0.1:${FIXTURE_PORT}`;

const root = resolve(join(import.meta.dirname, ".."));
const fixtureRoot = resolve(join(import.meta.dirname, "fixtures", "site"));

// Isolated throwaway DB — the suite must never touch a real (prod) database.
const TEST_DB_DIR = mkdtempSync(join(tmpdir(), "docsai-test-"));
const TEST_DB_URL = "file:" + join(TEST_DB_DIR, "test.db").replace(/\\/g, "/");

/** Apply schema.sql to the throwaway DB (mirrors lib/db.ts migrate()). */
async function bootstrapTestDb() {
  const client = createClient({ url: TEST_DB_URL, authToken: "test-token" });
  const sql = readFileSync(join(root, "schema.sql"), "utf-8");
  const statements = sql
    .split(/;\s*(?=--|CREATE|ALTER)/g)
    .map((s) => s.replace(/^--.*$/gm, "").trim())
    .filter((s) => /^(CREATE|ALTER|INSERT|DROP)\b/i.test(s));
  for (const stmt of statements) {
    await client.execute(stmt);
  }
  await client.close();
}

let server;
let fixtureServer;

/** Serves tests/fixtures/site as a same-origin crawl target. */
function spinUpFixtureServer() {
  fixtureServer = createServer((req, res) => {
    const pathname = (req.url ?? "/").split("?")[0];
    const trimmed = pathname.replace(/^\/+/, "");
    const file = pathname === "/" ? "index.html" : trimmed.includes(".") ? trimmed : `${trimmed}.html`;
    try {
      const body = readFileSync(join(fixtureRoot, file));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });
  return new Promise((resolveOk) => fixtureServer.listen(FIXTURE_PORT, "127.0.0.1", resolveOk));
}

function spinUpServer() {
  server = spawn(
    process.execPath,
    [join(root, "node_modules", "next", "dist", "bin", "next"), "dev", "--port", String(PORT)],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      env: {
        ...process.env,
        DATABASE_URL: TEST_DB_URL,
        DATABASE_AUTH_TOKEN: "test-token",
        SESSION_SECRET: "test-session-secret",
        LUDWITT_API_KEY: "test-ludwitt-key",
        SEED_TOKEN: "test-seed-token",
        GOOGLE_CLIENT_ID: "test-client-id",
        GOOGLE_CLIENT_SECRET: "test-client-secret",
      },
    },
  );
  server.stdout?.on("data", () => {});
  server.stderr?.on("data", () => {});
}

async function waitForReady(timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(2000) });
      if (res.ok) return;
    } catch {
      /* not ready yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("dev server did not become ready in time");
}

function cookieFrom(res) {
  const setCookie = res.headers.get("set-cookie");
  return setCookie ? setCookie.split(";")[0] : null;
}

before(async () => {
  await spinUpFixtureServer();
  await bootstrapTestDb();
  spinUpServer();
  await waitForReady();
});

after(() => {
  server?.kill();
  fixtureServer?.close();
  // npx leaves the child next process behind on Windows; kill by port owner
  for (const p of [PORT, FIXTURE_PORT]) {
    try {
      execSync(
        `powershell -Command "Get-NetTCPConnection -LocalPort ${p} -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"`,
      );
    } catch {
      /* port already free */
    }
  }
  try {
    rmSync(TEST_DB_DIR, { recursive: true, force: true });
  } catch {
    /* the spawned server may still hold the file briefly */
  }
});

test("GET /api/health", async () => {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
});

test("register: valid → 200, session cookie, then session shows the owner", async () => {
  const email = `owner-${Date.now()}@example.test`;
  const pw = "correct-horse-battery-9";

  const res = await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: pw }),
  });
  assert.equal(res.status, 200);
  const cookie = cookieFrom(res);
  assert.ok(cookie, "expected a session cookie");

  const sess = await fetch(`${BASE}/api/session`, { headers: { cookie } });
  const body = await sess.json();
  assert.equal(body.ok, true);
  assert.equal(body.user.email, email);
});

test("register: invalid email → 400", async () => {
  const res = await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "not-an-email", password: "password123" }),
  });
  assert.equal(res.status, 400);
});

test("register: short password → 400", async () => {
  const res = await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: `pw-${Date.now()}@example.test`, password: "short" }),
  });
  assert.equal(res.status, 400);
});

test("register: duplicate email → 409", async () => {
  const email = `dup-${Date.now()}@example.test`;
  const body = JSON.stringify({ email, password: "password123" });
  await fetch(`${BASE}/api/register`, { method: "POST", headers: { "content-type": "application/json" }, body });
  const res = await fetch(`${BASE}/api/register`, { method: "POST", headers: { "content-type": "application/json" }, body });
  assert.equal(res.status, 409);
});

test("google: /api/auth/google redirects to consent with state cookie", async () => {
  const res = await fetch(`${BASE}/api/auth/google`, { redirect: "manual" });
  assert.ok([302, 307].includes(res.status), "redirect status");
  const loc = new URL(res.headers.get("location") ?? "");
  assert.equal(loc.origin, "https://accounts.google.com");
  assert.equal(loc.pathname, "/o/oauth2/v2/auth");
  assert.equal(loc.searchParams.get("client_id"), "test-client-id");
  assert.equal(loc.searchParams.get("response_type"), "code");
  assert.ok(loc.searchParams.get("state"), "consent URL must carry a state param");
  assert.ok(
    loc.searchParams.get("redirect_uri")?.includes("/api/auth/google/callback"),
    "redirect_uri must point at the callback",
  );
  const setCookie = res.headers.get("set-cookie") ?? "";
  assert.ok(
    setCookie.includes("docsai_oauth_state="),
    "must arm the CSRF state cookie",
  );
});

test("google: callback rejects a mismatched state (CSRF guard)", async () => {
  const res = await fetch(
    `${BASE}/api/auth/google/callback?code=fake&state=attacker`,
    { redirect: "manual" },
  );
  assert.ok([302, 307].includes(res.status), "redirect status");
  assert.equal(new URL(res.headers.get("location") ?? "/").pathname + new URL(res.headers.get("location") ?? "/").search, "/login?error=google_state");
});

test("google: callback without code redirects to denied", async () => {
  // Complete the legit pre-step so state matches, then drop the code.
  const start = await fetch(`${BASE}/api/auth/google`, { redirect: "manual" });
  const state = new URL(start.headers.get("location") ?? "").searchParams.get("state");
  const cookie = (start.headers.get("set-cookie") ?? "").split(";")[0];
  assert.ok(state && cookie, "pre-step must arm state + cookie");

  const res = await fetch(`${BASE}/api/auth/google/callback?state=${state}`, {
    headers: { cookie },
    redirect: "manual",
  });
  assert.ok([302, 307].includes(res.status), "redirect status");
  assert.equal(new URL(res.headers.get("location") ?? "/").pathname + new URL(res.headers.get("location") ?? "/").search, "/login?error=google_denied");
});

test("login: wrong password → 401", async () => {
  const email = `login-${Date.now()}@example.test`;
  await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  const res = await fetch(`${BASE}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "wrong-password" }),
  });
  assert.equal(res.status, 401);
});

test("login: correct password → cookie works", async () => {
  const email = `login2-${Date.now()}@example.test`;
  await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  const res = await fetch(`${BASE}/api/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  assert.equal(res.status, 200);
  assert.ok(cookieFrom(res));
});

test("session: no cookie → ok:false, user null", async () => {
  const res = await fetch(`${BASE}/api/session`);
  const body = await res.json();
  assert.equal(body.ok, false);
  assert.equal(body.user, null);
});

test("logout: clears the session cookie", async () => {
  const email = `logout-${Date.now()}@example.test`;
  const reg = await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  const cookie = cookieFrom(reg);
  assert.ok(cookie);

  const out = await fetch(`${BASE}/api/logout`, { method: "POST", headers: { cookie } });
  assert.equal(out.status, 200);

  // The response must clear the cookie (empty value / expiry) so browsers drop it.
  const setCookie = out.headers.get("set-cookie") ?? "";
  assert.ok(setCookie.includes("docsai_session="), "logout must clear the cookie");
  const cleared = setCookie.split(";")[0];
  assert.ok(!cleared.includes(cookie.split("=")[0] + "=" + cookie.split("=")[1]));

  // And a fresh request without a cookie has no session (see test "no cookie").
  const sess = await fetch(`${BASE}/api/session`);
  const body = await sess.json();
  assert.equal(body.ok, false);
});

test("assistants: unauthorized without session → 401", async () => {
  const res = await fetch(`${BASE}/api/assistants`);
  assert.equal(res.status, 401);
});

test("assistants: create + list with session", async () => {
  const email = `assist-${Date.now()}@example.test`;
  const reg = await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "password123" }),
  });
  const cookie = cookieFrom(reg);

  const bad = await fetch(`${BASE}/api/assistants`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ name: "Bad", site_url: "httpx://nope" }),
  });
  assert.equal(bad.status, 400);

  const created = await fetch(`${BASE}/api/assistants`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ name: "Bluebird Café", site_url: "https://bluebird.example.com" }),
  });
  assert.equal(created.status, 201);
  const { assistant } = await created.json();
  assert.equal(assistant.status, "pending");
  assert.ok(assistant.embed_key.length > 0);

  const list = await fetch(`${BASE}/api/assistants`, { headers: { cookie } });
  const { assistants } = await list.json();
  assert.ok(assistants.length >= 1);
  assert.ok(assistants.some((a) => a.name === "Bluebird Café"));
});

async function newOwner() {
  const reg = await fetch(`${BASE}/api/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: `owner-${Date.now()}-${Math.random()}@example.test`, password: "password123" }),
  });
  return cookieFrom(reg);
}

async function createAssistant(cookie, name, siteUrl) {
  const res = await fetch(`${BASE}/api/assistants`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ name, site_url: siteUrl }),
  });
  assert.equal(res.status, 201);
  return (await res.json()).assistant;
}

test("engine: crawl indexes the fixture site and flips status to ready", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);

  const res = await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.pages, 4, "should crawl exactly the 4 fixture pages");
  assert.ok(body.chunks >= 4, "expected at least one chunk per fixture page");

  // Assistant is now ready; sources hang together.
  const list = await fetch(`${BASE}/api/assistants`, { headers: { cookie } });
  const { assistants } = await list.json();
  const updated = assistants.find((a) => a.id === assistant.id);
  assert.equal(updated.status, "ready");
});

test("engine: ask answers from crawled content and logs the query", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);
  await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id }),
  });

  const res = await fetch(`${BASE}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id, question: "How much does Bluebird charge per month?" }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.match(body.answer, /ninety nine/i);
  assert.ok(body.sources.length >= 1);
  assert.ok(body.sources.every((s) => s.url.startsWith(SITE)));

  // A question answered from a different page travels across pages too.
  const res2 = await fetch(`${BASE}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id, question: "What time does the shop open?" }),
  });
  const body2 = await res2.json();
  assert.match(body2.answer, /seven in the morning/i);
});

test("engine: ask via embed_key works with no session (widget path)", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);
  await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id }),
  });

  const res = await fetch(`${BASE}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ embed_key: assistant.embed_key, question: "How much is it?" }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.match(body.answer, /ninety nine/i);
});

test("engine: burst asks hit the daily cap / rate limit (429)", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);
  await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id }),
  });

  let limited = 0;
  for (let i = 0; i < 25; i++) {
    const res = await fetch(`${BASE}/api/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ embed_key: assistant.embed_key, question: "How much is it?" }),
    });
    if (res.status === 429) limited++;
  }
  assert.ok(limited >= 1, "repeat visitor must eventually be throttled (got no 429)");
});

test("engine: unknowns → 404 (crawl foreign assistant, bad ids)", async () => {
  const ownerA = await newOwner();
  const assistantA = await createAssistant(ownerA, "Bluebird", SITE);
  const ownerB = await newOwner();

  const foreign = await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: ownerB },
    body: JSON.stringify({ assistantId: assistantA.id }),
  });
  assert.equal(foreign.status, 404);

  const notFound = await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: ownerB },
    body: JSON.stringify({ assistantId: "nope" }),
  });
  assert.equal(notFound.status, 404);

  const ask404 = await fetch(`${BASE}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ embed_key: "does-not-exist", question: "hi" }),
  });
  assert.equal(ask404.status, 404);
});

test("engine: ask requires a question; crawl requires auth", async () => {
  const noAuth = await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ assistantId: "x" }),
  });
  assert.equal(noAuth.status, 401);

  const missing = await fetch(`${BASE}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ embed_key: "x" }),
  });
  assert.equal(missing.status, 400);
});

test("widget: serves embed script for a valid embed_key", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);

  const res = await fetch(`${BASE}/api/widget/${assistant.embed_key}.js`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /javascript/);
  const js = await res.text();
  assert.ok(js.includes(assistant.embed_key), "embed script must carry its own key");
  assert.ok(js.includes("api/ask"), "script must talk to the ask endpoint");

  const unknown = await fetch(`${BASE}/api/widget/deadbeef.js`);
  assert.equal(unknown.status, 404);
});

test("widget: ask endpoint answers cross-origin preflight + CORS headers", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);
  await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id }),
  });

  const preflight = await fetch(`${BASE}/api/ask`, {
    method: "OPTIONS",
    headers: { origin: "https://some-visitor-site.example", "access-control-request-method": "POST" },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get("access-control-allow-origin"), "*");

  const ask = await fetch(`${BASE}/api/ask`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://some-visitor-site.example",
    },
    body: JSON.stringify({ embed_key: assistant.embed_key, question: "What time does the shop open?" }),
  });
  assert.equal(ask.headers.get("access-control-allow-origin"), "*");
  const body = await ask.json();
  assert.match(body.answer, /seven in the morning/i);
});

test("workspace: page shows index + test controls for pending assistants", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);

  const res = await fetch(`${BASE}/app/${assistant.id}`, { headers: { cookie } });
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes("Index site"), "pending assistant must offer an index button");
  assert.ok(html.includes("Test a question"), "workspace must offer a test question box");
  assert.ok(!html.includes("indexing in progress"), "no more fake 'indexing' text for pending state");

  const noAuth = await fetch(`${BASE}/app/${assistant.id}`, { redirect: "manual" });
  assert.ok([302, 307].includes(noAuth.status), "unauthenticated workspace visits must redirect to login");
});

test("widget: programmatic event hook for hosts", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);

  const res = await fetch(`${BASE}/api/widget/${assistant.embed_key}.js`);
  const js = await res.text();
  assert.ok(js.includes('addEventListener("docsai-ask"'), "widget must expose the docsai-ask hook");
  assert.ok(js.includes("ev.detail.question"), "hook must read detail.question and submit it");
});

test("demo-site: expanded storefront pages are crawlable and consistent", async () => {
  const pages = ["/demo-site", "/demo-site/menu", "/demo-site/pricing", "/demo-site/about", "/demo-site/hours", "/demo-site/faq", "/demo-site/events", "/demo-site/contact"];
  for (const p of pages) {
    const res = await fetch(`${BASE}${p}`);
    assert.equal(res.status, 200, `${p} must serve 200`);
    const html = await res.text();
    assert.ok(html.length > 1500, `${p} must carry real content (got ${html.length} chars)`);
  }
  const faq = await (await fetch(`${BASE}/demo-site/faq`)).text();
  assert.ok(faq.includes("$5.00"), "FAQ must mention concrete facts (flat white price)");
  const menu = await (await fetch(`${BASE}/demo-site/menu`)).text();
  assert.ok(menu.includes("CedarSage") === false && menu.includes("mostly-bread") === false, "facts live on the right pages");
});

test("engine: real storefront questions get grounded answers (retrieval regression)", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "CafeQA", `${BASE}/demo-site`);
  await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id }),
  });

  async function ask(question) {
    const res = await fetch(`${BASE}/api/ask`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ assistantId: assistant.id, question }),
    });
    assert.equal(res.status, 200);
    return (await res.json()).answer;
  }

  assert.match(await ask("Do you take reservations?"), /first-come|call ahead|fifteen minutes/i, "reservations");
  assert.match(await ask("Do you have free WiFi?"), /CedarSage|mostly-bread/i, "wifi");
  assert.match(await ask("Is the banana bread gluten free?"), /gluten-free|gluten free/i, "gluten");
  assert.match(await ask("What time do you close on Sunday?"), /6:00 PM/i, "sunday close");
  assert.match(await ask("How much is a flat white?"), /\$5\.00|five dollars/i, "flat white");
  assert.match(await ask("Can I book a table for a birthday?"), /birthday|private hire/i, "birthday");
  assert.match(await ask("Do you cater?"), /\$75|48 hours|2 miles/i, "catering");
});

test("auth: owners without a usable password hash get 401, not 500", async () => {
  // demo@docsai.local is created by seed-demo with a placeholder hash
  // ("seeded:no-login"); Google-only owners have NULL. Both must 401.
  await fetch(`${BASE}/api/seed-demo`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-seed-token": "test-seed-token" },
    body: JSON.stringify({ site_url: SITE }),
  });
  for (const password of ["wrong-password", "anything"]) {
    const res = await fetch(`${BASE}/api/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "demo@docsai.local", password }),
    });
    assert.equal(res.status, 401, "must reject with 401, never 500");
  }
});

test("demo: public demo page serves the widget for a known slug", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);

  const res = await fetch(`${BASE}/d/${assistant.slug}`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes(`/api/widget/${assistant.embed_key}.js`), "demo page must embed the widget script");

  const missing = await fetch(`${BASE}/d/does-not-exist`);
  assert.equal(missing.status, 404);
});

test("activity: answered counts and recent questions for the owner", async () => {
  const cookie = await newOwner();
  const assistant = await createAssistant(cookie, "Bluebird", SITE);
  await fetch(`${BASE}/api/crawl`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id }),
  });
  await fetch(`${BASE}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ assistantId: assistant.id, question: "How much does it cost?" }),
  });

  const res = await fetch(`${BASE}/api/activity?assistant_id=${assistant.id}`, { headers: { cookie } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.total >= 1);
  assert.ok(body.answered >= 1);
  assert.ok(body.unique >= 1);
  assert.ok(Array.isArray(body.recent));

  const noAuth = await fetch(`${BASE}/api/activity?assistant_id=${assistant.id}`);
  assert.equal(noAuth.status, 401);

  const other = await newOwner();
  const foreign = await fetch(`${BASE}/api/activity?assistant_id=${assistant.id}`, { headers: { cookie: other } });
  assert.equal(foreign.status, 404);
});

test("demo: seed endpoint provisions the public /d/demo (token-gated)", async () => {
  const bad = await fetch(`${BASE}/api/seed-demo`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-seed-token": "wrong" },
    body: JSON.stringify({ site_url: SITE }),
  });
  assert.equal(bad.status, 403);

  const ok = await fetch(`${BASE}/api/seed-demo`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-seed-token": "test-seed-token" },
    body: JSON.stringify({ site_url: SITE }),
  });
  assert.equal(ok.status, 200);
  const body = await ok.json();
  assert.equal(body.demo_url, "/d/demo");
  assert.ok(body.chunks >= 4);

  // Idempotent second run (same slug, no duplicate rows breaking uniqueness).
  const again = await fetch(`${BASE}/api/seed-demo`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-seed-token": "test-seed-token" },
    body: JSON.stringify({ site_url: SITE }),
  });
  assert.equal(again.status, 200);

  const demo = await fetch(`${BASE}/d/demo`);
  assert.equal(demo.status, 200);
  const html = await demo.text();
  assert.ok(html.includes("/api/widget/"), "demo page must embed the widget");
  assert.ok(html.includes("API playground"), "demo page must carry the API playground");
  assert.ok(html.includes("Try it"), "demo page must offer widget-driving sample questions");

  // Path-based crawl target (crawler must start at the path, not the root).
  const pathSeed = await fetch(`${BASE}/api/seed-demo`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-seed-token": "test-seed-token" },
    body: JSON.stringify({ site_url: `${SITE}/demo.html` }),
  });
  assert.equal(pathSeed.status, 200);
  const pathBody = await pathSeed.json();
  assert.ok(pathBody.chunks >= 1, "path crawl must index the demo.html page");

  // Answers from the demo must not echo the question back.
  const demoPage = await (await fetch(`${BASE}/d/demo`)).text();
  const key = demoPage.match(/\/api\/widget\/([0-9a-f]+)\.js/)?.[1];
  const ask = await fetch(`${BASE}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ embed_key: key, question: "How much is the cold brew?" }),
  });
  const asked = await ask.json();
  assert.match(asked.answer, /five dollars/i, "answer must carry the fact");
  assert.ok(!asked.answer.toLowerCase().includes("how much is the cold brew"), "must not echo the question");
});
