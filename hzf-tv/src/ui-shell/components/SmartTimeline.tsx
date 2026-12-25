import {
  ArrowDown,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUp,
  Eye,
  EyeOff,
  Gauge,
  Lock,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useKeyframeStore } from '../../stores/keyframeStore';
import type { KeyframeTarget } from '../../stores/keyframeStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useProjectStore } from '../../stores/projectStore';
import { getEffectiveSegments, useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';

interface ActiveTrackRow {
  rowKey: string;
  target: KeyframeTarget;
  label: string;
  color: string;
  previewText: string;
  subLabel?: string;
  isEmpty?: boolean;
  emptyAction?: () => void;
  cueBlocks?: { id: string; start: number; end: number; text: string }[];
  canSplitSegments?: boolean;
}

interface ContextMenuState {
  row: ActiveTrackRow;
  segId?: string;
  x: number;
  y: number;
}

const PROP_LABELS: Record<string, string> = {
  scale: 'Zoom',
  x: 'Move X',
  y: 'Move Y',
  rotate: 'Rotate',
  opacity: 'Opacity',
  volume: 'Volume',
  cropTop: 'Crop Top',
  cropBottom: 'Crop Bottom',
  cropLeft: 'Crop Left',
  cropRight: 'Crop Right',
  size: 'Size',
};

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function SmartTimeline() {
  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);

  const preview = useTimelineStore((s) => s.layerPreview);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);
  const segments = useTimelineStore((s) => s.segments);
  const selectedSegmentId = useTimelineStore((s) => s.selectedSegmentId);
  const selectSegment = useTimelineStore((s) => s.selectSegment);
  const splitAtTime = useTimelineStore((s) => s.splitAtTime);
  const trimStartTo = useTimelineStore((s) => s.trimStartTo);
  const trimEndTo = useTimelineStore((s) => s.trimEndTo);
  const toggleSegmentDeleted = useTimelineStore((s) => s.toggleSegmentDeleted);
  const resetCuts = useTimelineStore((s) => s.resetCuts);
  const tracks = useTimelineStore((s) => s.tracks);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);
  const selectTrack = useTimelineStore((s) => s.selectTrack);
  const trackOrder = useTimelineStore((s) => s.trackOrder);
  const moveTrackOrder = useTimelineStore((s) => s.moveTrackOrder);
  const textLayers = useTimelineStore((s) => s.textLayers);
  const addTextLayer = useTimelineStore((s) => s.addTextLayer);
  const removeTextLayer = useTimelineStore((s) => s.removeTextLayer);
  const clearSubtitleCues = useTimelineStore((s) => s.clearSubtitleCues);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const removeKeyframe = useKeyframeStore((s) => s.removeKeyframe);
  const shapes = useKeyframeStore((s) => s.shapes);
  const removeShape = useKeyframeStore((s) => s.removeShape);

  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const playbackRate = usePlaybackStore((s) => s.playbackRate);
  const setPlaybackRate = usePlaybackStore((s) => s.setPlaybackRate);
  const setTime = usePlaybackStore((s) => s.setTime);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const fps = usePlaybackStore((s) => s.fps);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const lanesRef = useRef<HTMLDivElement | null>(null);
  const longPressRef = useRef<number | null>(null);
  const [tip, setTip] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState | null>(null);

  const totalDur = Math.max(1, duration || 15);
  const playheadPct = Math.max(0, Math.min(100, (currentTime / totalDur) * 100));

  const allSegments = getEffectiveSegments(totalDur, segments);
  const keptSeconds = allSegments
    .filter((s) => !s.deleted)
    .reduce((sum, s) => sum + (s.end - s.start), 0);
  const selectedSegment = allSegments.find((s) => s.id === selectedSegmentId) ?? null;
  const hasCuts = segments.length > 0;

  const flashTip = (msg: string) => {
    setTip(msg);
    window.setTimeout(() => setTip((prev) => (prev === msg ? null : prev)), 2200);
  };

  const trackIdForTarget = (target: KeyframeTarget) =>
    target === 'video'
      ? 'trk-video'
      : target === 'image'
        ? 'trk-image'
        : target === 'text'
          ? 'trk-text'
          : target === 'subtitle'
            ? 'trk-subtitle'
            : target === 'audio'
              ? 'trk-audio'
              : null;

  const selectLayerRow = (row: ActiveTrackRow) => {
    setSelectedKey(row.rowKey);
    const map: Partial<Record<KeyframeTarget, string>> = {
      video: 'video',
      image: 'image',
      text: 'text',
      subtitle: 'subtitle',
      audio: 'audio',
    };
    const lk = map[row.target];
    if (lk) {
      window.dispatchEvent(new CustomEvent('hzf-select-layer', { detail: lk }));
    }
    const tid = trackIdForTarget(row.target);
    if (tid) selectTrack(tid);
  };

  const openContextMenu = (row: ActiveTrackRow, clientX: number, clientY: number, segId?: string) => {
    selectLayerRow(row);
    if (segId) selectSegment(segId);
    const x = Math.max(12, Math.min(window.innerWidth - 200, clientX - 80));
    const y = Math.max(12, Math.min(window.innerHeight - 280, clientY - 20));
    setCtxMenu({ row, segId, x, y });
  };

  const startLongPress = (row: ActiveTrackRow, clientX: number, clientY: number, segId?: string) => {
    if (longPressRef.current) window.clearTimeout(longPressRef.current);
    longPressRef.current = window.setTimeout(() => {
      openContextMenu(row, clientX, clientY, segId);
      longPressRef.current = null;
    }, 450);
  };

  const cancelLongPress = () => {
    if (longPressRef.current) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
  };

  const localVideos = assets.filter((a) => a.type === 'video' && a.isLocal && a.objectUrl);
  const localImages = assets.filter((a) => a.type === 'image' && a.isLocal && a.objectUrl);
  const localAudios = assets.filter((a) => a.type === 'audio' && a.isLocal && a.objectUrl);

  const activeVideo = localVideos.find((a) => a.id === activeVideoId) ?? localVideos[0];
  const activeImage = localImages.find((a) => a.id === activeImageId) ?? localImages[0];
  const activeAudio = localAudios.find((a) => a.id === activeAudioId) ?? localAudios[0];

  const hasText = Boolean(
    preview.sampleText &&
      preview.sampleText.trim().length > 0 &&
      preview.sampleText !== 'TITLE TEXT',
  );

  // Unified Timeline: A/V combined as one row, then Photo, Text, Subtitles, Shapes
  const baseRows: ActiveTrackRow[] = [
    activeVideo || activeAudio
      ? {
          rowKey: 'video',
          target: activeVideo ? 'video' : 'audio',
          label: 'A / V',
          color: '#0A84FF',
          previewText: activeVideo ? activeVideo.name || 'Video clip' : activeAudio?.name || 'Audio track',
          subLabel: activeVideo && activeAudio ? activeAudio.name : activeAudio ? 'Audio only' : undefined,
          canSplitSegments: true,
        }
      : {
          rowKey: 'video',
          target: 'video',
          label: 'A / V',
          color: '#0A84FF',
          previewText: 'Tap to import video or audio',
          isEmpty: true,
          emptyAction: () => setMobileTab('media'),
        },
  ];

  if (activeImage) {
    baseRows.push({
      rowKey: 'image',
      target: 'image',
      label: 'Photo',
      color: '#30D158',
      previewText: activeImage.name || 'Photo layer',
      canSplitSegments: true,
    });
  }

  if (hasText || textLayers.length > 0) {
    baseRows.push({
      rowKey: 'text',
      target: 'text',
      label: textLayers.length > 0 ? `Text (${textLayers.length + (hasText ? 1 : 0)})` : 'Text',
      color: '#FF9F0A',
      previewText: hasText ? preview.sampleText.trim() : textLayers[0]?.text || 'Text layer',
      canSplitSegments: true,
    });
  }

  if (subtitleCues.length > 0 || (preview.subtitleText && preview.subtitleText !== 'Type your subtitle here')) {
    baseRows.push({
      rowKey: 'subtitle',
      target: 'subtitle',
      label: 'Subs',
      color: '#D4AF5A',
      previewText:
        subtitleCues.length > 0
          ? `${subtitleCues.length} caption${subtitleCues.length > 1 ? 's' : ''}`
          : preview.subtitleText,
      cueBlocks: subtitleCues,
      canSplitSegments: subtitleCues.length === 0,
    });
  }

  shapes.forEach((sh, idx) => {
    baseRows.push({
      rowKey: `shape-${sh.id}`,
      target: 'shape',
      label: `Shape ${idx + 1}`,
      color: sh.color || '#BF5AF2',
      previewText: `${sh.kind.charAt(0).toUpperCase() + sh.kind.slice(1)} shape`,
    });
  });

  // Respect user's Up / Down track order
  const rows = [...baseRows].sort((a, b) => {
    const ka = a.rowKey.startsWith('shape-') ? 'shapes' : a.rowKey;
    const kb = b.rowKey.startsWith('shape-') ? 'shapes' : b.rowKey;
    const ia = trackOrder.indexOf(ka);
    const ib = trackOrder.indexOf(kb);
    if (ia === -1 && ib === -1) return 0;
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  const moveRow = (rowKey: string, dir: -1 | 1) => {
    const canonical = rowKey.startsWith('shape-') ? 'shapes' : rowKey;
    moveTrackOrder(canonical, dir);
    flashTip(`Moved ${canonical} ${dir === -1 ? 'up (in front)' : 'down (behind)'}`);
  };

  const deleteRow = (row: ActiveTrackRow) => {
    if (row.rowKey.startsWith('shape-')) {
      removeShape(row.rowKey.replace('shape-', ''));
      flashTip('Deleted shape');
    } else if (row.target === 'text') {
      if (textLayers.length > 0) {
        removeTextLayer(textLayers[textLayers.length - 1].id);
        flashTip('Removed text layer');
      } else {
        updateLayerPreview({ sampleText: '' }, 'Cleared title text');
        flashTip('Cleared text');
      }
    } else if (row.target === 'subtitle') {
      clearSubtitleCues();
      updateLayerPreview({ subtitleText: '' }, 'Cleared subtitles');
      flashTip('Cleared subtitles');
    } else if (row.target === 'image' && activeImage) {
      useProjectStore.getState().setActiveMedia('image', null);
      flashTip('Removed photo from timeline');
    } else if (row.target === 'video' && activeVideo) {
      useProjectStore.getState().setActiveMedia('video', null);
      flashTip('Removed video from timeline');
    } else if (row.target === 'audio' && activeAudio) {
      useProjectStore.getState().setActiveMedia('audio', null);
      flashTip('Removed audio from timeline');
    }
    setSelectedKey(null);
  };

  const scrubAt = (clientX: number) => {
    if (!lanesRef.current) return;
    const rect = lanesRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    setTime(Number((ratio * totalDur).toFixed(2)));
  };

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => ({
    pct: r * 100,
    label: `${(r * totalDur).toFixed(1)}s`,
  }));

  const videoTrack = tracks.find((t) => t.id === 'trk-video');
  const audioTrack = tracks.find((t) => t.id === 'trk-audio');
  const avMuted = Boolean(videoTrack?.muted && (activeAudio ? audioTrack?.muted : true));

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-2.5 text-xs">
      {/* Compact Pro Transport + Split + Speed + Add Track Bar */}
      <div className="hzf-glass-card relative flex shrink-0 items-center justify-between gap-1.5 px-2 py-1.5">
        <button
          type="button"
          onClick={togglePlay}
          className="hzf-glass-pill-active inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
        </button>

        <div className="flex flex-1 items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              const ok = splitAtTime(currentTime, totalDur);
              flashTip(ok ? `Split at ${currentTime.toFixed(1)}s — tap a piece to cut` : 'Move yellow line inside a clip to split');
            }}
            className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2.5 py-1.5 text-[10px] font-semibold"
          >
            <Scissors className="h-3 w-3" /> Split
          </button>
          <button
            type="button"
            onClick={() => {
              const ok = trimStartTo(currentTime, totalDur);
              flashTip(ok ? 'Trimmed start' : 'Cannot trim everything');
            }}
            className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2 py-1.5 text-[10px] font-semibold"
          >
            <ArrowLeftToLine className="h-3 w-3" /> Start
          </button>
          <button
            type="button"
            onClick={() => {
              const ok = trimEndTo(currentTime, totalDur);
              flashTip(ok ? 'Trimmed end' : 'Cannot trim everything');
            }}
            className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2 py-1.5 text-[10px] font-semibold"
          >
            <ArrowRightToLine className="h-3 w-3" /> End
          </button>
          <button
            type="button"
            onClick={() => {
              setSpeedMenuOpen((v) => !v);
              setAddMenuOpen(false);
            }}
            className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2 py-1.5 text-[10px] font-semibold"
            title="Playback speed"
          >
            <Gauge className="h-3 w-3" /> {playbackRate}×
          </button>
          <button
            type="button"
            onClick={() => {
              setAddMenuOpen((v) => !v);
              setSpeedMenuOpen(false);
            }}
            className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2 py-1.5 text-[10px] font-semibold"
            style={{ color: '#A6D1FF' }}
          >
            <Plus className="h-3 w-3" /> Track
          </button>
          {selectedSegment && (
            <button
              type="button"
              onClick={() => {
                const ok = toggleSegmentDeleted(selectedSegment.id, totalDur);
                flashTip(ok ? (selectedSegment.deleted ? 'Restored piece' : 'Cut piece') : 'Keep at least one piece');
              }}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-red-500/85 px-2.5 py-1.5 text-[10px] font-semibold text-white"
            >
              {selectedSegment.deleted ? <Undo2 className="h-3 w-3" /> : <Trash2 className="h-3 w-3" />}
              {selectedSegment.deleted ? 'Restore' : 'Cut'}
            </button>
          )}
          {hasCuts && (
            <button
              type="button"
              onClick={() => {
                resetCuts();
                flashTip('All cuts cleared');
              }}
              className="hzf-glass-pill inline-flex shrink-0 cursor-pointer items-center gap-1 px-2 py-1.5 text-[10px] font-semibold"
              title="Reset cuts"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>

        <span className="shrink-0 tabular-nums text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
          F{Math.round(currentTime * fps)} · {currentTime.toFixed(1)}s / {keptSeconds.toFixed(1)}s
        </span>

        {speedMenuOpen && (
          <div
            className="hzf-glass-card absolute top-11 right-16 z-[70] flex w-32 flex-col gap-1 p-2 shadow-2xl"
            style={{ backgroundColor: 'rgba(18, 22, 32, 0.97)' }}
          >
            <div className="flex items-center justify-between px-1 text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
              <span>Speed</span>
              <button type="button" onClick={() => setSpeedMenuOpen(false)} className="cursor-pointer opacity-70"><X className="h-3 w-3" /></button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => {
                    setPlaybackRate(sp);
                    setSpeedMenuOpen(false);
                    flashTip(`Speed set to ${sp}×`);
                  }}
                  className={`cursor-pointer rounded-lg px-2 py-1 text-[10px] font-semibold ${playbackRate === sp ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>
        )}

        {addMenuOpen && (
          <div
            className="hzf-glass-card absolute top-11 right-2 z-[70] flex w-48 flex-col gap-1 p-2 shadow-2xl"
            style={{ backgroundColor: 'rgba(18, 22, 32, 0.97)' }}
          >
            <div className="flex items-center justify-between px-1 text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
              <span>Add to Timeline</span>
              <button type="button" onClick={() => setAddMenuOpen(false)} className="cursor-pointer opacity-70"><X className="h-3 w-3" /></button>
            </div>
            <button type="button" onClick={() => { setAddMenuOpen(false); setMobileTab('media'); }} className="hzf-glass-pill cursor-pointer px-2.5 py-1.5 text-left text-[11px] font-semibold">+ Video / Photo / Audio</button>
            <button type="button" onClick={() => { setAddMenuOpen(false); addTextLayer('New Text'); window.dispatchEvent(new CustomEvent('hzf-select-layer', { detail: 'text' })); setMobileTab('inspector'); flashTip('Added new Text layer!'); }} className="hzf-glass-pill cursor-pointer px-2.5 py-1.5 text-left text-[11px] font-semibold">+ Add Text Layer</button>
            <button type="button" onClick={() => { setAddMenuOpen(false); window.dispatchEvent(new CustomEvent('hzf-select-layer', { detail: 'shapes' })); setMobileTab('inspector'); }} className="hzf-glass-pill cursor-pointer px-2.5 py-1.5 text-left text-[11px] font-semibold">+ Add Shape</button>
            <button type="button" onClick={() => { setAddMenuOpen(false); setMobileTab('transcript'); }} className="hzf-glass-pill cursor-pointer px-2.5 py-1.5 text-left text-[11px] font-semibold">+ Captions / Subtitles</button>
          </div>
        )}
      </div>

      {selectedKey && (() => {
        const selRow = rows.find((r) => r.rowKey === selectedKey);
        if (!selRow) return null;
        const targetTab = selRow.target === 'shape' ? 'shapes' : selRow.target;
        return (
          <div className="hzf-glass-card flex shrink-0 items-center justify-between gap-2 px-2.5 py-1.5">
            <span className="truncate text-[10px] font-semibold" style={{ color: selRow.color }}>
              Selected: {selRow.label} {hasCuts ? `· ${allSegments.length} pieces` : ''}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(new CustomEvent('hzf-select-layer', { detail: targetTab }));
                  setMobileTab('inspector');
                  setTimeout(() => {
                    window.dispatchEvent(new CustomEvent('hzf-select-layer', { detail: targetTab }));
                  }, 60);
                }}
                className="hzf-glass-pill-active cursor-pointer px-2.5 py-1 text-[10px] font-bold"
              >
                Edit {selRow.label} ▸
              </button>
              <button
                type="button"
                onClick={() => deleteRow(selRow)}
                className="cursor-pointer rounded-full bg-red-500/20 p-1 text-red-400 hover:bg-red-500/35"
                title="Delete layer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedKey(null)}
                className="hzf-glass-pill cursor-pointer p-1"
                title="Close"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        );
      })()}

      {tip && (
        <div
          className="shrink-0 rounded-full px-3 py-1 text-center text-[10px] font-semibold"
          style={{ backgroundColor: 'rgba(10,132,255,0.2)', color: '#A6D1FF' }}
        >
          {tip}
        </div>
      )}

      {/* Unified Multi-Track Timeline: A/V combined, Photo, Text, Subs, Shapes */}
      <div className="hzf-glass-card flex flex-col gap-1.5 p-2.5">
        <div className="flex items-start gap-2">
          {/* Track Labels Column */}
          <div className="flex w-[98px] shrink-0 flex-col gap-1.5 pt-5">
            {rows.map((row, idx) => {
              const trackId = trackIdForTarget(row.target);
              const trk = trackId ? tracks.find((t) => t.id === trackId) : undefined;
              const isSel = selectedKey === row.rowKey;
              return (
                <div
                  key={`lbl-${row.rowKey}`}
                  onClick={() => selectLayerRow(row)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    openContextMenu(row, e.clientX, e.clientY);
                  }}
                  className="flex h-10 cursor-pointer items-center justify-between gap-0.5 rounded-lg px-1.5 text-[10px] font-semibold transition-colors"
                  style={{
                    color: row.color,
                    backgroundColor: isSel ? `${row.color}28` : 'transparent',
                    border: isSel ? `1px solid ${row.color}` : '1px solid transparent',
                  }}
                >
                  <span className="truncate">{row.label}</span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {row.rowKey === 'video' && (activeVideo || activeAudio) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (videoTrack) toggleTrackFlag('trk-video', 'muted');
                          if (activeAudio && audioTrack) toggleTrackFlag('trk-audio', 'muted');
                        }}
                        className="cursor-pointer rounded p-0.5 hover:bg-white/10"
                        style={{ color: avMuted ? '#FF453A' : 'var(--hzf-text-muted)' }}
                        title="Mute / Unmute A/V"
                      >
                        {avMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                      </button>
                    )}
                    {trk && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); toggleTrackFlag(trk.id, 'hidden'); }}
                          className="cursor-pointer rounded p-0.5 hover:bg-white/10"
                          style={{ color: trk.hidden ? '#FF9F0A' : 'var(--hzf-text-muted)' }}
                        >
                          {trk.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); toggleTrackFlag(trk.id, 'locked'); }}
                          className="cursor-pointer rounded p-0.5 hover:bg-white/10"
                          style={{ color: trk.locked ? 'var(--hzf-accent)' : 'var(--hzf-text-muted)' }}
                        >
                          {trk.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                        </button>
                      </>
                    )}
                    <div className="flex flex-col">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => { e.stopPropagation(); moveRow(row.rowKey, -1); }}
                        className="cursor-pointer opacity-60 hover:opacity-100 disabled:opacity-20"
                        title="Move layer up (front)"
                      >
                        <ArrowUp className="h-2.5 w-2.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === rows.length - 1}
                        onClick={(e) => { e.stopPropagation(); moveRow(row.rowKey, 1); }}
                        className="cursor-pointer opacity-60 hover:opacity-100 disabled:opacity-20"
                        title="Move layer down (back)"
                      >
                        <ArrowDown className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Scrubbable Lanes + Ruler + Yellow Playhead */}
          <div
            ref={lanesRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              scrubAt(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) scrubAt(e.clientX);
            }}
            className="relative flex min-w-0 flex-1 touch-none flex-col gap-1.5 select-none"
          >
            {/* Time Ruler */}
            <div className="relative h-4 w-full border-b border-white/10">
              {ticks.map((tk) => (
                <span
                  key={tk.label}
                  className="absolute top-0 text-[9px] tabular-nums"
                  style={{
                    left: `${tk.pct === 0 ? 3 : tk.pct === 100 ? 89 : tk.pct - 3}%`,
                    color: 'var(--hzf-text-muted)',
                  }}
                >
                  {tk.label}
                </span>
              ))}
            </div>

            {/* Track Bars — ALL split-capable tracks show real split segments */}
            {rows.map((row) => {
              const rowKfs = keyframes.filter((k) => k.target === row.target);
              const isSel = selectedKey === row.rowKey;
              return (
                <div
                  key={row.rowKey}
                  onClick={() => selectLayerRow(row)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    openContextMenu(row, e.clientX, e.clientY);
                  }}
                  onTouchStart={(e) => {
                    const t = e.touches[0];
                    if (t) startLongPress(row, t.clientX, t.clientY);
                  }}
                  onTouchEnd={cancelLongPress}
                  onTouchMove={cancelLongPress}
                  className="relative flex h-10 w-full cursor-pointer items-center overflow-hidden rounded-xl border transition-all"
                  style={{
                    borderColor: isSel ? '#FFFFFF' : row.isEmpty ? 'rgba(255,255,255,0.2)' : `${row.color}66`,
                    borderWidth: isSel ? '1.5px' : '1px',
                    borderStyle: row.isEmpty ? 'dashed' : 'solid',
                    backgroundColor: row.isEmpty ? 'rgba(255,255,255,0.03)' : isSel ? `${row.color}38` : `${row.color}1C`,
                  }}
                >
                  {row.isEmpty ? (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => row.emptyAction?.()}
                      className="flex h-full w-full cursor-pointer items-center justify-center gap-1 text-[10px] font-medium"
                      style={{ color: 'var(--hzf-text-muted)' }}
                    >
                      <Plus className="h-3 w-3" /> {row.previewText}
                    </button>
                  ) : row.canSplitSegments && allSegments.length > 1 ? (
                    <div className="flex h-full w-full gap-1 p-0.5">
                      {allSegments.map((seg) => {
                        const pct = ((seg.end - seg.start) / totalDur) * 100;
                        const segSel = selectedSegmentId === seg.id;
                        return (
                          <button
                            key={seg.id}
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              selectSegment(seg.id);
                              selectLayerRow(row);
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              openContextMenu(row, e.clientX, e.clientY, seg.id);
                            }}
                            onTouchStart={(e) => {
                              const t = e.touches[0];
                              if (t) startLongPress(row, t.clientX, t.clientY, seg.id);
                            }}
                            onTouchEnd={cancelLongPress}
                            onTouchMove={cancelLongPress}
                            className="flex h-full cursor-pointer items-center justify-center overflow-hidden rounded-lg border px-1 text-[9px] font-semibold"
                            style={{
                              width: `${Math.max(4, pct)}%`,
                              opacity: seg.deleted ? 0.3 : 1,
                              borderColor: segSel ? '#FFFFFF' : `${row.color}AA`,
                              backgroundColor: seg.deleted ? '#FF3B30' : `${row.color}55`,
                              color: '#FFFFFF',
                              textDecoration: seg.deleted ? 'line-through' : 'none',
                            }}
                          >
                            <span className="truncate">
                              {seg.deleted ? 'CUT' : `${(seg.end - seg.start).toFixed(1)}s`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : row.cueBlocks && row.cueBlocks.length > 0 ? (
                    <div className="relative h-full w-full">
                      {row.cueBlocks.map((c) => {
                        const left = (c.start / totalDur) * 100;
                        const width = Math.max(3, ((c.end - c.start) / totalDur) * 100);
                        return (
                          <div
                            key={c.id}
                            className="absolute top-1 bottom-1 truncate rounded-md px-1.5 text-[9px] leading-7 font-medium text-white"
                            style={{ left: `${left}%`, width: `${width}%`, backgroundColor: `${row.color}88` }}
                          >
                            {c.text}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex w-full items-center justify-between gap-2 px-2.5">
                      <span className="truncate text-[10px] font-medium text-white/95">
                        {row.previewText}
                      </span>
                      {row.subLabel && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FF375F]/25 px-1.5 py-0.5 text-[9px] font-semibold text-[#FF9CB0]">
                          <Music className="h-2.5 w-2.5" />
                          <span className="max-w-[70px] truncate">{row.subLabel}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {rowKfs.map((kf) => (
                    <button
                      key={kf.id}
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        setTime(kf.time);
                        selectLayerRow(row);
                        flashTip(`${row.label} · ${PROP_LABELS[kf.prop] ?? kf.prop} @ ${kf.time.toFixed(1)}s`);
                      }}
                      className="absolute top-1/2 z-20 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-pointer border border-black/60"
                      style={{
                        left: `${Math.max(2, Math.min(98, (kf.time / totalDur) * 100))}%`,
                        backgroundColor: '#FFD60A',
                      }}
                    />
                  ))}
                </div>
              );
            })}

            {/* Full-Height Yellow Playhead Line */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-30 w-[2px] -translate-x-1/2"
              style={{
                left: `${playheadPct}%`,
                backgroundColor: 'var(--hzf-playhead)',
                boxShadow: '0 0 8px rgba(255, 214, 10, 0.7)',
              }}
            >
              <span
                className="absolute -top-0.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full"
                style={{ backgroundColor: 'var(--hzf-playhead)' }}
              />
            </div>
          </div>
        </div>
        <div className="px-1 text-[9px]" style={{ color: 'var(--hzf-text-muted)' }}>
          Tip: Long-press or right-click any clip/row for Delete, Split, Reorder & more.
        </div>
      </div>

      {/* Long-press / Right-click Context Menu */}
      {ctxMenu && (
        <div
          className="fixed inset-0 z-[200]"
          onClick={() => setCtxMenu(null)}
          onContextMenu={(e) => { e.preventDefault(); setCtxMenu(null); }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="hzf-glass-card fixed flex w-48 flex-col gap-1 p-2 shadow-2xl"
            style={{
              left: ctxMenu.x,
              top: ctxMenu.y,
              backgroundColor: 'rgba(18, 22, 32, 0.98)',
            }}
          >
            <div className="flex items-center justify-between px-1 pb-0.5 text-[10px] font-bold" style={{ color: ctxMenu.row.color }}>
              <span>{ctxMenu.row.label}</span>
              <button type="button" onClick={() => setCtxMenu(null)} className="cursor-pointer opacity-70"><X className="h-3 w-3" /></button>
            </div>
            <button
              type="button"
              onClick={() => {
                const ok = splitAtTime(currentTime, totalDur);
                flashTip(ok ? `Split at ${currentTime.toFixed(1)}s` : 'Move playhead inside a clip');
                setCtxMenu(null);
              }}
              className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
            >
              <Scissors className="h-3.5 w-3.5" /> Split at {currentTime.toFixed(1)}s
            </button>
            {ctxMenu.segId && (
              <button
                type="button"
                onClick={() => {
                  const ok = toggleSegmentDeleted(ctxMenu.segId!, totalDur);
                  flashTip(ok ? 'Toggled cut' : 'Keep at least one piece');
                  setCtxMenu(null);
                }}
                className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
              >
                <Trash2 className="h-3.5 w-3.5 text-red-400" /> Cut / Restore Piece
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                moveRow(ctxMenu.row.rowKey, -1);
                setCtxMenu(null);
              }}
              className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
            >
              <ArrowUp className="h-3.5 w-3.5" /> Bring Forward
            </button>
            <button
              type="button"
              onClick={() => {
                moveRow(ctxMenu.row.rowKey, 1);
                setCtxMenu(null);
              }}
              className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
            >
              <ArrowDown className="h-3.5 w-3.5" /> Send Backward
            </button>
            {(() => {
              const tid = trackIdForTarget(ctxMenu.row.target);
              const trk = tid ? tracks.find((t) => t.id === tid) : undefined;
              if (!trk) return null;
              return (
                <>
                  <button
                    type="button"
                    onClick={() => { toggleTrackFlag(trk.id, 'hidden'); setCtxMenu(null); }}
                    className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
                  >
                    {trk.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {trk.hidden ? 'Show Layer' : 'Hide Layer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { toggleTrackFlag(trk.id, 'locked'); setCtxMenu(null); }}
                    className="hzf-glass-pill flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-[11px] font-semibold"
                  >
                    {trk.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    {trk.locked ? 'Unlock Layer' : 'Lock Layer'}
                  </button>
                </>
              );
            })()}
            <button
              type="button"
              onClick={() => {
                deleteRow(ctxMenu.row);
                setCtxMenu(null);
              }}
              className="flex cursor-pointer items-center gap-2 rounded-full bg-red-500/80 px-2.5 py-1.5 text-left text-[11px] font-bold text-white"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Layer
            </button>
          </div>
        </div>
      )}

      {/* Keyframe Navigator (ONLY shown when keyframes exist) */}
      {keyframes.length > 0 && (
        <div className="hzf-glass-card flex flex-col gap-1.5 p-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--hzf-text-muted)' }}>
            Keyframes ({keyframes.length}) — tap to jump
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[...keyframes]
              .sort((a, b) => a.time - b.time)
              .map((kf) => (
                <div
                  key={kf.id}
                  className="hzf-glass-pill inline-flex items-center gap-1 py-1 pl-2 pr-1 text-[10px] font-semibold"
                >
                  <button type="button" onClick={() => setTime(kf.time)} className="cursor-pointer">
                    ◆ {kf.target} · {PROP_LABELS[kf.prop] ?? kf.prop} @ {kf.time.toFixed(1)}s
                  </button>
                  <button
                    type="button"
                    onClick={() => removeKeyframe(kf.id)}
                    className="cursor-pointer rounded-full p-0.5 opacity-70 hover:opacity-100"
                    title="Delete keyframe"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default SmartTimeline;
