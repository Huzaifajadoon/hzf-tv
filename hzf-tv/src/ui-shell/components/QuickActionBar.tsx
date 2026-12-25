import { Crop, Diamond, Layers, Plus, RotateCcw, Scissors, Shapes, Sliders, Sparkles, Trash2, Type, X } from 'lucide-react';
import { useState } from 'react';
import {
  type EasingType,
  type KeyframeProp,
  type KeyframeTarget,
  type ShapeKind,
  useKeyframeStore,
} from '../../stores/keyframeStore';
import { usePlaybackStore } from '../../stores/playbackStore';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { MaskShape } from '../../types/studio';

type QuickPanel = 'none' | 'crop' | 'text' | 'keyframes' | 'shapes';
type CropTarget = 'video' | 'image';
type TextTarget = 'text' | 'subtitle';

const PROP_META: Record<KeyframeProp, { label: string; min: number; max: number; step: number; unit: string }> = {
  scale: { label: 'Scale', min: 10, max: 300, step: 5, unit: '%' },
  x: { label: 'Move X', min: -100, max: 100, step: 2, unit: '%' },
  y: { label: 'Move Y', min: -100, max: 100, step: 2, unit: '%' },
  opacity: { label: 'Opacity', min: 0, max: 100, step: 5, unit: '%' },
  rotate: { label: 'Rotate', min: -180, max: 180, step: 5, unit: '°' },
  volume: { label: 'Volume', min: 0, max: 200, step: 5, unit: '%' },
};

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

export function QuickActionBar() {
  const preview = useTimelineStore((s) => s.layerPreview);
  const cropMask = useTimelineStore((s) => s.cropMask);
  const updateCropMask = useTimelineStore((s) => s.updateCropMask);
  const resetCropMask = useTimelineStore((s) => s.resetCropMask);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const setTime = usePlaybackStore((s) => s.setTime);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const keyframes = useKeyframeStore((s) => s.keyframes);
  const addKeyframe = useKeyframeStore((s) => s.addKeyframe);
  const removeKeyframe = useKeyframeStore((s) => s.removeKeyframe);
  const clearKeyframes = useKeyframeStore((s) => s.clearKeyframes);
  const shapes = useKeyframeStore((s) => s.shapes);
  const addShape = useKeyframeStore((s) => s.addShape);
  const updateShape = useKeyframeStore((s) => s.updateShape);
  const removeShape = useKeyframeStore((s) => s.removeShape);

  const [panel, setPanel] = useState<QuickPanel>('none');
  const [cropTarget, setCropTarget] = useState<CropTarget>('video');
  const [textTarget, setTextTarget] = useState<TextTarget>('text');
  const [kfTarget, setKfTarget] = useState<KeyframeTarget>('video');
  const [kfProp, setKfProp] = useState<KeyframeProp>('scale');
  const [kfEasing, setKfEasing] = useState<EasingType>('easeInOut');
  const [kfVal, setKfVal] = useState<number>(100);
  const [shapeColor, setShapeColor] = useState<string>('#0A84FF');

  const cm = cropMask[cropTarget];
  const toggle = (next: QuickPanel) => setPanel((p) => (p === next ? 'none' : next));
  const targetKfs = keyframes.filter((k) => k.target === kfTarget);
  const pMeta = PROP_META[kfProp];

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
          onClick={() => toggle('keyframes')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{
            borderColor: panel === 'keyframes' ? 'var(--hzf-accent)' : 'transparent',
            backgroundColor: panel === 'keyframes' ? 'var(--hzf-accent)' : 'transparent',
            color: panel === 'keyframes' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
          }}
        >
          <Diamond className="h-3 w-3" /> Keyframes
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
          onClick={() => setMobileTab('inspector')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{ color: 'var(--hzf-text-muted)', backgroundColor: 'transparent' }}
        >
          <Sliders className="h-3 w-3" /> Blend
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('transcript')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{ color: 'var(--hzf-text-muted)', backgroundColor: 'transparent' }}
        >
          <Sparkles className="h-3 w-3" /> AI Subs
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('timeline')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{ color: 'var(--hzf-text-muted)', backgroundColor: 'transparent' }}
        >
          <Scissors className="h-3 w-3" /> Cut
        </button>
      </div>

      {panel === 'crop' && (
        <div
          className="flex flex-col gap-2 rounded-2xl border p-2.5 text-[10px]"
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
                  setKfTarget(cropTarget);
                  setKfProp('scale');
                  addKeyframe(cropTarget, 'scale', currentTime, kfVal, kfEasing);
                  setPanel('keyframes');
                }}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold cursor-pointer"
                style={{
                  borderColor: 'var(--hzf-accent)',
                  backgroundColor: 'var(--hzf-accent)',
                  color: 'var(--hzf-accent-ink, #FFFFFF)',
                }}
                title="Add keyframe for this layer and open Keyframes"
              >
                <Diamond className="h-2.5 w-2.5" /> Keyframe
              </button>
              <button
                type="button"
                onClick={() => resetCropMask(cropTarget)}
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

          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {([
              { key: 'cropTop', label: 'Top' },
              { key: 'cropBottom', label: 'Bottom' },
              { key: 'cropLeft', label: 'Left' },
              { key: 'cropRight', label: 'Right' },
            ] as const).map(({ key, label }) => (
              <label key={key} className="flex items-center gap-1.5">
                <span className="w-10" style={{ color: 'var(--hzf-text-muted)' }}>{label}</span>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={cm[key]}
                  onChange={(e) => updateCropMask(cropTarget, { [key]: Number(e.target.value) })}
                  className="flex-1"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {panel === 'keyframes' && (
        <div
          className="flex max-h-60 flex-col gap-2 overflow-y-auto rounded-2xl border p-2.5 text-[10px]"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)', backdropFilter: 'blur(24px) saturate(190%)' }}
        >
          <div className="flex items-center justify-between gap-1">
            <div className="flex gap-1 overflow-x-auto">
              {([
                { id: 'video', label: 'Video' },
                { id: 'image', label: 'Photo' },
                { id: 'text', label: 'Text' },
                { id: 'subtitle', label: 'Sub' },
                { id: 'audio', label: 'Voice' },
              ] as { id: KeyframeTarget; label: string }[]).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setKfTarget(t.id);
                    if (t.id === 'audio') {
                      setKfProp('volume');
                      setKfVal(100);
                    }
                  }}
                  className="shrink-0 rounded-full border px-2 py-0.5 font-semibold cursor-pointer"
                  style={{
                    borderColor: kfTarget === t.id ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    backgroundColor: kfTarget === t.id ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                    color: kfTarget === t.id ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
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

          <div className="flex gap-1 overflow-x-auto">
            {(['scale', 'x', 'y', 'opacity', 'rotate', 'volume'] as KeyframeProp[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setKfProp(p);
                  setKfVal(p === 'scale' || p === 'opacity' || p === 'volume' ? 100 : 0);
                }}
                className="shrink-0 rounded-full border px-2 py-0.5 font-medium cursor-pointer"
                style={{
                  borderColor: kfProp === p ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: kfProp === p ? 'var(--hzf-surface-alt)' : 'transparent',
                  color: 'var(--hzf-text)',
                }}
              >
                {PROP_META[p].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="w-12 font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>{pMeta.label}</span>
            <input
              type="range"
              min={pMeta.min}
              max={pMeta.max}
              step={pMeta.step}
              value={kfVal}
              onChange={(e) => setKfVal(Number(e.target.value))}
              className="flex-1"
            />
            <span className="w-10 text-right font-mono font-semibold">{kfVal}{pMeta.unit}</span>
          </div>

          <div className="flex gap-1 overflow-x-auto">
            {EASINGS.map((es) => (
              <button
                key={es.id}
                type="button"
                onClick={() => setKfEasing(es.id)}
                className="shrink-0 rounded-full border px-2 py-0.5 font-semibold cursor-pointer"
                style={{
                  borderColor: kfEasing === es.id ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: kfEasing === es.id ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                  color: kfEasing === es.id ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                }}
              >
                {es.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => addKeyframe(kfTarget, kfProp, currentTime, kfVal, kfEasing)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-full py-1.5 font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--hzf-accent)', color: 'var(--hzf-accent-ink, #FFFFFF)' }}
            >
              <Plus className="h-3 w-3" /> Add Keyframe at {currentTime.toFixed(1)}s
            </button>
            {targetKfs.length > 0 && (
              <button
                type="button"
                onClick={() => clearKeyframes(kfTarget)}
                className="rounded-full border px-2.5 py-1.5 font-medium cursor-pointer"
                style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
              >
                Clear
              </button>
            )}
          </div>

          {targetKfs.length > 0 && (
            <div className="flex flex-col gap-1">
              {targetKfs.map((k) => (
                <div
                  key={k.id}
                  className="flex items-center justify-between rounded-xl border px-2 py-1"
                  style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
                >
                  <button
                    type="button"
                    onClick={() => setTime(k.time)}
                    className="font-mono font-semibold cursor-pointer"
                    style={{ color: 'var(--hzf-text)', backgroundColor: 'transparent' }}
                  >
                    ◆ {k.time.toFixed(1)}s · {PROP_META[k.prop].label} {k.value}{PROP_META[k.prop].unit} ({k.easing})
                  </button>
                  <button
                    type="button"
                    onClick={() => removeKeyframe(k.id)}
                    className="rounded p-0.5 cursor-pointer"
                    style={{ color: '#FF453A', backgroundColor: 'transparent' }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {panel === 'shapes' && (
        <div
          className="flex max-h-56 flex-col gap-2 overflow-y-auto rounded-2xl border p-2.5 text-[10px]"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)', backdropFilter: 'blur(24px) saturate(190%)' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {SHAPE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setShapeColor(c)}
                  className="h-5 w-5 rounded-full border cursor-pointer"
                  style={{
                    backgroundColor: c,
                    borderColor: shapeColor === c ? 'var(--hzf-accent)' : 'rgba(255,255,255,0.35)',
                    transform: shapeColor === c ? 'scale(1.15)' : undefined,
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
                className="rounded-full border py-1.5 font-semibold cursor-pointer"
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
            <div className="flex flex-col gap-1">
              {shapes.map((sh) => (
                <div
                  key={sh.id}
                  className="flex items-center gap-2 rounded-xl border px-2 py-1"
                  style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
                >
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: sh.color }} />
                  <span className="font-semibold capitalize">{sh.kind}</span>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={sh.opacity}
                    onChange={(e) => updateShape(sh.id, { opacity: Number(e.target.value) })}
                    className="flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => removeShape(sh.id)}
                    className="rounded p-0.5 cursor-pointer"
                    style={{ color: '#FF453A', backgroundColor: 'transparent' }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {panel === 'text' && (
        <div
          className="flex flex-col gap-2 rounded-2xl border p-2.5 text-[10px]"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)', backdropFilter: 'blur(24px) saturate(190%)' }}
        >
          <div className="flex items-center justify-between gap-1.5">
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
              className="rounded-full px-2.5 py-0.5 font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--hzf-accent)', color: 'var(--hzf-accent-ink, #FFFFFF)' }}
            >
              Done
            </button>
          </div>
          <input
            type="text"
            autoFocus
            value={textTarget === 'text' ? preview.sampleText : preview.subtitleText}
            onChange={(e) =>
              textTarget === 'text'
                ? updateLayerPreview({ sampleText: e.target.value }, 'Edit title')
                : updateLayerPreview({ subtitleText: e.target.value }, 'Edit subtitle')
            }
            placeholder={textTarget === 'text' ? 'Type title words...' : 'Type subtitle words...'}
            className="w-full rounded-xl border px-3 py-1.5 text-xs"
          />
        </div>
      )}
    </div>
  );
}
