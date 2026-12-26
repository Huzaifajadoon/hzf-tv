import { RotateCcw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const IOS_SWATCHES = [
  '#000000',
  '#FFFFFF',
  '#18181B',
  '#0A84FF',
  '#FF375F',
  '#FFD60A',
  '#30D158',
  '#BF5AF2',
  '#FF9F0A',
  '#64D2FF',
  '#1E293B',
  '#64748B',
];

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`.toUpperCase();
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { h: 210, s: 85, l: 50 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export interface IosColorPickerProps {
  label?: string;
  value: string;
  onChange: (hex: string) => void;
  defaultValue?: string;
  allowTransparent?: boolean;
  align?: 'left' | 'right';
  title?: string;
}

export function IosColorPicker({
  label,
  value,
  onChange,
  defaultValue = '#FFFFFF',
  allowTransparent = false,
  align = 'left',
  title,
}: IosColorPickerProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const isTransparent = !value || value.toLowerCase() === 'transparent';
  const parsed = isTransparent ? { h: 210, s: 85, l: 50 } : hexToHsl(value);
  const [hue, setHue] = useState(parsed.h);
  const [light, setLight] = useState(parsed.l);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains([invalid URL] as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocDown);
    document.addEventListener('touchstart', onDocDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      document.removeEventListener('touchstart', onDocDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const pick = (hex: string) => {
    onChange(hex);
    if (hex !== 'transparent') {
      const next = hexToHsl(hex);
      setHue(next.h);
      setLight(next.l);
    }
  };

  return (
    <div ref={wrapRef} className="relative inline-flex">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        title={title || label || 'Pick color'}
        aria-label={title || label || 'Pick color'}
        aria-expanded={open}
        className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1.5 px-2 py-1 text-[10px] font-semibold"
      >
        {label && <span style={{ color: 'var(--hzf-text-muted)' }}>{label}</span>}
        <span
          className="h-4 w-4 shrink-0 rounded-full border border-white/35"
          style={{
            background: isTransparent
              ? 'repeating-conic-gradient(#888 0% 25%, #333 0% 50%) 50% / 8px 8px'
              : value,
          }}
        />
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`hzf-glass-card absolute top-9 ${align === 'right' ? 'right-0' : 'left-0'} z-[120] flex w-60 flex-col gap-2.5 p-3 shadow-2xl`}
          style={{ backgroundColor: 'var(--hzf-surface-elevated)' }}
        >
          <div className="flex items-center justify-between text-[10px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
            <span>{label ? `${label} Color` : 'Color Picker'}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => pick(defaultValue)}
                className="cursor-pointer opacity-75 hover:opacity-100"
                title={`Reset to ${defaultValue}`}
              >
                <RotateCcw className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="cursor-pointer opacity-75 hover:opacity-100"
                title="Close"
                aria-label="Close color picker"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-1.5">
            {IOS_SWATCHES.map((c) => {
              const active = !isTransparent && value.toLowerCase() === c.toLowerCase();
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => pick(c)}
                  className={`h-6 w-full cursor-pointer rounded-full border ${active ? 'ring-2 ring-[#0A84FF] ring-offset-1 ring-offset-black' : ''}`}
                  style={{ background: c, borderColor: 'rgba(255,255,255,0.28)' }}
                  aria-label={`Select color ${c}`}
                />
              );
            })}
          </div>

          {allowTransparent && (
            <button
              type="button"
              onClick={() => pick('transparent')}
              className={`cursor-pointer rounded-lg border px-2 py-1 text-[10px] font-semibold ${isTransparent ? 'border-[#0A84FF] bg-[#0A84FF]/20 text-white' : 'border-white/15 bg-white/5 text-white/80'}`}
            >
              No Box / Transparent
            </button>
          )}

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
              <span>Hue</span>
              <span className="font-mono uppercase">{isTransparent ? 'NONE' : value}</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              value={hue}
              onChange={(e) => {
                const h = Number(e.target.value);
                setHue(h);
                onChange(hslToHex(h, 85, Math.max(8, Math.min(92, light || 50))));
              }}
              className="w-full"
              style={{
                background:
                  'linear-gradient(90deg,#ff3b30,#ff9500,#ffcc00,#34c759,#00c7be,#007aff,#af52de,#ff2d55,#ff3b30)',
              }}
            />
            <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
              <span>Shade / Tint</span>
              <span>{light}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={light}
              onChange={(e) => {
                const l = Number(e.target.value);
                setLight(l);
                onChange(hslToHex(hue, 85, l));
              }}
              className="w-full"
            />
          </div>
        </div>
      )}
    </div>
  );
}
export default IosColorPicker;
