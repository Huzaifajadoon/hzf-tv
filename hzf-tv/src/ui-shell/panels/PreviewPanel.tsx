import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useEffect } from 'react';
import { usePlaybackStore } from '../../stores/playbackStore';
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
  const stepFrame = usePlaybackStore((s) => s.stepFrame);

  const preview = useTimelineStore((s) => s.layerPreview);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const state = usePlaybackStore.getState();
      const next = state.currentTime + dt;
      state.setTime(next >= state.duration ? 0 : next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  return (
    <div className="flex h-full flex-col justify-between gap-2 p-3">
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
        <span className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
          Clean Canvas Preview • Live CSS Blend Demo
        </span>
      </div>

      {/* Live Blend + Glastic Stage */}
      <div className="flex flex-1 items-center justify-center overflow-hidden">
        <div
          className={`relative flex w-full items-center justify-center overflow-hidden rounded-[var(--hzf-radius)] border ${ASPECT_CLASSES[preview.aspectPreset]}`}
          style={{
            borderColor: 'var(--hzf-border)',
            background:
              'radial-gradient(circle at 25% 25%, #2B4B80 0%, transparent 48%), radial-gradient(circle at 75% 70%, #8E3A47 0%, transparent 50%), linear-gradient(135deg, #101218 0%, #1F2430 100%)',
          }}
        >
          {/* Subtle moving highlight driven purely by playbackStore */}
          <div
            className="pointer-events-none absolute h-40 w-40 rounded-full opacity-55 blur-2xl"
            style={{
              background: 'linear-gradient(135deg, var(--hzf-accent), #38BDF8)',
              left: `${12 + (currentTime / duration) * 60}%`,
              top: `${22 + Math.sin((currentTime / duration) * Math.PI * 2) * 18}%`,
            }}
          />

          {/* Safe zone guide */}
          {preview.showSafeZone && (
            <div className="pointer-events-none absolute inset-4 rounded border border-dashed border-white/25" />
          )}

          {/* Universal Blend Text Layer */}
          <div
            className="pointer-events-none select-none px-4 text-center font-black tracking-tight text-white"
            style={{
              fontSize: preview.aspectPreset === '9:16' ? 'clamp(1.6rem, 4vw, 2.4rem)' : 'clamp(2rem, 5vw, 3.6rem)',
              mixBlendMode: preview.blendMode,
              opacity: (preview.opacity / 100) * (preview.fill / 100),
              textShadow: '0 2px 24px rgba(0,0,0,0.45)',
            }}
          >
            {preview.sampleText || 'BLEND ANYTHING'}
          </div>

          {/* Glastic Frosted-Glass Subtitle Bar */}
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
              <span className="ml-2 rounded px-1 py-0.5 text-[9px] font-bold" style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}>
                LOCKED
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Transport Bar (reads high-frequency playbackStore only) */}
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
            onClick={togglePlay}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer"
            style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[1px]" />}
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
          step={0.03}
          value={currentTime}
          onChange={(e) => setTime(Number(e.target.value))}
          className="flex-1 accent-[var(--hzf-playhead)]"
          aria-label="Preview scrubber"
        />

        <span className="min-w-[82px] text-right font-mono text-[11px] tabular-nums" style={{ color: 'var(--hzf-text-muted)' }}>
          {currentTime.toFixed(2)}s / {duration.toFixed(0)}s
        </span>
      </div>
    </div>
  );
}
