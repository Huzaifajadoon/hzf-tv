export default {
  async fetch(request, env) {
    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    // Required for SharedArrayBuffer (multithreaded WASM for Demucs, UVR & Whisper)
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set("Cross-Origin-Embedder-Policy", "require-corp");
    headers.set("Cross-Origin-Resource-Policy", "cross-origin");
    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers
    });
  }
};
