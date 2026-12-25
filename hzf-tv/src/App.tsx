import { useEffect, useState } from 'react';
import { TopBar } from './ui-shell/TopBar';
import { Workspace } from './ui-shell/Workspace';

function getSystemScheme(): 'dark' | 'light' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function App() {
  const [scheme, setScheme] = useState<'dark' | 'light'>(getSystemScheme);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (e: MediaQueryListEvent) => setScheme(e.matches ? 'light' : 'dark');
    setScheme(mq.matches ? 'light' : 'dark');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-color-scheme', scheme);
    root.setAttribute('data-hzf-theme', scheme === 'light' ? 'apple-light' : 'apple-ios-dark');
    root.dir = 'ltr';
  }, [scheme]);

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
    </div>
  );
}

export default App;
