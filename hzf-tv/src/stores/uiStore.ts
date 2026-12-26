import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { EditorMode, LockState, ThemeTokens, WorkspacePresetExport } from '../types/studio';
import { DEFAULT_THEME, THEME_PRESETS } from '../ui-shell/themePresets';

export type MobileTab = 'media' | 'preview' | 'inspector' | 'transcript' | 'timeline';

interface UiState {
  mode: EditorMode;
  theme: ThemeTokens;
  locks: LockState;
  themeDrawerOpen: boolean;
  mobileTab: MobileTab;
  savedLayoutJson: unknown | null;
  layoutResetNonce: number;
  setMode: (mode: EditorMode) => void;
  setThemeDrawerOpen: (open: boolean) => void;
  setMobileTab: (tab: MobileTab) => void;
  applyThemePreset: (presetId: string) => void;
  updateTheme: (patch: Partial<ThemeTokens>) => void;
  toggleLock: (key: 'layoutLocked' | 'themeLocked' | 'brandLocked') => void;
  setThemePin: (pin: string | null) => void;
  unlockThemeWithPin: (attempt: string) => boolean;
  setSavedLayoutJson: (layout: unknown | null) => void;
  requestLayoutReset: () => void;
  buildExportPreset: () => WorkspacePresetExport;
  importExportPreset: (raw: unknown) => { ok: boolean; message: string };
}

export const useUiStore = create<UiState>()(
  persist(
    (set, get) => ({
      mode: 'studio',
      theme: DEFAULT_THEME,
      locks: {
        layoutLocked: false,
        themeLocked: false,
        brandLocked: false,
        themePin: null,
      },
      themeDrawerOpen: false,
      mobileTab: 'preview',
      savedLayoutJson: null,
      layoutResetNonce: 0,

      setMode: (mode) => set({ mode }),
      setThemeDrawerOpen: (open) => set({ themeDrawerOpen: open }),
      setMobileTab: (mobileTab) => set({ mobileTab }),

      applyThemePreset: (presetId) => {
        if (get().locks.themeLocked) return;
        const found = THEME_PRESETS.find((p) => p.presetId === presetId);
        if (found) set({ theme: { ...found } });
      },

      updateTheme: (patch) => {
        if (get().locks.themeLocked) return;
        set((s) => ({ theme: { ...s.theme, ...patch, presetId: 'custom', name: 'Custom Theme' } }));
      },

      toggleLock: (key) => {
        const state = get();
        if (key === 'themeLocked' && state.locks.themeLocked && state.locks.themePin) {
          return;
        }
        set({ locks: { ...state.locks, [key]: !state.locks[key] } });
      },

      setThemePin: (pin) => {
        const clean = pin && pin.trim().length > 0 ? pin.trim().slice(0, 8) : null;
        set((s) => ({
          locks: {
            ...s.locks,
            themePin: clean,
            themeLocked: clean ? true : s.locks.themeLocked,
          },
        }));
      },

      unlockThemeWithPin: (attempt) => {
        const state = get();
        if (!state.locks.themePin || attempt.trim() === state.locks.themePin) {
          set({ locks: { ...state.locks, themeLocked: false, themePin: null } });
          return true;
        }
        return false;
      },

      setSavedLayoutJson: (savedLayoutJson) => set({ savedLayoutJson }),

      requestLayoutReset: () => {
        if (get().locks.layoutLocked) return;
        set((s) => ({ savedLayoutJson: null, layoutResetNonce: s.layoutResetNonce + 1 }));
      },

      buildExportPreset: () => {
        const state = get();
        return {
          schemaVersion: 1,
          app: 'hzf-tv',
          exportedAt: new Date().toISOString(),
          theme: state.theme,
          mode: state.mode,
          layoutJson: state.savedLayoutJson,
        };
      },

      importExportPreset: (raw) => {
        if (get().locks.themeLocked || get().locks.layoutLocked) {
          return { ok: false, message: 'Unlock Theme and Layout before importing a preset.' };
        }
        if (!raw || typeof raw !== 'object') {
          return { ok: false, message: 'Invalid JSON file.' };
        }
        const obj = raw as Partial<WorkspacePresetExport>;
        if (obj.app !== 'hzf-tv' || !obj.theme) {
        return { ok: false, message: 'Not a valid Jadoon Agency workspace preset file.' };
        }
        set((s) => ({
          theme: { ...DEFAULT_THEME, ...obj.theme },
          mode: obj.mode === 'quick' || obj.mode === 'studio' ? obj.mode : s.mode,
          savedLayoutJson: obj.layoutJson ?? null,
          layoutResetNonce: s.layoutResetNonce + 1,
        }));
        return { ok: true, message: 'Workspace preset imported successfully!' };
      },
    }),
    {
      name: 'hzf-tv-ui-v4',
      partialize: (state) => ({
        mode: state.mode,
        theme: state.theme,
        locks: state.locks,
        savedLayoutJson: state.savedLayoutJson,
      }),
    }
  )
);
