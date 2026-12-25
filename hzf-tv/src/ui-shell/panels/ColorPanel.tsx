import { RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { COLOR_PRESETS, useMediaEffectsStore } from '../../stores/mediaEffectsStore';

export function ColorPanel() {
  const color = useMediaEffectsStore((s) => s.color);
  const setColor = useMediaEffectsStore((s) => s.setColor);
  const applyColorPreset = useMediaEffectsStore((s) => s.applyColorPreset);
  const resetColor = useMediaEffectsStore((s) => s.resetColor);
  const [showManual, setShowManual] = useState(true);

  const sliders: { key: 'exposure' | 'contrast' | 'saturation' | 'temperature' | 'vignette'; label: string; min: number; max: number; unit: string }[] = [
    { key: 'exposure', label: 'Exposure', min: 50, max: 150, unit: '%' },
    { key: 'contrast', label: 'Contrast', min: 50, max: 160, unit: '%' },
    { key: 'saturation', label: 'Saturation', min: 0, max: 200, unit: '%' },
    { key: 'temperature', label: 'Warm / Cool', min: -50, max: 50, unit: '' },
    { key: 'vignette', label: 'Vignette', min: 0, max: 80, unit: '%' },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto p-3 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold">
          <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--hzf-accent)' }} />
          <span>Color Grading</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowManual((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[10px] font-semibold ${showManual ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            Manual
          </button>
          <button
            type="button"
            onClick={resetColor}
            className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[10px] font-semibold"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Presets Grid */}
      <div className="grid grid-cols-4 gap-2">
        {COLOR_PRESETS.map((p) => {
          const active = color.presetId === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => applyColorPreset(p.id)}
              className={`hzf-glass-card flex cursor-pointer flex-col items-center gap-1.5 p-2 text-center ${active ? 'ring-2 ring-[#0A84FF]' : ''}`}
            >
              <span
                className="h-7 w-full rounded-lg border border-white/20"
                style={{ background: p.swatch }}
              />
              <span className="truncate w-full text-[10px] font-medium">{p.label}</span>
            </button>
          );
        })}
      </div>

      {/* Manual Basic Controls */}
      {showManual && (
        <div className="hzf-glass-card flex flex-col gap-2.5 p-3">
          {sliders.map((sl) => (
            <label key={sl.key} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span style={{ color: 'var(--hzf-text-muted)' }}>{sl.label}</span>
                <span className="font-semibold tabular-nums">
                  {color[sl.key] > 0 && sl.key === 'temperature' ? `+${color[sl.key]}` : color[sl.key]}
                  {sl.unit}
                </span>
              </div>
              <input
                type="range"
                min={sl.min}
                max={sl.max}
                value={color[sl.key]}
                onChange={(e) => setColor({ [sl.key]: Number(e.target.value) })}
                className="w-full"
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
export default ColorPanel;
