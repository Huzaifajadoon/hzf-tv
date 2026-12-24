import { Lock, Minus, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';

function fmt(sec: number): string {
  return `${Math.max(0, sec).toFixed(1)}s`;
}

export function TranscriptPanel() {
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setTime = usePlaybackStore((s) => s.setTime);

  const preview = useTimelineStore((s) => s.layerPreview);
  const tracks = useTimelineStore((s) => s.tracks);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);
  const timedSubsEnabled = useTimelineStore((s) => s.timedSubsEnabled);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const addSubtitleCue = useTimelineStore((s) => s.addSubtitleCue);
  const updateSubtitleCue = useTimelineStore((s) => s.updateSubtitleCue);
  const removeSubtitleCue = useTimelineStore((s) => s.removeSubtitleCue);
  const clearSubtitleCues = useTimelineStore((s) => s.clearSubtitleCues);
  const setTimedSubsEnabled = useTimelineStore((s) => s.setTimedSubsEnabled);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const subTrack = tracks.find((t) => t.id === 'trk-subtitle');
  const isLocked = (subTrack?.locked ?? false) || brandLocked;

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">Subtitles</h3>
          <p className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
            Add lines that change automatically as the video plays.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer"
            style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[1px]" />}
          </button>
          <span className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--hzf-text-muted)' }}>
            {fmt(currentTime)} / {fmt(duration)}
          </span>
        </div>
      </div>

      {isLocked && (
        <div
          className="inline-flex items-center gap-1.5 rounded-[var(--hzf-radius-sm)] border px-2.5 py-2 text-[11px]"
          style={{
            borderColor: 'var(--hzf-accent)',
            backgroundColor: 'color-mix(in srgb, var(--hzf-accent) 12%, var(--hzf-surface))',
          }}
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          {brandLocked
            ? 'Brand lock is on at the top bar. Tap Brand to unlock subtitles.'
            : 'Subtitles are locked on Tracks. Unlock to edit.'}
        </div>
      )}

      {/* Mode Switch */}
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => setTimedSubsEnabled(true)}
          className="flex-1 rounded-[var(--hzf-radius-sm)] border px-2.5 py-1.5 font-semibold cursor-pointer"
          style={{
            borderColor: timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-border)',
            backgroundColor: timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
            color: timedSubsEnabled ? '#0A0A0C' : 'var(--hzf-text)',
          }}
        >
          Timed Lines ({subtitleCues.length})
        </button>
        <button
          type="button"
          onClick={() => setTimedSubsEnabled(false)}
          className="flex-1 rounded-[var(--hzf-radius-sm)] border px-2.5 py-1.5 font-semibold cursor-pointer"
          style={{
            borderColor: !timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-border)',
            backgroundColor: !timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
            color: !timedSubsEnabled ? '#0A0A0C' : 'var(--hzf-text)',
          }}
        >
          One Fixed Line
        </button>
      </div>

      {/* Fixed / Fallback Subtitle */}
      <label className="flex flex-col gap-1">
        <span className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
          {timedSubsEnabled && subtitleCues.length > 0
            ? 'Fixed line (shown when "One Fixed Line" is picked)'
            : 'Subtitle words on screen'}
        </span>
        <textarea
          rows={2}
          disabled={isLocked}
          value={preview.subtitleText}
          onChange={(e) => updateLayerPreview({ subtitleText: e.target.value }, 'Edit subtitle')}
          placeholder="Type words to show on screen..."
          className="rounded-[var(--hzf-radius-sm)] border px-3 py-2 text-sm disabled:opacity-50"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-bg)',
            color: 'var(--hzf-text)',
          }}
        />
      </label>

      {/* Timed Lines Action Bar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={isLocked}
          onClick={() => addSubtitleCue(currentTime, 3, 'Type caption here')}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[var(--hzf-radius-sm)] px-3 py-2 font-semibold cursor-pointer disabled:opacity-45"
          style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
        >
          <Plus className="h-4 w-4" /> Add Line at {fmt(currentTime)}
        </button>
        {subtitleCues.length > 0 && (
          <button
            type="button"
            disabled={isLocked}
            onClick={clearSubtitleCues}
            className="rounded-[var(--hzf-radius-sm)] border px-2.5 py-2 text-[11px] cursor-pointer disabled:opacity-45"
            style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
          >
            Clear All
          </button>
        )}
      </div>

      {/* Caption List */}
      <div className="space-y-2 pb-2">
        {subtitleCues.length === 0 ? (
          <div
            className="rounded-[var(--hzf-radius-sm)] border border-dashed p-3 text-center text-[11px]"
            style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
          >
            No timed lines yet. Tap <strong>Add Line</strong> above to make captions change during playback.
          </div>
        ) : (
          subtitleCues.map((cue) => {
            const active = timedSubsEnabled && currentTime >= cue.start && currentTime <= cue.end;
            return (
              <div
                key={cue.id}
                className="flex flex-col gap-2 rounded-[var(--hzf-radius-sm)] border p-2.5"
                style={{
                  borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: active
                    ? 'color-mix(in srgb, var(--hzf-accent) 10%, var(--hzf-bg))'
                    : 'var(--hzf-bg)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setTime(cue.start)}
                    className="rounded border px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums cursor-pointer"
                    style={{
                      borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                      color: active ? 'var(--hzf-accent)' : 'var(--hzf-text-muted)',
                    }}
                  >
                    Go {fmt(cue.start)} → {fmt(cue.end)}
                  </button>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => removeSubtitleCue(cue.id)}
                    className="rounded p-1 cursor-pointer disabled:opacity-40"
                    style={{ color: '#EF4444' }}
                    title="Delete line"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  disabled={isLocked}
                  value={cue.text}
                  onChange={(e) => updateSubtitleCue(cue.id, { text: e.target.value })}
                  className="rounded border px-2.5 py-1.5 text-sm disabled:opacity-50"
                  style={{
                    borderColor: 'var(--hzf-border)',
                    backgroundColor: 'var(--hzf-surface)',
                    color: 'var(--hzf-text)',
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <div className="flex items-center gap-1">
                    <span style={{ color: 'var(--hzf-text-muted)' }}>Start</span>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => updateSubtitleCue(cue.id, { start: cue.start - 0.5 })}
                      className="rounded border p-1 cursor-pointer disabled:opacity-40"
                      style={{ borderColor: 'var(--hzf-border)' }}
                    >
                      <Minus className="h-2.5 w-2.5" />
                    </button>
                    <span className="min-w-[34px] text-center font-mono tabular-nums">{fmt(cue.start)}</span>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => updateSubtitleCue(cue.id, { start: Math.min(cue.end - 0.3, cue.start + 0.5) })}
                      className="rounded border p-1 cursor-pointer disabled:opacity-40"
                      style={{ borderColor: 'var(--hzf-border)' }}
                    >
                      <Plus className="h-2.5 w-2.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <span style={{ color: 'var(--hzf-text-muted)' }}>End</span>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => updateSubtitleCue(cue.id, { end: Math.max(cue.start + 0.3, cue.end - 0.5) })}
                      className="rounded border p-1 cursor-pointer disabled:opacity-40"
                      style={{ borderColor: 'var(--hzf-border)' }}
                    >
                      <Minus className="h-2.5 w-2.5" />
                    </button>
                    <span className="min-w-[34px] text-center font-mono tabular-nums">{fmt(cue.end)}</span>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => updateSubtitleCue(cue.id, { end: Math.min(duration, cue.end + 0.5) })}
                      className="rounded border p-1 cursor-pointer disabled:opacity-40"
                      style={{ borderColor: 'var(--hzf-border)' }}
                    >
                      <Plus className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default TranscriptPanel;
