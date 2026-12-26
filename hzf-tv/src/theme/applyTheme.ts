import type { ThemeTokens } from '../types/studio';

function shade(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

export function applyTheme(t: ThemeTokens) {
  const s = document.documentElement.style;
  const light = t.isLight;
  const glass = t.glassOpacity;
  s.setProperty('--hzf-bg', t.bg);
  s.setProperty('--hzf-surface', rgba(t.surface, glass));
  s.setProperty('--hzf-surface-alt', light ? rgba('#000000', 0.05) : rgba('#ffffff', 0.07));
  s.setProperty('--hzf-surface-solid', rgba(t.surface, Math.min(1, glass + 0.2)));
  s.setProperty('--hzf-surface-elevated', rgba(t.surfaceAlt, Math.min(1, glass + 0.1)));
  s.setProperty('--hzf-text', t.text);
  s.setProperty('--hzf-text-muted', t.textMuted);
  s.setProperty('--hzf-border', light ? rgba('#000000', 0.12) : rgba('#ffffff', 0.14));
  s.setProperty('--hzf-border-strong', light ? rgba('#000000', 0.22) : rgba('#ffffff', 0.26));
  s.setProperty('--hzf-accent', t.accent);
  s.setProperty('--hzf-accent-2', t.accentSecondary);
  s.setProperty('--hzf-accent-top', shade(t.accent, 28));
  s.setProperty('--hzf-accent-bottom', shade(t.accent, -28));
  s.setProperty('--hzf-accent-ink', light ? '#ffffff' : (t.accent === '#ffffff' || t.accent === '#f5f5f7' ? '#000000' : '#ffffff'));
  s.setProperty('--hzf-accent-glow', rgba(t.accent, 0.4));
  s.setProperty('--hzf-playhead', t.playhead);
  s.setProperty('--hzf-radius', `${t.radiusPx}px`);
  s.setProperty('--hzf-radius-sm', `${Math.max(6, t.radiusPx - 6)}px`);
  s.setProperty('--hzf-glass-blur', `${t.glassBlurPx}px`);
  s.setProperty('--hzf-bg-glow-1', rgba(t.accent, 0.1));
  s.setProperty('--hzf-bg-glow-2', rgba(t.accentSecondary, 0.06));
  s.setProperty('--hzf-bg-glow-3', rgba(t.accent, 0.04));
  s.setProperty('--hzf-specular', light
    ? 'inset 0 1px 0 rgba(255,255,255,0.7), inset 0 -1px 0 rgba(0,0,0,0.04)'
    : 'inset 0 1px 0 rgba(255,255,255,0.18), inset 0 -1px 0 rgba(255,255,255,0.03)');
  document.documentElement.setAttribute('data-color-scheme', light ? 'light' : 'dark');
  document.documentElement.style.colorScheme = light ? 'light' : 'dark';
}
