import { Crop, Layers, RotateCcw, Scissors, Sliders, Sparkles, Type, X } from 'lucide-react';
import { useState } from 'react';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { MaskShape } from '../../types/studio';

type QuickPanel = 'none' | 'crop' | 'text';
type CropTarget = 'video' | 'image';
type TextTarget = 'text' | 'subtitle';

export function QuickActionBar() {
  const preview = useTimelineStore((s) => s.layerPreview);
  const cropMask = useTimelineStore((s) => s.cropMask);
  const updateCropMask = useTimelineStore((s) => s.updateCropMask);
  const resetCropMask = useTimelineStore((s) => s.resetCropMask);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const [panel, setPanel] = useState<QuickPanel>('none');
  const [cropTarget, setCropTarget] = useState<CropTarget>('video');
  const [textTarget, setTextTarget] = useState<TextTarget>('text');

  const cm = cropMask[cropTarget];
  const toggle = (next: QuickPanel) => setPanel((p) => (p === next ? 'none' : next));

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
          onClick={() => toggle('text')}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
          style={{
            borderColor: panel === 'text' ? 'var(--hzf-accent)' : 'transparent',
            backgroundColor: panel === 'text' ? 'var(--hzf-accent)' : 'transparent',
            color: panel === 'text' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
          }}
        >
          <Type className="h-3 w-3" /> Edit Text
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
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface)',
            backdropFilter: 'blur(24px) saturate(190%)',
          }}
        >
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              {(['video', 'image'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCropTarget(t)}
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-semibold capitalize cursor-pointer"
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
                onClick={() => resetCropMask(cropTarget)}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium cursor-pointer"
                style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
              >
                <RotateCcw className="h-2.5 w-2.5" /> Reset
              </button>
              <button
                type="button"
                onClick={() => setPanel('none')}
                className="rounded-full p-1 cursor-pointer"
                style={{ color: 'var(--hzf-text-muted)' }}
                aria-label="Close"
              >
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

      {panel === 'text' && (
        <div
          className="flex flex-col gap-2 rounded-2xl border p-2.5 text-[10px]"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface)',
            backdropFilter: 'blur(24px) saturate(190%)',
          }}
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
