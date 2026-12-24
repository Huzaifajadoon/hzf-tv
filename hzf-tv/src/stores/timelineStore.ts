import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  BlendModeValue,
  HistorySnapshot,
  LayerPreviewState,
  TrackItem,
} from '../types/studio';

const MAX_HISTORY = 100;

const initialTracks: TrackItem[] = [
  {
    id: 'trk-subtitle',
    name: 'AI Subtitles (Glastic)',
    kind: 'subtitle',
    color: '#D4AF5A',
    locked: false,
    syncLocked: true,
    muted: false,
    hidden: false,
    blendMode: 'normal',
    opacity: 100,
    fill: 100,
  },
  {
    id: 'trk-text',
    name: 'Title / Blend Text',
    kind: 'text',
    color: '#4F8CFF',
    locked: false,
    syncLocked: true,
    muted: false,
    hidden: false,
    blendMode: 'screen',
    opacity: 92,
    fill: 100,
  },
  {
    id: 'trk-image',
    name: 'Images / Overlays',
    kind: 'image',
    color: '#A855F7',
    locked: false,
    syncLocked: true,
    muted: false,
    hidden: false,
    blendMode: 'overlay',
    opacity: 85,
    fill: 100,
  },
  {
    id: 'trk-video',
    name: 'Main Video',
    kind: 'video',
    color: '#22C55E',
    locked: false,
    syncLocked: true,
    muted: false,
    hidden: false,
    blendMode: 'normal',
    opacity: 100,
    fill: 100,
  },
  {
    id: 'trk-audio',
    name: 'Voice / Dialogue',
    kind: 'audio',
    color: '#38BDF8',
    locked: true,
    syncLocked: true,
    muted: false,
    hidden: false,
    blendMode: 'normal',
    opacity: 100,
    fill: 100,
  },
  {
    id: 'trk-music',
    name: 'Music / Stems',
    kind: 'music',
    color: '#F59E0B',
    locked: false,
    syncLocked: true,
    muted: false,
    hidden: false,
    blendMode: 'normal',
    opacity: 100,
    fill: 100,
  },
];

const initialLayerPreview: LayerPreviewState = {
  sampleText: 'BLEND ANYTHING',
  subtitleText: 'Glastic AI subtitles adapt cleanly to every frame',
  blendMode: 'screen',
  opacity: 95,
  fill: 100,
  glassBlurPx: 14,
  glassOpacity: 0.62,
  showSafeZone: true,
  textBehindHint: false,
  aspectPreset: '16:9',
};

interface TimelineState {
  tracks: TrackItem[];
  selectedTrackId: string;
  layerPreview: LayerPreviewState;
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  selectTrack: (id: string) => void;
  toggleTrackFlag: (id: string, flag: 'locked' | 'syncLocked' | 'muted' | 'hidden') => void;
  updateTrackBlend: (id: string, patch: { blendMode?: BlendModeValue; opacity?: number; fill?: number }) => void;
  updateLayerPreview: (patch: Partial<LayerPreviewState>, label?: string) => void;
  undo: () => void;
  redo: () => void;
  resetTimelineDemo: () => void;
}

function makeSnapshot(label: string, tracks: TrackItem[], layerPreview: LayerPreviewState): HistorySnapshot {
  return {
    label,
    timestamp: Date.now(),
    data: {
      tracks: tracks.map((t) => ({ ...t })),
      layerPreview: { ...layerPreview },
    },
  };
}

export const useTimelineStore = create<TimelineState>()(
  persist(
    (set, get) => ({
      tracks: initialTracks,
      selectedTrackId: 'trk-text',
      layerPreview: initialLayerPreview,
      past: [],
      future: [],

      selectTrack: (id) => set({ selectedTrackId: id }),

      toggleTrackFlag: (id, flag) => {
        const state = get();
        const target = state.tracks.find((t) => t.id === id);
        if (!target) return;
        const snapshot = makeSnapshot(`Toggled ${flag} on ${target.name}`, state.tracks, state.layerPreview);
        set({
          tracks: state.tracks.map((t) => (t.id === id ? { ...t, [flag]: !t[flag] } : t)),
          past: [...state.past.slice(-(MAX_HISTORY - 1)), snapshot],
          future: [],
        });
      },

      updateTrackBlend: (id, patch) => {
        const state = get();
        const target = state.tracks.find((t) => t.id === id);
        if (!target || target.locked) return;
        const snapshot = makeSnapshot(`Updated blend on ${target.name}`, state.tracks, state.layerPreview);
        set({
          tracks: state.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
          past: [...state.past.slice(-(MAX_HISTORY - 1)), snapshot],
          future: [],
        });
      },

      updateLayerPreview: (patch, label = 'Updated preview layer') => {
        const state = get();
        const snapshot = makeSnapshot(label, state.tracks, state.layerPreview);
        set({
          layerPreview: { ...state.layerPreview, ...patch },
          past: [...state.past.slice(-(MAX_HISTORY - 1)), snapshot],
          future: [],
        });
      },

      undo: () => {
        const state = get();
        if (state.past.length === 0) return;
        const prev = state.past[state.past.length - 1];
        const current = makeSnapshot(prev.label, state.tracks, state.layerPreview);
        set({
          tracks: prev.data.tracks,
          layerPreview: prev.data.layerPreview,
          past: state.past.slice(0, -1),
          future: [current, ...state.future.slice(0, MAX_HISTORY - 1)],
        });
      },

      redo: () => {
        const state = get();
        if (state.future.length === 0) return;
        const next = state.future[0];
        const current = makeSnapshot(next.label, state.tracks, state.layerPreview);
        set({
          tracks: next.data.tracks,
          layerPreview: next.data.layerPreview,
          past: [...state.past.slice(-(MAX_HISTORY - 1)), current],
          future: state.future.slice(1),
        });
      },

      resetTimelineDemo: () =>
        set({
          tracks: initialTracks,
          layerPreview: initialLayerPreview,
          past: [],
          future: [],
        }),
    }),
    {
      name: 'hzf-tv-timeline-v1',
      partialize: (state) => ({
        tracks: state.tracks,
        selectedTrackId: state.selectedTrackId,
        layerPreview: state.layerPreview,
      }),
    }
  )
);
