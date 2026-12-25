/**
 * Client-side AI Background Removal using open-source @imgly/background-removal
 * (ONNX / WebGPU / WASM — runs 100% locally in the browser, zero server uploads).
 */

type RemoveBgFn = (
  image: Blob | string | ImageData,
  config?: {
    model?: 'isnet_quint8' | 'isnet_fp16' | 'isnet';
    output?: { format?: 'image/png' | 'image/webp'; quality?: number };
    progress?: (key: string, current: number, total: number) => void;
  }
) => Promise<Blob>;

let cachedFn: RemoveBgFn | null = null;

async function loadRemoveBg(): Promise<RemoveBgFn> {
  if (cachedFn) return cachedFn;
  // Dynamic import keeps initial bundle small; model downloads & caches on first use.
  const moduleName = '@imgly/background-removal';
  const mod = (await import(/* @vite-ignore */ moduleName)) as {
    removeBackground?: RemoveBgFn;
    default?: RemoveBgFn | { removeBackground?: RemoveBgFn };
  };
  const fn =
    mod.removeBackground ??
    (typeof mod.default === 'function' ? mod.default : mod.default?.removeBackground);
  if (!fn) {
    throw new Error('Background removal engine failed to load.');
  }
  cachedFn = fn;
  return fn;
}

export async function removeImageBackground(
  imageUrl: string,
  onProgress?: (pct: number, label: string) => void
): Promise<{ blob: Blob; objectUrl: string }> {
  onProgress?.(5, 'Loading AI model...');
  const removeBackground = await loadRemoveBg();
  const blob = await removeBackground(imageUrl, {
    model: 'isnet_quint8',
    output: { format: 'image/png', quality: 0.95 },
    progress: (key, current, total) => {
      if (total > 0) {
        const pct = Math.min(99, Math.max(8, Math.round((current / total) * 100)));
        const nice = key.includes('fetch') ? 'Downloading AI model' : 'Removing background';
        onProgress?.(pct, `${nice} ${pct}%`);
      }
    },
  });
  onProgress?.(100, 'Done!');
  return { blob, objectUrl: URL.createObjectURL(blob) };
}

export async function extractVideoFrameBlob(videoUrl: string, timeSec = 0.2): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    const timer = window.setTimeout(() => reject(new Error('Video frame timeout')), 8000);
    video.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('Could not read video frame'));
    };
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(Math.max(0.05, timeSec), Math.max(0.05, (video.duration || 1) - 0.05));
    };
    video.onseeked = () => {
      window.clearTimeout(timer);
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 720;
      canvas.height = video.videoHeight || 1280;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          video.removeAttribute('src');
          video.load();
          if (blob) resolve(blob);
          else reject(new Error('Frame export failed'));
        },
        'image/png',
        0.95
      );
    };
    video.src = videoUrl;
  });
}
