import { Music, RotateCcw, SlidersHorizontal, Upload, Volume2, VolumeX } from 'lucide-react';
import { useRef, useState } from 'react';
import { AUDIO_PRESETS, useMediaEffectsStore } from '../../stores/mediaEffectsStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';

export function AudioPanel() {
  const audio = useMediaEffectsStore((s) => s.audio);
  const setAudio = useMediaEffectsStore((s) => s.setAudio);
  const applyAudioPreset = useMediaEffectsStore((s) => s.applyAudioPreset);
  const resetAudio = useMediaEffectsStore((s) => s.resetAudio);

  const assets = useProjectStore((s) => s.assets);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);
  const addLocalFiles = useProjectStore((s) => s.addLocalFiles);

  const tracks = useTimelineStore((s) => s.tracks);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);

  const audioTrack = tracks.find((t) => t.id === 'trk-audio');
  const activeAudio = assets.find((a) => a.id === activeAudioId);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [showManual, setShowManual] = useState(true);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 text-xs">
      <input
        ref={fileRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void addLocalFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold">
          <Music className="h-3.5 w-3.5" style={{ color: 'var(--hzf-accent)' }} />
          <span>Voice &amp; Audio</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowManual((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[10px] font-semibold ${showManual ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            Manual
          </button>
          <button
            type="button"
            onClick={resetAudio}
            className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[10px] font-semibold"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Active Audio + Import */}
      <div className="hzf-glass-card flex items-center justify-between gap-2 p-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10">
            <Music className="h-4 w-4" style={{ color: 'var(--hzf-accent)' }} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold">
              {activeAudio ? activeAudio.name : 'No audio imported yet'}
            </div>
            <div className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
              {activeAudio ? 'Voice track ready' : 'Add voiceover, music, or SFX'}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {audioTrack && (
            <button
              type="button"
              onClick={() => toggleTrackFlag(audioTrack.id, 'muted')}
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center ${audioTrack.muted ? 'bg-red-500/80 text-white' : 'hzf-glass-pill'}`}
              title="Mute / Unmute"
            >
              {audioTrack.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="hzf-glass-pill-active inline-flex h-8 cursor-pointer items-center gap-1 px-2.5 text-[10px] font-semibold"
          >
            <Upload className="h-3 w-3" />
            Import
          </button>
        </div>
      </div>

      {/* Voice Presets */}
      <div className="grid grid-cols-3 gap-2">
        {AUDIO_PRESETS.map((p) => {
          const active = audio.presetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => applyAudioPreset(p.id)}
              className={`hzf-glass-card flex cursor-pointer flex-col items-start gap-0.5 p-2 text-left ${active ? 'ring-2 ring-[#0A84FF]' : ''}`}
            >
              <span className="text-[11px] font-semibold">{p.label}</span>
              <span className="text-[9px]" style={{ color: 'var(--hzf-text-muted)' }}>{p.desc}</span>
            </button>
          );
        })}
      </div>

      {/* Manual Controls */}
      {showManual && (
        <div className="hzf-glass-card flex flex-col gap-2.5 p-3">
          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--hzf-text-muted)' }}>Volume</span>
              <span className="font-semibold tabular-nums">{audio.volume}%</span>
            </div>
            <input type="range" min={0} max={150} value={audio.volume} onChange={(e) => setAudio({ volume: Number(e.target.value) })} className="w-full" />
          </label>
          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--hzf-text-muted)' }}>Voice Clarity</span>
              <span className="font-semibold tabular-nums">{audio.clarity}%</span>
            </div>
            <input type="range" min={0} max={100} value={audio.clarity} onChange={(e) => setAudio({ clarity: Number(e.target.value) })} className="w-full" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Bass</span>
                <span className="font-semibold tabular-nums">{audio.bass > 0 ? `+${audio.bass}` : audio.bass} dB</span>
              </div>
              <input type="range" min={-12} max={12} value={audio.bass} onChange={(e) => setAudio({ bass: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Treble</span>
                <span className="font-semibold tabular-nums">{audio.treble > 0 ? `+${audio.treble}` : audio.treble} dB</span>
              </div>
              <input type="range" min={-12} max={12} value={audio.treble} onChange={(e) => setAudio({ treble: Number(e.target.value) })} className="w-full" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Fade In</span>
                <span className="font-semibold tabular-nums">{audio.fadeInSec.toFixed(1)}s</span>
              </div>
              <input type="range" min={0} max={5} step={0.1} value={audio.fadeInSec} onChange={(e) => setAudio({ fadeInSec: Number(e.target.value) })} className="w-full" />
            </label>
            <label className="flex flex-col gap-1">
              <div className="flex justify-between text-[11px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Fade Out</span>
                <span className="font-semibold tabular-nums">{audio.fadeOutSec.toFixed(1)}s</span>
              </div>
              <input type="range" min={0} max={5} step={0.1} value={audio.fadeOutSec} onChange={(e) => setAudio({ fadeOutSec: Number(e.target.value) })} className="w-full" />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
export default AudioPanel;
