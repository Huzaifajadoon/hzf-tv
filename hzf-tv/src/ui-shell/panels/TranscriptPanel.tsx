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
  Square,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, useRef, useState } from 'react';
import { IosColorPicker } from '../../components/IosColorPicker';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { BlendModeValue } from '../../types/studio';
import { transcribeAudio } from '../../utils/transcribe';

function fmt(sec: number) {
  return `${Math.max(0, sec).toFixed(1)}s`;
}

function toSrtTime(sec: number) {
  const s = Math.max(0, sec);
  const pad = (n: number, z = 2) => String(n).padStart(z, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(Math.floor(s % 60))},${pad(Math.round((s - Math.floor(s)) * 1000), 3)}`;
}

function parseSrtTime(raw: string) {
  const parts = raw.trim().replace(',', '.').split(':').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

function parseSrt(content: string) {
  const out: { start: number; end: number; text: string }[] = [];
  for (const block of content.replace(/\r/g, '').split(/\n\n+/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i === -1) continue;
    const [a, b] = lines[i].split('-->');
    const text = lines.slice(i + 1).join(' ').trim();
    if (!text) continue;
    const start = parseSrtTime(a);
    out.push({ start, end: Math.max(start + 0.4, parseSrtTime(b)), text });
  }
  return out;
}

const WHISPER_MODELS = [
  { id: 'onnx-community/whisper-tiny.en', label: 'EN Fast', note: '~40 MB · English' },
  { id: 'onnx-community/whisper-base', label: 'Urdu / HI / EN', note: '~150 MB · Multilingual' },
  { id: 'onnx-community/whisper-small.en', label: 'EN Accurate', note: '~240 MB · English' },
  { id: 'onnx-community/whisper-large-v3-turbo', label: 'Studio Pro', note: '~560 MB · Strong device' },
];

const SUB_PRESETS: {
  id: string;
  label: string;
  glassBlurPx: number;
  glassOpacity: number;
  blendMode: BlendModeValue;
  opacity: number;
  fill: number;
  color: string;
}[] = [
  { id: 'clean', label: 'Clean', glassBlurPx: 0, glassOpacity: 0, blendMode: 'normal', opacity: 100, fill: 100, color: '#FFFFFF' },
  { id: 'dark-pill', label: 'Dark Pill', glassBlurPx: 6, glassOpacity: 0.72, blendMode: 'normal', opacity: 100, fill: 100, color: '#FFFFFF' },
  { id: 'frosted', label: 'Frosted', glassBlurPx: 20, glassOpacity: 0.38, blendMode: 'normal', opacity: 100, fill: 100, color: '#FFFFFF' },
  { id: 'cinema', label: 'Cinema', glassBlurPx: 0, glassOpacity: 0, blendMode: 'normal', opacity: 96, fill: 100, color: '#F5E6B3' },
  { id: 'bold-box', label: 'Bold Box', glassBlurPx: 0, glassOpacity: 0.88, blendMode: 'normal', opacity: 100, fill: 100, color: '#FFFFFF' },
  { id: 'gold-pop', label: 'Gold Pop', glassBlurPx: 8, glassOpacity: 0.65, blendMode: 'normal', opacity: 100, fill: 100, color: '#FFD60A' },
  { id: 'editorial', label: 'Editorial', glassBlurPx: 14, glassOpacity: 0.25, blendMode: 'normal', opacity: 100, fill: 100, color: '#F5F5F7' },
  { id: 'soft-min', label: 'Soft Min', glassBlurPx: 4, glassOpacity: 0.16, blendMode: 'normal', opacity: 92, fill: 100, color: '#E5E5EA' },
];

const CREATOR_FONTS = [
  'Inter',
  'Montserrat',
  'Poppins',
  'Bebas Neue',
  'Anton',
  'Oswald',
  'Playfair Display',
  'Space Grotesk',
  'DM Sans',
  'Plus Jakarta Sans',
  'Archivo Black',
  'Syne',
  'Cormorant Garamond',
  'Noto Nastaliq Urdu',
];

const TEXT_ANIMATIONS: { id: 'none' | 'fade' | 'slideUp' | 'pop' | 'zoomIn'; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade In' },
  { id: 'slideUp', label: 'Slide Up' },
  { id: 'pop', label: 'Pop' },
  { id: 'zoomIn', label: 'Zoom In' },
];

function loadGoogleFont(name: string) {
  const id = `gf-${name.toLowerCase().replace(/\s+/g, '-')}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name)}:wght@400;600;700;800&display=swap`;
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

  const tracks = useTimelineStore((s) => s.tracks);
  const preview = useTimelineStore((s) => s.layerPreview);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);
  const timedSubsEnabled = useTimelineStore((s) => s.timedSubsEnabled);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const updateTrackBlend = useTimelineStore((s) => s.updateTrackBlend);
  const addSubtitleCue = useTimelineStore((s) => s.addSubtitleCue);
  const updateSubtitleCue = useTimelineStore((s) => s.updateSubtitleCue);
  const removeSubtitleCue = useTimelineStore((s) => s.removeSubtitleCue);
  const clearSubtitleCues = useTimelineStore((s) => s.clearSubtitleCues);
  const setTimedSubsEnabled = useTimelineStore((s) => s.setTimedSubsEnabled);
  const subColor = useTimelineStore((s) => s.subColor);
  const setSubColor = useTimelineStore((s) => s.setSubColor);
  const customFont = useTimelineStore((s) => s.captionFont);
  const setCaptionFont = useTimelineStore((s) => s.setCaptionFont);
  const activeAnim = useTimelineStore((s) => s.subAnimation);
  const setSubAnimation = useTimelineStore((s) => s.setSubAnimation);
  const addTextLayer = useTimelineStore((s) => s.addTextLayer);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const activeVideo = assets.find((a) => a.id === activeVideoId && !a.id.startsWith('demo-'));
  const activeAudio = assets.find((a) => a.id === activeAudioId);
  const mediaUrl = activeAudio?.objectUrl || activeVideo?.objectUrl || '';
  const subTrack = tracks.find((t) => t.id === 'trk-subtitle');

  const srtInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const recogRef = useRef<any>(null);

  const [activePreset, setActivePreset] = useState('clean');
  const [autoMode, setAutoMode] = useState<'audio' | 'mic' | 'script'>('audio');
  const [whisperModel, setWhisperModel] = useState(WHISPER_MODELS[0].id);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [autoStatus, setAutoStatus] = useState('');
  const [scriptText, setScriptText] = useState('');
  const [wordsPerLine, setWordsPerLine] = useState(4);

  const isLocked = (subTrack?.locked ?? false) || brandLocked;
  const boxOn = preview.glassOpacity > 0.02;

  const applySubPreset = (p: typeof SUB_PRESETS[number]) => {
    if (isLocked) return;
    setActivePreset(p.id);
    updateLayerPreview({ glassBlurPx: p.glassBlurPx, glassOpacity: p.glassOpacity }, `Subtitle preset: ${p.label}`);
    updateTrackBlend('trk-subtitle', { blendMode: p.blendMode, opacity: p.opacity, fill: p.fill });
    setSubColor(p.color);
  };

  const handleToggleBox = () => {
    if (isLocked) return;
    if (boxOn) {
      updateLayerPreview({ glassBlurPx: 0, glassOpacity: 0 }, 'Caption box off');
    } else {
      updateLayerPreview({ glassBlurPx: 10, glassOpacity: 0.6 }, 'Caption box on');
    }
  };

  const handleDefaultStyle = () => {
    if (isLocked) return;
    setActivePreset('clean');
    updateLayerPreview({ glassBlurPx: 0, glassOpacity: 0 }, 'Reset caption style');
    updateTrackBlend('trk-subtitle', { blendMode: 'normal', opacity: 100, fill: 100 });
    setSubColor('#FFFFFF');
    setCaptionFont('Inter');
    setSubAnimation('none');
    setAutoStatus('Caption style reset to default.');
  };

  const applyFont = (name: string) => {
    loadGoogleFont(name);
    setCaptionFont(name);
    setAutoStatus(`Font set to ${name}`);
  };

  const handleTranscribeAudio = async () => {
    if (!mediaUrl) {
      setAutoStatus('Import a video or audio clip first (+ Import at top).');
      return;
    }
    setBusy(true);
    setAutoStatus('Preparing in-browser Whisper model…');
    try {
      const chunks = await transcribeAudio(mediaUrl, whisperModel, (_pct, label) => setAutoStatus(label));
      if (chunks.length > 0) {
        clearSubtitleCues();
        for (const ch of chunks) addSubtitleCue(ch.start, Math.max(0.5, ch.end - ch.start), ch.text);
        setTimedSubsEnabled(true);
        setAutoStatus(`Added ${chunks.length} timed captions to your Timeline!`);
      } else {
        setAutoStatus('No clear speech detected in this clip.');
      }
    } catch (err: any) {
      setAutoStatus(`Could not load model (${err?.message || 'network blocked'}). Try Mic or Paste Script.`);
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
      setAutoStatus('Live mic needs Chrome.');
      return;
    }
    try {
      const recog = new SpeechRec();
      recog.continuous = true;
      recog.interimResults = false;
      recog.onresult = (e: any) => {
        const spoken = String(e.results[e.results.length - 1]?.[0]?.transcript || '').trim();
        if (spoken) {
          addSubtitleCue(usePlaybackStore.getState().currentTime, 2.5, spoken);
          setAutoStatus(`Added: "${spoken}"`);
        }
      };
      recog.onerror = (ev: { error?: string }) => {
        setListening(false);
        const code = ev?.error;
        if (code === 'no-speech') setAutoStatus('No speech detected — try speaking closer to the mic.');
        else if (code === 'network') setAutoStatus('Speech service network error — check connection.');
        else if (code === 'audio-capture') setAutoStatus('No microphone found.');
        else setAutoStatus('Mic permission denied.');
      };
      recog.onend = () => setListening(false);
      recogRef.current = recog;
      recog.start();
      setListening(true);
      setAutoStatus('Listening… (Chrome sends mic audio to Google — not offline/private)');
    } catch {
      setListening(false);
      setAutoStatus('Could not start mic.');
    }
  };

  const handleBuildFromScript = () => {
    const words = scriptText.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      setAutoStatus('Paste some text first.');
      return;
    }
    const size = Math.max(1, wordsPerLine);
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += size) chunks.push(words.slice(i, i + size).join(' '));
    const per = Math.max(0.25, duration / chunks.length);
    clearSubtitleCues();
    chunks.forEach((line, i) => addSubtitleCue(i * per, per, line));
    setTimedSubsEnabled(true);
    setAutoStatus(`Created ${chunks.length} evenly spaced lines from script (no AI).`);
  };

  const handleFontUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const name = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9 _-]/g, '') || 'CustomFont';
    const fontUrl = URL.createObjectURL(file);
    const face = new FontFace(name, `url(${fontUrl})`);
    face.load()
      .then((f) => {
        document.fonts.add(f);
        setCaptionFont(name);
        setAutoStatus(`Loaded font: ${name}`);
      })
      .catch(() => setAutoStatus('Use .ttf, .otf, or .woff2.'))
      .finally(() => URL.revokeObjectURL(fontUrl));
    e.target.value = '';
  };

  const handleImportSrt = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseSrt(String(reader.result || ''));
      if (!parsed.length) {
        setAutoStatus('No valid cues in .SRT.');
        return;
      }
      clearSubtitleCues();
      parsed.forEach((c) => addSubtitleCue(c.start, c.end - c.start, c.text));
      setTimedSubsEnabled(true);
      setAutoStatus(`Imported ${parsed.length} captions.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportSrt = () => {
    if (!subtitleCues.length) {
      setAutoStatus('Add captions before exporting .SRT.');
      return;
    }
    const content = subtitleCues
      .map((c, i) => `${i + 1}\n${toSrtTime(c.start)} --> ${toSrtTime(c.end)}\n${c.text}`)
      .join('\n\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jadoon-agency-subtitles.srt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button type="button" onClick={togglePlay} className="hzf-glass-pill-active flex h-7 w-7 items-center justify-center cursor-pointer">
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
          <span className="font-mono text-[11px] font-semibold tabular-nums">{fmt(currentTime)} / {fmt(duration)}</span>
        </div>
        <button
          type="button"
          disabled={isLocked}
          onClick={handleDefaultStyle}
          title="Reset caption style to default"
          className="hzf-glass-pill inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45"
        >
          <RotateCcw className="h-3 w-3" /> Default
        </button>
      </div>

      <div className="hzf-glass-card flex flex-col gap-2 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-bold">
            <Sparkles className="h-3.5 w-3.5" /> Auto-Captions
          </span>
          <div className="flex gap-1">
            {([{ id: 'audio', label: 'Audio' }, { id: 'mic', label: 'Mic' }, { id: 'script', label: 'Script' }] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setAutoMode(m.id)}
                className={`px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${autoMode === m.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {autoMode === 'audio' && (
          <>
            <p className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
              Whisper AI runs privately in your browser (downloads once &amp; caches). Runs on the main thread, so the screen may briefly pause while transcribing.
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {WHISPER_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setWhisperModel(m.id)}
                  className={`flex flex-col items-center px-2 py-1.5 text-[10px] cursor-pointer ${whisperModel === m.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                >
                  <span className="font-bold">{m.label}</span>
                  <span className="text-[9px] opacity-80">{m.note}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleTranscribeAudio}
              className="hzf-glass-pill-active inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-bold cursor-pointer disabled:opacity-50"
            >
              <Cpu className="h-3.5 w-3.5" />
              {busy ? 'Generating…' : 'Generate Subtitles from Audio'}
            </button>
          </>
        )}

        {autoMode === 'mic' && (
          <>
            <p className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
              Uses Chrome&apos;s Web Speech API — sends mic audio to Google servers (not offline or private).
            </p>
            <button
              type="button"
              onClick={handleToggleMic}
              className="hzf-glass-pill-active inline-flex items-center justify-center gap-1.5 py-2.5 text-[11px] font-bold cursor-pointer"
            >
              {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              {listening ? 'Stop Live Mic' : 'Start Live Mic (Google Cloud)'}
            </button>
          </>
        )}

        {autoMode === 'script' && (
          <div className="flex flex-col gap-2">
            <p className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
              Not AI — splits pasted text into evenly spaced lines across your clip length.
            </p>
            <textarea
              rows={3}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder="Paste script to split into timed lines..."
              className="px-2.5 py-2 text-xs"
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
                  className="w-12 px-1.5 py-0.5 text-center"
                />
              </label>
              <button type="button" onClick={handleBuildFromScript} className="hzf-glass-pill-active shrink-0 whitespace-nowrap px-3 py-1.5 text-[11px] font-bold cursor-pointer">
                Build Lines
              </button>
            </div>
          </div>
        )}

        {autoStatus && <div className="text-[10px] font-medium" style={{ color: 'var(--hzf-accent)' }}>{autoStatus}</div>}
      </div>

      <div className="hzf-glass-card flex flex-col gap-2 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-bold">
            <Type className="h-3.5 w-3.5" /> Fonts ({customFont})
          </span>
          <div className="flex items-center gap-1.5">
            <IosColorPicker label="Text" value={subColor} onChange={setSubColor} defaultValue="#FFFFFF" align="right" title="Subtitle color" />
            <button type="button" onClick={() => fontInputRef.current?.click()} className="hzf-glass-pill inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold cursor-pointer">
              <Upload className="h-3 w-3" /> Font
            </button>
            <input ref={fontInputRef} type="file" accept=".ttf,.otf,.woff,.woff2" onChange={handleFontUpload} className="hidden" />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 pb-0.5">
          {CREATOR_FONTS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => applyFont(f)}
              style={{ fontFamily: `"${f}", sans-serif` }}
              className={`shrink-0 px-2.5 py-1 text-[10px] cursor-pointer ${customFont === f ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="hzf-glass-card flex shrink-0 flex-col gap-2 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold">Caption Styles</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isLocked}
              onClick={handleToggleBox}
              title="Toggle background box behind captions"
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2 py-0.5 text-[10px] font-semibold cursor-pointer disabled:opacity-45 ${boxOn ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
            >
              <Square className="h-2.5 w-2.5" /> Box: {boxOn ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() => {
                addTextLayer('New Title');
                window.dispatchEvent(new CustomEvent('hzf-select-layer', { detail: 'text' }));
              }}
              className="hzf-glass-pill inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Text
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {SUB_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={isLocked}
              onClick={() => applySubPreset(p)}
              className={`px-1.5 py-2 text-[10px] font-bold cursor-pointer disabled:opacity-45 ${activePreset === p.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5 pb-0.5">
          {TEXT_ANIMATIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSubAnimation(a.id)}
              className={`shrink-0 px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${activeAnim === a.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTimedSubsEnabled(true)}
          className={`flex-1 py-1.5 text-[10px] font-bold cursor-pointer ${timedSubsEnabled ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
        >
          Timed Lines ({subtitleCues.length})
        </button>
        <button
          type="button"
          onClick={() => setTimedSubsEnabled(false)}
          className={`flex-1 py-1.5 text-[10px] font-bold cursor-pointer ${!timedSubsEnabled ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
        >
          One Fixed Line
        </button>
      </div>

      <div className="flex gap-1.5">
        <button type="button" onClick={() => srtInputRef.current?.click()} className="hzf-glass-pill inline-flex flex-1 items-center justify-center gap-1 py-1.5 text-[10px] font-semibold cursor-pointer">
          <Upload className="h-3 w-3" /> Import .SRT
        </button>
        <input ref={srtInputRef} type="file" accept=".srt,.txt" onChange={handleImportSrt} className="hidden" />
        <button type="button" onClick={handleExportSrt} className="hzf-glass-pill inline-flex flex-1 items-center justify-center gap-1 py-1.5 text-[10px] font-semibold cursor-pointer">
          <Download className="h-3 w-3" /> Export .SRT
        </button>
        <button type="button" onClick={() => addSubtitleCue(currentTime, 2.5, 'New caption')} className="hzf-glass-pill-active inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[10px] font-bold cursor-pointer">
          <Plus className="h-3 w-3" /> Line
        </button>
      </div>

      {subtitleCues.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {subtitleCues.map((cue) => (
            <div key={cue.id} className="hzf-card flex flex-col gap-1 p-2">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <button type="button" onClick={() => setTime(cue.start)} className="font-mono font-bold cursor-pointer" style={{ color: 'var(--hzf-accent)' }}>
                  {fmt(cue.start)} → {fmt(cue.end)}
                </button>
                <button type="button" onClick={() => removeSubtitleCue(cue.id)} className="cursor-pointer" style={{ color: 'var(--hzf-text-muted)' }}>
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
              <input type="text" value={cue.text} onChange={(e) => updateSubtitleCue(cue.id, { text: e.target.value })} className="px-2 py-1 text-xs" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default TranscriptPanel;
