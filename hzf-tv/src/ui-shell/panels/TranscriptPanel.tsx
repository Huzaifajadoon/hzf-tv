import { Download, Lock, Mic, MicOff, Minus, Pause, Play, Plus, RotateCcw, Sparkles, Trash2, Type, Upload, Wand2 } from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { BlendModeValue } from '../../types/studio';

function fmt(sec: number): string {
  return `${Math.max(0, sec).toFixed(1)}s`;
}

function toSrtTime(sec: number): string {
  const s = Math.max(0, sec);
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function parseSrtTime(raw: string): number {
  const m = raw.trim().match(/(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/);
  if (!m) return 0;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
}

function parseSrt(content: string): { start: number; end: number; text: string }[] {
  const blocks = content.replace(/\r/g, '').split(/\n\n+/);
  const out: { start: number; end: number; text: string }[] = [];
  for (const block of blocks) {
    const lines = block.trim().split('\n');
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const [a, b] = lines[timeLineIdx].split('-->');
    const text = lines.slice(timeLineIdx + 1).join(' ').trim();
    if (!text) continue;
    const start = parseSrtTime(a);
    const end = Math.max(start + 0.3, parseSrtTime(b));
    out.push({ start, end, text });
  }
  return out;
}

interface SubPreset {
  id: string;
  label: string;
  tier: string;
  glassBlurPx: number;
  glassOpacity: number;
  blendMode: BlendModeValue;
  opacity: number;
  fill: number;
}

const SUB_PRESETS: SubPreset[] = [
  { id: 'clean', label: 'Clean', tier: 'Basic', glassBlurPx: 0, glassOpacity: 0, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'cinema', label: 'Cinema Soft', tier: 'Basic', glassBlurPx: 6, glassOpacity: 0.42, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'hard-box', label: 'Bold Box', tier: 'Basic', glassBlurPx: 0, glassOpacity: 0.88, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'glastic', label: 'Glastic Pill', tier: 'Pro', glassBlurPx: 18, glassOpacity: 0.55, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'screen-glow', label: 'Screen Glow', tier: 'Pro', glassBlurPx: 10, glassOpacity: 0.25, blendMode: 'screen', opacity: 96, fill: 100 },
  { id: 'glitch-diff', label: 'Ghost Blend', tier: 'Pro', glassBlurPx: 0, glassOpacity: 0, blendMode: 'difference', opacity: 100, fill: 100 },
];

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
  const updateTrackBlend = useTimelineStore((s) => s.updateTrackBlend);
  const addSubtitleCue = useTimelineStore((s) => s.addSubtitleCue);
  const updateSubtitleCue = useTimelineStore((s) => s.updateSubtitleCue);
  const removeSubtitleCue = useTimelineStore((s) => s.removeSubtitleCue);
  const clearSubtitleCues = useTimelineStore((s) => s.clearSubtitleCues);
  const setTimedSubsEnabled = useTimelineStore((s) => s.setTimedSubsEnabled);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const subTrack = tracks.find((t) => t.id === 'trk-subtitle');
  const srtInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const recogRef = useRef<any>(null);

  const [customFont, setCustomFont] = useState<string>('');
  const [activePreset, setActivePreset] = useState<string>('clean');
  const [autoMode, setAutoMode] = useState<'mic' | 'script'>('mic');
  const [listening, setListening] = useState<boolean>(false);
  const [autoStatus, setAutoStatus] = useState<string>('');
  const [scriptText, setScriptText] = useState<string>('');
  const [wordsPerLine, setWordsPerLine] = useState<number>(4);

  const isLocked = (subTrack?.locked ?? false) || brandLocked;

  const activeCue = timedSubsEnabled
    ? subtitleCues.find((c) => currentTime >= c.start && currentTime <= c.end)
    : undefined;
  const liveText = activeCue?.text || preview.subtitleText || 'Type your subtitle here';

  const applySubPreset = (p: SubPreset) => {
    setActivePreset(p.id);
    updateLayerPreview({ glassBlurPx: p.glassBlurPx, glassOpacity: p.glassOpacity }, `Subtitle preset: ${p.label}`);
    updateTrackBlend('trk-subtitle', { blendMode: p.blendMode, opacity: p.opacity, fill: p.fill });
  };

  const handleToggleMic = () => {
    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      setAutoStatus('Voice capture stopped.');
      return;
    }
    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setAutoStatus('Voice mic is not supported in this browser. Use Script AI or Import .SRT.');
      return;
    }
    try {
      const recog = new SpeechRec();
      recog.continuous = true;
      recog.interimResults = false;
      recog.lang = 'en-US';
      let cursor = currentTime;
      recog.onresult = (event: any) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            const phrase = String(event.results[i][0].transcript || '').trim();
            if (!phrase) continue;
            const len = Math.max(1.5, Math.min(5, phrase.split(/\s+/).length * 0.45));
            addSubtitleCue(cursor, len, phrase);
            cursor = Math.min(duration, cursor + len);
            setAutoStatus(`Added: "${phrase}"`);
          }
        }
      };
      recog.onerror = () => {
        setListening(false);
        setAutoStatus('Mic stopped — check microphone permission.');
      };
      recog.onend = () => setListening(false);
      recogRef.current = recog;
      recog.start();
      setListening(true);
      setTimedSubsEnabled(true);
      setAutoStatus('Listening… speak clearly into your mic.');
    } catch {
      setListening(false);
      setAutoStatus('Could not start mic.');
    }
  };

  const handleGenerateFromScript = () => {
    const words = scriptText.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      setAutoStatus('Paste a script first.');
      return;
    }
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += wordsPerLine) {
      chunks.push(words.slice(i, i + wordsPerLine).join(' '));
    }
    const perChunk = Math.max(1, duration / chunks.length);
    clearSubtitleCues();
    chunks.forEach((line, idx) => {
      addSubtitleCue(idx * perChunk, Math.max(0.8, perChunk - 0.1), line);
    });
    setTimedSubsEnabled(true);
    setAutoStatus(`Created ${chunks.length} timed captions from your script!`);
  };

  const handleFontUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const fontName = `HZFCustom_${Date.now()}`;
      const face = new FontFace(fontName, buf);
      await face.load();
      document.fonts.add(face);
      setCustomFont(fontName);
      localStorage.setItem('hzf-tv-custom-font', fontName);
    } catch {
      // ignore invalid font file
    }
    e.target.value = '';
  };

  const handleImportSrt = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseSrt(text);
    if (parsed.length === 0) return;
    clearSubtitleCues();
    for (const cue of parsed) {
      addSubtitleCue(cue.start, Math.max(0.5, cue.end - cue.start), cue.text);
    }
    setAutoStatus(`Imported ${parsed.length} lines from .SRT`);
    e.target.value = '';
  };

  const handleExportSrt = () => {
    if (subtitleCues.length === 0) return;
    const body = subtitleCues
      .map((c, i) => `${i + 1}\n${toSrtTime(c.start)} --> ${toSrtTime(c.end)}\n${c.text}`)
      .join('\n\n');
    const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hzf-tv-subtitles-${Date.now()}.srt`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-xs">
      {/* Live Mini Preview */}
      <div
        className="relative flex h-20 w-full shrink-0 items-center justify-center overflow-hidden rounded-[var(--hzf-radius)] border px-3"
        style={{
          borderColor: 'var(--hzf-border)',
          background: 'linear-gradient(135deg, #111318 0%, #242938 100%)',
        }}
      >
        <span
          className="max-w-full truncate rounded-lg px-3 py-1 text-center text-sm font-semibold text-white"
          style={{
            fontFamily: customFont ? `"${customFont}", sans-serif` : undefined,
            backgroundColor: preview.glassOpacity > 0 ? `rgba(0,0,0,${preview.glassOpacity})` : 'transparent',
            backdropFilter: preview.glassBlurPx > 0 ? `blur(${preview.glassBlurPx}px)` : undefined,
            mixBlendMode: subTrack?.blendMode ?? 'normal',
            opacity: ((subTrack?.opacity ?? 100) * (subTrack?.fill ?? 100)) / 10000,
            border: preview.glassOpacity > 0 ? '1px solid rgba(255,255,255,0.16)' : 'none',
            textShadow: preview.glassOpacity <= 0 ? '0 2px 6px rgba(0,0,0,0.85)' : undefined,
          }}
        >
          {liveText}
        </span>
        <span className="absolute right-2 top-1.5 rounded bg-black/50 px-1.5 py-0.5 text-[9px] text-white/70">
          LIVE
        </span>
      </div>

      {/* Free Auto-Subtitle Generators */}
      <div
        className="flex flex-col gap-2 rounded-[var(--hzf-radius)] border p-2.5"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
            <Wand2 className="h-3.5 w-3.5" style={{ color: 'var(--hzf-accent)' }} />
            Free Auto-Subtitles
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setAutoMode('mic')}
              className="rounded-full border px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
              style={{
                borderColor: autoMode === 'mic' ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                backgroundColor: autoMode === 'mic' ? 'var(--hzf-accent)' : 'var(--hzf-surface)',
                color: autoMode === 'mic' ? '#FFFFFF' : 'var(--hzf-text)',
              }}
            >
              Voice Mic
            </button>
            <button
              type="button"
              onClick={() => setAutoMode('script')}
              className="rounded-full border px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
              style={{
                borderColor: autoMode === 'script' ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                backgroundColor: autoMode === 'script' ? 'var(--hzf-accent)' : 'var(--hzf-surface)',
                color: autoMode === 'script' ? '#FFFFFF' : 'var(--hzf-text)',
              }}
            >
              Script AI
            </button>
          </div>
        </div>

        {autoMode === 'mic' ? (
          <button
            type="button"
            disabled={isLocked}
            onClick={handleToggleMic}
            className="inline-flex items-center justify-center gap-1.5 rounded-[var(--hzf-radius-sm)] px-3 py-2 font-semibold cursor-pointer disabled:opacity-45"
            style={{
              backgroundColor: listening ? '#EF4444' : 'var(--hzf-accent)',
              color: '#FFFFFF',
            }}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {listening ? 'Stop Voice Captions' : 'Start Free Voice-to-Captions'}
          </button>
        ) : (
          <div className="flex flex-col gap-1.5">
            <textarea
              rows={2}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="Paste your script or lyrics here to auto-time every line..."
              className="rounded-[var(--hzf-radius-sm)] border px-2.5 py-1.5 text-xs"
              style={{
                borderColor: 'var(--hzf-border)',
                backgroundColor: 'var(--hzf-bg)',
                color: 'var(--hzf-text)',
              }}
            />
            <div className="flex items-center gap-1.5">
              {[3, 4, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setWordsPerLine(n)}
                  className="rounded border px-2 py-1 text-[10px] font-semibold cursor-pointer"
                  style={{
                    borderColor: wordsPerLine === n ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    backgroundColor: wordsPerLine === n ? 'var(--hzf-accent)' : 'var(--hzf-surface)',
                    color: wordsPerLine === n ? '#FFFFFF' : 'var(--hzf-text)',
                  }}
                >
                  {n} words
                </button>
              ))}
              <button
                type="button"
                disabled={isLocked}
                onClick={handleGenerateFromScript}
                className="ml-auto rounded-[var(--hzf-radius-sm)] px-2.5 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45"
                style={{ backgroundColor: 'var(--hzf-accent)', color: '#FFFFFF' }}
              >
                Auto-Time Lines
              </button>
            </div>
          </div>
        )}

        {autoStatus && (
          <p className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
            {autoStatus}
          </p>
        )}
      </div>

      {/* Playhead Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer"
            style={{ backgroundColor: 'var(--hzf-accent)', color: '#FFFFFF' }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[1px]" />}
          </button>
          <span className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--hzf-text-muted)' }}>
            {fmt(currentTime)} / {fmt(duration)}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            applySubPreset(SUB_PRESETS[0]);
            setCustomFont('');
          }}
          title="Reset caption style to Clean default"
          className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
        >
          <RotateCcw className="h-3 w-3" /> Default Style
        </button>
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
            ? 'Brand lock is on at the top bar. Tap Brand to unlock.'
            : 'Subtitles are locked on Tracks. Unlock to edit.'}
        </div>
      )}

      {/* Free Style Presets (Basic -> Pro) */}
      <div
        className="flex flex-col gap-2 rounded-[var(--hzf-radius)] border p-2.5"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
            <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--hzf-accent)' }} />
            Free Caption Styles
          </span>
          <input ref={fontInputRef} type="file" accept=".ttf,.otf,.woff,.woff2" onChange={handleFontUpload} className="hidden" />
          <button
            type="button"
            disabled={isLocked}
            onClick={() => fontInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium cursor-pointer disabled:opacity-45"
            style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)' }}
          >
            <Type className="h-3 w-3" /> {customFont ? 'Font Loaded' : 'Upload Font'}
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {SUB_PRESETS.map((p) => {
            const on = activePreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isLocked}
                onClick={() => applySubPreset(p)}
                className="flex flex-col items-center rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-45"
                style={{
                  borderColor: on ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: on ? 'var(--hzf-accent)' : 'var(--hzf-surface)',
                  color: on ? '#FFFFFF' : 'var(--hzf-text)',
                }}
              >
                <span className="truncate">{p.label}</span>
                <span className="text-[9px] font-normal opacity-75">{p.tier}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Switch */}
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => setTimedSubsEnabled(true)}
          className="flex-1 rounded-[var(--hzf-radius-sm)] border px-2.5 py-1.5 font-semibold cursor-pointer"
          style={{
            borderColor: timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-border)',
            backgroundColor: timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
            color: timedSubsEnabled ? '#FFFFFF' : 'var(--hzf-text)',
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
            color: !timedSubsEnabled ? '#FFFFFF' : 'var(--hzf-text)',
          }}
        >
          One Fixed Line
        </button>
      </div>

      {/* Fixed / Fallback Subtitle */}
      <label className="flex flex-col gap-1">
        <span className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
          Subtitle words on screen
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
          style={{ backgroundColor: 'var(--hzf-accent)', color: '#FFFFFF' }}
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

      {/* SRT Import / Export */}
      <div className="flex items-center gap-1.5">
        <input ref={srtInputRef} type="file" accept=".srt,.vtt,.txt" onChange={handleImportSrt} className="hidden" />
        <button
          type="button"
          disabled={isLocked}
          onClick={() => srtInputRef.current?.click()}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-45"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
        >
          <Upload className="h-3 w-3" /> Import .SRT
        </button>
        <button
          type="button"
          disabled={subtitleCues.length === 0}
          onClick={handleExportSrt}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-45"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
        >
          <Download className="h-3 w-3" /> Export .SRT
        </button>
      </div>

      {/* Caption List */}
      <div className="space-y-2 pb-2">
        {subtitleCues.length === 0 ? (
          <div
            className="rounded-[var(--hzf-radius-sm)] border border-dashed p-3 text-center text-[11px]"
            style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
          >
            No timed lines yet. Tap <strong>Voice Mic</strong>, <strong>Script AI</strong>, or <strong>Import .SRT</strong>.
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
