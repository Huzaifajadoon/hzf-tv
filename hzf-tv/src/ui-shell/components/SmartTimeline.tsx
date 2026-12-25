import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Eye,
  EyeOff,
  Lock,
  Unlock,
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
  x: 'Move X',
  y: 'Move Y',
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
  const tracks = useTimelineStore((s) => s.tracks);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);
  const selectTrack = useTimelineStore((s) => s.selectTrack);

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const removeKeyframe = useKeyframeStore((s) => s.removeKeyframe);
  const shapes = useKeyframeStore((s) => s.shapes);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const setTime = usePlaybackStore((s) => s.setTime);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const lanesRef = useRef<HTMLDivElement | null>(null);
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
    window.setTimeout(() => setTip((prev) => (prev === msg ? null : prev)), 2200);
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

  // Clean multi-track stack: 1 Video row always, other rows ONLY when added
  const rows: ActiveTrackRow[] = [
    activeVideo
      ? {
          rowKey: `video-${activeVideo.id}`,
          target: 'video',
          label: 'Video',
          color: '#0A84FF',
          previewText: activeVideo.name || 'Video clip',
        }
      : {
          rowKey: 'video-empty',
          target: 'video',
          label: 'Video',
          color: '#0A84FF',
          previewText: 'Tap to import video',
          isEmptyVideo: true,
        },
  ];

  if (activeImage) {
    rows.push({
      rowKey: `img-${activeImage.id}`,
      target: 'image',
      label: 'Photo',
      color: '#30D158',
      previewText: activeImage.name || 'Photo layer',
    });
  }
  if (hasText) {
    rows.push({
      rowKey: 'text-title',
      target: 'text',
      label: 'Title',
      color: '#FF9F0A',
      previewText: preview.sampleText.trim(),
    });
  }
  if (subtitleCues.length > 0) {
    rows.push({
      rowKey: 'subs-cues',
      target: 'subtitle',
      label: 'Subs',
      color: '#D4AF5A',
      previewText: `${subtitleCues.length} caption${subtitleCues.length > 1 ? 's' : ''}`,
      cueBlocks: subtitleCues,
    });
  }
  shapes.forEach((sh, idx) => {
    rows.push({
      rowKey: `shape-${sh.id}`,
      target: 'shape',
      label: `Shape ${idx + 1}`,
      color: sh.color || '#BF5AF2',
      previewText: `${sh.kind.charAt(0).toUpperCase() + sh.kind.slice(1)} shape`,
    });
  });
  if (activeAudio) {
    rows.push({
      rowKey: `aud-${activeAudio.id}`,
      target: 'audio',
      label: 'Audio',
      color: '#FF375F',
      previewText: activeAudio.name || 'Audio track',
    });
  }

  const scrubAt = (clientX: number) => {
    if (!lanesRef.current) return;
    const rect = lanesRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    setTime(Number((ratio * totalDur).toFixed(2)));
  };

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
    pct: r * 100,
    label: `${(r * totalDur).toFixed(1)}s`,
  }));

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2.5 text-xs">
      {/* Compact Pro Transport + Cut Bar */}
      <div className="hzf-glass-card flex shrink-0 items-center justify-between gap-1.5 px-2 py-1.5">
        <button
          type="button"
          onClick={togglePlay}
          className="hzf-glass-pill-active inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
        </button>

        <div className="flex flex-1 items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              const ok = splitAtTime(currentTime, totalDur);
              flashTip(ok ? `Split at ${currentTime.toFixed(1)}s` : 'Move playhead inside a clip to split');
            }}
            className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2.5 py-1.5 text-[10px] font-semibold"
          >
            <Scissors className="h-3 w-3" /> Split
          </button>
          <button
            type="button"
            onClick={() => {
              const ok = trimStartTo(currentTime, totalDur);
              flashTip(ok ? 'Trimmed start' : 'Cannot trim everything');
            }}
            className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2 py-1.5 text-[10px] font-semibold"
          >
            <ArrowLeftToLine className="h-3 w-3" /> Start
          </button>
          <button
            type="button"
            onClick={() => {
              const ok = trimEndTo(currentTime, totalDur);
              flashTip(ok ? 'Trimmed end' : 'Cannot trim everything');
            }}
            className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2 py-1.5 text-[10px] font-semibold"
          >
            <ArrowRightToLine className="h-3 w-3" /> End
          </button>
          {selectedSegment && (
            <button
              type="button"
              onClick={() => toggleSegmentDeleted(selectedSegment.id, totalDur)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-red-500/80 px-2.5 py-1.5 text-[10px] font-semibold text-white"
            >
              {selectedSegment.deleted ? <Undo2 className="h-3 w-3" /> : <Trash2 className="h-3 w-3" />}
              {selectedSegment.deleted ? 'Restore' : 'Cut'}
            </button>
          )}
          {hasCuts && (
            <button
              type="button"
              onClick={() => {
                resetCuts();
                flashTip('All cuts cleared');
              }}
              className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2 py-1.5 text-[10px] font-semibold"
              title="Reset cuts"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>

        <span className="shrink-0 tabular-nums text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
          {currentTime.toFixed(1)}s / {keptSeconds.toFixed(1)}s
        </span>
      </div>

      {tip && (
        <div
          className="shrink-0 rounded-full px-3 py-1 text-center text-[10px] font-semibold"
          style={{ backgroundColor: 'rgba(10,132,255,0.2)', color: '#A6D1FF' }}
        >
          {tip}
        </div>
      )}

      {/* Real DaVinci / CapCut Multi-Track Timeline with Full-Height Playhead */}
      <div className="hzf-glass-card flex flex-col gap-1.5 p-2.5">
        <div className="flex items-start gap-2">
          {/* Track Labels Column with Eye & Lock */}
          <div className="flex w-[78px] shrink-0 flex-col gap-1.5 pt-5">
            {rows.map((row) => {
              const trackId =
                row.target === 'video'
                  ? 'trk-video'
                  : row.target === 'image'
                    ? 'trk-image'
                    : row.target === 'text'
                      ? 'trk-text'
                      : row.target === 'subtitle'
                        ? 'trk-subtitle'
                        : row.target === 'audio'
                          ? 'trk-audio'
                          : null;
              const trk = trackId ? tracks.find((t) => t.id === trackId) : undefined;
              return (
                <div
                  key={`lbl-${row.rowKey}`}
                  onClick={() => trackId && selectTrack(trackId)}
                  className="flex h-9 cursor-pointer items-center justify-between gap-1 pr-0.5 text-[10px] font-semibold"
                  style={{ color: row.color }}
                >
                  <span className="truncate">{row.label}</span>
                  {trk && (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTrackFlag(trk.id, 'hidden');
                        }}
                        title={trk.hidden ? 'Show layer' : 'Hide layer'}
                        className="cursor-pointer rounded p-0.5 hover:bg-white/10"
                        style={{ color: trk.hidden ? '#FF9F0A' : 'var(--hzf-text-muted)' }}
                      >
                        {trk.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTrackFlag(trk.id, 'locked');
                        }}
                        title={trk.locked ? 'Unlock layer' : 'Lock layer'}
                        className="cursor-pointer rounded p-0.5 hover:bg-white/10"
                        style={{ color: trk.locked ? 'var(--hzf-accent)' : 'var(--hzf-text-muted)' }}
                      >
                        {trk.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Scrubbable Lanes + Ruler + Yellow Playhead */}
          <div
            ref={lanesRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              scrubAt(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) scrubAt(e.clientX);
            }}
            className="relative flex min-w-0 flex-1 touch-none flex-col gap-1.5 select-none"
          >
            {/* Time Ruler */}
            <div className="relative h-4 w-full border-b border-white/10">
              {ticks.map((tk) => (
                <span
                  key={tk.label}
                  className="absolute top-0 text-[9px] tabular-nums"
                  style={{
                    left: `${tk.pct === 0 ? 3 : tk.pct === 100 ? 90 : tk.pct - 3}%`,
                    color: 'var(--hzf-text-muted)',
                  }}
                >
                  {tk.label}
                </span>
              ))}
            </div>

            {/* Track Bars */}
            {rows.map((row) => {
              const rowKfs = keyframes.filter((k) => k.target === row.target);
              return (
                <div
                  key={row.rowKey}
                  className="relative flex h-9 w-full items-center overflow-hidden rounded-xl border"
                  style={{
                    borderColor: row.isEmptyVideo ? 'rgba(255,255,255,0.2)' : `${row.color}66`,
                    borderStyle: row.isEmptyVideo ? 'dashed' : 'solid',
                    backgroundColor: row.isEmptyVideo ? 'rgba(255,255,255,0.03)' : `${row.color}1C`,
                  }}
                >
                  {row.isEmptyVideo ? (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => setMobileTab('media')}
                      className="flex h-full w-full cursor-pointer items-center justify-center gap-1 text-[10px] font-medium"
                      style={{ color: 'var(--hzf-text-muted)' }}
                    >
                      <Plus className="h-3 w-3" /> {row.previewText}
                    </button>
                  ) : row.target === 'video' && allSegments.length > 1 ? (
                    <div className="flex h-full w-full gap-0.5 p-0.5">
                      {allSegments.map((seg) => {
                        const pct = ((seg.end - seg.start) / totalDur) * 100;
                        const isSel = selectedSegmentId === seg.id;
                        return (
                          <button
                            key={seg.id}
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() => selectSegment(seg.id)}
                            className="h-full cursor-pointer rounded-lg border text-[9px] font-semibold"
                            style={{
                              width: `${Math.max(4, pct)}%`,
                              opacity: seg.deleted ? 0.28 : 1,
                              borderColor: isSel ? '#FFFFFF' : `${row.color}99`,
                              backgroundColor: seg.deleted ? '#FF3B30' : `${row.color}55`,
                              color: '#FFFFFF',
                              textDecoration: seg.deleted ? 'line-through' : 'none',
                            }}
                          >
                            {seg.deleted ? 'CUT' : `${(seg.end - seg.start).toFixed(1)}s`}
                          </button>
                        );
                      })}
                    </div>
                  ) : row.cueBlocks && row.cueBlocks.length > 0 ? (
                    <div className="relative h-full w-full">
                      {row.cueBlocks.map((c) => {
                        const left = (c.start / totalDur) * 100;
                        const width = Math.max(3, ((c.end - c.start) / totalDur) * 100);
                        return (
                          <div
                            key={c.id}
                            className="absolute top-1 bottom-1 truncate rounded-md px-1.5 text-[9px] leading-6 font-medium text-white"
                            style={{ left: `${left}%`, width: `${width}%`, backgroundColor: `${row.color}88` }}
                          >
                            {c.text}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <span className="truncate px-2.5 text-[10px] font-medium text-white/90">
                      {row.previewText}
                    </span>
                  )}

                  {/* Keyframe Diamonds Directly On The Track */}
                  {rowKfs.map((kf) => (
                    <button
                      key={kf.id}
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        setTime(kf.time);
                        flashTip(`${row.label} · ${PROP_LABELS[kf.prop] ?? kf.prop} @ ${kf.time.toFixed(1)}s`);
                      }}
                      title={`${row.label} · ${PROP_LABELS[kf.prop] ?? kf.prop} @ ${kf.time.toFixed(1)}s`}
                      className="absolute top-1/2 z-20 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-pointer border border-black/60"
                      style={{
                        left: `${Math.max(2, Math.min(98, (kf.time / totalDur) * 100))}%`,
                        backgroundColor: '#FFD60A',
                      }}
                    />
                  ))}
                </div>
              );
            })}

            {/* Full-Height Yellow Playhead Line */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-30 w-[2px] -translate-x-1/2"
              style={{
                left: `${playheadPct}%`,
                backgroundColor: 'var(--hzf-playhead)',
                boxShadow: '0 0 8px rgba(255, 214, 10, 0.7)',
              }}
            >
              <span
                className="absolute -top-0.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full"
                style={{ backgroundColor: 'var(--hzf-playhead)' }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Keyframe Navigator (ONLY shown when keyframes exist) */}
      {keyframes.length > 0 && (
        <div className="hzf-glass-card flex flex-col gap-1.5 p-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--hzf-text-muted)' }}>
            Keyframes ({keyframes.length}) — tap to jump
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[...keyframes]
              .sort((a, b) => a.time - b.time)
              .map((kf) => (
                <div
                  key={kf.id}
                  className="hzf-glass-pill inline-flex items-center gap-1 py-1 pl-2 pr-1 text-[10px] font-semibold"
                >
                  <button
                    type="button"
                    onClick={() => setTime(kf.time)}
                    className="cursor-pointer"
                  >
                    ◆ {kf.target} · {PROP_LABELS[kf.prop] ?? kf.prop} @ {kf.time.toFixed(1)}s
                  </button>
                  <button
                    type="button"
                    onClick={() => removeKeyframe(kf.id)}
                    className="cursor-pointer rounded-full p-0.5 opacity-70 hover:opacity-100"
                    title="Delete keyframe"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default SmartTimeline;
