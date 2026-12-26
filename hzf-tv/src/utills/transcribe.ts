export interface CaptionChunk { start: number; end: number; text: string; }

export function detectDevice(): 'webgpu' | 'wasm' {
  return typeof navigator !== 'undefined' && 'gpu' in navigator ? 'webgpu' : 'wasm';
}

export async function decodeTo16kMono(url: string): Promise<Float32Array> {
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

export function transcribeAudio(
  mediaUrl: string,
  model: string,
  onProgress: (pct: number, label: string) => void,
): Promise<CaptionChunk[]> {
  return new Promise(async (resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('../workers/whisper.worker.ts', import.meta.url), { type: 'module' });
    } catch (e) { reject(e); return; }

    worker.onmessage = (e) => {
      const d = e.data;
      if (d.type === 'progress' && d.info?.status === 'progress' && typeof d.info.progress === 'number') {
        onProgress(Math.round(d.info.progress), `One-time download… ${Math.round(d.info.progress)}% (saved for next time)`);
      } else if (d.type === 'status') {
        onProgress(99, d.text);
      } else if (d.type === 'result') {
        const chunks: CaptionChunk[] = [];
        const raw = Array.isArray(d.out?.chunks) ? d.out.chunks : [];
        for (const ch of raw) {
          const text = String(ch?.text || '').trim();
          if (!text) continue;
          const start = Number(ch?.timestamp?.[0] ?? 0);
          const endRaw = ch?.timestamp?.[1];
          const end = typeof endRaw === 'number' && endRaw > start ? endRaw : start + 2.5;
          chunks.push({ start, end, text });
        }
        if (chunks.length === 0 && d.out?.text) {
          chunks.push({ start: 0, end: 3, text: String(d.out.text).trim() });
        }
        worker.terminate();
        resolve(chunks);
      } else if (d.type === 'error') {
        worker.terminate();
        reject(new Error(d.message));
      }
    };
    worker.onerror = (e) => { worker.terminate(); reject(new Error(e.message || 'Worker crashed')); };

    try {
      onProgress(2, 'Reading audio waveform…');
      const pcm = await decodeTo16kMono(mediaUrl);
      const device = detectDevice();
      worker.postMessage({ type: 'transcribe', model, audio: pcm, device }, [pcm.buffer]);
    } catch (e) { worker.terminate(); reject(e); }
  });
}
