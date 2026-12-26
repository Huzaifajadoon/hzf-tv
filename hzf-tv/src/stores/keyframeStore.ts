import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type KeyframeTarget = 'video' | 'image' | 'text' | 'subtitle' | 'audio' | 'shape';
export type KeyframeProp =
  | 'scale'
  | 'x'
  | 'y'
  | 'opacity'
  | 'rotate'
  | 'volume'
  | 'cropTop'
  | 'cropBottom'
  | 'cropLeft'
  | 'cropRight'
  | 'size';
export type EasingType = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'spring';

export interface KeyframeItem {
  id: string;
  target: KeyframeTarget;
  prop: KeyframeProp;
  time: number;
  value: number;
  easing: EasingType;
}

export type ShapeKind = 'rect' | 'rounded' | 'circle' | 'pill' | 'line' | 'arrow';

export interface ShapeOverlay {
  id: string;
  kind: ShapeKind;
  color: string;
  opacity: number;
  size: number;
  x: number;
  y: number;
  rotate?: number;
  blendMode?: string;
  cropTop?: number;
  cropBottom?: number;
  cropLeft?: number;
  cropRight?: number;
}

export function applyEasing(t: number, easing: EasingType): number {
  const c = Math.max(0, Math.min(1, t));
  if (easing === 'easeIn') return c * c * c;
  if (easing === 'easeOut') return 1 - Math.pow(1 - c, 3);
  if (easing === 'easeInOut') return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  if (easing === 'spring') {
    return c === 0 || c === 1
      ? c
      : 1 - Math.pow(2, -10 * c) * Math.cos((c * 10 - 0.75) * ((2 * Math.PI) / 3));
  }
  return c;
}

export function evaluateKeyframeValue(
  items: KeyframeItem[],
  target: KeyframeTarget,
  prop: KeyframeProp,
  time: number,
  fallback: number,
): number {
  const list = items
    .filter((k) => k.target === target && k.prop === prop)
    .sort((a, b) => a.time - b.time);
  if (list.length === 0) return fallback;
  if (time <= list[0].time) return list[0].value;
  if (time >= list[list.length - 1].time) return list[list.length - 1].value;
  for (let i = 0; i < list.length - 1; i++) {
    const a = list[i];
    const b = list[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = Math.max(0.001, b.time - a.time);
      const p = applyEasing((time - a.time) / span, b.easing);
      return a.value + (b.value - a.value) * p;
    }
  }
  return fallback;
}

interface KeyframeStoreState {
  keyframes: KeyframeItem[];
  shapes: ShapeOverlay[];
  addKeyframe: (
    target: KeyframeTarget,
    prop: KeyframeProp,
    time: number,
    value: number,
    easing: EasingType,
  ) => void;
  setSegmentEasing: (target: KeyframeTarget, prop: KeyframeProp, easing: EasingType) => void;
  removeKeyframeAt: (target: KeyframeTarget, prop: KeyframeProp, time: number) => void;
  removeKeyframe: (id: string) => void;
  clearPropertyKeyframes: (target: KeyframeTarget, prop: KeyframeProp) => void;
  clearKeyframes: (target?: KeyframeTarget) => void;
  addShape: (kind: ShapeKind, color: string) => void;
  updateShape: (id: string, patch: Partial<ShapeOverlay>) => void;
  removeShape: (id: string) => void;
  clearShapes: () => void;
}

export const useKeyframeStore = create<KeyframeStoreState>()(
  persist(
    (set) => ({
      keyframes: [],
      shapes: [],
      addKeyframe: (target, prop, time, value, easing) =>
        set((s) => {
          const roundedTime = Number(time.toFixed(2));
          const id = `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          const filtered = s.keyframes.filter(
            (k) => !(k.target === target && k.prop === prop && Math.abs(k.time - roundedTime) < 0.08),
          );
          return {
            keyframes: [...filtered, { id, target, prop, time: roundedTime, value, easing }].sort(
              (a, b) => a.time - b.time,
            ),
          };
        }),
      setSegmentEasing: (target, prop, easing) =>
        set((s) => ({
          keyframes: s.keyframes.map((k) =>
            k.target === target && k.prop === prop ? { ...k, easing } : k,
          ),
        })),
      removeKeyframeAt: (target, prop, time) =>
        set((s) => ({
          keyframes: s.keyframes.filter(
            (k) => !(k.target === target && k.prop === prop && Math.abs(k.time - time) < 0.08),
          ),
        })),
      removeKeyframe: (id) =>
        set((s) => ({ keyframes: s.keyframes.filter((k) => k.id !== id) })),
      clearPropertyKeyframes: (target, prop) =>
        set((s) => ({
          keyframes: s.keyframes.filter((k) => !(k.target === target && k.prop === prop)),
        })),
      clearKeyframes: (target) =>
        set((s) => ({
          keyframes: target ? s.keyframes.filter((k) => k.target !== target) : [],
        })),
      addShape: (kind, color) =>
        set((s) => ({
          shapes: [
            ...s.shapes,
            {
              id: `shp_${Date.now()}`,
              kind,
              color,
              opacity: 90,
              size: 100,
              x: 0,
              y: 0,
              rotate: 0,
              blendMode: 'normal',
              cropTop: 0,
              cropBottom: 0,
              cropLeft: 0,
              cropRight: 0,
            },
          ],
        })),
      updateShape: (id, patch) =>
        set((s) => ({
          shapes: s.shapes.map((sh) => (sh.id === id ? { ...sh, ...patch } : sh)),
        })),
      removeShape: (id) =>
        set((s) => ({ shapes: s.shapes.filter((sh) => sh.id !== id) })),
      clearShapes: () => set({ shapes: [] }),
    }),
    { name: 'hzf-tv-keyframes-v1' },
  ),
);
