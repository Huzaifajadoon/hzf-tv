import {
  Crop,
  Layers,
  RotateCcw,
  Shapes,
  Sliders,
  Trash2,
  TrendingUp,
  Type,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  applyEasing,
  evaluateKeyframeValue,
  useKeyframeStore,
} from '../../stores/keyframeStore';
import type {
  EasingType,
  KeyframeProp,
  KeyframeTarget,
  ShapeKind,
} from '../../stores/keyframeStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useTimelineStore } from '../../stores/timelineStore';
import type { MaskShape } from '../../types/studio';

type QuickPanel = 'none' | 'crop' | 'transform' | 'shapes' | 'text' | 'audio';
type CropTarget = 'video' | 'image';
type TextTarget = 'text' | 'subtitle';

const EASINGS: { id: EasingType; label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'easeIn', label: 'Ease In' },
  { id: 'easeOut', label: 'Ease Out' },
  { id: 'easeInOut', label: 'Smooth' },
  { id: 'spring', label: 'Spring' },
];

const SHAPE_LIST: { id: ShapeKind; label: string }[] = [
  { id: 'rect', label: 'Box' },
  { id: 'rounded', label: 'Card' },
  { id: 'circle', label: 'Circle' },
  { id: 'pill', label: 'Pill' },
  { id: 'line', label: 'Line' },
  { id: 'arrow', label: 'Arrow' },
];

const SHAPE_COLORS = ['#FFFFFF', '#0A0A0D', '#0A84FF', '#FF453A', '#30D158', '#FFD60A'];

function EasingCurveGraph({
  easing,
  onChange,
}: {
  easing: EasingType;
  onChange: (next: EasingType) => void;
}) {
  const pts: string[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const v = applyEasing(t, easing);
    const x = (t * 100).toFixed(1);
    const y = (46 - v * 36).toFixed(1);
    pts.push(`${x},${y}`);
  }
  const pathD = `M ${pts.join(' L ')}`;

  return (
    <div
      className="mt-1 flex flex-col gap-1.5 rounded-xl border p-2"
      style={{
        borderColor: 'rgba(10,132,255,0.35)',
        backgroundColor: 'rgba(10,132,255,0.06)',
      }}
    >
      <div className="flex items-center gap-2">
        <svg viewBox="0 0 100 54" className="h-11 w-24 shrink-0 rounded-lg bg-black/25 p-1">
          <line x1="0" y1="46" x2="100" y2="46" stroke="rgba(255,255,255,0.16)" strokeWidth="0.7" />
          <line x1="0" y1="10" x2="100" y2="10" stroke="rgba(255,255,255,0.16)" strokeWidth="0.7" />
          <line x1="0" y1="46" x2="100" y2="10" stroke="rgba(255,255,255,0.18)" strokeDasharray="2 2" strokeWidth="0.8" />
          <path d={pathD} fill="none" stroke="#0A84FF" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="0" cy="46" r="2.6" fill="#FF9F0A" />
          <circle cx="100" cy="10" r="2.6" fill="#0A84FF" />
        </svg>
        <div className="flex flex-1 flex-wrap gap-1">
          {EASINGS.map((e) => {
            const active = easing === e.id;
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => onChange(e.id)}
                className="rounded-full border px-2 py-0.5 text-[9px] font-semibold cursor-pointer"
                style={{
                  borderColor: active ? '#0A84FF' : 'var(--hzf-border)',
                  backgroundColor: active ? '#0A84FF' : 'var(--hzf-surface-alt)',
                  color: active ? '#FFFFFF' : 'var(--hzf-text)',
                }}
              >
                {e.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function KeyframedSliderRow({
  target,
  prop,
  label,
  min,
  max,
  step = 1,
  unit = '',
  value,
  onChange,
}: {
  target: KeyframeTarget;
  prop: KeyframeProp;
  label: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  value: number;
  onChange: (next: number) => void;
}) {
  const keyframes = useKeyframeStore((s) => s.keyframes);
  const addKeyframe = useKeyframeStore((s) => s.addKeyframe);
  const removeKeyframeAt = useKeyframeStore((s) => s.removeKeyframeAt);
  const removeKeyframe = useKeyframeStore((s) => s.removeKeyframe);
  const setSegmentEasing = useKeyframeStore((s) => s.setSegmentEasing);
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const setTime = usePlaybackStore((s) => s.setTime);

  const [graphOpen, setGraphOpen] = useState(false);

  const propKfs = keyframes
    .filter((k) => k.target === target && k.prop === prop)
    .sort((a, b) => a.time - b.time);
  const count = propKfs.length;
  const hasHere = propKfs.some((k) => Math.abs(k.time - currentTime) < 0.08);
  const activeEasing: EasingType =
    propKfs.length > 0 ? propKfs[propKfs.length - 1].easing : 'easeInOut';

  const shownValue =
    count >= 2
      ? Math.round(evaluateKeyframeValue(keyframes, target, prop, currentTime, value))
      : Math.round(value);

  const diamondColor = count >= 2 ? '#0A84FF' : count === 1 ? '#FF9F0A' : 'var(--hzf-text-muted)';
  const diamondBg = count >= 2 ? 'rgba(10,132,255,0.18)' : count === 1 ? 'rgba(255,159,10,0.18)' : 'transparent';

  const onDiamondTap = () => {
    if (hasHere) {
      removeKeyframeAt(target, prop, currentTime);
    } else {
      addKeyframe(target, prop, currentTime, shownValue, activeEasing);
      if (count >= 1) setGraphOpen(true);
    }
  };

  const onSliderChange = (next: number) => {
    onChange(next);
    if (count > 0) {
      addKeyframe(target, prop, currentTime, next, activeEasing);
    }
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onDiamondTap}
          title={
            count >= 2
              ? 'Animated (2+ keyframes) · Tap to toggle keyframe at playhead'
              : count === 1
              ? '1 keyframe set · Move time & drag slider to animate'
              : 'Tap to add first keyframe'
          }
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border cursor-pointer"
          style={{
            borderColor: count > 0 ? diamondColor : 'var(--hzf-border)',
            backgroundColor: diamondBg,
          }}
        >
          <span
            className="block h-2.5 w-2.5 rotate-45 rounded-[1px]"
            style={{
              backgroundColor: count > 0 ? diamondColor : 'transparent',
              border: count > 0 ? `1px solid ${diamondColor}` : '1.5px solid var(--hzf-text-muted)',
              boxShadow: count >= 2 ? '0 0 8px rgba(10,132,255,0.75)' : undefined,
            }}
          />
        </button>

        <span
          className="w-12 shrink-0 text-[10px] font-medium"
          style={{ color: count >= 2 ? '#0A84FF' : count === 1 ? '#FF9F0A' : 'var(--hzf-text-muted)' }}
        >
          {label}
        </span>

        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={shownValue}
          onChange={(e) => onSliderChange(Number(e.target.value))}
          className="flex-1"
        />

        <span className="w-9 shrink-0 text-right text-[10px] font-semibold tabular-nums" style={{ color: 'var(--hzf-text)' }}>
          {shownValue}
          {unit}
        </span>

        {count >= 2 && (
          <button
            type="button"
            onClick={() => setGraphOpen((o) => !o)}
            className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-full border px-1.5 text-[9px] font-semibold cursor-pointer"
            style={{
              borderColor: '#0A84FF',
              backgroundColor: graphOpen ? '#0A84FF' : 'rgba(10,132,255,0.12)',
              color: graphOpen ? '#FFFFFF' : '#0A84FF',
            }}
            title="Show easing curve graph"
          >
            <TrendingUp className="h-2.5 w-2.5" /> {count}
          </button>
        )}
      </div>

      {count >= 2 && graphOpen && (
        <>
          <EasingCurveGraph
            easing={activeEasing}
            onChange={(next) => setSegmentEasing(target, prop, next)}
          />
          <div className="mt-1 flex flex-wrap gap-1">
            {propKfs.map((kf) => (
              <div
                key={kf.id}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px]"
                style={{
                  borderColor: Math.abs(kf.time - currentTime) < 0.08 ? '#0A84FF' : 'var(--hzf-border)',
                  backgroundColor: 'var(--hzf-surface-alt)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setTime(kf.time)}
                  className="font-semibold cursor-pointer"
                  style={{ color: 'var(--hzf-text)' }}
                >
                  {kf.time.toFixed(1)}s · {kf.value}
                  {unit}
                </button>
                <button
                  type="button"
                  onClick={() => removeKeyframe(kf.id)}
                  className="text-red-400 cursor-pointer"
                  title="Delete keyframe"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function QuickActionBar() {
  const preview = useTimelineStore((s) => s.layerPreview);
  const cropMask = useTimelineStore((s) => s.cropMask);
  const updateCropMask = useTimelineStore((s) => s.updateCropMask);
  const resetCropMask = useTimelineStore((s) => s.resetCropMask);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const shapes = useKeyframeStore((s) => s.shapes);
  const addShape = useKeyframeStore((s) => s.addShape);
  const updateShape = useKeyframeStore((s) => s.updateShape);
  const removeShape = useKeyframeStore((s) => s.removeShape);
  const clearPropertyKeyframes = useKeyframeStore((s) => s.clearPropertyKeyframes);

  const [panel, setPanel] = useState<QuickPanel>('none');
  const [cropTarget, setCropTarget] = useState<CropTarget>('video');
  const [transformTarget, setTransformTarget] = useState<KeyframeTarget>('video');
  const [textTarget, setTextTarget] = useState<TextTarget>('text');
  const [shapeColor, setShapeColor] = useState<string>('#0A84FF');

  const [localVals, setLocalVals] = useState<Record<string, number>>({
    scale: 100,
    x: 0,
    y: 0,
    rotate: 0,
    opacity: 100,
    volume: 100,
  });

  const cm = cropMask[cropTarget];
  const toggle = (next: QuickPanel) => setPanel((p) => (p === next ? 'none' : next));

  const getVal = (prop: string, fallback: number) =>
    localVals[prop] !== undefined ? localVals[prop] : fallback;
  const setVal = (prop: string, next: number) =>
    setLocalVals((prev) => ({ ...prev, [prop]: next }));

  const totalKfs = keyframes.length;

  return (
    <div className="mx-2 mb-1.5 flex shrink-0 flex-col gap-1.5">
      <div
        className="flex items-center gap-1.5 overflow-x-auto rounded-full border p-1"
        style={{
          borderColor: 'var(--hzf-border)',
          backgroundColor: 'var(--hzf-surface)',
          backdropFilter: 'blur(24px) saturate(190%)',
          WebkitBackdropFilter: 'blur(24px) saturate(190%)',
        }}
      >
        <button
          type="button"
          onClick={() => toggle('crop')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{
            borderColor: panel === 'crop' ? 'var(--hzf-accent)' : 'transparent',
            backgroundColor: panel === 'crop' ? 'var(--hzf-accent)' : 'transparent',
            color: panel === 'crop' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
          }}
        >
          <Crop className="h-3 w-3" /> Crop & Mask
        </button>

        <button
          type="button"
          onClick={() => toggle('transform')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{
            borderColor: panel === 'transform' ? 'var(--hzf-accent)' : 'transparent',
            backgroundColor: panel === 'transform' ? 'var(--hzf-accent)' : 'transparent',
            color: panel === 'transform' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
          }}
        >
          <Sliders className="h-3 w-3" /> Motion{totalKfs > 0 ? ` (${totalKfs})` : ''}
        </button>

        <button
          type="button"
          onClick={() => toggle('shapes')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{
            borderColor: panel === 'shapes' ? 'var(--hzf-accent)' : 'transparent',
            backgroundColor: panel === 'shapes' ? 'var(--hzf-accent)' : 'transparent',
            color: panel === 'shapes' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
          }}
        >
          <Shapes className="h-3 w-3" /> Shapes
        </button>

        <button
          type="button"
          onClick={() => toggle('text')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{
            borderColor: panel === 'text' ? 'var(--hzf-accent)' : 'transparent',
            backgroundColor: panel === 'text' ? 'var(--hzf-accent)' : 'transparent',
            color: panel === 'text' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
          }}
        >
          <Type className="h-3 w-3" /> Text
        </button>

        <button
          type="button"
          onClick={() => toggle('audio')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{
            borderColor: panel === 'audio' ? 'var(--hzf-accent)' : 'transparent',
            backgroundColor: panel === 'audio' ? 'var(--hzf-accent)' : 'transparent',
            color: panel === 'audio' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
          }}
        >
          Voice
        </button>
      </div>

      {panel === 'crop' && (
        <div
          className="flex max-h-56 flex-col gap-2 overflow-y-auto rounded-2xl border p-2.5 text-[10px]"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)', backdropFilter: 'blur(24px) saturate(190%)' }}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              {(['video', 'image'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCropTarget(t)}
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold cursor-pointer"
                  style={{
                    borderColor: cropTarget === t ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    backgroundColor: cropTarget === t ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                    color: cropTarget === t ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                  }}
                >
                  <Layers className="h-2.5 w-2.5" /> {t === 'image' ? 'Photo' : 'Video'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  resetCropMask(cropTarget);
                  clearPropertyKeyframes(cropTarget, 'cropTop');
                  clearPropertyKeyframes(cropTarget, 'cropBottom');
                  clearPropertyKeyframes(cropTarget, 'cropLeft');
                  clearPropertyKeyframes(cropTarget, 'cropRight');
                }}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium cursor-pointer"
                style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
              >
                <RotateCcw className="h-2.5 w-2.5" /> Reset
              </button>
              <button type="button" onClick={() => setPanel('none')} className="rounded-full p-1 cursor-pointer" style={{ color: 'var(--hzf-text-muted)' }}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex gap-1">
            {(['none', 'rounded', 'circle', 'diamond'] as MaskShape[]).map((maskShape) => (
              <button
                key={maskShape}
                type="button"
                onClick={() => updateCropMask(cropTarget, { maskShape })}
                className="flex-1 rounded-full border py-1 font-semibold capitalize cursor-pointer"
                style={{
                  borderColor: cm.maskShape === maskShape ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: cm.maskShape === maskShape ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                  color: cm.maskShape === maskShape ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                }}
              >
                {maskShape === 'none' ? 'Rect' : maskShape}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <KeyframedSliderRow
              target={cropTarget}
              prop="cropTop"
              label="Top"
              min={0}
              max={45}
              unit="%"
              value={cm.cropTop}
              onChange={(v) => updateCropMask(cropTarget, { cropTop: v })}
            />
            <KeyframedSliderRow
              target={cropTarget}
              prop="cropBottom"
              label="Bottom"
              min={0}
              max={45}
              unit="%"
              value={cm.cropBottom}
              onChange={(v) => updateCropMask(cropTarget, { cropBottom: v })}
            />
            <KeyframedSliderRow
              target={cropTarget}
              prop="cropLeft"
              label="Left"
              min={0}
              max={45}
              unit="%"
              value={cm.cropLeft}
              onChange={(v) => updateCropMask(cropTarget, { cropLeft: v })}
            />
            <KeyframedSliderRow
              target={cropTarget}
              prop="cropRight"
              label="Right"
              min={0}
              max={45}
              unit="%"
              value={cm.cropRight}
              onChange={(v) => updateCropMask(cropTarget, { cropRight: v })}
            />
          </div>
          <p className="text-[9px]" style={{ color: 'var(--hzf-text-muted)' }}>
            ◇ Gray = static · ◆ Amber = 1st keyframe · ◆ Blue = animated (tap graph icon to ease)
          </p>
        </div>
      )}

      {panel === 'transform' && (
        <div
          className="flex max-h-60 flex-col gap-2 overflow-y-auto rounded-2xl border p-2.5 text-[10px]"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)', backdropFilter: 'blur(24px) saturate(190%)' }}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex flex-1 gap-1 overflow-x-auto">
              {([
                { id: 'video', label: 'Video' },
                { id: 'image', label: 'Photo' },
                { id: 'text', label: 'Text' },
                { id: 'subtitle', label: 'Sub' },
                { id: 'shape', label: 'Shape' },
              ] as { id: KeyframeTarget; label: string }[]).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTransformTarget(t.id)}
                  className="shrink-0 rounded-full border px-2 py-0.5 font-semibold cursor-pointer"
                  style={{
                    borderColor: transformTarget === t.id ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    backgroundColor: transformTarget === t.id ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                    color: transformTarget === t.id ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setPanel('none')} className="rounded-full p-1 cursor-pointer" style={{ color: 'var(--hzf-text-muted)' }}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-col gap-1.5">
            <KeyframedSliderRow
              target={transformTarget}
              prop="scale"
              label="Scale"
              min={10}
              max={300}
              step={2}
              unit="%"
              value={getVal('scale', 100)}
              onChange={(v) => setVal('scale', v)}
            />
            <KeyframedSliderRow
              target={transformTarget}
              prop="x"
              label="Move X"
              min={-100}
              max={100}
              step={1}
              unit="%"
              value={getVal('x', 0)}
              onChange={(v) => setVal('x', v)}
            />
            <KeyframedSliderRow
              target={transformTarget}
              prop="y"
              label="Move Y"
              min={-100}
              max={100}
              step={1}
              unit="%"
              value={getVal('y', 0)}
              onChange={(v) => setVal('y', v)}
            />
            <KeyframedSliderRow
              target={transformTarget}
              prop="rotate"
              label="Rotate"
              min={-180}
              max={180}
              step={1}
              unit="°"
              value={getVal('rotate', 0)}
              onChange={(v) => setVal('rotate', v)}
            />
            <KeyframedSliderRow
              target={transformTarget}
              prop="opacity"
              label="Opacity"
              min={0}
              max={100}
              step={1}
              unit="%"
              value={getVal('opacity', 100)}
              onChange={(v) => setVal('opacity', v)}
            />
          </div>
        </div>
      )}

      {panel === 'shapes' && (
        <div
          className="flex max-h-56 flex-col gap-2 overflow-y-auto rounded-2xl border p-2.5 text-[10px]"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)', backdropFilter: 'blur(24px) saturate(190%)' }}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5">
              {SHAPE_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setShapeColor(hex)}
                  className="h-5 w-5 rounded-full border-2 cursor-pointer"
                  style={{
                    backgroundColor: hex,
                    borderColor: shapeColor === hex ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  }}
                />
              ))}
            </div>
            <button type="button" onClick={() => setPanel('none')} className="rounded-full p-1 cursor-pointer" style={{ color: 'var(--hzf-text-muted)' }}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {SHAPE_LIST.map((sh) => (
              <button
                key={sh.id}
                type="button"
                onClick={() => addShape(sh.id, shapeColor)}
                className="rounded-full border py-1 font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--hzf-border)',
                  backgroundColor: 'var(--hzf-surface-alt)',
                  color: 'var(--hzf-text)',
                }}
              >
                + {sh.label}
              </button>
            ))}
          </div>

          {shapes.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {shapes.map((sh) => (
                <div key={sh.id} className="flex items-center gap-2 rounded-xl border p-1.5" style={{ borderColor: 'var(--hzf-border)' }}>
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: sh.color }} />
                  <span className="w-10 shrink-0 font-semibold capitalize">{sh.kind}</span>
                  <input
                    type="range"
                    min={20}
                    max={220}
                    value={sh.size}
                    onChange={(e) => updateShape(sh.id, { size: Number(e.target.value) })}
                    className="flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => removeShape(sh.id)}
                    className="text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              <KeyframedSliderRow
                target="shape"
                prop="size"
                label="All Size"
                min={20}
                max={220}
                unit="%"
                value={shapes[shapes.length - 1]?.size ?? 100}
                onChange={(v) => {
                  const last = shapes[shapes.length - 1];
                  if (last) updateShape(last.id, { size: v });
                }}
              />
            </div>
          )}
        </div>
      )}

      {panel === 'text' && (
        <div
          className="flex flex-col gap-2 rounded-2xl border p-2.5 text-[10px]"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)', backdropFilter: 'blur(24px) saturate(190%)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex gap-1">
              {(['text', 'subtitle'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTextTarget(t)}
                  className="rounded-full border px-2.5 py-0.5 font-semibold cursor-pointer"
                  style={{
                    borderColor: textTarget === t ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    backgroundColor: textTarget === t ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                    color: textTarget === t ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                  }}
                >
                  {t === 'text' ? 'Title' : 'Subtitle'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPanel('none')}
              className="rounded-full border px-2.5 py-0.5 font-semibold cursor-pointer"
              style={{
                borderColor: 'var(--hzf-accent)',
                backgroundColor: 'var(--hzf-accent)',
                color: 'var(--hzf-accent-ink, #FFFFFF)',
              }}
            >
              Done
            </button>
          </div>
          <input
            type="text"
            autoFocus
            value={textTarget === 'text' ? preview.sampleText : preview.subtitleText}
            onChange={(e) =>
              updateLayerPreview(
                textTarget === 'text'
                  ? { sampleText: e.target.value }
                  : { subtitleText: e.target.value },
              )
            }
            placeholder={textTarget === 'text' ? 'Type title text…' : 'Type subtitle text…'}
            className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
            style={{
              borderColor: 'var(--hzf-border)',
              backgroundColor: 'var(--hzf-surface-alt)',
              color: 'var(--hzf-text)',
            }}
          />
        </div>
      )}

      {panel === 'audio' && (
        <div
          className="flex flex-col gap-2 rounded-2xl border p-2.5 text-[10px]"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)', backdropFilter: 'blur(24px) saturate(190%)' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold" style={{ color: 'var(--hzf-text)' }}>
              Voice / Audio Keyframes
            </span>
            <button type="button" onClick={() => setPanel('none')} className="rounded-full p-1 cursor-pointer" style={{ color: 'var(--hzf-text-muted)' }}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <KeyframedSliderRow
            target="audio"
            prop="volume"
            label="Volume"
            min={0}
            max={200}
            step={5}
            unit="%"
            value={getVal('volume', 100)}
            onChange={(v) => setVal('volume', v)}
          />
          <p className="text-[9px]" style={{ color: 'var(--hzf-text-muted)' }}>
            ◇ Gray = static · ◆ Amber = 1st keyframe · ◆ Blue = fade/animation with curve graph
          </p>
        </div>
      )}
    </div>
  );
}
