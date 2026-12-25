import {
  Eye,
  EyeOff,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useRef, useState } from 'react';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { getEffectiveSegments, useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';

export function TimelinePanel() {
  const tracks = useTimelineStore((s) => s.tracks);
  const selectedTrackId = useTimelineStore((s) => s.selectedTrackId);
  const layerPreview = useTimelineStore((s) => s.layerPreview);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);
  const segments = useTimelineStore((s) => s.segments);
  const selectedSegmentId = useTimelineStore((s) => s.selectedSegmentId);
  const selectTrack = useTimelineStore((s) => s.selectTrack);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);
  const selectSegment = useTimelineStore((s) => s.selectSegment);
  const splitAtTime = useTimelineStore((s) => s.splitAtTime);
  const trimStartTo = useTimelineStore((s) => s.trimStartTo);
  const trimEndTo = useTimelineStore((s) => s.trimEndTo);
  const toggleSegmentDeleted = useTimelineStore((s) => s.toggleSegmentDeleted);
  const resetCuts = useTimelineStore((s) => s.resetCuts);

  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);

  const activeVideo = assets.find((a) => a.id === activeVideoId && a.objectUrl);
  const activeImage = assets.find((a) => a.id === activeImageId && a.objectUrl);
  const activeAudio = assets.find((a) => a.id === activeAudioId && a.objectUrl);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setTime = usePlaybackStore((s) => s.setTime);

  const waveformStyle = useUiStore((s) => s.theme.waveformStyle);
  const [tip, setTip] = useState<string | null>(null);

  const safeDuration = Math.max(0.5, duration);
  const pct = Math.max(0, Math.min(100, (currentTime / safeDuration) * 100));
  const isScrubbingRef = useRef(false);

  const allSegments = getEffectiveSegments(safeDuration, segments);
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
    setTime(ratio * safeDuration);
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

  const clipWidth = (itemDuration?: number) => {
    if (!itemDuration || itemDuration <= 0) return '100%';
    return `${Math.max(12, Math.min(100, (itemDuration / safeDuration) * 100))}%`;
  };

  return (
    <div className="flex h-full flex-col overflow-hidden text-xs">
      {/* Header + Mini Play */}
      <div
        className="flex items-center justify-between border-b px-2.5 py-1.5"
        style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full cursor-pointer"
            style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 translate-x-[1px]" />}
          </button>
          <span className="font-medium" style={{ color: 'var(--hzf-text)' }}>
            Cut & Tracks
          </span>
        </div>
        <span className="font-mono text-[11px] tabular-nums">
          {currentTime.toFixed(2)}s / {safeDuration.toFixed(1)}s
        </span>
      </div>

      {/* Cut / Split Toolbar */}
      <div
        className="flex flex-wrap items-center gap-1 border-b px-2 py-1.5 text-[11px]"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <button
          type="button"
          onClick={() => {
            const ok = splitAtTime(currentTime, safeDuration);
            flashTip(ok ? `Split at ${currentTime.toFixed(1)}s. Tap a piece to remove it.` : 'Move blue line away from the edge first.');
          }}
          className="inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold cursor-pointer"
          style={{ borderColor: 'var(--hzf-accent)', backgroundColor: 'var(--hzf-bg)', color: 'var(--hzf-accent)' }}
        >
          <Scissors className="h-3 w-3" /> Split
        </button>

        <button
          type="button"
          onClick={() => {
            const ok = trimStartTo(currentTime, safeDuration);
            flashTip(ok ? 'Cut everything before the blue line.' : 'Cannot cut the whole clip.');
          }}
          className="rounded border px-2 py-1 font-medium cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)' }}
        >
          Cut Left
        </button>

        <button
          type="button"
          onClick={() => {
            const ok = trimEndTo(currentTime, safeDuration);
            flashTip(ok ? 'Cut everything after the blue line.' : 'Cannot cut the whole clip.');
          }}
          className="rounded border px-2 py-1 font-medium cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)' }}
        >
          Cut Right
        </button>

        {selectedSegment && (
          <button
            type="button"
            onClick={() => {
              const ok = toggleSegmentDeleted(selectedSegment.id, safeDuration);
              if (!ok) flashTip('Keep at least one piece of the clip.');
            }}
            className="inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold cursor-pointer"
            style={{
              borderColor: selectedSegment.deleted ? '#22C55E' : '#EF4444',
              color: selectedSegment.deleted ? '#22C55E' : '#EF4444',
              backgroundColor: 'var(--hzf-bg)',
            }}
          >
            <Trash2 className="h-3 w-3" />
            {selectedSegment.deleted ? 'Restore' : 'Remove Piece'}
          </button>
        )}

        {hasCuts && (
          <button
            type="button"
            onClick={() => {
              resetCuts();
              flashTip('All cuts cleared.');
            }}
            className="ml-auto inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] cursor-pointer"
            style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
          >
            <RotateCcw className="h-2.5 w-2.5" /> Reset Cuts
          </button>
        )}
      </div>

      {tip && (
        <div
          className="border-b px-3 py-1 text-[10px]"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'color-mix(in srgb, var(--hzf-accent) 12%, var(--hzf-surface))',
          }}
        >
          {tip}
        </div>
      )}

      {/* Scrubbable Time Ruler */}
      <div
        className="flex border-b text-[10px]"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div
          className="w-36 shrink-0 border-r px-2 py-1 sm:w-52"
          style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
        >
          Drag to move line
        </div>
        <div
          className="relative flex-1 cursor-ew-resize select-none px-2 py-1 font-mono tabular-nums"
          style={{ color: 'var(--hzf-text-muted)', touchAction: 'none' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <div className="flex justify-between">
            <span>0.0s</span>
            <span>{(safeDuration / 2).toFixed(1)}s</span>
            <span>{safeDuration.toFixed(1)}s</span>
          </div>
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-[2px]"
            style={{ left: `${pct}%`, backgroundColor: 'var(--hzf-playhead)' }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {tracks.map((trk) => {
          const active = trk.id === selectedTrackId;
          const isRealVideo = trk.kind === 'video' && Boolean(activeVideo);
          const isRealImage = trk.kind === 'image' && Boolean(activeImage);
          const isRealAudio = trk.kind === 'audio' && Boolean(activeAudio);
          const isCutTrack = trk.kind === 'video' || (trk.kind === 'audio' && !activeVideo && isRealAudio);
          const isEmptyMedia =
            (trk.kind === 'video' && !activeVideo && !hasCuts) ||
            (trk.kind === 'image' && !activeImage) ||
            (trk.kind === 'audio' && !activeAudio);

          const bars =
            isRealAudio && activeAudio?.waveform
              ? activeAudio.waveform
              : Array.from({ length: 42 }).map((_, i) => 22 + ((i * 37) % 62));

          let width = '76%';
          if (trk.kind === 'video') width = isRealVideo ? clipWidth(activeVideo?.durationSec) : '100%';
          else if (trk.kind === 'image') width = '100%';
          else if (trk.kind === 'audio') width = isRealAudio ? clipWidth(activeAudio?.durationSec) : '100%';

          let label = `${trk.blendMode} • ${trk.opacity}%`;
          if (trk.kind === 'subtitle') {
            label = subtitleCues.length > 0 ? `${subtitleCues.length} timed lines` : layerPreview.subtitleText || label;
          } else if (trk.kind === 'text') label = layerPreview.sampleText || label;
          else if (trk.kind === 'video') label = activeVideo ? activeVideo.name : 'Main timeline';
          else if (trk.kind === 'image') label = activeImage ? activeImage.name : 'Empty — import photo in Media';
          else if (trk.kind === 'audio') label = activeAudio ? activeAudio.name : 'Empty — import audio in Media';
          else if (trk.kind === 'music') label = 'Music stem slot';

          return (
            <div
              key={trk.id}
              onClick={() => selectTrack(trk.id)}
              className="flex items-center border-b cursor-pointer"
              style={{
                borderColor: 'var(--hzf-border)',
                backgroundColor: active
                  ? 'color-mix(in srgb, var(--hzf-accent) 10%, var(--hzf-surface))'
                  : 'var(--hzf-surface)',
                opacity: trk.hidden ? 0.5 : 1,
              }}
            >
              {/* Track Header */}
              <div
                className="flex w-36 shrink-0 items-center justify-between gap-1 border-r px-2 py-2 sm:w-52"
                style={{ borderColor: 'var(--hzf-border)' }}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: trk.color }} />
                  <span className="truncate font-medium">{trk.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTrackFlag(trk.id, 'locked');
                    }}
                    className="rounded p-1 hover:opacity-80 cursor-pointer"
                    style={{ color: trk.locked ? 'var(--hzf-accent)' : 'var(--hzf-text-muted)' }}
                  >
                    {trk.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTrackFlag(trk.id, 'hidden');
                    }}
                    className="rounded p-1 hover:opacity-80 cursor-pointer"
                    style={{ color: trk.hidden ? '#F59E0B' : 'var(--hzf-text-muted)' }}
                  >
                    {trk.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  </button>
                  {(trk.kind === 'audio' || trk.kind === 'music' || trk.kind === 'video') && (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTrackFlag(trk.id, 'muted');
                      }}
                      className="rounded p-1 hover:opacity-80 cursor-pointer"
                      style={{ color: trk.muted ? '#EF4444' : 'var(--hzf-text-muted)' }}
                    >
                      {trk.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                    </button>
                  )}
                </div>
              </div>

              {/* Track Lane */}
              <div
                className="relative flex-1 cursor-ew-resize select-none px-2 py-2"
                style={{ touchAction: 'pan-y' }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              >
                {isCutTrack ? (
                  <div className="relative h-7 w-full">
                    {allSegments.map((seg) => {
                      const leftPct = (seg.start / safeDuration) * 100;
                      const segWPct = ((seg.end - seg.start) / safeDuration) * 100;
                      const segSelected = seg.id === selectedSegmentId;
                      return (
                        <button
                          key={seg.id}
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            selectSegment(segSelected ? null : seg.id);
                          }}
                          className="absolute top-0 bottom-0 flex items-center overflow-hidden rounded px-1.5 text-[9px] font-semibold cursor-pointer"
                          style={{
                            left: `${leftPct}%`,
                            width: `calc(${segWPct}% - 2px)`,
                            border: segSelected
                              ? '2px solid #FFFFFF'
                              : seg.deleted
                                ? '1px dashed #EF4444'
                                : `1px solid ${trk.color}`,
                            background: seg.deleted
                              ? 'repeating-linear-gradient(45deg, rgba(239,68,68,0.18), rgba(239,68,68,0.18) 5px, rgba(0,0,0,0.35) 5px, rgba(0,0,0,0.35) 10px)'
                              : `linear-gradient(90deg, ${trk.color}55, ${trk.color}33)`,
                            color: seg.deleted ? '#FCA5A5' : '#FFFFFF',
                            opacity: seg.deleted ? 0.72 : 1,
                          }}
                        >
                                                 {isRealVideo && !seg.deleted && activeVideo?.filmstrip && activeVideo.filmstrip.length > 0 && (
                         <div className="pointer-events-none absolute inset-0 flex overflow-hidden opacity-85">
                           {activeVideo.filmstrip.map((frame, fi) => (
                             <img
                               key={fi}
                               src={frame}
                               alt=""
                               draggable={false}
                               className="h-full flex-1 object-cover"
                             />
                           ))}
                         </div>
                       )}
                       <span className="relative z-10 truncate rounded bg-black/55 px-1 py-0.5">
                         {seg.deleted ? 'CUT' : `${(seg.end - seg.start).toFixed(1)}s`}
                       </span>
                        </button>
                      );
                    })}
                  </div>
                             ) : trk.kind === 'subtitle' && subtitleCues.length > 0 ? (
               <div className="relative h-7 w-full">
                 {subtitleCues.map((cue) => {
                   const leftPct = (cue.start / safeDuration) * 100;
                   const widthPct = Math.max(2, ((cue.end - cue.start) / safeDuration) * 100);
                   return (
                     <button
                       key={cue.id}
                       type="button"
                       onPointerDown={(e) => e.stopPropagation()}
                       onClick={(e) => {
                         e.stopPropagation();
                         setTime(cue.start);
                       }}
                       className="absolute top-0 bottom-0 flex items-center overflow-hidden rounded px-1.5 text-[9px] font-medium text-white cursor-pointer"
                       style={{
                         left: `${leftPct}%`,
                         width: `${widthPct}%`,
                         border: `1px solid ${trk.color}`,
                         background: `linear-gradient(90deg, ${trk.color}66, ${trk.color}40)`,
                       }}
                       title={`${cue.start.toFixed(1)}s - ${cue.end.toFixed(1)}s: ${cue.text}`}
                     >
                       <span className="truncate">{cue.text}</span>
                     </button>
                   );
                 })}
               </div>
             ) : (
                  <div
                    className="relative flex h-7 items-center overflow-hidden rounded px-2 text-[10px] font-medium text-white/90"
                    style={{
                      width,
                      background: isEmptyMedia
                        ? 'transparent'
                        : `linear-gradient(90deg, ${trk.color}55, ${trk.color}33)`,
                      border: isEmptyMedia
                        ? `1px dashed ${trk.color}66`
                        : `1px solid ${trk.color}`,
                    }}
                  >
                    {(trk.kind === 'audio' && isRealAudio) || trk.kind === 'music' ? (
                      <>
                        <div className="flex h-full w-full items-center gap-[2px] py-1">
                          {bars.map((h, i) => (
                            <div
                              key={i}
                              className="flex-1 rounded-full bg-white/60"
                              style={{
                                height: `${h}%`,
                                alignSelf: waveformStyle === 'mirrored' ? 'center' : 'flex-end',
                                opacity: trk.muted ? 0.35 : 0.85,
                              }}
                            />
                          ))}
                        </div>
                        <span className="pointer-events-none absolute left-2 max-w-[90%] truncate rounded bg-black/55 px-1 py-0.5 text-[9px] text-white">
                          {label}
                        </span>
                      </>
                      ) : isRealImage && activeImage?.thumbnailUrl ? (
                      <>
                        <div className="pointer-events-none absolute inset-0 flex overflow-hidden opacity-75">
                          {Array.from({ length: 6 }).map((_, pi) => (
                            <img
                              key={pi}
                              src={activeImage.thumbnailUrl}
                              alt=""
                              draggable={false}
                              className="h-full flex-1 object-cover"
                            />
                          ))}
                        </div>
                        <span className="relative z-10 truncate rounded bg-black/55 px-1 py-0.5 text-[9px] text-white">
                          {label}
                        </span>
                      </>
                    ) : (
                      <span
                        className="truncate"
                        style={{ color: isEmptyMedia ? 'var(--hzf-text-muted)' : undefined }}
                      >
                        {label}
                      </span>
                                       )}
                  </div>
                )}

                {/* Live Playhead */}
                
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-[2px]"
                  style={{ left: `${pct}%`, backgroundColor: 'var(--hzf-playhead)' }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
