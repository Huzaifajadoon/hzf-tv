import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useKeyframeStore } from '../../stores/keyframeStore';
import type { KeyframeTarget } from '../../stores/keyframeStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { getEffectiveSegments, useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';

interface ActiveTrackRow {
  rowKey: string;
  target: KeyframeTarget;
  label: string;
  color: string;
  previewText: string;
  isEmptyVideo?: boolean;
  cueBlocks?: { id: string; start: number; end: number; text: string }[];
}

const PROP_LABELS: Record<string, string> = {
  scale: 'Zoom',
  x: 'Left/Right',
  y: 'Up/Down',
  rotate: 'Rotate',
  opacity: 'Opacity',
  volume: 'Volume',
  cropTop: 'Crop Top',
  cropBottom: 'Crop Bottom',
  cropLeft: 'Crop Left',
  cropRight: 'Crop Right',
  size: 'Size',
};

export function SmartTimeline() {
  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);

  const preview = useTimelineStore((s) => s.layerPreview);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);
  const segments = useTimelineStore((s) => s.segments);
  const selectedSegmentId = useTimelineStore((s) => s.selectedSegmentId);
  const selectSegment = useTimelineStore((s) => s.selectSegment);
  const splitAtTime = useTimelineStore((s) => s.splitAtTime);
  const trimStartTo = useTimelineStore((s) => s.trimStartTo);
  const trimEndTo = useTimelineStore((s) => s.trimEndTo);
  const toggleSegmentDeleted = useTimelineStore((s) => s.toggleSegmentDeleted);
  const resetCuts = useTimelineStore((s) => s.resetCuts);

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const removeKeyframe = useKeyframeStore((s) => s.removeKeyframe);
  const shapes = useKeyframeStore((s) => s.shapes);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const setTime = usePlaybackStore((s) => s.setTime);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const barRef = useRef<HTMLDivElement | null>(null);
  const [tip, setTip] = useState<string | null>(null);

  const totalDur = Math.max(1, duration || 15);
  const playheadPct = Math.max(0, Math.min(100, (currentTime / totalDur) * 100));

  const allSegments = getEffectiveSegments(totalDur, segments);
  const keptSeconds = allSegments
    .filter((s) => !s.deleted)
    .reduce((sum, s) => sum + (s.end - s.start), 0);
  const selectedSegment = allSegments.find((s) => s.id === selectedSegmentId) ?? null;
  const hasCuts = segments.length > 0;

  const flashTip = (msg: string) => {
    setTip(msg);
    window.setTimeout(() => setTip((prev) => (prev === msg ? null : prev)), 2500);
  };

  const localVideos = assets.filter((a) => a.type === 'video' && a.isLocal && a.objectUrl);
  const localImages = assets.filter((a) => a.type === 'image' && a.isLocal && a.objectUrl);
  const localAudios = assets.filter((a) => a.type === 'audio' && a.isLocal && a.objectUrl);

  const activeVideo = localVideos.find((a) => a.id === activeVideoId) ?? localVideos[0];
  const activeImage = localImages.find((a) => a.id === activeImageId) ?? localImages[0];
  const activeAudio = localAudios.find((a) => a.id === activeAudioId) ?? localAudios[0];

  const hasText = Boolean(
    preview.sampleText &&
      preview.sampleText.trim().length > 0 &&
      preview.sampleText !== 'TITLE TEXT',
  );
  const hasSubs = Boolean(subtitleCues.length > 0);

  // ALWAYS show 1 Video timeline by default (empty if nothing imported yet);
  // every other row appears ONLY when actually added.
  const rows: ActiveTrackRow[] = [];

  if (activeVideo) {
    rows.push({
      rowKey: `video-${activeVideo.id}`,
      target: 'video',
      label: 'Video',
      color: '#0A84FF',
      previewText: activeVideo.name || 'Video clip',
    });
  } else {
    rows.push({
      rowKey: 'video-empty',
      target: 'video',
      label: 'Video',
      color: '#6B7280',
      previewText: 'Empty — tap to import video',
      isEmptyVideo: true,
    });
  }

  localVideos
    .filter((v) => v.id !== activeVideo?.id)
    .forEach((v, idx) => {
      rows.push({
        rowKey: `video-${v.id}`,
        target: 'video',
        label: `Vid ${idx + 2}`,
        color: '#38BDF8',
        previewText: v.name || `Video ${idx + 2}`,
      });
    });

  if (activeImage) {
    rows.push({
      rowKey: `image-${activeImage.id}`,
      target: 'image',
      label: 'Photo',
      color: '#30D158',
      previewText: activeImage.name || 'Photo layer',
    });
  }

  localImages
    .filter((img) => img.id !== activeImage?.id)
    .forEach((img, idx) => {
      rows.push({
        rowKey: `image-${img.id}`,
        target: 'image',
        label: `Img ${idx + 2}`,
        color: '#34D399',
        previewText: img.name || `Photo ${idx + 2}`,
      });
    });

  if (hasText) {
    rows.push({
      rowKey: 'text-main',
      target: 'text',
      label: 'Text',
      color: '#FF9F0A',
      previewText: preview.sampleText.trim(),
    });
  }

  if (hasSubs) {
    rows.push({
      rowKey: 'subtitle-main',
      target: 'subtitle',
      label: 'Subs',
      color: '#BF5AF2',
      previewText: `${subtitleCues.length} caption${subtitleCues.length > 1 ? 's' : ''}`,
      cueBlocks: subtitleCues,
    });
  }

  shapes.forEach((sh, idx) => {
    rows.push({
      rowKey: `shape-${sh.id}`,
      target: 'shape',
      label: `Shape ${idx + 1}`,
      color: sh.color || '#64D2FF',
      previewText: `${sh.kind.charAt(0).toUpperCase() + sh.kind.slice(1)} shape`,
    });
  });

  if (activeAudio) {
    rows.push({
      rowKey: `audio-${activeAudio.id}`,
      target: 'audio',
      label: 'Voice',
      color: '#FF453A',
      previewText: activeAudio.name || 'Voice track',
    });
  }

  localAudios
    .filter((aud) => aud.id !== activeAudio?.id)
    .forEach((aud, idx) => {
      rows.push({
        rowKey: `audio-${aud.id}`,
        target: 'audio',
        label: `Aud ${idx + 2}`,
        color: '#FB7185',
        previewText: aud.name || `Audio ${idx + 2}`,
      });
    });

  const scrubFromClientX = (clientX: number) => {
    const el = barRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    setTime(Number((ratio * totalDur).toFixed(2)));
  };

  const onScrubStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget?.setPointerCapture?.(e.pointerId);
    scrubFromClientX(e.clientX);
  };
  const onScrubMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    if (!e.currentTarget?.hasPointerCapture?.(e.pointerId)) return;
    scrubFromClientX(e.clientX);
  };

  const sortedKeyframes = [...keyframes].sort((a, b) => a.time - b.time);

  return (
    <div className="mx-2 mb-1.5 flex shrink-0 flex-col gap-2">
      {/* Main Timeline Card */}
      <div
        className="hzf-card flex flex-col gap-1.5 border p-2"
        style={{
          borderRadius: 'var(--hzf-radius-sm)',
          borderColor: 'var(--hzf-border)',
          backgroundColor: 'var(--hzf-surface-alt)',
        }}
      >
        {/* Play + Ruler + Kept Duration */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="flex h-7 w-7 shrink-0 items-center justify-center cursor-pointer"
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
            className="relative h-6 flex-1 cursor-ew-resize touch-none select-none overflow-hidden border"
            style={{
              borderRadius: 'var(--hzf-btn-radius)',
              borderColor: 'var(--hzf-border)',
              backgroundColor: 'var(--hzf-bg)',
            }}
          >
            <div
              className="pointer-events-none flex h-full items-center justify-between px-2 text-[9px] font-medium tabular-nums"
              style={{ color: 'var(--hzf-text-muted)' }}
            >
              <span>0.0s</span>
              <span>Kept {keptSeconds.toFixed(1)}s</span>
              <span>{totalDur.toFixed(1)}s</span>
            </div>
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5"
              style={{ left: `${playheadPct}%`, backgroundColor: 'var(--hzf-playhead)' }}
            />
          </div>

          <span className="w-10 shrink-0 text-right text-[10px] font-bold tabular-nums" style={{ color: 'var(--hzf-text)' }}>
            {currentTime.toFixed(1)}s
          </span>
        </div>

        {/* All Cut / Trim Controls RIGHT INSIDE Timeline */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => {
              const ok = splitAtTime(currentTime, totalDur);
              flashTip(ok ? `Split at ${currentTime.toFixed(1)}s` : 'Move playhead away from edge');
            }}
            className="inline-flex shrink-0 items-center gap-1 border px-2 py-1 text-[10px] font-semibold cursor-pointer"
            style={{
              borderColor: 'var(--hzf-accent)',
              backgroundColor: 'var(--hzf-accent)',
              color: 'var(--hzf-accent-ink, #FFFFFF)',
              boxShadow: 'none',
            }}
          >
            <Scissors className="h-3 w-3" /> Split
          </button>

          <button
            type="button"
            onClick={() => {
              const ok = trimStartTo(currentTime, totalDur);
              flashTip(ok ? `Trimmed start to ${currentTime.toFixed(1)}s` : 'Cannot trim past end');
            }}
            className="inline-flex shrink-0 items-center gap-1 border px-2 py-1 text-[10px] font-semibold cursor-pointer"
            style={{
              borderColor: 'var(--hzf-border)',
              backgroundColor: 'var(--hzf-bg)',
              color: 'var(--hzf-text)',
              boxShadow: 'none',
            }}
          >
            <ArrowLeftToLine className="h-3 w-3" /> Trim Start
          </button>

          <button
            type="button"
            onClick={() => {
              const ok = trimEndTo(currentTime, totalDur);
              flashTip(ok ? `Trimmed end to ${currentTime.toFixed(1)}s` : 'Cannot trim before start');
            }}
            className="inline-flex shrink-0 items-center gap-1 border px-2 py-1 text-[10px] font-semibold cursor-pointer"
            style={{
              borderColor: 'var(--hzf-border)',
              backgroundColor: 'var(--hzf-bg)',
              color: 'var(--hzf-text)',
              boxShadow: 'none',
            }}
          >
            <ArrowRightToLine className="h-3 w-3" /> Trim End
          </button>

          <button
            type="button"
            disabled={!selectedSegment}
            onClick={() => {
              if (!selectedSegment) return;
              const ok = toggleSegmentDeleted(selectedSegment.id, totalDur);
              flashTip(ok ? (selectedSegment.deleted ? 'Restored piece' : 'Cut piece') : 'Keep at least 1 piece');
            }}
            className="inline-flex shrink-0 items-center gap-1 border px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-35"
            style={{
              borderColor: selectedSegment?.deleted ? '#30D158' : '#FF453A',
              backgroundColor: 'var(--hzf-bg)',
              color: selectedSegment?.deleted ? '#30D158' : '#FF453A',
              boxShadow: 'none',
            }}
          >
            {selectedSegment?.deleted ? <Undo2 className="h-3 w-3" /> : <Trash2 className="h-3 w-3" />}
            {selectedSegment?.deleted ? 'Restore' : 'Cut'}
          </button>

          {hasCuts && (
            <button
              type="button"
              onClick={() => {
                resetCuts();
                flashTip('All cuts reset');
              }}
              className="inline-flex shrink-0 items-center gap-1 border px-2 py-1 text-[10px] font-semibold cursor-pointer"
              style={{
                borderColor: 'var(--hzf-border)',
                backgroundColor: 'var(--hzf-bg)',
                color: 'var(--hzf-text-muted)',
                boxShadow: 'none',
              }}
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          )}
        </div>

        {tip && (
          <div className="text-[10px] font-medium" style={{ color: 'var(--hzf-accent)' }}>
            {tip}
          </div>
        )}

        {/* Dynamic Track Rows (starts with 1 empty Video timeline only) */}
        <div className="flex max-h-36 flex-col gap-1 overflow-y-auto pr-0.5">
          {rows.map((row) => {
            const rowKfs = keyframes.filter((k) => k.target === row.target);
            const showSegments = row.rowKey === rows[0].rowKey && allSegments.length > 1;
            return (
              <div key={row.rowKey} className="flex items-center gap-1.5">
                <span className="w-12 shrink-0 truncate text-[9px] font-bold" style={{ color: row.color }}>
                  {row.label}
                </span>

                {row.isEmptyVideo ? (
                  <button
                    type="button"
                    onClick={() => setMobileTab('media')}
                    className="flex h-7 flex-1 items-center justify-center gap-1 border border-dashed text-[10px] font-medium cursor-pointer"
                    style={{
                      borderRadius: 'var(--hzf-radius-sm)',
                      borderColor: 'var(--hzf-border-strong)',
                      backgroundColor: 'transparent',
                      color: 'var(--hzf-text-muted)',
                      boxShadow: 'none',
                    }}
                  >
                    <Plus className="h-3 w-3" /> {row.previewText}
                  </button>
                ) : (
                  <div
                    className="relative flex h-6 flex-1 items-center overflow-hidden border px-2"
                    style={{
                      borderRadius: 'var(--hzf-radius-sm)',
                      borderColor: `${row.color}66`,
                      backgroundColor: `${row.color}1F`,
                    }}
                  >
                    {showSegments ? (
                      allSegments.map((seg, i) => {
                        const left = (seg.start / totalDur) * 100;
                        const width = Math.max(2, ((seg.end - seg.start) / totalDur) * 100);
                        const selected = seg.id === selectedSegmentId;
                        return (
                          <button
                            key={seg.id}
                            type="button"
                            onClick={() => selectSegment(seg.id)}
                            className="absolute top-0.5 bottom-0.5 flex items-center justify-center overflow-hidden border text-[8px] font-bold cursor-pointer"
                            style={{
                              left: `${left}%`,
                              width: `${width}%`,
                              borderRadius: '4px',
                              borderColor: selected ? '#FFFFFF' : seg.deleted ? '#FF453A' : row.color,
                              backgroundColor: seg.deleted ? 'rgba(255,69,58,0.28)' : `${row.color}55`,
                              color: '#FFFFFF',
                              textDecoration: seg.deleted ? 'line-through' : 'none',
                              boxShadow: 'none',
                            }}
                          >
                            #{i + 1}
                          </button>
                        );
                      })
                    ) : row.cueBlocks ? (
                      row.cueBlocks.map((cue) => {
                        const left = Math.max(0, Math.min(100, (cue.start / totalDur) * 100));
                        const width = Math.max(3, Math.min(100 - left, ((cue.end - cue.start) / totalDur) * 100));
                        return (
                          <button
                            key={cue.id}
                            type="button"
                            onClick={() => setTime(cue.start)}
                            title={`${cue.start.toFixed(1)}s: ${cue.text}`}
                            className="absolute top-0.5 bottom-0.5 flex items-center overflow-hidden px-1 text-[8px] font-semibold text-white cursor-pointer"
                            style={{
                              left: `${left}%`,
                              width: `${width}%`,
                              borderRadius: '4px',
                              backgroundColor: row.color,
                              boxShadow: 'none',
                            }}
                          >
                            <span className="truncate">{cue.text}</span>
                          </button>
                        );
                      })
                    ) : (
                      <span className="pointer-events-none truncate text-[10px] font-medium" style={{ color: 'var(--hzf-text)' }}>
                        {row.previewText}
                      </span>
                    )}

                    {/* Tappable Keyframe Diamonds */}
                    {rowKfs.map((kf) => {
                      const leftPct = Math.max(2, Math.min(98, (kf.time / totalDur) * 100));
                      return (
                        <button
                          key={kf.id}
                          type="button"
                          onClick={() => setTime(kf.time)}
                          title={`${PROP_LABELS[kf.prop] ?? kf.prop} at ${kf.time.toFixed(1)}s`}
                          className="absolute top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-pointer"
                          style={{
                            left: `${leftPct}%`,
                            borderRadius: '1px',
                            backgroundColor: '#FF9F0A',
                            border: '1px solid #FFFFFF',
                            boxShadow: 'none',
                          }}
                        />
                      );
                    })}

                    <div
                      className="pointer-events-none absolute top-0 bottom-0 w-px"
                      style={{ left: `${playheadPct}%`, backgroundColor: 'var(--hzf-playhead)' }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Interactive Keyframe Navigator (shows exact timestamp + property + Go + Delete) */}
        {sortedKeyframes.length > 0 && (
          <div className="flex flex-col gap-1 border-t pt-1.5" style={{ borderColor: 'var(--hzf-border)' }}>
            <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: 'var(--hzf-text-muted)' }}>
              Keyframes ({sortedKeyframes.length}) — tap to jump
            </span>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {sortedKeyframes.map((kf) => {
                const isHere = Math.abs(currentTime - kf.time) < 0.1;
                return (
                  <div
                    key={kf.id}
                    className="inline-flex shrink-0 items-center gap-1 border px-2 py-0.5 text-[9px] font-semibold"
                    style={{
                      borderRadius: 'var(--hzf-btn-radius)',
                      borderColor: isHere ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                      backgroundColor: isHere ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                      color: isHere ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setTime(kf.time)}
                      className="cursor-pointer capitalize"
                      style={{ boxShadow: 'none' }}
                    >
                      {kf.target} · {PROP_LABELS[kf.prop] ?? kf.prop} @ {kf.time.toFixed(1)}s
                    </button>
                    <button
                      type="button"
                      onClick={() => removeKeyframe(kf.id)}
                      aria-label="Delete keyframe"
                      className="ml-0.5 opacity-75 cursor-pointer"
                      style={{ boxShadow: 'none' }}
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
