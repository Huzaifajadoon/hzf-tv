import { Music, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { AspectPreset } from '../../types/studio';

const ASPECT_CLASSES: Record<AspectPreset, string> = {
  '16:9': 'aspect-video max-w-[680px]',
  '9:16': 'aspect-[9/16] max-h-[380px]',
  '1:1': 'aspect-square max-h-[380px]',
  '4:5': 'aspect-[4/5] max-h-[380px]',
};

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
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);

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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [videoError, setVideoError] = useState(false);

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

  const stageLabel = activeVideo
    ? activeVideo.name
    : activeImage
      ? activeImage.name
      : 'Clean Canvas Preview • Live CSS Blend Demo';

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

      {/* Live Blend + Media Stage */}
      <div className="flex flex-1 items-center justify-center overflow-hidden">
        <div
          className={`relative flex w-full items-center justify-center overflow-hidden rounded-[var(--hzf-radius)] border ${ASPECT_CLASSES[preview.aspectPreset]}`}
          style={{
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
              className="absolute inset-0 h-full w-full object-cover"
              style={{
                mixBlendMode: videoTrack?.blendMode ?? 'normal',
                opacity: videoHidden
                  ? 0
                  : ((videoTrack?.opacity ?? 100) * (videoTrack?.fill ?? 100)) / 10000,
              }}
            />
          )}

          {/* Subtle moving highlight when no real video is loaded */}
          {!activeVideo && (
            <div
              className="pointer-events-none absolute h-40 w-40 rounded-full opacity-55 blur-2xl"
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
              className="pointer-events-none absolute inset-0 h-full w-full object-contain"
              style={{
                mixBlendMode: imageTrack?.blendMode ?? 'overlay',
                opacity: ((imageTrack?.opacity ?? 85) * (imageTrack?.fill ?? 100)) / 10000,
              }}
            />
          )}

          {/* Active Audio Badge */}
          {activeAudio && (
            <div
              className="pointer-events-none absolute top-2.5 left-2.5 inline-flex max-w-[75%] items-center gap-1 rounded-full border border-white/25 bg-black/55 px-2 py-0.5 text-[10px] text-white backdrop-blur-md"
              style={{ opacity: audioMuted ? 0.5 : 1 }}
            >
              <Music className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{activeAudio.name}</span>
              {audioMuted && <span className="shrink-0 font-bold text-red-400">MUTED</span>}
            </div>
          )}

          {/* Video Decode Fallback Warning */}
          {videoError && (
            <div className="absolute inset-x-4 top-10 rounded-lg border border-red-400/50 bg-black/80 px-3 py-2 text-center text-[11px] text-red-200">
              Could not play this video format on Chrome. Try an MP4 (H.264) clip.
            </div>
          )}

          {/* Safe zone guide */}
          {preview.showSafeZone && (
            <div className="pointer-events-none absolute inset-4 rounded border border-dashed border-white/25" />
          )}

          {/* Universal Blend Text Layer */}
          {!textHidden && (
            <div
              className="pointer-events-none relative select-none px-4 text-center font-black tracking-tight text-white"
              style={{
                fontSize:
                  preview.aspectPreset === '9:16'
                    ? 'clamp(1.6rem, 4vw, 2.4rem)'
                    : 'clamp(2rem, 5vw, 3.6rem)',
                mixBlendMode: preview.blendMode,
                opacity: (preview.opacity / 100) * (preview.fill / 100),
                textShadow: '0 2px 24px rgba(0,0,0,0.45)',
              }}
            >
              {preview.sampleText || 'BLEND ANYTHING'}
            </div>
          )}

          {/* Glastic Frosted-Glass Subtitle Bar */}
          {!subtitleHidden && (
            <div
              className="absolute bottom-5 left-1/2 max-w-[88%] -translate-x-1/2 rounded-xl border px-3.5 py-2 text-center text-xs font-medium text-white shadow-lg sm:text-sm"
              style={{
                borderColor: brandLocked ? 'var(--hzf-accent)' : 'rgba(255,255,255,0.28)',
                backgroundColor: `rgba(12, 14, 20, ${preview.glassOpacity})`,
                backdropFilter: `blur(${preview.glassBlurPx}px)`,
                WebkitBackdropFilter: `blur(${preview.glassBlurPx}px)`,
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
