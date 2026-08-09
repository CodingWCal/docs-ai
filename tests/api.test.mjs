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
import { join } from "node:path";

const PORT = 3017;
const BASE = `http://127.0.0.1:${PORT}`;

let server;

function spinUpServer() {
  const root = join(import.meta.dirname, "..");
  server = spawn(
    process.execPath,
    [join(root, "node_modules", "next", "dist", "bin", "next"), "dev", "--port", String(PORT)],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env },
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
  spinUpServer();
  await waitForReady();
});

after(() => {
  server?.kill();
  // npx leaves the child next process behind on Windows; kill by port owner
  try {
    execSync(
      `powershell -Command "Get-NetTCPConnection -LocalPort ${PORT} -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"`,
    );
  } catch {
    /* port already free */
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