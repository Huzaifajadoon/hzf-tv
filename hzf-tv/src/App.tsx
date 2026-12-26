import { useEffect } from 'react';
import { TopBar } from './ui-shell/TopBar';
import { Workspace } from './ui-shell/Workspace';
import { useUiStore } from './stores/uiStore';
import { applyTheme } from './theme/applyTheme';

export function App() {
  const theme = useUiStore((s) => s.theme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dir = 'ltr';
    document.documentElement.setAttribute('data-hzf-theme', 'liquid-glass');
  }, []);

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden" style={{ color: 'var(--hzf-text)' }}>
      <TopBar />
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <Workspace />
      </main>
    </div>
  );
}

export default App;
