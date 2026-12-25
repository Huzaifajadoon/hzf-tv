import { Monitor, Moon, RotateCcw, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useUiStore } from '../stores/uiStore';
import { THEME_PRESETS } from './themePresets';

export type AppearanceMode = 'auto' | 'dark' | 'light';

export interface AccentOption {
  id: string;
  label: string;
  swatch: string;
  dark: string;
  darkTop: string;
  darkBottom: string;
  darkInk: string;
  light: string;
  lightTop: string;
  lightBottom: string;
  lightInk: string;
  glow: string;
}

export const ACCENT_OPTIONS: AccentOption[] = [
  {
    id: 'bw',
    label: 'B&W',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #8e8e93 50%, #1c1c1e 100%)',
    dark: '#f5f5f7',
    darkTop: '#ffffff',
    darkBottom: '#d8d8de',
    darkInk: '#0a0a0d',
    light: '#1c1c1e',
    lightTop: '#3a3a3c',
    lightBottom: '#0a0a0d',
    lightInk: '#ffffff',
    glow: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'blue',
    label: 'Blue',
    swatch: '#0a84ff',
    dark: '#0a84ff',
    darkTop: '#389bff',
    darkBottom: '#0066dd',
    darkInk: '#ffffff',
    light: '#007aff',
    lightTop: '#3395ff',
    lightBottom: '#0062d6',
    lightInk: '#ffffff',
    glow: 'rgba(10, 132, 255, 0.36)',
  },
  {
    id: 'purple',
    label: 'Purple',
    swatch: '#bf5af2',
    dark: '#bf5af2',
    darkTop: '#d482ff',
    darkBottom: '#9333ea',
    darkInk: '#ffffff',
    light: '#af52de',
    lightTop: '#c772f0',
    lightBottom: '#8932b8',
    lightInk: '#ffffff',
    glow: 'rgba(191, 90, 242, 0.34)',
  },
  {
    id: 'pink',
    label: 'Pink',
    swatch: '#ff375f',
    dark: '#ff375f',
    darkTop: '#ff6482',
    darkBottom: '#d70038',
    darkInk: '#ffffff',
    light: '#ff2d55',
    lightTop: '#ff5c7c',
    lightBottom: '#d61c42',
    lightInk: '#ffffff',
    glow: 'rgba(255, 55, 95, 0.34)',
  },
  {
    id: 'red',
    label: 'Red',
    swatch: '#ff453a',
    dark: '#ff453a',
    darkTop: '#ff6961',
    darkBottom: '#d70015',
    darkInk: '#ffffff',
    light: '#ff3b30',
    lightTop: '#ff6259',
    lightBottom: '#d70015',
    lightInk: '#ffffff',
    glow: 'rgba(255, 69, 58, 0.34)',
  },
  {
    id: 'orange',
    label: 'Orange',
    swatch: '#ff9f0a',
    dark: '#ff9f0a',
    darkTop: '#ffb340',
    darkBottom: '#cc7a00',
    darkInk: '#0a0a0d',
    light: '#ff9500',
    lightTop: '#ffad33',
    lightBottom: '#c97500',
    lightInk: '#ffffff',
    glow: 'rgba(255, 159, 10, 0.34)',
  },
  {
    id: 'green',
    label: 'Green',
    swatch: '#30d158',
    dark: '#30d158',
    darkTop: '#5ee07e',
    darkBottom: '#1ea340',
    darkInk: '#0a0a0d',
    light: '#28cd41',
    lightTop: '#4cd964',
    lightBottom: '#1ca330',
    lightInk: '#ffffff',
    glow: 'rgba(48, 209, 88, 0.32)',
  },
  {
    id: 'teal',
    label: 'Teal',
    swatch: '#64d2ff',
    dark: '#64d2ff',
    darkTop: '#8ce0ff',
    darkBottom: '#0ea5e9',
    darkInk: '#0a0a0d',
    light: '#00a6d6',
    lightTop: '#33bef0',
    lightBottom: '#007ea3',
    lightInk: '#ffffff',
    glow: 'rgba(100, 210, 255, 0.34)',
  },
];

export function ThemeDrawer() {
  const open = useUiStore((s) => s.themeDrawerOpen);
  const setOpen = useUiStore((s) => s.setThemeDrawerOpen);
  const activePresetId = useUiStore((s) => s.theme.presetId);
  const applyThemePreset = useUiStore((s) => s.applyThemePreset);
  const themeLocked = useUiStore((s) => s.locks.themeLocked);

  const [appearance, setAppearance] = useState<AppearanceMode>(() => {
    try {
      const saved = localStorage.getItem('hzf-appearance');
      if (saved === 'dark' || saved === 'light' || saved === 'auto') return saved;
    } catch {
      // ignore storage errors
    }
    return 'auto';
  });

  const [accentId, setAccentId] = useState<string>(() => {
    try {
      return localStorage.getItem('hzf-accent-id') || 'bw';
    } catch {
      return 'bw';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('hzf-appearance', appearance);
      localStorage.setItem('hzf-accent-id', accentId);
    } catch {
      // ignore
    }
    window.dispatchEvent(
      new CustomEvent('hzf-theme-change', { detail: { appearance, accentId } }),
    );
  }, [appearance, accentId]);

  if (!open) return null;

  const handleReset = () => {
    if (themeLocked) return;
    applyThemePreset('apple-ios-dark');
    setAppearance('auto');
    setAccentId('bw');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.42)', backdropFilter: 'blur(8px)' }}
      onClick={() => setOpen(false)}
    >
      <aside
        className="w-full max-w-sm rounded-t-[28px] border p-4 shadow-2xl sm:rounded-[28px]"
        style={{
          backgroundColor: 'var(--hzf-surface)',
          borderColor: 'var(--hzf-border-strong)',
          color: 'var(--hzf-text)',
          backdropFilter: 'blur(32px) saturate(210%)',
          WebkitBackdropFilter: 'blur(32px) saturate(210%)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold tracking-tight">Appearance & Color</h2>
            <p className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
              Choose your UI style, mode, and color
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleReset}
              disabled={themeLocked}
              title="Reset theme to default"
              className="inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold cursor-pointer disabled:opacity-40"
              style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)', color: 'var(--hzf-text-muted)' }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Default
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full border cursor-pointer"
              style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mb-4">
          <div className="mb-1.5 text-[11px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
            UI Style
          </div>
          <div className="flex flex-wrap gap-1.5">
            {THEME_PRESETS.map((preset) => {
              const on = activePresetId === preset.presetId;
              return (
                <button
                  key={preset.presetId}
                  type="button"
                  disabled={themeLocked}
                  onClick={() => {
                    applyThemePreset(preset.presetId);
                    setAppearance(preset.isLight ? 'light' : 'dark');
                  }}
                  className="rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                  style={{
                    borderColor: on ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    backgroundColor: on ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                    color: on ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                  }}
                >
                  {[invalid URL]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mb-4">
          <div className="mb-1.5 text-[11px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
            Appearance
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'auto', label: 'Auto', Icon: Monitor },
              { id: 'dark', label: 'Dark', Icon: Moon },
              { id: 'light', label: 'Light', Icon: Sun },
            ] as const).map(({ id, label, Icon }) => {
              const on = appearance === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAppearance(id)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    borderColor: on ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    backgroundColor: on ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                    color: on ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-[11px] font-semibold" style={{ color: 'var(--hzf-text-muted)' }}>
            Color Theme
          </div>
          <div className="grid grid-cols-4 gap-2">
            {ACCENT_OPTIONS.map((opt) => {
              const on = accentId === [invalid URL];
              return (
                <button
                  key={[invalid URL]}
                  type="button"
                  onClick={() => setAccentId([invalid URL])}
                  className="flex flex-col items-center gap-1.5 rounded-2xl border p-2 text-[10px] font-semibold cursor-pointer"
                  style={{
                    borderColor: on ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                    backgroundColor: on ? 'var(--hzf-surface-alt)' : 'transparent',
                    color: 'var(--hzf-text)',
                  }}
                >
                  <span
                    className="h-7 w-7 rounded-full border shadow-sm"
                    style={{
                      background: [invalid URL],
                      borderColor: on ? 'var(--hzf-text)' : 'rgba(255,255,255,0.28)',
                    }}
                  />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
}
