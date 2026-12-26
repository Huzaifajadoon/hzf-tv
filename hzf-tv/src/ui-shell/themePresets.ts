import type { ThemeTokens } from '../types/studio';

const base = {
  density: 'touch' as const,
  fontScalePct: 100,
  rtlUi: false,
  mirroredLayout: false,
  waveformStyle: 'mirrored' as const,
};

export const THEME_PRESETS: ThemeTokens[] = [
  {
    ...base, presetId: 'liquid-glass-dark', name: 'Liquid Glass (Black)', isLight: false,
    bg: '#000000', surface: '#1c1c1e', surfaceAlt: '#2c2c2e', border: '#3a3a3c',
    text: '#ffffff', textMuted: '#aeaeb2', accent: '#f5f5f7', accentSecondary: '#8e8e93',
    playhead: '#ffffff', radiusPx: 20, glassBlurPx: 30, glassOpacity: 0.62,
  },
  {
    ...base, presetId: 'graphite', name: 'Graphite Gray', isLight: false,
    bg: '#0a0a0b', surface: '#232326', surfaceAlt: '#313135', border: '#43434a',
    text: '#f4f4f5', textMuted: '#a1a1aa', accent: '#d4d4d8', accentSecondary: '#71717a',
    playhead: '#fafafa', radiusPx: 18, glassBlurPx: 24, glassOpacity: 0.7,
  },
  {
    ...base, presetId: 'pure-light', name: 'Pure Light Glass', isLight: true,
    bg: '#f2f2f7', surface: '#ffffff', surfaceAlt: '#e5e5ea', border: '#d1d1d6',
    text: '#000000', textMuted: '#636366', accent: '#1c1c1e', accentSecondary: '#8e8e93',
    playhead: '#000000', radiusPx: 20, glassBlurPx: 26, glassOpacity: 0.8,
  },
  {
    ...base, presetId: 'noir-mono', name: 'Noir Mono', isLight: false,
    bg: '#000000', surface: '#101010', surfaceAlt: '#1a1a1a', border: '#2e2e2e',
    text: '#ffffff', textMuted: '#8e8e93', accent: '#ffffff', accentSecondary: '#5a5a5e',
    playhead: '#ffffff', radiusPx: 6, glassBlurPx: 0, glassOpacity: 1,
  },
  {
    ...base, presetId: 'frosted-silver', name: 'Frosted Silver', isLight: false,
    bg: '#0e0f12', surface: '#2a2d34', surfaceAlt: '#3a3e47', border: '#4c515c',
    text: '#f8fafc', textMuted: '#b6bcc8', accent: '#e2e8f0', accentSecondary: '#94a3b8',
    playhead: '#ffffff', radiusPx: 24, glassBlurPx: 34, glassOpacity: 0.55,
  },
];

export const DEFAULT_THEME = THEME_PRESETS[0];
