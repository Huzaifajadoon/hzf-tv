import {
  ArrowDown,
  ArrowUp,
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
  Plus,
  RotateCcw,
  Shapes as ShapesIcon,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { IosColorPicker } from '../../components/IosColorPicker';
import { KeyframeControl } from '../../components/KeyframeControl';
import { evaluateKeyframeValue, useKeyframeStore } from '../../stores/keyframeStore';
import type { ShapeKind } from '../../stores/keyframeStore';
import { AUDIO_PRESETS, COLOR_PRESETS, TRANSITION_OPTIONS, useMediaEffectsStore } from '../../stores/mediaEffectsStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useLayerTransformStore, type VisualLayerKey } from '../../stores/transformStore';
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
  engine: 'eq' | 'mdx' | 'demucs';
  modelKey?: string;
  stems: string[];
  note: string;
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
    label: 'Quick EQ (Not AI)',
    platform: 'Built-in DSP',
    size: '0 MB · Instant',
    engine: 'eq',
    stems: ['Original', 'Voice Only', 'Music Boost', 'Denoise'],
    note: 'Instant browser EQ filter presets (not AI stem separation).',
  },
  {
    id: 'uvr-kara-2',
    label: 'UVR Kara 2',
    platform: 'web-audio-separation',
    size: '~30 MB · 1x',
    engine: 'mdx',
    modelKey: 'UVR_MDXNET_KARA_2',
    stems: ['Vocals', 'Instrumental'],
    note: 'MDXNet Karaoke — fast vocal/music split on phones.',
  },
  {
    id: 'uvr-voc-ft',
    label: 'UVR Voc FT',
    platform: 'web-audio-separation',
    size: '~67 MB · 1x',
    engine: 'mdx',
    modelKey: 'UVR-MDX-NET-Voc_FT',
    stems: ['Vocals', 'Instrumental'],
    note: 'Clean lead + backing vocal isolation.',
  },
  {
    id: 'demucs-ht',
    label: 'Demucs HT',
    platform: 'demucs-web',
    size: '~172 MB · 4-Stem',
    engine: 'demucs',
    stems: ['Vocals', 'Drums', 'Bass', 'Other'],
    note: 'Meta HTDemucs ONNX (44.1 kHz stereo, WebGPU/WASM).',
  },
];

function AccordionSection({
  title,
  Icon,
  open,
  onToggle,
  onReset,
  onMoveUp,
  onMoveDown,
  children,
}: {
  title: string;
  Icon: any;
  open: boolean;
  onToggle: () => void;
  onReset?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="hzf-glass-card shrink-0 overflow-hidden transition-all">
      <div
        onClick={onToggle}
        className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5 select-none"
      >
        <div className="flex min-w-0 items-center gap-2 text-[11px] font-semibold">
          <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--hzf-accent)' }} />
          <span className="truncate">{title}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {onMoveUp && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onMoveUp(); }}
              title="Move section up"
              className="cursor-pointer rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
          )}
          {onMoveDown && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onMoveDown(); }}
              title="Move section down"
              className="cursor-pointer rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
          )}
          {open && onReset && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onReset(); }}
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
  const trackOrder = useTimelineStore((s) => s.trackOrder);
  const moveTrackOrder = useTimelineStore((s) => s.moveTrackOrder);
  const preview = useTimelineStore((s) => s.layerPreview);
  const textColor = useTimelineStore((s) => s.textColor);
  const setTextColor = useTimelineStore((s) => s.setTextColor);
  const subColor = useTimelineStore((s) => s.subColor);
  const setSubColor = useTimelineStore((s) => s.setSubColor);
  const textLayers = useTimelineStore((s) => s.textLayers);
  const activeTextLayerId = useTimelineStore((s) => s.activeTextLayerId);
  const addTextLayer = useTimelineStore((s) => s.addTextLayer);
  const updateTextLayer = useTimelineStore((s) => s.updateTextLayer);
  const removeTextLayer = useTimelineStore((s) => s.removeTextLayer);
  const selectTextLayer = useTimelineStore((s) => s.selectTextLayer);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);
  const updateTrackBlend = useTimelineStore((s) => s.updateTrackBlend);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const cropMask = useTimelineStore((s) => s.cropMask);
  const updateCropMask = useTimelineStore((s) => s.updateCropMask);
  const resetCropMask = useTimelineStore((s) => s.resetCropMask);
  const videoFit = useTimelineStore((s) => s.videoFit);
  const setVideoFit = useTimelineStore((s) => s.setVideoFit);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const transforms = useLayerTransformStore((s) => s.transforms);
  const setTransform = useLayerTransformStore((s) => s.setTransform);
  const resetLayerTransform = useLayerTransformStore((s) => s.resetLayer);

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const clearKeyframes = useKeyframeStore((s) => s.clearKeyframes);
  const shapes = useKeyframeStore((s) => s.shapes);
  const addShape = useKeyframeStore((s) => s.addShape);
  const updateShape = useKeyframeStore((s) => s.updateShape);
  const removeShape = useKeyframeStore((s) => s.removeShape);
  const clearShapes = useKeyframeStore((s) => s.clearShapes);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const fps = usePlaybackStore((s) => s.fps);
  const setTime = usePlaybackStore((s) => s.setTime);

  const colorGrade = useMediaEffectsStore((s) => s.color);
  const setColor = useMediaEffectsStore((s) => s.setColor);
  const applyColorPreset = useMediaEffectsStore((s) => s.applyColorPreset);
  const resetColor = useMediaEffectsStore((s) => s.resetColor);
    const transition = useMediaEffectsStore((s) => s.transition);
  const setTransition = useMediaEffectsStore((s) => s.setTransition);
  const resetTransition = useMediaEffectsStore((s) => s.resetTransition);

  const audioMix = useMediaEffectsStore((s) => s.audio);
  const setAudio = useMediaEffectsStore((s) => s.setAudio);
  const applyAudioPreset = useMediaEffectsStore((s) => s.applyAudioPreset);
  const resetAudio = useMediaEffectsStore((s) => s.resetAudio);

  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);
  const setActiveMedia = useProjectStore((s) => s.setActiveMedia);
  const addMediaItem = useProjectStore((s) => s.addMediaItem);

  const trackIdToTab = (id: string | null): TargetLayer => {
    if (id === 'trk-video') return 'video';
    if (id === 'trk-image') return 'image';
    if (id === 'trk-subtitle') return 'subtitle';
    if (id === 'trk-audio') return 'voice';
    return 'text';
  };

  const [selected, setSelected] = useState<TargetLayer>(() => trackIdToTab(selectedTrackId));
  const [sectionOrder, setSectionOrder] = useState<SectionKey[]>([
    'transform',
    'crop',
    'blend',
    'color',
    'text',
    'shapes',
    'voice',
  ]);
  const [openSec, setOpenSec] = useState<Record<SectionKey, boolean>>({
    transform: true,
    crop: false,
    blend: false,
    color: false,
    text: true,
    shapes: true,
    voice: true,
  });
  const [shapeColor, setShapeColor] = useState('#0A84FF');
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

  const moveSection = (key: SectionKey, dir: -1 | 1) => {
    setSectionOrder((prev) => {
      const idx = prev.indexOf(key);
      const nextIdx = idx + dir;
      if (idx === -1 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
  };

  const meta = LAYER_TABS.find((t) => t.key === selected) ?? LAYER_TABS[0];
  const track = meta.trackId ? tracks.find((t) => t.id === meta.trackId) : undefined;
  const isLocked = (track?.locked ?? false) || (selected === 'subtitle' && brandLocked);
  const isHidden = track?.hidden ?? false;

  const localVideos = assets.filter((a) => a.type === 'video' && a.isLocal && a.objectUrl);
  const localImages = assets.filter((a) => a.type === 'image' && a.isLocal && a.objectUrl);
  const localAudios = assets.filter((a) => a.type === 'audio' && a.isLocal && a.objectUrl);

  const activeVideo = localVideos.find((a) => a.id === activeVideoId);
  const activeImage = localImages.find((a) => a.id === activeImageId);
  const activeAudio = localAudios.find((a) => a.id === activeAudioId);

  const currentFrame = Math.round(currentTime * fps);
  const zOrderKey = selected === 'voice' ? 'audio' : selected;
  const zIdx = trackOrder.indexOf(zOrderKey);

  // Unified effective value reader (matches PreviewPanel 100% — fixes 82% vs 100% bug!)
  const getEffVal = (layer: VisualLayerKey, prop: 'scale' | 'rotate' | 'x' | 'y'): number => {
    const base = transforms[layer];
    const hasKf = keyframes.some((k) => k.target === layer && k.prop === prop);
    if (prop === 'scale') {
      return hasKf
        ? evaluateKeyframeValue(keyframes, layer, 'scale', currentTime, base.scale * 100)
        : Math.round(base.scale * 100);
    }
    if (prop === 'rotate') {
      return hasKf ? evaluateKeyframeValue(keyframes, layer, 'rotate', currentTime, base.rotate) : base.rotate;
    }
    if (prop === 'x') {
      return hasKf ? evaluateKeyframeValue(keyframes, layer, 'x', currentTime, base.x) : base.x;
    }
    return hasKf ? evaluateKeyframeValue(keyframes, layer, 'y', currentTime, base.y) : base.y;
  };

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

  const handleImportAudioFile = (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    addMediaItem(
      {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        type: 'audio',
        sizeLabel: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        addedAt: Date.now(),
        isLocal: true,
        objectUrl,
      },
      file,
    );
    setSepStatus(`Imported audio: ${file.name}`);
  };

  const applyEqPreviewForStem = (stem: string) => {
    if (stem === 'Vocals' || stem === 'Voice Only') {
      setAudio({ clarity: 95, bass: -4, treble: 5, volume: 118 });
    } else if (stem === 'Instrumental' || stem === 'Music Boost') {
      setAudio({ clarity: 20, bass: 6, treble: 2, volume: 105 });
    } else if (stem === 'Drums' || stem === 'Bass') {
      setAudio({ clarity: 30, bass: 8, treble: 1, volume: 110 });
    } else if (stem === 'Denoise' || stem === 'Other') {
      setAudio({ clarity: 75, bass: -3, treble: -2, volume: 105 });
    } else {
      resetAudio();
    }
  };

  const activeSepModel =
    AUDIO_SEPARATION_MODELS.find((m) => m.id === sepModelId) ?? AUDIO_SEPARATION_MODELS[0];

  const handleRunAudioSeparation = async () => {
    if (activeSepModel.engine === 'eq') {
      applyEqPreviewForStem(sepStem);
      setSepStatus(`Applied instant ${sepStem} EQ filter (0 MB).`);
      return;
    }

    const sourceUrl = activeAudio?.objectUrl;
    if (!sourceUrl) {
      setSepStatus('Import an audio file first, then run AI separation.');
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
        const separator = mod.createSeparator(activeSepModel.modelKey, {
          mdx: { executionProviders: ['webgpu', 'wasm'] },
        });
        await separator.loadModel();
        setSepProgress(60);
        const stemUrls: string[] = await separator.separate(sourceUrl);
        const mapped: SeparatedStemResult[] = stemUrls.map((url, idx) => ({
          name: activeSepModel.stems[idx] ?? `Stem ${idx + 1}`,
          url,
        }));
        setSepResults(mapped);
        setSepProgress(100);
        applyEqPreviewForStem(sepStem);
        setSepStatus(`Done! ${mapped.length} separated stems ready.`);
      } else if (activeSepModel.engine === 'demucs') {
        if (!globalThis.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined') {
          setSepStatus('Demucs is not supported on this browser/iPhone (missing SharedArrayBuffer isolation). Try UVR Kara 2 instead.');
          setSepProgress(0);
          return;
        }
        const ort: any = await dynamicImport('https://esm.sh/onnxruntime-web@1.31.1');
        const demucsMod: any = await dynamicImport('https://esm.sh/demucs-web@1.0.2');
        setSepProgress(15);
        const processor = new demucsMod.DemucsProcessor({
          ort,
          sessionOptions: { enableCpuMemArena: false, enableMemPattern: false },
          onDownloadProgress: (loaded: number, total: number) => {
            if (total > 0) setSepProgress(Math.min(55, Math.round(15 + (loaded / total) * 40)));
          },
          onProgress: (info: any) => {
            const p = typeof info === 'number' ? info : info?.progress ?? 0;
            setSepProgress(Math.min(95, Math.round(55 + p * 40)));
          },
        });
        await processor.loadModel(demucsMod.CONSTANTS.DEFAULT_MODEL_URL);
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
        setSepStatus('Done! 4 separated stems ready.');
      }
    } catch (err: any) {
      setSepStatus(
        `AI separation failed (${err?.message || 'network/memory'}). No fake EQ was applied — try UVR Kara 2 or select Quick EQ (Not AI) manually.`,
      );
      setSepProgress(0);
    } finally {
      setSepBusy(false);
    }
  };

  const canTransform = selected === 'video' || selected === 'image' || selected === 'text' || selected === 'subtitle';
  const canCrop = selected === 'video' || selected === 'image';

  // Render context-aware dropdown showing active layer name + frame + other items at playhead
  const renderLayerDropdown = () => {
    if (selected === 'video') {
      return (
        <select
          value={activeVideoId ?? ''}
          onChange={(e) => setActiveMedia('video', e.target.value || null)}
          className="min-w-0 flex-1 px-2 py-1 text-[10.5px] font-medium"
        >
          <option value="">Blank Canvas (No Video)</option>
          {localVideos.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name} {v.durationSec ? `(${v.durationSec.toFixed(1)}s)` : ''}
            </option>
          ))}
        </select>
      );
    }
    if (selected === 'image') {
      return (
        <select
          value={activeImageId ?? ''}
          onChange={(e) => setActiveMedia('image', e.target.value || null)}
          className="min-w-0 flex-1 px-2 py-1 text-[10.5px] font-medium"
        >
          <option value="">No Photo Selected</option>
          {localImages.map((img) => (
            <option key={img.id} value={img.id}>
              {img.name}
            </option>
          ))}
        </select>
      );
    }
    if (selected === 'text') {
      return (
        <select
          value={activeTextLayerId ?? 'main-title'}
          onChange={(e) => selectTextLayer(e.target.value === 'main-title' ? null : e.target.value)}
          className="min-w-0 flex-1 px-2 py-1 text-[10.5px] font-medium"
        >
          <option value="main-title">Main Title: {preview.sampleText || 'TITLE TEXT'}</option>
          {textLayers.map((tl, i) => (
            <option key={tl.id} value={tl.id}>
              Text {i + 1}: {tl.text || 'Empty'}
            </option>
          ))}
        </select>
      );
    }
    if (selected === 'subtitle') {
      const cuesAtNow = subtitleCues.filter((c) => currentTime >= c.start && currentTime <= c.end);
      return (
        <select
          value={cuesAtNow[0]?.id ?? ''}
          onChange={(e) => {
            const cue = subtitleCues.find((c) => c.id === e.target.value);
            if (cue) setTime(cue.start);
          }}
          className="min-w-0 flex-1 px-2 py-1 text-[10.5px] font-medium"
        >
          <option value="">
            {cuesAtNow.length > 0 ? `Now: ${cuesAtNow[0].text.slice(0, 26)}` : subtitleCues.length > 0 ? `${subtitleCues.length} Subtitle Cue(s)` : 'Fixed Subtitle Line'}
          </option>
          {subtitleCues.map((c, i) => (
            <option key={c.id} value={c.id}>
              #{i + 1} [{c.start.toFixed(1)}s–{c.end.toFixed(1)}s] {c.text.slice(0, 24)}
            </option>
          ))}
        </select>
      );
    }
    if (selected === 'voice') {
      return (
        <select
          value={activeAudioId ?? ''}
          onChange={(e) => setActiveMedia('audio', e.target.value || null)}
          className="min-w-0 flex-1 px-2 py-1 text-[10.5px] font-medium"
        >
          <option value="">No Audio Track</option>
          {localAudios.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} {a.durationSec ? `(${a.durationSec.toFixed(1)}s)` : ''}
            </option>
          ))}
        </select>
      );
    }
    return (
      <span className="min-w-0 flex-1 truncate px-2 py-1 text-[10.5px] font-medium" style={{ color: 'var(--hzf-text-muted)' }}>
        {shapes.length} Shape{shapes.length === 1 ? '' : 's'} on stage
      </span>
    );
  };

  // Render each section cleanly according to `sectionOrder`
  const renderSection = (key: SectionKey, idx: number) => {
    const upFn = idx > 0 ? () => moveSection(key, -1) : undefined;
    const downFn = idx < sectionOrder.length - 1 ? () => moveSection(key, 1) : undefined;

    if (key === 'transform' && canTransform) {
      const kt = selected as VisualLayerKey;
      const sc = getEffVal(kt, 'scale');
      const rot = getEffVal(kt, 'rotate');
      const px = getEffVal(kt, 'x');
      const py = getEffVal(kt, 'y');
      return (
        <AccordionSection
          key="transform"
          title="Transform & Keyframes"
          Icon={Move}
          open={openSec.transform}
          onToggle={() => toggleSec('transform')}
          onMoveUp={upFn}
          onMoveDown={downFn}
          onReset={() => {
            resetLayerTransform(kt);
            clearKeyframes(kt);
          }}
        >
          <div className="flex flex-col gap-2">
            <KeyframeControl
              target={kt}
              prop="scale"
              label="Scale / Zoom"
              value={sc}
              min={25}
              max={350}
              unit="%"
              defaultValue={100}
              disabled={isLocked}
              onBaseChange={(val) => setTransform(kt, { scale: Math.round(val) / 100 })}
            />
            <KeyframeControl
              target={kt}
              prop="rotate"
              label="Rotate"
              value={rot}
              min={-180}
              max={180}
              unit="°"
              defaultValue={0}
              disabled={isLocked}
              onBaseChange={(val) => setTransform(kt, { rotate: val })}
            />
            <KeyframeControl
              target={kt}
              prop="x"
              label="Move X"
              value={px}
              min={-75}
              max={75}
              unit="%"
              defaultValue={0}
              disabled={isLocked}
              onBaseChange={(val) => setTransform(kt, { x: val })}
            />
            <KeyframeControl
              target={kt}
              prop="y"
              label="Move Y"
              value={py}
              min={-75}
              max={75}
              unit="%"
              defaultValue={kt === 'subtitle' ? 34 : 0}
              disabled={isLocked}
              onBaseChange={(val) => setTransform(kt, { y: val })}
            />
          </div>
        </AccordionSection>
      );
    }

    if (key === 'crop' && canCrop) {
      const cm = cropMask[selected];
      const kt = selected as 'video' | 'image';
      return (
        <AccordionSection
          key="crop"
          title="Crop & Mask"
          Icon={Crop}
          open={openSec.crop}
          onToggle={() => toggleSec('crop')}
          onMoveUp={upFn}
          onMoveDown={downFn}
          onReset={() => {
            resetCropMask(selected);
            const clearProp = useKeyframeStore.getState().clearPropertyKeyframes;
            clearProp(selected, 'cropTop' as any);
            clearProp(selected, 'cropBottom' as any);
            clearProp(selected, 'cropLeft' as any);
            clearProp(selected, 'cropRight' as any);
          }}
        >
          <div className="flex flex-col gap-2">
            {selected === 'video' && (
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => setVideoFit('contain')} className={`cursor-pointer py-1.5 text-[10px] font-semibold ${videoFit === 'contain' ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}>Fit (Full)</button>
                <button type="button" onClick={() => setVideoFit('cover')} className={`cursor-pointer py-1.5 text-[10px] font-semibold ${videoFit === 'cover' ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}>Fill Screen</button>
              </div>
            )}
            {(['cropTop', 'cropBottom', 'cropLeft', 'cropRight'] as const).map((k) => {
              const hasKf = keyframes.some((item) => item.target === kt && item.prop === k);
              const val = hasKf ? evaluateKeyframeValue(keyframes, kt, k, currentTime, cm[k]) : cm[k];
              return (
                <KeyframeControl
                  key={k}
                  target={kt}
                  prop={k}
                  label={k.replace('crop', 'Crop ')}
                  value={val}
                  min={0}
                  max={45}
                  unit="%"
                  defaultValue={0}
                  disabled={isLocked}
                  onBaseChange={(v) => updateCropMask(selected, { [k]: v })}
                />
              );
            })}
            <div className="grid grid-cols-5 gap-1 pt-0.5">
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
    }

    if (key === 'blend' && canTransform) {
      const kt = selected as VisualLayerKey;
      const hasOpKf = keyframes.some((item) => item.target === kt && item.prop === 'opacity');
      const opVal = hasOpKf
        ? evaluateKeyframeValue(keyframes, kt, 'opacity', currentTime, currentOpacity)
        : currentOpacity;
      return (
        <AccordionSection
          key="blend"
          title="Opacity & Blend"
          Icon={Layers}
          open={openSec.blend}
          onToggle={() => toggleSec('blend')}
          onMoveUp={upFn}
          onMoveDown={downFn}
          onReset={() => {
            applyOpacity(100);
            applyFill(100);
            applyBlend('normal');
            if (selected === 'video' || selected === 'image' || selected === 'text' || selected === 'subtitle') {
              useKeyframeStore.getState().clearPropertyKeyframes(selected, 'opacity');
            }
          }}
        >
          <div className="flex flex-col gap-2.5">
            <KeyframeControl
              target={kt}
              prop="opacity"
              label="Opacity"
              value={opVal}
              min={0}
              max={100}
              unit="%"
              defaultValue={100}
              disabled={isLocked}
              onBaseChange={(v) => applyOpacity(v)}
            />
            <label className="flex flex-col gap-1 px-1 text-[10px]">
              <div className="flex justify-between">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Fill</span>
                <span className="font-semibold tabular-nums">{currentFill}%</span>
              </div>
              <input type="range" min={0} max={100} value={currentFill} onChange={(e) => applyFill(Number(e.target.value))} className="w-full" />
            </label>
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
      );
    }

    if (key === 'color' && canCrop) {
      return (
        <AccordionSection
          key="color"
          title="Color Grading (Media Only)"
          Icon={Sparkles}
          open={openSec.color}
          onToggle={() => toggleSec('color')}
          onMoveUp={upFn}
          onMoveDown={downFn}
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
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[10px]">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Vignette</span><span className="font-semibold tabular-nums">{colorGrade.vignette}%</span></div>
                <input type="range" min={0} max={80} value={colorGrade.vignette} onChange={(e) => setColor({ vignette: Number(e.target.value) })} className="w-full" />
              </label>
              <label className="flex flex-col gap-1 text-[10px]">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Blur FX</span><span className="font-semibold tabular-nums">{(colorGrade.blur ?? 0).toFixed(1)}px</span></div>
                <input type="range" min={0} max={20} step={0.5} value={colorGrade.blur ?? 0} onChange={(e) => setColor({ blur: Number(e.target.value) })} className="w-full" />
              </label>
              <label className="flex flex-col gap-1 text-[10px]">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Grayscale</span><span className="font-semibold tabular-nums">{colorGrade.grayscale ?? 0}%</span></div>
                <input type="range" min={0} max={100} value={colorGrade.grayscale ?? 0} onChange={(e) => setColor({ grayscale: Number(e.target.value) })} className="w-full" />
              </label>
              <label className="flex flex-col gap-1 text-[10px]">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Hue Shift</span><span className="font-semibold tabular-nums">{colorGrade.hueShift ?? 0}°</span></div>
                <input type="range" min={-180} max={180} value={colorGrade.hueShift ?? 0} onChange={(e) => setColor({ hueShift: Number(e.target.value) })} className="w-full" />
              </label>
            </div>

            <div className="mt-1 flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
              <div className="flex items-center justify-between text-[10px] font-bold">
                <span>Transitions (In / Out)</span>
                <button
                  type="button"
                  onClick={resetTransition}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 px-2 py-0.5 text-[9px] font-semibold opacity-75 hover:opacity-100"
                >
                  <RotateCcw className="h-2.5 w-2.5" /> Reset
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[9.5px]">
                  <span style={{ color: 'var(--hzf-text-muted)' }}>In Transition</span>
                  <select
                    value={transition.inType}
                    onChange={(e) => setTransition({ inType: e.target.value as typeof transition.inType })}
                    className="rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-[10px] text-white"
                  >
                    {TRANSITION_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[9.5px]">
                  <span style={{ color: 'var(--hzf-text-muted)' }}>Out Transition</span>
                  <select
                    value={transition.outType}
                    onChange={(e) => setTransition({ outType: e.target.value as typeof transition.outType })}
                    className="rounded-lg border border-white/15 bg-black/50 px-2 py-1 text-[10px] text-white"
                  >
                    {TRANSITION_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="flex flex-col gap-1 text-[10px]">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Transition Duration</span><span className="font-semibold tabular-nums">{transition.durationSec.toFixed(1)}s</span></div>
                <input
                  type="range"
                  min={0.1}
                  max={2}
                  step={0.1}
                  value={transition.durationSec}
                  onChange={(e) => setTransition({ durationSec: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
            </div>
          </div>
        </AccordionSection>
      );
    }

    if (key === 'text' && (selected === 'text' || selected === 'subtitle')) {
      const activeColor = selected === 'text' ? textColor : subColor;
      const setColorFn = selected === 'text' ? setTextColor : setSubColor;
      const activeCustom = selected === 'text' ? textLayers.find((tl) => tl.id === activeTextLayerId) : undefined;
      return (
        <AccordionSection
          key="text"
          title={selected === 'text' ? 'Title & Text Layers' : 'Subtitle Box & Color'}
          Icon={Type}
          open={openSec.text}
          onToggle={() => toggleSec('text')}
          onMoveUp={upFn}
          onMoveDown={downFn}
          onReset={() => setColorFn('#FFFFFF')}
        >
          <div className="flex flex-col gap-2.5">
            {selected === 'text' ? (
              <>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={activeCustom ? activeCustom.text : preview.sampleText}
                    onChange={(e) => {
                      if (activeCustom) updateTextLayer(activeCustom.id, { text: e.target.value });
                      else updateLayerPreview({ sampleText: e.target.value }, 'Edited title text');
                    }}
                    placeholder="Type your text..."
                    className="min-w-0 flex-1 px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => addTextLayer('New Text')}
                    className="hzf-glass-pill-active inline-flex shrink-0 cursor-pointer items-center gap-1 px-2.5 py-2 text-[10px] font-bold"
                    title="Add a new text layer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Text
                  </button>
                </div>

                {activeCustom && (
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2 text-[10px]">
                    <label className="flex flex-col gap-0.5">
                      <span style={{ color: 'var(--hzf-text-muted)' }}>Size {activeCustom.sizePct}%</span>
                      <input type="range" min={50} max={250} value={activeCustom.sizePct} onChange={(e) => updateTextLayer(activeCustom.id, { sizePct: Number(e.target.value) })} />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span style={{ color: 'var(--hzf-text-muted)' }}>Opacity {activeCustom.opacity}%</span>
                      <input type="range" min={0} max={100} value={activeCustom.opacity} onChange={(e) => updateTextLayer(activeCustom.id, { opacity: Number(e.target.value) })} />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span style={{ color: 'var(--hzf-text-muted)' }}>Pos X {activeCustom.x}%</span>
                      <input type="range" min={-50} max={50} value={activeCustom.x} onChange={(e) => updateTextLayer(activeCustom.id, { x: Number(e.target.value) })} />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span style={{ color: 'var(--hzf-text-muted)' }}>Pos Y {activeCustom.y}%</span>
                      <input type="range" min={-50} max={50} value={activeCustom.y} onChange={(e) => updateTextLayer(activeCustom.id, { y: Number(e.target.value) })} />
                    </label>
                  </div>
                )}

                {textLayers.length > 0 && (
                  <div className="flex flex-col gap-1">
                    {textLayers.map((tl, i) => (
                      <div
                        key={tl.id}
                        className={`flex items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-[10px] ${activeTextLayerId === tl.id ? 'border-[#0A84FF] bg-[#0A84FF]/15' : 'border-white/10 bg-white/5'}`}
                      >
                        <button
                          type="button"
                          onClick={() => selectTextLayer(tl.id)}
                          className="min-w-0 flex-1 cursor-pointer truncate text-left font-medium"
                        >
                          Text {i + 1}: {tl.text || 'Empty'}
                        </button>
                        <button type="button" onClick={() => updateTextLayer(tl.id, { hidden: !tl.hidden })} className="cursor-pointer opacity-75 hover:opacity-100">
                          {tl.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        </button>
                        <button type="button" onClick={() => removeTextLayer(tl.id)} className="cursor-pointer text-red-400">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>Background Box (Optional)</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateLayerPreview(
                        preview.glassOpacity > 0
                          ? { glassOpacity: 0, glassBlurPx: 0 }
                          : { glassOpacity: 0.65, glassBlurPx: 10 },
                        'Toggle subtitle box'
                      )
                    }
                    className={`cursor-pointer px-2.5 py-1 text-[10px] font-semibold ${preview.glassOpacity > 0 ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                  >
                    {preview.glassOpacity > 0 ? 'Box On' : 'Box Off'}
                  </button>
                </div>
                {preview.glassOpacity > 0 && (
                <>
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
                <label className="flex flex-col gap-1 text-[10px]">
                  <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Box Blur</span><span className="font-semibold">{preview.glassBlurPx}px</span></div>
                  <input
                    type="range"
                    min={0}
                    max={28}
                    value={preview.glassBlurPx}
                    onChange={(e) => updateLayerPreview({ glassBlurPx: Number(e.target.value) }, 'Subtitle box blur')}
                    className="w-full"
                  />
                </label>
                </>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>Text Color</span>
              <IosColorPicker
                label={selected === 'text' ? 'Text' : 'Sub'}
                value={activeCustom ? activeCustom.color : activeColor}
                defaultValue="#FFFFFF"
                align="right"
                onChange={(c) => {
                  if (activeCustom) updateTextLayer(activeCustom.id, { color: c });
                  else setColorFn(c);
                }}
              />
            </div>
          </div>
        </AccordionSection>
      );
    }

    if (key === 'shapes' && selected === 'shapes') {
      return (
        <AccordionSection
          key="shapes"
          title="Shapes & Graphics"
          Icon={ShapesIcon}
          open={openSec.shapes}
          onToggle={() => toggleSec('shapes')}
          onMoveUp={upFn}
          onMoveDown={downFn}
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
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>Shape Color</span>
              <IosColorPicker
                label="Fill"
                value={shapeColor}
                defaultValue="#0A84FF"
                align="right"
                onChange={setShapeColor}
              />
            </div>
            {shapes.map((sh, i) => {
              const rot = sh.rotate ?? 0;
              const blend = sh.blendMode ?? 'normal';
              const cT = sh.cropTop ?? 0;
              const cB = sh.cropBottom ?? 0;
              const cL = sh.cropLeft ?? 0;
              const cR = sh.cropRight ?? 0;
              const hasCrop = cT > 0 || cB > 0 || cL > 0 || cR > 0;
              return (
                <div key={sh.id} className="hzf-glass-card flex flex-col gap-2.5 p-2.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
                    <span>Shape {i + 1} · {sh.kind}</span>
                    <div className="flex items-center gap-1.5">
                      <IosColorPicker
                        value={sh.color}
                        defaultValue="#0A84FF"
                        align="right"
                        onChange={(c) => updateShape(sh.id, { color: c })}
                        title="Shape color"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateShape(sh.id, {
                            size: 100,
                            opacity: 90,
                            x: 0,
                            y: 0,
                            rotate: 0,
                            blendMode: 'normal',
                            cropTop: 0,
                            cropBottom: 0,
                            cropLeft: 0,
                            cropRight: 0,
                          })
                        }
                        title="Reset shape transform, blend, and crop"
                        className="cursor-pointer rounded-md p-1 text-white/80 hover:bg-white/10 hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeShape(sh.id)}
                        title="Delete shape"
                        className="cursor-pointer rounded-md p-1 text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 rounded-lg border border-white/10 bg-white/5 p-2">
                    <div className="text-[9px] font-semibold uppercase tracking-wide text-white/60">Transform</div>
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <label className="flex flex-col gap-0.5">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>Size {sh.size}px</span>
                        <input
                          type="range"
                          min={24}
                          max={320}
                          value={sh.size}
                          onChange={(e) => updateShape(sh.id, { size: Number(e.target.value) })}
                        />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>Opacity {sh.opacity}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={sh.opacity}
                          onChange={(e) => updateShape(sh.id, { opacity: Number(e.target.value) })}
                        />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>X {Math.round(sh.x)}%</span>
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={sh.x}
                          onChange={(e) => updateShape(sh.id, { x: Number(e.target.value) })}
                        />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>Y {Math.round(sh.y)}%</span>
                        <input
                          type="range"
                          min={-50}
                          max={50}
                          value={sh.y}
                          onChange={(e) => updateShape(sh.id, { y: Number(e.target.value) })}
                        />
                      </label>
                    </div>
                    <label className="flex flex-col gap-0.5 text-[10px]">
                      <span style={{ color: 'var(--hzf-text-muted)' }}>Rotate {rot}°</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={rot}
                        onChange={(e) => updateShape(sh.id, { rotate: Number(e.target.value) })}
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 p-2 text-[10px]">
                    <span className="font-semibold uppercase tracking-wide text-white/60">Blend Mode</span>
                    <select
                      value={blend}
                      onChange={(e) => updateShape(sh.id, { blendMode: e.target.value })}
                      className="rounded-md border border-white/15 bg-black/70 px-2 py-1 text-[10px] font-medium text-white outline-none"
                    >
                      {BLEND_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value} className="bg-neutral-900 text-white">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5 rounded-lg border border-white/10 bg-white/5 p-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-semibold uppercase tracking-wide text-white/60">Crop</span>
                      {hasCrop && (
                        <button
                          type="button"
                          onClick={() => updateShape(sh.id, { cropTop: 0, cropBottom: 0, cropLeft: 0, cropRight: 0 })}
                          className="cursor-pointer rounded px-1.5 py-0.5 text-[9px] font-medium text-white/80 hover:bg-white/10 hover:text-white"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px]">
                      <label className="flex flex-col gap-0.5">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>Top {cT}%</span>
                        <input
                          type="range"
                          min={0}
                          max={45}
                          value={cT}
                          onChange={(e) => updateShape(sh.id, { cropTop: Number(e.target.value) })}
                        />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>Bottom {cB}%</span>
                        <input
                          type="range"
                          min={0}
                          max={45}
                          value={cB}
                          onChange={(e) => updateShape(sh.id, { cropBottom: Number(e.target.value) })}
                        />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>Left {cL}%</span>
                        <input
                          type="range"
                          min={0}
                          max={45}
                          value={cL}
                          onChange={(e) => updateShape(sh.id, { cropLeft: Number(e.target.value) })}
                        />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>Right {cR}%</span>
                        <input
                          type="range"
                          min={0}
                          max={45}
                          value={cR}
                          onChange={(e) => updateShape(sh.id, { cropRight: Number(e.target.value) })}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </AccordionSection>
      );
    }

    if (key === 'voice' && selected === 'voice') {
      const audioTrack = tracks.find((t) => t.id === 'trk-audio');
      return (
        <AccordionSection
          key="voice"
          title="Voice & Audio Mixer"
          Icon={Music}
          open={openSec.voice}
          onToggle={() => toggleSec('voice')}
          onMoveUp={upFn}
          onMoveDown={downFn}
          onReset={() => {
            setSepModelId('quick-eq');
            setSepStem('Original');
            setSepStatus('');
            setSepProgress(0);
            setSepResults([]);
            resetAudio();
            useKeyframeStore.getState().clearPropertyKeyframes('audio', 'volume');
          }}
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

            <KeyframeControl
              target="audio"
              prop="volume"
              label="Volume"
              value={audioMix.volume}
              min={0}
              max={150}
              unit="%"
              defaultValue={100}
              onBaseChange={(val) => setAudio({ volume: val })}
            />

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
            </div>

            {/* AI Audio Separation */}
            <div className="hzf-glass-card flex flex-col gap-2 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold">AI Audio Separation</span>
                <span className="hzf-glass-pill px-2 py-0.5 text-[9px] font-semibold" style={{ color: 'var(--hzf-accent)' }}>
                  Free · In-Browser
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {AUDIO_SEPARATION_MODELS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { setSepModelId(m.id); setSepStem(m.stems[0]); setSepStatus(''); setSepProgress(0); }}
                    className={`flex cursor-pointer flex-col items-start gap-0.5 px-2.5 py-1.5 text-left ${sepModelId === m.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                  >
                    <span className="text-[10px] font-bold">{m.label}</span>
                    <span className="text-[8.5px] opacity-80">{m.size}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                {activeSepModel.stems.map((stem) => (
                  <button
                    key={stem}
                    type="button"
                    onClick={() => setSepStem(stem)}
                    className={`cursor-pointer px-2 py-1 text-[9.5px] font-semibold ${sepStem === stem ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                  >
                    {stem}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={sepBusy}
                onClick={() => { void handleRunAudioSeparation(); }}
                className="hzf-glass-pill-active inline-flex w-full cursor-pointer items-center justify-center gap-1.5 py-2 text-[10.5px] font-bold disabled:opacity-55"
              >
                <Cpu className="h-3.5 w-3.5" />
                {sepBusy ? `Separating… ${sepProgress}%` : `Apply ${sepStem} (${activeSepModel.label})`}
              </button>
              {sepResults.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {sepResults.map((stem) => (
                    <div key={stem.name} className="rounded-xl border border-white/10 bg-white/5 p-2">
                      <div className="mb-1 flex items-center justify-between text-[9.5px] font-semibold">
                        <span>{stem.name}</span>
                        <a
                          href={stem.url}
                          download={`${(activeAudio?.name || 'audio').replace(/\.[^.]+$/, '')}-${stem.name.toLowerCase()}.wav`}
                          className="hzf-glass-pill inline-flex items-center gap-1 px-2 py-0.5 text-[9px]"
                        >
                          <Download className="h-2.5 w-2.5" /> WAV
                        </a>
                      </div>
                      <audio controls src={stem.url} className="h-7 w-full" />
                    </div>
                  ))}
                </div>
              )}
              {sepStatus && (
                <p className="rounded-lg border border-[#0A84FF]/35 bg-[#0A84FF]/10 px-2 py-1 text-[9px]">
                  {sepStatus}
                </p>
              )}
            </div>
          </div>
        </AccordionSection>
      );
    }

    return null;
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden text-xs">
      <input
        ref={audioFileRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportAudioFile(f);
          e.target.value = '';
        }}
      />

      {/* Layer Switcher Tabs */}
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

      {/* Active Layer Name + Frame Readout + Dropdown Picker at Playhead */}
      <div className="flex shrink-0 flex-col gap-1.5 border-b border-white/10 px-2.5 py-2">
        <div className="flex items-center gap-1.5">
          {renderLayerDropdown()}
          <span
            className="shrink-0 rounded-full border border-white/15 bg-black/30 px-2 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums"
            style={{ color: '#FFD60A' }}
          >
            F{currentFrame} · {currentTime.toFixed(2)}s
          </span>
        </div>

        {/* Hide / Lock / Layer Z-Order Up/Down Bar */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {track && (
              <>
                <button
                  type="button"
                  onClick={() => toggleTrackFlag(track.id, 'hidden')}
                  className={`inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold ${isHidden ? 'bg-amber-500/80 text-white' : 'hzf-glass-pill'}`}
                >
                  {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  {isHidden ? 'Show' : 'Hide'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleTrackFlag(track.id, 'locked')}
                  className={`inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold ${isLocked ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                >
                  {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                  {isLocked ? 'Locked' : 'Lock'}
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[9px]" style={{ color: 'var(--hzf-text-muted)' }}>Order:</span>
            <button
              type="button"
              disabled={zIdx <= 0}
              onClick={() => moveTrackOrder(zOrderKey, -1)}
              title="Move layer forward (above)"
              className="hzf-glass-pill inline-flex h-6 w-6 cursor-pointer items-center justify-center disabled:opacity-30"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={zIdx === -1 || zIdx >= trackOrder.length - 1}
              onClick={() => moveTrackOrder(zOrderKey, 1)}
              title="Move layer backward (behind)"
              className="hzf-glass-pill inline-flex h-6 w-6 cursor-pointer items-center justify-center disabled:opacity-30"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenSec({
                  transform: false,
                  crop: false,
                  blend: false,
                  color: false,
                  text: false,
                  shapes: false,
                  voice: false,
                });
              }}
              title="Collapse all sections"
              className="hzf-glass-pill inline-flex h-6 cursor-pointer items-center px-1.5 text-[9px] font-semibold"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable, Reorderable Accordion Sections */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-2.5 pb-6">
        {sectionOrder.map((key, idx) => renderSection(key, idx))}
      </div>
    </div>
  );
}

export default InspectorPanel;
