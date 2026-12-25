```react
import { Pause, Play, Plus } from 'lucide-react';
import { useRef } from 'react';
import { useKeyframeStore } from '../../stores/keyframeStore';
import type { KeyframeTarget } from '../../stores/keyframeStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';

interface ActiveTrackRow {
  rowKey: string;
  target: KeyframeTarget;
  label: string;
  color: string;
  previewText: string;
  cueBlocks?: { id: string; start: number; end: number; text: string }[];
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
  const hasSubs = Boolean(
    subtitleCues.length > 0 ||
      (preview.subtitleText &&
        preview.subtitleText.trim().length > 0 &&
        preview.subtitleText !== 'Type your subtitle here'),
  );

  // Dynamically build one row per active media/layer item — empty items never appear
  const rows: ActiveTrackRow[] = [];

  if (activeVideo) {
    rows.push({
      rowKey: `video-${activeVideo.id}`,
      target: 'video',
      label: 'Video',
      color: '#0A84FF',
      previewText: activeVideo.name || 'Video clip',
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
      previewText:
        subtitleCues.length > 0
          ? `${subtitleCues.length} caption${subtitleCues.length > 1 ? 's' : ''}`
          : preview.subtitleText.trim(),
      cueBlocks: subtitleCues.length > 0 ? subtitleCues : undefined,
    });
  }

  // Every individual shape overlay gets its own timeline row
  shapes.forEach((sh, idx) => {
    rows.push({
      rowKey: `shape-${sh.id}`,
      target: 'shape',
      label: `Shape ${idx + 1}`,
      color: sh.color || '#64D2FF',
      previewText: `${sh.kind.charAt(0).toUpperCase() + sh.kind.slice(1)} overlay`,
    });
  });

  if (activeAudio) {
    rows.push({
      rowKey: `audio-${activeAudio.id}`,
      target: 'audio',
      label: 'Voice',
      color: '#FF453A',
      previewText: activeAudio.name || 'Voice / Audio track',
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

  return (
    <div
      className="hzf-card mx-2 mb-1.5 flex shrink-0 flex-col gap-1.5 border p-2.5"
      style={{
        borderRadius: 'var(--hzf-radius-sm)',
        borderColor: 'var(--hzf-border)',
        backgroundColor: 'var(--hzf-surface-alt)',
      }}
    >
      {/* Play + Scrub Ruler */}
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
            className="pointer-events-none flex h-full items-center justify-between px-2.5 text-[9px] font-medium tabular-nums"
            style={{ color: 'var(--hzf-text-muted)' }}
          >
            <span>0.0s</span>
            <span>{(totalDur / 2).toFixed(1)}s</span>
            <span>{totalDur.toFixed(1)}s</span>
          </div>

          <div
            className="pointer-events-none absolute top-0 bottom-0 w-0.5"
            style={{
              left: `${playheadPct}%`,
              backgroundColor: 'var(--hzf-playhead)',
            }}
          />
        </div>

        <span className="w-10 shrink-0 text-right text-[10px] font-bold tabular-nums" style={{ color: 'var(--hzf-text)' }}>
          {currentTime.toFixed(1)}s
        </span>
      </div>

      {/* Dynamic Multi-Track Rows */}
      {rows.length === 0 ? (
        <button
          type="button"
          onClick={() => setMobileTab('media')}
          className="flex items-center justify-center gap-1.5 border border-dashed py-3 text-[11px] font-semibold cursor-pointer"
          style={{
            borderRadius: 'var(--hzf-radius-sm)',
            borderColor: 'var(--hzf-border-strong)',
            color: 'var(--hzf-text-muted)',
            backgroundColor: 'transparent',
            boxShadow: 'none',
          }}
        >
          <Plus className="h-3.5 w-3.5" /> Import a clip, photo, voice, or add text to start timeline
        </button>
      ) : (
        <div className="flex max-h-40 flex-col gap-1.5 overflow-y-auto pr-0.5">
          {rows.map((row) => {
            const rowKfs = keyframes.filter((k) => k.target === row.target);
            return (
              <div key={row.rowKey} className="flex items-center gap-1.5">
                <span className="w-12 shrink-0 truncate text-[9px] font-bold" style={{ color: row.color }}>
                  {row.label}
                </span>

                <div
                  className="relative flex h-6 flex-1 items-center overflow-hidden border px-2"
                  style={{
                    borderRadius: 'var(--hzf-radius-sm)',
                    borderColor: `${row.color}66`,
                    backgroundColor: `${row.color}1F`,
                  }}
                >
                  {row.cueBlocks ? (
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

                  {rowKfs.map((kf) => {
                    const leftPct = Math.max(2, Math.min(98, (kf.time / totalDur) * 100));
                    return (
                      <button
                        key={kf.id}
                        type="button"
                        onClick={() => setTime(kf.time)}
                        title={`${kf.prop} at ${kf.time.toFixed(1)}s`}
                        className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-pointer"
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
                    style={{
                      left: `${playheadPct}%`,
                      backgroundColor: 'var(--hzf-playhead)',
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
```
