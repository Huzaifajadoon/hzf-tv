export interface CaptionChunk { start: number; end: number; text: string; }

async function decodeTo16kMono(url: string): Promise<Float32Array> {
  const res = await fetch(url);
  const arr = await res.arrayBuffer();
  const AC = window.AudioContext || (window as any).webkitAudioContext;
  const ctx = new AC();
  const decoded = await ctx.decodeAudioData(arr);
  const rate = 16000;
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();
  await ctx.close().catch(() => {});
  return rendered.getChannelData(0);
}

export async function transcribeAudio(
  mediaUrl: string,
  model: string,
  onProgress: (pct: number, label: string) => void,
): Promise<CaptionChunk[]> {
  onProgress(2, 'Loading speech engine…');
  const dynamicImport = (u: string) => new Function('u', 'return import(u)')(u);
  const mod: any = await dynamicImport('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3');
  const isLarge = model.includes('large');
  const hasWebGPU = typeof navigator !== 'undefined' && 'gpu' in navigator;
  const transcriber = await mod.pipeline('automatic-speech-recognition', model, {
    device: hasWebGPU ? 'webgpu' : 'wasm',
    dtype: isLarge ? (hasWebGPU ? { encoder_model: 'fp16', decoder_model_merged: 'q4' } : 'q8') : 'q8',
    progress_callback: (info: any) => {
      if (info?.status === 'progress' && typeof info.progress === 'number') {
        onProgress(Math.round(info.progress), `One-time download… ${Math.round(info.progress)}% (saved for next time)`);
      }
    },
  });
  onProgress(50, 'Reading audio waveform…');
  const pcm = await decodeTo16kMono(mediaUrl);
  onProgress(70, 'Creating timed captions…');
  const out: any = await transcriber(pcm, { chunk_length_s: 20, stride_length_s: 4, return_timestamps: true });
  const chunks: CaptionChunk[] = [];
  const raw = Array.isArray(out?.chunks) ? out.chunks : [];
  for (const ch of raw) {
    const text = String(ch?.text || '').trim();
    if (!text) continue;
    const start = Number(ch?.timestamp?.[0] ?? 0);
    const e = ch?.timestamp?.[1];
    const end = typeof e === 'number' && e > start ? e : start + 2.5;
    chunks.push({ start, end, text });
  }
  if (!chunks.length && out?.text) chunks.push({ start: 0, end: 3, text: String(out.text).trim() });
  onProgress(100, 'Done');
  return chunks;
}
