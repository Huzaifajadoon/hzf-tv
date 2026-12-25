import {
  ChevronDown,
  ChevronRight,
  Cpu,
  Crop,
  Download,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Move,
  Music,
  Palette,
  RotateCcw,
  Shapes as ShapesIcon,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { evaluateKeyframeValue, useKeyframeStore } from '../../stores/keyframeStore';
import type { ShapeKind } from '../../stores/keyframeStore';
import { AUDIO_PRESETS, COLOR_PRESETS, useMediaEffectsStore } from '../../stores/mediaEffectsStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { BlendModeValue, MaskShape } from '../../types/studio';

type TargetLayer = 'video' | 'image' | 'text' | 'subtitle' | 'shapes' | 'voice';
type SectionKey = 'transform' | 'crop' | 'blend' | 'color' | 'text' | 'shapes' | 'voice';

const LAYER_TABS: { key: TargetLayer; label: string; trackId?: string }[] = [
  { key: 'video', label: 'Video', trackId: 'trk-video' },
  { key: 'image', label: 'Photo', trackId: 'trk-image' },
  { key: 'text', label: 'Title', trackId: 'trk-text' },
  { key: 'subtitle', label: 'Sub', trackId: 'trk-subtitle' },
  { key: 'shapes', label: 'Shapes' },
  { key: 'voice', label: 'Voice', trackId: 'trk-audio' },
];

const BLEND_OPTIONS: { value: BlendModeValue; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'plus-lighter', label: 'Glow' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'darken', label: 'Darken' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
  { value: 'hue', label: 'Hue' },
  { value: 'color', label: 'Color' },
  { value: 'luminosity', label: 'Bright' },
];

const SHAPE_KINDS: { value: ShapeKind; label: string }[] = [
  { value: 'rect', label: 'Box' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'circle', label: 'Circle' },
  { value: 'pill', label: 'Pill' },
  { value: 'line', label: 'Line' },
  { value: 'arrow', label: 'Arrow' },
];

const MASK_OPTIONS: { value: MaskShape; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'rect', label: 'Box' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'circle', label: 'Circle' },
  { value: 'diamond', label: 'Diamond' },
];

const COLOR_SWATCHES = [
  '#FFFFFF', '#E5E7EB', '#9CA3AF', '#374151', '#000000',
  '#0A84FF', '#64D2FF', '#30D158', '#FFD60A', '#FF9F0A',
  '#FF375F', '#BF5AF2',
];

interface AudioSepModel {
  id: string;
  label: string;
  platform: string;
  size: string;
  engine: 'eq' | 'mdx' | 'demucs' | 'onnx-manual';
  modelKey?: string;
  stems: string[];
  note: string;
  repoUrl: string;
}

interface SeparatedStemResult {
  name: string;
  url: string;
}

function encodeStereoWavBlob(left: Float32Array, right: Float32Array, sampleRate = 44100): Blob {
  const numSamples = Math.min(left.length, right.length);
  const buffer = new ArrayBuffer(44 + numSamples * 4);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 4, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 4, true);
  let pos = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(pos, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(pos + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    pos += 4;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

const AUDIO_SEPARATION_MODELS: AudioSepModel[] = [
  {
    id: 'quick-eq',
    label: 'Quick EQ',
    platform: 'Built-in DSP',
    size: '0 MB · Instant',
    engine: 'eq',
    stems: ['Original', 'Voice Only', 'Music Boost', 'Denoise'],
    note: 'Instant browser EQ filter presets — zero download.',
    repoUrl: '',
  },
  {
    id: 'uvr-kara-2',
    label: 'UVR Kara 2',
    platform: 'web-audio-separation',
    size: '~30 MB · 1x',
    engine: 'mdx',
    modelKey: 'UVR_MDXNET_KARA_2',
    stems: ['Vocals', 'Instrumental'],
    note: 'MDXNet Karaoke — fastest for phones, keeps backing vocals.',
    repoUrl: 'https://github.com/incidentist/web-audio-separation',
  },
  {
    id: 'uvr-voc-ft',
    label: 'UVR Voc FT',
    platform: 'web-audio-separation',
    size: '~67 MB · 1x',
    engine: 'mdx',
    modelKey: 'UVR-MDX-NET-Voc_FT',
    stems: ['Vocals', 'Instrumental'],
    note: 'Removes lead + backing vocals cleanly.',
    repoUrl: 'https://github.com/incidentist/web-audio-separation',
  },
  {
    id: 'kim-vocal-2',
    label: 'Kim Vocal 2',
    platform: 'web-audio-separation',
    size: '~67 MB · 1x',
    engine: 'mdx',
    modelKey: 'Kim_Vocal_2',
    stems: ['Vocals', 'Instrumental'],
    note: 'Aggressive studio vocal isolation.',
    repoUrl: 'https://github.com/incidentist/web-audio-separation',
  },
  {
    id: 'uvr-main',
    label: 'UVR Main',
    platform: 'web-audio-separation',
    size: '~67 MB · 1x',
    engine: 'mdx',
    modelKey: 'UVR_MDXNET_Main',
    stems: ['Vocals', 'Instrumental'],
    note: 'Balanced general-purpose vocal/music split.',
    repoUrl: 'https://github.com/incidentist/web-audio-separation',
  },
  {
    id: 'demucs-ht',
    label: 'Demucs HT',
    platform: 'demucs-web',
    size: '~172 MB · 4-Stem',
    engine: 'demucs',
    stems: ['Vocals', 'Drums', 'Bass', 'Other'],
    note: 'Meta HTDemucs ONNX (44.1 kHz stereo, WebGPU/WASM).',
    repoUrl: 'https://github.com/timcsy/demucs-web',
  },
  {
    id: 'demucs-6s',
    label: 'Demucs 6-Stem',
    platform: 'demucs-onnx',
    size: '~258 MB · 6-Stem',
    engine: 'onnx-manual',
    stems: ['Vocals', 'Drums', 'Bass', 'Guitar', 'Piano', 'Other'],
    note: 'StemSplit 6-stem ONNX (EQ preview; standalone Hugging Face weights).',
    repoUrl: 'https://pypi.org/project/demucs-onnx/',
  },
  {
    id: 'demucs-ft',
    label: 'Demucs FT',
    platform: 'demucs-onnx',
    size: '~316 MB · Max',
    engine: 'onnx-manual',
    stems: ['Vocals', 'Drums', 'Bass', 'Other'],
    note: 'Specialist fine-tuned ONNX (EQ preview; standalone Hugging Face weights).',
    repoUrl: 'https://pypi.org/project/demucs-onnx/',
  },
];

function AccordionSection({
  title,
  Icon,
  open,
  onToggle,
  onReset,
  children,
}: {
  title: string;
  Icon: any;
  open: boolean;
  onToggle: () => void;
  onReset?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="hzf-glass-card overflow-hidden">
      <div
        onClick={onToggle}
        className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5 select-none"
      >
        <div className="flex items-center gap-2 text-[11px] font-semibold">
          <Icon className="h-3.5 w-3.5" style={{ color: 'var(--hzf-accent)' }} />
          <span>{title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          {open && onReset && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReset();
              }}
              className="hzf-glass-pill cursor-pointer px-2 py-0.5 text-[9px] font-semibold"
            >
              Reset
            </button>
          )}
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 opacity-70" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 opacity-70" />
          )}
        </div>
      </div>
      {open && <div className="border-t border-white/10 p-3">{children}</div>}
    </div>
  );
}

export function InspectorPanel() {
  const tracks = useTimelineStore((s) => s.tracks);
  const selectedTrackId = useTimelineStore((s) => s.selectedTrackId);
  const preview = useTimelineStore((s) => s.layerPreview);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);
  const updateTrackBlend = useTimelineStore((s) => s.updateTrackBlend);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const cropMask = useTimelineStore((s) => s.cropMask);
  const updateCropMask = useTimelineStore((s) => s.updateCropMask);
  const resetCropMask = useTimelineStore((s) => s.resetCropMask);
  const videoFit = useTimelineStore((s) => s.videoFit);
  const setVideoFit = useTimelineStore((s) => s.setVideoFit);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const addKeyframe = useKeyframeStore((s) => s.addKeyframe);
  const clearKeyframes = useKeyframeStore((s) => s.clearKeyframes);
  const shapes = useKeyframeStore((s) => s.shapes);
  const addShape = useKeyframeStore((s) => s.addShape);
  const updateShape = useKeyframeStore((s) => s.updateShape);
  const removeShape = useKeyframeStore((s) => s.removeShape);
  const clearShapes = useKeyframeStore((s) => s.clearShapes);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const colorGrade = useMediaEffectsStore((s) => s.color);
  const setColor = useMediaEffectsStore((s) => s.setColor);
  const applyColorPreset = useMediaEffectsStore((s) => s.applyColorPreset);
  const resetColor = useMediaEffectsStore((s) => s.resetColor);

  const audioMix = useMediaEffectsStore((s) => s.audio);
  const setAudio = useMediaEffectsStore((s) => s.setAudio);
  const applyAudioPreset = useMediaEffectsStore((s) => s.applyAudioPreset);
  const resetAudio = useMediaEffectsStore((s) => s.resetAudio);

  const assets = useProjectStore((s) => s.assets);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);
  const addLocalFiles = useProjectStore((s) => s.addLocalFiles);

  const trackIdToTab = (id: string | null): TargetLayer => {
    if (id === 'trk-video') return 'video';
    if (id === 'trk-image') return 'image';
    if (id === 'trk-subtitle') return 'subtitle';
    if (id === 'trk-audio') return 'voice';
    return 'text';
  };

  const [selected, setSelected] = useState<TargetLayer>(() => trackIdToTab(selectedTrackId));
  const [openSec, setOpenSec] = useState<Record<SectionKey, boolean>>({
    transform: false,
    crop: false,
    blend: false,
    color: false,
    text: true,
    shapes: true,
    voice: true,
  });
  const [shapeColor, setShapeColor] = useState('#0A84FF');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [textGradMode, setTextGradMode] = useState<'solid' | 'linear' | 'radial'>('solid');
  const [voiceIso, setVoiceIso] = useState<'off' | 'voice' | 'music' | 'denoise'>('off');
  const [sepModelId, setSepModelId] = useState<string>(AUDIO_SEPARATION_MODELS[0].id);
  const [sepStem, setSepStem] = useState<string>('Vocals');
  const [sepStatus, setSepStatus] = useState<string>('');
  const [sepBusy, setSepBusy] = useState<boolean>(false);
  const [sepProgress, setSepProgress] = useState<number>(0);
  const [sepResults, setSepResults] = useState<SeparatedStemResult[]>([]);
  const audioFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSelected(trackIdToTab(selectedTrackId));
  }, [selectedTrackId]);

  useEffect(() => {
    const onPick = (e: Event) => {
      const layer = (e as CustomEvent).detail as string | undefined;
      if (layer === 'video' || layer === 'image' || layer === 'text' || layer === 'subtitle' || layer === 'shapes') {
        setSelected(layer);
      } else if (layer === 'audio' || layer === 'voice') {
        setSelected('voice');
      }
    };
    window.addEventListener('hzf-select-layer', onPick);
    return () => window.removeEventListener('hzf-select-layer', onPick);
  }, []);

  const toggleSec = (k: SectionKey) =>
    setOpenSec((prev) => ({ ...prev, [k]: !prev[k] }));

  const meta = LAYER_TABS.find((t) => t.key === selected) ?? LAYER_TABS[0];
  const track = meta.trackId ? tracks.find((t) => t.id === meta.trackId) : undefined;
  const isLocked = (track?.locked ?? false) || (selected === 'subtitle' && brandLocked);
  const isHidden = track?.hidden ?? false;

  const activeAudio = assets.find((a) => a.id === activeAudioId);
  const audioTrack = tracks.find((t) => t.id === 'trk-audio');

  const currentBlend: BlendModeValue =
    selected === 'text' ? preview.blendMode : track?.blendMode ?? 'normal';
  const currentOpacity = selected === 'text' ? preview.opacity : track?.opacity ?? 100;
  const currentFill = selected === 'text' ? preview.fill : track?.fill ?? 100;

  const applyBlend = (mode: BlendModeValue) => {
    if (isLocked) return;
    if (selected === 'text') {
      updateLayerPreview({ blendMode: mode }, `Title blend: ${mode}`);
      updateTrackBlend('trk-text', { blendMode: mode });
    } else if (track) {
      updateTrackBlend(track.id, { blendMode: mode });
    }
  };

  const applyOpacity = (val: number) => {
    if (isLocked) return;
    if (selected === 'text') {
      updateLayerPreview({ opacity: val }, 'Title opacity');
      updateTrackBlend('trk-text', { opacity: val });
    } else if (track) {
      updateTrackBlend(track.id, { opacity: val });
    }
  };

  const applyFill = (val: number) => {
    if (isLocked) return;
    if (selected === 'text') {
      updateLayerPreview({ fill: val }, 'Title fill');
      updateTrackBlend('trk-text', { fill: val });
    } else if (track) {
      updateTrackBlend(track.id, { fill: val });
    }
  };

  const applyVoiceSeparation = (mode: 'off' | 'voice' | 'music' | 'denoise') => {
    setVoiceIso(mode);
    if (mode === 'voice') setAudio({ clarity: 95, bass: -4, treble: 5, volume: 118 });
    else if (mode === 'music') setAudio({ clarity: 20, bass: 6, treble: 2, volume: 105 });
    else if (mode === 'denoise') setAudio({ clarity: 75, bass: -3, treble: -2, volume: 105 });
    else resetAudio();
  };

  const activeSepModel =
    AUDIO_SEPARATION_MODELS.find((m) => m.id === sepModelId) ?? AUDIO_SEPARATION_MODELS[0];

  const handleSelectSepModel = (model: AudioSepModel) => {
    setSepModelId(model.id);
    setSepStem(model.stems[0]);
    setSepStatus('');
    setSepProgress(0);
  };

  const applyEqPreviewForStem = (stem: string) => {
    if (stem === 'Vocals' || stem === 'Voice Only') applyVoiceSeparation('voice');
    else if (stem === 'Instrumental' || stem === 'Music Boost' || stem === 'Guitar' || stem === 'Piano') {
      applyVoiceSeparation('music');
    } else if (stem === 'Drums' || stem === 'Bass') {
      setVoiceIso('music');
      setAudio({ clarity: 30, bass: 8, treble: 1, volume: 110 });
    } else if (stem === 'Denoise' || stem === 'Other') {
      applyVoiceSeparation('denoise');
    } else {
      applyVoiceSeparation('off');
    }
  };

  const handleRunAudioSeparation = async () => {
    if (activeSepModel.engine === 'eq') {
      applyEqPreviewForStem(sepStem);
      setSepStatus(`Applied instant ${sepStem} EQ filter (0 MB).`);
      return;
    }

    if (activeSepModel.engine === 'onnx-manual') {
      applyEqPreviewForStem(sepStem);
      setSepStatus(
        `Previewed "${sepStem}" with fast EQ. ${activeSepModel.label} uses standalone Hugging Face ONNX weights (use UVR or Demucs HT above for live in-browser splitting).`,
      );
      return;
    }

    const sourceUrl = activeAudio?.url;
    if (!sourceUrl) {
      setSepStatus('Import an audio file first (tap Import above), then run AI separation.');
      return;
    }

    setSepBusy(true);
    setSepProgress(5);
    setSepResults([]);
    setSepStatus(`Loading ${activeSepModel.label} engine in your browser (${activeSepModel.size})…`);

    try {
      const dynamicImport = new Function('u', 'return import(u)');

      if (activeSepModel.engine === 'mdx' && activeSepModel.modelKey) {
        const mod: any = await dynamicImport('https://esm.sh/web-audio-separation@0.3.1');
        setSepProgress(20);
        setSepStatus(`Downloading ${activeSepModel.modelKey} (${activeSepModel.size}, cached locally after 1st run)…`);
        const separator = mod.createSeparator(activeSepModel.modelKey, {
          mdx: { executionProviders: ['webgpu', 'wasm'] },
        });
        await separator.loadModel();
        setSepProgress(60);
        setSepStatus('Separating audio stems inside your browser…');
        const stemUrls: string[] = await separator.separate(sourceUrl);
        const mapped: SeparatedStemResult[] = stemUrls.map((url, idx) => ({
          name: activeSepModel.stems[idx] ?? `Stem ${idx + 1}`,
          url,
        }));
        setSepResults(mapped);
        setSepProgress(100);
        applyEqPreviewForStem(sepStem);
        setSepStatus(`Done! ${mapped.length} separated stems ready to play or download below.`);
      } else if (activeSepModel.engine === 'demucs') {
        const ort: any = await dynamicImport('https://esm.sh/onnxruntime-web@1.31.1');
        const demucsMod: any = await dynamicImport('https://esm.sh/demucs-web@1.0.2');
        setSepProgress(15);
        setSepStatus('Downloading Meta HTDemucs (~172 MB, cached locally after 1st run)…');
        const processor = new demucsMod.DemucsProcessor({
          ort,
          sessionOptions: { enableCpuMemArena: false, enableMemPattern: false },
          onDownloadProgress: (loaded: number, total: number) => {
            if (total > 0) {
              const pct = Math.min(55, Math.round(15 + (loaded / total) * 40));
              setSepProgress(pct);
            }
          },
          onProgress: (info: any) => {
            const p = typeof info === 'number' ? info : info?.progress ?? 0;
            setSepProgress(Math.min(95, Math.round(55 + p * 40)));
            setSepStatus(`Separating 4 stems… ${Math.round(p * 100)}%`);
          },
        });
        await processor.loadModel(demucsMod.CONSTANTS.DEFAULT_MODEL_URL);
        setSepStatus('Decoding audio to 44.1 kHz stereo…');
        const resp = await fetch(sourceUrl);
        const arrayBuf = await resp.arrayBuffer();
        const audioCtx = new AudioContext({ sampleRate: 44100 });
        const decoded = await audioCtx.decodeAudioData(arrayBuf);
        const left = decoded.getChannelData(0);
        const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : left;
        const result = await processor.separate(left, right);
        await audioCtx.close();

        const mapped: SeparatedStemResult[] = (['vocals', 'drums', 'bass', 'other'] as const).map((k) => ({
          name: k.charAt(0).toUpperCase() + k.slice(1),
          url: URL.createObjectURL(encodeStereoWavBlob(result[k].left, result[k].right, 44100)),
        }));
        setSepResults(mapped);
        setSepProgress(100);
        applyEqPreviewForStem(sepStem);
        setSepStatus('Done! 4 separated stems ready to play or download below.');
      }
    } catch (err: any) {
      const msg = err?.message || 'network or memory limit';
      applyEqPreviewForStem(sepStem);
      setSepStatus(
        `Could not run ${activeSepModel.label} (${msg}). Applied ${sepStem} EQ preview instead (try UVR Kara 2 or Quick EQ 0 MB on phones).`,
      );
      setSepProgress(0);
    } finally {
      setSepBusy(false);
    }
  };

  const canTransform = selected === 'video' || selected === 'image' || selected === 'text' || selected === 'subtitle';
  const canCrop = selected === 'video' || selected === 'image';

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden text-xs">
      <input
        ref={audioFileRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) void addLocalFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Layer Switcher Strip */}
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/10 px-2.5 py-2">
        {LAYER_TABS.map((tab) => {
          const active = selected === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelected(tab.key)}
              className={`shrink-0 cursor-pointer px-3 py-1.5 text-[11px] font-semibold ${active ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
              style={{ color: active ? '#FFFFFF' : 'var(--hzf-text-muted)' }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Top Eye / Lock Bar */}
      {track && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleTrackFlag(track.id, 'hidden')}
              className={`inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[10px] font-semibold ${isHidden ? 'bg-amber-500/80 text-white' : 'hzf-glass-pill'}`}
            >
              {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              {isHidden ? 'Show' : 'Hide'}
            </button>
            <button
              type="button"
              onClick={() => toggleTrackFlag(track.id, 'locked')}
              className={`inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[10px] font-semibold ${isLocked ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
            >
              {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              {isLocked ? 'Locked' : 'Lock'}
            </button>
          </div>
          <span className="text-[10px] font-medium" style={{ color: 'var(--hzf-text-muted)' }}>
            {meta.label} Inspector
          </span>
        </div>
      )}

      {/* Scrollable Packed Accordion Sections */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2.5">
        {/* 1. TRANSFORM (Scale, Rotate, Move X/Y) */}
        {canTransform && (() => {
          const kt = selected as 'video' | 'image' | 'text' | 'subtitle';
          const sc = Math.round(evaluateKeyframeValue(keyframes, kt, 'scale', currentTime, 100));
          const rot = Math.round(evaluateKeyframeValue(keyframes, kt, 'rotate', currentTime, 0));
          const px = Math.round(evaluateKeyframeValue(keyframes, kt, 'x', currentTime, 0));
          const py = Math.round(evaluateKeyframeValue(keyframes, kt, 'y', currentTime, 0));
          return (
            <AccordionSection
              title="Transform"
              Icon={Move}
              open={openSec.transform}
              onToggle={() => toggleSec('transform')}
              onReset={() => clearKeyframes(kt)}
            >
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Scale / Zoom</span><span className="font-semibold tabular-nums">{sc}%</span></div>
                  <input type="range" min={25} max={300} value={sc} onChange={(e) => addKeyframe(kt, 'scale', currentTime, Number(e.target.value), 'easeInOut')} className="w-full" />
                </label>
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Rotate</span><span className="font-semibold tabular-nums">{rot}°</span></div>
                  <input type="range" min={-180} max={180} value={rot} onChange={(e) => addKeyframe(kt, 'rotate', currentTime, Number(e.target.value), 'easeInOut')} className="w-full" />
                </label>
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Move X</span><span className="font-semibold tabular-nums">{px}%</span></div>
                  <input type="range" min={-50} max={50} value={px} onChange={(e) => addKeyframe(kt, 'x', currentTime, Number(e.target.value), 'easeInOut')} className="w-full" />
                </label>
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Move Y</span><span className="font-semibold tabular-nums">{py}%</span></div>
                  <input type="range" min={-50} max={50} value={py} onChange={(e) => addKeyframe(kt, 'y', currentTime, Number(e.target.value), 'easeInOut')} className="w-full" />
                </label>
              </div>
            </AccordionSection>
          );
        })()}

        {/* 2. CROP & MASK */}
        {canCrop && (() => {
          const cm = cropMask[selected];
          return (
            <AccordionSection
              title="Crop & Mask"
              Icon={Crop}
              open={openSec.crop}
              onToggle={() => toggleSec('crop')}
              onReset={() => resetCropMask(selected)}
            >
              <div className="flex flex-col gap-2.5">
                {selected === 'video' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button type="button" onClick={() => setVideoFit('contain')} className={`cursor-pointer py-1.5 text-[10px] font-semibold ${videoFit === 'contain' ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}>Fit (Full)</button>
                    <button type="button" onClick={() => setVideoFit('cover')} className={`cursor-pointer py-1.5 text-[10px] font-semibold ${videoFit === 'cover' ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}>Fill Screen</button>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  {(['cropTop', 'cropBottom', 'cropLeft', 'cropRight'] as const).map((k) => (
                    <label key={k} className="flex flex-col gap-1 text-[10px]">
                      <div className="flex justify-between">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>{k.replace('crop', '')}</span>
                        <span className="font-semibold tabular-nums">{cm[k]}%</span>
                      </div>
                      <input type="range" min={0} max={45} value={cm[k]} onChange={(e) => updateCropMask(selected, { [k]: Number(e.target.value) })} className="w-full" />
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {MASK_OPTIONS.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => updateCropMask(selected, { maskShape: m.value })}
                      className={`cursor-pointer py-1 text-[9px] font-semibold ${cm.maskShape === m.value ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </AccordionSection>
          );
        })()}

        {/* 3. OPACITY & BLEND */}
        {canTransform && (
          <AccordionSection
            title="Opacity & Blend"
            Icon={Layers}
            open={openSec.blend}
            onToggle={() => toggleSec('blend')}
            onReset={() => { applyOpacity(100); applyFill(100); applyBlend('normal'); }}
          >
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Opacity</span><span className="font-semibold tabular-nums">{currentOpacity}%</span></div>
                  <input type="range" min={0} max={100} value={currentOpacity} onChange={(e) => applyOpacity(Number(e.target.value))} className="w-full" />
                </label>
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Fill</span><span className="font-semibold tabular-nums">{currentFill}%</span></div>
                  <input type="range" min={0} max={100} value={currentFill} onChange={(e) => applyFill(Number(e.target.value))} className="w-full" />
                </label>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {BLEND_OPTIONS.map((b) => (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => applyBlend(b.value)}
                    className={`cursor-pointer py-1.5 text-[10px] font-semibold ${currentBlend === b.value ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          </AccordionSection>
        )}

        {/* 4. COLOR GRADING & LUTS (Video & Photo) */}
        {canCrop && (
          <AccordionSection
            title="Color & LUTs"
            Icon={Sparkles}
            open={openSec.color}
            onToggle={() => toggleSec('color')}
            onReset={resetColor}
          >
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-4 gap-1.5">
                {COLOR_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyColorPreset(p.id)}
                    className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-1.5 text-[9px] font-semibold ${colorGrade.presetId === p.id ? 'border-[#0A84FF] bg-[#0A84FF]/15' : 'border-white/10 bg-white/5'}`}
                  >
                    <span className="h-5 w-full rounded-md" style={{ background: p.swatch }} />
                    <span className="w-full truncate">{p.label}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Exposure</span><span className="font-semibold tabular-nums">{colorGrade.exposure}%</span></div>
                  <input type="range" min={50} max={150} value={colorGrade.exposure} onChange={(e) => setColor({ exposure: Number(e.target.value) })} className="w-full" />
                </label>
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Contrast</span><span className="font-semibold tabular-nums">{colorGrade.contrast}%</span></div>
                  <input type="range" min={50} max={160} value={colorGrade.contrast} onChange={(e) => setColor({ contrast: Number(e.target.value) })} className="w-full" />
                </label>
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Saturation</span><span className="font-semibold tabular-nums">{colorGrade.saturation}%</span></div>
                  <input type="range" min={0} max={200} value={colorGrade.saturation} onChange={(e) => setColor({ saturation: Number(e.target.value) })} className="w-full" />
                </label>
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Warm / Cool</span><span className="font-semibold tabular-nums">{colorGrade.temperature > 0 ? `+${colorGrade.temperature}` : colorGrade.temperature}</span></div>
                  <input type="range" min={-50} max={50} value={colorGrade.temperature} onChange={(e) => setColor({ temperature: Number(e.target.value) })} className="w-full" />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-[10px]">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Vignette</span><span className="font-semibold tabular-nums">{colorGrade.vignette}%</span></div>
                <input type="range" min={0} max={80} value={colorGrade.vignette} onChange={(e) => setColor({ vignette: Number(e.target.value) })} className="w-full" />
              </label>
            </div>
          </AccordionSection>
        )}

        {/* 5. TEXT & SUBTITLE CONTENT + COLOR / GRADIENT */}
        {(selected === 'text' || selected === 'subtitle') && (
          <AccordionSection
            title={selected === 'text' ? 'Title Text & Color' : 'Subtitle Box & Color'}
            Icon={Type}
            open={openSec.text}
            onToggle={() => toggleSec('text')}
          >
            <div className="flex flex-col gap-2.5">
              {selected === 'text' ? (
                <input
                  type="text"
                  value={preview.sampleText}
                  onChange={(e) => updateLayerPreview({ sampleText: e.target.value }, 'Edited title text')}
                  placeholder="Type your title..."
                  className="w-full px-3 py-2 text-xs"
                />
              ) : (
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Box Darkness</span><span className="font-semibold">{Math.round(preview.glassOpacity * 100)}%</span></div>
                  <input
                    type="range"
                    min={0}
                    max={95}
                    value={Math.round(preview.glassOpacity * 100)}
                    onChange={(e) => updateLayerPreview({ glassOpacity: Number(e.target.value) / 100 }, 'Subtitle box opacity')}
                    className="w-full"
                  />
                </label>
              )}
              <div className="grid grid-cols-3 gap-1.5">
                {(['solid', 'linear', 'radial'] as const).map((gm) => (
                  <button key={gm} type="button" onClick={() => setTextGradMode(gm)} className={`cursor-pointer py-1 text-[10px] font-semibold capitalize ${textGradMode === gm ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}>
                    {gm}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTextColor(c)}
                    className={`h-6 cursor-pointer rounded-full border ${textColor === c ? 'ring-2 ring-[#0A84FF]' : ''}`}
                    style={{ background: c, borderColor: 'rgba(255,255,255,0.28)' }}
                  />
                ))}
              </div>
            </div>
          </AccordionSection>
        )}

        {/* 6. SHAPES (Distinct SVGs + Color + Size/Opacity/Crop) */}
        {selected === 'shapes' && (
          <AccordionSection
            title="Shapes & Graphics"
            Icon={ShapesIcon}
            open={openSec.shapes}
            onToggle={() => toggleSec('shapes')}
            onReset={shapes.length > 0 ? clearShapes : undefined}
          >
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-1.5">
                {SHAPE_KINDS.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => addShape(value, shapeColor)}
                    className="hzf-glass-card flex cursor-pointer flex-col items-center justify-center gap-1.5 py-2.5 text-[10px] font-semibold"
                  >
                    <svg width="36" height="20" viewBox="0 0 36 20" aria-hidden="true">
                      {value === 'rect' && <rect x="5" y="2" width="26" height="16" rx="1" fill={shapeColor} />}
                      {value === 'rounded' && <rect x="5" y="2" width="26" height="16" rx="5.5" fill={shapeColor} />}
                      {value === 'circle' && <circle cx="18" cy="10" r="8" fill={shapeColor} />}
                      {value === 'pill' && <rect x="2" y="4" width="32" height="12" rx="6" fill={shapeColor} />}
                      {value === 'line' && <line x1="3" y1="10" x2="33" y2="10" stroke={shapeColor} strokeWidth="3.5" strokeLinecap="round" />}
                      {value === 'arrow' && (
                        <>
                          <line x1="3" y1="10" x2="28" y2="10" stroke={shapeColor} strokeWidth="3" strokeLinecap="round" />
                          <polyline points="21,4 30,10 21,16" fill="none" stroke={shapeColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                        </>
                      )}
                    </svg>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {COLOR_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setShapeColor(c)}
                    className={`h-6 cursor-pointer rounded-full border ${shapeColor === c ? 'ring-2 ring-[#0A84FF]' : ''}`}
                    style={{ background: c, borderColor: 'rgba(255,255,255,0.28)' }}
                  />
                ))}
              </div>
              {shapes.map((sh, i) => (
                <div key={sh.id} className="hzf-glass-card flex flex-col gap-2 p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold">
                    <span>Shape {i + 1} · {sh.kind}</span>
                    <button type="button" onClick={() => removeShape(sh.id)} className="cursor-pointer text-red-400">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <label className="flex flex-col gap-0.5">
                      <span style={{ color: 'var(--hzf-text-muted)' }}>Size {sh.size}px</span>
                      <input type="range" min={24} max={260} value={sh.size} onChange={(e) => updateShape(sh.id, { size: Number(e.target.value) })} />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span style={{ color: 'var(--hzf-text-muted)' }}>Opacity {sh.opacity}%</span>
                      <input type="range" min={10} max={100} value={sh.opacity} onChange={(e) => updateShape(sh.id, { opacity: Number(e.target.value) })} />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </AccordionSection>
        )}

        {/* 7. VOICE & AUDIO (All Audio controls + Free In-Browser Voice/Music/Noise Isolation) */}
        {selected === 'voice' && (
          <AccordionSection
            title="Voice & Audio Mixer"
            Icon={Music}
            open={openSec.voice}
            onToggle={() => toggleSec('voice')}
            onReset={() => { setVoiceIso('off'); setSepModelId('quick-eq'); setSepStem('Original'); setSepStatus(''); setSepProgress(0); setSepResults([]); resetAudio(); }}
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-2">
                <span className="truncate text-[11px] font-medium">
                  {activeAudio ? activeAudio.name : 'No audio imported'}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  {audioTrack && (
                    <button
                      type="button"
                      onClick={() => toggleTrackFlag(audioTrack.id, 'muted')}
                      className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center ${audioTrack.muted ? 'bg-red-500/80 text-white' : 'hzf-glass-pill'}`}
                    >
                      {audioTrack.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => audioFileRef.current?.click()}
                    className="hzf-glass-pill-active inline-flex h-7 cursor-pointer items-center gap-1 px-2.5 text-[10px] font-semibold"
                  >
                    <Upload className="h-3 w-3" /> Import
                  </button>
                </div>
              </div>

              {/* Captions-Style AI Audio Separation Engine */}
              <div className="hzf-glass-card flex flex-col gap-2 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold">AI Audio Separation</span>
                  <span className="hzf-glass-pill px-2 py-0.5 text-[9px] font-semibold" style={{ color: 'var(--hzf-accent)' }}>
                    $0 Free · In-Browser
                  </span>
                </div>
                <p className="text-[9px] leading-relaxed" style={{ color: 'var(--hzf-text-muted)' }}>
                  Runs privately inside your browser (no paid server). Models download <strong>once</strong> and stay cached locally — or use <strong>Quick EQ</strong> for 0 MB.
                </p>

                <div className="grid grid-cols-2 gap-1.5">
                  {AUDIO_SEPARATION_MODELS.map((m) => {
                    const active = sepModelId === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectSepModel(m)}
                        className={`flex cursor-pointer flex-col items-start gap-0.5 px-2.5 py-2 text-left ${active ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                      >
                        <span className="text-[10px] font-bold leading-tight">{m.label}</span>
                        <span className="text-[8.5px] opacity-80 leading-tight">{m.size}</span>
                        <span className="text-[8px] opacity-65 leading-tight truncate w-full">{m.platform}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-1 pt-0.5">
                  <span className="text-[9px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
                    Target Stem ({activeSepModel.label})
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {activeSepModel.stems.map((stem) => {
                      const active = sepStem === stem;
                      return (
                        <button
                          key={stem}
                          type="button"
                          onClick={() => setSepStem(stem)}
                          className={`cursor-pointer px-2.5 py-1 text-[9.5px] font-semibold ${active ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                        >
                          {stem}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={sepBusy}
                  onClick={() => { void handleRunAudioSeparation(); }}
                  className="hzf-glass-pill-active inline-flex w-full cursor-pointer items-center justify-center gap-1.5 py-2 text-[10.5px] font-bold disabled:opacity-55"
                >
                  <Cpu className="h-3.5 w-3.5" />
                  {sepBusy
                    ? `Separating… ${sepProgress}%`
                    : activeSepModel.id === 'quick-eq'
                    ? `Apply ${sepStem} (0 MB)`
                    : `Separate ${sepStem} (${activeSepModel.label})`}
                </button>

                {sepProgress > 0 && sepBusy && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{ width: `${sepProgress}%`, backgroundColor: 'var(--hzf-accent)' }}
                    />
                  </div>
                )}

                {sepResults.length > 0 && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    {sepResults.map((stem) => (
                      <div key={stem.name} className="rounded-xl border border-white/10 bg-white/5 p-2">
                        <div className="mb-1 flex items-center justify-between text-[9.5px] font-semibold">
                          <span>{stem.name}</span>
                          <a
                            href={stem.url}
                            download={`${(activeAudio?.name || 'audio').replace(/\.[^.]+$/, '')}-${stem.name.toLowerCase()}.wav`}
                            className="hzf-glass-pill inline-flex items-center gap-1 px-2 py-0.5 text-[9px]"
                            style={{ color: '#FFFFFF' }}
                          >
                            <Download className="h-2.5 w-2.5" /> WAV
                          </a>
                        </div>
                        <audio controls src={stem.url} className="h-7 w-full" />
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-[8.5px] leading-snug" style={{ color: 'var(--hzf-text-muted)' }}>
                  {activeSepModel.note}
                </p>

                {sepStatus && (
                  <div
                    className="rounded-xl border px-2.5 py-1.5 text-[9px] leading-relaxed"
                    style={{
                      borderColor: 'rgba(10, 132, 255, 0.35)',
                      backgroundColor: 'rgba(10, 132, 255, 0.12)',
                      color: '#FFFFFF',
                    }}
                  >
                    {sepStatus}
                  </div>
                )}
              </div>

              {/* Voice Presets */}
              <div className="grid grid-cols-3 gap-1.5">
                {AUDIO_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyAudioPreset(p.id)}
                    className={`cursor-pointer py-1.5 text-[10px] font-semibold ${audioMix.presetId === p.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-[10px]">
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Volume</span><span className="font-semibold tabular-nums">{audioMix.volume}%</span></div>
                  <input type="range" min={0} max={150} value={audioMix.volume} onChange={(e) => setAudio({ volume: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Clarity</span><span className="font-semibold tabular-nums">{audioMix.clarity}%</span></div>
                  <input type="range" min={0} max={100} value={audioMix.clarity} onChange={(e) => setAudio({ clarity: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Bass</span><span className="font-semibold tabular-nums">{audioMix.bass} dB</span></div>
                  <input type="range" min={-12} max={12} value={audioMix.bass} onChange={(e) => setAudio({ bass: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Treble</span><span className="font-semibold tabular-nums">{audioMix.treble} dB</span></div>
                  <input type="range" min={-12} max={12} value={audioMix.treble} onChange={(e) => setAudio({ treble: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Fade In</span><span className="font-semibold tabular-nums">{audioMix.fadeInSec.toFixed(1)}s</span></div>
                  <input type="range" min={0} max={5} step={0.1} value={audioMix.fadeInSec} onChange={(e) => setAudio({ fadeInSec: Number(e.target.value) })} />
                </label>
                <label className="flex flex-col gap-1">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Fade Out</span><span className="font-semibold tabular-nums">{audioMix.fadeOutSec.toFixed(1)}s</span></div>
                  <input type="range" min={0} max={5} step={0.1} value={audioMix.fadeOutSec} onChange={(e) => setAudio({ fadeOutSec: Number(e.target.value) })} />
                </label>
              </div>
              <p className="text-[9px] leading-relaxed" style={{ color: 'var(--hzf-text-muted)' }}>
                Loaded dynamically from CDN at runtime (zero package.json bloat) and cached locally via CacheStorage. Quick EQ works instantly with 0 MB.
              </p>
            </div>
          </AccordionSection>
        )}
      </div>
    </div>
  );
}

export default InspectorPanel;
