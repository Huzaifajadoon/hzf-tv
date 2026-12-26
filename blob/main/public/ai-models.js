/**
 * Jadoon Agency Studio — 100% Free Open-Source In-Browser AI Bridge
 * Runs locally on the user's device (WebGPU / WASM) with $0 server fees.
 * Optional paid external BYO agent webhooks remain strictly decoupled.
 */

const MODEL_IDS = {
  whisper_tiny: "Xenova/whisper-tiny.en",
  whisper_base: "Xenova/whisper-base",
  whisper_small: "Xenova/whisper-small",
  whisper_turbo: "onnx-community/whisper-large-v3-turbo"
};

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
    return { mode: "demucs_ht", processor, tracks: CONSTANTS.TRACKS };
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
  const resp = await fetch(mediaUrl);
  const arrayBuffer = await resp.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
  const decoded = await audioCtx.decodeAudioData(arrayBuffer);
  const mono = decoded.getChannelData(0);
  return new Float32Array(mono);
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
 * Remove image background completely free in-browser using @imgly/background-removal.
 */
export async function removeBackgroundFree(imageBlobOrUrl, onProgress = () => {}) {
  const { removeBackground } = await import("https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.5/+esm");
  const resultBlob = await removeBackground(imageBlobOrUrl, {
    progress: (key, current, total) => onProgress({ stage: key, current, total })
  });
  return URL.createObjectURL(resultBlob);
}

/**
 * Optional decoupled Pro Agent bridge (only used if a user connects their own paid agent endpoint).
 */
export async function callExternalProAgent(endpointUrl, timelineState, userPrompt) {
  const res = await fetch(endpointUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: userPrompt, state: timelineState })
  });
  if (!res.ok) throw new Error(`Agent HTTP ${res.status}`);
  return res.json();
}
