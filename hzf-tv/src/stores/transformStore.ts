import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type VisualLayerKey = 'video' | 'image' | 'text' | 'subtitle';

export interface LayerTransform {
  x: number;
  y: number;
  scale: number;
  rotate: number;
}

export const DEFAULT_TRANSFORMS: Record<VisualLayerKey, LayerTransform> = {
  video: { x: 0, y: 0, scale: 1, rotate: 0 },
  image: { x: 0, y: 0, scale: 1, rotate: 0 },
  text: { x: 0, y: 0, scale: 1, rotate: 0 },
  subtitle: { x: 0, y: 34, scale: 1, rotate: 0 },
};

function sanitizeLayer(raw: Partial<LayerTransform> | undefined, fallback: LayerTransform): LayerTransform {
  return {
    x: Number.isFinite(raw?.x) ? Number(raw!.x) : fallback.x,
    y: Number.isFinite(raw?.y) ? Number(raw!.y) : fallback.y,
    scale: Number.isFinite(raw?.scale) ? Number(raw!.scale) : fallback.scale,
    rotate: Number.isFinite(raw?.rotate) ? Number(raw!.rotate) : fallback.rotate,
  };
}

interface LayerTransformState {
  transforms: Record<VisualLayerKey, LayerTransform>;
  setTransform: (layer: VisualLayerKey, patch: Partial<LayerTransform>) => void;
  resetLayer: (layer: VisualLayerKey) => void;
  resetProp: (layer: VisualLayerKey, prop: keyof LayerTransform) => void;
}

export const useLayerTransformStore = create<LayerTransformState>()(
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
            [layer]: sanitizeLayer({ ...s.transforms[layer], ...patch }, DEFAULT_TRANSFORMS[layer]),
          },
        })),
      resetLayer: (layer) =>
        set((s) => ({
          transforms: {
            ...s.transforms,
            [layer]: { ...DEFAULT_TRANSFORMS[layer] },
          },
        })),
      resetProp: (layer, prop) =>
        set((s) => ({
          transforms: {
            ...s.transforms,
            [layer]: {
              ...sanitizeLayer(s.transforms[layer], DEFAULT_TRANSFORMS[layer]),
              [prop]: DEFAULT_TRANSFORMS[layer][prop],
            },
          },
        })),
    }),
    {
      name: 'hzf-tv-transforms-v1',
      merge: (persisted, current) => {
        const p = (persisted as Partial<LayerTransformState> | undefined)?.transforms;
        return {
          ...current,
          transforms: {
            video: sanitizeLayer(p?.video, DEFAULT_TRANSFORMS.video),
            image: sanitizeLayer(p?.image, DEFAULT_TRANSFORMS.image),
            text: sanitizeLayer(p?.text, DEFAULT_TRANSFORMS.text),
            subtitle: sanitizeLayer(p?.subtitle, DEFAULT_TRANSFORMS.subtitle),
          },
        };
      },
    },
  ),
);
