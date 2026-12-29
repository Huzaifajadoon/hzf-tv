const ALLOWED_HOSTS = [
  "generativelanguage.googleapis.com",
  "api.openai.com",
  "api.anthropic.com",
  "openrouter.ai",
  "api.groq.com",
  "api.mistral.ai",
  "api.together.xyz",
  "api.deepseek.com",
  "api.perplexity.ai",
  "api.cohere.com",
  "api.x.ai",
  "api.cerebras.ai",
  "router.huggingface.co",
  "models.github.ai"
];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", ...CORS }
  });
}

function chatEndpoint(apiUrl) {
  let base = apiUrl.replace(/\/+$/, "");
  if (base.endsWith("/models")) base = base.slice(0, -7);
  return base.endsWith("/chat/completions") ? base : base + "/chat/completions";
}

async function chatPing(ep, key, model) {
  const hdr = { "Content-Type": "application/json", Authorization: `Bearer ${key}` };
  let r = await fetch(ep, { method: "POST", headers: hdr, body: JSON.stringify({ model, messages: [{ role: "user", content: "ping" }], max_tokens: 1 }) });
  if (r.status === 400) {
    r = await fetch(ep, { method: "POST", headers: hdr, body: JSON.stringify({ model, messages: [{ role: "user", content: "ping" }], max_completion_tokens: 1 }) });
  }
  return r;
}

async function handleAI(request, env) {
  let b;
  try { b = await request.json(); } catch { return json({ ok: false, error: "Bad JSON body" }, 400); }
  const { mode, apiUrl, model, key, system, task, action } = b;

  /* ---- JADOON FREE AI: open-source models on your own Cloudflare, no key ---- */
  if (mode === "workers") {
    if (!env.AI) return json({ ok: false, error: 'Workers AI not enabled yet. Add [ai] binding="AI" to wrangler.toml and redeploy — OR Cloudflare dashboard → your Worker → Settings → Bindings → Add → Workers AI → name it AI → Deploy.' });
    const m = model || "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
    try {
      if (action === "verify") {
        await env.AI.run(m, { messages: [{ role: "user", content: "ping" }], max_tokens: 8 });
        return json({ ok: true, text: "ready" });
      }
      const out = await env.AI.run(m, {
        messages: [{ role: "system", content: system || "" }, { role: "user", content: task || "" }],
        max_tokens: 1024
      });
      const text = (typeof out === "string") ? out : (out?.response || out?.choices?.[0]?.message?.content || "");
      return json({ ok: true, text });
    } catch (e) { return json({ ok: false, error: "Workers AI: " + e.message }); }
  }

  if (!apiUrl || !key) return json({ ok: false, error: "Missing apiUrl or key" }, 400);
  let host;
  try { host = new URL(apiUrl).hostname; } catch { return json({ ok: false, error: "Bad apiUrl" }, 400); }
  if (!ALLOWED_HOSTS.includes(host)) return json({ ok: false, error: "Provider host not allowed: " + host }, 403);

  const isGemini = mode === "gemini" || host === "generativelanguage.googleapis.com";
  const isAnthropic = mode === "anthropic" || host === "api.anthropic.com";

  try {
    /* ---- VERIFY KEY ---- */
    if (action === "verify") {
      let res;
      if (isGemini) res = await fetch(`${apiUrl}?key=${encodeURIComponent(key)}`);
      else if (isAnthropic) res = await fetch("https://api.anthropic.com/v1/models", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } });
      else {
        res = await fetch(apiUrl, { headers: { Authorization: `Bearer ${key}` } });
        if (!res.ok && (res.status === 404 || res.status === 405)) res = await chatPing(chatEndpoint(apiUrl), key, model);
      }
      return json({ ok: res.ok, status: res.status });
    }

    /* ---- RUN AGENT ---- */
    let text = "";
    if (isGemini) {
      const r = await fetch(`${apiUrl}/${model}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: system + "\n\nTask: " + task }] }] })
      });
      const j = await r.json();
      if (!r.ok) return json({ ok: false, error: j?.error?.message || ("HTTP " + r.status) });
      text = j?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    } else if (isAnthropic) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: 2048, system, messages: [{ role: "user", content: task }] })
      });
      const j = await r.json();
      if (!r.ok) return json({ ok: false, error: j?.error?.message || ("HTTP " + r.status) });
      text = j?.content?.[0]?.text || "";
    } else {
      const r = await fetch(chatEndpoint(apiUrl), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: task }] })
      });
      const j = await r.json();
      if (!r.ok) return json({ ok: false, error: j?.error?.message || ("HTTP " + r.status) });
      text = j?.choices?.[0]?.message?.content || "";
    }
    return json({ ok: true, text });
  } catch (e) {
    return json({ ok: false, error: "Proxy fetch failed: " + e.message }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/ai") {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
      if (request.method === "POST") return handleAI(request, env);
      return json({ ok: false, error: "POST only" }, 405);
    }
    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Embedder-Policy", "credentialless");
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  }
};
