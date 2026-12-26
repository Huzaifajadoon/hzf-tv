/**
 * Client-side AI Background Removal using open-source @imgly/background-removal
 * (ONNX / WebGPU / WASM — runs 100% locally in the browser, zero server uploads).
 *
 * FIX: Previously used `import(/* @vite-ignore *\/ moduleName)` which prevented Vite
 * from bundling the package, causing a runtime module specifier crash in production.
 * Using a direct static dynamic import lets Vite bundle & chunk it properly.
 */

import type { Config } from '@imgly/background-removal';

export async function removeImageBackground(
  imageUrl: string,
  onProgress?: (pct: number, label: string) => void
): Promise<{ blob: Blob; objectUrl: string }> {
  onProgress?.(4, 'Loading AI engine...');

  const mod = await import('@imgly/background-removal');
  const removeBackground = mod.removeBackground ?? mod.default;

  if (typeof removeBackground !== 'function') {
    throw new Error('Background removal engine failed to initialize.');
  }

  const baseConfig: Config = {
    model: 'isnet_quint8',
    output: { format: 'image/png', quality: 0.92 },
    progress: (key, current, total) => {
      if (total > 0) {
        const pct = Math.min(98, Math.max(8, Math.round((current / total) * 100)));
        const nice = key.includes('fetch') ? 'Downloading AI model' : 'Removing background';
        onProgress?.(pct, `${nice} ${pct}%`);
      }
    },
  };

  let blob: Blob;
  try {
    blob = await removeBackground(imageUrl, baseConfig);
  } catch {
    // Fallback to single-threaded CPU mode for mobile browsers without WebGPU / full SharedArrayBuffer
    onProgress?.(12, 'Switching to compatibility mode...');
    blob = await removeBackground(imageUrl, {
      ...baseConfig,
      device: 'cpu',
      model: 'isnet_quint8',
    });
  }

  onProgress?.(100, 'Done!');
  return { blob, objectUrl: URL.createObjectURL(blob) };
}

export async function extractVideoFrameBlob(videoUrl: string, timeSec = 0.2): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    // Only set crossOrigin for non-blob remote URLs
    if (!videoUrl.startsWith('blob:') && !videoUrl.startsWith('data:')) {
      video.crossOrigin = 'anonymous';
    }
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    let settled = false;
    const finish = (err?: Error, blob?: Blob) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.pause();
      video.removeAttribute('src');
      video.load();
      if (err) reject(err);
      else if (blob) resolve(blob);
      else reject(new Error('Frame export failed'));
    };

    const timer = window.setTimeout(() => finish(new Error('Video frame timeout')), 10000);
    video.onerror = () => finish(new Error('Could not read video frame'));
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
      video.currentTime = Math.min(Math.max(0.05, timeSec), Math.max(0.05, dur - 0.05));
    };
    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 720;
        canvas.height = video.videoHeight || 1280;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => finish(undefined, blob ?? undefined),
          'image/png',
          0.95
        );
      } catch (e) {
        finish(e instanceof Error ? e : new Error('Could not capture frame'));
      }
    };
    video.src = videoUrl;
  });
}
