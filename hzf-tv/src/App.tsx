import { useEffect, useState } from 'react';
import { useUiStore } from './stores/uiStore';
import { ACCENT_OPTIONS, type AppearanceMode, ThemeDrawer } from './ui-shell/ThemeDrawer';
import { TopBar } from './ui-shell/TopBar';
import { Workspace } from './ui-shell/Workspace';

function getSystemScheme(): 'dark' | 'light' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function readAppearance(): AppearanceMode {
  try {
    const saved = localStorage.getItem('hzf-appearance');
    if (saved === 'dark' || saved === 'light' || saved === 'auto') return saved;
  } catch {
    // ignore
  }
  return 'auto';
}

function readAccentId(): string {
  try {
    return localStorage.getItem('hzf-accent-id') || 'bw';
  } catch {
    return 'bw';
  }
}

export function App() {
  const theme = useUiStore((s) => s.theme);
  const [sysScheme, setSysScheme] = useState<'dark' | 'light'>(getSystemScheme);
  const [appearance, setAppearance] = useState<AppearanceMode>(readAppearance);
  const [accentId, setAccentId] = useState<string>(readAccentId);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (e: MediaQueryListEvent) => setSysScheme(e.matches ? 'light' : 'dark');
    setSysScheme(mq.matches ? 'light' : 'dark');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onTheme = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (detail.appearance) setAppearance(detail.appearance);
      if (detail.accentId) setAccentId(detail.accentId);
    };
    window.addEventListener('hzf-theme-change', onTheme);
    return () => window.removeEventListener('hzf-theme-change', onTheme);
  }, []);

  const scheme = appearance === 'auto' ? sysScheme : appearance;

  useEffect(() => {
    const root = document.documentElement;
    const accent = ACCENT_OPTIONS.find((a) => [invalid URL] === accentId) ?? ACCENT_OPTIONS[0];
    root.setAttribute('data-color-scheme', scheme);
    root.setAttribute('data-hzf-theme', theme.presetId);

    root.style.setProperty('--hzf-radius', `${theme.radiusPx}px`);
    root.style.setProperty('--hzf-radius-sm', `${Math.max(2, Math.round(theme.radiusPx * 0.64))}px`);
    root.style.setProperty('--hzf-glass-blur', `${theme.glassBlurPx}px`);
    root.style.setProperty('--hzf-playhead', theme.playhead);

    root.style.setProperty('--hzf-accent', scheme === 'light' ? accent.light : accent.dark);
    root.style.setProperty('--hzf-accent-top', scheme === 'light' ? accent.lightTop : accent.darkTop);
    root.style.setProperty('--hzf-accent-bottom', scheme === 'light' ? accent.lightBottom : accent.darkBottom);
    root.style.setProperty('--hzf-accent-ink', scheme === 'light' ? accent.lightInk : accent.darkInk);
    root.style.setProperty('--hzf-accent-glow', accent.glow);
    root.dir = theme.rtlUi ? 'rtl' : 'ltr';
  }, [scheme, accentId, theme]);

  return (
    <div
      className="flex h-dvh w-screen flex-col overflow-hidden"
      style={{
        color: 'var(--hzf-text)',
      }}
    >
      <TopBar />
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <Workspace />
      </main>
      <ThemeDrawer />
    </div>
  );
}

export default App;
