```react
import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Trash2,
  Undo2,
} from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useRef, useState } from 'react';
import { usePlaybackStore } from '../../stores/playbackStore';
import { getEffectiveSegments, useTimelineStore } from '../../stores/timelineStore';

export function TimelinePanel() {
  const segments = useTimelineStore((s) => s.segments);
  const selectedSegmentId = useTimelineStore((s) => s.selectedSegmentId);
  const selectSegment = useTimelineStore((s) => s.selectSegment);
  const splitAtTime = useTimelineStore((s) => s.splitAtTime);
  const trimStartTo = useTimelineStore((s) => s.trimStartTo);
  const trimEndTo = useTimelineStore((s) => s.trimEndTo);
  const toggleSegmentDeleted = useTimelineStore((s) => s.toggleSegmentDeleted);
  const resetCuts = useTimelineStore((s) => s.resetCuts);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setTime = usePlaybackStore((s) => s.setTime);

  const [tip, setTip] = useState<string | null>(null);
  const isScrubbingRef = useRef(false);

  const safeDuration = Math.max(0.5, duration);
  const pct = Math.max(0, Math.min(100, (currentTime / safeDuration) * 100));

  const allSegments = getEffectiveSegments(safeDuration, segments);
  const keptSeconds = allSegments
    .filter((s) => !s.deleted)
    .reduce((sum, s) => sum + (s.end - s.start), 0);
  const hasCuts = segments.length > 0;
  const selectedSegment = allSegments.find((s) => s.id === selectedSegmentId) ?? null;

  const flashTip = (msg: string) => {
    setTip(msg);
    window.setTimeout(() => setTip((prev) => (prev === msg ? null : prev)), 2500);
  };

  const scrubFromClientX = (el: HTMLElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setTime(Number((ratio * safeDuration).toFixed(2)));
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    isScrubbingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubFromClientX(e.currentTarget, e.clientX);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    scrubFromClientX(e.currentTarget, e.clientX);
  };

  const handlePointerUp = () => {
    isScrubbingRef.current = false;
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-xs">
      {/* Top Status Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex h-8 w-8 items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--hzf-accent)',
              color: 'var(--hzf-accent-ink, #FFFFFF)',
            }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
          </button>
          <div>
            <div className="text-xs font-bold tabular-nums">
              {currentTime.toFixed(2)}s / {safeDuration.toFixed(1)}s
            </div>
            <div className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
              Kept: {keptSeconds.toFixed(1)}s · {allSegments.length} piece{allSegments.length > 1 ? 's' : ''}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={!hasCuts}
          onClick={() => {
            resetCuts();
            flashTip('All cuts cleared.');
          }}
          className="inline-flex items-center gap-1 border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-35"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface-alt)',
            color: 'var(--hzf-text-muted)',
            boxShadow: 'none',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" /> Default
        </button>
      </div>

      {/* Big Visual Cut Strip */}
      <div className="flex flex-col gap-1.5">
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative flex h-12 w-full cursor-ew-resize touch-none select-none overflow-hidden border p-1"
          style={{
            borderRadius: 'var(--hzf-radius-sm)',
            borderColor: 'var(--hzf-border-strong)',
            backgroundColor: 'var(--hzf-bg)',
          }}
        >
          {allSegments.map((seg, i) => {
            const left = (seg.start / safeDuration) * 100;
            const width = Math.max(1.5, ((seg.end - seg.start) / safeDuration) * 100);
            const selected = seg.id === selectedSegmentId;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  selectSegment(seg.id);
                }}
                className="absolute top-1 bottom-1 flex items-center justify-center overflow-hidden border text-[10px] font-bold cursor-pointer"
                style={{
                  left: `${left}%`,
                  width: `${width}%`,
                  borderRadius: 'var(--hzf-radius-sm)',
                  borderColor: selected ? 'var(--hzf-accent)' : seg.deleted ? '#FF453A' : 'var(--hzf-border)',
                  backgroundColor: seg.deleted
                    ? 'rgba(255, 69, 58, 0.22)'
                    : selected
                    ? 'var(--hzf-accent)'
                    : 'var(--hzf-surface-alt)',
                  color: seg.deleted
                    ? '#FF453A'
                    : selected
                    ? 'var(--hzf-accent-ink, #FFFFFF)'
                    : 'var(--hzf-text)',
                  textDecoration: seg.deleted ? 'line-through' : 'none',
                  boxShadow: 'none',
                }}
              >
                <span className="truncate px-1">#{i + 1}</span>
              </button>
            );
          })}

          <div
            className="pointer-events-none absolute top-0 bottom-0 w-0.5"
            style={{
              left: `${pct}%`,
              backgroundColor: 'var(--hzf-playhead)',
            }}
          />
        </div>
        <p className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
          {tip ?? 'Drag the bar to move the playhead. Tap any piece to select, cut, or restore it.'}
        </p>
      </div>

      {/* Primary Cut Actions Grid */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            const ok = splitAtTime(currentTime, safeDuration);
            flashTip(ok ? `Split at ${currentTime.toFixed(1)}s.` : 'Move playhead away from the edge first.');
          }}
          className="inline-flex items-center justify-center gap-1.5 border py-3 text-xs font-bold cursor-pointer"
          style={{
            borderColor: 'var(--hzf-accent)',
            backgroundColor: 'var(--hzf-accent)',
            color: 'var(--hzf-accent-ink, #FFFFFF)',
          }}
        >
          <Scissors className="h-4 w-4" /> Split Here
        </button>

        <button
          type="button"
          disabled={!selectedSegment}
          onClick={() => {
            if (!selectedSegment) return;
            const ok = toggleSegmentDeleted(selectedSegment.id, safeDuration);
            flashTip(
              ok
                ? selectedSegment.deleted
                  ? 'Piece restored.'
                  : 'Piece cut out.'
                : 'At least one piece must stay kept.',
            );
          }}
          className="inline-flex items-center justify-center gap-1.5 border py-3 text-xs font-bold cursor-pointer disabled:opacity-40"
          style={{
            borderColor: selectedSegment?.deleted ? '#30D158' : '#FF453A',
            backgroundColor: 'var(--hzf-surface-alt)',
            color: selectedSegment?.deleted ? '#30D158' : '#FF453A',
            boxShadow: 'none',
          }}
        >
          {selectedSegment?.deleted ? <Undo2 className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
          {selectedSegment?.deleted ? 'Restore Piece' : 'Cut Piece'}
        </button>

        <button
          type="button"
          onClick={() => {
            const ok = trimStartTo(currentTime, safeDuration);
            flashTip(ok ? `Trimmed start to ${currentTime.toFixed(1)}s.` : 'Cannot trim past the end.');
          }}
          className="inline-flex items-center justify-center gap-1.5 border py-2.5 text-[11px] font-semibold cursor-pointer"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface-alt)',
            color: 'var(--hzf-text)',
            boxShadow: 'none',
          }}
        >
          <ArrowLeftToLine className="h-3.5 w-3.5" /> Trim Start
        </button>

        <button
          type="button"
          onClick={() => {
            const ok = trimEndTo(currentTime, safeDuration);
            flashTip(ok ? `Trimmed end to ${currentTime.toFixed(1)}s.` : 'Cannot trim before the start.');
          }}
          className="inline-flex items-center justify-center gap-1.5 border py-2.5 text-[11px] font-semibold cursor-pointer"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface-alt)',
            color: 'var(--hzf-text)',
            boxShadow: 'none',
          }}
        >
          <ArrowRightToLine className="h-3.5 w-3.5" /> Trim End
        </button>
      </div>
    </div>
  );
}

export default TimelinePanel;
```
