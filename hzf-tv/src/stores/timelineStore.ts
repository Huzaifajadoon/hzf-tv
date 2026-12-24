import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  BlendModeValue,
  HistorySnapshot,
  LayerPreviewState,
  TrackItem,
} from '../types/studio';

export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface ClipSegment {
  id: string;
  start: number;
  end: number;
  deleted?: boolean;
}

const MAX_HISTORY = 100;

export function getEffectiveSegments(totalDuration: number, segments: ClipSegment[]): ClipSegment[] {
  const safeDur = Math.max(0.5, totalDuration);
  if (segments.length === 0) {
    return [{ id: 'seg-full', start: 0, end: safeDur }];
  }
  const clamped: ClipSegment[] = [];
  for (const s of segments) {
    const start = Math.max(0, Math.min(safeDur, s.start));
    const end = Math.max(0, Math.min(safeDur, s.end));
    if (end - start > 0.05) {
      clamped.push({ ...s, start, end });
    }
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

  if (time < firstStart - 0.02) {
    return { time: firstStart, jumped: true, wrapped: false };
  }

  for (const seg of kept) {
    if (time >= seg.start - 0.02 && time < seg.end - 0.02) {
      return { time, jumped: false, wrapped: false };
    }
    if (time < seg.start) {
      return { time: seg.start, jumped: true, wrapped: false };
    }
  }

  if (time >= lastEnd - 0.02) {
    return { time: firstStart, jumped: true, wrapped: true };
  }

  return { time, jumped: false, wrapped: false };
}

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
  subtitleCues: SubtitleCue[];
  timedSubsEnabled: boolean;
  segments: ClipSegment[];
  selectedSegmentId: string | null;
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  selectTrack: (id: string) => void;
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

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const useTimelineStore = create<TimelineState>()(
  persist(
    (set, get) => ({
      tracks: initialTracks,
      selectedTrackId: 'trk-text',
      layerPreview: initialLayerPreview,
      subtitleCues: [],
      timedSubsEnabled: true,
      segments: [],
      selectedSegmentId: null,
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
          return { subtitleCues: next, timedSubsEnabled: true };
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
        })),

      removeSubtitleCue: (id) =>
        set((s) => ({ subtitleCues: s.subtitleCues.filter((c) => c.id !== id) })),

      clearSubtitleCues: () => set({ subtitleCues: [] }),

      setTimedSubsEnabled: (timedSubsEnabled) => set({ timedSubsEnabled }),

      selectSegment: (selectedSegmentId) => set({ selectedSegmentId }),

      splitAtTime: (time, totalDuration) => {
        const base = getEffectiveSegments(totalDuration, get().segments);
        const idx = base.findIndex((s) => time >= s.start + 0.2 && time <= s.end - 0.2);
        if (idx === -1) return false;

        const target = base[idx];
        const cut = round2(time);
        const left: ClipSegment = {
          id: `seg-${Date.now()}-a`,
          start: round2(target.start),
          end: cut,
          deleted: target.deleted,
        };
        const right: ClipSegment = {
          id: `seg-${Date.now()}-b`,
          start: cut,
          end: round2(target.end),
          deleted: target.deleted,
        };
        const next = [...base.slice(0, idx), left, right, ...base.slice(idx + 1)];
        set({ segments: next, selectedSegmentId: right.id });
        return true;
      },

      trimStartTo: (time, totalDuration) => {
        const base = getEffectiveSegments(totalDuration, get().segments);
        const cut = round2(Math.max(0, Math.min(totalDuration - 0.2, time)));
        const next: ClipSegment[] = [];
        for (const s of base) {
          if (s.end <= cut + 0.05) {
            next.push({ ...s, deleted: true });
          } else if (s.start < cut && s.end > cut) {
            next.push({ id: `seg-${Date.now()}-l`, start: round2(s.start), end: cut, deleted: true });
            next.push({ id: `seg-${Date.now()}-r`, start: cut, end: round2(s.end), deleted: s.deleted });
          } else {
            next.push(s);
          }
        }
        if (next.every((s) => s.deleted)) return false;
        set({ segments: next, selectedSegmentId: null });
        return true;
      },

      trimEndTo: (time, totalDuration) => {
        const base = getEffectiveSegments(totalDuration, get().segments);
        const cut = round2(Math.max(0.2, Math.min(totalDuration, time)));
        const next: ClipSegment[] = [];
        for (const s of base) {
          if (s.start >= cut - 0.05) {
            next.push({ ...s, deleted: true });
          } else if (s.start < cut && s.end > cut) {
            next.push({ id: `seg-${Date.now()}-l`, start: round2(s.start), end: cut, deleted: s.deleted });
            next.push({ id: `seg-${Date.now()}-r`, start: cut, end: round2(s.end), deleted: true });
          } else {
            next.push(s);
          }
        }
        if (next.every((s) => s.deleted)) return false;
        set({ segments: next, selectedSegmentId: null });
        return true;
      },

      toggleSegmentDeleted: (id, totalDuration) => {
        const base = getEffectiveSegments(totalDuration, get().segments);
        const next = base.map((s) => (s.id === id ? { ...s, deleted: !s.deleted } : s));
        if (next.every((s) => s.deleted)) return false;
        set({ segments: next });
        return true;
      },

      resetCuts: () => set({ segments: [], selectedSegmentId: null }),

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
          subtitleCues: [],
          timedSubsEnabled: true,
          segments: [],
          selectedSegmentId: null,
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
        subtitleCues: state.subtitleCues,
        timedSubsEnabled: state.timedSubsEnabled,
        segments: state.segments,
      }),
    }
  )
);
