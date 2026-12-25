import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  BlendModeValue,
  HistorySnapshot,
  LayerPreviewState,
  CropMaskState,
  TrackItem,
} from '../types/studio';

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface TextLayerItem {
  id: string;
  text: string;
  color: string;
  font: string;
  sizePct: number; // 50..250 (100 default)
  x: number;       // -50..50
  y: number;       // -50..50
  opacity: number; // 0..100
  hidden?: boolean;
  start?: number;
  end?: number;
}

export type TextAnimType = 'none' | 'fade' | 'slideUp' | 'pop' | 'zoomIn';

export interface ClipSegment {
  id: string;
  start: number;
  end: number;
  deleted?: boolean;
}

export const DEFAULT_TRACK_ORDER = ['subtitle', 'text', 'shapes', 'image', 'video', 'audio'];

const MAX_HISTORY = 100;
export const DEFAULT_CROP_MASK: CropMaskState = {
  cropTop: 0,
  cropBottom: 0,
  cropLeft: 0,
  cropRight: 0,
  maskShape: 'none',
};

export function buildClipPath(cm?: CropMaskState): string | undefined {
  if (!cm) return undefined;
  const top = Math.max(0, Math.min(45, cm.cropTop));
  const bottom = Math.max(0, Math.min(45, cm.cropBottom));
  const left = Math.max(0, Math.min(45, cm.cropLeft));
  const right = Math.max(0, Math.min(45, cm.cropRight));
  const hasCrop = top > 0 || bottom > 0 || left > 0 || right > 0;
  if (cm.maskShape === 'circle') {
    const rx = Math.max(5, (100 - left - right) / 2);
    const ry = Math.max(5, (100 - top - bottom) / 2);
    const cx = left + rx;
    const cy = top + ry;
    return `ellipse(${rx}% ${ry}% at ${cx}% ${cy}%)`;
  }
  if (cm.maskShape === 'diamond') {
    const cx = (left + (100 - right)) / 2;
    const cy = (top + (100 - bottom)) / 2;
    return `polygon(${cx}% ${top}%, ${100 - right}% ${cy}%, ${cx}% ${100 - bottom}%, ${left}% ${cy}%)`;
  }
  if (cm.maskShape === 'rounded') {
    return `inset(${top}% ${right}% ${bottom}% ${left}% round 18%)`;
  }
  if (cm.maskShape === 'rect' || hasCrop) {
    return `inset(${top}% ${right}% ${bottom}% ${left}%)`;
  }
  return undefined;
}

export function getEffectiveSegments(totalDuration: number, segments: ClipSegment[]): ClipSegment[] {
  const safeDur = Math.max(0.5, totalDuration);
  if (segments.length === 0) {
    return [{ id: 'seg-full', start: 0, end: safeDur }];
  }
  const clamped: ClipSegment[] = [];
  for (const s of segments) {
    const start = Math.max(0, Math.min(safeDur, s.start));
    const end = Math.max(0, Math.min(safeDur, s.end));
    if (end - start > 0.05) clamped.push({ ...s, start, end });
  }
  return clamped.length > 0 ? clamped : [{ id: 'seg-full', start: 0, end: safeDur }];
}

export function getKeptSegments(totalDuration: number, segments: ClipSegment[]): ClipSegment[] {
  const all = getEffectiveSegments(totalDuration, segments);
  const kept = all.filter((s) => !s.deleted);
  return kept.length > 0 ? kept : all;
}

export function getNextKeptTime(
  time: number,
  totalDuration: number,
  segments: ClipSegment[]
): { time: number; jumped: boolean; wrapped: boolean } {
  const kept = getKeptSegments(totalDuration, segments);
  const firstStart = kept[0].start;
  const lastEnd = kept[kept.length - 1].end;
  if (time < firstStart - 0.02) return { time: firstStart, jumped: true, wrapped: false };
  for (const seg of kept) {
    if (time >= seg.start - 0.02 && time < seg.end - 0.02) return { time, jumped: false, wrapped: false };
    if (time < seg.start) return { time: seg.start, jumped: true, wrapped: false };
  }
  if (time >= lastEnd - 0.02) return { time: firstStart, jumped: true, wrapped: true };
  return { time, jumped: false, wrapped: false };
}

const initialTracks: TrackItem[] = [
  {
    id: 'trk-subtitle',
    name: 'Subtitles',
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
    name: 'Title Text',
    kind: 'text',
    color: '#4F8CFF',
    locked: false,
    syncLocked: true,
    muted: false,
    hidden: false,
    blendMode: 'normal',
    opacity: 100,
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
    blendMode: 'normal',
    opacity: 100,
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
    locked: false,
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
  sampleText: 'TITLE TEXT',
  subtitleText: 'Type your subtitle here',
  blendMode: 'normal',
  opacity: 100,
  fill: 100,
  glassBlurPx: 0,
  glassOpacity: 0,
  showSafeZone: false,
  textBehindHint: false,
  aspectPreset: '16:9',
};

interface TimelineState {
  tracks: TrackItem[];
  selectedTrackId: string;
  trackOrder: string[];
  layerPreview: LayerPreviewState;
  textColor: string;
  subColor: string;
  captionFont: string;
  subAnimation: TextAnimType;
  textLayers: TextLayerItem[];
  activeTextLayerId: string | null;
  videoFit: 'contain' | 'cover';
  cropMask: { video: CropMaskState; image: CropMaskState };
  subtitleCues: SubtitleCue[];
  timedSubsEnabled: boolean;
  segments: ClipSegment[];
  selectedSegmentId: string | null;
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  selectTrack: (id: string) => void;
  moveTrackOrder: (key: string, dir: -1 | 1) => void;
  setTrackOrder: (order: string[]) => void;
  setVideoFit: (fit: 'contain' | 'cover') => void;
  setTextColor: (color: string) => void;
  setSubColor: (color: string) => void;
  setCaptionFont: (font: string) => void;
  setSubAnimation: (anim: TextAnimType) => void;
  addTextLayer: (text?: string) => string;
  updateTextLayer: (id: string, patch: Partial<Omit<TextLayerItem, 'id'>>) => void;
  removeTextLayer: (id: string) => void;
  selectTextLayer: (id: string | null) => void;
  updateCropMask: (layer: 'video' | 'image', patch: Partial<CropMaskState>) => void;
  resetCropMask: (layer: 'video' | 'image') => void;
  toggleTrackFlag: (id: string, flag: 'locked' | 'syncLocked' | 'muted' | 'hidden') => void;
  updateTrackBlend: (id: string, patch: { blendMode?: BlendModeValue; opacity?: number; fill?: number }) => void;
  updateLayerPreview: (patch: Partial<LayerPreviewState>, label?: string) => void;
  addSubtitleCue: (start: number, lengthSec?: number, text?: string) => void;
  updateSubtitleCue: (id: string, patch: Partial<Omit<SubtitleCue, 'id'>>) => void;
  removeSubtitleCue: (id: string) => void;
  clearSubtitleCues: () => void;
  setTimedSubsEnabled: (enabled: boolean) => void;
  selectSegment: (id: string | null) => void;
  splitAtTime: (time: number, totalDuration: number) => boolean;
  trimStartTo: (time: number, totalDuration: number) => boolean;
  trimEndTo: (time: number, totalDuration: number) => boolean;
  toggleSegmentDeleted: (id: string, totalDuration: number) => boolean;
  resetCuts: () => void;
  undo: () => void;
  redo: () => void;
  resetTimelineDemo: () => void;
}

interface FullHistorySnapshot extends HistorySnapshot {
  full: {
    videoFit: 'contain' | 'cover';
    cropMask: { video: CropMaskState; image: CropMaskState };
    subtitleCues: SubtitleCue[];
    timedSubsEnabled: boolean;
    segments: ClipSegment[];
    selectedSegmentId: string | null;
  };
}

function makeSnapshot(
  label: string,
  state: Pick<
    TimelineState,
    | 'tracks'
    | 'layerPreview'
    | 'videoFit'
    | 'cropMask'
    | 'subtitleCues'
    | 'timedSubsEnabled'
    | 'segments'
    | 'selectedSegmentId'
  >
): FullHistorySnapshot {
  return {
    label,
    timestamp: Date.now(),
    data: {
      tracks: state.tracks.map((t) => ({ ...t })),
      layerPreview: { ...state.layerPreview },
    },
    full: {
      videoFit: state.videoFit,
      cropMask: {
        video: { ...state.cropMask.video },
        image: { ...state.cropMask.image },
      },
      subtitleCues: state.subtitleCues.map((c) => ({ ...c })),
      timedSubsEnabled: state.timedSubsEnabled,
      segments: state.segments.map((s) => ({ ...s })),
      selectedSegmentId: state.selectedSegmentId,
    },
  };
}

function pushHistory(state: TimelineState, label: string) {
  const snapshot = makeSnapshot(label, state);
  return {
    past: [...state.past.slice(-(MAX_HISTORY - 1)), snapshot],
    future: [] as HistorySnapshot[],
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const useTimelineStore = create<TimelineState>()(
  persist(
    (set, get) => ({
      tracks: initialTracks,
      selectedTrackId: 'trk-video',
      trackOrder: [...DEFAULT_TRACK_ORDER],
      layerPreview: initialLayerPreview,
      textColor: '#FFFFFF',
      subColor: '#FFFFFF',
      captionFont: 'Inter',
      subAnimation: 'none',
      textLayers: [],
      activeTextLayerId: null,
      videoFit: 'contain',
      cropMask: { video: { ...DEFAULT_CROP_MASK }, image: { ...DEFAULT_CROP_MASK } },
      subtitleCues: [],
      timedSubsEnabled: true,
      segments: [],
      selectedSegmentId: null,
      past: [],
      future: [],

      selectTrack: (id) => set({ selectedTrackId: id }),

      setTrackOrder: (trackOrder) => set({ trackOrder }),

      moveTrackOrder: (key, dir) =>
        set((s) => {
          const base = s.trackOrder.length > 0 ? [...s.trackOrder] : [...DEFAULT_TRACK_ORDER];
          if (!base.includes(key)) base.push(key);
          const idx = base.indexOf(key);
          const nextIdx = idx + dir;
          if (idx === -1 || nextIdx < 0 || nextIdx >= base.length) return s;
          [base[idx], base[nextIdx]] = [base[nextIdx], base[idx]];
          return { trackOrder: base };
        }),

      setVideoFit: (videoFit) => set((s) => ({ videoFit, ...pushHistory(s, `Set video fit to ${videoFit}`) })),

      setTextColor: (textColor) => set({ textColor }),
      setSubColor: (subColor) => set({ subColor }),
      setCaptionFont: (captionFont) => {
        try { localStorage.setItem('hzf-tv-custom-font', captionFont); } catch {}
        set({ captionFont });
      },
      setSubAnimation: (subAnimation) => set({ subAnimation }),

      addTextLayer: (text = 'New Text') => {
        const id = `txt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({
          textLayers: [
            ...s.textLayers,
            {
              id,
              text,
              color: s.textColor || '#FFFFFF',
              font: s.captionFont || 'Inter',
              sizePct: 100,
              x: 0,
              y: Math.max(-35, Math.min(35, (s.textLayers.length % 4 - 1) * 14)),
              opacity: 100,
              hidden: false,
            },
          ],
          activeTextLayerId: id,
          selectedTrackId: 'trk-text',
        }));
        return id;
      },

      updateTextLayer: (id, patch) =>
        set((s) => ({
          textLayers: s.textLayers.map((tl) => (tl.id === id ? { ...tl, ...patch } : tl)),
        })),

      removeTextLayer: (id) =>
        set((s) => {
          const next = s.textLayers.filter((tl) => tl.id !== id);
          return {
            textLayers: next,
            activeTextLayerId: s.activeTextLayerId === id ? (next[0]?.id ?? null) : s.activeTextLayerId,
          };
        }),

      selectTextLayer: (activeTextLayerId) => set({ activeTextLayerId }),

      updateCropMask: (layer, patch) =>
        set((s) => ({
          cropMask: {
            ...s.cropMask,
            [layer]: { ...s.cropMask[layer], ...patch },
          },
          ...pushHistory(s, `Updated crop on ${layer}`),
        })),

      resetCropMask: (layer) =>
        set((s) => ({
          cropMask: {
            ...s.cropMask,
            [layer]: { ...DEFAULT_CROP_MASK },
          },
          ...pushHistory(s, `Reset crop on ${layer}`),
        })),

      toggleTrackFlag: (id, flag) => {
        const state = get();
        const target = state.tracks.find((t) => t.id === id);
        if (!target) return;
        const snapshot = makeSnapshot(`Toggled ${flag} on ${target.name}`, state);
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
        const snapshot = makeSnapshot(`Updated blend on ${target.name}`, state);
        set({
          tracks: state.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
          past: [...state.past.slice(-(MAX_HISTORY - 1)), snapshot],
          future: [],
        });
      },

      updateLayerPreview: (patch, label = 'Updated preview layer') => {
        const state = get();
        const snapshot = makeSnapshot(label, state);
        set({
          layerPreview: { ...state.layerPreview, ...patch },
          past: [...state.past.slice(-(MAX_HISTORY - 1)), snapshot],
          future: [],
        });
      },

      addSubtitleCue: (start, lengthSec = 3, text = 'New caption line') =>
        set((s) => {
          const cleanStart = Math.max(0, round2(start));
          const cleanEnd = round2(cleanStart + Math.max(0.5, lengthSec));
          const next = [
            ...s.subtitleCues,
            {
              id: `cue-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              start: cleanStart,
              end: cleanEnd,
              text,
            },
          ].sort((a, b) => a.start - b.start);
          return { subtitleCues: next, timedSubsEnabled: true, ...pushHistory(s, 'Added subtitle cue') };
        }),

      updateSubtitleCue: (id, patch) =>
        set((s) => ({
          subtitleCues: s.subtitleCues
            .map((c) => {
              if (c.id !== id) return c;
              const start = patch.start !== undefined ? Math.max(0, round2(patch.start)) : c.start;
              const endRaw = patch.end !== undefined ? round2(patch.end) : c.end;
              const end = Math.max(start + 0.3, endRaw);
              return { ...c, ...patch, start, end };
            })
            .sort((a, b) => a.start - b.start),
          ...pushHistory(s, 'Edited subtitle cue'),
        })),

      removeSubtitleCue: (id) =>
        set((s) => ({ subtitleCues: s.subtitleCues.filter((c) => c.id !== id), ...pushHistory(s, 'Deleted subtitle cue') })),

      clearSubtitleCues: () => set((s) => ({ subtitleCues: [], ...pushHistory(s, 'Cleared subtitles') })),

      setTimedSubsEnabled: (timedSubsEnabled) => set((s) => ({ timedSubsEnabled, ...pushHistory(s, 'Toggled timed subtitles') })),

      selectSegment: (selectedSegmentId) => set({ selectedSegmentId }),

      splitAtTime: (time, totalDuration) => {
        const base = getEffectiveSegments(totalDuration, get().segments);
        const idx = base.findIndex((s) => time >= s.start + 0.2 && time <= s.end - 0.2);
        if (idx === -1) return false;
        const target = base[idx];
        const cut = round2(time);
        const left: ClipSegment = { id: `seg-${Date.now()}-a`, start: round2(target.start), end: cut, deleted: target.deleted };
        const right: ClipSegment = { id: `seg-${Date.now()}-b`, start: cut, end: round2(target.end), deleted: target.deleted };
        set({ segments: [...base.slice(0, idx), left, right, ...base.slice(idx + 1)], selectedSegmentId: right.id, ...pushHistory(get(), 'Split clip') });
        return true;
      },

      trimStartTo: (time, totalDuration) => {
        const base = getEffectiveSegments(totalDuration, get().segments);
        const cut = round2(Math.max(0, Math.min(totalDuration - 0.2, time)));
        const next: ClipSegment[] = [];
        for (const s of base) {
          if (s.end <= cut + 0.05) next.push({ ...s, deleted: true });
          else if (s.start < cut && s.end > cut) {
            next.push({ id: `seg-${Date.now()}-l`, start: round2(s.start), end: cut, deleted: true });
            next.push({ id: `seg-${Date.now()}-r`, start: cut, end: round2(s.end), deleted: s.deleted });
          } else next.push(s);
        }
        if (next.every((s) => s.deleted)) return false;
        set({ segments: next, selectedSegmentId: null, ...pushHistory(get(), 'Trimmed clip') });
        return true;
      },

      trimEndTo: (time, totalDuration) => {
        const base = getEffectiveSegments(totalDuration, get().segments);
        const cut = round2(Math.max(0.2, Math.min(totalDuration, time)));
        const next: ClipSegment[] = [];
        for (const s of base) {
          if (s.start >= cut - 0.05) next.push({ ...s, deleted: true });
          else if (s.start < cut && s.end > cut) {
            next.push({ id: `seg-${Date.now()}-l`, start: round2(s.start), end: cut, deleted: s.deleted });
            next.push({ id: `seg-${Date.now()}-r`, start: cut, end: round2(s.end), deleted: true });
          } else next.push(s);
        }
        if (next.every((s) => s.deleted)) return false;
        set({ segments: next, selectedSegmentId: null, ...pushHistory(get(), 'Trimmed clip') });
        return true;
      },

      toggleSegmentDeleted: (id, totalDuration) => {
        const base = getEffectiveSegments(totalDuration, get().segments);
        const next = base.map((s) => (s.id === id ? { ...s, deleted: !s.deleted } : s));
        if (next.every((s) => s.deleted)) return false;
        set({ segments: next, ...pushHistory(get(), 'Toggled cut segment') });
        return true;
      },

      resetCuts: () => set((s) => ({ segments: [], selectedSegmentId: null, ...pushHistory(s, 'Reset cuts') })),

      undo: () => {
        const state = get();
        if (state.past.length === 0) return;
        const prev = state.past[state.past.length - 1] as FullHistorySnapshot;
        const current = makeSnapshot(prev.label, state);
        set({
          tracks: prev.data.tracks,
          layerPreview: prev.data.layerPreview,
          ...(prev.full ?? {}),
          past: state.past.slice(0, -1),
          future: [current, ...state.future.slice(0, MAX_HISTORY - 1)],
        });
      },

      redo: () => {
        const state = get();
        if (state.future.length === 0) return;
        const next = state.future[0] as FullHistorySnapshot;
        const current = makeSnapshot(next.label, state);
        set({
          tracks: next.data.tracks,
          layerPreview: next.data.layerPreview,
          ...(next.full ?? {}),
          past: [...state.past.slice(-(MAX_HISTORY - 1)), current],
          future: state.future.slice(1),
        });
      },

      resetTimelineDemo: () =>
        set({
          tracks: initialTracks,
          trackOrder: [...DEFAULT_TRACK_ORDER],
          layerPreview: initialLayerPreview,
          textColor: '#FFFFFF',
          subColor: '#FFFFFF',
          captionFont: 'Inter',
          subAnimation: 'none',
          textLayers: [],
          activeTextLayerId: null,
          videoFit: 'contain',
          cropMask: { video: { ...DEFAULT_CROP_MASK }, image: { ...DEFAULT_CROP_MASK } },
          subtitleCues: [],
          timedSubsEnabled: true,
          segments: [],
          selectedSegmentId: null,
          past: [],
          future: [],
        }),
    }),
    {
      name: 'hzf-tv-timeline-v3',
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const clean = (cm?: CropMaskState): CropMaskState => {
          if (!cm) return { ...DEFAULT_CROP_MASK };
          if (cm.cropTop >= 44 && cm.cropBottom >= 44 && cm.cropLeft >= 44 && cm.cropRight >= 44) {
            return { ...DEFAULT_CROP_MASK };
          }
          return cm;
        };
        state.cropMask = {
          video: clean(state.cropMask?.video),
          image: clean(state.cropMask?.image),
        };
        if (!Array.isArray(state.trackOrder) || state.trackOrder.length === 0) {
          state.trackOrder = [...DEFAULT_TRACK_ORDER];
        }
        if (!Array.isArray(state.textLayers)) {
          state.textLayers = [];
        }
      },
      partialize: (state) => ({
        tracks: state.tracks,
        selectedTrackId: state.selectedTrackId,
        trackOrder: state.trackOrder,
        layerPreview: state.layerPreview,
        textColor: state.textColor,
        subColor: state.subColor,
        captionFont: state.captionFont,
        subAnimation: state.subAnimation,
        textLayers: state.textLayers,
        activeTextLayerId: state.activeTextLayerId,
        videoFit: state.videoFit,
        cropMask: state.cropMask,
        subtitleCues: state.subtitleCues,
        timedSubsEnabled: state.timedSubsEnabled,
        segments: state.segments,
      }),
    }
  )
);
