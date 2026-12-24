import {
  Lock,
  Minus,
  Move,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { AspectPreset } from '../../types/studio';

type LayerKey = 'video' | 'image' | 'text' | 'subtitle';

interface LayerTransform {
  x: number;
  y: number;
  scale: number;
}

const DEFAULT_TRANSFORMS: Record<LayerKey, LayerTransform> = {
  video: { x: 0, y: 0, scale: 1 },
  image: { x: 0, y: 0, scale: 1 },
  text: { x: 0, y: 0, scale: 1 },
  subtitle: { x: 0, y: 34, scale: 1 },
};

const TRACK_ID_MAP: Record<LayerKey, string> = {
  video: 'trk-video',
  image: 'trk-image',
  text: 'trk-text',
  subtitle: 'trk-subtitle',
};

const LAYER_LABELS: Record<LayerKey, string> = {
  video: 'Video',
  image: 'Photo',
  text: 'Title',
  subtitle: 'Sub',
};

interface LayerTransformState {
  transforms: Record<LayerKey, LayerTransform>;
  setTransform: (layer: LayerKey, patch: Partial<LayerTransform>) => void;
  resetLayer: (layer: LayerKey) => void;
  resetAll: () => void;
}

const useLayerTransformStore = create<LayerTransformState>()(
  persist(
    (set) => ({
      transforms: {
        video: { ...DEFAULT_TRANSFORMS.video },
        image: { ...DEFAULT_TRANSFORMS.image },
        text: { ...DEFAULT_TRANSFORMS.text },
        subtitle: { ...DEFAULT_TRANSFORMS.subtitle },
      },
      setTransform: (layer, patch) =>
        set((s) => ({
          transforms: {
            ...s.transforms,
            [layer]: {
              ...s.transforms[layer],
              ...patch,
            },
          },
        })),
      resetLayer: (layer) =>
        set((s) => ({
          transforms: {
            ...s.transforms,
            [layer]: { ...DEFAULT_TRANSFORMS[layer] },
          },
        })),
      resetAll: () =>
        set({
          transforms: {
            video: { ...DEFAULT_TRANSFORMS.video },
            image: { ...DEFAULT_TRANSFORMS.image },
            text: { ...DEFAULT_TRANSFORMS.text },
            subtitle: { ...DEFAULT_TRANSFORMS.subtitle },
          },
        }),
    }),
    { name: 'hzf-tv-transforms-v1' }
  )
);

const ASPECT_CLASSES: Record<AspectPreset, string> = {
  '16:9': 'aspect-video max-w-[680px]',
  '9:16': 'aspect-[9/16] max-h-[380px]',
  '1:1': 'aspect-square max-h-[380px]',
  '4:5': 'aspect-[4/5] max-h-[380px]',
};

interface GestureState {
  layer: LayerKey;
  startTransform: LayerTransform;
  startCenter: { x: number; y: number };
  startDist: number;
  pointerCount: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getPointerMetrics(map: Map<number, { x: number; y: number }>) {
  const pts = Array.from(map.values());
  if (pts.length === 0) {
    return { center: { x: 0, y: 0 }, dist: 0, count: 0 };
  }
  if (pts.length === 1) {
    return { center: { x: pts[0].x, y: pts[0].y }, dist: 0, count: 1 };
  }
  const p1 = pts[0];
  const p2 = pts[1];
  return {
    center: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
    dist: Math.hypot(p2.x - p1.x, p2.y - p1.y),
    count: pts.length,
  };
}

export function PreviewPanel() {
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setTime = usePlaybackStore((s) => s.setTime);
  const setDuration = usePlaybackStore((s) => s.setDuration);
  const stepFrame = usePlaybackStore((s) => s.stepFrame);

  const preview = useTimelineStore((s) => s.layerPreview);
  const tracks = useTimelineStore((s) => s.tracks);
  const selectTrack = useTimelineStore((s) => s.selectTrack);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);

  const transforms = useLayerTransformStore((s) => s.transforms);
  const setTransform = useLayerTransformStore((s) => s.setTransform);
  const resetLayer = useLayerTransformStore((s) => s.resetLayer);

  const activeVideo = assets.find((a) => a.id === activeVideoId && a.objectUrl);
  const activeImage = assets.find((a) => a.id === activeImageId && a.objectUrl);
  const activeAudio = assets.find((a) => a.id === activeAudioId && a.objectUrl);

  const videoTrack = tracks.find((t) => t.id === 'trk-video');
  const imageTrack = tracks.find((t) => t.id === 'trk-image');
  const textTrack = tracks.find((t) => t.id === 'trk-text');
  const subtitleTrack = tracks.find((t) => t.id === 'trk-subtitle');
  const audioTrack = tracks.find((t) => t.id === 'trk-audio');

  const videoHidden = videoTrack?.hidden ?? false;
  const videoMuted = videoTrack?.muted ?? false;
  const imageHidden = imageTrack?.hidden ?? false;
  const textHidden = textTrack?.hidden ?? false;
  const subtitleHidden = subtitleTrack?.hidden ?? false;
  const audioMuted = audioTrack?.muted ?? false;

  const isLayerLocked = (layer: LayerKey): boolean => {
    if (layer === 'video') return videoTrack?.locked ?? false;
    if (layer === 'image') return imageTrack?.locked ?? false;
    if (layer === 'text') return textTrack?.locked ?? false;
    return (subtitleTrack?.locked ?? false) || brandLocked;
  };

  const isLayerHidden = (layer: LayerKey): boolean => {
    if (layer === 'video') return videoHidden || !activeVideo;
    if (layer === 'image') return imageHidden || !activeImage;
    if (layer === 'text') return textHidden;
    return subtitleHidden;
  };

  const [selectedLayer, setSelectedLayer] = useState<LayerKey | null>(
    activeImage ? 'image' : 'text'
  );
  const [snapX, setSnapX] = useState(false);
  const [snapY, setSnapY] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pointersRef = useRef>(new Map());
  const pendingLayerRef = useRef<LayerKey | null>(null);
  const gestureRef = useRef<GestureState | null>(null);

  useEffect(() => {
    setVideoError(false);
  }, [activeVideo?.objectUrl]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = videoMuted;
    if (audioRef.current) audioRef.current.muted = audioMuted;
  }, [videoMuted, audioMuted, activeVideo?.objectUrl, activeAudio?.objectUrl]);

  useEffect(() => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (isPlaying) {
      if (v) v.play().catch(() => {});
      if (a && (!a.duration || currentTime < a.duration)) {
        a.play().catch(() => {});
      }
    } else {
      v?.pause();
      a?.pause();
    }
    // Intentionally triggers play/pause only when play state or active media changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, activeVideo?.objectUrl, activeAudio?.objectUrl]);

  useEffect(() => {
    const threshold = isPlaying ? 0.28 : 0.015;
    const v = videoRef.current;
    if (v && v.readyState >= 1) {
      const target = Math.min(currentTime, Number.isFinite(v.duration) ? v.duration : currentTime);
      if (Math.abs(v.currentTime - target) > threshold) {
        v.currentTime = target;
      }
    }

    const a = audioRef.current;
    if (a && a.readyState >= 1) {
      const audioDur = Number.isFinite(a.duration) ? a.duration : currentTime;
      if (currentTime >= audioDur && isPlaying && !a.paused) {
        a.pause();
      } else {
        const target = Math.min(currentTime, audioDur);
        if (Math.abs(a.currentTime - target) > threshold) {
          a.currentTime = target;
        }
      }
    }
  }, [currentTime, isPlaying, activeVideo?.objectUrl, activeAudio?.objectUrl]);

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const v = videoRef.current;
      if (v && !v.paused && !v.ended && v.readyState >= 2) {
        usePlaybackStore.getState().setTime(v.currentTime);
      } else {
        const state = usePlaybackStore.getState();
        const next = state.currentTime + dt;
        if (next >= state.duration) {
          state.setTime(0);
          if (audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          }
        } else {
          state.setTime(next);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, activeVideo?.objectUrl]);

  const handleTogglePlay = () => {
    const willPlay = !isPlaying;
    togglePlay();
    if (willPlay) {
      if (videoRef.current) videoRef.current.play().catch(() => {});
      if (
        audioRef.current &&
        (!audioRef.current.duration || currentTime < audioRef.current.duration)
      ) {
        audioRef.current.play().catch(() => {});
      }
    } else {
      videoRef.current?.pause();
      audioRef.current?.pause();
    }
  };

  const pickLayer = (layer: LayerKey) => {
    setSelectedLayer(layer);
    selectTrack(TRACK_ID_MAP[layer]);
  };

  const handleLayerPointerDown = (layer: LayerKey) => {
    if (pointersRef.current.size === 0) {
      pendingLayerRef.current = layer;
      pickLayer(layer);
    }
  };

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const stage = stageRef.current;
    if (!stage) return;

    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      // Ignore browsers that reject capture for canceled pointers
    }

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const layer = pendingLayerRef.current ?? selectedLayer;
    pendingLayerRef.current = null;
    if (!layer) return;

    const metrics = getPointerMetrics(pointersRef.current);
    gestureRef.current = {
      layer,
      startTransform: { ...useLayerTransformStore.getState().transforms[layer] },
      startCenter: metrics.center,
      startDist: metrics.dist,
      pointerCount: metrics.count,
    };
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const gesture = gestureRef.current;
    const stage = stageRef.current;
    if (!gesture || !stage) return;

    if (isLayerLocked(gesture.layer) || isLayerHidden(gesture.layer)) return;

    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const metrics = getPointerMetrics(pointersRef.current);
    if (metrics.count !== gesture.pointerCount) {
      gesture.startTransform = { ...useLayerTransformStore.getState().transforms[gesture.layer] };
      gesture.startCenter = metrics.center;
      gesture.startDist = metrics.dist;
      gesture.pointerCount = metrics.count;
      return;
    }

    const dxPct = ((metrics.center.x - gesture.startCenter.x) / rect.width) * 100;
    const dyPct = ((metrics.center.y - gesture.startCenter.y) / rect.height) * 100;

    let nextX = clamp(gesture.startTransform.x + dxPct, -65, 65);
    let nextY = clamp(gesture.startTransform.y + dyPct, -65, 65);

    const snappedH = Math.abs(nextX) < 2;
    const snappedV = Math.abs(nextY) < 2;
    if (snappedH) nextX = 0;
    if (snappedV) nextY = 0;
    setSnapX(snappedH);
    setSnapY(snappedV);

    let nextScale = gesture.startTransform.scale;
    if (metrics.count >= 2 && gesture.startDist > 12) {
      nextScale = clamp(gesture.startTransform.scale * (metrics.dist / gesture.startDist), 0.25, 3.5);
    }

    setTransform(gesture.layer, {
      x: Math.round(nextX * 10) / 10,
      y: Math.round(nextY * 10) / 10,
      scale: Math.round(nextScale * 100) / 100,
    });
  };

  const handleStagePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);

    const stage = stageRef.current;
    if (stage) {
      try {
        if (stage.hasPointerCapture(e.pointerId)) {
          stage.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore capture release errors
      }
    }

    if (pointersRef.current.size === 0) {
      gestureRef.current = null;
      setSnapX(false);
      setSnapY(false);
    } else if (gestureRef.current) {
      const metrics = getPointerMetrics(pointersRef.current);
      gestureRef.current.startTransform = {
        ...useLayerTransformStore.getState().transforms[gestureRef.current.layer],
      };
      gestureRef.current.startCenter = metrics.center;
      gestureRef.current.startDist = metrics.dist;
      gestureRef.current.pointerCount = metrics.count;
    }
  };

  const stageLabel = activeVideo
    ? activeVideo.name
    : activeImage
      ? activeImage.name
      : 'Clean Canvas Preview • Live CSS Blend Demo';

  const currentTransform = selectedLayer ? transforms[selectedLayer] : null;
  const currentLocked = selectedLayer ? isLayerLocked(selectedLayer) : false;

  const videoT = transforms.video;
  const imageT = transforms.image;
  const textT = transforms.text;
  const subtitleT = transforms.subtitle;

  const layerButtons: LayerKey[] = ['video', 'image', 'text', 'subtitle'];

  return (
    <div className="flex h-full flex-col justify-between gap-2 p-3">
      {/* Hidden Audio Track Player */}
      {activeAudio?.objectUrl && (
        <audio
          ref={audioRef}
          src={activeAudio.objectUrl}
          preload="auto"
          muted={audioMuted}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (!activeVideo && Number.isFinite(el.duration) && el.duration > 0) {
              setDuration(Math.max(1, el.duration));
            }
            if (Number.isFinite(el.duration) && el.duration > 0) {
              el.currentTime = Math.min(usePlaybackStore.getState().currentTime, el.duration);
            }
          }}
        />
      )}

      {/* Aspect switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1">
          {(['16:9', '9:16', '1:1', '4:5'] as AspectPreset[]).map((ratio) => (
            <button
              key={ratio}
              type="button"
              onClick={() => updateLayerPreview({ aspectPreset: ratio }, `Switched canvas to ${ratio}`)}
              className="rounded-[var(--hzf-radius-sm)] border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
              style={{
                borderColor: preview.aspectPreset === ratio ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                backgroundColor: preview.aspectPreset === ratio ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                color: preview.aspectPreset === ratio ? '#0A0A0C' : 'var(--hzf-text-muted)',
              }}
            >
              {ratio}
            </button>
          ))}
        </div>
        <span
          className="max-w-[190px] truncate text-[11px] sm:max-w-xs"
          style={{ color: 'var(--hzf-text-muted)' }}
        >
          {stageLabel}
        </span>
      </div>

      {/* Interactive Media + Blend Stage */}
      <div className="flex flex-1 items-center justify-center overflow-hidden">
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerEnd}
          onPointerCancel={handleStagePointerEnd}
          className={`relative flex w-full items-center justify-center overflow-hidden rounded-[var(--hzf-radius)] border select-none ${ASPECT_CLASSES[preview.aspectPreset]}`}
          style={{
            touchAction: 'none',
            borderColor: 'var(--hzf-border)',
            background:
              'radial-gradient(circle at 25% 25%, #2B4B80 0%, transparent 48%), radial-gradient(circle at 75% 70%, #8E3A47 0%, transparent 50%), linear-gradient(135deg, #101218 0%, #1F2430 100%)',
          }}
        >
          {/* Real Video Layer */}
          {activeVideo?.objectUrl && (
            <video
              ref={videoRef}
              src={activeVideo.objectUrl}
              playsInline
              preload="auto"
              muted={videoMuted}
              draggable={false}
              onPointerDown={() => handleLayerPointerDown('video')}
              onError={() => setVideoError(true)}
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                if (Number.isFinite(el.duration) && el.duration > 0) {
                  setDuration(Math.max(1, el.duration));
                  el.currentTime = Math.min(usePlaybackStore.getState().currentTime, el.duration);
                }
              }}
              onEnded={(e) => {
                const el = e.currentTarget;
                el.currentTime = 0;
                setTime(0);
                el.play().catch(() => {});
                if (audioRef.current) {
                  audioRef.current.currentTime = 0;
                  audioRef.current.play().catch(() => {});
                }
              }}
              className="absolute z-0 h-full w-full cursor-move object-cover"
              style={{
                left: `${50 + videoT.x}%`,
                top: `${50 + videoT.y}%`,
                transform: `translate(-50%, -50%) scale(${videoT.scale})`,
                mixBlendMode: videoTrack?.blendMode ?? 'normal',
                opacity: videoHidden
                  ? 0
                  : ((videoTrack?.opacity ?? 100) * (videoTrack?.fill ?? 100)) / 10000,
                outline: selectedLayer === 'video' ? '2px dashed var(--hzf-accent)' : undefined,
                outlineOffset: '-3px',
              }}
            />
          )}

          {/* Subtle moving highlight when no real video is loaded */}
          {!activeVideo && (
            <div
              className="pointer-events-none absolute z-0 h-40 w-40 rounded-full opacity-55 blur-2xl"
              style={{
                background: 'linear-gradient(135deg, var(--hzf-accent), #38BDF8)',
                left: `${12 + (currentTime / Math.max(1, duration)) * 60}%`,
                top: `${22 + Math.sin((currentTime / Math.max(1, duration)) * Math.PI * 2) * 18}%`,
              }}
            />
          )}

          {/* Real Image Overlay Layer */}
          {activeImage?.objectUrl && !imageHidden && (
            <img
              src={activeImage.objectUrl}
              alt={activeImage.name}
              draggable={false}
              onPointerDown={() => handleLayerPointerDown('image')}
              className="absolute z-10 h-full w-full cursor-move object-contain"
              style={{
                left: `${50 + imageT.x}%`,
                top: `${50 + imageT.y}%`,
                transform: `translate(-50%, -50%) scale(${imageT.scale})`,
                mixBlendMode: imageTrack?.blendMode ?? 'overlay',
                opacity: ((imageTrack?.opacity ?? 85) * (imageTrack?.fill ?? 100)) / 10000,
                outline: selectedLayer === 'image' ? '2px dashed var(--hzf-accent)' : undefined,
                outlineOffset: '-2px',
              }}
            />
          )}

          {/* Active Audio Badge */}
          {activeAudio && (
            <div
              className="pointer-events-none absolute top-2.5 left-2.5 z-40 inline-flex max-w-[75%] items-center gap-1 rounded-full border border-white/25 bg-black/55 px-2 py-0.5 text-[10px] text-white backdrop-blur-md"
              style={{ opacity: audioMuted ? 0.5 : 1 }}
            >
              <Music className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{activeAudio.name}</span>
              {audioMuted && <span className="shrink-0 font-bold text-red-400">MUTED</span>}
            </div>
          )}

          {/* Video Decode Fallback Warning */}
          {videoError && (
            <div className="pointer-events-none absolute inset-x-4 top-10 z-40 rounded-lg border border-red-400/50 bg-black/80 px-3 py-2 text-center text-[11px] text-red-200">
              Could not play this video format on Chrome. Try an MP4 (H.264) clip.
            </div>
          )}

          {/* Safe zone guide */}
          {preview.showSafeZone && (
            <div className="pointer-events-none absolute inset-4 z-40 rounded border border-dashed border-white/25" />
          )}

          {/* Center Snap Guides */}
          {snapX && (
            <div
              className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-40 w-[1.5px] -translate-x-1/2 opacity-80"
              style={{ backgroundColor: 'var(--hzf-accent)' }}
            />
          )}
          {snapY && (
            <div
              className="pointer-events-none absolute right-0 left-0 top-1/2 z-40 h-[1.5px] -translate-y-1/2 opacity-80"
              style={{ backgroundColor: 'var(--hzf-accent)' }}
            />
          )}

          {/* Universal Blend Text Layer */}
          {!textHidden && (
            <div
              onPointerDown={() => handleLayerPointerDown('text')}
              className="absolute z-20 w-max max-w-[92%] cursor-move px-2 py-1 text-center font-black tracking-tight text-white"
              style={{
                left: `${50 + textT.x}%`,
                top: `${50 + textT.y}%`,
                transform: `translate(-50%, -50%) scale(${textT.scale})`,
                fontSize:
                  preview.aspectPreset === '9:16'
                    ? 'clamp(1.6rem, 4vw, 2.4rem)'
                    : 'clamp(2rem, 5vw, 3.6rem)',
                mixBlendMode: preview.blendMode,
                opacity: (preview.opacity / 100) * (preview.fill / 100),
                textShadow: '0 2px 24px rgba(0,0,0,0.45)',
                outline: selectedLayer === 'text' ? '2px dashed var(--hzf-accent)' : undefined,
                outlineOffset: '4px',
              }}
            >
              {preview.sampleText || 'BLEND ANYTHING'}
            </div>
          )}

          {/* Glastic Frosted-Glass Subtitle Bar */}
          {!subtitleHidden && (
            <div
              onPointerDown={() => handleLayerPointerDown('subtitle')}
              className="absolute z-30 w-max max-w-[88%] cursor-move rounded-xl border px-3.5 py-2 text-center text-xs font-medium text-white shadow-lg sm:text-sm"
              style={{
                left: `${50 + subtitleT.x}%`,
                top: `${50 + subtitleT.y}%`,
                transform: `translate(-50%, -50%) scale(${subtitleT.scale})`,
                borderColor:
                  selectedLayer === 'subtitle' || brandLocked
                    ? 'var(--hzf-accent)'
                    : 'rgba(255,255,255,0.28)',
                backgroundColor: `rgba(12, 14, 20, ${preview.glassOpacity})`,
                backdropFilter: `blur(${preview.glassBlurPx}px)`,
                WebkitBackdropFilter: `blur(${preview.glassBlurPx}px)`,
                outline: selectedLayer === 'subtitle' ? '2px dashed var(--hzf-accent)' : undefined,
                outlineOffset: '3px',
              }}
            >
              {preview.subtitleText}
              {brandLocked && (
                <span
                  className="ml-2 rounded px-1 py-0.5 text-[9px] font-bold"
                  style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
                >
                  LOCKED
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact Layer Selector & Touch Transform Bar */}
      <div
        className="flex flex-col gap-1.5 rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 text-[11px]"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            <Move className="mr-0.5 h-3 w-3 shrink-0" style={{ color: 'var(--hzf-text-muted)' }} />
            {layerButtons.map((layer) => {
              const disabled =
                (layer === 'video' && !activeVideo) || (layer === 'image' && !activeImage);
              const active = selectedLayer === layer;
              const locked = isLayerLocked(layer);

              return (
                <button
                  key={layer}
                  type="button"
                  disabled={disabled}
                  onClick={() => pickLayer(layer)}
                  className="inline-flex items-center gap-0.5 rounded px-2 py-0.5 font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  style={{
                    backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                    color: active ? '#0A0A0C' : 'var(--hzf-text)',
                    border: `1px solid ${active ? 'var(--hzf-accent)' : 'var(--hzf-border)'}`,
                  }}
                >
                  {locked && <Lock className="h-2.5 w-2.5" />}
                  {LAYER_LABELS[layer]}
                </button>
              );
            })}
          </div>

          {selectedLayer && (
            <button
              type="button"
              disabled={currentLocked}
              onClick={() => resetLayer(selectedLayer)}
              className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] cursor-pointer disabled:opacity-40"
              style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
              title="Reset position and size"
            >
              <RotateCcw className="h-2.5 w-2.5" /> Reset
            </button>
          )}
        </div>

        {selectedLayer && currentTransform && (
          <div className="flex items-center gap-2">
            {currentLocked ? (
              <span className="text-[10px]" style={{ color: 'var(--hzf-accent)' }}>
                {LAYER_LABELS[selectedLayer]} is locked. Unlock it in Tracks or top Brand lock to move.
              </span>
            ) : isLayerHidden(selectedLayer) ? (
              <span className="text-[10px]" style={{ color: '#F59E0B' }}>
                {LAYER_LABELS[selectedLayer]} is hidden. Turn the Eye icon back on in Tracks.
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setTransform(selectedLayer, {
                      scale: Math.round(clamp(currentTransform.scale - 0.1, 0.25, 3.5) * 100) / 100,
                    })
                  }
                  className="rounded border p-0.5 cursor-pointer"
                  style={{ borderColor: 'var(--hzf-border)' }}
                  aria-label="Shrink selected layer"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="range"
                  min={0.25}
                  max={3.5}
                  step={0.05}
                  value={currentTransform.scale}
                  onChange={(e) => setTransform(selectedLayer, { scale: Number(e.target.value) })}
                  className="flex-1 accent-[var(--hzf-accent)]"
                  aria-label="Selected layer size"
                />
                <button
                  type="button"
                  onClick={() =>
                    setTransform(selectedLayer, {
                      scale: Math.round(clamp(currentTransform.scale + 0.1, 0.25, 3.5) * 100) / 100,
                    })
                  }
                  className="rounded border p-0.5 cursor-pointer"
                  style={{ borderColor: 'var(--hzf-border)' }}
                  aria-label="Enlarge selected layer"
                >
                  <Plus className="h-3 w-3" />
                </button>
                <span
                  className="min-w-[38px] text-right font-mono text-[10px] tabular-nums"
                  style={{ color: 'var(--hzf-text-muted)' }}
                >
                  {Math.round(currentTransform.scale * 100)}%
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Transport Bar */}
      <div
        className="flex items-center justify-between gap-2 rounded-[var(--hzf-radius-sm)] border px-3 py-1.5"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepFrame(-1)}
            className="rounded p-1 hover:opacity-80 cursor-pointer"
            title="Step back 1 frame"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer"
            style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[1px]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => stepFrame(1)}
            className="rounded p-1 hover:opacity-80 cursor-pointer"
            title="Step forward 1 frame"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={duration}
          step={0.01}
          value={currentTime}
          onChange={(e) => setTime(Number(e.target.value))}
          className="flex-1 accent-[var(--hzf-playhead)]"
          aria-label="Preview scrubber"
        />

        <span
          className="min-w-[88px] text-right font-mono text-[11px] tabular-nums"
          style={{ color: 'var(--hzf-text-muted)' }}
        >
          {currentTime.toFixed(2)}s / {duration.toFixed(1)}s
        </span>
      </div>
    </div>
  );
}
