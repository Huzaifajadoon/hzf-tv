import {
  Cpu,
  Download,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { BlendModeValue } from '../../types/studio';

function fmt(sec: number): string {
  return `${Math.max(0, sec).toFixed(1)}s`;
}

function toSrtTime(sec: number): string {
  const s = Math.max(0, sec);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  const pad = (n: number, z = 2) => String(n).padStart(z, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

function parseSrtTime(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.length !== 3 || parts.some((p) => Number.isNaN(p))) return 0;
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

function parseSrt(content: string): { start: number; end: number; text: string }[] {
  const blocks = content.replace(/\r/g, '').split(/\n\n+/);
  const out: { start: number; end: number; text: string }[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx === -1) continue;
    const [a, b] = lines[timeIdx].split('-->');
    const text = lines.slice(timeIdx + 1).join(' ').trim();
    if (!text) continue;
    const start = parseSrtTime(a);
    const end = Math.max(start + 0.4, parseSrtTime(b));
    out.push({ start, end, text });
  }
  return out;
}

async function decodeTo16kMono(url: string): Promise<Float32Array> {
  const res = await fetch(url);
  const arr = await res.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  const decoded = await ctx.decodeAudioData(arr);
  const targetRate = 16000;
  const length = Math.ceil(decoded.duration * targetRate);
  const offline = new OfflineAudioContext(1, length, targetRate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();
  try {
    await ctx.close();
  } catch {
    // ignore
  }
  return rendered.getChannelData(0);
}

const WHISPER_MODELS = [
  { id: 'onnx-community/whisper-tiny.en', label: 'EN Fast', note: '~40 MB · 1x' },
  { id: 'onnx-community/whisper-base', label: 'Urdu / HI / EN', note: '~150 MB · 1x' },
  { id: 'onnx-community/whisper-small.en', label: 'EN Accurate', note: '~240 MB · 1x' },
  { id: 'onnx-community/whisper-large-v3-turbo', label: 'Studio Pro', note: '~560 MB · 1x' },
];

interface SubPreset {
  id: string;
  label: string;
  group: 'Viral' | 'Glow' | 'Cinema' | 'Clean';
  glassBlurPx: number;
  glassOpacity: number;
  blendMode: BlendModeValue;
  opacity: number;
  fill: number;
}

const SUB_PRESETS: SubPreset[] = [
  // Viral Creator Styles
  { id: 'mrbeast', label: 'MrBeast Pop', group: 'Viral', glassBlurPx: 0, glassOpacity: 0, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'hormozi', label: 'Hormozi Bold', group: 'Viral', glassBlurPx: 0, glassOpacity: 0.72, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'karaoke', label: 'Karaoke Gold', group: 'Viral', glassBlurPx: 2, glassOpacity: 0.35, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'fire-burn', label: 'Fire Burn', group: 'Viral', glassBlurPx: 8, glassOpacity: 0.28, blendMode: 'plus-lighter', opacity: 100, fill: 100 },
  { id: 'comic-pop', label: 'Comic Box', group: 'Viral', glassBlurPx: 0, glassOpacity: 0.92, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'punch-yellow', label: 'Punch Yellow', group: 'Viral', glassBlurPx: 0, glassOpacity: 0.55, blendMode: 'normal', opacity: 100, fill: 100 },

  // Glow & Glass Styles
  { id: 'glastic', label: 'Glastic Pill', group: 'Glow', glassBlurPx: 18, glassOpacity: 0.55, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'apple-frost', label: 'Apple Frost', group: 'Glow', glassBlurPx: 24, glassOpacity: 0.32, blendMode: 'normal', opacity: 98, fill: 100 },
  { id: 'screen-glow', label: 'Screen Glow', group: 'Glow', glassBlurPx: 12, glassOpacity: 0.22, blendMode: 'screen', opacity: 96, fill: 100 },
  { id: 'neon-glitch', label: 'Neon Glitch', group: 'Glow', glassBlurPx: 4, glassOpacity: 0.14, blendMode: 'difference', opacity: 100, fill: 100 },
  { id: 'ghost-blend', label: 'Ghost Blend', group: 'Glow', glassBlurPx: 0, glassOpacity: 0, blendMode: 'difference', opacity: 100, fill: 100 },
  { id: 'cyber-light', label: 'Cyber Light', group: 'Glow', glassBlurPx: 14, glassOpacity: 0.3, blendMode: 'lighten', opacity: 95, fill: 100 },

  // Cinema & Editorial
  { id: 'cinema', label: 'Cinema Soft', group: 'Cinema', glassBlurPx: 6, glassOpacity: 0.42, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'netflix', label: 'Netflix Crisp', group: 'Cinema', glassBlurPx: 0, glassOpacity: 0, blendMode: 'normal', opacity: 96, fill: 100 },
  { id: 'editorial', label: 'Editorial Bar', group: 'Cinema', glassBlurPx: 4, glassOpacity: 0.65, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'film-noir', label: 'Film Grain', group: 'Cinema', glassBlurPx: 2, glassOpacity: 0.5, blendMode: 'soft-light', opacity: 92, fill: 100 },
  { id: 'trailer-glow', label: 'Trailer Glow', group: 'Cinema', glassBlurPx: 10, glassOpacity: 0.18, blendMode: 'overlay', opacity: 98, fill: 100 },
  { id: 'urdu-classic', label: 'Nastaliq Soft', group: 'Cinema', glassBlurPx: 8, glassOpacity: 0.48, blendMode: 'normal', opacity: 100, fill: 100 },

  // Clean & Minimal
  { id: 'clean', label: 'Clean', group: 'Clean', glassBlurPx: 0, glassOpacity: 0, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'hard-box', label: 'Bold Box', group: 'Clean', glassBlurPx: 0, glassOpacity: 0.88, blendMode: 'normal', opacity: 100, fill: 100 },
  { id: 'whisper-thin', label: 'Thin Minimal', group: 'Clean', glassBlurPx: 0, glassOpacity: 0.2, blendMode: 'normal', opacity: 85, fill: 100 },
  { id: 'outline-only', label: 'Outline Pure', group: 'Clean', glassBlurPx: 0, glassOpacity: 0, blendMode: 'normal', opacity: 100, fill: 92 },
  { id: 'muted-matte', label: 'Matte Card', group: 'Clean', glassBlurPx: 2, glassOpacity: 0.78, blendMode: 'normal', opacity: 94, fill: 100 },
  { id: 'bright-pop', label: 'Bright Pop', group: 'Clean', glassBlurPx: 0, glassOpacity: 0.1, blendMode: 'luminosity', opacity: 100, fill: 100 },
];

const CREATOR_FONTS = [
  'Inter',
  'Montserrat',
  'Poppins',
  'Bebas Neue',
  'Anton',
  'Oswald',
  'Playfair Display',
  'Cinzel',
  'Bangers',
  'Permanent Marker',
  'Space Grotesk',
  'Syne',
  'JetBrains Mono',
  'DM Sans',
  'Plus Jakarta Sans',
  'Noto Nastaliq Urdu',
];

const TEXT_ANIMATIONS = [
  'None',
  'Fade In',
  'Slide Up',
  'Slide Down',
  'Pop Bounce',
  'Zoom In',
  'Shake',
  'Typewriter',
  'Pulse Glow',
  'Blur Reveal',
];

function loadGoogleFont(fontName: string) {
  const id = `gf-${fontName.toLowerCase().replace(/\s+/g, '-')}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@400;600;700;800&display=swap`;
  document.head.appendChild(link);
}

export function TranscriptPanel() {
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setTime = usePlaybackStore((s) => s.setTime);

  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);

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

  const activeVideo = assets.find((a) => a.id === activeVideoId && !a.id.startsWith('demo-'));
  const activeAudio = assets.find((a) => a.id === activeAudioId);
  const mediaUrl = activeAudio?.objectUrl || activeVideo?.objectUrl || '';

  const subTrack = tracks.find((t) => t.id === 'trk-subtitle');
  const srtInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const recogRef = useRef<any>(null);

  const [customFont, setCustomFont] = useState<string>(() => {
    try { return localStorage.getItem('hzf-tv-custom-font') || 'Inter'; } catch { return 'Inter'; }
  });
  const [activePreset, setActivePreset] = useState<string>('clean');
  const [presetGroup, setPresetGroup] = useState<'Viral' | 'Glow' | 'Cinema' | 'Clean'>('Viral');
  const [activeAnim, setActiveAnim] = useState<string>('None');
  const [subColor, setSubColor] = useState<string>('#FFFFFF');
  const [autoMode, setAutoMode] = useState<'audio' | 'mic' | 'script'>('audio');
  const [whisperModel, setWhisperModel] = useState<string>(WHISPER_MODELS[0].id);
  const [busy, setBusy] = useState<boolean>(false);
  const [listening, setListening] = useState<boolean>(false);
  const [autoStatus, setAutoStatus] = useState<string>('');
  const [scriptText, setScriptText] = useState<string>('');
  const [wordsPerLine, setWordsPerLine] = useState<number>(4);

  const isLocked = (subTrack?.locked ?? false) || brandLocked;

  const applySubPreset = (p: SubPreset) => {
    if (isLocked) return;
    setActivePreset(p.id);
    updateLayerPreview({ glassBlurPx: p.glassBlurPx, glassOpacity: p.glassOpacity }, `Subtitle preset: ${p.label}`);
    updateTrackBlend('trk-subtitle', { blendMode: p.blendMode, opacity: p.opacity, fill: p.fill });
  };

  const applyFont = (fontName: string) => {
    loadGoogleFont(fontName);
    setCustomFont(fontName);
    try {
      localStorage.setItem('hzf-tv-custom-font', fontName);
    } catch {
      // ignore
    }
    setAutoStatus(`Font set to ${fontName}`);
  };

  const handleDefaultStyle = () => {
    if (isLocked) return;
    applySubPreset(SUB_PRESETS.find((p) => p.id === 'clean') ?? SUB_PRESETS[0]);
    setActiveAnim('None');
    setSubColor('#FFFFFF');
    setCustomFont('Inter');
    try { localStorage.setItem('hzf-tv-custom-font', 'Inter'); } catch {}
    setAutoStatus('Subtitle style reset to default.');
  };

  const handleTranscribeAudio = async () => {
    if (!mediaUrl) {
      setAutoStatus('Import a video or audio clip first (+ Import at top).');
      return;
    }
    setBusy(true);
    setAutoStatus('Preparing free in-browser speech model…');
    try {
      const dynamicImport = new Function('u', 'return import(u)');
      const mod: any = await dynamicImport('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3');
      const isLarge = whisperModel.includes('large');
      const transcriber = await mod.pipeline('automatic-speech-recognition', whisperModel, {
        ...(isLarge ? { dtype: { encoder_model: 'fp16', decoder_model_merged: 'q4' } } : {}),
        progress_callback: (info: any) => {
          if (info?.status === 'progress' && typeof info.progress === 'number') {
            setAutoStatus(`One-time download… ${Math.round(info.progress)}% (saved for next time)`);
          }
        },
      });
      setAutoStatus('Reading audio waveform…');
      const pcm = await decodeTo16kMono(mediaUrl);
      setAutoStatus('Creating timed captions…');
      const out: any = await transcriber(pcm, { chunk_length_s: 20, stride_length_s: 4, return_timestamps: true });
      const chunks: any[] = Array.isArray(out?.chunks) ? out.chunks : [];
      if (chunks.length > 0) {
        clearSubtitleCues();
        for (const ch of chunks) {
          const text = String(ch?.text || '').trim();
          if (!text) continue;
          const start = Number(ch?.timestamp?.[0] ?? 0);
          const endRaw = ch?.timestamp?.[1];
          const end = typeof endRaw === 'number' && endRaw > start ? endRaw : start + 2.5;
          addSubtitleCue(start, Math.max(0.5, end - start), text);
        }
        setTimedSubsEnabled(true);
        setAutoStatus(`Added ${chunks.length} timed captions to your Timeline!`);
      } else if (out?.text) {
        clearSubtitleCues();
        addSubtitleCue(0, Math.max(2, duration), String(out.text).trim());
        setTimedSubsEnabled(true);
        setAutoStatus('Added transcript to Timeline.');
      } else {
        setAutoStatus('No clear speech detected in this clip.');
      }
    } catch (err: any) {
      setAutoStatus(`Could not load model (${err?.message || 'network blocked'}). Try Voice Mic or Paste Script (0 MB).`);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleMic = () => {
    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      setAutoStatus('Mic stopped.');
      return;
    }
    const w = window as any;
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setAutoStatus('Live mic is not supported in this browser. Try Chrome.');
      return;
    }
    try {
      const recog = new SpeechRec();
      recog.continuous = true;
      recog.interimResults = false;
      recog.onresult = (event: any) => {
        const last = event.results[event.results.length - 1];
        const spoken = String(last?.[0]?.transcript || '').trim();
        if (spoken) {
          addSubtitleCue(usePlaybackStore.getState().currentTime, 2.5, spoken);
          setAutoStatus(`Added: "${spoken}"`);
        }
      };
      recog.onerror = () => {
        setListening(false);
        setAutoStatus('Mic permission denied or unavailable.');
      };
      recog.onend = () => setListening(false);
      recogRef.current = recog;
      recog.start();
      setListening(true);
      setAutoStatus('Listening… speak naturally to add timed captions.');
    } catch {
      setListening(false);
      setAutoStatus('Could not start mic.');
    }
  };

  const handleBuildFromScript = () => {
    const words = scriptText.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      setAutoStatus('Paste some text first.');
      return;
    }
    const chunkSize = Math.max(1, wordsPerLine);
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += chunkSize) {
      chunks.push(words.slice(i, i + chunkSize).join(' '));
    }
    const per = Math.max(1, duration / chunks.length);
    clearSubtitleCues();
    chunks.forEach((line, idx) => addSubtitleCue(idx * per, per, line));
    setTimedSubsEnabled(true);
    setAutoStatus(`Created ${chunks.length} timed captions from your script (0 MB).`);
  };

  const handleFontUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fontName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9 _-]/g, '') || 'CustomFont';
    const url = URL.createObjectURL(file);
    const face = new FontFace(fontName, `url(${url})`);
    face
      .load()
      .then((loaded) => {
        document.fonts.add(loaded);
        setCustomFont(fontName);
        try { localStorage.setItem('hzf-tv-custom-font', fontName); } catch {}
        setAutoStatus(`Loaded custom font: ${fontName}`);
      })
      .catch(() => setAutoStatus('Could not load font file. Try .ttf, .otf, or .woff2.'));
    e.target.value = '';
  };

  const handleImportSrt = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseSrt(String(reader.result || ''));
      if (parsed.length === 0) {
        setAutoStatus('No valid cues found in .SRT file.');
        return;
      }
      clearSubtitleCues();
      parsed.forEach((c) => addSubtitleCue(c.start, c.end - c.start, c.text));
      setTimedSubsEnabled(true);
      setAutoStatus(`Imported ${parsed.length} captions from .SRT`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportSrt = () => {
    if (subtitleCues.length === 0) {
      setAutoStatus('Add captions before exporting .SRT.');
      return;
    }
    const content = subtitleCues
      .map((c, i) => `${i + 1}\n${toSrtTime(c.start)} --> ${toSrtTime(c.end)}\n${c.text}`)
      .join('\n\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jadoon-agency-subtitles.srt';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const visiblePresets = SUB_PRESETS.filter((p) => p.group === presetGroup);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 text-xs">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="flex h-7 w-7 items-center justify-center cursor-pointer"
            style={{ backgroundColor: 'var(--hzf-accent)', color: 'var(--hzf-accent-ink, #FFFFFF)' }}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
          </button>
          <span className="font-mono text-[11px] font-semibold tabular-nums">
            {fmt(currentTime)} / {fmt(duration)}
          </span>
        </div>

        <button
          type="button"
          disabled={isLocked}
          onClick={handleDefaultStyle}
          className="inline-flex items-center gap-1 border px-2.5 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-40"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)', color: 'var(--hzf-text-muted)', boxShadow: 'none' }}
        >
          <RotateCcw className="h-3 w-3" /> Default
        </button>
      </div>

      {/* Auto-Caption Generator Card */}
      <div
        className="hzf-card flex flex-col gap-2 border p-2.5"
        style={{ borderRadius: 'var(--hzf-radius-sm)', borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-bold">
            <Sparkles className="h-3.5 w-3.5" /> Auto-Captions ($0 Free)
          </span>
          <div className="flex gap-1">
            {([
              { id: 'audio', label: 'Audio' },
              { id: 'mic', label: 'Mic' },
              { id: 'script', label: 'Script' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAutoMode(m.id)}
                className="border px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                style={{
                  borderColor: autoMode === m.id ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: autoMode === m.id ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                  color: autoMode === m.id ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                  boxShadow: 'none',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {autoMode === 'audio' && (
          <>
            <p className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
              Runs privately inside your browser (no paid server). Model downloads <strong>once</strong> and stays saved—or use <strong>Mic / Script</strong> for 0 MB.
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {WHISPER_MODELS.map((m) => {
                const active = whisperModel === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setWhisperModel(m.id)}
                    className="flex flex-col items-center border px-2 py-1.5 text-[10px] cursor-pointer"
                    style={{
                      borderRadius: 'var(--hzf-radius-sm)',
                      borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                      backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                      color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                      boxShadow: 'none',
                    }}
                  >
                    <span className="font-bold">{m.label}</span>
                    <span className="text-[9px] opacity-80">{m.note}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleTranscribeAudio}
              className="inline-flex items-center justify-center gap-1.5 border py-2 text-[11px] font-bold cursor-pointer disabled:opacity-50"
              style={{
                borderColor: 'var(--hzf-accent)',
                backgroundColor: 'var(--hzf-accent)',
                color: 'var(--hzf-accent-ink, #FFFFFF)',
              }}
            >
              <Cpu className="h-3.5 w-3.5" />
              {busy ? 'Generating…' : 'Generate Subtitles from Audio'}
            </button>
          </>
        )}

        {autoMode === 'mic' && (
          <button
            type="button"
            onClick={handleToggleMic}
            className="inline-flex items-center justify-center gap-1.5 border py-2.5 text-[11px] font-bold cursor-pointer"
            style={{
              borderColor: listening ? '#FF453A' : 'var(--hzf-accent)',
              backgroundColor: listening ? '#FF453A' : 'var(--hzf-accent)',
              color: '#FFFFFF',
            }}
          >
            {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            {listening ? 'Stop Live Mic' : 'Start Live Mic (0 MB)'}
          </button>
        )}

        {autoMode === 'script' && (
          <div className="flex flex-col gap-2">
            <textarea
              rows={3}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="Paste your script here to auto-split into timed captions..."
              className="border px-2.5 py-2 text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-[10px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Words/line:</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={wordsPerLine}
                  onChange={(e) => setWordsPerLine(Number(e.target.value))}
                  className="w-12 border px-1.5 py-0.5 text-center"
                />
              </label>
              <button
                type="button"
                onClick={handleBuildFromScript}
                className="border px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                style={{
                  borderColor: 'var(--hzf-accent)',
                  backgroundColor: 'var(--hzf-accent)',
                  color: 'var(--hzf-accent-ink, #FFFFFF)',
                }}
              >
                Create Timed Lines
              </button>
            </div>
          </div>
        )}

        {autoStatus && (
          <div className="text-[10px] font-medium" style={{ color: 'var(--hzf-accent)' }}>
            {autoStatus}
          </div>
        )}
      </div>

      {/* Creator Fonts + Upload Custom Font */}
      <div
        className="hzf-card flex flex-col gap-2 border p-2.5"
        style={{ borderRadius: 'var(--hzf-radius-sm)', borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-bold">
            <Type className="h-3.5 w-3.5" /> Fonts ({customFont})
          </span>
          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={subColor}
              onChange={(e) => setSubColor(e.target.value)}
              className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
              title="Caption text color"
            />
            <button
              type="button"
              onClick={() => fontInputRef.current?.click()}
              className="inline-flex items-center gap-1 border px-2 py-1 text-[10px] font-semibold cursor-pointer"
              style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)', color: 'var(--hzf-text)', boxShadow: 'none' }}
            >
              <Upload className="h-3 w-3" /> Upload Font
            </button>
            <input ref={fontInputRef} type="file" accept=".ttf,.otf,.woff,.woff2" onChange={handleFontUpload} className="hidden" />
          </div>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {CREATOR_FONTS.map((f) => {
            const active = customFont === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => applyFont(f)}
                className="shrink-0 border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
                style={{
                  fontFamily: `"${f}", sans-serif`,
                  borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                  color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                  boxShadow: 'none',
                }}
              >
                {f}
              </button>
            );
          })}
        </div>
      </div>

      {/* 24 Pro Subtitle & Title Styles */}
      <div
        className="hzf-card flex flex-col gap-2 border p-2.5"
        style={{ borderRadius: 'var(--hzf-radius-sm)', borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="font-bold">Caption Styles (24)</span>
          <div className="flex gap-1">
            {(['Viral', 'Glow', 'Cinema', 'Clean'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setPresetGroup(g)}
                className="border px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                style={{
                  borderColor: presetGroup === g ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: presetGroup === g ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                  color: presetGroup === g ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                  boxShadow: 'none',
                }}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {visiblePresets.map((p) => {
            const active = activePreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={isLocked}
                onClick={() => applySubPreset(p)}
                className="border px-2 py-2 text-[10px] font-bold cursor-pointer disabled:opacity-45"
                style={{
                  borderRadius: 'var(--hzf-radius-sm)',
                  borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                  color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                  boxShadow: 'none',
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Motion / Entry Animations */}
        <div className="mt-1 flex flex-col gap-1">
          <span className="text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
            Entry Animation ({activeAnim})
          </span>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {TEXT_ANIMATIONS.map((anim) => {
              const active = activeAnim === anim;
              return (
                <button
                  key={anim}
                  type="button"
                  onClick={() => {
                    setActiveAnim(anim);
                    setAutoStatus(`Animation selected: ${anim}`);
                  }}
                  className="shrink-0 border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
                  style={{
                    borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                    color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                    boxShadow: 'none',
                  }}
                >
                  {anim}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mode Switch + SRT Import/Export */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTimedSubsEnabled(true)}
          className="flex-1 border px-2.5 py-1.5 text-[10px] font-bold cursor-pointer"
          style={{
            borderColor: timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-border)',
            backgroundColor: timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
            color: timedSubsEnabled ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
            boxShadow: 'none',
          }}
        >
          Timed Lines ({subtitleCues.length})
        </button>
        <button
          type="button"
          onClick={() => setTimedSubsEnabled(false)}
          className="flex-1 border px-2.5 py-1.5 text-[10px] font-bold cursor-pointer"
          style={{
            borderColor: !timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-border)',
            backgroundColor: !timedSubsEnabled ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
            color: !timedSubsEnabled ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
            boxShadow: 'none',
          }}
        >
          One Fixed Line
        </button>
      </div>

      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => srtInputRef.current?.click()}
          className="inline-flex flex-1 items-center justify-center gap-1 border py-1.5 text-[10px] font-semibold cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)', color: 'var(--hzf-text)', boxShadow: 'none' }}
        >
          <Upload className="h-3 w-3" /> Import .SRT
        </button>
        <input ref={srtInputRef} type="file" accept=".srt,.txt" onChange={handleImportSrt} className="hidden" />
        <button
          type="button"
          onClick={handleExportSrt}
          className="inline-flex flex-1 items-center justify-center gap-1 border py-1.5 text-[10px] font-semibold cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)', color: 'var(--hzf-text)', boxShadow: 'none' }}
        >
          <Download className="h-3 w-3" /> Export .SRT
        </button>
        <button
          type="button"
          onClick={() => addSubtitleCue(currentTime, 2.5, 'New caption')}
          className="inline-flex items-center justify-center gap-1 border px-2.5 py-1.5 text-[10px] font-bold cursor-pointer"
          style={{ borderColor: 'var(--hzf-accent)', backgroundColor: 'var(--hzf-accent)', color: 'var(--hzf-accent-ink, #FFFFFF)' }}
        >
          <Plus className="h-3 w-3" /> Line
        </button>
      </div>

      {/* Timed Lines List */}
      {subtitleCues.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {subtitleCues.map((cue) => (
            <div
              key={cue.id}
              className="flex flex-col gap-1 border p-2"
              style={{ borderRadius: 'var(--hzf-radius-sm)', borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
            >
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <button
                  type="button"
                  onClick={() => setTime(cue.start)}
                  className="font-mono font-bold cursor-pointer"
                  style={{ color: 'var(--hzf-accent)', boxShadow: 'none' }}
                >
                  {fmt(cue.start)} → {fmt(cue.end)}
                </button>
                <button
                  type="button"
                  onClick={() => removeSubtitleCue(cue.id)}
                  className="text-[#FF453A] cursor-pointer"
                  style={{ boxShadow: 'none' }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
              <input
                type="text"
                value={cue.text}
                onChange={(e) => updateSubtitleCue(cue.id, { text: e.target.value })}
                className="border px-2 py-1 text-xs"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default TranscriptPanel;
