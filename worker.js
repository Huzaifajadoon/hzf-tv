const ALLOWED_HOSTS = new Set([
  // Flagship & Multi-Model Routers
  "generativelanguage.googleapis.com",
  "api.openai.com",
  "api.anthropic.com",
  "openrouter.ai",
  "api.x.ai",
  "api.perplexity.ai",
  "api.cohere.ai",
  "models.github.ai",
  // Fast Free-Tier & Open-Source Inference Clouds
  "api.groq.com",
  "api.cerebras.ai",
  "api.mistral.ai",
  "api.together.xyz",
  "api.deepseek.com",
  "router.huggingface.co",
  "api.fireworks.ai",
  "api.sambanova.ai",
  "api.deepinfra.com",
  "api.siliconflow.cn",
  "api.siliconflow.com",
  "api.novita.ai",
  "integrate.api.nvidia.com",
  "dashscope-intl.aliyuncs.com",
  "api.moonshot.ai",
  "open.bigmodel.cn",
  "api.z.ai",
  "api.minimaxi.chat",
  "api.minimax.io",
  "api.lingyiwanwu.com",
  "api.ai21.com",
  "api.baichuan-ai.com",
  "api.stepfun.com",
  "api.endpoints.anyscale.com",
  "api.hyperbolic.xyz",
  "api.featherless.ai",
  "api.chutes.ai",
  "inference.baseten.co",
  "api.replicate.com"
]);

const EXACT_OWN_ORIGINS = new Set([
  "https://hzf-tv.hs19113181.workers.dev"
]);

const DEFAULT_WORKERS_MODEL = "@cf/meta/llama-4-scout-17b-16e-instruct";
const MODEL_PATTERN = /^[@a-zA-Z0-9._:/-]+$/;
const GEMINI_MODEL_PATTERN = /^[a-zA-Z0-9._-]+$/;

// Sliding-window rate limiter with optional Cloudflare Rate Limiter / KV binding
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 30;
const rateBuckets = new Map();

function checkMemoryRateLimit(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || [];
  const fresh = bucket.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (fresh.length >= RATE_MAX_REQ) {
    rateBuckets.set(ip, fresh);
    return false;
  }
  fresh.push(now);
  rateBuckets.set(ip, fresh);
  if (rateBuckets.size > 5000) {
    for (const [k, vals] of rateBuckets.entries()) {
      const keep = vals.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (!keep.length) rateBuckets.delete(k);
      else rateBuckets.set(k, keep);
    }
  }
  return true;
}

async function checkRateLimit(ip, env) {
  // Prefer global Cloudflare Rate Limiting binding if configured
  if (env?.RATE_LIMITER && typeof env.RATE_LIMITER.limit === "function") {
    try {
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      return !!success;
    } catch {
      // Fall back to in-memory limiter if binding errors
    }
  }
  // Prefer KV-backed global counter if RATE_LIMIT_KV binding is configured
  if (env?.RATE_LIMIT_KV && typeof env.RATE_LIMIT_KV.get === "function") {
    try {
      const win = Math.floor(Date.now() / RATE_WINDOW_MS);
      const kvKey = `rl:${ip}:${win}`;
      const cur = parseInt((await env.RATE_LIMIT_KV.get(kvKey)) || "0", 10);
      if (cur >= RATE_MAX_REQ) return false;
      await env.RATE_LIMIT_KV.put(kvKey, String(cur + 1), { expirationTtl: 120 });
      return true;
    } catch {
      // Fall back to in-memory limiter
    }
  }
  return checkMemoryRateLimit(ip);
}

function isPrivateOrLoopbackHost(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "::" || h.endsWith(".local")) return true;
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) || /^0\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  if (/^(fc|fd|fe80|::ffff:)/.test(h)) return true;
  if (/^(?:0x[0-9a-f]+|\d+)$/.test(h)) return true;
  return false;
}

function safeEqual(a, b) {
  const sa = String(a || ""), sb = String(b || "");
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return diff === 0;
}

function getCorsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const reqUrl = new URL(request.url);
  const envAllowed = (env?.ALLOWED_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);
  let allowOrigin = "";

  if (!origin) {
    allowOrigin = reqUrl.origin;
  } else if (origin === reqUrl.origin) {
    allowOrigin = origin;
  } else if (envAllowed.includes(origin)) {
    allowOrigin = origin;
  } else if (EXACT_OWN_ORIGINS.has(origin)) {
    allowOrigin = origin;
  } else if (origin.startsWith("capacitor://") || origin.startsWith("ionic://")) {
    // Allow Capacitor/Ionic mobile shells only (reject Origin: null to block sandboxed iframes & file:// abuse)
    allowOrigin = origin;
  } else {
    try {
      const oUrl = new URL(origin);
      const isLocal = oUrl.hostname === "localhost" || oUrl.hostname === "127.0.0.1";
      if (isLocal) allowOrigin = origin;
    } catch {
      allowOrigin = "";
    }
  }

  const headers = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Jadoon-Token",
    "Vary": "Origin"
  };
  if (allowOrigin) headers["Access-Control-Allow-Origin"] = allowOrigin;
  return headers;
}

function json(obj, status = 200, cors = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json",
      "X-Content-Type-Options": "nosniff",
      ...cors
    }
  });
}

function chatEndpoint(apiUrl) {
  let base = apiUrl.replace(/\/+$/, "");
  if (base.endsWith("/models")) base = base.slice(0, -7);
  return base.endsWith("/chat/completions") ? base : base + "/chat/completions";
}

function sanitizeModel(raw, { gemini = false } = {}) {
  const m = String(raw || "").trim();
  if (!m || m.length > 140 || m.includes("..") || m.includes("?") || m.includes("#")) return null;
  if (gemini) return GEMINI_MODEL_PATTERN.test(m) ? m : null;
  return MODEL_PATTERN.test(m) ? m : null;
}

async function chatPing(ep, key, model) {
  const hdr = { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) };
  let r = await fetch(ep, {
    method: "POST",
    headers: hdr,
    redirect: "manual",
    body: JSON.stringify({ model, messages: [{ role: "user", content: "ping" }], max_tokens: 1 })
  });
  if (r.status === 400) {
    r = await fetch(ep, {
      method: "POST",
      headers: hdr,
      redirect: "manual",
      body: JSON.stringify({ model, messages: [{ role: "user", content: "ping" }], max_completion_tokens: 1 })
    });
  }
  return r;
}

async function handleAI(request, env, cors) {
  const ip = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "local";
  if (!(await checkRateLimit(ip, env))) {
    return json({ ok: false, error: "Rate limit exceeded. Please wait a minute before trying again." }, 429, cors);
  }

  const contentLen = parseInt(request.headers.get("Content-Length") || "0", 10);
  if (contentLen > 262_144) {
    return json({ ok: false, error: "Request body too large (max 256 KB)." }, 413, cors);
  }
  let rawBody;
  try {
    rawBody = await request.text();
  } catch {
    return json({ ok: false, error: "Failed to read request body" }, 400, cors);
  }
  if (rawBody.length > 262_144) {
    return json({ ok: false, error: "Request body too large (max 256 KB)." }, 413, cors);
  }
  let b;
  try {
    b = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: "Bad JSON body" }, 400, cors);
  }

  const { mode, apiUrl, model, key, system, task, action } = b || {};

  /* ---- JADOON FREE AI: open-source models on Cloudflare Workers AI ---- */
  if (mode === "workers") {
    if (!env?.API_AUTH_TOKEN) {
      return json({ ok: false, error: "Workers AI proxy is locked. Configure API_AUTH_TOKEN secret on the Worker to enable it." }, 401, cors);
    }
    const suppliedTok = request.headers.get("X-Jadoon-Token") || "";
    if (!safeEqual(suppliedTok, env.API_AUTH_TOKEN)) {
      return json({ ok: false, error: "Unauthorized: valid X-Jadoon-Token required for Workers AI." }, 401, cors);
    }
    if (!env?.AI) {
      return json({
        ok: false,
        error: 'Workers AI not enabled yet. Add [ai] binding="AI" to wrangler.toml and redeploy.'
      }, 503, cors);
    }
    const m = sanitizeModel(model || DEFAULT_WORKERS_MODEL);
    if (!m) return json({ ok: false, error: "Invalid Workers AI model identifier." }, 400, cors);
    try {
      if (action === "verify") {
        await env.AI.run(m, { messages: [{ role: "user", content: "ping" }], max_tokens: 8 });
        return json({ ok: true, text: "ready", model: m }, 200, cors);
      }
      const out = await env.AI.run(m, {
        messages: [
          { role: "system", content: String(system || "").slice(0, 12000) },
          { role: "user", content: String(task || "").slice(0, 12000) }
        ],
        max_tokens: 1024
      });
      const text = typeof out === "string"
        ? out
        : (out?.response || out?.choices?.[0]?.message?.content || "");
      return json({ ok: true, text, model: m }, 200, cors);
    } catch (e) {
      return json({ ok: false, error: "Workers AI: " + (e?.message || "Unknown error") }, 502, cors);
    }
  }

  if (!apiUrl || (mode !== "webhook" && !key)) {
    return json({ ok: false, error: mode === "webhook" ? "Missing custom apiUrl" : "Missing apiUrl or key" }, 400, cors);
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(apiUrl);
  } catch {
    return json({ ok: false, error: "Bad apiUrl" }, 400, cors);
  }

  if (parsedUrl.protocol !== "https:") {
    return json({ ok: false, error: "Only https:// provider endpoints are allowed." }, 400, cors);
  }

  const host = parsedUrl.hostname.toLowerCase();
  if (mode === "webhook" || mode === "proxy") {
    if (isPrivateOrLoopbackHost(host)) {
      return json({ ok: false, error: "Private or loopback hosts are not allowed." }, 403, cors);
    }
    if (!env?.API_AUTH_TOKEN) {
      return json({ ok: false, error: "Custom proxy/webhook is locked. Configure API_AUTH_TOKEN secret on the Worker to enable it." }, 401, cors);
    }
    const suppliedProxyTok = request.headers.get("X-Jadoon-Token") || "";
    if (!safeEqual(suppliedProxyTok, env.API_AUTH_TOKEN)) {
      return json({ ok: false, error: "Unauthorized: valid X-Jadoon-Token required for custom proxy." }, 401, cors);
    }
  } else if (!ALLOWED_HOSTS.has(host)) {
    return json({ ok: false, error: "Provider host not allowed: " + host }, 403, cors);
  }

  const isGemini = mode === "gemini" || host === "generativelanguage.googleapis.com";
  const isAnthropic = mode === "anthropic" || host === "api.anthropic.com";
  const cleanModel = sanitizeModel(model, { gemini: isGemini });
  if (action !== "verify" && !cleanModel) {
    return json({ ok: false, error: "Invalid model identifier." }, 400, cors);
  }

  const sysText = String(system || "").slice(0, 14000);
  const taskText = String(task || "").slice(0, 14000);

  try {
    /* ---- VERIFY KEY ---- */
    if (action === "verify") {
      let res;
      if (isGemini) {
        res = await fetch(parsedUrl.toString(), {
          headers: { "x-goog-api-key": String(key) },
          redirect: "manual"
        });
      } else if (isAnthropic) {
        res = await fetch("https://api.anthropic.com/v1/models", {
          headers: {
            "x-api-key": String(key),
            "anthropic-version": "2023-06-01"
          }
        });
      } else {
        const hdr = key ? { Authorization: `Bearer ${key}` } : {};
        res = await fetch(parsedUrl.toString(), { headers: hdr, redirect: "manual" });
        if (!res.ok && (res.status === 404 || res.status === 405) && cleanModel) {
          res = await chatPing(chatEndpoint(parsedUrl.toString()), String(key || ""), cleanModel);
        }
      }
      return json({ ok: res.ok, status: res.status }, 200, cors);
    }

    /* ---- RUN AGENT ---- */
    let text = "";
    if (isGemini) {
      const base = (parsedUrl.origin + parsedUrl.pathname).replace(/\/+$/, "");
      const gemUrl = `${base}/${encodeURIComponent(cleanModel)}:generateContent`;
      const r = await fetch(gemUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": String(key)
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: sysText + "\n\nTask: " + taskText }] }]
        })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return json({ ok: false, error: j?.error?.message || ("HTTP " + r.status) }, r.status, cors);
      text = j?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    } else if (isAnthropic) {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": String(key),
          "anthropic-version": "2023-06-01"
        },
        body: JSON.stringify({
          model: cleanModel,
          max_tokens: 2048,
          system: sysText,
          messages: [{ role: "user", content: taskText }]
        })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return json({ ok: false, error: j?.error?.message || ("HTTP " + r.status) }, r.status, cors);
      text = j?.content?.[0]?.text || "";
    } else {
      const hdr = { "Content-Type": "application/json" };
      if (key) hdr.Authorization = `Bearer ${key}`;
      const r = await fetch(chatEndpoint(parsedUrl.toString()), {
        method: "POST",
        headers: hdr,
        redirect: "manual",
        body: JSON.stringify({
          model: cleanModel,
          messages: [
            { role: "system", content: sysText },
            { role: "user", content: taskText }
          ]
        })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return json({ ok: false, error: j?.error?.message || ("HTTP " + r.status) }, r.status, cors);
      text = j?.choices?.[0]?.message?.content || j?.response || "";
    }

    return json({ ok: true, text }, 200, cors);
  } catch (e) {
    return json({ ok: false, error: "Proxy fetch failed: " + (e?.message || "Unknown error") }, 502, cors);
  }
}

const SECURITY_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "Cross-Origin-Embedder-Policy": "credentialless",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), geolocation=(), payment=(), microphone=(self)",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://accounts.google.com https://apis.google.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: data:",
    "connect-src 'self' https: http://localhost:* http://127.0.0.1:*",
    "worker-src 'self' blob:",
    "frame-src 'self' https://accounts.google.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join("; ")
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/ai") {
      const cors = getCorsHeaders(request, env);
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: cors });
      }
      if (request.method === "POST") {
        return handleAI(request, env, cors);
      }
      return json({ ok: false, error: "POST only" }, 405, cors);
    }

    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      headers.set(k, v);
    }
    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers
    });
  }
};
