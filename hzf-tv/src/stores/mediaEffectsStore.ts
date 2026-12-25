import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ColorGradeState {
  presetId: string;
  exposure: number;    // 50..150 (100 default)
  contrast: number;    // 50..160 (100 default)
  saturation: number;  // 0..200 (100 default)
  temperature: number; // -50..50 (0 default)
  vignette: number;    // 0..80 (0 default)
}

export interface AudioMixState {
  presetId: string;
  volume: number;      // 0..150 (100 default)
  bass: number;        // -12..12 (0 default)
  treble: number;      // -12..12 (0 default)
  clarity: number;     // 0..100 (0 default)
  fadeInSec: number;   // 0..5 (0 default)
  fadeOutSec: number;  // 0..5 (0 default)
}

export const DEFAULT_COLOR: ColorGradeState = {
  presetId: 'natural',
  exposure: 100,
  contrast: 100,
  saturation: 100,
  temperature: 0,
  vignette: 0,
};

export const DEFAULT_AUDIO: AudioMixState = {
  presetId: 'natural',
  volume: 100,
  bass: 0,
  treble: 0,
  clarity: 0,
  fadeInSec: 0,
  fadeOutSec: 0,
};

// Clean, subtle, film-grade presets (scoped ONLY to video/photo media layers, never text/subtitles/shapes)
export const COLOR_PRESETS: { id: string; label: string; swatch: string; grade: Omit<ColorGradeState, 'presetId'> }[] = [
  { id: 'natural', label: 'Natural', swatch: 'linear-gradient(135deg,#6b7280,#9ca3af)', exposure: 100, contrast: 100, saturation: 100, temperature: 0, vignette: 0 },
  { id: 'cinema', label: 'Cinema', swatch: 'linear-gradient(135deg,#164e63,#d97706)', exposure: 98, contrast: 108, saturation: 104, temperature: -4, vignette: 12 },
  { id: 'warm', label: 'Warm Film', swatch: 'linear-gradient(135deg,#92400e,#fcd34d)', exposure: 102, contrast: 104, saturation: 106, temperature: 8, vignette: 8 },
  { id: 'moody', label: 'Moody', swatch: 'linear-gradient(135deg,#18181b,#52525b)', exposure: 94, contrast: 112, saturation: 88, temperature: -3, vignette: 18 },
  { id: 'bright', label: 'Clean Air', swatch: 'linear-gradient(135deg,#e0f2fe,#f8fafc)', exposure: 106, contrast: 103, saturation: 104, temperature: 2, vignette: 0 },
  { id: 'vibrant', label: 'Crisp Pop', swatch: 'linear-gradient(135deg,#ec4899,#3b82f6)', exposure: 103, contrast: 108, saturation: 116, temperature: 0, vignette: 0 },
  { id: 'vintage', label: 'Soft Mute', swatch: 'linear-gradient(135deg,#78716c,#d6d3d1)', exposure: 102, contrast: 96, saturation: 84, temperature: 6, vignette: 14 },
  { id: 'bw', label: 'Noir B&W', swatch: 'linear-gradient(135deg,#09090b,#e4e4e7)', exposure: 100, contrast: 116, saturation: 0, temperature: 0, vignette: 14 },
].map(({ id, label, swatch, ...grade }) => ({ id, label, swatch, grade }));

export const AUDIO_PRESETS: { id: string; label: string; desc: string; mix: Omit<AudioMixState, 'presetId'> }[] = [
  { id: 'natural', label: 'Natural', desc: 'Flat untouched voice', mix: { volume: 100, bass: 0, treble: 0, clarity: 0, fadeInSec: 0, fadeOutSec: 0 } },
  { id: 'podcast', label: 'Podcast', desc: 'Clear vocal presence', mix: { volume: 112, bass: 2, treble: 5, clarity: 70, fadeInSec: 0.2, fadeOutSec: 0.4 } },
  { id: 'warm', label: 'Warm', desc: 'Smooth rich tone', mix: { volume: 108, bass: 6, treble: 1, clarity: 40, fadeInSec: 0.3, fadeOutSec: 0.5 } },
  { id: 'cinema', label: 'Cinema', desc: 'Deep movie punch', mix: { volume: 115, bass: 9, treble: 3, clarity: 50, fadeInSec: 0.5, fadeOutSec: 0.8 } },
  { id: 'bright', label: 'Reel Pop', desc: 'Loud social cut', mix: { volume: 122, bass: 1, treble: 7, clarity: 85, fadeInSec: 0, fadeOutSec: 0.2 } },
  { id: 'studio', label: 'Studio', desc: 'Balanced narration', mix: { volume: 105, bass: 3, treble: 4, clarity: 60, fadeInSec: 0.2, fadeOutSec: 0.3 } },
];

export function buildColorCssFilter(c: ColorGradeState): string {
  const b = Math.max(0.5, c.exposure / 100).toFixed(2);
  const ct = Math.max(0.5, c.contrast / 100).toFixed(2);
  const s = Math.max(0, c.saturation / 100).toFixed(2);
  // Subtle warmth/cool shift without ruining skin tones
  const sepia = c.temperature > 0 ? Math.min(0.28, (c.temperature / 100) * 0.6).toFixed(2) : '0';
  const hue = c.temperature < 0 ? `${Math.round(c.temperature * 0.3)}deg` : '0deg';
  if (b === '1.00' && ct === '1.00' && s === '1.00' && sepia === '0' && hue === '0deg') {
    return 'none';
  }
  return `brightness(${b}) contrast(${ct}) saturate(${s}) sepia(${sepia}) hue-rotate(${hue})`;
}

interface MediaEffectsStore {
  color: ColorGradeState;
  audio: AudioMixState;
  setColor: (patch: Partial<ColorGradeState>) => void;
  applyColorPreset: (presetId: string) => void;
  resetColor: () => void;
  setAudio: (patch: Partial<AudioMixState>) => void;
  applyAudioPreset: (presetId: string) => void;
  resetAudio: () => void;
}

export const useMediaEffectsStore = create<MediaEffectsStore>()(
  persist(
    (set) => ({
      color: { ...DEFAULT_COLOR },
      audio: { ...DEFAULT_AUDIO },
      setColor: (patch) => set((s) => ({ color: { ...s.color, ...patch, presetId: patch.presetId ?? 'custom' } })),
      applyColorPreset: (presetId) => {
        const p = COLOR_PRESETS.find((x) => x.id === presetId);
        if (p) set({ color: { presetId, ...p.grade } });
      },
      resetColor: () => set({ color: { ...DEFAULT_COLOR } }),
      setAudio: (patch) => set((s) => ({ audio: { ...s.audio, ...patch, presetId: patch.presetId ?? 'custom' } })),
      applyAudioPreset: (presetId) => {
        const p = AUDIO_PRESETS.find((x) => x.id === presetId);
        if (p) set({ audio: { presetId, ...p.mix } });
      },
      resetAudio: () => set({ audio: { ...DEFAULT_AUDIO } }),
    }),
    { name: 'hzf-tv-media-fx-v1' }
  )
);
