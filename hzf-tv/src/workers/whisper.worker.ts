import { pipeline, env } from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;

let transcriber: any = null;
let loadedModel = '';

self.onmessage = async (e: MessageEvent) => {
  const { type, model, audio, device } = e.data || {};
  try {
    if (type === 'transcribe') {
      if (!transcriber || loadedModel !== model) {
        const isLarge = String(model).includes('large');
        const dtype = isLarge
          ? (device === 'webgpu'
              ? { encoder_model: 'fp16', decoder_model_merged: 'q4' }
              : 'q8')
          : 'q8';
        transcriber = await pipeline('automatic-speech-recognition', model, {
          device: device === 'webgpu' ? 'webgpu' : 'wasm',
          dtype,
          progress_callback: (info: any) => self.postMessage({ type: 'progress', info }),
        });
        loadedModel = model;
      }
      self.postMessage({ type: 'status', text: 'Creating timed captions…' });
      const out = await transcriber(audio, {
        chunk_length_s: 20,
        stride_length_s: 4,
        return_timestamps: true,
      });
      self.postMessage({ type: 'result', out });
    }
  } catch (err: any) {
    self.postMessage({ type: 'error', message: err?.message || 'Model failed' });
  }
};
