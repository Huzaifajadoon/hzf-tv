import { useEffect } from 'react';
import { useUiStore } from './stores/uiStore';
import { ThemeDrawer } from './ui-shell/ThemeDrawer';
import { TopBar } from './ui-shell/TopBar';
import { Workspace } from './ui-shell/Workspace';

export function App() {
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--hzf-bg', theme.bg);
    root.style.setProperty('--hzf-surface', theme.surface);
    root.style.setProperty('--hzf-surface-alt', theme.surfaceAlt);
    root.style.setProperty('--hzf-border', theme.border);
    root.style.setProperty('--hzf-text', theme.text);
    root.style.setProperty('--hzf-text-muted', theme.textMuted);
    root.style.setProperty('--hzf-accent', theme.accent);
    root.style.setProperty('--hzf-accent-2', theme.accentSecondary);
    root.style.setProperty('--hzf-playhead', theme.playhead);
    root.style.setProperty('--hzf-radius', `${theme.radiusPx}px`);
    root.style.setProperty('--hzf-radius-sm', `${Math.max(2, theme.radiusPx - 4)}px`);
    root.style.setProperty('--hzf-glass-blur', `${theme.glassBlurPx}px`);
    root.style.fontSize = `${theme.fontScalePct}%`;
    root.dir = theme.rtlUi ? 'rtl' : 'ltr';
    root.setAttribute('data-hzf-theme', theme.presetId);
  }, [theme]);

  return (
    <div
      className="flex h-dvh w-screen flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--hzf-bg)',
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
