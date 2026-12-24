import { Eye, EyeOff, Lock, Unlock, Volume2, VolumeX } from 'lucide-react';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';

export function TimelinePanel() {
  const tracks = useTimelineStore((s) => s.tracks);
  const selectedTrackId = useTimelineStore((s) => s.selectedTrackId);
  const selectTrack = useTimelineStore((s) => s.selectTrack);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const setTime = usePlaybackStore((s) => s.setTime);

  const waveformStyle = useUiStore((s) => s.theme.waveformStyle);

  const pct = (currentTime / duration) * 100;

  return (
    <div className="flex h-full flex-col overflow-hidden text-xs">
      <div
        className="flex items-center justify-between border-b px-3 py-1.5"
        style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
      >
        <span>Multi-Track Timeline Shell (Tier 3 Track Locks live!)</span>
        <span className="font-mono text-[11px] tabular-nums">{currentTime.toFixed(2)}s</span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {tracks.map((trk) => {
          const active = trk.id === selectedTrackId;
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
                className="flex w-44 shrink-0 items-center justify-between gap-1 border-r px-2 py-2 sm:w-52"
                style={{ borderColor: 'var(--hzf-border)' }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: trk.color }} />
                  <span className="truncate font-medium">{trk.name}</span>
                </div>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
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
                className="relative flex-1 px-2 py-2"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = (e.clientX - rect.left) / rect.width;
                  setTime(ratio * duration);
                }}
              >
                <div
                  className="flex h-6 items-center overflow-hidden rounded px-2 text-[10px] font-medium text-white/90"
                  style={{
                    width: trk.kind === 'video' ? '100%' : '76%',
                    background: `linear-gradient(90deg, ${trk.color}55, ${trk.color}33)`,
                    border: `1px solid ${trk.color}`,
                    backgroundImage:
                      trk.locked
                        ? `repeating-linear-gradient(45deg, transparent, transparent 6px, rgba(0,0,0,0.22) 6px, rgba(0,0,0,0.22) 12px)`
                        : undefined,
                  }}
                >
                  {trk.kind === 'audio' || trk.kind === 'music' ? (
                    <div className="flex w-full items-center gap-[2px] h-full py-1">
                      {Array.from({ length: 42 }).map((_, i) => {
                        const h = 25 + ((i * 37) % 70);
                        return (
                          <div
                            key={i}
                            className="flex-1 rounded-full bg-white/60"
                            style={{
                              height: `${h}%`,
                              alignSelf: waveformStyle === 'mirrored' ? 'center' : 'flex-end',
                            }}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <span className="truncate">
                      {trk.locked ? 'LOCKED • ' : ''}
                      {trk.blendMode} • {trk.opacity}%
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
