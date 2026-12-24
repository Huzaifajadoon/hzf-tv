import {
  Lock,
  Minus,
  Move,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { AspectPreset } from '../../types/studio';

type LayerKey = 'video' | 'image' | 'text' | 'subtitle';

interface LayerTransform {
  x: number;
  y: number;
  scale: number;
}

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
  layer: LayerKey;
  startTransform: LayerTransform;
  startCenter: Point;
  startDist: number;
  centerX: number;
  centerY: number;
  startedInsideSelected: boolean;
  moved: boolean;
}

const DEFAULT_TRANSFORMS: Record<LayerKey, LayerTransform> = {
  video: { x: 0, y: 0, scale: 1 },
  image: { x: 0, y: 0, scale: 1 },
  text: { x: 0, y: 0, scale: 1 },
  subtitle: { x: 0, y: 34, scale: 1 },
};

const TRACK_ID_MAP: Record<LayerKey, string> = {
  video: 'trk-video',
  image: 'trk-image',
  text: 'trk-text',
  subtitle: 'trk-subtitle',
};

const LAYER_LABELS: Record<LayerKey, string> = {
  video: 'Video',
  image: 'Photo',
  text: 'Title',
  subtitle: 'Sub',
};

const LAYER_ORDER: LayerKey[] = ['subtitle', 'text', 'image', 'video'];

interface LayerTransformState {
  transforms: Record<LayerKey, LayerTransform>;
  setTransform: (layer: LayerKey, patch: Partial<LayerTransform>) => void;
  resetLayer: (layer: LayerKey) => void;
  resetAll: () => void;
}

const useLayerTransformStore = create<LayerTransformState>()(
  persist(
    (set) => ({
      transforms: {
        video: { ...DEFAULT_TRANSFORMS.video },
        image: { ...DEFAULT_TRANSFORMS.image },
        text: { ...DEFAULT_TRANSFORMS.text },
        subtitle: { ...DEFAULT_TRANSFORMS.subtitle },
      },
      setTransform: (layer, patch) =>
        set((s) => ({
          transforms: {
            ...s.transforms,
            [layer]: {
              ...s.transforms[layer],
              ...patch,
            },
          },
        })),
      resetLayer: (layer) =>
        set((s) => ({
          transforms: {
            ...s.transforms,
            [layer]: { ...DEFAULT_TRANSFORMS[layer] },
          },
        })),
      resetAll: () =>
        set({
          transforms: {
            video: { ...DEFAULT_TRANSFORMS.video },
            image: { ...DEFAULT_TRANSFORMS.image },
            text: { ...DEFAULT_TRANSFORMS.text },
            subtitle: { ...DEFAULT_TRANSFORMS.subtitle },
          },
        }),
    }),
    { name: 'hzf-tv-transforms-v1' }
  )
);

const ASPECT_CLASSES: Record<AspectPreset, string> = {
  '16:9': 'aspect-video max-w-[680px]',
  '9:16': 'aspect-[9/16] max-h-[380px]',
  '1:1': 'aspect-square max-h-[380px]',
  '4:5': 'aspect-[4/5] max-h-[380px]',
};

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
  return {
    left,
    top,
    width: right - left,
    height: bottom - top,
  };
}

function isPointInBox(x: number, y: number, box: BoxRect, pad = 6): boolean {
  return (
    x >= box.left - pad &&
    x <= box.left + box.width + pad &&
    y >= box.top - pad &&
    y <= box.top + box.height + pad
  );
}

function isNearCorner(x: number, y: number, box: BoxRect): boolean {
  const hitRadius = box.width < 56 || box.height < 56 ? 12 : 26;
  const corners: Point[] = [
    { x: box.left, y: box.top },
    { x: box.left + box.width, y: box.top },
    { x: box.left, y: box.top + box.height },
    { x: box.left + box.width, y: box.top + box.height },
  ];
  return corners.some((c) => Math.hypot(x - c.x, y - c.y) <= hitRadius);
}

export function PreviewPanel() {
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setTime = usePlaybackStore((s) => s.setTime);
  const setDuration = usePlaybackStore((s) => s.setDuration);
  const stepFrame = usePlaybackStore((s) => s.stepFrame);

  const preview = useTimelineStore((s) => s.layerPreview);
  const tracks = useTimelineStore((s) => s.tracks);
  const selectTrack = useTimelineStore((s) => s.selectTrack);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);

  const transforms = useLayerTransformStore((s) => s.transforms);
  const setTransform = useLayerTransformStore((s) => s.setTransform);
  const resetLayer = useLayerTransformStore((s) => s.resetLayer);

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

  const isLayerLocked = useCallback(
    (layer: LayerKey): boolean => {
      if (layer === 'video') return videoTrack?.locked ?? false;
      if (layer === 'image') return imageTrack?.locked ?? false;
      if (layer === 'text') return textTrack?.locked ?? false;
      return (subtitleTrack?.locked ?? false) || brandLocked;
    },
    [videoTrack?.locked, imageTrack?.locked, textTrack?.locked, subtitleTrack?.locked, brandLocked]
  );

  const isLayerHidden = useCallback(
    (layer: LayerKey): boolean => {
      if (layer === 'video') return videoHidden || !activeVideo;
      if (layer === 'image') return imageHidden || !activeImage;
      if (layer === 'text') return textHidden;
      return subtitleHidden;
    },
    [videoHidden, imageHidden, textHidden, subtitleHidden, activeVideo, activeImage]
  );

  const [selectedLayer, setSelectedLayer] = useState<LayerKey | null>(
    activeImage ? 'image' : 'text'
  );
  const [selectionBox, setSelectionBox] = useState<BoxRect | null>(null);
  const [isInteracting, setIsInteracting] = useState(false);
  const [snapX, setSnapX] = useState(false);
  const [snapY, setSnapY] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const subtitleRef = useRef<HTMLDivElement | null>(null);
  const gestureRef = useRef<GestureState | null>(null);
  const lastTouchTimeRef = useRef(0);

  const getLayerElement = useCallback((layer: LayerKey): HTMLElement | null => {
    if (layer === 'video') return videoRef.current;
    if (layer === 'image') return imageRef.current;
    if (layer === 'text') return textRef.current;
    return subtitleRef.current;
  }, []);

  const getRawBox = useCallback(
    (layer: LayerKey): BoxRect | null => {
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

  // Keep latest state accessible inside native touch/mouse listeners without tearing them down mid-drag
  const latestRef = useRef({
    selectedLayer,
    isLayerLocked,
    isLayerHidden,
    getRawBox,
    pickLayer,
    setTransform,
  });

  latestRef.current = {
    selectedLayer,
    isLayerLocked,
    isLayerHidden,
    getRawBox,
    pickLayer,
    setTransform,
  };

  const measureSelectionBox = useCallback(() => {
    const stage = stageRef.current;
    if (!stage || !selectedLayer || isLayerHidden(selectedLayer)) {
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
    transforms,
    preview.aspectPreset,
    preview.sampleText,
    preview.subtitleText,
    videoHidden,
    imageHidden,
    textHidden,
    subtitleHidden,
    activeVideo?.objectUrl,
    activeImage?.objectUrl,
  ]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureSelectionBox());
    ro.observe(stage);
    return () => ro.disconnect();
  }, [measureSelectionBox]);

  // Bulletproof native touch (Android Chrome / iOS) + window mouse drag/resize/pinch handlers
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const hitTestTopLayer = (lx: number, ly: number): LayerKey | null => {
      const ctx = latestRef.current;
      for (const layer of LAYER_ORDER) {
        if (ctx.isLayerHidden(layer)) continue;
        const box = ctx.getRawBox(layer);
        if (box && isPointInBox(lx, ly, box)) {
          return layer;
        }
      }
      return null;
    };

    const startGesture = (points: Point[]) => {
      if (points.length === 0) return;
      const ctx = latestRef.current;
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.width <= 0 || stageRect.height <= 0) return;

      const storeTransforms = useLayerTransformStore.getState().transforms;

      // Two-finger pinch anywhere on stage
      if (points.length >= 2) {
        const target = ctx.selectedLayer ?? hitTestTopLayer(points[0].x - stageRect.left, points[0].y - stageRect.top);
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
      const currentSelected = ctx.selectedLayer;

      // Check 1-finger corner resize handle on currently selected layer first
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

      // Check whether the user grabbed inside the already-selected layer box
      let target: LayerKey | null = null;
      let startedInsideSelected = false;

      if (currentSelected && !ctx.isLayerHidden(currentSelected)) {
        const raw = ctx.getRawBox(currentSelected);
        if (raw && isPointInBox(lx, ly, raw)) {
          target = currentSelected;
          startedInsideSelected = true;
        }
      }

      // Otherwise hit-test topmost visible layer, or fall back to keeping selectedLayer movable from empty area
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
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.width <= 0 || stageRect.height <= 0) return;

      if (ctx.isLayerLocked(gesture.layer) || ctx.isLayerHidden(gesture.layer)) return;

      // Transition seamlessly into pinch when a second finger touches down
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
        ctx.setTransform(gesture.layer, {
          scale: Math.round(nextScale * 100) / 100,
        });
        return;
      }

      if (gesture.mode === 'pinch') {
        if (points.length < 2) return;
        const mid = getMidpoint(points[0], points[1]);
        const dist = getDistance(points[0], points[1]);
        const dxPct = ((mid.x - gesture.startCenter.x) / stageRect.width) * 100;
        const dyPct = ((mid.y - gesture.startCenter.y) / stageRect.height) * 100;

        let nextX = clamp(gesture.startTransform.x + dxPct, -75, 75);
        let nextY = clamp(gesture.startTransform.y + dyPct, -75, 75);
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

      // Single-finger / mouse move
      const dx = points[0].x - gesture.startCenter.x;
      const dy = points[0].y - gesture.startCenter.y;
      if (!gesture.moved && Math.hypot(dx, dy) < 4) return;
      gesture.moved = true;

      const dxPct = (dx / stageRect.width) * 100;
      const dyPct = (dy / stageRect.height) * 100;

      let nextX = clamp(gesture.startTransform.x + dxPct, -75, 75);
      let nextY = clamp(gesture.startTransform.y + dyPct, -75, 75);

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

      // Downgrade pinch back to move smoothly if one finger lifts
      if (gesture && remainingPoints.length === 1 && gesture.mode === 'pinch') {
        gesture.mode = 'move';
        gesture.startTransform = { ...useLayerTransformStore.getState().transforms[gesture.layer] };
        gesture.startCenter = remainingPoints[0];
        gesture.moved = true;
        return;
      }

      if (remainingPoints.length > 0) return;

      // Quick tap inside selected box selects a smaller foreground layer sitting under the finger
      if (gesture && gesture.mode === 'move' && !gesture.moved && gesture.startedInsideSelected) {
        const stageRect = stage.getBoundingClientRect();
        const hit = hitTestTopLayer(
          gesture.startCenter.x - stageRect.left,
          gesture.startCenter.y - stageRect.top
        );
        if (hit && hit !== gesture.layer) {
          latestRef.current.pickLayer(hit);
        }
      }

      gestureRef.current = null;
      setIsInteracting(false);
      setSnapX(false);
      setSnapY(false);
    };

    const onTouchStart = (e: TouchEvent) => {
      lastTouchTimeRef.current = Date.now();
      e.preventDefault();
      const pts = toPoints(e.touches);
      if (gestureRef.current && pts.length >= 2) {
        moveGesture(pts);
      } else {
        startGesture(pts);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      lastTouchTimeRef.current = Date.now();
      e.preventDefault();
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

    stage.addEventListener('touchstart', onTouchStart, { passive: false });
    stage.addEventListener('touchmove', onTouchMove, { passive: false });
    stage.addEventListener('touchend', onTouchEnd);
    stage.addEventListener('touchcancel', onTouchEnd);
    stage.addEventListener('mousedown', onMouseDown);

    return () => {
      stage.removeEventListener('touchstart', onTouchStart);
      stage.removeEventListener('touchmove', onTouchMove);
      stage.removeEventListener('touchend', onTouchEnd);
      stage.removeEventListener('touchcancel', onTouchEnd);
      stage.removeEventListener('mousedown', onMouseDown);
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
      if (a && (!a.duration || currentTime < a.duration)) {
        a.play().catch(() => {});
      }
    } else {
      v?.pause();
      a?.pause();
    }
    // Intentionally triggers play/pause only when play state or active media changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, activeVideo?.objectUrl, activeAudio?.objectUrl]);

  useEffect(() => {
    const threshold = isPlaying ? 0.28 : 0.015;
    const v = videoRef.current;
    if (v && v.readyState >= 1) {
      const target = Math.min(currentTime, Number.isFinite(v.duration) ? v.duration : currentTime);
      if (Math.abs(v.currentTime - target) > threshold) {
        v.currentTime = target;
      }
    }

    const a = audioRef.current;
    if (a && a.readyState >= 1) {
      const audioDur = Number.isFinite(a.duration) ? a.duration : currentTime;
      if (currentTime >= audioDur && isPlaying && !a.paused) {
        a.pause();
      } else {
        const target = Math.min(currentTime, audioDur);
        if (Math.abs(a.currentTime - target) > threshold) {
          a.currentTime = target;
        }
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
      const v = videoRef.current;
      if (v && !v.paused && !v.ended && v.readyState >= 2) {
        usePlaybackStore.getState().setTime(v.currentTime);
      } else {
        const state = usePlaybackStore.getState();
        const next = state.currentTime + dt;
        if (next >= state.duration) {
          state.setTime(0);
          if (audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          }
        } else {
          state.setTime(next);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, activeVideo?.objectUrl]);

  const handleTogglePlay = () => {
    const willPlay = !isPlaying;
    togglePlay();
    if (willPlay) {
      if (videoRef.current) videoRef.current.play().catch(() => {});
      if (
        audioRef.current &&
        (!audioRef.current.duration || currentTime < audioRef.current.duration)
      ) {
        audioRef.current.play().catch(() => {});
      }
    } else {
      videoRef.current?.pause();
      audioRef.current?.pause();
    }
  };

  const stageLabel = activeVideo
    ? activeVideo.name
    : activeImage
      ? activeImage.name
      : 'Clean Canvas Preview • Live CSS Blend Demo';

  const currentTransform = selectedLayer ? transforms[selectedLayer] : null;
  const currentLocked = selectedLayer ? isLayerLocked(selectedLayer) : false;

  const videoT = transforms.video;
  const imageT = transforms.image;
  const textT = transforms.text;
  const subtitleT = transforms.subtitle;

  const layerButtons: LayerKey[] = ['video', 'image', 'text', 'subtitle'];
  const badgeInside = selectionBox ? selectionBox.top < 24 : false;

  return (
    <div className="flex h-full flex-col justify-between gap-2 p-3">
      {/* Hidden Audio Track Player */}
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

      {/* Aspect switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1">
          {(['16:9', '9:16', '1:1', '4:5'] as AspectPreset[]).map((ratio) => (
            <button
              key={ratio}
              type="button"
              onClick={() => updateLayerPreview({ aspectPreset: ratio }, `Switched canvas to ${ratio}`)}
              className="rounded-[var(--hzf-radius-sm)] border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
              style={{
                borderColor: preview.aspectPreset === ratio ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                backgroundColor: preview.aspectPreset === ratio ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                color: preview.aspectPreset === ratio ? '#0A0A0C' : 'var(--hzf-text-muted)',
              }}
            >
              {ratio}
            </button>
          ))}
        </div>
        <span
          className="max-w-[190px] truncate text-[11px] sm:max-w-xs"
          style={{ color: 'var(--hzf-text-muted)' }}
        >
          {stageLabel}
        </span>
      </div>

      {/* Interactive Media + Blend Stage */}
      <div className="flex flex-1 items-center justify-center overflow-hidden">
        <div
          ref={stageRef}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative flex w-full cursor-move items-center justify-center overflow-hidden rounded-[var(--hzf-radius)] border select-none ${ASPECT_CLASSES[preview.aspectPreset]}`}
          style={{
            isolation: 'isolate',
            touchAction: 'none',
            overscrollBehavior: 'contain',
            userSelect: 'none',
            WebkitUserSelect: 'none',
            WebkitTouchCallout: 'none',
            borderColor: 'var(--hzf-border)',
            background:
              'radial-gradient(circle at 25% 25%, #2B4B80 0%, transparent 48%), radial-gradient(circle at 75% 70%, #8E3A47 0%, transparent 50%), linear-gradient(135deg, #101218 0%, #1F2430 100%)',
          }}
        >
          {/* Real Video Layer */}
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
              onEnded={(e) => {
                const el = e.currentTarget;
                el.currentTime = 0;
                setTime(0);
                el.play().catch(() => {});
                if (audioRef.current) {
                  audioRef.current.currentTime = 0;
                  audioRef.current.play().catch(() => {});
                }
              }}
              className="pointer-events-none absolute z-0 h-full w-full select-none object-cover"
              style={{
                left: `${50 + videoT.x}%`,
                top: `${50 + videoT.y}%`,
                transform: `translate(-50%, -50%) scale(${videoT.scale})`,
                mixBlendMode: videoTrack?.blendMode ?? 'normal',
                opacity: videoHidden
                  ? 0
                  : ((videoTrack?.opacity ?? 100) * (videoTrack?.fill ?? 100)) / 10000,
              }}
            />
          )}

          {/* Subtle moving highlight when no real video is loaded */}
          {!activeVideo && (
            <div
              className="pointer-events-none absolute z-0 h-40 w-40 rounded-full opacity-55 blur-2xl"
              style={{
                background: 'linear-gradient(135deg, var(--hzf-accent), #38BDF8)',
                left: `${12 + (currentTime / Math.max(1, duration)) * 60}%`,
                top: `${22 + Math.sin((currentTime / Math.max(1, duration)) * Math.PI * 2) * 18}%`,
              }}
            />
          )}

          {/* Real Image Overlay Layer (tight bounding box around image pixels) */}
          {activeImage?.objectUrl && !imageHidden && (
            <img
              ref={imageRef}
              src={activeImage.objectUrl}
              alt={activeImage.name}
              draggable={false}
              onLoad={measureSelectionBox}
              className="pointer-events-none absolute z-10 h-auto max-h-full w-auto max-w-full select-none object-contain"
              style={{
                left: `${50 + imageT.x}%`,
                top: `${50 + imageT.y}%`,
                transform: `translate(-50%, -50%) scale(${imageT.scale})`,
                mixBlendMode: imageTrack?.blendMode ?? 'overlay',
                opacity: ((imageTrack?.opacity ?? 85) * (imageTrack?.fill ?? 100)) / 10000,
                WebkitTouchCallout: 'none',
              }}
            />
          )}

          {/* Active Audio Badge */}
          {activeAudio && (
            <div
              className="pointer-events-none absolute top-2.5 left-2.5 z-40 inline-flex max-w-[75%] items-center gap-1 rounded-full border border-white/25 bg-black/55 px-2 py-0.5 text-[10px] text-white backdrop-blur-md"
              style={{ opacity: audioMuted ? 0.5 : 1 }}
            >
              <Music className="h-2.5 w-2.5 shrink-0" />
              <span className="truncate">{activeAudio.name}</span>
              {audioMuted && <span className="shrink-0 font-bold text-red-400">MUTED</span>}
            </div>
          )}

          {/* Video Decode Fallback Warning */}
          {videoError && (
            <div className="pointer-events-none absolute inset-x-4 top-10 z-40 rounded-lg border border-red-400/50 bg-black/80 px-3 py-2 text-center text-[11px] text-red-200">
              Could not play this video format on Chrome. Try an MP4 (H.264) clip.
            </div>
          )}

          {/* Safe zone guide */}
          {preview.showSafeZone && (
            <div className="pointer-events-none absolute inset-4 z-40 rounded border border-dashed border-white/20" />
          )}

          {/* Universal Blend Text Layer */}
          {!textHidden && (
            <div
              ref={textRef}
              className="pointer-events-none absolute z-20 w-max max-w-[92%] select-none px-2 py-1 text-center font-black tracking-tight text-white"
              style={{
                left: `${50 + textT.x}%`,
                top: `${50 + textT.y}%`,
                transform: `translate(-50%, -50%) scale(${textT.scale})`,
                fontSize:
                  preview.aspectPreset === '9:16'
                    ? 'clamp(1.6rem, 4vw, 2.4rem)'
                    : 'clamp(2rem, 5vw, 3.6rem)',
                mixBlendMode: preview.blendMode,
                opacity: (preview.opacity / 100) * (preview.fill / 100),
                textShadow: '0 2px 24px rgba(0,0,0,0.45)',
              }}
            >
              {preview.sampleText || 'BLEND ANYTHING'}
            </div>
          )}

          {/* Glastic Frosted-Glass Subtitle Bar */}
          {!subtitleHidden && (
            <div
              ref={subtitleRef}
              className="pointer-events-none absolute z-30 w-max max-w-[88%] select-none rounded-xl border px-3.5 py-2 text-center text-xs font-medium text-white shadow-lg sm:text-sm"
              style={{
                left: `${50 + subtitleT.x}%`,
                top: `${50 + subtitleT.y}%`,
                transform: `translate(-50%, -50%) scale(${subtitleT.scale})`,
                borderColor: brandLocked ? 'var(--hzf-accent)' : 'rgba(255,255,255,0.28)',
                backgroundColor: `rgba(12, 14, 20, ${preview.glassOpacity})`,
                backdropFilter: `blur(${preview.glassBlurPx}px)`,
                WebkitBackdropFilter: `blur(${preview.glassBlurPx}px)`,
              }}
            >
              {preview.subtitleText}
              {brandLocked && (
                <span
                  className="ml-2 rounded px-1 py-0.5 text-[9px] font-bold"
                  style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
                >
                  LOCKED
                </span>
              )}
            </div>
          )}

          {/* Center Snap Guides */}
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

          {/* High-Contrast Selection Frame Overlay (always unblended & on top) */}
          {selectedLayer && selectionBox && currentTransform && (
            <div
              className="pointer-events-none absolute z-50 rounded-[4px]"
              style={{
                left: selectionBox.left,
                top: selectionBox.top,
                width: selectionBox.width,
                height: selectionBox.height,
                border: currentLocked
                  ? '2px dashed var(--hzf-accent)'
                  : '2px solid var(--hzf-accent)',
                boxShadow: isInteracting
                  ? '0 0 0 1.5px rgba(0,0,0,0.9), 0 0 20px color-mix(in srgb, var(--hzf-accent) 65%, transparent)'
                  : '0 0 0 1.5px rgba(0,0,0,0.85), 0 0 12px color-mix(in srgb, var(--hzf-accent) 35%, transparent)',
                backgroundColor: isInteracting
                  ? 'color-mix(in srgb, var(--hzf-accent) 8%, transparent)'
                  : 'transparent',
              }}
            >
              {/* Floating Layer Label Badge */}
              <div
                className="absolute left-0 inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide shadow-md"
                style={{
                  top: badgeInside ? 4 : -21,
                  left: Math.max(0, Math.min(0, selectionBox.width - 100)),
                  backgroundColor: 'var(--hzf-accent)',
                  color: '#0A0A0C',
                }}
              >
                {currentLocked && <Lock className="h-2.5 w-2.5" />}
                <span>{LAYER_LABELS[selectedLayer]}</span>
                <span>•</span>
                <span className="tabular-nums">
                  {currentLocked ? 'LOCKED' : `${Math.round(currentTransform.scale * 100)}%`}
                </span>
              </div>

              {/* 4 Corner Drag-to-Resize Handles */}
              {!currentLocked && (
                <>
                  <span
                    className="absolute -top-1.5 -left-1.5 h-3 w-3 rounded-[2px] border border-black shadow"
                    style={{ backgroundColor: 'var(--hzf-accent)' }}
                  />
                  <span
                    className="absolute -top-1.5 -right-1.5 h-3 w-3 rounded-[2px] border border-black shadow"
                    style={{ backgroundColor: 'var(--hzf-accent)' }}
                  />
                  <span
                    className="absolute -bottom-1.5 -left-1.5 h-3 w-3 rounded-[2px] border border-black shadow"
                    style={{ backgroundColor: 'var(--hzf-accent)' }}
                  />
                  <span
                    className="absolute -right-1.5 -bottom-1.5 h-3 w-3 rounded-[2px] border border-black shadow"
                    style={{ backgroundColor: 'var(--hzf-accent)' }}
                  />
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Compact Layer Selector & Touch Transform Bar */}
      <div
        className="flex flex-col gap-1.5 rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 text-[11px]"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            <Move className="mr-0.5 h-3 w-3 shrink-0" style={{ color: 'var(--hzf-text-muted)' }} />
            {layerButtons.map((layer) => {
              const disabled =
                (layer === 'video' && !activeVideo) || (layer === 'image' && !activeImage);
              const active = selectedLayer === layer;
              const locked = isLayerLocked(layer);

              return (
                <button
                  key={layer}
                  type="button"
                  disabled={disabled}
                  onClick={() => pickLayer(layer)}
                  className="inline-flex items-center gap-0.5 rounded px-2 py-0.5 font-medium cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  style={{
                    backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                    color: active ? '#0A0A0C' : 'var(--hzf-text)',
                    border: `1px solid ${active ? 'var(--hzf-accent)' : 'var(--hzf-border)'}`,
                  }}
                >
                  {locked && <Lock className="h-2.5 w-2.5" />}
                  {LAYER_LABELS[layer]}
                </button>
              );
            })}
          </div>

          {selectedLayer && (
            <button
              type="button"
              disabled={currentLocked}
              onClick={() => resetLayer(selectedLayer)}
              className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] cursor-pointer disabled:opacity-40"
              style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
              title="Reset position and size"
            >
              <RotateCcw className="h-2.5 w-2.5" /> Reset
            </button>
          )}
        </div>

        {selectedLayer && currentTransform && (
          <div className="flex items-center gap-2">
            {currentLocked ? (
              <span className="text-[10px]" style={{ color: 'var(--hzf-accent)' }}>
                {LAYER_LABELS[selectedLayer]} is locked. Unlock it in Tracks or top Brand lock to move.
              </span>
            ) : isLayerHidden(selectedLayer) ? (
              <span className="text-[10px]" style={{ color: '#F59E0B' }}>
                {LAYER_LABELS[selectedLayer]} is hidden. Turn the Eye icon back on in Tracks.
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setTransform(selectedLayer, {
                      scale: Math.round(clamp(currentTransform.scale - 0.1, 0.25, 3.5) * 100) / 100,
                    })
                  }
                  className="rounded border p-0.5 cursor-pointer"
                  style={{ borderColor: 'var(--hzf-border)' }}
                  aria-label="Shrink selected layer"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="range"
                  min={0.25}
                  max={3.5}
                  step={0.05}
                  value={currentTransform.scale}
                  onChange={(e) => setTransform(selectedLayer, { scale: Number(e.target.value) })}
                  className="flex-1 accent-[var(--hzf-accent)]"
                  aria-label="Selected layer size"
                />
                <button
                  type="button"
                  onClick={() =>
                    setTransform(selectedLayer, {
                      scale: Math.round(clamp(currentTransform.scale + 0.1, 0.25, 3.5) * 100) / 100,
                    })
                  }
                  className="rounded border p-0.5 cursor-pointer"
                  style={{ borderColor: 'var(--hzf-border)' }}
                  aria-label="Enlarge selected layer"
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

      {/* Transport Bar */}
      <div
        className="flex items-center justify-between gap-2 rounded-[var(--hzf-radius-sm)] border px-3 py-1.5"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
      >
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepFrame(-1)}
            className="rounded p-1 hover:opacity-80 cursor-pointer"
            title="Step back 1 frame"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer"
            style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[1px]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => stepFrame(1)}
            className="rounded p-1 hover:opacity-80 cursor-pointer"
            title="Step forward 1 frame"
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
          aria-label="Preview scrubber"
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
