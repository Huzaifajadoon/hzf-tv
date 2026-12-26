import {
  ArrowDown,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Eye,
  EyeOff,
  Flag,
  Gauge,
  Image as ImageIcon,
  Layers,
  Link2,
  Lock,
  Magnet,
  Maximize2,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  Unlink2,
  Unlock,
  Video,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useKeyframeStore } from '../../stores/keyframeStore';
import type { KeyframeProp, KeyframeTarget } from '../../stores/keyframeStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { getEffectiveSegments, useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';

interface ActiveTrackRow {
  rowKey: string;
  target: KeyframeTarget;
  label: string;
  subTag: string;
  color: string;
  previewText: string;
  isEmpty?: boolean;
  isCustom?: boolean;
  isAudio?: boolean;
  emptyAction?: () => void;
  cueBlocks?: { id: string; start: number; end: number; text: string }[];
  canSplitSegments?: boolean;
  filmstrip?: string[];
  waveform?: number[];
}

interface CustomLayer {
  id: string;
  type: 'video' | 'image' | 'audio';
  name: string;
  color: string;
  startSec: number;
  durationSec: number;
}

interface TimelineMarker {
  id: string;
  time: number;
  label: string;
}

interface ContextMenuState {
  row: ActiveTrackRow;
  segId?: string;
  x: number;
  y: number;
}

type PlacementPosition = 'end' | 'start' | 'playhead' | 'marker' | 'above' | 'below' | 'replace';
type MediaKind = 'video' | 'image' | 'audio';

const PROP_LABELS: Record<string, string> = {
  scale: 'Zoom',
  x: 'X',
  y: 'Y',
  rotate: 'Rotate',
  opacity: 'Opacity',
  volume: 'Volume',
};

const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const STORAGE_OFFSETS_KEY = 'hzf-tv-clip-offsets-v1';
const STORAGE_MARKERS_KEY = 'hzf-tv-markers-v1';
const STORAGE_ORDER_KEY = 'hzf-tv-track-order-v4';
const STORAGE_CUSTOM_LAYERS_KEY = 'hzf-tv-custom-layers-v1';

// Blackish translucent Liquid Glass for popovers/modals: keeps glass aesthetic while staying razor-sharp
const GLASS_MODAL: React.CSSProperties = {
  backgroundColor: 'rgba(10, 10, 14, 0.88)',
  backdropFilter: 'blur(30px) saturate(140%)',
  WebkitBackdropFilter: 'blur(30px) saturate(140%)',
  border: '1px solid rgba(255, 255, 255, 0.24)',
  borderRadius: '20px',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18), 0 24px 60px rgba(0, 0, 0, 0.78)',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch { /* ignore */ }
  return fallback;
}

function saveJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

function formatTimecode(sec: number, fps: number): string {
  const s = Math.max(0, sec);
  const frame = Math.floor(s * Math.max(1, fps));
  return `F${frame} · ${s.toFixed(1)}s`;
}

function colorForKind(type: MediaKind): string {
  if (type === 'video') return '#FFFFFF';
  if (type === 'audio') return '#30D158';
  return '#A1A1AA';
}

export function SmartTimeline() {
  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);
  const setActiveMedia = useProjectStore((s) => s.setActiveMedia);

  const tracks = useTimelineStore((s) => s.tracks);
  const preview = useTimelineStore((s) => s.layerPreview);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);
  const textLayers = useTimelineStore((s) => s.textLayers);
  const segments = useTimelineStore((s) => s.segments);
  const selectedSegmentId = useTimelineStore((s) => s.selectedSegmentId);
  const selectTrack = useTimelineStore((s) => s.selectTrack);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);
  const selectSegment = useTimelineStore((s) => s.selectSegment);
  const splitAtTime = useTimelineStore((s) => s.splitAtTime);
  const trimStartTo = useTimelineStore((s) => s.trimStartTo);
  const trimEndTo = useTimelineStore((s) => s.trimEndTo);
  const toggleSegmentDeleted = useTimelineStore((s) => s.toggleSegmentDeleted);
  const resetSegments = useTimelineStore((s) => s.resetSegments);
  const addTextLayer = useTimelineStore((s) => s.addTextLayer);
  const addSubtitleCue = useTimelineStore((s) => s.addSubtitleCue);

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const addKeyframe = useKeyframeStore((s) => s.addKeyframe);
  const removeKeyframe = useKeyframeStore((s) => s.removeKeyframe);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const playbackRate = usePlaybackStore((s) => s.playbackRate);
  const setPlaybackRate = usePlaybackStore((s) => s.setPlaybackRate);
  const setTime = usePlaybackStore((s) => s.setTime);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const fps = usePlaybackStore((s) => s.fps);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const lanesRef = useRef<HTMLDivElement | null>(null);
  const longPressRef = useRef<number | null>(null);
  const clipDragRef = useRef<{
    rowKey: string;
    isCustom: boolean;
    target: KeyframeTarget;
    startX: number;
    startY: number;
    origOffset: number;
    origLinkedOffset?: number;
  } | null>(null);

  const [tip, setTip] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>('video');
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState | null>(null);
  const [placeKind, setPlaceKind] = useState<MediaKind>('video');
  const [dragVerticalHint, setDragVerticalHint] = useState<'up' | 'down' | null>(null);

  const [zoom, setZoom] = useState(1);
  const [avLinked, setAvLinked] = useState(true);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [markers, setMarkers] = useState<TimelineMarker[]>(() => loadJson(STORAGE_MARKERS_KEY, []));
  const [clipOffsets, setClipOffsets] = useState<Record<string, number>>(() => loadJson(STORAGE_OFFSETS_KEY, {}));
  const [customLayers, setCustomLayers] = useState<CustomLayer[]>(() => loadJson(STORAGE_CUSTOM_LAYERS_KEY, []));
  // Visual layers FIRST (top), Sound layers ALWAYS at the bottom
  const [rowOrder, setRowOrder] = useState<string[]>(() =>
    loadJson(STORAGE_ORDER_KEY, ['subtitle', 'text', 'image', 'video', 'audio']),
  );

  const [kfOpenRow, setKfOpenRow] = useState<string | null>(null);
  const [kfPropFilter, setKfPropFilter] = useState<string>('all');

  const totalDur = Math.max(1, duration || 15);
  const playheadPct = Math.max(0, Math.min(100, (currentTime / totalDur) * 100));
  const allSegments = getEffectiveSegments(totalDur, segments);
  const selectedSegment = allSegments.find((s) => s.id === selectedSegmentId) ?? null;
  const hasCuts = segments.length > 0;

  const basePxPerSec = 48;
  const laneWidthPx = Math.round(Math.max(240, totalDur * basePxPerSec * zoom));

  const flashTip = (msg: string) => {
    setTip(msg);
    window.setTimeout(() => setTip((prev) => (prev === msg ? null : prev)), 2500);
  };

  const trackIdForTarget = (target: KeyframeTarget): string | null => {
    if (target === 'video') return 'trk-video';
    if (target === 'audio') return 'trk-audio';
    if (target === 'image') return 'trk-image';
    if (target === 'text') return 'trk-text';
    if (target === 'subtitle') return 'trk-subtitle';
    return null;
  };

  const handleFit = () => {
    const viewW = Math.max(200, (scrollRef.current?.clientWidth ?? 320) - 56);
    const exactZoom = Math.max(0.25, Math.min(6, viewW / Math.max(1, totalDur * basePxPerSec)));
    setZoom(Number(exactZoom.toFixed(2)));
    if (scrollRef.current) scrollRef.current.scrollLeft = 0;
    flashTip('Fitted entire timeline to screen');
  };

  const applySnap = (rawSec: number): number => {
    if (!snapEnabled) return Math.max(0, Math.min(totalDur, rawSec));
    const threshold = Math.max(0.08, 0.25 / zoom);
    const snapTargets = [
      0,
      totalDur,
      ...allSegments.flatMap((s) => [s.start, s.end]),
      ...markers.map((m) => m.time),
    ];
    for (const target of snapTargets) {
      if (Math.abs(rawSec - target) <= threshold) return target;
    }
    return Math.max(0, Math.min(totalDur, rawSec));
  };

  const scrubAt = (clientX: number) => {
    const el = lanesRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setTime(applySnap(pct * totalDur));
  };

  const setOffsetForRow = (rowKey: string, nextSec: number, linkedRowKey?: string, linkedNextSec?: number) => {
    const clamp = (v: number) => Math.max(-totalDur * 0.8, Math.min(totalDur * 0.8, Number(v.toFixed(2))));
    setClipOffsets((prev) => {
      const updated = { ...prev, [rowKey]: clamp(nextSec) };
      if (linkedRowKey && typeof linkedNextSec === 'number') {
        updated[linkedRowKey] = clamp(linkedNextSec);
      }
      saveJson(STORAGE_OFFSETS_KEY, updated);
      return updated;
    });
  };

  const removeCustomLayer = (id: string) => {
    setCustomLayers((prev) => {
      const next = prev.filter((l) => l.id !== id);
      saveJson(STORAGE_CUSTOM_LAYERS_KEY, next);
      return next;
    });
    setRowOrder((prev) => {
      const next = prev.filter((k) => k !== id);
      saveJson(STORAGE_ORDER_KEY, next);
      return next;
    });
    if (selectedKey === id) setSelectedKey('video');
    flashTip('Removed layer');
  };

  const removeMediaFromTimeline = (kind: MediaKind) => {
    setActiveMedia(kind, null);
    flashTip(`Removed ${kind} from timeline (still saved in Media Bin)`);
  };

  const createCustomLayer = (type: MediaKind, place: 'above' | 'below', startSec: number) => {
    const id = `custom-${type}-${Date.now()}`;
    const newLayer: CustomLayer = {
      id,
      type,
      name: `New ${type === 'image' ? 'photo' : type} clip`,
      color: colorForKind(type),
      startSec: Math.max(0, Math.min(totalDur, Number(startSec.toFixed(2)))),
      durationSec: Math.min(5, Math.max(1.5, totalDur * 0.35)),
    };
    setCustomLayers((prev) => {
      const next = [...prev, newLayer];
      saveJson(STORAGE_CUSTOM_LAYERS_KEY, next);
      return next;
    });
    setRowOrder((prev) => {
      const next = place === 'above' ? [id, ...prev.filter((k) => k !== id)] : [...prev.filter((k) => k !== id), id];
      saveJson(STORAGE_ORDER_KEY, next);
      return next;
    });
    setSelectedKey(id);
    flashTip(`Added new ${type === 'audio' ? 'Sound' : 'Layer'} ${place}`);
  };

  const handleSmartPlace = (kind: MediaKind, pos: PlacementPosition) => {
    setAddMenuOpen(false);
    const nearestMarker = markers.length
      ? markers.reduce((best, m) => (Math.abs(m.time - currentTime) < Math.abs(best.time - currentTime) ? m : best), markers[0])
      : null;

    if (pos === 'replace') {
      setMobileTab('media');
      flashTip(`Import a ${kind} to replace active clip`);
      return;
    }

    if (pos === 'above' || pos === 'below') {
      createCustomLayer(kind, pos, currentTime);
      return;
    }

    const targetTime =
      pos === 'start'
        ? 0
        : pos === 'end'
          ? totalDur
          : pos === 'marker' && nearestMarker
            ? nearestMarker.time
            : currentTime;

    if (pos === 'marker' && !nearestMarker) {
      flashTip('No markers yet — tap Mark first to drop a marker pin');
      return;
    }

    setTime(targetTime);
    setOffsetForRow(kind, pos === 'end' ? Math.max(0, totalDur - 3) : pos === 'start' ? 0 : targetTime);
    setSelectedKey(kind);
    flashTip(`Ready to place ${kind} at ${pos === 'end' ? 'End' : pos === 'start' ? 'Start' : pos === 'marker' ? `Marker (${targetTime.toFixed(1)}s)` : `${targetTime.toFixed(1)}s`}`);
    setMobileTab('media');
  };

  const selectLayerRow = (row: ActiveTrackRow) => {
    setSelectedKey(row.rowKey);
    const trackId = trackIdForTarget(row.target);
    if (trackId) selectTrack(trackId);
    window.dispatchEvent(new CustomEvent('hzf-select-layer', { detail: row.target }));
  };

  const openContextMenu = (row: ActiveTrackRow, clientX: number, clientY: number, segId?: string) => {
    selectLayerRow(row);
    if (segId) selectSegment(segId);
    setCtxMenu({ row, segId, x: Math.min(clientX, window.innerWidth - 210), y: Math.min(clientY, window.innerHeight - 320) });
  };

  const startLongPress = (row: ActiveTrackRow, clientX: number, clientY: number, segId?: string) => {
    if (longPressRef.current) window.clearTimeout(longPressRef.current);
    longPressRef.current = window.setTimeout(() => openContextMenu(row, clientX, clientY, segId), 520);
  };

  const cancelLongPress = () => {
    if (longPressRef.current) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const moveRow = (rowKey: string, dir: -1 | 1) => {
    setRowOrder((prev) => {
      const current = [...prev];
      const idx = current.indexOf(rowKey);
      if (idx === -1) return prev;
      const next = idx + dir;
      if (next < 0 || next >= current.length) return prev;
      const [item] = current.splice(idx, 1);
      current.splice(next, 0, item);
      saveJson(STORAGE_ORDER_KEY, current);
      return current;
    });
  };

  const handleAddMarker = () => {
    const t = Number(currentTime.toFixed(2));
    const existing = markers.find((m) => Math.abs(m.time - t) < 0.15);
    if (existing) {
      const next = markers.filter((m) => m.id !== existing.id);
      setMarkers(next);
      saveJson(STORAGE_MARKERS_KEY, next);
      flashTip(`Removed marker at ${t.toFixed(1)}s`);
      return;
    }
    const next = [...markers, { id: `mk-${Date.now()}`, time: t, label: `M${markers.length + 1}` }];
    setMarkers(next);
    saveJson(STORAGE_MARKERS_KEY, next);
    flashTip(`Added marker at ${t.toFixed(1)}s`);
  };

  const localVideos = assets.filter((a) => a.type === 'video' && a.isLocal && a.objectUrl);
  const localImages = assets.filter((a) => a.type === 'image' && a.isLocal && a.objectUrl);
  const localAudios = assets.filter((a) => a.type === 'audio' && a.isLocal && a.objectUrl);

  const activeVideo = activeVideoId ? localVideos.find((a) => a.id === activeVideoId) : undefined;
  const activeImage = activeImageId ? localImages.find((a) => a.id === activeImageId) : undefined;
  const activeAudio = activeAudioId ? localAudios.find((a) => a.id === activeAudioId) : undefined;

  const hasText = Boolean(
    preview.sampleText &&
      preview.sampleText.trim().length > 0 &&
      preview.sampleText !== 'TITLE TEXT',
  );

  // Build visual rows first, then sound rows ALWAYS last
  const visualRowsRaw: Omit<ActiveTrackRow, 'label'>[] = [];
  const audioRowsRaw: Omit<ActiveTrackRow, 'label'>[] = [];

  if (subtitleCues.length > 0 || (preview.subtitleText && preview.subtitleText !== 'Type your subtitle here')) {
    visualRowsRaw.push({
      rowKey: 'subtitle',
      target: 'subtitle',
      subTag: 'Subs',
      color: '#FFD60A',
      previewText: subtitleCues.length > 0 ? `${subtitleCues.length} caption${subtitleCues.length > 1 ? 's' : ''}` : preview.subtitleText,
      cueBlocks: subtitleCues.map((c) => ({ id: c.id, start: c.start, end: c.end, text: c.text })),
    });
  }

  if (hasText || textLayers.length > 0) {
    visualRowsRaw.push({
      rowKey: 'text',
      target: 'text',
      subTag: 'Text',
      color: '#FF9F0A',
      previewText: hasText ? preview.sampleText.trim() : textLayers[0]?.text || 'Text layer',
      canSplitSegments: true,
    });
  }

  if (activeImage) {
    visualRowsRaw.push({
      rowKey: 'image',
      target: 'image',
      subTag: 'Photo',
      color: '#BF5AF2',
      previewText: activeImage.name || 'Photo',
      canSplitSegments: true,
      filmstrip: activeImage.objectUrl ? [activeImage.objectUrl, activeImage.objectUrl, activeImage.objectUrl, activeImage.objectUrl] : undefined,
    });
  }

  visualRowsRaw.push(
    activeVideo
      ? {
          rowKey: 'video',
          target: 'video',
          subTag: 'Video',
          color: '#FFFFFF',
          previewText: activeVideo.name || 'Video clip',
          canSplitSegments: true,
          filmstrip: activeVideo.filmstrip,
        }
      : {
          rowKey: 'video',
          target: 'video',
          subTag: 'Empty',
          color: '#FFFFFF',
          previewText: 'Tap to add video',
          isEmpty: true,
          emptyAction: () => setMobileTab('media'),
        },
  );

  audioRowsRaw.push(
    activeAudio || activeVideo
      ? {
          rowKey: 'audio',
          target: 'audio',
          subTag: activeAudio ? 'Audio' : 'Linked',
          color: '#30D158',
          previewText: activeAudio ? activeAudio.name || 'Audio track' : `${activeVideo?.name || 'Video'} (audio)`,
          canSplitSegments: true,
          isAudio: true,
          waveform: activeAudio?.waveform ?? activeVideo?.waveform,
        }
      : {
          rowKey: 'audio',
          target: 'audio',
          subTag: 'Empty',
          color: '#30D158',
          previewText: 'Tap to add sound',
          isEmpty: true,
          isAudio: true,
          emptyAction: () => setMobileTab('media'),
        },
  );

  for (const cl of customLayers) {
    const item = {
      rowKey: cl.id,
      target: cl.type,
      subTag: cl.type === 'image' ? 'Photo' : cl.type === 'audio' ? 'Audio' : 'Video',
      color: cl.color,
      previewText: cl.name,
      isCustom: true,
      isAudio: cl.type === 'audio',
    };
    if (cl.type === 'audio') audioRowsRaw.push(item);
    else visualRowsRaw.push(item);
  }

  // Sort within visual group, then sound group ALWAYS at the bottom
  const sortGroup = (items: Omit<ActiveTrackRow, 'label'>[]) =>
    [...items].sort((a, b) => {
      const ia = rowOrder.indexOf(a.rowKey);
      const ib = rowOrder.indexOf(b.rowKey);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  const rows: ActiveTrackRow[] = useMemo(() => {
    const vis = sortGroup(visualRowsRaw).map((r, i, arr) => ({
      ...r,
      label: `Layer ${arr.length - i}`,
    }));
    const aud = sortGroup(audioRowsRaw).map((r, i) => ({
      ...r,
      label: `Sound ${i + 1}`,
    }));
    return [...vis, ...aud];
  }, [visualRowsRaw, audioRowsRaw, rowOrder]);

  const ticks = useMemo(() => {
    const step = zoom >= 4 ? 0.5 : zoom >= 2 ? 1 : zoom >= 0.8 ? 2 : 5;
    const out: { sec: number; pct: number; label: string }[] = [];
    for (let s = 0; s <= totalDur; s += step) {
      out.push({ sec: s, pct: (s / totalDur) * 100, label: `${Number(s.toFixed(1))}s` });
    }
    return out;
  }, [totalDur, zoom]);

  const selRow = rows.find((r) => r.rowKey === selectedKey) ?? null;
  const selRowKfs = selRow ? keyframes.filter((k) => k.target === selRow.target) : [];
  const selRowProps = Array.from(new Set(selRowKfs.map((k) => k.prop)));
  const visibleSelKfs = kfPropFilter === 'all' ? selRowKfs : selRowKfs.filter((k) => k.prop === kfPropFilter);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-2.5 text-xs text-white">
      {/* Row 1: Pro Transport & Edit Toolbar */}
      <div className="hzf-glass-card relative flex shrink-0 flex-wrap items-center gap-1 px-2 py-1.5">
        <button type="button" onClick={() => setTime(0)} title="Jump to start" className="hzf-glass-pill flex h-7 w-7 cursor-pointer items-center justify-center text-white">
          <SkipBack className="h-3 w-3" />
        </button>
        <button type="button" onClick={() => setTime(Math.max(0, currentTime - 0.1))} title="Back 0.1s" className="hzf-glass-pill flex h-7 w-6 cursor-pointer items-center justify-center text-white">
          <ChevronLeft className="h-3 w-3" />
        </button>
        <button type="button" onClick={togglePlay} className="hzf-glass-pill-active inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full" aria-label={isPlaying ? 'Pause' : 'Play'}>
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
        </button>
        <button type="button" onClick={() => setTime(Math.min(totalDur, currentTime + 0.1))} title="Forward 0.1s" className="hzf-glass-pill flex h-7 w-6 cursor-pointer items-center justify-center text-white">
          <ChevronRight className="h-3 w-3" />
        </button>
        <button type="button" onClick={() => setTime(totalDur)} title="Jump to end" className="hzf-glass-pill flex h-7 w-7 cursor-pointer items-center justify-center text-white">
          <SkipForward className="h-3 w-3" />
        </button>

        <span className="ml-1 font-mono text-[10px] font-semibold tabular-nums text-white/80">
          {formatTimecode(currentTime, fps)} / {totalDur.toFixed(1)}s
        </span>

        <div className="ml-auto flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const ok = splitAtTime(currentTime, totalDur);
              flashTip(ok ? `Split at ${currentTime.toFixed(1)}s — tap + between pieces for transition` : 'Move playhead inside a clip to split');
            }}
            className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold text-white"
          >
            <Scissors className="h-3 w-3" /> Split
          </button>
          <button
            type="button"
            onClick={() => {
              const ok = trimStartTo(currentTime, totalDur);
              flashTip(ok ? 'Trimmed start' : 'Cannot trim everything');
            }}
            className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold text-white"
          >
            <ArrowLeftToLine className="h-3 w-3" /> Start
          </button>
          <button
            type="button"
            onClick={() => {
              const ok = trimEndTo(currentTime, totalDur);
              flashTip(ok ? 'Trimmed end' : 'Cannot trim everything');
            }}
            className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold text-white"
          >
            <ArrowRightToLine className="h-3 w-3" /> End
          </button>
          <button
            type="button"
            onClick={() => {
              setAvLinked((v) => !v);
              flashTip(avLinked ? 'Unlinked — move Layer & Sound separately' : 'Linked — Layer & Sound move together');
            }}
            className={`inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold ${avLinked ? 'hzf-glass-pill-active' : 'hzf-glass-pill text-white'}`}
          >
            {avLinked ? <Link2 className="h-3 w-3" /> : <Unlink2 className="h-3 w-3" />}
            {avLinked ? 'Linked' : 'Unlinked'}
          </button>
          <button
            type="button"
            onClick={() => {
              setSnapEnabled((v) => !v);
              flashTip(snapEnabled ? 'Snap Off' : 'Snap On');
            }}
            className={`inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold ${snapEnabled ? 'hzf-glass-pill-active' : 'hzf-glass-pill text-white'}`}
          >
            <Magnet className="h-3 w-3" /> Snap
          </button>
          <button type="button" onClick={handleAddMarker} className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold text-white">
            <Flag className="h-3 w-3" /> Mark
          </button>
          <button
            type="button"
            onClick={() => { setSpeedMenuOpen((v) => !v); setAddMenuOpen(false); }}
            className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold text-white"
          >
            <Gauge className="h-3 w-3" /> {playbackRate}×
          </button>
          <button
            type="button"
            onClick={() => { setAddMenuOpen((v) => !v); setSpeedMenuOpen(false); }}
            className="hzf-glass-pill-active inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[10px] font-bold"
          >
            <Plus className="h-3 w-3" /> Place / Add
          </button>
          {selectedSegment && (
            <button
              type="button"
              onClick={() => {
                const ok = toggleSegmentDeleted(selectedSegment.id, totalDur);
                flashTip(ok ? (selectedSegment.deleted ? 'Restored piece' : 'Cut piece') : 'Keep at least one piece');
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-red-500/90 px-2.5 py-1 text-[10px] font-semibold text-white"
            >
              {selectedSegment.deleted ? <Undo2 className="h-3 w-3" /> : <Trash2 className="h-3 w-3" />}
              {selectedSegment.deleted ? 'Restore' : 'Cut'}
            </button>
          )}
          {hasCuts && (
            <button type="button" onClick={() => { resetSegments(); flashTip('Reset all splits & cuts'); }} className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold text-white" title="Reset cuts">
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Zoom + Working Fit + Keyframes + Full Unclipped Edit Layer Button */}
      <div className="hzf-glass-card flex shrink-0 flex-wrap items-center justify-between gap-2 px-2.5 py-1.5">
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.25).toFixed(2))))} className="hzf-glass-pill flex h-6 w-6 cursor-pointer items-center justify-center text-white" title="Zoom out">
            <ZoomOut className="h-3 w-3" />
          </button>
          <input type="range" min={0.25} max={6} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-24 sm:w-32" aria-label="Timeline zoom" />
          <button type="button" onClick={() => setZoom((z) => Math.min(6, Number((z + 0.25).toFixed(2))))} className="hzf-glass-pill flex h-6 w-6 cursor-pointer items-center justify-center text-white" title="Zoom in">
            <ZoomIn className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={handleFit}
            className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 whitespace-nowrap px-2.5 py-1 text-[10px] font-semibold text-white"
          >
            <Maximize2 className="h-2.5 w-2.5" /> Fit ({Math.round(zoom * 100)}%)
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {selRow && (
            <>
              <button
                type="button"
                onClick={() => setKfOpenRow((prev) => (prev === selRow.rowKey ? null : selRow.rowKey))}
                className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap px-2.5 py-1 text-[10px] font-semibold ${kfOpenRow === selRow.rowKey ? 'hzf-glass-pill-active' : 'hzf-glass-pill text-white'}`}
              >
                <Diamond className="h-2.5 w-2.5" /> KF ({selRowKfs.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  const defaultProp: KeyframeProp = selRow.target === 'audio' ? 'volume' : 'scale';
                  addKeyframe(selRow.target, defaultProp, currentTime, defaultProp === 'scale' ? 1 : 100, 'easeInOut');
                  setKfOpenRow(selRow.rowKey);
                  flashTip(`Added ${PROP_LABELS[defaultProp]} keyframe`);
                }}
                className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 whitespace-nowrap px-2 py-1 text-[10px] font-semibold text-white"
              >
                +◆
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setMobileTab('inspector')}
            className="hzf-glass-pill-active inline-flex cursor-pointer items-center gap-1 whitespace-nowrap px-3 py-1 text-[10px] font-bold"
          >
            <SlidersHorizontal className="h-3 w-3" /> Edit Layer
          </button>
        </div>
      </div>

      {/* Live Vertical Drag Hint */}
      {dragVerticalHint && (
        <div
          className="shrink-0 rounded-full px-3 py-1 text-center text-[10px] font-bold text-white"
          style={{ backgroundColor: dragVerticalHint === 'up' ? 'rgba(255,255,255,0.22)' : 'rgba(255,69,58,0.35)' }}
        >
          {dragVerticalHint === 'up'
            ? '↑ Release to create a NEW layer above'
            : '↓ Release to remove/merge custom layer downward'}
        </div>
      )}

      {/* Selected Row Keyframe Strip */}
      {selRow && kfOpenRow === selRow.rowKey && (
        <div className="hzf-glass-card flex flex-col gap-1.5 p-2">
          <div className="flex flex-wrap items-center gap-1 text-[9.5px]">
            <span className="font-semibold text-white">{selRow.label} Keyframes:</span>
            <button type="button" onClick={() => setKfPropFilter('all')} className={`cursor-pointer px-2 py-0.5 ${kfPropFilter === 'all' ? 'hzf-glass-pill-active' : 'hzf-glass-pill text-white'}`}>
              All ({selRowKfs.length})
            </button>
            {selRowProps.map((prop) => (
              <button key={prop} type="button" onClick={() => setKfPropFilter(prop)} className={`cursor-pointer px-2 py-0.5 ${kfPropFilter === prop ? 'hzf-glass-pill-active' : 'hzf-glass-pill text-white'}`}>
                {PROP_LABELS[prop] ?? prop}
              </button>
            ))}
          </div>
          {visibleSelKfs.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {[...visibleSelKfs].sort((a, b) => a.time - b.time).map((kf) => (
                <div key={kf.id} className="inline-flex items-center gap-1 rounded-full border border-[#FFD60A]/50 bg-[#FFD60A]/15 py-0.5 pl-2 pr-1 text-[9.5px] font-semibold text-[#FFE566]">
                  <button type="button" onClick={() => setTime(kf.time)} className="cursor-pointer">
                    ◆ {PROP_LABELS[kf.prop] ?? kf.prop} · {kf.time.toFixed(1)}s
                  </button>
                  <button type="button" onClick={() => removeKeyframe(kf.id)} className="cursor-pointer rounded-full p-0.5 opacity-80 hover:opacity-100">
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tip && (
        <div className="shrink-0 rounded-full bg-white/15 px-3 py-1 text-center text-[10px] font-semibold text-white">
          {tip}
        </div>
      )}

      {/* Multi-Track Timeline: Visual Layers on Top, Sound Layers Always at Bottom */}
      <div className="hzf-glass-card flex items-start gap-2 p-2.5">
        {/* Fixed Left Track Headers */}
        <div className="flex w-[112px] shrink-0 flex-col gap-1.5 pt-5">
          {rows.map((row, idx) => {
            const trackId = trackIdForTarget(row.target);
            const trk = trackId ? tracks.find((t) => t.id === trackId) : undefined;
            const custom = row.isCustom ? customLayers.find((l) => l.id === row.rowKey) : undefined;
            const isSel = selectedKey === row.rowKey;
            return (
              <div
                key={`lbl-${row.rowKey}`}
                onClick={() => selectLayerRow(row)}
                onContextMenu={(e) => { e.preventDefault(); openContextMenu(row, e.clientX, e.clientY); }}
                className="flex h-12 cursor-pointer flex-col justify-center rounded-xl px-2 transition-colors"
                style={{
                  backgroundColor: isSel ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.04)',
                  border: isSel ? '1px solid #FFFFFF' : '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[10.5px] font-bold text-white">{row.label}</span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {custom ? (
                      <button type="button" onClick={(e) => { e.stopPropagation(); removeCustomLayer(custom.id); }} className="cursor-pointer rounded p-0.5 text-red-400 hover:bg-white/10" title="Remove layer">
                        <X className="h-3 w-3" />
                      </button>
                    ) : (
                      <>
                        {row.rowKey === 'audio' && trk && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleTrackFlag(trk.id, 'muted');
                              if (avLinked) toggleTrackFlag('trk-video', 'muted');
                            }}
                            className="cursor-pointer rounded p-0.5 hover:bg-white/10"
                            style={{ color: trk.muted ? '#FF453A' : '#FFFFFF' }}
                          >
                            {trk.muted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                          </button>
                        )}
                        {trk && row.rowKey !== 'audio' && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); toggleTrackFlag(trk.id, 'hidden'); }}
                            className="cursor-pointer rounded p-0.5 hover:bg-white/10"
                            style={{ color: trk.hidden ? '#FF9F0A' : '#FFFFFF' }}
                          >
                            {trk.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                          </button>
                        )}
                        {trk && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); toggleTrackFlag(trk.id, 'locked'); }}
                            className="cursor-pointer rounded p-0.5 hover:bg-white/10"
                            style={{ color: trk.locked ? '#FFD60A' : 'rgba(255,255,255,0.75)' }}
                          >
                            {trk.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                          </button>
                        )}
                      </>
                    )}
                    <div className="flex flex-col">
                      <button type="button" disabled={idx === 0} onClick={(e) => { e.stopPropagation(); moveRow(row.rowKey, -1); }} className="cursor-pointer text-white/70 hover:text-white disabled:opacity-20">
                        <ArrowUp className="h-2.5 w-2.5" />
                      </button>
                      <button type="button" disabled={idx === rows.length - 1} onClick={(e) => { e.stopPropagation(); moveRow(row.rowKey, 1); }} className="cursor-pointer text-white/70 hover:text-white disabled:opacity-20">
                        <ArrowDown className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  </div>
                </div>
                <span className="text-[8.5px] font-medium" style={{ color: row.isAudio ? '#30D158' : 'rgba(255,255,255,0.58)' }}>
                  {row.subTag}
                </span>
              </div>
            );
          })}
        </div>

        {/* Scrollable Right Timeline Canvas + Trailing "+" Button */}
        <div
          ref={scrollRef}
          className="flex min-w-0 flex-1 items-start gap-2 overflow-x-auto overflow-y-hidden pb-1"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div
            ref={lanesRef}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.ruler === '1') {
                e.currentTarget.setPointerCapture(e.pointerId);
                scrubAt(e.clientX);
              }
            }}
            onPointerMove={(e) => {
              if (clipDragRef.current) {
                const deltaX = e.clientX - clipDragRef.current.startX;
                const deltaY = e.clientY - clipDragRef.current.startY;
                if (deltaY < -36) setDragVerticalHint('up');
                else if (deltaY > 36) setDragVerticalHint('down');
                else setDragVerticalHint(null);

                const deltaSec = (deltaX / Math.max(1, laneWidthPx)) * totalDur;
                const rk = clipDragRef.current.rowKey;
                const linkedKey = avLinked && (rk === 'video' || rk === 'audio')
                  ? (rk === 'video' ? 'audio' : 'video')
                  : undefined;
                setOffsetForRow(
                  rk,
                  clipDragRef.current.origOffset + deltaSec,
                  linkedKey,
                  linkedKey ? (clipDragRef.current.origLinkedOffset ?? 0) + deltaSec : undefined,
                );
                return;
              }
              if (e.buttons === 1) scrubAt(e.clientX);
            }}
            onPointerUp={(e) => {
              if (clipDragRef.current) {
                const deltaY = e.clientY - clipDragRef.current.startY;
                const dragged = clipDragRef.current;
                clipDragRef.current = null;
                setDragVerticalHint(null);
                if (deltaY < -36) {
                  const kind: MediaKind = dragged.target === 'audio' ? 'audio' : dragged.target === 'image' ? 'image' : 'video';
                  createCustomLayer(kind, 'above', currentTime);
                } else if (deltaY > 36 && dragged.isCustom) {
                  removeCustomLayer(dragged.rowKey);
                }
              }
            }}
            onPointerCancel={() => {
              clipDragRef.current = null;
              setDragVerticalHint(null);
            }}
            className="relative flex shrink-0 flex-col gap-1.5 select-none"
            style={{ width: `${laneWidthPx}px`, minWidth: 'calc(100% - 52px)' }}
          >
            {/* Time Ruler + Marker Pins */}
            <div data-ruler="1" onClick={(e) => scrubAt(e.clientX)} className="relative h-5 w-full cursor-pointer border-b border-white/15">
              {ticks.map((tk) => (
                <div key={tk.label} className="pointer-events-none absolute top-0 flex flex-col items-start" style={{ left: `${tk.pct}%` }}>
                  <span className="whitespace-nowrap pl-0.5 text-[9px] tabular-nums text-white/60">
                    {tk.label}
                  </span>
                  <span className="h-1.5 w-px bg-white/30" />
                </div>
              ))}
              {markers.map((mk) => (
                <button
                  key={mk.id}
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setTime(mk.time); }}
                  title={`Marker ${mk.label} (${mk.time.toFixed(1)}s)`}
                  className="absolute top-0 z-20 -translate-x-1/2 cursor-pointer rounded-b bg-[#FFD60A] px-1 text-[8px] font-bold text-black"
                  style={{ left: `${(mk.time / totalDur) * 100}%` }}
                >
                  {mk.label}
                </button>
              ))}
            </div>

            {/* Track Lanes — clip box + border + frames move together as ONE solid unit */}
            {rows.map((row) => {
              const isSel = selectedKey === row.rowKey;
              const offsetSec = clipOffsets[row.rowKey] ?? 0;
              const offsetPx = (offsetSec / totalDur) * laneWidthPx;
              const showBarKfs = kfOpenRow === row.rowKey;
              const barKfs = showBarKfs
                ? keyframes.filter((k) => k.target === row.target && (kfPropFilter === 'all' || k.prop === kfPropFilter))
                : [];

              return (
                <div
                  key={row.rowKey}
                  className="relative flex h-12 w-full items-center"
                >
                  {row.isEmpty ? (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => row.emptyAction?.()}
                      className="flex h-full w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-dashed border-white/25 bg-white/[0.04] text-[10px] font-medium text-white/70 hover:bg-white/[0.08]"
                    >
                      <Plus className="h-3 w-3" /> {row.previewText}
                    </button>
                  ) : (
                    <div
                      onClick={() => selectLayerRow(row)}
                      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); openContextMenu(row, e.clientX, e.clientY); }}
                      onTouchStart={(e) => { const t = e.touches[0]; if (t) startLongPress(row, t.clientX, t.clientY); }}
                      onTouchEnd={cancelLongPress}
                      onTouchMove={cancelLongPress}
                      onPointerDown={(e) => {
                        if (isSel) {
                          e.stopPropagation();
                          const linkedKey = avLinked && (row.rowKey === 'video' || row.rowKey === 'audio')
                            ? (row.rowKey === 'video' ? 'audio' : 'video')
                            : undefined;
                          clipDragRef.current = {
                            rowKey: row.rowKey,
                            isCustom: Boolean(row.isCustom),
                            target: row.target,
                            startX: e.clientX,
                            startY: e.clientY,
                            origOffset: offsetSec,
                            origLinkedOffset: linkedKey ? (clipOffsets[linkedKey] ?? 0) : undefined,
                          };
                          lanesRef.current?.setPointerCapture(e.pointerId);
                        }
                      }}
                      className="relative flex h-full w-full cursor-pointer items-center overflow-hidden rounded-xl border transition-colors"
                      style={{
                        transform: offsetPx !== 0 ? `translateX(${offsetPx}px)` : undefined,
                        borderColor: isSel ? '#FFFFFF' : 'rgba(255,255,255,0.22)',
                        borderWidth: isSel ? '1.5px' : '1px',
                        backgroundColor: row.isAudio ? 'rgba(48,209,88,0.16)' : 'rgba(255,255,255,0.08)',
                      }}
                    >
                      {row.filmstrip && row.filmstrip.length > 0 && (
                        <div className="pointer-events-none absolute inset-0 flex opacity-70">
                          {row.filmstrip.map((src, fi) => (
                            <img key={fi} src={src} alt="" draggable={false} className="h-full min-w-0 flex-1 object-cover" />
                          ))}
                        </div>
                      )}

                      {row.waveform && row.waveform.length > 0 && (
                        <div className="pointer-events-none absolute inset-x-0 inset-y-1 flex items-end gap-[1px] px-1">
                          {row.waveform.map((peak, wi) => (
                            <div key={wi} className="min-w-0 flex-1 rounded-t-sm bg-[#30D158]/85" style={{ height: `${Math.max(12, peak)}%` }} />
                          ))}
                        </div>
                      )}

                      {row.canSplitSegments && allSegments.length > 1 ? (
                        <div className="relative z-10 flex h-full w-full items-center gap-0.5 p-0.5">
                          {allSegments.map((seg, sIdx) => {
                            const pct = ((seg.end - seg.start) / totalDur) * 100;
                            const segSel = selectedSegmentId === seg.id;
                            return (
                              <div key={seg.id} className="relative flex h-full items-center" style={{ width: `${Math.max(4, pct)}%` }}>
                                <button
                                  type="button"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => { e.stopPropagation(); selectSegment(seg.id); selectLayerRow(row); }}
                                  onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); openContextMenu(row, e.clientX, e.clientY, seg.id); }}
                                  className="flex h-full w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg border px-1 text-[9px] font-semibold"
                                  style={{
                                    opacity: seg.deleted ? 0.35 : 0.94,
                                    borderColor: segSel ? '#FFFFFF' : 'rgba(255,255,255,0.35)',
                                    backgroundColor: seg.deleted ? 'rgba(255,59,48,0.85)' : 'rgba(0,0,0,0.45)',
                                    color: '#FFFFFF',
                                    textDecoration: seg.deleted ? 'line-through' : 'none',
                                  }}
                                >
                                  <span className="truncate drop-shadow">
                                    {seg.deleted ? 'CUT' : `${(seg.end - seg.start).toFixed(1)}s`}
                                  </span>
                                </button>
                                {/* Transition "+" button between attached pieces */}
                                {sIdx < allSegments.length - 1 && (
                                  <button
                                    type="button"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setMobileTab('inspector');
                                      flashTip('Open Color Grading → Transitions to pick transition');
                                    }}
                                    title="Add transition between clips"
                                    className="absolute -right-2.5 z-30 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md border border-black bg-white text-[11px] font-bold text-black shadow"
                                  >
                                    +
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : row.cueBlocks && row.cueBlocks.length > 0 ? (
                        <div className="relative z-10 h-full w-full">
                          {row.cueBlocks.map((c) => {
                            const left = (c.start / totalDur) * 100;
                            const width = Math.max(3, ((c.end - c.start) / totalDur) * 100);
                            return (
                              <div key={c.id} className="absolute top-1.5 bottom-1.5 truncate rounded-md bg-[#FFD60A] px-1.5 text-[9px] leading-8 font-semibold text-black" style={{ left: `${left}%`, width: `${width}%` }}>
                                {c.text}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="relative z-10 truncate px-2.5 text-[10px] font-semibold text-white drop-shadow">
                          {row.previewText}
                        </span>
                      )}

                      {barKfs.map((kf) => (
                        <div key={kf.id} className="pointer-events-none absolute top-1/2 z-20 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-black bg-[#FFD60A]" style={{ left: `${(kf.time / totalDur) * 100}%` }} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Full-Height Playhead Line */}
            <div className="pointer-events-none absolute top-0 bottom-0 z-30 w-[2px] -translate-x-1/2 bg-white" style={{ left: `${playheadPct}%` }}>
              <div className="absolute -top-1 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border border-black bg-white shadow" />
            </div>
          </div>

          {/* Trailing "+" Button Column at the End of Every Track */}
          <div className="flex w-11 shrink-0 flex-col gap-1.5 pt-5">
            {rows.map((row) => (
              <button
                key={`add-end-${row.rowKey}`}
                type="button"
                onClick={() => {
                  const k: MediaKind = row.target === 'audio' ? 'audio' : row.target === 'image' ? 'image' : 'video';
                  setPlaceKind(k);
                  setAddMenuOpen(true);
                  setSpeedMenuOpen(false);
                }}
                title={`Add clip after ${row.label}`}
                className="hzf-glass-pill flex h-12 w-11 cursor-pointer items-center justify-center rounded-xl text-white hover:bg-white/15"
              >
                <Plus className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Blackish Liquid-Glass Modal: Speed Picker */}
      {speedMenuOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={() => setSpeedMenuOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="flex w-full max-w-xs flex-col gap-3 p-4 text-white" style={GLASS_MODAL}>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold"><Gauge className="h-4 w-4" /> Playback Speed</span>
              <button type="button" onClick={() => setSpeedMenuOpen(false)} className="cursor-pointer rounded-full p-1 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {SPEED_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => { setPlaybackRate(r); setSpeedMenuOpen(false); flashTip(`Speed: ${r}×`); }}
                  className={`cursor-pointer py-2 text-xs font-bold ${playbackRate === r ? 'hzf-glass-pill-active' : 'bg-white/10 text-white hover:bg-white/20'}`}
                >
                  {r}×
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Blackish Liquid-Glass Modal: Smart Add & Place Media */}
      {addMenuOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-3 sm:items-center" onClick={() => setAddMenuOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="flex w-full max-w-sm flex-col gap-3 p-4 text-white" style={GLASS_MODAL}>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                <Layers className="h-4 w-4" /> Add &amp; Place Media
              </span>
              <button type="button" onClick={() => setAddMenuOpen(false)} className="cursor-pointer rounded-full p-1 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'video', label: 'Video', Icon: Video },
                { id: 'image', label: 'Photo', Icon: ImageIcon },
                { id: 'audio', label: 'Sound', Icon: Music },
              ] as const).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPlaceKind(id)}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 py-2 text-xs font-semibold ${placeKind === id ? 'hzf-glass-pill-active' : 'bg-white/10 text-white hover:bg-white/20'}`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <button type="button" onClick={() => handleSmartPlace(placeKind, 'end')} className="cursor-pointer rounded-xl bg-white/10 px-3 py-2.5 text-left font-semibold text-white hover:bg-white/20">
                → Same Layer (End)
              </button>
              <button type="button" onClick={() => handleSmartPlace(placeKind, 'start')} className="cursor-pointer rounded-xl bg-white/10 px-3 py-2.5 text-left font-semibold text-white hover:bg-white/20">
                ← Same Layer (Start)
              </button>
              <button type="button" onClick={() => handleSmartPlace(placeKind, 'playhead')} className="cursor-pointer rounded-xl bg-white/10 px-3 py-2.5 text-left font-semibold text-white hover:bg-white/20">
                │ Same Layer (Playhead)
              </button>
              <button type="button" onClick={() => handleSmartPlace(placeKind, 'marker')} className="cursor-pointer rounded-xl bg-white/10 px-3 py-2.5 text-left font-semibold text-white hover:bg-white/20">
                ⚑ Same Layer (Marker)
              </button>
              <button type="button" onClick={() => handleSmartPlace(placeKind, 'above')} className="hzf-glass-pill-active cursor-pointer rounded-xl px-3 py-2.5 text-left font-bold">
                ↑ New Layer Above
              </button>
              <button type="button" onClick={() => handleSmartPlace(placeKind, 'below')} className="cursor-pointer rounded-xl bg-white/10 px-3 py-2.5 text-left font-semibold text-white hover:bg-white/20">
                ↓ New Layer Below
              </button>
            </div>

            <button type="button" onClick={() => handleSmartPlace(placeKind, 'replace')} className="cursor-pointer rounded-xl bg-white/10 py-2 text-center text-[11px] font-semibold text-white hover:bg-white/20">
              ↻ Replace Current {placeKind}
            </button>

            <div className="flex gap-2 border-t border-white/15 pt-2.5">
              <button type="button" onClick={() => { addTextLayer('New Title'); setAddMenuOpen(false); flashTip('Added text layer'); }} className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-[11px] font-semibold text-white hover:bg-white/20">
                <Type className="h-3.5 w-3.5" /> + Text Layer
              </button>
              <button type="button" onClick={() => { addSubtitleCue(currentTime, 2.5, 'New caption'); setAddMenuOpen(false); flashTip('Added subtitle cue'); }} className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2 text-[11px] font-semibold text-white hover:bg-white/20">
                <Plus className="h-3.5 w-3.5" /> + Subtitle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Blackish Liquid-Glass Long-press / Right-click Context Menu */}
      {ctxMenu && (
        <div className="fixed inset-0 z-50 bg-black/45" onClick={() => setCtxMenu(null)}>
          <div onClick={(e) => e.stopPropagation()} className="fixed flex w-52 flex-col gap-1.5 p-2.5 text-[11px] text-white" style={{ ...GLASS_MODAL, left: ctxMenu.x, top: ctxMenu.y }}>
            <div className="px-2 py-0.5 text-[10px] font-bold text-white/60">{ctxMenu.row.label} · {ctxMenu.row.subTag}</div>
            <button type="button" onClick={() => { splitAtTime(currentTime, totalDur); setCtxMenu(null); }} className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-2.5 py-2 text-left hover:bg-white/20">
              <Scissors className="h-3.5 w-3.5" /> Split at {currentTime.toFixed(1)}s
            </button>
            <button
              type="button"
              onClick={() => {
                const k: MediaKind = ctxMenu.row.target === 'audio' ? 'audio' : ctxMenu.row.target === 'image' ? 'image' : 'video';
                createCustomLayer(k, 'above', currentTime);
                setCtxMenu(null);
              }}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-2.5 py-2 text-left hover:bg-white/20"
            >
              <ArrowUp className="h-3.5 w-3.5" /> New Layer Above
            </button>
            {ctxMenu.segId && (
              <button type="button" onClick={() => { toggleSegmentDeleted(ctxMenu.segId!, totalDur); setCtxMenu(null); }} className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-2.5 py-2 text-left hover:bg-white/20">
                <Trash2 className="h-3.5 w-3.5" /> Cut / Restore Piece
              </button>
            )}
            <button type="button" onClick={() => { setOffsetForRow(ctxMenu.row.rowKey, 0); setCtxMenu(null); }} className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-2.5 py-2 text-left hover:bg-white/20">
              <RotateCcw className="h-3.5 w-3.5" /> Reset Offset
            </button>
            <button type="button" onClick={() => { setAvLinked((v) => !v); setCtxMenu(null); }} className="flex cursor-pointer items-center gap-2 rounded-xl bg-white/10 px-2.5 py-2 text-left hover:bg-white/20">
              {avLinked ? <Unlink2 className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              {avLinked ? 'Unlink A/V' : 'Link A/V'}
            </button>
            {ctxMenu.row.isCustom ? (
              <button type="button" onClick={() => { removeCustomLayer(ctxMenu.row.rowKey); setCtxMenu(null); }} className="flex cursor-pointer items-center gap-2 rounded-xl bg-red-500/20 px-2.5 py-2 text-left text-red-300 hover:bg-red-500/30">
                <Trash2 className="h-3.5 w-3.5" /> Remove Layer
              </button>
            ) : !ctxMenu.row.isEmpty && (ctxMenu.row.target === 'video' || ctxMenu.row.target === 'audio' || ctxMenu.row.target === 'image') ? (
              <button type="button" onClick={() => { removeMediaFromTimeline(ctxMenu.row.target as MediaKind); setCtxMenu(null); }} className="flex cursor-pointer items-center gap-2 rounded-xl bg-red-500/20 px-2.5 py-2 text-left text-red-300 hover:bg-red-500/30">
                <Trash2 className="h-3.5 w-3.5" /> Remove from Timeline
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

export default SmartTimeline;
