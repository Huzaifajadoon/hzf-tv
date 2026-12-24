import { Lock, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { BlendCategory, BlendModeValue } from '../../types/studio';

const BLEND_GROUPS: Record<BlendCategory, { label: string; modes: { id: BlendModeValue; name: string }[] }> = {
  normal: { label: 'Normal', modes: [{ id: 'normal', name: 'Normal' }] },
  light: {
    label: 'Add Light / Glow',
    modes: [
      { id: 'screen', name: 'Screen' },
      { id: 'plus-lighter', name: 'Add' },
      { id: 'lighten', name: 'Lighten' },
    ],
  },
  shadow: {
    label: 'Shadow / Texture',
    modes: [
      { id: 'multiply', name: 'Multiply' },
      { id: 'darken', name: 'Darken' },
    ],
  },
  contrast: {
    label: 'Contrast / Grade',
    modes: [
      { id: 'overlay', name: 'Overlay' },
      { id: 'soft-light', name: 'Soft Light' },
      { id: 'hard-light', name: 'Hard Light' },
    ],
  },
  stylize: {
    label: 'Stylize / Glitch',
    modes: [
      { id: 'difference', name: 'Difference' },
      { id: 'exclusion', name: 'Exclusion' },
      { id: 'hue', name: 'Hue' },
      { id: 'color', name: 'Color' },
      { id: 'luminosity', name: 'Luminosity' },
    ],
  },
};

export function InspectorPanel() {
  const preview = useTimelineStore((s) => s.layerPreview);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const [category, setCategory] = useState<BlendCategory>('light');
  const [proDropdown, setProDropdown] = useState(false);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-xs">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Universal Blend & Layer</h3>
        <button
          type="button"
          onClick={() => setProDropdown(!proDropdown)}
          className="rounded border px-2 py-0.5 text-[10px] font-medium cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
        >
          {proDropdown ? 'Easy Tabs' : 'Pro List'}
        </button>
      </div>

      {/* Text Content */}
      <label className="space-y-1">
        <span style={{ color: 'var(--hzf-text-muted)' }}>Overlay / Blend Text</span>
        <input
          value={preview.sampleText}
          onChange={(e) => updateLayerPreview({ sampleText: e.target.value }, 'Edited overlay text')}
          className="w-full rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 outline-none"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)', color: 'var(--hzf-text)' }}
        />
      </label>

      {/* Blend Mode Picker */}
      <section
        className="space-y-2 rounded-[var(--hzf-radius-sm)] border p-2.5"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)' }}
      >
        <div className="flex items-center justify-between">
          <span className="font-medium">Goal-Based Blend Mode</span>
          <span className="font-mono text-[10px]" style={{ color: 'var(--hzf-accent)' }}>
            {preview.blendMode}
          </span>
        </div>

        {!proDropdown ? (
          <>
            <div className="flex flex-wrap gap-1">
              {(Object.keys(BLEND_GROUPS) as BlendCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    updateLayerPreview({ blendMode: BLEND_GROUPS[cat].modes[0].id }, `Blend -> ${cat}`);
                  }}
                  className="rounded px-2 py-1 text-[10px] font-medium cursor-pointer"
                  style={{
                    backgroundColor: category === cat ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                    color: category === cat ? '#0A0A0C' : 'var(--hzf-text-muted)',
                  }}
                >
                  {BLEND_GROUPS[cat].label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1 pt-1">
              {BLEND_GROUPS[category].modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateLayerPreview({ blendMode: m.id }, `Blend mode ${m.name}`)}
                  className="rounded border px-2 py-0.5 text-[10px] cursor-pointer"
                  style={{
                    borderColor: preview.blendMode === m.id ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    color: preview.blendMode === m.id ? 'var(--hzf-accent)' : 'var(--hzf-text)',
                  }}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <select
            value={preview.blendMode}
            onChange={(e) => updateLayerPreview({ blendMode: e.target.value as BlendModeValue }, 'Blend mode dropdown')}
            className="w-full rounded border px-2 py-1.5"
            style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)', color: 'var(--hzf-text)' }}
          >
            {Object.values(BLEND_GROUPS)
              .flatMap((g) => g.modes)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.id})
                </option>
              ))}
          </select>
        )}

        <label className="block space-y-0.5 pt-1">
          <div className="flex justify-between text-[11px]">
            <span>Opacity</span>
            <span>{preview.opacity}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={preview.opacity}
            onChange={(e) => updateLayerPreview({ opacity: Number(e.target.value) }, 'Changed opacity')}
            className="w-full accent-[var(--hzf-accent)]"
          />
        </label>

        <label className="block space-y-0.5">
          <div className="flex justify-between text-[11px]">
            <span>Fill</span>
            <span>{preview.fill}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={preview.fill}
            onChange={(e) => updateLayerPreview({ fill: Number(e.target.value) }, 'Changed fill')}
            className="w-full accent-[var(--hzf-accent)]"
          />
        </label>
      </section>

      {/* Glastic Subtitle Style (respects Brand Lock!) */}
      <section
        className="space-y-2 rounded-[var(--hzf-radius-sm)] border p-2.5"
        style={{ borderColor: brandLocked ? 'var(--hzf-accent)' : 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)' }}
      >
        <div className="flex items-center justify-between">
          <span className="font-medium">Glastic Subtitle Style</span>
          {brandLocked && (
            <span className="inline-flex items-center gap-1 text-[10px]" style={{ color: 'var(--hzf-accent)' }}>
              <Lock className="h-3 w-3" /> Brand Locked
            </span>
          )}
        </div>
        <label className="block space-y-0.5">
          <div className="flex justify-between text-[11px]">
            <span>Glass Blur</span>
            <span>{preview.glassBlurPx}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={30}
            disabled={brandLocked}
            value={preview.glassBlurPx}
            onChange={(e) => updateLayerPreview({ glassBlurPx: Number(e.target.value) }, 'Changed subtitle blur')}
            className="w-full accent-[var(--hzf-accent)]"
          />
        </label>
        <label className="block space-y-0.5">
          <div className="flex justify-between text-[11px]">
            <span>Glass Tint Opacity</span>
            <span>{Math.round(preview.glassOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.95}
            step={0.05}
            disabled={brandLocked}
            value={preview.glassOpacity}
            onChange={(e) => updateLayerPreview({ glassOpacity: Number(e.target.value) }, 'Changed subtitle tint')}
            className="w-full accent-[var(--hzf-accent)]"
          />
        </label>
        <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
          <input
            type="checkbox"
            disabled={brandLocked}
            checked={preview.showSafeZone}
            onChange={(e) => updateLayerPreview({ showSafeZone: e.target.checked }, 'Toggled safe zone')}
          />
          Show Safe Margin Guide
        </label>
      </section>

      <div
        className="flex items-start gap-2 rounded-[var(--hzf-radius-sm)] border p-2 text-[11px]"
        style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)', color: 'var(--hzf-text-muted)' }}
      >
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--hzf-accent)' }} />
        <span>
          <strong>Module 3 & 6 next:</strong> Text-as-Mask cutouts, AI Background Removal, and Smart Blend Advisor plug straight into this panel.
        </span>
      </div>
    </div>
  );
}
