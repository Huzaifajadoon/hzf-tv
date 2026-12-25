import { useEffect } from 'react';
import { TopBar } from './ui-shell/TopBar';
import { Workspace } from './ui-shell/Workspace';

export function App() {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-color-scheme', 'dark');
    root.setAttribute('data-hzf-theme', 'liquid-glass');
    root.dir = 'ltr';
  }, []);

  return (
    <div
      className="flex h-dvh w-screen flex-col overflow-hidden"
      style={{ color: 'var(--hzf-text)' }}
    >
      <TopBar />
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <Workspace />
      </main>
    </div>
  );
}

export default App;
