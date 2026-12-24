import { Download, Lock, Unlock, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useUiStore } from '../stores/uiStore';
import { THEME_PRESETS } from './themePresets';

export function ThemeDrawer() {
  const open = useUiStore((s) => s.themeDrawerOpen);
  const setOpen = useUiStore((s) => s.setThemeDrawerOpen);
  const theme = useUiStore((s) => s.theme);
  const locks = useUiStore((s) => s.locks);
  const applyThemePreset = useUiStore((s) => s.applyThemePreset);
  const updateTheme = useUiStore((s) => s.updateTheme);
  const toggleLock = useUiStore((s) => s.toggleLock);
  const setThemePin = useUiStore((s) => s.setThemePin);
  const unlockThemeWithPin = useUiStore((s) => s.unlockThemeWithPin);
  const buildExportPreset = useUiStore((s) => s.buildExportPreset);
  const importExportPreset = useUiStore((s) => s.importExportPreset);

  const [pinInput, setPinInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleExport = () => {
    const data = buildExportPreset();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hzf-tv-workspace-${theme.presetId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Exported workspace preset JSON.');
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = importExportPreset(parsed);
      setStatusMsg(res.message);
    } catch {
      setStatusMsg('Could not read JSON file.');
    }
  };

  const locked = locks.themeLocked;

  return (
    <aside
      className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l shadow-2xl"
      style={{
        backgroundColor: 'var(--hzf-surface)',
        borderColor: 'var(--hzf-border)',
        color: 'var(--hzf-text)',
        backdropFilter: 'blur(var(--hzf-glass-blur))',
      }}
    >
      <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'var(--hzf-border)' }}>
        <div>
          <h2 className="text-sm font-bold">Theme & 4-Tier Lock Studio</h2>
          <p className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
            Customize every color, glass blur, radius, RTL & lock state
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded p-1 hover:opacity-80 cursor-pointer"
          aria-label="Close theme studio"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
        {/* Theme Lock + Optional PIN */}
        <section
          className="rounded-[var(--hzf-radius)] border p-3 space-y-2"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold">UI Theme Lock</span>
            <button
              type="button"
              onClick={() => {
                if (locks.themeLocked && locks.themePin) {
                  setStatusMsg('Enter your PIN below to unlock.');
                  return;
                }
                toggleLock('themeLocked');
              }}
              className="inline-flex items-center gap-1 rounded px-2 py-1 font-medium cursor-pointer"
              style={{
                backgroundColor: locked ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                color: locked ? '#0A0A0C' : 'var(--hzf-text)',
              }}
            >
              {locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              {locked ? 'Locked' : 'Unlocked'}
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder={locks.themePin ? 'Enter PIN to unlock...' : 'Optional casual PIN (e.g. 1234)'}
              className="flex-1 rounded border px-2 py-1 outline-none"
              style={{
                borderColor: 'var(--hzf-border)',
                backgroundColor: 'var(--hzf-bg)',
                color: 'var(--hzf-text)',
              }}
            />
            {locks.themePin ? (
              <button
                type="button"
                onClick={() => {
                  const ok = unlockThemeWithPin(pinInput);
                  setStatusMsg(ok ? 'Theme unlocked.' : 'Wrong PIN.');
                  if (ok) setPinInput('');
                }}
                className="rounded px-2.5 py-1 font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
              >
                Unlock
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (!pinInput.trim()) return;
                  setThemePin(pinInput);
                  setPinInput('');
                  setStatusMsg('Theme locked with PIN (prevents accidental/shared edits).');
                }}
                className="rounded px-2.5 py-1 font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--hzf-accent)', color: '#0A0A0C' }}
              >
                Set PIN
              </button>
            )}
          </div>
        </section>

        {/* Presets */}
        <section className="space-y-2">
          <div className="font-semibold">Starter Theme Presets</div>
          <div className="grid grid-cols-2 gap-2">
            {THEME_PRESETS.map((p) => {
              const active = theme.presetId === p.presetId;
              return (
                <button
                  key={p.presetId}
                  type="button"
                  disabled={locked}
                  onClick={() => applyThemePreset(p.presetId)}
                  className="flex items-center gap-2 rounded-[var(--hzf-radius-sm)] border p-2 text-left transition disabled:opacity-45 cursor-pointer"
                  style={{
                    borderColor: active ? p.accent : 'var(--hzf-border)',
                    backgroundColor: p.surface,
                    color: p.text,
                  }}
                >
                  <span className="h-4 w-4 shrink-0 rounded-full border border-white/20" style={{ backgroundColor: p.accent }} />
                  <span className="truncate font-medium">{p.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Exact Hex Colors */}
        <section className="space-y-2">
          <div className="font-semibold">Custom Colors</div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['bg', 'Canvas BG'],
                ['surface', 'Panels'],
                ['accent', 'Accent'],
                ['accentSecondary', 'Highlight'],
                ['playhead', 'Playhead'],
                ['text', 'Primary Text'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-[var(--hzf-radius-sm)] border px-2 py-1.5"
                style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)' }}
              >
                <span>{label}</span>
                <input
                  type="color"
                  disabled={locked}
                  value={theme[key]}
                  onChange={(e) => updateTheme({ [key]: e.target.value })}
                  className="h-5 w-7 cursor-pointer border-0 bg-transparent p-0 disabled:opacity-40"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Sliders */}
        <section className="space-y-3">
          <div className="font-semibold">Surface, Glass & Sizing</div>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Corner Radius</span>
              <span>{theme.radiusPx}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              disabled={locked}
              value={theme.radiusPx}
              onChange={(e) => updateTheme({ radiusPx: Number(e.target.value) })}
              className="w-full accent-[var(--hzf-accent)]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Glastic Blur</span>
              <span>{theme.glassBlurPx}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={32}
              disabled={locked}
              value={theme.glassBlurPx}
              onChange={(e) => updateTheme({ glassBlurPx: Number(e.target.value) })}
              className="w-full accent-[var(--hzf-accent)]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>UI Font Scale</span>
              <span>{theme.fontScalePct}%</span>
            </div>
            <input
              type="range"
              min={85}
              max={130}
              disabled={locked}
              value={theme.fontScalePct}
              onChange={(e) => updateTheme({ fontScalePct: Number(e.target.value) })}
              className="w-full accent-[var(--hzf-accent)]"
            />
          </label>

          <div className="grid grid-cols-3 gap-1.5">
            {(['compact', 'balanced', 'touch'] as const).map((d) => (
              <button
                key={d}
                type="button"
                disabled={locked}
                onClick={() => updateTheme({ density: d })}
                className="rounded-[var(--hzf-radius-sm)] border py-1.5 capitalize disabled:opacity-40 cursor-pointer"
                style={{
                  borderColor: theme.density === d ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                  backgroundColor: theme.density === d ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                  color: theme.density === d ? '#0A0A0C' : 'var(--hzf-text)',
                }}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={locked}
                checked={theme.rtlUi}
                onChange={(e) => updateTheme({ rtlUi: e.target.checked })}
              />
              RTL / Urdu Direction
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={locked}
                checked={theme.waveformStyle === 'mirrored'}
                onChange={(e) => updateTheme({ waveformStyle: e.target.checked ? 'mirrored' : 'bars' })}
              />
              Mirrored Waveforms
            </label>
          </div>
        </section>

        {/* Export / Import Preset JSON */}
        <section className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--hzf-border)' }}>
          <div className="font-semibold">Backup / Share Workspace Preset</div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--hzf-radius-sm)] border py-1.5 font-medium cursor-pointer"
              style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
            >
              <Download className="h-3.5 w-3.5" /> Export .json
            </button>
            <button
              type="button"
              disabled={locked || locks.layoutLocked}
              onClick={() => fileRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[var(--hzf-radius-sm)] border py-1.5 font-medium disabled:opacity-40 cursor-pointer"
              style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
            >
              <Upload className="h-3.5 w-3.5" /> Import .json
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => { void handleImport(e.target.files?.[0]); e.currentTarget.value = ''; }}
            />
          </div>
          {statusMsg && (
            <p className="text-[11px]" style={{ color: 'var(--hzf-accent)' }}>
              {statusMsg}
            </p>
          )}
        </section>
      </div>
    </aside>
  );
}
