/**
 * Jadoon Agency Studio — 100% Free Open-Source In-Browser AI Bridge
 * Place this file at: public/ai-models.js
 * Runs locally on the user's device (WebGPU / WASM) with $0 server fees.
 * Optional paid/free external BYO AI agent providers remain strictly decoupled.
 */

const MODEL_IDS = {
  whisper_tiny: "Xenova/whisper-tiny.en",
  whisper_base: "Xenova/whisper-base",
  whisper_small: "Xenova/whisper-small",
  whisper_turbo: "onnx-community/whisper-large-v3-turbo"
};

/**
 * Helper: encode Float32 PCM samples (stereo or mono) to a playable WAV Blob URL.
 */
function encodeWavBlobUrl(channels, sampleRate = 44100) {
  const numChannels = channels.length;
  const length = channels[0].length;
  const buffer = new ArrayBuffer(44 + length * numChannels * 2);
  const view = new DataView(buffer);
  const writeStr = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + length * numChannels * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, length * numChannels * 2, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch][i] || 0));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

/**
 * Decode any video/audio Blob or URL to stereo/mono Float32Array channels.
 */
async function decodeAudioBuffer(mediaUrl, targetRate = 44100) {
  const resp = await fetch(mediaUrl);
  const arrayBuffer = await resp.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: targetRate });
  try {
    return await audioCtx.decodeAudioData(arrayBuffer);
  } finally {
    await audioCtx.close().catch(() => {});
  }
}

/**
 * Separate Vocals / BGM / Stems completely in-browser using ONNX Runtime Web.
 * Supported modelId: "quick_eq" | "uvr_kara2" | "uvr_vocft" | "demucs_ht"
 */
export async function runAudioSeparation(mediaUrl, modelId = "uvr_kara2", onProgress = () => {}) {
  if (modelId === "quick_eq") {
    return {
      mode: "quick_eq",
      vocalsUrl: mediaUrl,
      bgmUrl: mediaUrl,
      note: "Real-time Web Audio mid/side EQ filter applied."
    };
  }

  if (modelId === "demucs_ht") {
    const ort = await import("https://cdn.jsdelivr.net/npm/onnxruntime-web@1.29.0/+esm");
    const { DemucsProcessor, CONSTANTS } = await import("https://cdn.jsdelivr.net/npm/demucs-web@1.0.0/+esm");
    const processor = new DemucsProcessor({
      ort,
      sessionOptions: {
        enableCpuMemArena: false,
        enableMemPattern: false
      },
      onProgress: (p) => onProgress({ stage: "demucs", progress: p })
    });
    onProgress({ stage: "download", progress: 0 });
    await processor.loadModel(CONSTANTS.DEFAULT_MODEL_URL);

    onProgress({ stage: "decode", progress: 0.25 });
    const decoded = await decodeAudioBuffer(mediaUrl, 44100);
    const left = decoded.getChannelData(0);
    const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : left;

    onProgress({ stage: "separate", progress: 0.5 });
    const result = await processor.separate(left, right);
    // demucs-web returns { drums, bass, other, vocals } or array of stems depending on build
    const vocalsStem = result.vocals || (Array.isArray(result) ? result[3] : null);
    const drumsStem = result.drums || (Array.isArray(result) ? result[0] : null);
    const bassStem = result.bass || (Array.isArray(result) ? result[1] : null);
    const otherStem = result.other || (Array.isArray(result) ? result[2] : null);

    let vocalsUrl = mediaUrl;
    let bgmUrl = mediaUrl;
    if (vocalsStem && vocalsStem.left) {
      vocalsUrl = encodeWavBlobUrl([vocalsStem.left, vocalsStem.right || vocalsStem.left], decoded.sampleRate);
    }
    if (drumsStem?.left && bassStem?.left && otherStem?.left) {
      const len = Math.min(drumsStem.left.length, bassStem.left.length, otherStem.left.length);
      const mixL = new Float32Array(len);
      const mixR = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        mixL[i] = Math.max(-1, Math.min(1, drumsStem.left[i] + bassStem.left[i] + otherStem.left[i]));
        mixR[i] = Math.max(-1, Math.min(1, (drumsStem.right?.[i] ?? drumsStem.left[i]) + (bassStem.right?.[i] ?? bassStem.left[i]) + (otherStem.right?.[i] ?? otherStem.left[i])));
      }
      bgmUrl = encodeWavBlobUrl([mixL, mixR], decoded.sampleRate);
    }
    onProgress({ stage: "done", progress: 1 });
    return { mode: "demucs_ht", vocalsUrl, bgmUrl, rawStems: result, tracks: CONSTANTS.TRACKS };
  }

  const { createSeparator } = await import("https://cdn.jsdelivr.net/npm/web-audio-separation@1.0.0/+esm");
  const registeredName = modelId === "uvr_vocft" ? "UVR-MDX-NET-Voc_FT" : "UVR_MDXNET_KARA_2";
  const separator = createSeparator(registeredName, {
    common: { logLevel: "info" },
    mdx: {
      segmentSize: 256,
      overlap: 0.25,
      batchSize: 1,
      hopLength: 1024,
      executionProviders: ["webgpu", "wasm"]
    }
  });
  onProgress({ stage: "download", progress: 0 });
  await separator.loadModel();
  onProgress({ stage: "separate", progress: 0.5 });
  const stemUrls = await separator.separate(mediaUrl);
  onProgress({ stage: "done", progress: 1 });
  return {
    mode: modelId,
    stemUrls,
    vocalsUrl: stemUrls[0] || mediaUrl,
    bgmUrl: stemUrls[1] || mediaUrl
  };
}

/**
 * Decode any video/audio Blob or URL to 16 kHz mono Float32Array required by Whisper.
 */
export async function decodeAudioTo16kMono(mediaUrl) {
  const decoded = await decodeAudioBuffer(mediaUrl, 16000);
  return new Float32Array(decoded.getChannelData(0));
}

/**
 * Generate timed Whisper captions in-browser via Transformers.js (WebGPU or WASM).
 * Supported tier: "whisper_tiny" | "whisper_base" | "whisper_small" | "whisper_turbo"
 */
export async function generateWhisperCaptions(mediaUrl, tier = "whisper_base", onProgress = () => {}) {
  const { pipeline } = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2");
  const modelName = MODEL_IDS[tier] || MODEL_IDS.whisper_base;
  const hasWebGPU = Boolean(navigator.gpu && (await navigator.gpu.requestAdapter().catch(() => null)));

  onProgress({ stage: "load_model", modelName, device: hasWebGPU ? "webgpu" : "wasm" });
  const transcriber = await pipeline("automatic-speech-recognition", modelName, {
    device: hasWebGPU ? "webgpu" : "wasm",
    progress_callback: (info) => onProgress({ stage: "download", info })
  });

  const audio16k = await decodeAudioTo16kMono(mediaUrl);
  onProgress({ stage: "transcribe" });
  const output = await transcriber(audio16k, { return_timestamps: true });
  return output.chunks || [];
}

/**
 * Remove image background completely free in-browser using @imgly/background-removal,
 * OR optionally use the user's own remove.bg API key when provided.
 */
export async function removeBackgroundFree(imageBlobOrUrl, onProgress = () => {}, removeBgApiKey = "") {
  if (removeBgApiKey && removeBgApiKey.trim()) {
    onProgress({ stage: "remove.bg API", current: 0, total: 1 });
    const srcResp = await fetch(imageBlobOrUrl);
    const srcBlob = await srcResp.blob();
    const form = new FormData();
    form.append("image_file", srcBlob, "frame.png");
    form.append("size", "auto");
    const res = await fetch("https://api.remove.bg/v1.0/removebg", {
      method: "POST",
      headers: { "X-Api-Key": removeBgApiKey.trim() },
      body: form
    });
    if (!res.ok) throw new Error(`remove.bg HTTP ${res.status}`);
    const outBlob = await res.blob();
    onProgress({ stage: "done", current: 1, total: 1 });
    return URL.createObjectURL(outBlob);
  }

  const { removeBackground } = await import("https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm");
  const resultBlob = await removeBackground(imageBlobOrUrl, {
    progress: (key, current, total) => onProgress({ stage: key, current, total })
  });
  return URL.createObjectURL(resultBlob);
}

/**
 * Decoupled Pro AI Agent connector supporting:
 * gemini | groq | openrouter | openai | deepseek | claude | ollama | webhook
 */
export async function callExternalProAgent(provider, endpointUrl, apiKey, timelineState, userPrompt) {
  const sysPrompt =
    "You are Jadoon Agency video editor AI. Return ONLY a comma-separated list of executable editor commands " +
    "(examples: split at 3s, trim left, trim right, add title HOOK, add caption Hello, add circle, add arrow, " +
    "add box, aspect 9:16, aspect 16:9, aspect 1:1, aspect 4:5, remove bgm, keep bgm, mute bgm, fps 60, fps 24, " +
    "undo, redo, delete, export). No prose, no markdown.";
  const userContent = `Timeline state: ${JSON.stringify(timelineState)}\nInstruction: ${userPrompt}`;

  if (provider === "webhook") {
    const res = await fetch(endpointUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({ prompt: userPrompt, state: timelineState })
    });
    if (!res.ok) throw new Error(`Webhook HTTP ${res.status}`);
    return res.json();
  }

  if (provider === "gemini") {
    const url = endpointUrl.includes("?key=") ? endpointUrl : `${endpointUrl}?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `${sysPrompt}\n\n${userContent}` }] }]
      })
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return { commands: text.trim(), raw: data };
  }

  if (provider === "claude") {
    const res = await fetch(endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({
        model: "claude-3-5-sonnet-latest",
        max_tokens: 300,
        system: sysPrompt,
        messages: [{ role: "user", content: userContent }]
      })
    });
    if (!res.ok) throw new Error(`Claude HTTP ${res.status}`);
    const data = await res.json();
    const text = data?.content?.[0]?.text || "";
    return { commands: text.trim(), raw: data };
  }

  if (provider === "ollama") {
    const res = await fetch(endpointUrl || "http://localhost:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "llama3.2", prompt: `${sysPrompt}\n\n${userContent}`, stream: false })
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
    const data = await res.json();
    return { commands: (data?.response || "").trim(), raw: data };
  }

  // OpenAI-compatible: groq, openrouter, openai, deepseek
  const modelMap = {
    groq: "llama-3.3-70b-versatile",
    openrouter: "meta-llama/llama-3.3-70b-instruct:free",
    openai: "gpt-4o-mini",
    deepseek: "deepseek-chat"
  };
  const res = await fetch(endpointUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: modelMap[provider] || "gpt-4o-mini",
      messages: [
        { role: "system", content: sysPrompt },
        { role: "user", content: userContent }
      ],
      temperature: 0.2
    })
  });
  if (!res.ok) throw new Error(`${provider} HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || "";
  return { commands: text.trim(), raw: data };
}
