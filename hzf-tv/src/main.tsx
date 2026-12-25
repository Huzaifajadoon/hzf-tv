import 'dockview-react/dist/styles/dockview.css';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
// Global subtle haptic buzz on button taps (Android Chrome)
document.addEventListener('pointerdown', (e) => {
  const target = e.target as HTMLElement | null;
  if (target && target.closest('button:not(:disabled)')) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  }
}, { passive: true });
