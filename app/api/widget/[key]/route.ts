import { NextResponse, type NextRequest } from "next/server";
import { one } from "@/lib/db";
import { corsHeaders, handleOptions } from "@/lib/cors";
import { emitEvent } from "@/lib/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/widget/<embed_key>.js — public embed script.
 * Key baked in; API base derived from its own script src so customers can
 * host the snippet anywhere and it keeps working.
 */
const WIDGET_JS = `(function () {
  var KEY = "__KEY__";
  var BASE = "__BASE__";
  if (window.__docsaiWidget) return;
  window.__docsaiWidget = true;

  var ACCENT = "#ff7a3d";
  var SURFACE = "#faf6ef";
  var INK = "#20242c";

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) {
      for (var k in attrs) n.setAttribute(k, attrs[k]);
    }
    if (text != null) n.textContent = text;
    return n;
  }

  var style = el("style");
  style.textContent = [
    ".ds-chat{all:initial;font-family:ui-sans-serif,system-ui,sans-serif;font-size:14px;line-height:1.5;color:" + INK + ";background:" + SURFACE + ";border:1px solid rgba(32,36,44,.12);border-radius:14px;box-shadow:0 12px 40px rgba(32,36,44,.22);width:330px;max-width:calc(100vw - 32px);position:fixed;bottom:88px;right:20px;z-index:2147483000;overflow:hidden;display:none;flex-direction:column}",
    ".ds-head{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;background:" + INK + ";color:#fff;font-weight:600}",
    ".ds-head button{background:transparent;border:0;color:#fff;font-size:18px;cursor:pointer;padding:0 4px}",
    "#ds-chat-open{position:fixed;bottom:16px;right:16px;z-index:2147482999;background:" + ACCENT + ";color:#fff;border:0;border-radius:999px;padding:12px 18px;font-family:ui-sans-serif,system-ui;font-size:14px;font-weight:600;cursor:pointer;box-shadow:0 8px 24px rgba(32,36,44,.28)}",
    ".ds-body{display:flex;flex-direction:column;gap:8px;padding:12px;height:280px;overflow-y:auto;background:#fff}",
    ".ds-msg{padding:8px 10px;border-radius:10px;max-width:85%;white-space:pre-wrap}",
    ".ds-msg.user{align-self:flex-end;background:" + ACCENT + ";color:#fff}",
    ".ds-msg.bot{align-self:flex-start;background:#f2efe8;color:" + INK + "}",
    ".ds-msg.sources{font-size:12px;color:#6b7280;background:transparent;padding:0}",
    ".ds-msg.sources a{color:" + ACCENT + ";text-decoration:underline;margin-right:8px}",
    ".ds-form{display:flex;gap:6px;border-top:1px solid rgba(32,36,44,.1);padding:10px}",
    ".ds-form input{flex:1;border:1px solid rgba(32,36,44,.18);border-radius:999px;padding:8px 12px;font-size:14px;outline:none;font-family:inherit}",
    ".ds-form button{background:" + ACCENT + ";color:#fff;border:0;border-radius:999px;padding:8px 14px;font-weight:600;cursor:pointer;font-family:inherit;transition:transform 160ms ease-out}",
    ".ds-form button:active,#ds-chat-open:active{transform:scale(0.97)}",
    "@media (prefers-reduced-motion: reduce){.ds-form button,#ds-chat-open{transition-duration:0.01ms}}"
  ].join(" ");
  (document.head || document.documentElement).appendChild(style);

  var openBtn = el("button", { id: "ds-chat-open", type: "button", "aria-label": "Open chat" }, "Ask us");
  document.body.appendChild(openBtn);

  var chat = el("div", { class: "ds-chat", role: "dialog", "aria-label": "Site assistant" });
  chat.innerHTML =
    '<div class="ds-head"><span>Ask us</span><button type="button" aria-label="Close chat">&times;</button></div>' +
    '<div class="ds-body"></div>' +
    '<form class="ds-form"><input type="text" placeholder="Type a question..." aria-label="Question"><button type="submit">Send</button></form>';
  document.body.appendChild(chat);

  var body = chat.querySelector(".ds-body");
  var form = chat.querySelector(".ds-form");
  var input = chat.querySelector("input");
  var btn = form.querySelector("button");

  function addMsg(text, cls) {
    var m = el("div", { class: "ds-msg " + cls }, text);
    body.appendChild(m);
    body.scrollTop = body.scrollHeight;
    return m;
  }

  addMsg("Hi! Ask me anything about this site - pricing, hours, policies and more.", "bot");

  function submit() {
    var q = input.value.trim();
    if (!q) return;
    input.value = "";
    addMsg(q, "user");
    var wait = addMsg("...", "bot");
    btn.disabled = true;
    fetch(BASE + "/api/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ embed_key: KEY, question: q })
    })
      .then(function (r) {
        if (!r.ok) throw new Error("bad status " + r.status);
        return r.json();
      })
      .then(function (data) {
        wait.remove();
        addMsg(data.answer, "bot");
        if (data.sources && data.sources.length) {
          var wrap = el("div", { class: "ds-msg sources" }, "Sources: ");
          data.sources.forEach(function (s) {
            var a = el("a", { href: s.url, target: "_blank", rel: "noopener nofollow" }, new URL(s.url).hostname);
            wrap.appendChild(a);
          });
          body.appendChild(wrap);
          body.scrollTop = body.scrollHeight;
        }
        btn.disabled = false;
        input.focus();
      })
      .catch(function () {
        wait.remove();
        addMsg("Sorry, I could not reach the assistant right now. Try again in a moment.", "bot");
        btn.disabled = false;
        input.focus();
      });
  }

  function openChat() {
    chat.style.display = "flex";
    openBtn.style.display = "none";
    input.focus();
  }

  form.addEventListener("submit", function (e) { e.preventDefault(); submit(); });
  openBtn.addEventListener("click", openChat);
  chat.querySelector(".ds-head button").addEventListener("click", function () {
    chat.style.display = "none";
    openBtn.style.display = "block";
  });
  window.addEventListener("docsai-ask", function (ev) {
    var q = ev && ev.detail && typeof ev.detail.question === "string" ? ev.detail.question.trim() : "";
    if (!q) return;
    openChat();
    input.value = q;
    submit();
  });
})();`;

export async function GET(req: NextRequest, ctx: { params: Promise<{ key: string }> }) {
  const opts = handleOptions(req);
  if (opts) return opts;

  const { key: rawKey } = await ctx.params;
  const key = rawKey.replace(/\.js$/i, "");
  if (!/^[0-9a-f]{16,64}$/i.test(key)) {
    return NextResponse.json({ error: "not found" }, { status: 404, headers: corsHeaders() });
  }

  const assistant = await one<{ id: string }>(
    "SELECT id FROM assistants WHERE embed_key = ?",
    [key],
  );
  if (!assistant) {
    return NextResponse.json({ error: "not found" }, { status: 404, headers: corsHeaders() });
  }

  void emitEvent({
    event_name: "widget_loaded",
    user_id: `embed:${key}`,
    properties: { assistant_id: assistant.id },
  });

  const base = new URL(req.url).origin;
  const js = WIDGET_JS.replace("__KEY__", key).replace("__BASE__", base);

  return new NextResponse(js, {
    status: 200,
    headers: {
      "content-type": "application/javascript; charset=utf-8",
      "cache-control": "public, max-age=3600",
      ...corsHeaders(),
    },
  });
}