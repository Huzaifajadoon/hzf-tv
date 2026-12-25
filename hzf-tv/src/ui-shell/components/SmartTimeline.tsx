import { Pause, Play, Plus } from 'lucide-react';
import { useRef } from 'react';
import { useKeyframeStore } from '../../stores/keyframeStore';
import type { KeyframeTarget } from '../../stores/keyframeStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';

interface ActiveTrackRow {
  id: KeyframeTarget;
  label: string;
  color: string;
  previewText: string;
}

export function SmartTimeline() {
  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);

  const preview = useTimelineStore((s) => s.layerPreview);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const shapes = useKeyframeStore((s) => s.shapes);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const setTime = usePlaybackStore((s) => s.setTime);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const barRef = useRef<HTMLDivElement | null>(null);
  const totalDur = Math.max(1, duration || 15);
  const playheadPct = Math.max(0, Math.min(100, (currentTime / totalDur) * 100));

  const activeVideo = assets.find((a) => a.id === activeVideoId && !a.id.startsWith('demo-'));
  const activeImage = assets.find((a) => a.id === activeImageId);
  const activeAudio = assets.find((a) => a.id === activeAudioId && !a.id.startsWith('demo-'));

  const hasText = Boolean(
    preview.sampleText &&
      preview.sampleText.trim().length > 0 &&
      preview.sampleText !== 'TITLE TEXT',
  );
  const hasSubs = Boolean(
    subtitleCues.length > 0 ||
      (preview.subtitleText &&
        preview.subtitleText.trim().length > 0 &&
        preview.subtitleText !== 'Type your subtitle here'),
  );

  // Only show tracks that actually have content added
  const rows: ActiveTrackRow[] = [];
  if (activeVideo) {
    rows.push({ id: 'video', label: 'Video', color: '#0A84FF', previewText: activeVideo.name || 'Video clip' });
  }
  if (activeImage) {
    rows.push({ id: 'image', label: 'Photo', color: '#30D158', previewText: activeImage.name || 'Photo layer' });
  }
  if (hasText) {
    rows.push({ id: 'text', label: 'Text', color: '#FF9F0A', previewText: preview.sampleText.trim() });
  }
  if (hasSubs) {
    rows.push({
      id: 'subtitle',
      label: 'Subs',
      color: '#BF5AF2',
      previewText: subtitleCues.length > 0 ? `${subtitleCues.length} captions` : preview.subtitleText.trim(),
    });
  }
  if (shapes.length > 0) {
    rows.push({
      id: 'shape',
      label: 'Shape',
      color: '#64D2FF',
      previewText: `${shapes.length} shape${shapes.length > 1 ? 's' : ''}`,
    });
  }
  if (activeAudio) {
    rows.push({ id: 'audio', label: 'Voice', color: '#FF453A', previewText: activeAudio.name || 'Audio track' });
  }

  const scrubFromClientX = (clientX: number) => {
    const el = barRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    setTime(Number((ratio * totalDur).toFixed(2)));
  };

  const onScrubStart = (e: any) => {
    e.currentTarget?.setPointerCapture?.(e.pointerId);
    scrubFromClientX(e.clientX);
  };
  const onScrubMove = (e: any) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    if (!e.currentTarget?.hasPointerCapture?.(e.pointerId)) return;
    scrubFromClientX(e.clientX);
  };

  return (
    <div
      className="mx-2 mb-1.5 flex shrink-0 flex-col gap-1.5 rounded-2xl border p-2"
      style={{
        borderColor: 'var(--hzf-border)',
        backgroundColor: 'var(--hzf-surface)',
        backdropFilter: 'blur(24px) saturate(190%)',
        WebkitBackdropFilter: 'blur(24px) saturate(190%)',
      }}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={togglePlay}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full cursor-pointer"
          style={{
            backgroundColor: 'var(--hzf-accent)',
            color: 'var(--hzf-accent-ink, #FFFFFF)',
          }}
          title={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
        </button>

        <div
          ref={barRef}
          onPointerDown={onScrubStart}
          onPointerMove={onScrubMove}
          className="relative h-6 flex-1 cursor-ew-resize touch-none select-none overflow-hidden rounded-full border"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface-alt)',
          }}
        >
          <div className="pointer-events-none flex h-full items-center justify-between px-2.5 text-[9px] font-medium tabular-nums" style={{ color: 'var(--hzf-text-muted)' }}>
            <span>0.0s</span>
            <span>{(totalDur / 2).toFixed(1)}s</span>
            <span>{totalDur.toFixed(1)}s</span>
          </div>

          <div
            className="pointer-events-none absolute top-0 bottom-0 w-0.5"
            style={{
              left: `${playheadPct}%`,
              backgroundColor: 'var(--hzf-accent)',
              boxShadow: '0 0 8px var(--hzf-accent)',
            }}
          />
        </div>

        <span className="w-10 shrink-0 text-right text-[10px] font-bold tabular-nums" style={{ color: 'var(--hzf-text)' }}>
          {currentTime.toFixed(1)}s
        </span>
      </div>

      {rows.length === 0 ? (
        <button
          type="button"
          onClick={() => setMobileTab('media')}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed py-2 text-[10px] font-semibold cursor-pointer"
          style={{
            borderColor: 'var(--hzf-border)',
            color: 'var(--hzf-text-muted)',
          }}
        >
          <Plus className="h-3 w-3" /> Import video, photo, or add text to appear on timeline
        </button>
      ) : (
        <div className="flex max-h-28 flex-col gap-1 overflow-y-auto">
          {rows.map((row) => {
            const rowKfs = keyframes.filter((k) => k.target === row.id);
            const hasMulti = rowKfs.length >= 2;
            return (
              <div key={row.id} className="flex items-center gap-1.5">
                <span className="w-10 shrink-0 text-[9px] font-semibold" style={{ color: row.color }}>
                  {row.label}
                </span>

                <div
                  className="relative flex h-5 flex-1 items-center overflow-hidden rounded-lg border px-2"
                  style={{
                    borderColor: `${row.color}55`,
                    backgroundColor: `${row.color}18`,
                  }}
                >
                  <span className="pointer-events-none truncate text-[9px] font-medium" style={{ color: 'var(--hzf-text)' }}>
                    {row.previewText}
                  </span>

                  {rowKfs.map((kf) => {
                    const leftPct = Math.max(2, Math.min(98, (kf.time / totalDur) * 100));
                    const kfColor = hasMulti ? '#0A84FF' : '#FF9F0A';
                    return (
                      <button
                        key={kf.id}
                        type="button"
                        onClick={() => setTime(kf.time)}
                        title={`${kf.prop} at ${kf.time.toFixed(1)}s`}
                        className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1px] cursor-pointer"
                        style={{
                          left: `${leftPct}%`,
                          backgroundColor: kfColor,
                          border: '1px solid #FFFFFF',
                          boxShadow: hasMulti ? '0 0 6px rgba(10,132,255,0.9)' : undefined,
                        }}
                      />
                    );
                  })}

                  <div
                    className="pointer-events-none absolute top-0 bottom-0 w-px"
                    style={{
                      left: `${playheadPct}%`,
                      backgroundColor: 'var(--hzf-accent)',
                      opacity: 0.75,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
