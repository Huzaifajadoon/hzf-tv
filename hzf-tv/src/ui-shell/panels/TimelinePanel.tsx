import { Eye, EyeOff, Lock, Unlock, Volume2, VolumeX } from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useRef } from 'react';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';

export function TimelinePanel() {
  const tracks = useTimelineStore((s) => s.tracks);
  const selectedTrackId = useTimelineStore((s) => s.selectedTrackId);
  const layerPreview = useTimelineStore((s) => s.layerPreview);
  const selectTrack = useTimelineStore((s) => s.selectTrack);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);

  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);

  const activeVideo = assets.find((a) => a.id === activeVideoId && a.objectUrl);
  const activeImage = assets.find((a) => a.id === activeImageId && a.objectUrl);
  const activeAudio = assets.find((a) => a.id === activeAudioId && a.objectUrl);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const setTime = usePlaybackStore((s) => s.setTime);

  const waveformStyle = useUiStore((s) => s.theme.waveformStyle);

  const safeDuration = Math.max(0.1, duration);
  const pct = Math.max(0, Math.min(100, (currentTime / safeDuration) * 100));
  const isScrubbingRef = useRef(false);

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
      <div
        className="flex items-center justify-between border-b px-3 py-1.5"
        style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
      >
        <span>Tracks • Drag ruler or lane to scrub</span>
        <span className="font-mono text-[11px] tabular-nums">
          {currentTime.toFixed(2)}s / {safeDuration.toFixed(1)}s
        </span>
      </div>

      {/* Scrubbable Time Ruler */}
      <div
        className="flex border-b text-[10px]"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div
          className="w-36 shrink-0 border-r px-2 py-1 sm:w-52"
          style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
        >
          Drag to move playhead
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
          const isEmptyMedia =
            (trk.kind === 'video' && !activeVideo) ||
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
          if (trk.kind === 'subtitle') label = layerPreview.subtitleText || label;
          else if (trk.kind === 'text') label = layerPreview.sampleText || label;
          else if (trk.kind === 'video') label = activeVideo ? activeVideo.name : 'Empty — import video in Media';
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
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: trk.color }}
                  />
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
                    title={trk.locked ? 'Unlock track' : 'Lock track'}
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
                    title={trk.hidden ? 'Show track' : 'Hide track'}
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
                      title={trk.muted ? 'Unmute track' : 'Mute track'}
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
                    backgroundImage: trk.locked
                      ? 'repeating-linear-gradient(45deg, transparent, transparent 6px, rgba(0,0,0,0.22) 6px, rgba(0,0,0,0.22) 12px)'
                      : undefined,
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
                        {trk.locked ? 'LOCKED • ' : ''}
                        {label}
                      </span>
                    </>
                  ) : (
                    <span
                      className="truncate"
                      style={{ color: isEmptyMedia ? 'var(--hzf-text-muted)' : undefined }}
                    >
                      {trk.locked && !isEmptyMedia ? 'LOCKED • ' : ''}
                      {isRealImage ? `Photo: ${label}` : label}
                    </span>
                  )}
                </div>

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
