import {
  Circle,
  Eye,
  EyeOff,
  Lock,
  Minus,
  MoveRight,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { evaluateKeyframeValue, useKeyframeStore } from '../../stores/keyframeStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import type { ShapeKind } from '../../stores/keyframeStore';
import { useProjectStore } from '../../stores/projectStore';
import { COLOR_PRESETS, useMediaEffectsStore } from '../../stores/mediaEffectsStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { BlendModeValue, MaskShape } from '../../types/studio';

type TargetLayer = 'video' | 'image' | 'text' | 'subtitle' | 'shapes' | 'voice';

const LAYER_TABS: { key: TargetLayer; label: string; trackId?: string }[] = [
  { key: 'video', label: 'Video', trackId: 'trk-video' },
  { key: 'image', label: 'Photo', trackId: 'trk-image' },
  { key: 'text', label: 'Title', trackId: 'trk-text' },
  { key: 'subtitle', label: 'Sub Box', trackId: 'trk-subtitle' },
  { key: 'shapes', label: 'Shapes' },
  { key: 'voice', label: 'Voice', trackId: 'trk-audio' },
];

const BLEND_OPTIONS: { value: BlendModeValue; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'plus-lighter', label: 'Glow' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'darken', label: 'Darken' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
  { value: 'hue', label: 'Hue' },
  { value: 'color', label: 'Color' },
  { value: 'luminosity', label: 'Bright' },
];

const SHAPE_KINDS: { value: ShapeKind; label: string; Icon: any }[] = [
  { value: 'rect', label: 'Box', Icon: Square },
  { value: 'rounded', label: 'Rounded', Icon: Square },
  { value: 'circle', label: 'Circle', Icon: Circle },
  { value: 'pill', label: 'Pill', Icon: Circle },
  { value: 'line', label: 'Line', Icon: Minus },
  { value: 'arrow', label: 'Arrow', Icon: MoveRight },
];

const QUICK_SHADES = [
  '#FFFFFF', '#E5E7EB', '#9CA3AF', '#374151', '#000000',
  '#EF4444', '#F97316', '#FACC15', '#22C55E', '#06B6D4',
  '#3B82F6', '#8B5CF6', '#EC4899',
];

export function InspectorPanel() {
  const tracks = useTimelineStore((s) => s.tracks);
  const preview = useTimelineStore((s) => s.layerPreview);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);
  const updateTrackBlend = useTimelineStore((s) => s.updateTrackBlend);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const cropMask = useTimelineStore((s) => s.cropMask);
  const updateCropMask = useTimelineStore((s) => s.updateCropMask);
  const resetCropMask = useTimelineStore((s) => s.resetCropMask);
  const videoFit = useTimelineStore((s) => s.videoFit);
  const setVideoFit = useTimelineStore((s) => s.setVideoFit);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const shapes = useKeyframeStore((s) => s.shapes);
  const addShape = useKeyframeStore((s) => s.addShape);
  const updateShape = useKeyframeStore((s) => s.updateShape);
  const removeShape = useKeyframeStore((s) => s.removeShape);
  const clearShapes = useKeyframeStore((s) => s.clearShapes);

  const assets = useProjectStore((s) => s.assets);
  const activeAudioId = useProjectStore((s) => s.activeAudioId);
  const setActiveMedia = useProjectStore((s) => s.setActiveMedia);

  const selectedTrackId = useTimelineStore((s) => s.selectedTrackId);
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const keyframes = useKeyframeStore((s) => s.keyframes);
  const addKeyframe = useKeyframeStore((s) => s.addKeyframe);
  const clearKeyframes = useKeyframeStore((s) => s.clearKeyframes);
  const colorGrade = useMediaEffectsStore((s) => s.color);
  const applyColorPreset = useMediaEffectsStore((s) => s.applyColorPreset);
  const setColor = useMediaEffectsStore((s) => s.setColor);
  const resetColor = useMediaEffectsStore((s) => s.resetColor);

  const trackIdToTab = (id: string | null): TargetLayer => {
    if (id === 'trk-video') return 'video';
    if (id === 'trk-image') return 'image';
    if (id === 'trk-subtitle') return 'subtitle';
    if (id === 'trk-audio') return 'voice';
    return 'text';
  };

  const [selected, setSelected] = useState<TargetLayer>(() => trackIdToTab(selectedTrackId));

  useEffect(() => {
    setSelected(trackIdToTab(selectedTrackId));
  }, [selectedTrackId]);

  useEffect(() => {
    const onPick = (e: Event) => {
      const layer = (e as CustomEvent).detail as string | undefined;
      if (layer === 'video' || layer === 'image' || layer === 'text' || layer === 'subtitle' || layer === 'shapes') {
        setSelected(layer);
      } else if (layer === 'audio' || layer === 'voice') {
        setSelected('voice');
      }
    };
    window.addEventListener('hzf-select-layer', onPick);
    return () => window.removeEventListener('hzf-select-layer', onPick);
  }, []);
  const [shapeColor, setShapeColor] = useState('#0A84FF');

  const meta = LAYER_TABS.find((t) => t.key === selected) ?? LAYER_TABS[2];
  const track = meta.trackId ? tracks.find((t) => t.id === meta.trackId) : undefined;
  const isLocked = (track?.locked ?? false) || (selected === 'subtitle' && brandLocked);
  const isHidden = track?.hidden ?? false;

  const audioAssets = assets.filter((a) => a.type === 'audio' && a.isLocal);
  const audioTrack = tracks.find((t) => t.id === 'trk-audio');

  const currentBlend: BlendModeValue =
    selected === 'text' ? preview.blendMode : track?.blendMode ?? 'normal';
  const currentOpacity = selected === 'text' ? preview.opacity : track?.opacity ?? 100;
  const currentFill = selected === 'text' ? preview.fill : track?.fill ?? 100;

  const applyBlend = (mode: BlendModeValue) => {
    if (isLocked) return;
    if (selected === 'text') {
      updateLayerPreview({ blendMode: mode }, `Title look: ${mode}`);
      updateTrackBlend('trk-text', { blendMode: mode });
    } else if (track) {
      updateTrackBlend(track.id, { blendMode: mode });
    }
  };

  const applyOpacity = (val: number) => {
    if (isLocked) return;
    if (selected === 'text') {
      updateLayerPreview({ opacity: val }, 'Title visibility');
      updateTrackBlend('trk-text', { opacity: val });
    } else if (track) {
      updateTrackBlend(track.id, { opacity: val });
    }
  };

  const applyFill = (val: number) => {
    if (isLocked) return;
    if (selected === 'text') {
      updateLayerPreview({ fill: val }, 'Title strength');
      updateTrackBlend('trk-text', { fill: val });
    } else if (track) {
      updateTrackBlend(track.id, { fill: val });
    }
  };

  const handleDefaultReset = () => {
    if (selected === 'shapes') {
      clearShapes();
      return;
    }
    if (selected === 'voice') {
      if (audioTrack?.muted) toggleTrackFlag('trk-audio', 'muted');
      updateTrackBlend('trk-audio', { opacity: 100, fill: 100 });
      return;
    }
    if (isLocked) return;
    applyBlend('normal');
    applyOpacity(100);
    applyFill(100);
    if (selected === 'video' || selected === 'image') resetCropMask(selected);
    if (selected === 'subtitle') updateLayerPreview({ glassBlurPx: 0, glassOpacity: 0 }, 'Reset sub box');
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden text-xs">
      {/* Fixed Non-Clipped Layer Switcher */}
      <div
        className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-3 py-2.5"
        style={{
          borderColor: 'var(--hzf-border)',
          backgroundColor: 'var(--hzf-surface-solid)',
        }}
      >
        {LAYER_TABS.map((tab) => {
          const active = selected === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelected(tab.key)}
              className="shrink-0 border px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
              style={{
                borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                boxShadow: active ? undefined : 'none',
              }}
            >
              {tab.label}
            </button>
          );
        })}
        <button
          type="button"
          disabled={isLocked}
          onClick={handleDefaultReset}
          title="Reset this layer to default"
          className="ml-auto inline-flex shrink-0 items-center gap-1 border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-40"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface-alt)',
            color: 'var(--hzf-text-muted)',
            boxShadow: 'none',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Default
        </button>
      </div>

      {/* Scrollable Layer Controls Body */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        {/* Universal iOS Liquid Glass Transform Card (Scale, Rotate, Move X/Y) for Video, Photo, Title & Sub */}
        {(selected === 'video' || selected === 'image' || selected === 'text' || selected === 'subtitle') && (() => {
          const kfTarget = selected;
          const sc = Math.round(evaluateKeyframeValue(keyframes, kfTarget, 'scale', currentTime, 100));
          const rot = Math.round(evaluateKeyframeValue(keyframes, kfTarget, 'rotate', currentTime, 0));
          const px = Math.round(evaluateKeyframeValue(keyframes, kfTarget, 'x', currentTime, 0));
          const py = Math.round(evaluateKeyframeValue(keyframes, kfTarget, 'y', currentTime, 0));
          return (
            <div className="hzf-glass-card flex flex-col gap-2 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold">Transform ({meta.label})</span>
                <button
                  type="button"
                  onClick={() => clearKeyframes(kfTarget)}
                  className="hzf-glass-pill cursor-pointer px-2 py-0.5 text-[10px] font-semibold"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-0.5 text-[10px]">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--hzf-text-muted)' }}>Scale</span>
                    <span className="font-semibold tabular-nums">{sc}%</span>
                  </div>
                  <input
                    type="range"
                    min={25}
                    max={300}
                    value={sc}
                    onChange={(e) => addKeyframe(kfTarget, 'scale', currentTime, Number(e.target.value), 'easeInOut')}
                    className="w-full"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px]">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--hzf-text-muted)' }}>Rotate</span>
                    <span className="font-semibold tabular-nums">{rot}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={rot}
                    onChange={(e) => addKeyframe(kfTarget, 'rotate', currentTime, Number(e.target.value), 'easeInOut')}
                    className="w-full"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px]">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--hzf-text-muted)' }}>Move X</span>
                    <span className="font-semibold tabular-nums">{px}%</span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    value={px}
                    onChange={(e) => addKeyframe(kfTarget, 'x', currentTime, Number(e.target.value), 'easeInOut')}
                    className="w-full"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-[10px]">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--hzf-text-muted)' }}>Move Y</span>
                    <span className="font-semibold tabular-nums">{py}%</span>
                  </div>
                  <input
                    type="range"
                    min={-50}
                    max={50}
                    value={py}
                    onChange={(e) => addKeyframe(kfTarget, 'y', currentTime, Number(e.target.value), 'easeInOut')}
                    className="w-full"
                  />
                </label>
              </div>
            </div>
          );
        })()}

        {/* SHAPES TAB with visual icons + full Color Wheel */}
        {selected === 'shapes' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
                Add a Shape
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {SHAPE_KINDS.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => addShape(value, shapeColor)}
                    className="hzf-glass-card flex cursor-pointer flex-col items-center justify-center gap-1.5 py-2.5 text-[10px] font-semibold"
                    style={{ color: 'var(--hzf-text)' }}
                  >
                    <svg width="36" height="20" viewBox="0 0 36 20" aria-hidden="true">
                      {value === 'rect' && <rect x="5" y="2" width="26" height="16" rx="1" fill={shapeColor} />}
                      {value === 'rounded' && <rect x="5" y="2" width="26" height="16" rx="5.5" fill={shapeColor} />}
                      {value === 'circle' && <circle cx="18" cy="10" r="8" fill={shapeColor} />}
                      {value === 'pill' && <rect x="2" y="4" width="32" height="12" rx="6" fill={shapeColor} />}
                      {value === 'line' && <line x1="3" y1="10" x2="33" y2="10" stroke={shapeColor} strokeWidth="3.5" strokeLinecap="round" />}
                      {value === 'arrow' && (
                        <>
                          <line x1="3" y1="10" x2="28" y2="10" stroke={shapeColor} strokeWidth="3" strokeLinecap="round" />
                          <polyline points="21,4 30,10 21,16" fill="none" stroke={shapeColor} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                        </>
                      )}
                    </svg>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Full Color Wheel + Shades & Tints */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium" style={{ color: 'var(--hzf-text-muted)' }}>
                  Color Wheel & Shades
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 border px-2 py-1 text-[10px] font-semibold" style={{ borderRadius: 'var(--hzf-btn-radius)', borderColor: 'var(--hzf-border)' }}>
                  <input
                    type="color"
                    value={shapeColor}
                    onChange={(e) => setShapeColor(e.target.value)}
                    className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span className="font-mono uppercase">{shapeColor}</span>
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_SHADES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setShapeColor(hex)}
                    aria-label={`Color ${hex}`}
                    className="h-6 w-6 border cursor-pointer"
                    style={{
                      borderRadius: '9999px',
                      backgroundColor: hex,
                      borderColor: shapeColor.toLowerCase() === hex.toLowerCase() ? 'var(--hzf-accent)' : 'var(--hzf-border-strong)',
                      transform: shapeColor.toLowerCase() === hex.toLowerCase() ? 'scale(1.15)' : undefined,
                    }}
                  />
                ))}
              </div>
            </div>

            {shapes.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
                No shapes on timeline yet. Tap any shape above to place it.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {shapes.map((sh, i) => (
                  <div
                    key={sh.id}
                    className="hzf-card flex flex-col gap-2 border p-2.5"
                    style={{
                      borderRadius: 'var(--hzf-radius-sm)',
                      borderColor: 'var(--hzf-border)',
                      backgroundColor: 'var(--hzf-surface-alt)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold capitalize">
                        Shape {i + 1}: {sh.kind}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          value={sh.color}
                          onChange={(e) => updateShape(sh.id, { color: e.target.value })}
                          className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                          title="Change shape color"
                        />
                        <button
                          type="button"
                          onClick={() => removeShape(sh.id)}
                          className="inline-flex h-6 w-6 items-center justify-center border cursor-pointer"
                          style={{ borderColor: 'var(--hzf-border)', color: '#FF453A', boxShadow: 'none' }}
                          title="Delete shape"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex flex-col gap-0.5">
                        <span className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>Size ({sh.size})</span>
                        <input type="range" min={20} max={240} value={sh.size} onChange={(e) => updateShape(sh.id, { size: Number(e.target.value) })} />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>Opacity ({sh.opacity}%)</span>
                        <input type="range" min={10} max={100} value={sh.opacity} onChange={(e) => updateShape(sh.id, { opacity: Number(e.target.value) })} />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>Left / Right</span>
                        <input type="range" min={-45} max={45} value={sh.x} onChange={(e) => updateShape(sh.id, { x: Number(e.target.value) })} />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>Up / Down</span>
                        <input type="range" min={-45} max={45} value={sh.y} onChange={(e) => updateShape(sh.id, { y: Number(e.target.value) })} />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* VOICE / AUDIO TAB */}
        {selected === 'voice' && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleTrackFlag('trk-audio', 'muted')}
                className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: audioTrack?.muted ? '#FF453A' : 'var(--hzf-border)',
                  color: audioTrack?.muted ? '#FF453A' : 'var(--hzf-text)',
                  backgroundColor: 'var(--hzf-surface-alt)',
                  boxShadow: 'none',
                }}
              >
                {audioTrack?.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                {audioTrack?.muted ? 'Unmute Voice' : 'Mute Voice'}
              </button>

              <button
                type="button"
                onClick={() => setMobileTab('media')}
                className="inline-flex items-center gap-1 border px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--hzf-accent)',
                  backgroundColor: 'var(--hzf-accent)',
                  color: 'var(--hzf-accent-ink, #FFFFFF)',
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Import Audio
              </button>
            </div>

            {audioAssets.length === 0 ? (
              <p className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
                No audio imported yet. Import a voice or music file to control it here.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {audioAssets.map((a) => {
                  const active = a.id === activeAudioId;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setActiveMedia('audio', a.id)}
                      className="flex items-center justify-between border px-3 py-2 text-left text-[11px] font-medium cursor-pointer"
                      style={{
                        borderRadius: 'var(--hzf-radius-sm)',
                        borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                        backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                        color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                        boxShadow: active ? undefined : 'none',
                      }}
                    >
                      <span className="truncate">{a.name}</span>
                      <span className="ml-2 shrink-0 text-[10px] opacity-75">
                        {a.durationSec ? `${a.durationSec.toFixed(1)}s` : a.sizeLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* VIDEO / PHOTO / TITLE / SUB BOX */}
        {selected !== 'shapes' && selected !== 'voice' && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {track && (
                <button
                  type="button"
                  onClick={() => toggleTrackFlag(track.id, 'hidden')}
                  className="inline-flex items-center gap-1 border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                  style={{
                    borderColor: isHidden ? '#F59E0B' : 'var(--hzf-border)',
                    color: isHidden ? '#F59E0B' : 'var(--hzf-text)',
                    backgroundColor: 'var(--hzf-bg)',
                    boxShadow: 'none',
                  }}
                >
                  {isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {isHidden ? 'Show' : 'Hide'}
                </button>
              )}

              {track && !(selected === 'subtitle' && brandLocked) && (
                <button
                  type="button"
                  onClick={() => toggleTrackFlag(track.id, 'locked')}
                  className="inline-flex items-center gap-1 border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                  style={{
                    borderColor: track.locked ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    color: track.locked ? 'var(--hzf-accent)' : 'var(--hzf-text)',
                    backgroundColor: 'var(--hzf-bg)',
                    boxShadow: 'none',
                  }}
                >
                  {track.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  {track.locked ? 'Unlock' : 'Lock'}
                </button>
              )}

              <button
                type="button"
                onClick={() => updateLayerPreview({ showSafeZone: !preview.showSafeZone }, 'Toggle frame guide')}
                className="ml-auto border px-2.5 py-1 text-[11px] cursor-pointer"
                style={{
                  borderColor: preview.showSafeZone ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  color: preview.showSafeZone ? 'var(--hzf-accent)' : 'var(--hzf-text-muted)',
                  backgroundColor: 'var(--hzf-bg)',
                  boxShadow: 'none',
                }}
              >
                Guide: {preview.showSafeZone ? 'On' : 'Off'}
              </button>
            </div>

            {selected === 'text' && (
              <label className="flex flex-col gap-1">
                <span className="font-medium" style={{ color: 'var(--hzf-text-muted)' }}>Title Text</span>
                <input
                  type="text"
                  disabled={isLocked}
                  value={preview.sampleText}
                  onChange={(e) => updateLayerPreview({ sampleText: e.target.value }, 'Edit title text')}
                  placeholder="Type your title..."
                  className="border px-3 py-2 text-sm disabled:opacity-50"
                />
              </label>
            )}

            {selected === 'subtitle' && (
              <div className="flex flex-col gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-medium" style={{ color: 'var(--hzf-text-muted)' }}>Subtitle Text</span>
                  <textarea
                    rows={2}
                    disabled={isLocked}
                    value={preview.subtitleText}
                    onChange={(e) => updateLayerPreview({ subtitleText: e.target.value }, 'Edit subtitle text')}
                    placeholder="Type your subtitle..."
                    className="border px-3 py-2 text-sm disabled:opacity-50"
                  />
                </label>

                <label className="flex flex-col gap-0.5">
                  <div className="flex justify-between text-[11px]">
                    <span style={{ color: 'var(--hzf-text-muted)' }}>Box Darkness</span>
                    <span className="font-mono tabular-nums">{Math.round(preview.glassOpacity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    disabled={isLocked}
                    min={0}
                    max={1}
                    step={0.02}
                    value={preview.glassOpacity}
                    onChange={(e) => updateLayerPreview({ glassOpacity: Number(e.target.value) }, 'Subtitle darkness')}
                  />
                </label>

                <label className="flex flex-col gap-0.5">
                  <div className="flex justify-between text-[11px]">
                    <span style={{ color: 'var(--hzf-text-muted)' }}>Glass Blur</span>
                    <span className="font-mono tabular-nums">{preview.glassBlurPx}px</span>
                  </div>
                  <input
                    type="range"
                    disabled={isLocked}
                    min={0}
                    max={28}
                    step={1}
                    value={preview.glassBlurPx}
                    onChange={(e) => updateLayerPreview({ glassBlurPx: Number(e.target.value) }, 'Subtitle blur')}
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: 'var(--hzf-text-muted)' }}>Opacity</span>
                  <span className="font-mono tabular-nums">{currentOpacity}%</span>
                </div>
                <input type="range" disabled={isLocked} min={0} max={100} value={currentOpacity} onChange={(e) => applyOpacity(Number(e.target.value))} />
              </label>

              <label className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span style={{ color: 'var(--hzf-text-muted)' }}>Fill</span>
                  <span className="font-mono tabular-nums">{currentFill}%</span>
                </div>
                <input type="range" disabled={isLocked} min={0} max={100} value={currentFill} onChange={(e) => applyFill(Number(e.target.value))} />
              </label>
            </div>

            {(selected === 'video' || selected === 'image') && (() => {
              const cm = cropMask?.[selected] ?? { cropTop: 0, cropBottom: 0, cropLeft: 0, cropRight: 0, maskShape: 'none' as MaskShape };
              const maskShapes: { value: MaskShape; label: string }[] = [
                { value: 'none', label: 'None' },
                { value: 'rect', label: 'Box' },
                { value: 'rounded', label: 'Rounded' },
                { value: 'circle', label: 'Circle' },
                { value: 'diamond', label: 'Diamond' },
              ];
              return (
                <div
                  className="hzf-card flex flex-col gap-2 border p-2.5"
                  style={{ borderRadius: 'var(--hzf-radius-sm)', borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Crop & Mask (0% = No Crop)</span>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={() => resetCropMask(selected)}
                      className="border px-2 py-0.5 text-[10px] cursor-pointer disabled:opacity-40"
                      style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)', boxShadow: 'none' }}
                    >
                      Reset
                    </button>
                  </div>

                  {selected === 'video' && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setVideoFit('contain')}
                        className="flex-1 border px-2 py-1 text-[10px] font-semibold cursor-pointer"
                        style={{
                          borderColor: videoFit === 'contain' ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                          backgroundColor: videoFit === 'contain' ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                          color: videoFit === 'contain' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                        }}
                      >
                        Fit (Full Frame)
                      </button>
                      <button
                        type="button"
                        onClick={() => setVideoFit('cover')}
                        className="flex-1 border px-2 py-1 text-[10px] font-semibold cursor-pointer"
                        style={{
                          borderColor: videoFit === 'cover' ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                          backgroundColor: videoFit === 'cover' ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                          color: videoFit === 'cover' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                        }}
                      >
                        Fill Screen
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    {([
                      ['cropTop', 'Top'],
                      ['cropBottom', 'Bottom'],
                      ['cropLeft', 'Left'],
                      ['cropRight', 'Right'],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="flex flex-col gap-0.5">
                        <div className="flex justify-between text-[10px]">
                          <span style={{ color: 'var(--hzf-text-muted)' }}>{label}</span>
                          <span className="font-mono tabular-nums">{cm[key]}%</span>
                        </div>
                        <input type="range" disabled={isLocked} min={0} max={45} value={cm[key]} onChange={(e) => updateCropMask(selected, { [key]: Number(e.target.value) })} />
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {maskShapes.map((sh) => {
                      const active = cm.maskShape === sh.value;
                      return (
                        <button
                          key={sh.value}
                          type="button"
                          disabled={isLocked}
                          onClick={() => updateCropMask(selected, { maskShape: sh.value })}
                          className="border px-1.5 py-1 text-[10px] font-semibold cursor-pointer disabled:opacity-45"
                          style={{
                            borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                            backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                            color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                            boxShadow: active ? undefined : 'none',
                          }}
                        >
                          {sh.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-col gap-1.5">
              <span className="font-medium" style={{ color: 'var(--hzf-text-muted)' }}>Blend Mode</span>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                {BLEND_OPTIONS.map((opt) => {
                  const active = currentBlend === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isLocked}
                      onClick={() => applyBlend(opt.value)}
                      className="border px-2 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-45"
                      style={{
                        borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                        backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                        color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                        boxShadow: active ? undefined : 'none',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
        {(selected === 'video' || selected === 'image') && (
          <div className="hzf-glass-card flex flex-col gap-2 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold">Color &amp; Tint</span>
              <button
                type="button"
                onClick={resetColor}
                className="hzf-glass-pill cursor-pointer px-2 py-0.5 text-[10px] font-semibold"
              >
                Reset
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {COLOR_PRESETS.slice(0, 8).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyColorPreset(p.id)}
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-1.5 text-[9px] font-semibold ${colorGrade.presetId === p.id ? 'border-[#0A84FF] bg-[#0A84FF]/15' : 'border-white/10 bg-white/5'}`}
                >
                  <span className="h-4 w-full rounded-md" style={{ background: p.swatch }} />
                  <span className="w-full truncate">{p.label}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <label className="flex flex-col gap-0.5 text-[10px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Brightness {colorGrade.exposure}%</span>
                <input type="range" min={50} max={150} value={colorGrade.exposure} onChange={(e) => setColor({ exposure: Number(e.target.value) })} className="w-full" />
              </label>
              <label className="flex flex-col gap-0.5 text-[10px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Contrast {colorGrade.contrast}%</span>
                <input type="range" min={50} max={160} value={colorGrade.contrast} onChange={(e) => setColor({ contrast: Number(e.target.value) })} className="w-full" />
              </label>
              <label className="flex flex-col gap-0.5 text-[10px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Saturation {colorGrade.saturation}%</span>
                <input type="range" min={0} max={200} value={colorGrade.saturation} onChange={(e) => setColor({ saturation: Number(e.target.value) })} className="w-full" />
              </label>
              <label className="flex flex-col gap-0.5 text-[10px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>Tint {colorGrade.temperature > 0 ? `+${colorGrade.temperature}` : colorGrade.temperature}</span>
                <input type="range" min={-50} max={50} value={colorGrade.temperature} onChange={(e) => setColor({ temperature: Number(e.target.value) })} className="w-full" />
              </label>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default InspectorPanel;
