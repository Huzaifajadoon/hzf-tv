import { buildEqChain } from '../../utils/audioEngine';
import {
  Download,
  Eye,
  EyeOff,
  Lock,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  Crop,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_TRANSFORMS,
  type LayerTransform,
  useLayerTransformStore,
  type VisualLayerKey,
} from '../../stores/transformStore';
import { evaluateKeyframeValue, useKeyframeStore } from '../../stores/keyframeStore';
import { buildColorCssFilter, useMediaEffectsStore } from '../../stores/mediaEffectsStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import {
  getKeptSegments,
  buildClipPath,
  getNextKeptTime,
  useTimelineStore,
} from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { AspectPreset } from '../../types/studio';

type LayerKey = VisualLayerKey | 'audio';

interface BoxRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Point {
  x: number;
  y: number;
}

interface GestureState {
  mode: 'move' | 'resize' | 'pinch';
  layer: VisualLayerKey;
  startTransform: LayerTransform;
  startCenter: Point;
  startDist: number;
  centerX: number;
  centerY: number;
  startedInsideSelected: boolean;
  moved: boolean;
}

const TRACK_ID_MAP: Record<LayerKey, string> = {
  video: 'trk-video',
  image: 'trk-image',
  text: 'trk-text',
  subtitle: 'trk-subtitle',
  audio: 'trk-audio',
};

const LAYER_LABELS: Record<LayerKey, string> = {
  video: 'Video',
  image: 'Photo',
  text: 'Title',
  subtitle: 'Sub',
  audio: 'Audio',
};

const ASPECT_RATIOS: Record<AspectPreset, number> = {
  '16:9': 16 / 9,
  '9:16': 9 / 16,
  '1:1': 1,
  '4:5': 4 / 5,
};

const EXPORT_DIMS: Record<AspectPreset, { w: number; h: number }> = {
  '16:9': { w: 1280, h: 720 },
  '9:16': { w: 720, h: 1280 },
  '1:1': { w: 720, h: 720 },
  '4:5': { w: 720, h: 900 },
};

const VISUAL_LAYER_ORDER: VisualLayerKey[] = ['subtitle', 'text', 'image', 'video'];

function isVisualLayer(layer: LayerKey | null): layer is VisualLayerKey {
  return layer !== null && layer !== 'audio';
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getMidpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function getDistance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function toPoints(touches: TouchList): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < touches.length; i++) {
    out.push({ x: touches[i].clientX, y: touches[i].clientY });
  }
  return out;
}

function clampRectToStage(raw: BoxRect, stageW: number, stageH: number): BoxRect {
  const pad = 3;
  const maxLeft = Math.max(pad, stageW - pad - 20);
  const maxTop = Math.max(pad, stageH - pad - 20);
  const left = clamp(raw.left, pad, maxLeft);
  const top = clamp(raw.top, pad, maxTop);
  const right = clamp(raw.left + raw.width, left + 20, Math.max(left + 20, stageW - pad));
  const bottom = clamp(raw.top + raw.height, top + 20, Math.max(top + 20, stageH - pad));
  return { left, top, width: right - left, height: bottom - top };
}

function isPointInBox(x: number, y: number, box: BoxRect, pad = 8): boolean {
  return x >= box.left - pad && x <= box.left + box.width + pad && y >= box.top - pad && y <= box.top + box.height + pad;
}

function isNearCorner(x: number, y: number, box: BoxRect): boolean {
  const hitRadius = box.width < 56 || box.height < 56 ? 14 : 28;
  const corners: Point[] = [
    { x: box.left, y: box.top },
    { x: box.left + box.width, y: box.top },
    { x: box.left, y: box.top + box.height },
    { x: box.left + box.width, y: box.top + box.height },
  ];
  return corners.some((c) => Math.hypot(x - c.x, y - c.y) <= hitRadius);
}

function toCanvasBlend(mode: string): GlobalCompositeOperation {
  if (mode === 'normal') return 'source-over';
  if (mode === 'plus-lighter') return 'lighter';
  return mode as GlobalCompositeOperation;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function waitSeek(el: HTMLMediaElement, targetTime: number): Promise<void> {
  return new Promise((resolve) => {
    const safeTarget = Number.isFinite(el.duration)
      ? Math.max(0, Math.min(el.duration - 0.01, targetTime))
      : targetTime;
    if (Math.abs(el.currentTime - safeTarget) < 0.04) {
      resolve();
      return;
    }
    const timer = window.setTimeout(() => {
      el.removeEventListener('seeked', onSeek);
      resolve();
    }, 650);
    const onSeek = () => {
      window.clearTimeout(timer);
      resolve();
    };
    el.addEventListener('seeked', onSeek, { once: true });
    try {
      el.currentTime = safeTarget;
    } catch {
      window.clearTimeout(timer);
      el.removeEventListener('seeked', onSeek);
      resolve();
    }
  });
}

function pickRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const choices = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const c of choices) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

export function PreviewPanel() {
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const playbackRate = usePlaybackStore((s) => s.playbackRate);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setTime = usePlaybackStore((s) => s.setTime);
  const setDuration = usePlaybackStore((s) => s.setDuration);
  const setPlaying = usePlaybackStore((s) => s.setPlaying);
  const stepFrame = usePlaybackStore((s) => s.stepFrame);

  const preview = useTimelineStore((s) => s.layerPreview);
  const tracks = useTimelineStore((s) => s.tracks);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);
  const timedSubsEnabled = useTimelineStore((s) => s.timedSubsEnabled);
  const videoFit = useTimelineStore((s) => s.videoFit);
  const setVideoFit = useTimelineStore((s) => s.setVideoFit);
  const cropMask = useTimelineStore((s) => s.cropMask);
  const selectTrack = useTimelineStore((s) => s.selectTrack);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const trackOrder = useTimelineStore((s) => s.trackOrder);
  const textColor = useTimelineStore((s) => s.textColor);
  const subColor = useTimelineStore((s) => s.subColor);
  const captionFont = useTimelineStore((s) => s.captionFont);
  const subAnimation = useTimelineStore((s) => s.subAnimation);
  const textLayers = useTimelineStore((s) => s.textLayers);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);
  const setActiveMedia = useProjectStore((s) => s.setActiveMedia);
  const hydrateLocalMedia = useProjectStore((s) => s.hydrateLocalMedia);

  const transforms = useLayerTransformStore((s) => s.transforms);
  const setTransform = useLayerTransformStore((s) => s.setTransform);
  const resetLayer = useLayerTransformStore((s) => s.resetLayer);
    const colorGrade = useMediaEffectsStore((s) => s.color);
  const transition = useMediaEffectsStore((s) => s.transition);
  const audioMix = useMediaEffectsStore((s) => s.audio);
  const colorFilterCss = buildColorCssFilter(colorGrade);

  // Compute live In/Out Transition modifiers (opacity, xOffset, scale, flash brightness)
  const trDur = Math.max(0.2, Math.min(2, transition.durationSec || 0.5));
  const safeTotalDur = Math.max(0.5, duration || 15);
  let trOpacity = 1;
  let trShiftX = 0;
  let trScale = 1;
  let trFlash = 1;
  if (transition.inType !== 'none' && currentTime < trDur) {
    const p = Math.max(0, Math.min(1, currentTime / trDur));
    if (transition.inType === 'fade' || transition.inType === 'dissolve') trOpacity *= p;
    if (transition.inType === 'slideLeft') { trShiftX += (1 - p) * 28; trOpacity *= Math.min(1, p * 1.4); }
    if (transition.inType === 'slideRight') { trShiftX -= (1 - p) * 28; trOpacity *= Math.min(1, p * 1.4); }
    if (transition.inType === 'zoomIn') { trScale *= 1.18 - 0.18 * p; trOpacity *= p; }
    if (transition.inType === 'zoomOut') { trScale *= 0.85 + 0.15 * p; trOpacity *= p; }
    if (transition.inType === 'flash') { trFlash = 1 + (1 - p) * 1.4; }
  }
  if (transition.outType !== 'none' && currentTime > safeTotalDur - trDur) {
    const p = Math.max(0, Math.min(1, (safeTotalDur - currentTime) / trDur));
    if (transition.outType === 'fade' || transition.outType === 'dissolve') trOpacity *= p;
    if (transition.outType === 'slideLeft') { trShiftX -= (1 - p) * 28; trOpacity *= Math.min(1, p * 1.4); }
    if (transition.outType === 'slideRight') { trShiftX += (1 - p) * 28; trOpacity *= Math.min(1, p * 1.4); }
    if (transition.outType === 'zoomIn') { trScale *= 1 + (1 - p) * 0.18; trOpacity *= p; }
    if (transition.outType === 'zoomOut') { trScale *= 1 - (1 - p) * 0.15; trOpacity *= p; }
    if (transition.outType === 'flash') { trFlash = Math.max(trFlash, 1 + (1 - p) * 1.4); }
  }
  const activeVideoFilterCss = trFlash > 1.02
    ? `${colorFilterCss === 'none' ? '' : colorFilterCss + ' '}brightness(${trFlash.toFixed(2)})`
    : colorFilterCss;

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const shapes = useKeyframeStore((s) => s.shapes);
  const updateShape = useKeyframeStore((s) => s.updateShape);
  const removeShape = useKeyframeStore((s) => s.removeShape);
  const updateSubtitleCue = useTimelineStore((s) => s.updateSubtitleCue);
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [editingTextLayer, setEditingTextLayer] = useState<'text' | 'subtitle' | null>(null);
  const [stageMenuPos, setStageMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [cropMode, setCropMode] = useState(false);
  const rotateDragRef = useRef<{ centerX: number; centerY: number; startAngle: number; origRotate: number } | null>(null);
  const stageLongPressRef = useRef<number | null>(null);
  const shapeDragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const lastTapRef = useRef<{ time: number; layer: 'text' | 'subtitle' | null }>({ time: 0, layer: null });

  const effTransform = (t: VisualLayerKey) => {
    const base = transforms[t] ?? DEFAULT_TRANSFORMS[t];
    const hasProp = (p: 'scale' | 'x' | 'y' | 'rotate' | 'opacity') =>
      keyframes.some((k) => k.target === t && k.prop === p);
    return {
      scale: hasProp('scale') ? evaluateKeyframeValue(keyframes, t, 'scale', currentTime, base.scale * 100) / 100 : base.scale,
      x: hasProp('x') ? evaluateKeyframeValue(keyframes, t, 'x', currentTime, base.x) : base.x,
      y: hasProp('y') ? evaluateKeyframeValue(keyframes, t, 'y', currentTime, base.y) : base.y,
      rotate: hasProp('rotate') ? evaluateKeyframeValue(keyframes, t, 'rotate', currentTime, base.rotate) : base.rotate,
      opacity: hasProp('opacity') ? evaluateKeyframeValue(keyframes, t, 'opacity', currentTime, 100) / 100 : 1,
    };
  };

  // Real z-index derived from trackOrder (index 0 = top-most / in front)
  const getLayerZ = (key: string): number => {
    const idx = trackOrder.indexOf(key);
    if (idx === -1) return 10;
    return 40 - idx * 5;
  };

  useEffect(() => {
    void hydrateLocalMedia();
  }, [hydrateLocalMedia]);

  useEffect(() => {
    const onPick = (e: Event) => {
      const layer = (e as CustomEvent).detail as LayerKey | undefined;
      if (!layer) return;
      if (layer === 'video' || layer === 'image' || layer === 'text' || layer === 'subtitle' || layer === 'audio') {
        setSelectedLayer(layer);
        selectTrack(TRACK_ID_MAP[layer]);
      }
    };
    window.addEventListener('hzf-select-layer', onPick);
    return () => window.removeEventListener('hzf-select-layer', onPick);
  }, [selectTrack]);

  // Apply Audio panel Volume + Fade In / Fade Out to live playback
  useEffect(() => {
    const baseVol = Math.max(0, Math.min(1, audioMix.volume / 100));
    let fade = 1;
    if (audioMix.fadeInSec > 0 && currentTime < audioMix.fadeInSec) {
      fade = Math.min(fade, currentTime / audioMix.fadeInSec);
    }
    if (audioMix.fadeOutSec > 0 && duration > 0 && currentTime > duration - audioMix.fadeOutSec) {
      fade = Math.min(fade, Math.max(0, (duration - currentTime) / audioMix.fadeOutSec));
    }
    const vol = Math.max(0, Math.min(1, baseVol * fade));
    if (audioRef.current) audioRef.current.volume = vol;
    if (videoRef.current) videoRef.current.volume = vol;
  }, [audioMix.volume, audioMix.fadeInSec, audioMix.fadeOutSec, currentTime, duration]);

  const activeVideo = assets.find((a) => a.id === activeVideoId && a.objectUrl);
  const activeImage = assets.find((a) => a.id === activeImageId && a.objectUrl);
  const activeAudio = assets.find((a) => a.id === activeAudioId && a.objectUrl);

  const videoTrack = tracks.find((t) => t.id === 'trk-video');
  const imageTrack = tracks.find((t) => t.id === 'trk-image');
  const textTrack = tracks.find((t) => t.id === 'trk-text');
  const subtitleTrack = tracks.find((t) => t.id === 'trk-subtitle');
  const audioTrack = tracks.find((t) => t.id === 'trk-audio');

  const videoHidden = videoTrack?.hidden ?? false;
  const videoMuted = videoTrack?.muted ?? false;
  const imageHidden = imageTrack?.hidden ?? false;
  const textHidden = textTrack?.hidden ?? false;
  const subtitleHidden = subtitleTrack?.hidden ?? false;
  const audioMuted = audioTrack?.muted ?? false;

  const activeCue =
    timedSubsEnabled && subtitleCues.length > 0
      ? subtitleCues.find((c) => currentTime >= c.start && currentTime <= c.end)
      : undefined;
  const shownSubtitle =
    timedSubsEnabled && subtitleCues.length > 0
      ? activeCue?.text ?? ''
      : preview.subtitleText;

  const isLayerLocked = useCallback(
    (layer: LayerKey): boolean => {
      if (layer === 'video') return videoTrack?.locked ?? false;
      if (layer === 'image') return imageTrack?.locked ?? false;
      if (layer === 'text') return textTrack?.locked ?? false;
      if (layer === 'subtitle') return (subtitleTrack?.locked ?? false) || brandLocked;
      return audioTrack?.locked ?? false;
    },
    [
      videoTrack?.locked,
      imageTrack?.locked,
      textTrack?.locked,
      subtitleTrack?.locked,
      audioTrack?.locked,
      brandLocked,
    ]
  );

  const isLayerHidden = useCallback(
    (layer: LayerKey): boolean => {
      if (layer === 'video') return videoHidden || !activeVideo;
      if (layer === 'image') return imageHidden || !activeImage;
      if (layer === 'text') return textHidden;
      if (layer === 'subtitle') return subtitleHidden || !shownSubtitle;
      return !activeAudio;
    },
    [videoHidden, imageHidden, textHidden, subtitleHidden, activeVideo, activeImage, activeAudio, shownSubtitle]
  );

  const [selectedLayer, setSelectedLayer] = useState<LayerKey>(
    activeImage ? 'image' : activeVideo ? 'video' : 'text'
  );
  const [stageSize, setStageSize] = useState<{ w: number; h: number } | null>(null);
  const [selectionBox, setSelectionBox] = useState<BoxRect | null>(null);
  const [isInteracting, setIsInteracting] = useState(false);
  const [snapX, setSnapX] = useState(false);
  const [snapY, setSnapY] = useState(false);
  const [videoError, setVideoError] = useState(false);
    const [canvasBg, setCanvasBg] = useState<string>(() => {
    try {
      return localStorage.getItem('hzf-tv-canvas-bg') || '#000000';
    } catch {
      return '#000000';
    }
  });
    const pickBg = (bg: string) => {
    setCanvasBg(bg);
    try { localStorage.setItem('hzf-tv-canvas-bg', bg); } catch {}
    window.dispatchEvent(new CustomEvent('hzf-canvas-bg', { detail: bg }));
  };
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [exportState, setExportState] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportRes, setExportRes] = useState<'720p' | '1080p'>('720p');
  const [ratioMenuOpen, setRatioMenuOpen] = useState(false);
  const [bgMenuOpen, setBgMenuOpen] = useState(false);
  const [bgHue, setBgHue] = useState(210);
  const [bgLight, setBgLight] = useState(0);
  const hslToHex = (h: number, s: number, l: number) => {
    const k = (n: number) => (n + h / 30) % 12;
    const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
    const f = (n: number) => {
      const c = l / 100 - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
      return Math.round(255 * c).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  };
  const [exportPct, setExportPct] = useState(0);
  const [exportInfo, setExportInfo] = useState<{ url: string; filename: string; sizeMb: string } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const stageOuterRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const touchPadRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const subtitleRef = useRef<HTMLDivElement | null>(null);
  const gestureRef = useRef<GestureState | null>(null);
  const lastTouchTimeRef = useRef(0);
  const statusTimerRef = useRef<number | null>(null);
  const exportAbortRef = useRef<'none' | 'cancel' | 'finish'>('none');

  const showStatus = useCallback((msg: string) => {
    setStatusMsg(msg);
    if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
    statusTimerRef.current = window.setTimeout(() => {
      setStatusMsg(null);
      statusTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current !== null) window.clearTimeout(statusTimerRef.current);
      if (exportInfo?.url) URL.revokeObjectURL(exportInfo.url);
    };
  }, [exportInfo?.url]);

  useLayoutEffect(() => {
    const outer = stageOuterRef.current;
    if (!outer) return;
    const computeSize = () => {
      const rect = outer.getBoundingClientRect();
      const availW = Math.floor(rect.width - 6);
      const availH = Math.floor(rect.height - 6);
      if (availW <= 40 || availH <= 40) return;
      const ratio = ASPECT_RATIOS[preview.aspectPreset];
      let w = availW;
      let h = w / ratio;
      if (h > availH) {
        h = availH;
        w = h * ratio;
      }
      const nextW = Math.max(80, Math.round(w));
      const nextH = Math.max(80, Math.round(h));
      setStageSize((prev) => (prev && prev.w === nextW && prev.h === nextH ? prev : { w: nextW, h: nextH }));
    };
    computeSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => computeSize());
    ro.observe(outer);
    return () => ro.disconnect();
  }, [preview.aspectPreset]);

  const getLayerElement = useCallback((layer: VisualLayerKey): HTMLElement | null => {
    if (layer === 'video') return videoRef.current;
    if (layer === 'image') return imageRef.current;
    if (layer === 'text') return textRef.current;
    return subtitleRef.current;
  }, []);

  const getRawBox = useCallback(
    (layer: VisualLayerKey): BoxRect | null => {
      const stage = stageRef.current;
      const el = getLayerElement(layer);
      if (!stage || !el) return null;
      const stageRect = stage.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      if (elRect.width <= 0 || elRect.height <= 0) return null;
      return {
        left: elRect.left - stageRect.left,
        top: elRect.top - stageRect.top,
        width: elRect.width,
        height: elRect.height,
      };
    },
    [getLayerElement]
  );

  const pickLayer = useCallback(
    (layer: LayerKey) => {
      setSelectedLayer(layer);
      selectTrack(TRACK_ID_MAP[layer]);
    },
    [selectTrack]
  );

  useEffect(() => {
    if (selectedLayer === 'audio' && !activeAudio) {
      setSelectedLayer(activeVideo ? 'video' : activeImage ? 'image' : 'text');
    } else if (selectedLayer === 'image' && !activeImage) {
      setSelectedLayer(activeVideo ? 'video' : 'text');
    } else if (selectedLayer === 'video' && !activeVideo) {
      setSelectedLayer(activeImage ? 'image' : 'text');
    }
  }, [selectedLayer, activeVideo, activeImage, activeAudio]);

  const applyTransformGesture = useCallback(
    (layer: VisualLayerKey, patch: Partial<LayerTransform>) => {
      const kfState = useKeyframeStore.getState();
      const t = usePlaybackStore.getState().currentTime;
      const basePatch: Partial<LayerTransform> = {};
      if (patch.scale !== undefined) {
        if (kfState.keyframes.some((k) => k.target === layer && k.prop === 'scale')) {
          kfState.addKeyframe(layer, 'scale', t, Math.round(patch.scale * 100), 'easeInOut');
        } else {
          basePatch.scale = patch.scale;
        }
      }
      if (patch.x !== undefined) {
        if (kfState.keyframes.some((k) => k.target === layer && k.prop === 'x')) {
          kfState.addKeyframe(layer, 'x', t, patch.x, 'easeInOut');
        } else {
          basePatch.x = patch.x;
        }
      }
      if (patch.y !== undefined) {
        if (kfState.keyframes.some((k) => k.target === layer && k.prop === 'y')) {
          kfState.addKeyframe(layer, 'y', t, patch.y, 'easeInOut');
        } else {
          basePatch.y = patch.y;
        }
      }
      if (patch.rotate !== undefined) {
        if (kfState.keyframes.some((k) => k.target === layer && k.prop === 'rotate')) {
          kfState.addKeyframe(layer, 'rotate', t, patch.rotate, 'easeInOut');
        } else {
          basePatch.rotate = patch.rotate;
        }
      }
      if (Object.keys(basePatch).length > 0) setTransform(layer, basePatch);
    },
    [setTransform]
  );

  const latestRef = useRef({
    selectedLayer,
    isLayerLocked,
    isLayerHidden,
    getRawBox,
    pickLayer,
    setTransform: applyTransformGesture,
  });
  latestRef.current = {
    selectedLayer,
    isLayerLocked,
    isLayerHidden,
    getRawBox,
    pickLayer,
    setTransform: applyTransformGesture,
  };

  const measureSelectionBox = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || !isVisualLayer(selectedLayer) || isLayerHidden(selectedLayer)) {
      setSelectionBox(null);
      return;
    }
    const raw = getRawBox(selectedLayer);
    if (!raw) {
      setSelectionBox(null);
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    const next = clampRectToStage(raw, stageRect.width, stageRect.height);
    setSelectionBox((prev) => {
      if (
        prev &&
        Math.abs(prev.left - next.left) < 0.5 &&
        Math.abs(prev.top - next.top) < 0.5 &&
        Math.abs(prev.width - next.width) < 0.5 &&
        Math.abs(prev.height - next.height) < 0.5
      ) {
        return prev;
      }
      return next;
    });
  }, [selectedLayer, isLayerHidden, getRawBox]);

  useLayoutEffect(() => {
    measureSelectionBox();
  }, [
    measureSelectionBox,
    stageSize,
    transforms,
    preview.aspectPreset,
    preview.sampleText,
    shownSubtitle,
    videoHidden,
    imageHidden,
    textHidden,
    subtitleHidden,
    videoFit,
    activeVideo?.objectUrl,
    activeImage?.objectUrl,
  ]);

  useEffect(() => {
    const pad = touchPadRef.current;
    if (!pad) return;

    const hitTestTopLayer = (lx: number, ly: number): VisualLayerKey | null => {
      const ctx = latestRef.current;
      for (const layer of VISUAL_LAYER_ORDER) {
        if (ctx.isLayerHidden(layer)) continue;
        const box = ctx.getRawBox(layer);
        if (box && isPointInBox(lx, ly, box)) return layer;
      }
      return null;
    };

    const startGesture = (points: Point[]) => {
      if (points.length === 0) return;
      const ctx = latestRef.current;
      const stageRect = pad.getBoundingClientRect();
      if (stageRect.width <= 0 || stageRect.height <= 0) return;
      const storeTransforms = useLayerTransformStore.getState().transforms;
      const currentSelected = isVisualLayer(ctx.selectedLayer) ? ctx.selectedLayer : null;

      if (points.length >= 2) {
        const target =
          currentSelected ?? hitTestTopLayer(points[0].x - stageRect.left, points[0].y - stageRect.top);
        if (!target) return;
        ctx.pickLayer(target);
        gestureRef.current = {
          mode: 'pinch',
          layer: target,
          startTransform: { ...storeTransforms[target] },
          startCenter: getMidpoint(points[0], points[1]),
          startDist: Math.max(12, getDistance(points[0], points[1])),
          centerX: 0,
          centerY: 0,
          startedInsideSelected: true,
          moved: true,
        };
        setIsInteracting(true);
        return;
      }

      const p = points[0];
      const lx = p.x - stageRect.left;
      const ly = p.y - stageRect.top;

      if (currentSelected && !ctx.isLayerHidden(currentSelected) && !ctx.isLayerLocked(currentSelected)) {
        const raw = ctx.getRawBox(currentSelected);
        if (raw) {
          const clamped = clampRectToStage(raw, stageRect.width, stageRect.height);
          if (isNearCorner(lx, ly, clamped)) {
            const centerX = raw.left + raw.width / 2;
            const centerY = raw.top + raw.height / 2;
            gestureRef.current = {
              mode: 'resize',
              layer: currentSelected,
              startTransform: { ...storeTransforms[currentSelected] },
              startCenter: p,
              startDist: Math.max(16, Math.hypot(lx - centerX, ly - centerY)),
              centerX,
              centerY,
              startedInsideSelected: true,
              moved: true,
            };
            setIsInteracting(true);
            return;
          }
        }
      }

      let target: VisualLayerKey | null = null;
      let startedInsideSelected = false;

      if (currentSelected && !ctx.isLayerHidden(currentSelected)) {
        const raw = ctx.getRawBox(currentSelected);
        if (raw && isPointInBox(lx, ly, raw)) {
          target = currentSelected;
          startedInsideSelected = true;
        }
      }

      if (!target) {
        const hit = hitTestTopLayer(lx, ly);
        if (hit) {
          target = hit;
          ctx.pickLayer(hit);
        } else if (currentSelected && !ctx.isLayerHidden(currentSelected)) {
          target = currentSelected;
        }
      }

      if (!target) return;
      gestureRef.current = {
        mode: 'move',
        layer: target,
        startTransform: { ...storeTransforms[target] },
        startCenter: p,
        startDist: 0,
        centerX: 0,
        centerY: 0,
        startedInsideSelected,
        moved: false,
      };
      setIsInteracting(true);
    };

    const moveGesture = (points: Point[]) => {
      const gesture = gestureRef.current;
      if (!gesture || points.length === 0) return;
      const ctx = latestRef.current;
      const stageRect = pad.getBoundingClientRect();
      if (stageRect.width <= 0 || stageRect.height <= 0) return;
      if (ctx.isLayerLocked(gesture.layer) || ctx.isLayerHidden(gesture.layer)) return;

      if (points.length >= 2 && gesture.mode !== 'pinch') {
        gesture.mode = 'pinch';
        gesture.startTransform = { ...useLayerTransformStore.getState().transforms[gesture.layer] };
        gesture.startCenter = getMidpoint(points[0], points[1]);
        gesture.startDist = Math.max(12, getDistance(points[0], points[1]));
        gesture.moved = true;
        return;
      }

      if (gesture.mode === 'resize') {
        const lx = points[0].x - stageRect.left;
        const ly = points[0].y - stageRect.top;
        const curDist = Math.hypot(lx - gesture.centerX, ly - gesture.centerY);
        const nextScale = clamp(gesture.startTransform.scale * (curDist / gesture.startDist), 0.25, 3.5);
        gesture.moved = true;
        ctx.setTransform(gesture.layer, { scale: Math.round(nextScale * 100) / 100 });
        return;
      }

      if (gesture.mode === 'pinch') {
        if (points.length < 2) return;
        const mid = getMidpoint(points[0], points[1]);
        const dist = getDistance(points[0], points[1]);
        let nextX = clamp(gesture.startTransform.x + ((mid.x - gesture.startCenter.x) / stageRect.width) * 100, -75, 75);
        let nextY = clamp(gesture.startTransform.y + ((mid.y - gesture.startCenter.y) / stageRect.height) * 100, -75, 75);
        const snappedH = Math.abs(nextX) < 2;
        const snappedV = Math.abs(nextY) < 2;
        if (snappedH) nextX = 0;
        if (snappedV) nextY = 0;
        setSnapX(snappedH);
        setSnapY(snappedV);
        const nextScale =
          gesture.startDist > 12
            ? clamp(gesture.startTransform.scale * (dist / gesture.startDist), 0.25, 3.5)
            : gesture.startTransform.scale;
        ctx.setTransform(gesture.layer, {
          x: Math.round(nextX * 10) / 10,
          y: Math.round(nextY * 10) / 10,
          scale: Math.round(nextScale * 100) / 100,
        });
        return;
      }

      const dx = points[0].x - gesture.startCenter.x;
      const dy = points[0].y - gesture.startCenter.y;
      if (!gesture.moved && Math.hypot(dx, dy) < 4) return;
      gesture.moved = true;
      let nextX = clamp(gesture.startTransform.x + (dx / stageRect.width) * 100, -75, 75);
      let nextY = clamp(gesture.startTransform.y + (dy / stageRect.height) * 100, -75, 75);
      const snappedH = Math.abs(nextX) < 2;
      const snappedV = Math.abs(nextY) < 2;
      if (snappedH) nextX = 0;
      if (snappedV) nextY = 0;
      setSnapX(snappedH);
      setSnapY(snappedV);
      ctx.setTransform(gesture.layer, {
        x: Math.round(nextX * 10) / 10,
        y: Math.round(nextY * 10) / 10,
      });
    };

    const endGesture = (remainingPoints: Point[]) => {
      const gesture = gestureRef.current;
      if (gesture && remainingPoints.length === 1 && gesture.mode === 'pinch') {
        gesture.mode = 'move';
        gesture.startTransform = { ...useLayerTransformStore.getState().transforms[gesture.layer] };
        gesture.startCenter = remainingPoints[0];
        gesture.moved = true;
        return;
      }
      if (remainingPoints.length > 0) return;
      if (gesture && gesture.mode === 'move' && !gesture.moved && gesture.startedInsideSelected) {
        const stageRect = pad.getBoundingClientRect();
        const hit = hitTestTopLayer(
          gesture.startCenter.x - stageRect.left,
          gesture.startCenter.y - stageRect.top
        );
        if (hit && hit !== gesture.layer) latestRef.current.pickLayer(hit);
      }
      gestureRef.current = null;
      setIsInteracting(false);
      setSnapX(false);
      setSnapY(false);
    };

    const onTouchStart = (e: TouchEvent) => {
      lastTouchTimeRef.current = Date.now();
      if (e.cancelable) e.preventDefault();
      const pts = toPoints(e.touches);
      if (gestureRef.current && pts.length >= 2) moveGesture(pts);
      else startGesture(pts);
    };
    const onTouchMove = (e: TouchEvent) => {
      lastTouchTimeRef.current = Date.now();
      if (e.cancelable) e.preventDefault();
      moveGesture(toPoints(e.touches));
    };
    const onTouchEnd = (e: TouchEvent) => {
      lastTouchTimeRef.current = Date.now();
      endGesture(toPoints(e.touches));
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!gestureRef.current) return;
      e.preventDefault();
      moveGesture([{ x: e.clientX, y: e.clientY }]);
    };
    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      endGesture([]);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || Date.now() - lastTouchTimeRef.current < 500) return;
      e.preventDefault();
      startGesture([{ x: e.clientX, y: e.clientY }]);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    };

    pad.addEventListener('touchstart', onTouchStart, { passive: false });
    pad.addEventListener('touchmove', onTouchMove, { passive: false });
    pad.addEventListener('touchend', onTouchEnd);
    pad.addEventListener('touchcancel', onTouchEnd);
    pad.addEventListener('mousedown', onMouseDown);

    return () => {
      pad.removeEventListener('touchstart', onTouchStart);
      pad.removeEventListener('touchmove', onTouchMove);
      pad.removeEventListener('touchend', onTouchEnd);
      pad.removeEventListener('touchcancel', onTouchEnd);
      pad.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  useEffect(() => {
    setVideoError(false);
  }, [activeVideo?.objectUrl]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = videoMuted;
    if (audioRef.current) audioRef.current.muted = audioMuted;
  }, [videoMuted, audioMuted, activeVideo?.objectUrl, activeAudio?.objectUrl]);

  useEffect(() => {
    const v = videoRef.current;
    const a = audioRef.current;
    if (isPlaying) {
      if (v) v.play().catch(() => {});
      if (a && (!a.duration || currentTime < a.duration)) a.play().catch(() => {});
    } else {
      v?.pause();
      a?.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, activeVideo?.objectUrl, activeAudio?.objectUrl]);

  useEffect(() => {
    const threshold = isPlaying ? 0.28 : 0.015;
    const v = videoRef.current;
    if (v && v.readyState >= 1) {
      const target = Math.min(currentTime, Number.isFinite(v.duration) ? v.duration : currentTime);
      if (Math.abs(v.currentTime - target) > threshold) v.currentTime = target;
    }
    const a = audioRef.current;
    if (a && a.readyState >= 1) {
      const audioDur = Number.isFinite(a.duration) ? a.duration : currentTime;
      if (currentTime >= audioDur && isPlaying && !a.paused) a.pause();
      else {
        const target = Math.min(currentTime, audioDur);
        if (Math.abs(a.currentTime - target) > threshold) a.currentTime = target;
      }
    }
  }, [currentTime, isPlaying, activeVideo?.objectUrl, activeAudio?.objectUrl]);

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const state = usePlaybackStore.getState();
      const segs = useTimelineStore.getState().segments;
      const v = videoRef.current;
      const raw =
        v && !v.paused && !v.ended && v.readyState >= 2
          ? v.currentTime
          : state.currentTime + dt;
      const check = getNextKeptTime(raw, state.duration, segs);
      if (check.jumped || check.wrapped) {
        state.setTime(check.time);
        if (v && v.readyState >= 1) {
          v.currentTime = Math.min(check.time, Number.isFinite(v.duration) ? v.duration : check.time);
          if (check.wrapped) v.play().catch(() => {});
        }
        if (audioRef.current && audioRef.current.readyState >= 1) {
          const aDur = Number.isFinite(audioRef.current.duration) ? audioRef.current.duration : check.time;
          if (check.time < aDur) {
            audioRef.current.currentTime = check.time;
            audioRef.current.play().catch(() => {});
          } else {
            audioRef.current.pause();
          }
        }
      } else {
        state.setTime(check.time);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, activeVideo?.objectUrl]);

  const handleTogglePlay = () => {
    const willPlay = !isPlaying;
    if (willPlay) {
      const segs = useTimelineStore.getState().segments;
      const check = getNextKeptTime(currentTime, duration, segs);
      if (check.jumped) {
        setTime(check.time);
        if (videoRef.current && videoRef.current.readyState >= 1) {
          videoRef.current.currentTime = check.time;
        }
        if (audioRef.current && audioRef.current.readyState >= 1) {
          audioRef.current.currentTime = Math.min(check.time, audioRef.current.duration || check.time);
        }
      }
      togglePlay();
      if (videoRef.current) videoRef.current.play().catch(() => {});
      if (audioRef.current && (!audioRef.current.duration || currentTime < audioRef.current.duration)) {
        audioRef.current.play().catch(() => {});
      }
    } else {
      togglePlay();
      videoRef.current?.pause();
      audioRef.current?.pause();
    }
  };

  const handleDeleteSelected = () => {
    if (selectedLayer === 'video') {
      if (!activeVideo) return;
      setPlaying(false);
      useTimelineStore.getState().resetCuts();
      setActiveMedia('video', null);
      setTime(0);
      setDuration(Math.max(1, activeAudio?.durationSec ?? 15));
      showStatus('Video removed from stage (still saved in Media).');
      return;
    }
    if (selectedLayer === 'image') {
      if (!activeImage) return;
      setActiveMedia('image', null);
      showStatus('Photo removed from stage (still saved in Media).');
      return;
    }
    if (selectedLayer === 'audio') {
      if (!activeAudio) return;
      setActiveMedia('audio', null);
      if (!activeVideo) {
        setPlaying(false);
        setTime(0);
        setDuration(15);
      }
      showStatus('Audio removed from stage (still saved in Media).');
      return;
    }
    const trackHidden = selectedLayer === 'text' ? textHidden : subtitleHidden;
    if (!trackHidden) {
      toggleTrackFlag(TRACK_ID_MAP[selectedLayer], 'hidden');
      showStatus(`${LAYER_LABELS[selectedLayer]} hidden. Tap Show anytime to bring it back.`);
    }
  };

  const handleExportVideo = async () => {
    if (exportState === 'running') return;
    if (typeof MediaRecorder === 'undefined') {
      setExportError('This browser cannot save video files. Use latest Chrome.');
      setExportState('error');
      return;
    }

    setPlaying(false);
    videoRef.current?.pause();
    audioRef.current?.pause();
    if (exportInfo?.url) URL.revokeObjectURL(exportInfo.url);
    setExportInfo(null);
    setExportError(null);
    setExportPct(0);
    setExportState('running');
    exportAbortRef.current = 'none';

    const baseDims = EXPORT_DIMS[preview.aspectPreset];
    const resMult = exportRes === '1080p' ? 1.5 : 1;
    const dims = { w: Math.round(baseDims.w * resMult), h: Math.round(baseDims.h * resMult) };
    const canvas = document.createElement('canvas');
    canvas.width = dims.w;
    canvas.height = dims.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setExportError('Could not start video drawing.');
      setExportState('error');
      return;
    }

    const tlState = useTimelineStore.getState();
    const tState = useLayerTransformStore.getState().transforms;
    const keptSegs = getKeptSegments(duration, tlState.segments);
    const totalKept = Math.max(0.5, keptSegs.reduce((sum, s) => sum + (s.end - s.start), 0));

    let tempVideo: HTMLVideoElement | null = null;
    let tempAudio: HTMLAudioElement | null = null;
    let tempImg: HTMLImageElement | null = null;
    let audioCtx: AudioContext | null = null;
    let recorder: MediaRecorder | null = null;

    const cleanup = () => {
      if (tempVideo) {
        tempVideo.pause();
        tempVideo.removeAttribute('src');
        tempVideo.load();
      }
      if (tempAudio) {
        tempAudio.pause();
        tempAudio.removeAttribute('src');
        tempAudio.load();
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
    };

    try {
      if (activeImage?.objectUrl && !imageHidden) {
        tempImg = new Image();
        tempImg.src = activeImage.objectUrl;
        await new Promise<void>((res) => {
          const timer = window.setTimeout(() => res(), 2500);
          if (!tempImg) {
            window.clearTimeout(timer);
            res();
            return;
          }
          tempImg.onload = () => {
            window.clearTimeout(timer);
            res();
          };
          tempImg.onerror = () => {
            window.clearTimeout(timer);
            res();
          };
        });
      }

      if (activeVideo?.objectUrl) {
        tempVideo = document.createElement('video');
        tempVideo.src = activeVideo.objectUrl;
        tempVideo.playsInline = true;
        tempVideo.preload = 'auto';
        tempVideo.muted = videoMuted;
        await new Promise<void>((res, rej) => {
          const timer = window.setTimeout(() => res(), 4000);
          tempVideo?.addEventListener(
            'loadeddata',
            () => {
              window.clearTimeout(timer);
              res();
            },
            { once: true }
          );
          tempVideo?.addEventListener(
            'error',
            () => {
              window.clearTimeout(timer);
              rej(new Error('Could not read video for saving.'));
            },
            { once: true }
          );
        });
      }

      if (activeAudio?.objectUrl && !audioMuted) {
        tempAudio = document.createElement('audio');
        tempAudio.src = activeAudio.objectUrl;
        tempAudio.preload = 'auto';
        await new Promise<void>((res) => {
          const timer = window.setTimeout(() => res(), 3000);
          tempAudio?.addEventListener(
            'loadedmetadata',
            () => {
              window.clearTimeout(timer);
              res();
            },
            { once: true }
          );
          tempAudio?.addEventListener(
            'error',
            () => {
              window.clearTimeout(timer);
              res();
            },
            { once: true }
          );
        });
      }

      const canvasStream = canvas.captureStream(30);
      const tracksOut: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      const wantsAudio = Boolean((tempVideo && !videoMuted) || (tempAudio && !audioMuted));
      if (wantsAudio) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          audioCtx = new AudioCtx();
          await audioCtx.resume().catch(() => {});
          const dest = audioCtx.createMediaStreamDestination();
          if (tempVideo && !videoMuted) {
            tempVideo.muted = false;
            buildEqChain(audioCtx, audioCtx.createMediaElementSource(tempVideo), dest, audioMix);
          }
          if (tempAudio && !audioMuted) {
            tempAudio.muted = false;
            buildEqChain(audioCtx, audioCtx.createMediaElementSource(tempAudio), dest, audioMix);
          }
          for (const at of dest.stream.getAudioTracks()) {
            tracksOut.push(at);
          }
        }
      }

      const combinedStream = new MediaStream(tracksOut);
      const mimeType = pickRecorderMime();
      recorder = mimeType
        ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 3_500_000 })
        : new MediaRecorder(combinedStream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const stopPromise = new Promise<Blob>((resolve) => {
        if (!recorder) return;
        recorder.onstop = () => {
          const finalType = recorder?.mimeType || mimeType || 'video/webm';
          resolve(new Blob(chunks, { type: finalType }));
        };
      });

      const drawFrame = (t: number) => {
        const W = canvas.width;
        const H = canvas.height;
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;

        const liveKfs = useKeyframeStore.getState().keyframes;
        const liveShapes = useKeyframeStore.getState().shapes;
        const hasLiveKf = (target: 'video' | 'image' | 'text' | 'subtitle', prop: 'x' | 'y' | 'scale' | 'rotate' | 'opacity') =>
          liveKfs.some((k) => k.target === target && k.prop === prop);
        const evalKf = (target: 'video' | 'image' | 'text' | 'subtitle', prop: 'x' | 'y' | 'scale' | 'rotate' | 'opacity', fb: number) =>
          hasLiveKf(target, prop) ? evaluateKeyframeValue(liveKfs, target, prop, t, fb) : fb;

        const liveColor = useMediaEffectsStore.getState().color;
        const liveFilter = buildColorCssFilter(liveColor);
        const applyCropClip = (cm: typeof tlState.cropMask.video | undefined, x: number, y: number, w: number, h: number) => {
          if (!cm) return;
          const top = Math.max(0, Math.min(45, cm.cropTop)) / 100;
          const bottom = Math.max(0, Math.min(45, cm.cropBottom)) / 100;
          const left = Math.max(0, Math.min(45, cm.cropLeft)) / 100;
          const right = Math.max(0, Math.min(45, cm.cropRight)) / 100;
          const cx0 = x + left * w;
          const cy0 = y + top * h;
          const cw = Math.max(4, w * (1 - left - right));
          const ch = Math.max(4, h * (1 - top - bottom));
          if (cm.maskShape === 'circle') {
            ctx.beginPath();
            ctx.ellipse(cx0 + cw / 2, cy0 + ch / 2, cw / 2, ch / 2, 0, 0, Math.PI * 2);
            ctx.clip();
          } else if (cm.maskShape === 'diamond') {
            ctx.beginPath();
            ctx.moveTo(cx0 + cw / 2, cy0);
            ctx.lineTo(cx0 + cw, cy0 + ch / 2);
            ctx.lineTo(cx0 + cw / 2, cy0 + ch);
            ctx.lineTo(cx0, cy0 + ch / 2);
            ctx.closePath();
            ctx.clip();
          } else if (cm.maskShape === 'rounded') {
            drawRoundedRect(ctx, cx0, cy0, cw, ch, Math.min(cw, ch) * 0.18);
            ctx.clip();
          } else if (cm.maskShape === 'rect' || top > 0 || bottom > 0 || left > 0 || right > 0) {
            ctx.beginPath();
            ctx.rect(cx0, cy0, cw, ch);
            ctx.clip();
          }
        };

        ctx.fillStyle = canvasBg || '#000000';
        ctx.fillRect(0, 0, W, H);

        if (tempVideo && !videoHidden && tempVideo.videoWidth > 0 && tempVideo.videoHeight > 0) {
          const vt = tState.video;
          const vScale =
            (tlState.videoFit === 'cover'
              ? Math.max(W / tempVideo.videoWidth, H / tempVideo.videoHeight)
              : Math.min(W / tempVideo.videoWidth, H / tempVideo.videoHeight)) *
            (evalKf('video', 'scale', vt.scale * 100) / 100);
          const dw = tempVideo.videoWidth * vScale;
          const dh = tempVideo.videoHeight * vScale;
          const cx = W * (0.5 + evalKf('video', 'x', vt.x) / 100);
          const cy = H * (0.5 + evalKf('video', 'y', vt.y) / 100);
          const rot = (evalKf('video', 'rotate', 0) * Math.PI) / 180;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.globalAlpha = (((videoTrack?.opacity ?? 100) * (videoTrack?.fill ?? 100)) / 10000) * (evalKf('video', 'opacity', 100) / 100);
          try {
            ctx.globalCompositeOperation = toCanvasBlend(videoTrack?.blendMode ?? 'normal');
          } catch {
            ctx.globalCompositeOperation = 'source-over';
          }
          applyCropClip(tlState.cropMask?.video, -dw / 2, -dh / 2, dw, dh);
          try { ctx.filter = liveFilter; } catch { /* ignore */ }
          ctx.drawImage(tempVideo, -dw / 2, -dh / 2, dw, dh);
          try { ctx.filter = 'none'; } catch { /* ignore */ }
          ctx.restore();
        }

        if (tempImg && !imageHidden && tempImg.naturalWidth > 0 && tempImg.naturalHeight > 0) {
          const it = tState.image;
          const iScale =
            Math.min(W / tempImg.naturalWidth, H / tempImg.naturalHeight) *
            (evalKf('image', 'scale', it.scale * 100) / 100);
          const dw = tempImg.naturalWidth * iScale;
          const dh = tempImg.naturalHeight * iScale;
          const cx = W * (0.5 + evalKf('image', 'x', it.x) / 100);
          const cy = H * (0.5 + evalKf('image', 'y', it.y) / 100);
          const rot = (evalKf('image', 'rotate', 0) * Math.PI) / 180;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.globalAlpha = (((imageTrack?.opacity ?? 100) * (imageTrack?.fill ?? 100)) / 10000) * (evalKf('image', 'opacity', 100) / 100);
          try {
            ctx.globalCompositeOperation = toCanvasBlend(imageTrack?.blendMode ?? 'normal');
          } catch {
            ctx.globalCompositeOperation = 'source-over';
          }
          applyCropClip(tlState.cropMask?.image, -dw / 2, -dh / 2, dw, dh);
          try { ctx.filter = liveFilter; } catch { /* ignore */ }
          ctx.drawImage(tempImg, -dw / 2, -dh / 2, dw, dh);
          try { ctx.filter = 'none'; } catch { /* ignore */ }
          ctx.restore();
        }

        if (!textHidden) {
          const tt = tState.text;
          const cx = W * (0.5 + evalKf('text', 'x', tt.x) / 100);
          const cy = H * (0.5 + evalKf('text', 'y', tt.y) / 100);
          const rot = (evalKf('text', 'rotate', 0) * Math.PI) / 180;
          const fontSize = Math.round(
            W * (preview.aspectPreset === '9:16' ? 0.088 : 0.072) * (evalKf('text', 'scale', tt.scale * 100) / 100)
          );
          const isLightBg = canvasBg.toLowerCase() === '#ffffff' || canvasBg.toLowerCase() === '#fff';
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = tlState.textColor || (isLightBg ? '#0A0A0D' : '#FFFFFF');
          ctx.shadowColor = isLightBg ? 'transparent' : 'rgba(0,0,0,0.45)';
          ctx.shadowBlur = isLightBg ? 0 : 18;
          ctx.globalAlpha = (preview.opacity / 100) * (preview.fill / 100) * (evalKf('text', 'opacity', 100) / 100);
          try {
            ctx.globalCompositeOperation = toCanvasBlend(preview.blendMode);
          } catch {
            ctx.globalCompositeOperation = 'source-over';
          }
          ctx.fillText(preview.sampleText || 'TITLE TEXT', 0, 0);
          ctx.restore();
        }

        // Render shapes onto export canvas
        const stageScale = W / 360;
        const safeCanvasBlend = (mode?: string): GlobalCompositeOperation => {
          if (!mode || mode === 'normal') return 'source-over';
          if (mode === 'plus-lighter') return 'lighter';
          const allowed = new Set<GlobalCompositeOperation>([
            'source-over', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
            'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference',
            'exclusion', 'hue', 'saturation', 'color', 'luminosity', 'lighter',
          ]);
          return allowed.has(mode as GlobalCompositeOperation) ? (mode as GlobalCompositeOperation) : 'source-over';
        };
        for (const sh of liveShapes) {
          const s = Math.max(16, sh.size) * stageScale;
          const sx = W * (0.5 + sh.x / 100);
          const sy = H * (0.5 + sh.y / 100);
          const rotRad = ((sh.rotate ?? 0) * Math.PI) / 180;
          const cT = Math.max(0, Math.min(45, sh.cropTop ?? 0)) / 100;
          const cB = Math.max(0, Math.min(45, sh.cropBottom ?? 0)) / 100;
          const cL = Math.max(0, Math.min(45, sh.cropLeft ?? 0)) / 100;
          const cR = Math.max(0, Math.min(45, sh.cropRight ?? 0)) / 100;
          const bw =
            sh.kind === 'line' ? s * 1.4 :
            sh.kind === 'arrow' ? s * 1.3 :
            sh.kind === 'circle' ? s :
            sh.kind === 'pill' ? s * 1.4 :
            s * 1.2;
          const bh =
            sh.kind === 'line' ? Math.max(14 * stageScale, 14) :
            sh.kind === 'arrow' ? s * 0.6 :
            sh.kind === 'circle' ? s :
            sh.kind === 'pill' ? s * 0.5 :
            s * 0.72;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, (sh.opacity ?? 90) / 100));
          ctx.globalCompositeOperation = safeCanvasBlend(sh.blendMode);
          ctx.translate(sx, sy);
          if (rotRad !== 0) ctx.rotate(rotRad);
          if (cT > 0 || cB > 0 || cL > 0 || cR > 0) {
            ctx.beginPath();
            ctx.rect(
              -bw / 2 + bw * cL,
              -bh / 2 + bh * cT,
              Math.max(1, bw * (1 - cL - cR)),
              Math.max(1, bh * (1 - cT - cB)),
            );
            ctx.clip();
          }
          ctx.fillStyle = sh.color;
          ctx.strokeStyle = sh.color;
          if (sh.kind === 'line') {
            drawRoundedRect(ctx, -(s * 1.4) / 2, -2 * stageScale, s * 1.4, 4 * stageScale, 999);
            ctx.fill();
          } else if (sh.kind === 'arrow') {
            ctx.lineWidth = Math.max(3, 6 * stageScale);
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            const halfW = (s * 1.3) / 2;
            const head = s * 0.28;
            ctx.beginPath();
            ctx.moveTo(-halfW, 0);
            ctx.lineTo(halfW - head * 0.4, 0);
            ctx.moveTo(halfW - head, -head * 0.75);
            ctx.lineTo(halfW, 0);
            ctx.lineTo(halfW - head, head * 0.75);
            ctx.stroke();
          } else if (sh.kind === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, s / 2, 0, Math.PI * 2);
            ctx.fill();
          } else if (sh.kind === 'pill') {
            const pw = s * 1.4;
            const ph = s * 0.5;
            drawRoundedRect(ctx, -pw / 2, -ph / 2, pw, ph, ph / 2);
            ctx.fill();
          } else {
            const rw = s * 1.2;
            const rh = s * 0.72;
            drawRoundedRect(ctx, -rw / 2, -rh / 2, rw, rh, sh.kind === 'rounded' ? 14 * stageScale : 2 * stageScale);
            ctx.fill();
          }
          ctx.restore();
        }

        if (liveColor.vignette > 0) {
          ctx.save();
          const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.65);
          vg.addColorStop(0, 'rgba(0,0,0,0)');
          vg.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, liveColor.vignette / 100).toFixed(2)})`);
          ctx.fillStyle = vg;
          ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }

        if (!subtitleHidden) {
          const subText =
            tlState.timedSubsEnabled && tlState.subtitleCues.length > 0
              ? tlState.subtitleCues.find((c) => t >= c.start && t <= c.end)?.text ?? ''
              : preview.subtitleText;
          if (subText) {
            const st = tState.subtitle;
            const cx = W * (0.5 + evalKf('subtitle', 'x', st.x) / 100);
            const cy = H * (0.5 + evalKf('subtitle', 'y', st.y) / 100);
            const rot = (evalKf('subtitle', 'rotate', 0) * Math.PI) / 180;
            const fontSize = Math.max(
              16,
              Math.round(
                W * (preview.aspectPreset === '9:16' ? 0.036 : 0.028) * (evalKf('subtitle', 'scale', st.scale * 100) / 100)
              )
            );
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rot);
            ctx.globalAlpha = (((subtitleTrack?.opacity ?? 100) * (subtitleTrack?.fill ?? 100)) / 10000) * (evalKf('subtitle', 'opacity', 100) / 100);
            ctx.font = `600 ${fontSize}px "${captionFont}", system-ui, -apple-system, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const lines = wrapLines(ctx, subText, W * 0.78);
            const lineH = fontSize * 1.32;
            const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), fontSize * 2);
            const padX = fontSize * 0.9;
            const padY = fontSize * 0.55;
            const boxW = Math.min(W * 0.9, maxLineW + padX * 2);
            const boxH = lines.length * lineH + padY * 2;
            drawRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, Math.round(fontSize * 0.65));
            ctx.fillStyle = `rgba(12, 14, 20, ${preview.glassOpacity})`;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = brandLocked ? '#D4AF5A' : 'rgba(255,255,255,0.28)';
            ctx.stroke();
            ctx.fillStyle = tlState.subColor || '#FFFFFF';
            lines.forEach((line, idx) => {
              const y = -((lines.length - 1) * lineH) / 2 + idx * lineH;
              ctx.fillText(line, 0, y);
            });
            ctx.restore();
          }
        }
      };

      recorder.start(250);
      let completedSec = 0;

      for (let i = 0; i < keptSegs.length; i++) {
        if (exportAbortRef.current !== 'none') break;
        const seg = keptSegs[i];
        const segStart = seg.start;
        const segEnd = seg.end;

        if (i > 0 && recorder.state === 'recording') {
          recorder.pause();
        }
        if (tempVideo) await waitSeek(tempVideo, segStart);
        if (tempAudio && (!tempAudio.duration || segStart < tempAudio.duration)) {
          await waitSeek(tempAudio, segStart);
        }
        if (recorder.state === 'paused') {
          recorder.resume();
        }

        if (tempVideo) await tempVideo.play().catch(() => {});
        if (tempAudio && (!tempAudio.duration || segStart < tempAudio.duration)) {
          await tempAudio.play().catch(() => {});
        }

        const segClockStart = performance.now();
        await new Promise<void>((resolve) => {
          const step = () => {
            if (exportAbortRef.current !== 'none') {
              resolve();
              return;
            }
            const t =
              tempVideo && !tempVideo.ended && tempVideo.readyState >= 2
                ? tempVideo.currentTime
                : segStart + (performance.now() - segClockStart) / 1000;

            drawFrame(t);
            const prog = (completedSec + Math.max(0, Math.min(segEnd - segStart, t - segStart))) / totalKept;
            setExportPct(Math.max(1, Math.min(99, Math.round(prog * 100))));

            if (t >= segEnd - 0.03 || (tempVideo && tempVideo.ended)) {
              resolve();
              return;
            }
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });

        tempVideo?.pause();
        tempAudio?.pause();
        completedSec += segEnd - segStart;
      }

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      const blob = await stopPromise;
      cleanup();

if ((exportAbortRef.current as string) === 'cancel') {
        setExportState('idle');
        setExportPct(0);
        return;
      }

      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
      const filename = `hzf-tv-${Date.now()}.${ext}`;
      const url = URL.createObjectURL(blob);
      const sizeMb = `${(blob.size / (1024 * 1024)).toFixed(1)} MB`;

      setExportInfo({ url, filename, sizeMb });
      setExportPct(100);
      setExportState('done');

      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      cleanup();
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
      setExportError(err instanceof Error ? err.message : 'Could not save video.');
      setExportState('error');
    }
  };

  const handleToggleHide = () => {
    if (selectedLayer === 'audio') return;
    toggleTrackFlag(TRACK_ID_MAP[selectedLayer], 'hidden');
  };
  const handleToggleMute = () => {
    if (selectedLayer !== 'video' && selectedLayer !== 'audio') return;
    toggleTrackFlag(TRACK_ID_MAP[selectedLayer], 'muted');
  };
  const handleToggleLock = () => {
    if (selectedLayer === 'subtitle' && brandLocked) {
      showStatus('Unlock the top Brand button to edit subtitles.');
      return;
    }
    toggleTrackFlag(TRACK_ID_MAP[selectedLayer], 'locked');
  };

  const currentIsVisual = isVisualLayer(selectedLayer);
  const currentTransform = currentIsVisual ? effTransform(selectedLayer) : null;
  const currentLocked = isLayerLocked(selectedLayer);
  const currentHidden =
    selectedLayer === 'video'
      ? videoHidden
      : selectedLayer === 'image'
        ? imageHidden
        : selectedLayer === 'text'
          ? textHidden
          : selectedLayer === 'subtitle'
            ? subtitleHidden
            : false;
  const currentMuted = selectedLayer === 'video' ? videoMuted : audioMuted;
  const canDeleteMedia =
    (selectedLayer === 'video' && Boolean(activeVideo)) ||
    (selectedLayer === 'image' && Boolean(activeImage)) ||
    (selectedLayer === 'audio' && Boolean(activeAudio));
  const canDelete = canDeleteMedia || ((selectedLayer === 'text' || selectedLayer === 'subtitle') && !currentHidden);

  const videoT = effTransform('video');
  const imageT = effTransform('image');
  const textT = effTransform('text');
  const subtitleT = effTransform('subtitle');

  // Compute live subtitle entry animation progress (0..1 over first 0.35s of cue)
  const subAnimProgress = (() => {
    if (subAnimation === 'none') return 1;
    const start = activeCue ? activeCue.start : 0;
    const dt = Math.max(0, currentTime - start);
    return Math.min(1, dt / 0.35);
  })();
  const subAnimScale =
    subAnimation === 'pop'
      ? 0.72 + 0.28 * Math.sin(subAnimProgress * (Math.PI / 2) * 1.15)
      : subAnimation === 'zoomIn'
      ? 0.8 + 0.2 * subAnimProgress
      : 1;
  const subAnimOffsetY = subAnimation === 'slideUp' ? (1 - subAnimProgress) * 18 : 0;
  const subAnimOpacity = subAnimation === 'fade' ? subAnimProgress : 1;
  const layerButtons: LayerKey[] = activeAudio
    ? ['video', 'image', 'text', 'subtitle', 'audio']
    : ['video', 'image', 'text', 'subtitle'];
  const badgeInside = selectionBox ? selectionBox.top < 24 : false;

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 p-2">
      {activeAudio?.objectUrl && (
        <audio
          ref={audioRef}
          src={activeAudio.objectUrl}
          preload="auto"
          muted={audioMuted}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (!activeVideo && Number.isFinite(el.duration) && el.duration > 0) {
              setDuration(Math.max(1, el.duration));
            }
            if (Number.isFinite(el.duration) && el.duration > 0) {
              el.currentTime = Math.min(usePlaybackStore.getState().currentTime, el.duration);
            }
          }}
        />
      )}

      {/* Compact iOS Liquid Glass Monitor Toolbar: Custom Ratio Popover + Custom BG Color Popover + Export Popover */}
      <div className="relative flex shrink-0 items-center justify-between gap-2 px-1 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setRatioMenuOpen((v) => !v);
              setBgMenuOpen(false);
              setExportMenuOpen(false);
            }}
            className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold"
            style={{ color: 'var(--hzf-text)' }}
          >
            <span>{preview.aspectPreset === '9:16' ? '9:16 Reel' : preview.aspectPreset === '16:9' ? '16:9 Wide' : preview.aspectPreset === '1:1' ? '1:1 Square' : '4:5 Post'}</span>
            <span className="opacity-60">▾</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setBgMenuOpen((v) => !v);
              setRatioMenuOpen(false);
              setExportMenuOpen(false);
            }}
            title="Canvas Background Color"
            className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1.5 px-2 py-1 text-[10px] font-semibold"
          >
            <span style={{ color: 'var(--hzf-text-muted)' }}>BG</span>
            <span
              className="h-4 w-4 rounded-full border border-white/35"
              style={{ background: canvasBg }}
            />
          </button>
        </div>

        <button
          type="button"
          disabled={exportState === 'running'}
          onClick={() => {
            setExportMenuOpen((v) => !v);
            setRatioMenuOpen(false);
            setBgMenuOpen(false);
          }}
          className="hzf-glass-pill-active inline-flex shrink-0 cursor-pointer items-center gap-1 px-2.5 py-1 text-[11px] font-bold disabled:opacity-50"
        >
          <Download className="h-3 w-3" />
          <span>Save ▾</span>
        </button>

        {ratioMenuOpen && (
          <div
            className="hzf-glass-card absolute top-9 left-1 z-[80] flex w-44 flex-col gap-1 p-2 shadow-2xl"
            style={{ backgroundColor: 'rgba(18, 22, 32, 0.96)' }}
          >
            <div className="mb-0.5 flex items-center justify-between px-1 text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
              <span>Canvas Format</span>
              <button type="button" onClick={() => setRatioMenuOpen(false)} className="cursor-pointer opacity-70">
                <X className="h-3 w-3" />
              </button>
            </div>
            {([
              { id: '9:16' as AspectPreset, label: '9:16 Reel / TikTok' },
              { id: '16:9' as AspectPreset, label: '16:9 YouTube' },
              { id: '1:1' as AspectPreset, label: '1:1 Square' },
              { id: '4:5' as AspectPreset, label: '4:5 Instagram' },
            ]).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  updateLayerPreview({ aspectPreset: item.id }, `Switched canvas to ${item.id}`);
                  setRatioMenuOpen(false);
                }}
                className={`cursor-pointer px-2.5 py-1.5 text-left text-[11px] font-semibold ${preview.aspectPreset === item.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {bgMenuOpen && (
          <div
            className="hzf-glass-card absolute top-9 left-1 z-[80] flex w-60 flex-col gap-2.5 p-3 shadow-2xl"
            style={{ backgroundColor: 'rgba(18, 22, 32, 0.96)' }}
          >
            <div className="flex items-center justify-between text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
              <span>Background Color</span>
              <button type="button" onClick={() => setBgMenuOpen(false)} className="cursor-pointer opacity-70">
                <X className="h-3 w-3" />
              </button>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {['#000000', '#FFFFFF', '#18181B', '#0A84FF', '#FF375F', '#FFD60A', '#30D158', '#BF5AF2', '#FF9F0A', '#64D2FF', '#1E293B', '#F8FAFC'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => pickBg(c)}
                  className={`h-6 w-full cursor-pointer rounded-full border ${canvasBg.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-[#0A84FF] ring-offset-1 ring-offset-black' : ''}`}
                  style={{ background: c, borderColor: 'rgba(255,255,255,0.28)' }}
                />
              ))}
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
                <span>Hue</span>
                <span className="font-mono uppercase">{canvasBg}</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={bgHue}
                onChange={(e) => {
                  const h = Number(e.target.value);
                  setBgHue(h);
                  pickBg(hslToHex(h, 85, Math.max(8, Math.min(92, bgLight || 50))));
                }}
                className="w-full"
                style={{ background: 'linear-gradient(90deg,#ff3b30,#ff9500,#ffcc00,#34c759,#00c7be,#007aff,#af52de,#ff2d55,#ff3b30)' }}
              />
              <div className="flex justify-between text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
                <span>Shade / Tint</span>
                <span>{bgLight}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={bgLight}
                onChange={(e) => {
                  const l = Number(e.target.value);
                  setBgLight(l);
                  pickBg(hslToHex(bgHue, 85, l));
                }}
                className="w-full"
                style={{ background: `linear-gradient(90deg, #000000, ${hslToHex(bgHue, 85, 50)}, #ffffff)` }}
              />
            </div>
          </div>
        )}

        {exportMenuOpen && (
          <div
            className="hzf-glass-card absolute top-9 right-1 z-[80] flex w-48 flex-col gap-2 p-2.5 shadow-2xl"
            style={{ backgroundColor: 'rgba(18, 22, 32, 0.96)' }}
          >
            <div className="flex items-center justify-between text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
              <span>Export Settings</span>
              <button type="button" onClick={() => setExportMenuOpen(false)} className="cursor-pointer opacity-70 hover:opacity-100">
                <X className="h-3 w-3" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(['720p', '1080p'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setExportRes(r)}
                  className={`cursor-pointer py-1 text-[10px] font-semibold ${exportRes === r ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="text-[9px]" style={{ color: 'var(--hzf-text-muted)' }}>
              {preview.aspectPreset} · {exportRes === '1080p' ? 'Full HD' : 'Fast HD'} · Auto WebM/MP4
            </div>
            <button
              type="button"
              onClick={() => {
                setExportMenuOpen(false);
                void handleExportVideo();
              }}
              className="hzf-glass-pill-active w-full cursor-pointer py-1.5 text-[11px] font-bold"
            >
              Export Video
            </button>
          </div>
        )}
      </div>

      {/* Export Progress / Result Banner */}
      {exportState !== 'idle' && (
        <div
          className="flex shrink-0 flex-col gap-1.5 rounded-[var(--hzf-radius-sm)] border px-2.5 py-2 text-[11px]"
          style={{
            borderColor: exportState === 'error' ? '#EF4444' : 'var(--hzf-accent)',
            backgroundColor: 'var(--hzf-surface-alt)',
          }}
        >
          {exportState === 'running' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Saving video... {exportPct}% (keep screen on)</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      exportAbortRef.current = 'finish';
                    }}
                    className="rounded border px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--hzf-accent)', color: 'var(--hzf-accent)' }}
                  >
                    Stop & Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportAbortRef.current = 'cancel';
                    }}
                    className="rounded border px-1.5 py-0.5 text-[10px] cursor-pointer"
                    style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                <div
                  className="h-full transition-all"
                  style={{ width: `${exportPct}%`, backgroundColor: 'var(--hzf-accent)' }}
                />
              </div>
            </>
          )}
          {exportState === 'done' && exportInfo && (
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">Ready! ({exportInfo.sizeMb})</span>
              <div className="flex items-center gap-1.5">
                <a
                  href={exportInfo.url}
                  download={exportInfo.filename}
                  className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[10px] font-bold"
                  style={{ backgroundColor: 'var(--hzf-accent)', color: '#FFFFFF' }}
                >
                  <Download className="h-3 w-3" /> Download Again
                </a>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(exportInfo.url);
                    setExportInfo(null);
                    setExportState('idle');
                  }}
                  className="rounded p-1 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
          {exportState === 'error' && (
            <div className="flex items-center justify-between gap-2 text-red-400">
              <span>{exportError}</span>
              <button
                type="button"
                onClick={() => setExportState('idle')}
                className="rounded p-1 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}


      {/* True-Ratio Stage */}
      <div
        ref={stageOuterRef}
        className="flex min-h-[200px] w-full flex-1 items-center justify-center overflow-hidden"
      >
        <div
          ref={stageRef}
          onContextMenu={(e) => e.preventDefault()}
          className="relative flex items-center justify-center overflow-hidden rounded-[var(--hzf-radius)] border select-none"
          style={{
            width: stageSize ? `${stageSize.w}px` : 'auto',
            height: stageSize ? `${stageSize.h}px` : '100%',
            maxWidth: '100%',
            maxHeight: '100%',
            aspectRatio: String(ASPECT_RATIOS[preview.aspectPreset]),
            isolation: 'isolate',
            overscrollBehavior: 'contain',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
            borderColor: 'var(--hzf-border)',
            background: canvasBg,
          }}
        >
          {activeVideo?.objectUrl && (
            <video
              ref={videoRef}
              src={activeVideo.objectUrl}
              playsInline
              preload="auto"
              muted={videoMuted}
              draggable={false}
              onError={() => setVideoError(true)}
              onLoadedMetadata={(e) => {
                const el = e.currentTarget;
                if (Number.isFinite(el.duration) && el.duration > 0) {
                  setDuration(Math.max(1, el.duration));
                  el.currentTime = Math.min(usePlaybackStore.getState().currentTime, el.duration);
                }
                measureSelectionBox();
              }}
              onCanPlay={measureSelectionBox}
              onEnded={(e) => {
                const segs = useTimelineStore.getState().segments;
                const restart = getKeptSegments(duration, segs)[0]?.start ?? 0;
                const el = e.currentTarget;
                el.currentTime = restart;
                setTime(restart);
                el.play().catch(() => {});
                if (audioRef.current) {
                  audioRef.current.currentTime = Math.min(restart, audioRef.current.duration || restart);
                  audioRef.current.play().catch(() => {});
                }
              }}
              className={`pointer-events-none absolute h-full w-full select-none ${
                videoFit === 'cover' ? 'object-cover' : 'object-contain'
              }`}
              style={{
                                zIndex: getLayerZ('video'),
                left: `${50 + videoT.x + trShiftX}%`,
                top: `${50 + videoT.y}%`,
                transform: `translate(-50%, -50%) scale(${videoT.scale * trScale}) rotate(${videoT.rotate}deg)`,
                filter: activeVideoFilterCss,
                mixBlendMode: videoTrack?.blendMode ?? 'normal',
                opacity: videoHidden ? 0 : (((videoTrack?.opacity ?? 100) * (videoTrack?.fill ?? 100)) / 10000) * videoT.opacity * trOpacity,
                clipPath: buildClipPath({
                  maskShape: cropMask?.video?.maskShape ?? 'none',
                  cropTop: evaluateKeyframeValue(keyframes, 'video', 'cropTop', currentTime, cropMask?.video?.cropTop ?? 0),
                  cropBottom: evaluateKeyframeValue(keyframes, 'video', 'cropBottom', currentTime, cropMask?.video?.cropBottom ?? 0),
                  cropLeft: evaluateKeyframeValue(keyframes, 'video', 'cropLeft', currentTime, cropMask?.video?.cropLeft ?? 0),
                  cropRight: evaluateKeyframeValue(keyframes, 'video', 'cropRight', currentTime, cropMask?.video?.cropRight ?? 0),
                }),
              }}
            />
          )}
          {activeImage?.objectUrl && !imageHidden && (
            <img
              ref={imageRef}
              src={activeImage.objectUrl}
              alt={activeImage.name}
              draggable={false}
              onLoad={measureSelectionBox}
              className="pointer-events-none absolute h-auto max-h-full w-auto max-w-full select-none object-contain"
              style={{
                zIndex: getLayerZ('image'),
                left: `${50 + imageT.x}%`,
                top: `${50 + imageT.y}%`,
                transform: `translate(-50%, -50%) scale(${imageT.scale}) rotate(${imageT.rotate}deg)`,
                filter: colorFilterCss,
                mixBlendMode: imageTrack?.blendMode ?? 'normal',
                opacity: (((imageTrack?.opacity ?? 100) * (imageTrack?.fill ?? 100)) / 10000) * imageT.opacity,
                clipPath: buildClipPath({
                  maskShape: cropMask?.image?.maskShape ?? 'none',
                  cropTop: evaluateKeyframeValue(keyframes, 'image', 'cropTop', currentTime, cropMask?.image?.cropTop ?? 0),
                  cropBottom: evaluateKeyframeValue(keyframes, 'image', 'cropBottom', currentTime, cropMask?.image?.cropBottom ?? 0),
                  cropLeft: evaluateKeyframeValue(keyframes, 'image', 'cropLeft', currentTime, cropMask?.image?.cropLeft ?? 0),
                  cropRight: evaluateKeyframeValue(keyframes, 'image', 'cropRight', currentTime, cropMask?.image?.cropRight ?? 0),
                }),
                            WebkitTouchCallout: 'none',
              }}
            />
          )}

          {!textHidden && (
            <div
              ref={textRef}
              className="pointer-events-none absolute w-max max-w-[92%] select-none px-1.5 py-0.5 text-center font-black tracking-tight"
              style={{
                zIndex: getLayerZ('text'),
                left: `${50 + textT.x}%`,
                top: `${50 + textT.y}%`,
                transform: `translate(-50%, -50%) scale(${textT.scale}) rotate(${textT.rotate}deg)`,
                fontSize:
                  preview.aspectPreset === '9:16'
                    ? 'clamp(1.2rem, 4.5vw, 1.9rem)'
                    : 'clamp(1.6rem, 5vw, 3rem)',
                fontFamily: `"${captionFont}", system-ui, sans-serif`,
                mixBlendMode: preview.blendMode,
                opacity: (preview.opacity / 100) * (preview.fill / 100) * textT.opacity,
                color: textColor || '#FFFFFF',
                textShadow: canvasBg.toLowerCase() === '#ffffff' || canvasBg.toLowerCase() === '#fff' ? 'none' : '0 2px 16px rgba(0,0,0,0.55)',
              }}
            >
              {preview.sampleText || 'TITLE TEXT'}
            </div>
          )}

          {/* Additional Custom Text Layers (tap/drag/right-click selectable) */}
          {!textHidden && textLayers.filter((tl) => !tl.hidden).map((tl) => (
            <div
              key={tl.id}
              onClick={(e) => {
                e.stopPropagation();
                pickLayer('text');
                useTimelineStore.getState().selectTextLayer(tl.id);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                pickLayer('text');
                useTimelineStore.getState().selectTextLayer(tl.id);
                setStageMenuPos({ x: e.clientX, y: e.clientY });
              }}
              className="pointer-events-auto absolute w-max max-w-[90%] cursor-move select-none px-1.5 py-0.5 text-center font-bold tracking-tight"
              style={{
                zIndex: getLayerZ('text') + 2,
                left: `${50 + tl.x}%`,
                top: `${50 + tl.y}%`,
                transform: `translate(-50%, -50%) scale(${tl.sizePct / 100})`,
                fontSize: preview.aspectPreset === '9:16' ? 'clamp(1rem, 3.8vw, 1.6rem)' : 'clamp(1.2rem, 3.8vw, 2.2rem)',
                fontFamily: `"${tl.font || captionFont}", system-ui, sans-serif`,
                color: tl.color || '#FFFFFF',
                opacity: Math.max(0, Math.min(1, tl.opacity / 100)),
                textShadow: canvasBg.toLowerCase() === '#ffffff' || canvasBg.toLowerCase() === '#fff' ? 'none' : '0 2px 12px rgba(0,0,0,0.5)',
              }}
            >
              {tl.text}
            </div>
          ))}

          {!subtitleHidden && shownSubtitle && (
            <div
              ref={subtitleRef}
              className={`pointer-events-none absolute w-max max-w-[88%] select-none text-center text-[11px] font-semibold sm:text-sm ${preview.glassOpacity > 0 ? "rounded-xl border px-3 py-1.5 shadow-lg" : "px-1 py-0.5"}`}
              style={{
                zIndex: getLayerZ('subtitle'),
                left: `${50 + subtitleT.x}%`,
                top: `${50 + subtitleT.y}%`,
                transform: `translate(-50%, -50%) translateY(${subAnimOffsetY}px) scale(${subtitleT.scale * subAnimScale}) rotate(${subtitleT.rotate}deg)`,
                color: subColor || '#FFFFFF',
                borderColor: brandLocked ? 'var(--hzf-accent)' : preview.glassOpacity <= 0 ? 'transparent' : 'rgba(255,255,255,0.22)',
                boxShadow: preview.glassOpacity <= 0 ? 'none' : undefined,
                backgroundColor: `rgba(12, 14, 20, ${preview.glassOpacity})`,
                backdropFilter: preview.glassBlurPx > 0 ? `blur(${preview.glassBlurPx}px)` : undefined,
                WebkitBackdropFilter: preview.glassBlurPx > 0 ? `blur(${preview.glassBlurPx}px)` : undefined,
                fontFamily: `"${captionFont}", system-ui, sans-serif`,
                mixBlendMode: subtitleTrack?.blendMode ?? 'normal',
                opacity: (((subtitleTrack?.opacity ?? 100) * (subtitleTrack?.fill ?? 100)) / 10000) * subtitleT.opacity * subAnimOpacity,
                textShadow: preview.glassOpacity <= 0.1 ? '0 2px 10px rgba(0,0,0,0.75)' : 'none',
              }}
            >
              {shownSubtitle}
              {brandLocked && (
                <span
                  className="ml-1.5 rounded px-1 py-0.5 text-[8px] font-bold"
                  style={{ backgroundColor: 'var(--hzf-accent)', color: 'var(--hzf-accent-ink, #FFFFFF)' }}
                >
                  LOCKED
                </span>
              )}
            </div>
          )}

          {shapes.map((sh) => {
            const s = Math.max(16, sh.size);
            const rot = sh.rotate ?? 0;
            const cT = Math.max(0, Math.min(45, sh.cropTop ?? 0));
            const cR = Math.max(0, Math.min(45, sh.cropRight ?? 0));
            const cB = Math.max(0, Math.min(45, sh.cropBottom ?? 0));
            const cL = Math.max(0, Math.min(45, sh.cropLeft ?? 0));
            const hasCrop = cT > 0 || cR > 0 || cB > 0 || cL > 0;
            const isSel = selectedShapeId === sh.id;
            const base: React.CSSProperties = {
              position: 'absolute',
              left: `${50 + sh.x}%`,
              top: `${50 + sh.y}%`,
              transform: `translate(-50%, -50%) rotate(${rot}deg)`,
              opacity: (sh.opacity ?? 90) / 100,
              mixBlendMode: (sh.blendMode || 'normal') as React.CSSProperties['mixBlendMode'],
              clipPath: hasCrop ? `inset(${cT}% ${cR}% ${cB}% ${cL}%)` : undefined,
              pointerEvents: 'auto',
              touchAction: 'none',
              cursor: 'move',
              zIndex: isSel ? 49 : getLayerZ('shapes'),
              outline: isSel ? '2px solid var(--hzf-accent)' : 'none',
              outlineOffset: '3px',
            };
            const onPointerDown = (e: React.PointerEvent<HTMLElement>) => {
              e.stopPropagation();
              setSelectedShapeId(sh.id);
              e.currentTarget.setPointerCapture(e.pointerId);
              shapeDragRef.current = { id: sh.id, startX: e.clientX, startY: e.clientY, origX: sh.x, origY: sh.y };
            };
            const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
              const d = shapeDragRef.current;
              if (!d || d.id !== sh.id || !stageRef.current) return;
              e.stopPropagation();
              const rect = stageRef.current.getBoundingClientRect();
              const dx = ((e.clientX - d.startX) / Math.max(1, rect.width)) * 100;
              const dy = ((e.clientY - d.startY) / Math.max(1, rect.height)) * 100;
              updateShape(sh.id, {
                x: Math.round(Math.max(-50, Math.min(50, d.origX + dx)) * 10) / 10,
                y: Math.round(Math.max(-50, Math.min(50, d.origY + dy)) * 10) / 10,
              });
            };
            const onPointerUp = (e: React.PointerEvent<HTMLElement>) => {
              if (shapeDragRef.current?.id === sh.id) {
                e.stopPropagation();
                shapeDragRef.current = null;
              }
            };
            const handlers = { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp };
            if (sh.kind === 'line') {
              return <div key={sh.id} {...handlers} style={{ ...base, width: `${s * 1.4}px`, height: '14px', display: 'flex', alignItems: 'center' }}><div style={{ width: '100%', height: '4px', borderRadius: '999px', backgroundColor: sh.color }} /></div>;
            }
            if (sh.kind === 'arrow') {
              return (
                <div key={sh.id} {...handlers} style={{ ...base, width: `${s * 1.3}px`, height: `${s * 0.6}px` }}>
                  <svg width="100%" height="100%" viewBox="0 0 130 60" className="pointer-events-none">
                    <line x1="6" y1="30" x2="108" y2="30" stroke={sh.color} strokeWidth="8" strokeLinecap="round" />
                    <polyline points="86,10 116,30 86,50" fill="none" stroke={sh.color} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              );
            }
            if (sh.kind === 'circle') {
              return <div key={sh.id} {...handlers} style={{ ...base, width: `${s}px`, height: `${s}px`, borderRadius: '9999px', backgroundColor: sh.color }} />;
            }
            if (sh.kind === 'pill') {
              return <div key={sh.id} {...handlers} style={{ ...base, width: `${s * 1.4}px`, height: `${s * 0.5}px`, borderRadius: '9999px', backgroundColor: sh.color }} />;
            }
            return <div key={sh.id} {...handlers} style={{ ...base, width: `${s * 1.2}px`, height: `${s * 0.72}px`, borderRadius: sh.kind === 'rounded' ? '14px' : '2px', backgroundColor: sh.color }} />;
          })}
            {activeAudio && (
            <div
              className="pointer-events-none absolute top-2 left-2 z-40 inline-flex max-w-[80%] items-center gap-1 rounded-full border border-white/25 bg-black/60 px-2 py-0.5 text-[9px] text-white backdrop-blur-md"
              style={{ opacity: audioMuted ? 0.5 : 1 }}
            >
              <Music className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{activeAudio.name}</span>
              {audioMuted && <span className="shrink-0 font-bold text-red-400">MUTE</span>}
            </div>
          )}

          {colorGrade.vignette > 0 && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                zIndex: Math.max(getLayerZ('video'), getLayerZ('image')) + 1,
                background: `radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,${Math.min(0.65, colorGrade.vignette / 100).toFixed(2)}) 100%)`,
              }}
            />
          )}

          {preview.showSafeZone && (
            <div className="pointer-events-none absolute inset-3 z-40 rounded border border-dashed border-white/20" />
          )}

          {videoError && (
            <div className="pointer-events-none absolute inset-x-3 top-9 z-40 rounded-lg border border-red-400/50 bg-black/85 px-2.5 py-1.5 text-center text-[10px] text-red-200">
              Could not play this video format on Chrome. Try an MP4 (H.264) clip.
            </div>
          )}

          <div
            ref={touchPadRef}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setStageMenuPos({
                x: Math.max(12, Math.min(window.innerWidth - 200, e.clientX - 60)),
                y: Math.max(12, Math.min(window.innerHeight - 260, e.clientY - 12)),
              });
            }}
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (!t || e.touches.length > 1) return;
              if (stageLongPressRef.current) window.clearTimeout(stageLongPressRef.current);
              const cx = t.clientX;
              const cy = t.clientY;
              stageLongPressRef.current = window.setTimeout(() => {
                setStageMenuPos({
                  x: Math.max(12, Math.min(window.innerWidth - 200, cx - 60)),
                  y: Math.max(12, Math.min(window.innerHeight - 260, cy - 12)),
                });
                stageLongPressRef.current = null;
              }, 550);
            }}
            onTouchMove={() => {
              if (stageLongPressRef.current) {
                window.clearTimeout(stageLongPressRef.current);
                stageLongPressRef.current = null;
              }
            }}
            onTouchEnd={() => {
              if (stageLongPressRef.current) {
                window.clearTimeout(stageLongPressRef.current);
                stageLongPressRef.current = null;
              }
            }}
            onClick={() => {
              if (selectedShapeId) setSelectedShapeId(null);
              const now = Date.now();
              if (selectedLayer === 'text' || selectedLayer === 'subtitle') {
                if (lastTapRef.current.layer === selectedLayer && now - lastTapRef.current.time < 340) {
                  setEditingTextLayer(selectedLayer);
                  lastTapRef.current = { time: 0, layer: null };
                  return;
                }
                lastTapRef.current = { time: now, layer: selectedLayer };
              }
            }}
            className="absolute inset-0 z-[45] cursor-move"
            style={{
              touchAction: 'none',
              userSelect: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
            }}
          />

          {selectedShapeId && (() => {
            const sh = shapes.find((item) => item.id === selectedShapeId);
            if (!sh) return null;
            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-2 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/25 bg-black/85 px-2 py-1 text-[10px] text-white shadow-lg backdrop-blur-md"
              >
                <span className="px-1 font-semibold uppercase">{sh.kind}</span>
                <button
                  type="button"
                  onClick={() => updateShape(sh.id, { size: Math.max(24, sh.size - 16) })}
                  className="rounded-full bg-white/15 p-1 hover:bg-white/25"
                  title="Smaller"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => updateShape(sh.id, { size: Math.min(260, sh.size + 16) })}
                  className="rounded-full bg-white/15 p-1 hover:bg-white/25"
                  title="Larger"
                >
                  <Plus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    removeShape(sh.id);
                    setSelectedShapeId(null);
                  }}
                  className="rounded-full bg-red-500/80 p-1 text-white hover:bg-red-500"
                  title="Delete shape"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedShapeId(null)}
                  className="rounded-full bg-white/15 p-1 hover:bg-white/25"
                  title="Done"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })()}

          {editingTextLayer && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-2 bottom-2 z-[65] flex items-center gap-1.5 rounded-xl border p-1.5 shadow-xl backdrop-blur-md"
              style={{
                borderColor: 'var(--hzf-accent)',
                backgroundColor: 'rgba(12, 14, 20, 0.92)',
              }}
            >
              <input
                type="text"
                autoFocus
                value={
                  editingTextLayer === 'text'
                    ? preview.sampleText
                    : activeCue
                      ? activeCue.text
                      : preview.subtitleText
                }
                placeholder={editingTextLayer === 'text' ? 'Type title...' : 'Type subtitle...'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (editingTextLayer === 'text') {
                    updateLayerPreview({ sampleText: val }, 'Edited title text');
                  } else if (activeCue) {
                    updateSubtitleCue(activeCue.id, { text: val });
                  } else {
                    updateLayerPreview({ subtitleText: val }, 'Edited subtitle');
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') setEditingTextLayer(null);
                }}
                className="min-w-0 flex-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs text-white outline-none focus:border-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (editingTextLayer === 'text') {
                    updateLayerPreview({ sampleText: '' }, 'Cleared title text');
                  } else if (activeCue) {
                    updateSubtitleCue(activeCue.id, { text: '' });
                  } else {
                    updateLayerPreview({ subtitleText: '' }, 'Cleared subtitle');
                  }
                }}
                className="rounded-lg bg-white/15 px-2 py-1.5 text-[10px] font-semibold text-white"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setEditingTextLayer(null)}
                className="rounded-lg px-2.5 py-1.5 text-[10px] font-bold"
                style={{ backgroundColor: 'var(--hzf-accent)', color: 'var(--hzf-accent-ink, #FFFFFF)' }}
              >
                Done
              </button>
            </div>
          )}

          {snapX && (
            <div
              className="pointer-events-none absolute top-0 bottom-0 left-1/2 z-50 w-[2px] -translate-x-1/2"
              style={{ backgroundColor: 'var(--hzf-accent)', boxShadow: '0 0 8px rgba(0,0,0,0.9)' }}
            />
          )}
          {snapY && (
            <div
              className="pointer-events-none absolute right-0 left-0 top-1/2 z-50 h-[2px] -translate-y-1/2"
              style={{ backgroundColor: 'var(--hzf-accent)', boxShadow: '0 0 8px rgba(0,0,0,0.9)' }}
            />
          )}

          {currentIsVisual && selectionBox && currentTransform && (
            <div
              className="pointer-events-none absolute z-50 rounded-[4px]"
              style={{
                left: selectionBox.left,
                top: selectionBox.top,
                width: selectionBox.width,
                height: selectionBox.height,
                border: currentLocked ? '2px dashed var(--hzf-accent)' : '2px solid var(--hzf-accent)',
                boxShadow: isInteracting
                  ? '0 0 0 1px #FFFFFF, 0 0 0 2.5px rgba(0,0,0,0.9), 0 0 18px color-mix(in srgb, var(--hzf-accent) 60%, transparent)'
                  : '0 0 0 1px #FFFFFF, 0 0 0 2.5px rgba(0,0,0,0.85)',
                backgroundColor: isInteracting
                  ? 'color-mix(in srgb, var(--hzf-accent) 10%, transparent)'
                  : 'transparent',
              }}
            >
              <div
                className="absolute left-0 inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-black/75 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white shadow-md backdrop-blur-md"
                style={{
                  top: badgeInside ? 4 : -26,
maxWidth: Math.max(84, selectionBox.width - 34),
overflow: 'hidden',
textOverflow: 'ellipsis',
                }}
              >
                {currentLocked && <Lock className="h-2.5 w-2.5" />}
                <span>{LAYER_LABELS[selectedLayer]}</span>
                <span className="opacity-50">•</span>
                <span className="tabular-nums">
                  {currentLocked ? 'LOCKED' : `${Math.round(currentTransform.scale * 100)}%`}
                </span>
              </div>

              {!currentLocked && (
                <>
                  {/* 4 Corner Resize Handles */}
                  <span className="absolute -top-1.5 -left-1.5 h-3 w-3 rounded-full border border-black/30 bg-white shadow-md" />
                  <span className="absolute -top-1.5 -right-1.5 h-3 w-3 rounded-full border border-black/30 bg-white shadow-md" />
                  <span className="absolute -bottom-1.5 -left-1.5 h-3 w-3 rounded-full border border-black/30 bg-white shadow-md" />
                  <span className="absolute -right-1.5 -bottom-1.5 h-3 w-3 rounded-full border border-black/30 bg-white shadow-md" />

                  {/* Interactive Rotate Handle */}
                  <button
                    type="button"
                    title="Drag to rotate"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const stage = stageRef.current;
                      if (!stage) return;
                      const sr = stage.getBoundingClientRect();
                      const centerX = sr.left + selectionBox.left + selectionBox.width / 2;
                      const centerY = sr.top + selectionBox.top + selectionBox.height / 2;
                      const startAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI);
                      rotateDragRef.current = {
                        centerX,
                        centerY,
                        startAngle,
                        origRotate: currentTransform.rotate,
                      };
                    }}
                    onPointerMove={(e) => {
                      const d = rotateDragRef.current;
                      if (!d) return;
                      e.stopPropagation();
                      const ang = Math.atan2(e.clientY - d.centerY, e.clientX - d.centerX) * (180 / Math.PI);
                      let next = Math.round(d.origRotate + (ang - d.startAngle));
                      if (Math.abs(next) < 3) next = 0;
                      applyTransformGesture(selectedLayer, { rotate: next });
                    }}
                    onPointerUp={(e) => {
                      if (rotateDragRef.current) {
                        e.stopPropagation();
                        rotateDragRef.current = null;
                      }
                    }}
                    onPointerCancel={() => { rotateDragRef.current = null; }}
                    className={`pointer-events-auto absolute flex h-6 w-6 cursor-grab touch-none items-center justify-center rounded-full border border-white/80 bg-[#0A84FF] text-white shadow-lg active:cursor-grabbing ${selectionBox.width < 150 ? "-top-7 right-0" : "-top-10 left-1/2 -translate-x-1/2"}`}
                    >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>

                  {/* Quick Crop + Reset + Delete pill on selection box */}
                  <div className="pointer-events-auto absolute -bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-white/25 bg-black/85 px-1.5 py-0.5 text-[9px] text-white shadow-lg backdrop-blur-md">
                    {(selectedLayer === 'video' || selectedLayer === 'image') && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCropMode((v) => !v);
                        }}
                        className={`inline-flex cursor-pointer items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold ${cropMode ? 'bg-[#0A84FF] text-white' : 'hover:bg-white/15'}`}
                      >
                        <Crop className="h-2.5 w-2.5" /> Crop
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        applyTransformGesture(selectedLayer, { rotate: (currentTransform.rotate + 90) % 360 });
                      }}
                      className="inline-flex cursor-pointer items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold hover:bg-white/15"
                      title="Rotate 90°"
                    >
                      <RotateCw className="h-2.5 w-2.5" /> {Math.round(currentTransform.rotate)}°
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        resetLayer(selectedLayer);
                      }}
                      className="cursor-pointer rounded-full p-0.5 hover:bg-white/15"
                      title="Center & reset"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                    </button>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSelected();
                        }}
                        className="cursor-pointer rounded-full p-0.5 text-red-400 hover:bg-red-500/25"
                        title="Delete layer"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Inline Crop Slider Bar when Crop Mode is toggled */}
          {cropMode && (selectedLayer === 'video' || selectedLayer === 'image') && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-2 bottom-2 z-[75] flex flex-col gap-1.5 rounded-xl border border-[#0A84FF]/60 bg-black/90 p-2 text-[9px] text-white shadow-2xl backdrop-blur-md"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase text-[#A6D1FF]">Crop {LAYER_LABELS[selectedLayer]}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => useTimelineStore.getState().resetCropMask(selectedLayer)}
                    className="cursor-pointer rounded bg-white/15 px-1.5 py-0.5 font-semibold"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setCropMode(false)}
                    className="cursor-pointer rounded bg-[#0A84FF] px-2 py-0.5 font-bold"
                  >
                    Done
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['cropTop', 'cropBottom', 'cropLeft', 'cropRight'] as const).map((k) => {
                  const val = cropMask?.[selectedLayer]?.[k] ?? 0;
                  return (
                    <label key={k} className="flex items-center gap-1">
                      <span className="w-8 capitalize opacity-75">{k.replace('crop', '')}</span>
                      <input
                        type="range"
                        min={0}
                        max={40}
                        value={val}
                        onChange={(e) => useTimelineStore.getState().updateCropMask(selectedLayer, { [k]: Number(e.target.value) })}
                        className="min-w-0 flex-1 accent-[#0A84FF]"
                      />
                      <span className="w-6 text-right tabular-nums">{val}%</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stage Long-Press / Right-Click Context Menu */}
          {stageMenuPos && (
            <div
              className="fixed inset-0 z-[210]"
              onClick={() => setStageMenuPos(null)}
              onContextMenu={(e) => { e.preventDefault(); setStageMenuPos(null); }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="hzf-glass-card fixed flex w-48 flex-col gap-1 p-2 shadow-2xl"
                style={{
                  left: stageMenuPos.x,
                  top: stageMenuPos.y,
                  backgroundColor: 'rgba(18, 22, 32, 0.98)',
                }}
              >
                <div className="flex items-center justify-between px-1 pb-0.5 text-[10px] font-bold" style={{ color: '#A6D1FF' }}>
                  <span>{LAYER_LABELS[selectedLayer]}</span>
                  <button type="button" onClick={() => setStageMenuPos(null)} className="cursor-pointer opacity-70"><X className="h-3 w-3" /></button>
                </div>
                {currentIsVisual && currentTransform && (
                  <>
                    <button
                      type="button"
                      onClick={() => { applyTransformGesture(selectedLayer, { rotate: (currentTransform.rotate + 90) % 360 }); setStageMenuPos(null); }}
                      className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
                    >
                      <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
                    </button>
                    <button
                      type="button"
                      onClick={() => { resetLayer(selectedLayer); setStageMenuPos(null); }}
                      className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Center & Reset
                    </button>
                  </>
                )}
                {(selectedLayer === 'video' || selectedLayer === 'image') && (
                  <button
                    type="button"
                    onClick={() => { setCropMode(true); setStageMenuPos(null); }}
                    className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
                  >
                    <Crop className="h-3.5 w-3.5" /> Crop / Mask
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { handleToggleHide(); setStageMenuPos(null); }}
                  className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
                >
                  {currentHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {currentHidden ? 'Show Layer' : 'Hide Layer'}
                </button>
                <button
                  type="button"
                  onClick={() => { handleToggleLock(); setStageMenuPos(null); }}
                  className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
                >
                  {currentLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  {currentLocked ? 'Unlock Layer' : 'Lock Layer'}
                </button>
                <button
                  type="button"
                  disabled={!canDelete}
                  onClick={() => { handleDeleteSelected(); setStageMenuPos(null); }}
                  className="flex cursor-pointer items-center gap-2 rounded-full bg-red-500/80 px-2.5 py-1.5 text-left text-[11px] font-bold text-white disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Layer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {statusMsg && (
        <div
          className="shrink-0 rounded-[var(--hzf-radius-sm)] border px-2 py-1 text-center text-[10px] font-medium"
          style={{
            borderColor: 'var(--hzf-accent)',
            backgroundColor: 'color-mix(in srgb, var(--hzf-accent) 14%, var(--hzf-surface))',
          }}
        >
          {statusMsg}
        </div>
      )}

      {/* Layer Selector + Actions + Size (Desktop only — mobile uses timeline track Eye/Lock buttons) */}
      <div
        className="hidden shrink-0 flex-col gap-1.5 rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 text-[11px] md:flex"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center gap-1 overflow-x-auto">
          {layerButtons.map((layer) => {
            const empty = (layer === 'video' && !activeVideo) || (layer === 'image' && !activeImage);
            const active = selectedLayer === layer;
            const locked = isLayerLocked(layer);
            const hidden =
              (layer === 'video' && videoHidden) ||
              (layer === 'image' && imageHidden) ||
              (layer === 'text' && textHidden) ||
              (layer === 'subtitle' && subtitleHidden);
            return (
              <button
                key={layer}
                type="button"
                disabled={empty}
                onClick={() => pickLayer(layer)}
                className="inline-flex shrink-0 items-center gap-1 rounded px-2.5 py-1 font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
                style={{
                  backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                  color: active ? '#0A0A0C' : 'var(--hzf-text)',
                  border: `1.5px solid ${active ? 'var(--hzf-accent)' : 'var(--hzf-border)'}`,
                  opacity: hidden && !active ? 0.55 : undefined,
                }}
              >
                {locked && <Lock className="h-2.5 w-2.5" />}
                {hidden && <EyeOff className="h-2.5 w-2.5" />}
                <span>{LAYER_LABELS[layer]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {selectedLayer !== 'audio' && (
            <button
              type="button"
              onClick={handleToggleHide}
              className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium cursor-pointer"
              style={{
                borderColor: currentHidden ? '#F59E0B' : 'var(--hzf-border)',
                color: currentHidden ? '#F59E0B' : 'var(--hzf-text)',
                backgroundColor: 'var(--hzf-bg)',
              }}
            >
              {currentHidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              {currentHidden ? 'Show' : 'Hide'}
            </button>
          )}
          {selectedLayer === 'video' && (
            <button
              type="button"
              onClick={() => setVideoFit(videoFit === 'contain' ? 'cover' : 'contain')}
              className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium cursor-pointer"
              style={{
                borderColor: videoFit === 'cover' ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                color: videoFit === 'cover' ? 'var(--hzf-accent)' : 'var(--hzf-text)',
                backgroundColor: 'var(--hzf-bg)',
              }}
            >
              {videoFit === 'contain' ? 'Fit (No Crop)' : 'Fill (Crop)'}
            </button>
          )}
          {(selectedLayer === 'video' || selectedLayer === 'audio') && (
            <button
              type="button"
              onClick={handleToggleMute}
              className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium cursor-pointer"
              style={{
                borderColor: currentMuted ? '#EF4444' : 'var(--hzf-border)',
                color: currentMuted ? '#EF4444' : 'var(--hzf-text)',
                backgroundColor: 'var(--hzf-bg)',
              }}
            >
              {currentMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
              {currentMuted ? 'Unmute' : 'Mute'}
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleLock}
            className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium cursor-pointer"
            style={{
              borderColor: currentLocked ? 'var(--hzf-accent)' : 'var(--hzf-border)',
              color: currentLocked ? 'var(--hzf-accent)' : 'var(--hzf-text)',
              backgroundColor: 'var(--hzf-bg)',
            }}
          >
            {currentLocked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            {currentLocked ? 'Unlock' : 'Lock'}
          </button>
          {currentIsVisual && (
            <button
              type="button"
              disabled={currentLocked}
              onClick={() => { resetLayer(selectedLayer); useKeyframeStore.getState().clearKeyframes(selectedLayer); }}
              className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium cursor-pointer disabled:opacity-40"
              style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)', backgroundColor: 'var(--hzf-bg)' }}
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          )}
          <button
            type="button"
            disabled={!canDelete}
            onClick={handleDeleteSelected}
            className="ml-auto inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold cursor-pointer disabled:cursor-not-allowed disabled:opacity-35"
            style={{
              borderColor: '#EF4444',
              color: '#EF4444',
              backgroundColor: 'color-mix(in srgb, #EF4444 12%, var(--hzf-bg))',
            }}
          >
            <Trash2 className="h-3 w-3" /> Delete
          </button>
        </div>

        {currentIsVisual && currentTransform && (
          <div className="flex items-center gap-2">
            {currentLocked ? (
              <span className="text-[10px]" style={{ color: 'var(--hzf-accent)' }}>
                {LAYER_LABELS[selectedLayer]} is locked — tap Unlock above to drag or resize.
              </span>
            ) : currentHidden ? (
              <span className="text-[10px]" style={{ color: '#F59E0B' }}>
                {LAYER_LABELS[selectedLayer]} is hidden — tap Show above to bring it back.
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    applyTransformGesture(selectedLayer, {
                      scale: Math.round(clamp(currentTransform.scale - 0.1, 0.25, 3.5) * 100) / 100,
                    })
                  }
                  className="rounded border p-0.5 cursor-pointer"
                  style={{ borderColor: 'var(--hzf-border)' }}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="range"
                  min={0.25}
                  max={3.5}
                  step={0.05}
                  value={currentTransform.scale}
                  onChange={(e) => applyTransformGesture(selectedLayer, { scale: Number(e.target.value) })}
                  className="flex-1 accent-[var(--hzf-accent)]"
                />
                <button
                  type="button"
                  onClick={() =>
                    applyTransformGesture(selectedLayer, {
                      scale: Math.round(clamp(currentTransform.scale + 0.1, 0.25, 3.5) * 100) / 100,
                    })
                  }
                  className="rounded border p-0.5 cursor-pointer"
                  style={{ borderColor: 'var(--hzf-border)' }}
                >
                  <Plus className="h-3 w-3" />
                </button>
                <span
                  className="min-w-[38px] text-right font-mono text-[10px] tabular-nums"
                  style={{ color: 'var(--hzf-text-muted)' }}
                >
                  {Math.round(currentTransform.scale * 100)}%
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Transport Bar (Desktop only — mobile uses the SmartTimeline transport bar) */}
      <div
        className="hidden shrink-0 items-center justify-between gap-2 rounded-[var(--hzf-radius-sm)] border px-3 py-1.5 md:flex"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepFrame(-1)}
            className="rounded p-1 hover:opacity-80 cursor-pointer"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer"
            style={{ backgroundColor: 'var(--hzf-accent)', color: '#FFFFFF' }}
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[1px]" />}
          </button>
          <button
            type="button"
            onClick={() => stepFrame(1)}
            className="rounded p-1 hover:opacity-80 cursor-pointer"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={duration}
          step={0.01}
          value={currentTime}
          onChange={(e) => setTime(Number(e.target.value))}
          className="flex-1 accent-[var(--hzf-playhead)]"
        />

        <span
          className="min-w-[88px] text-right font-mono text-[11px] tabular-nums"
          style={{ color: 'var(--hzf-text-muted)' }}
        >
          {currentTime.toFixed(2)}s / {duration.toFixed(1)}s
        </span>
      </div>
    </div>
  );
}
