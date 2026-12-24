export type EditorMode = 'quick' | 'studio';

export type UiDensity = 'compact' | 'balanced' | 'touch';

export type AspectPreset = '16:9' | '9:16' | '1:1' | '4:5';

export type BlendCategory = 'normal' | 'light' | 'shadow' | 'contrast' | 'stylize';

export type BlendModeValue =
  | 'normal'
  | 'screen'
  | 'lighten'
  | 'plus-lighter'
  | 'multiply'
  | 'darken'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'color'
  | 'luminosity';

export interface ThemeTokens {
  presetId: string;
  name: string;
  isLight: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentSecondary: string;
  playhead: string;
  radiusPx: number;
  glassBlurPx: number;
  glassOpacity: number;
  density: UiDensity;
  fontScalePct: number;
  rtlUi: boolean;
  mirroredLayout: boolean;
  waveformStyle: 'mirrored' | 'bars';
}

export interface LockState {
  layoutLocked: boolean;
  themeLocked: boolean;
  brandLocked: boolean;
  themePin: string | null;
}

export interface TrackItem {
  id: string;
  name: string;
  kind: 'video' | 'image' | 'text' | 'subtitle' | 'audio' | 'music';
  color: string;
  locked: boolean;
  syncLocked: boolean;
  muted: boolean;
  hidden: boolean;
  blendMode: BlendModeValue;
  opacity: number;
  fill: number;
}

export interface LayerPreviewState {
  sampleText: string;
  subtitleText: string;
  blendMode: BlendModeValue;
  opacity: number;
  fill: number;
  glassBlurPx: number;
  glassOpacity: number;
  showSafeZone: boolean;
  textBehindHint: boolean;
  aspectPreset: AspectPreset;
}

export interface MediaAssetStub {
  id: string;
  name: string;
  type: 'video' | 'image' | 'audio';
  durationSec?: number;
  sizeLabel: string;
  addedAt: number;
}

export interface HistorySnapshot {
  label: string;
  timestamp: number;
  data: {
    tracks: TrackItem[];
    layerPreview: LayerPreviewState;
  };
}

export interface WorkspacePresetExport {
  schemaVersion: 1;
  app: 'hzf-tv';
  exportedAt: string;
  theme: ThemeTokens;
  mode: EditorMode;
  layoutJson: unknown | null;
}

export type MaskShape = 'none' | 'rect' | 'rounded' | 'circle' | 'diamond';

export interface CropMaskState {
  cropTop: number;
  cropBottom: number;
  cropLeft: number;
  cropRight: number;
  maskShape: MaskShape;
}
