import { Check, Film, Image, Music, Sparkles, Trash2, Upload } from 'lucide-react';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { usePlaybackStore } from '../../stores/playbackStore';
import { type MediaItem, useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { extractVideoFrameBlob, removeImageBackground } from '../../utils/bgRemoval';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '00:00';
  const total = Math.round(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function detectMediaType(file: File): 'video' | 'image' | 'audio' | null {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('audio/')) return 'audio';
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (['mp4', 'mov', 'webm', 'm4v', 'mkv', 'avi', '3gp'].includes(ext)) return 'video';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'].includes(ext)) return 'image';
  if (['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'opus'].includes(ext)) return 'audio';
  return null;
}

async function extractWaveform(file: File): Promise<number[] | undefined> {
  if (file.size > 25 * 1024 * 1024) return undefined;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return undefined;
  const ctx = new AudioCtx();
  try {
    const raw = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(raw.slice(0));
    const channel = audioBuffer.getChannelData(0);
    const bars = 80;
    const blockSize = Math.max(1, Math.floor(channel.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      const start = i * blockSize;
      let max = 0;
      const step = Math.max(1, Math.floor(blockSize / 64));
      for (let j = 0; j < blockSize && start + j < channel.length; j += step) {
        const v = Math.abs(channel[start + j]);
        if (v > max) max = v;
      }
      peaks.push(max);
    }
    const peakMax = Math.max(...peaks, 0.001);
    return peaks.map((p) => Math.max(14, Math.min(100, Math.round((p / peakMax) * 100))));
  } catch {
    return undefined;
  } finally {
    void ctx.close();
  }
}

function readVideoMeta(
  objectUrl: string
): Promise<{ durationSec?: number; width?: number; height?: number; thumbnailUrl?: string }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    let done = false;
    const finish = (result: {
      durationSec?: number;
      width?: number;
      height?: number;
      thumbnailUrl?: string;
    }) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      video.pause();
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };
    const timer = window.setTimeout(() => finish({}), 6000);
    video.onerror = () => finish({});
    video.onloadedmetadata = () => {
      const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : undefined;
      const width = video.videoWidth || undefined;
      const height = video.videoHeight || undefined;
      const seekTimer = window.setTimeout(() => finish({ durationSec, width, height }), 2000);
      video.onseeked = () => {
        window.clearTimeout(seekTimer);
        let thumbnailUrl: string | undefined;
        try {
          if (video.videoWidth > 0 && video.videoHeight > 0) {
            const canvas = document.createElement('canvas');
            const targetW = 140;
            const targetH = Math.max(80, Math.round((video.videoHeight / video.videoWidth) * targetW));
            canvas.width = targetW;
            canvas.height = targetH;
            const c = canvas.getContext('2d');
            if (c) {
              c.drawImage(video, 0, 0, targetW, targetH);
              thumbnailUrl = canvas.toDataURL('image/jpeg', 0.6);
            }
          }
        } catch {
          thumbnailUrl = undefined;
        }
        finish({ durationSec, width, height, thumbnailUrl });
      };
      try {
        video.currentTime = durationSec ? Math.min(0.4, durationSec / 4) : 0;
      } catch {
        window.clearTimeout(seekTimer);
        finish({ durationSec, width, height });
      }
    };
    video.src = objectUrl;
  });
}
async function extractVideoFilmstrip(objectUrl: string, durationSec?: number): Promise<string[]> {
  if (!durationSec || durationSec <= 0) return [];
  const frames: string[] = [];
  const count = 10;
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      const t = window.setTimeout(() => reject(new Error('timeout')), 5000);
      video.onloadeddata = () => { window.clearTimeout(t); resolve(); };
      video.onerror = () => { window.clearTimeout(t); reject(new Error('err')); };
      video.src = objectUrl;
    });
    if (!video.videoWidth || !video.videoHeight) return [];
    const targetW = 88;
    const targetH = Math.max(48, Math.round((video.videoHeight / video.videoWidth) * targetW));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];
    for (let i = 0; i < count; i++) {
      const time = Math.min(Math.max(0.05, (durationSec * (i + 0.5)) / count), Math.max(0.05, durationSec - 0.05));
      await new Promise<void>((resolve) => {
        const t = window.setTimeout(resolve, 1200);
        video.onseeked = () => { window.clearTimeout(t); resolve(); };
        try { video.currentTime = time; } catch { window.clearTimeout(t); resolve(); }
      });
      try {
        ctx.drawImage(video, 0, 0, targetW, targetH);
        frames.push(canvas.toDataURL('image/jpeg', 0.45));
      } catch {}
    }
  } catch {
    return frames;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  return frames;
}
function readImageMeta(objectUrl: string): Promise<{ width?: number; height?: number }> {
  return new Promise((resolve) => {
    const img = document.createElement('img');
    const timer = window.setTimeout(() => resolve({}), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve({ width: img.naturalWidth || undefined, height: img.naturalHeight || undefined });
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve({});
    };
    img.src = objectUrl;
  });
}

function readAudioDuration(objectUrl: string): Promise<number | undefined> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    const done = (dur?: number) => {
      window.clearTimeout(timer);
      audio.removeAttribute('src');
      audio.load();
      resolve(dur);
    };
    const timer = window.setTimeout(() => done(undefined), 5000);
    audio.onerror = () => done(undefined);
    audio.onloadedmetadata = () => {
      done(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : undefined);
    };
    audio.src = objectUrl;
  });
}

async function buildMediaItem(file: File): Promise<MediaItem | null> {
  const type = detectMediaType(file);
  if (!type) return null;
  const objectUrl = URL.createObjectURL(file);
  const baseSize = formatBytes(file.size);
  let durationSec: number | undefined;
  let width: number | undefined;
  let height: number | undefined;
  let thumbnailUrl: string | undefined;
  let filmstrip: string[] | undefined;
  let waveform: number[] | undefined;

  if (type === 'video') {
    const meta = await readVideoMeta(objectUrl);
    durationSec = meta.durationSec;
    width = meta.width;
    height = meta.height;
    thumbnailUrl = meta.thumbnailUrl;
    filmstrip = await extractVideoFilmstrip(objectUrl, durationSec);
    waveform = await extractWaveform(file);
  } else if (type === 'image') {
    const meta = await readImageMeta(objectUrl);
    width = meta.width;
    height = meta.height;
    durationSec = 5;
    thumbnailUrl = objectUrl;
  } else {
    durationSec = await readAudioDuration(objectUrl);
    waveform = await extractWaveform(file);
  }

  const dims = width && height ? ` • ${width}×${height}` : '';
  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    type,
    durationSec,
    sizeLabel: `${baseSize}${dims}`,
    addedAt: Date.now(),
    isLocal: true,
    objectUrl,
    thumbnailUrl,
    filmstrip,
    width,
    height,
    waveform,
  };
}

export function MediaPanel() {
  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);
  const storageError = useProjectStore((s) => s.storageError);
  const addMediaItem = useProjectStore((s) => s.addMediaItem);
  const replaceAssetWithMedia = useProjectStore((s) => s.replaceAssetWithMedia);
  const removeAssetStub = useProjectStore((s) => s.removeAssetStub);
  const setActiveMedia = useProjectStore((s) => s.setActiveMedia);
  const clearPlaceholders = useProjectStore((s) => s.clearPlaceholders);
  const hydrateLocalMedia = useProjectStore((s) => s.hydrateLocalMedia);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetIdRef = useRef<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [bgBusyId, setBgBusyId] = useState<string | null>(null);
  const [bgProgressText, setBgProgressText] = useState<string>('');

  useEffect(() => {
    void hydrateLocalMedia();
  }, [hydrateLocalMedia]);

  const placeholderCount = assets.filter((a) => !a.isLocal && a.id !== 'sample-1').length;

  const triggerPicker = (replaceId: string | null) => {
    replaceTargetIdRef.current = replaceId;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const replaceId = replaceTargetIdRef.current;
    replaceTargetIdRef.current = null;
    setImporting(true);
    setNotice(null);

    let importedCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const item = await buildMediaItem(file);
      if (!item) {
        skippedCount++;
        continue;
      }

      if (i === 0 && replaceId) {
        replaceAssetWithMedia(replaceId, item, file);
      } else {
        addMediaItem(item, file);
      }

      const playback = usePlaybackStore.getState();
      if (item.type === 'video') {
        useTimelineStore.getState().resetCuts();
        playback.setPlaying(false);
        playback.setDuration(Math.max(1, item.durationSec ?? 15));
        playback.setTime(0);
      } else if (item.type === 'audio' && !useProjectStore.getState().activeVideoId) {
        useTimelineStore.getState().resetCuts();
        playback.setPlaying(false);
        playback.setDuration(Math.max(1, item.durationSec ?? 15));
        playback.setTime(0);
      }

      importedCount++;
    }

    setImporting(false);
    if (importedCount > 0) {
      setNotice(
        `Loaded & saving ${importedCount} file${importedCount > 1 ? 's' : ''}. Tap Monitor to edit.` +
          (skippedCount > 0 ? ` (${skippedCount} unsupported skipped)` : '')
      );
    } else if (skippedCount > 0) {
      setNotice('Unsupported file type. Pick a video, photo, or audio file.');
    }
  };

  const handleSelectAsset = (asset: MediaItem) => {
    if (asset.id === 'sample-1') {
      useTimelineStore.getState().resetCuts();
      setActiveMedia('video', null);
      const playback = usePlaybackStore.getState();
      playback.setPlaying(false);
      playback.setDuration(15);
      playback.setTime(0);
      setNotice('Switched back to Blank Canvas. Tap Monitor below.');
      return;
    }

    if (!asset.isLocal || !asset.objectUrl) {
      triggerPicker(asset.id);
      return;
    }

    setActiveMedia(asset.type, asset.id);
    const playback = usePlaybackStore.getState();
    if (asset.type === 'video') {
      if (asset.id !== activeVideoId) useTimelineStore.getState().resetCuts();
      playback.setPlaying(false);
      playback.setDuration(Math.max(1, asset.durationSec ?? 15));
      playback.setTime(0);
    } else if (asset.type === 'audio' && !activeVideoId) {
      if (asset.id !== activeAudioId) useTimelineStore.getState().resetCuts();
      playback.setPlaying(false);
      playback.setDuration(Math.max(1, asset.durationSec ?? 15));
      playback.setTime(0);
    }
    setNotice(`Active on stage: ${asset.name}. Tap Monitor below.`);
  };

  const handleRemoveBg = async (asset: MediaItem) => {
    if (!asset.objectUrl || bgBusyId) return;
    setBgBusyId(asset.id);
    setBgProgressText('Starting AI cutout...');
    setNotice(null);
    try {
      let sourceUrl = asset.objectUrl;
      let tempUrl: string | null = null;
      if (asset.type === 'video') {
        const frameBlob = await extractVideoFrameBlob(asset.objectUrl, usePlaybackStore.getState().currentTime || 0.2);
        tempUrl = URL.createObjectURL(frameBlob);
        sourceUrl = tempUrl;
      }
      const { blob, objectUrl } = await removeImageBackground(sourceUrl, (_pct, label) => {
        setBgProgressText(label);
      });
      if (tempUrl) URL.revokeObjectURL(tempUrl);
      const baseName = asset.name.replace(/\.[^.]+$/, '');
      const file = new File([blob], `${baseName}-cutout.png`, { type: 'image/png' });
      const newItem: MediaItem = {
        id: `bg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `${baseName} (No BG)`,
        type: 'image',
        durationSec: asset.durationSec ?? 5,
        sizeLabel: `${formatBytes(blob.size)} • AI Cutout`,
        addedAt: Date.now(),
        isLocal: true,
        objectUrl,
        thumbnailUrl: objectUrl,
        width: asset.width,
        height: asset.height,
      };
      addMediaItem(newItem, file);
      setActiveMedia('image', newItem.id);
      setNotice(`Background removed! Added "${newItem.name}" to your stage.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Background removal failed';
      setNotice(`Could not remove background: ${msg}.`);
    } finally {
      setBgBusyId(null);
      setBgProgressText('');
    }
  };

  const isAssetActive = (asset: MediaItem) => {
    if (asset.id === 'sample-1') return activeVideoId === null;
    if (!asset.isLocal) return false;
    if (asset.type === 'video') return asset.id === activeVideoId;
    if (asset.type === 'image') return asset.id === activeImageId;
    return asset.id === activeAudioId;
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-xs">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,audio/*,image/*"
        multiple
        onChange={handleFiles}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold">Media Bin</h3>
          <p className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
            Saved on your phone so clips stay after refresh.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {placeholderCount > 0 && (
            <button
              type="button"
              onClick={clearPlaceholders}
              className="rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 text-[11px] font-medium cursor-pointer"
              style={{
                borderColor: 'var(--hzf-border)',
                color: 'var(--hzf-text-muted)',
                backgroundColor: 'var(--hzf-surface-alt)',
              }}
            >
              Clear Slots ({placeholderCount})
            </button>
          )}
          <button
            type="button"
            disabled={importing}
            onClick={() => triggerPicker(null)}
            className="inline-flex items-center gap-1.5 rounded-[var(--hzf-radius-sm)] px-3 py-1.5 font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
          >
            <Upload className="h-3.5 w-3.5" />
            {importing ? 'Loading...' : 'Import'}
          </button>
        </div>
      </div>

      {(notice || storageError) && (
        <div
          className="rounded-[var(--hzf-radius-sm)] border px-2.5 py-1.5 text-[11px]"
          style={{
            borderColor: storageError ? '#F59E0B' : 'var(--hzf-accent)',
            backgroundColor: storageError
              ? 'color-mix(in srgb, #F59E0B 14%, var(--hzf-surface))'
              : 'color-mix(in srgb, var(--hzf-accent) 12%, var(--hzf-surface))',
          }}
        >
          {storageError || notice}
        </div>
      )}

      <div className="space-y-1.5">
        {assets.map((asset) => {
          const active = isAssetActive(asset);
          const isPlaceholder = !asset.isLocal && asset.id !== 'sample-1';

          return (
            <div
              key={asset.id}
              onClick={() => handleSelectAsset(asset)}
              className="flex items-center justify-between gap-2 rounded-[var(--hzf-radius-sm)] border p-2 cursor-pointer"
              style={{
                borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                backgroundColor: active
                  ? 'color-mix(in srgb, var(--hzf-accent) 10%, var(--hzf-bg))'
                  : 'var(--hzf-bg)',
              }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {asset.thumbnailUrl ? (
                  <img
                    src={asset.thumbnailUrl}
                    alt=""
                    className="h-9 w-12 shrink-0 rounded object-cover"
                  />
                ) : (
                  <div
                    className="flex h-9 w-12 shrink-0 items-center justify-center rounded border"
                    style={{
                      borderColor: 'var(--hzf-border)',
                      backgroundColor: 'var(--hzf-surface-alt)',
                    }}
                  >
                    {asset.type === 'video' ? (
                      <Film className="h-4 w-4" style={{ color: 'var(--hzf-accent)' }} />
                    ) : asset.type === 'image' ? (
                      <Image className="h-4 w-4" style={{ color: 'var(--hzf-accent-2)' }} />
                    ) : (
                      <Music className="h-4 w-4" style={{ color: '#F59E0B' }} />
                    )}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-medium">{asset.name}</span>
                    {active && (
                      <span
                        className="inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-bold"
                        style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
                      >
                        <Check className="h-2.5 w-2.5" /> ACTIVE
                      </span>
                    )}
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
                    {isPlaceholder
                      ? 'Placeholder — tap to pick a real file'
                      : `${asset.sizeLabel}${asset.savedOnDevice ? ' • Saved' : ''}`}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {asset.durationSec ? (
                  <span
                    className="font-mono text-[10px] tabular-nums"
                    style={{ color: 'var(--hzf-text-muted)' }}
                  >
                    {formatDuration(asset.durationSec)}
                  </span>
                ) : null}

                {asset.isLocal && asset.objectUrl && (asset.type === 'image' || asset.type === 'video') && (
                  <button
                    type="button"
                    disabled={bgBusyId !== null}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleRemoveBg(asset);
                    }}
                    title={asset.type === 'video' ? 'Cut out current video frame as a transparent PNG' : 'AI Remove Background (1-tap local cutout)'}
                    className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[9px] font-semibold disabled:opacity-50"
                    style={{ color: '#A6D1FF' }}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{bgBusyId === asset.id ? (bgProgressText || 'Working...') : (asset.type === 'video' ? 'Cutout Frame' : 'Remove BG')}</span>
                  </button>
                )}

                {asset.id !== 'sample-1' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeAssetStub(asset.id);
                    }}
                    title="Delete item"
                    className="rounded p-1 hover:opacity-80 cursor-pointer"
                    style={{ color: 'var(--hzf-text-muted)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
