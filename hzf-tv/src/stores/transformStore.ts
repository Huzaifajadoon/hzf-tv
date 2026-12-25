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
            [layer]: { ...s.transforms[layer], ...patch },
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
              ...s.transforms[layer],
              [prop]: DEFAULT_TRANSFORMS[layer][prop],
            },
          },
        })),
    }),
    { name: 'hzf-tv-transforms-v1' },
  ),
);
