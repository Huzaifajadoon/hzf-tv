```react
import { Layers, Palette, Plus, Redo2, RotateCcw, ShieldCheck, Undo2, Zap } from 'lucide-react';
import { LockBadge } from '../components/LockBadge';
import { useProjectStore } from '../stores/projectStore';
import { useTimelineStore } from '../stores/timelineStore';
import { useUiStore } from '../stores/uiStore';

export function TopBar() {
  const projectName = useProjectStore((s) => s.projectName);
  const setProjectName = useProjectStore((s) => s.setProjectName);

  const pastLen = useTimelineStore((s) => s.past.length);
  const futureLen = useTimelineStore((s) => s.future.length);
  const undo = useTimelineStore((s) => s.undo);
  const redo = useTimelineStore((s) => s.redo);

  const mode = useUiStore((s) => s.mode);
  const setMode = useUiStore((s) => s.setMode);
  const mobileTab = useUiStore((s) => s.mobileTab);
  const setMobileTab = useUiStore((s) => s.setMobileTab);
  const locks = useUiStore((s) => s.locks);
  const toggleLock = useUiStore((s) => s.toggleLock);
  const themeDrawerOpen = useUiStore((s) => s.themeDrawerOpen);
  const setThemeDrawerOpen = useUiStore((s) => s.setThemeDrawerOpen);
  const requestLayoutReset = useUiStore((s) => s.requestLayoutReset);

  const importActive = mobileTab === 'media';

  return (
    <header
      className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-2.5"
      style={{
        borderColor: 'var(--hzf-border)',
        color: 'var(--hzf-text)',
      }}
    >
      {/* Left: Brand */}
      <div className="flex min-w-0 items-center gap-2">
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center text-[10px] font-bold tracking-wider"
          style={{
            borderRadius: 'var(--hzf-radius-sm)',
            backgroundColor: 'var(--hzf-accent)',
            color: 'var(--hzf-accent-ink, #FFFFFF)',
          }}
        >
          JA
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold tracking-tight">Jadoon Agency</span>
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project name"
            className="hidden w-44 bg-transparent text-[11px] outline-none sm:block"
            style={{ color: 'var(--hzf-text-muted)' }}
          />
        </div>
      </div>

      {/* Center: Quick vs Studio (desktop) */}
      <div className="hidden items-center gap-1.5 md:flex">
        <div
          className="inline-flex border p-0.5"
          style={{
            borderRadius: 'var(--hzf-btn-radius)',
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-bg)',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('quick')}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: mode === 'quick' ? 'var(--hzf-accent)' : 'transparent',
              color: mode === 'quick' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text-muted)',
            }}
          >
            <Zap className="h-3.5 w-3.5" />
            Quick
          </button>
          <button
            type="button"
            onClick={() => setMode('studio')}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: mode === 'studio' ? 'var(--hzf-accent)' : 'transparent',
              color: mode === 'studio' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text-muted)',
            }}
          >
            <Layers className="h-3.5 w-3.5" />
            Studio
          </button>
        </div>
      </div>

      {/* Right: Import + Undo/Redo + Theme */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMobileTab(importActive ? 'preview' : 'media')}
          title="Import video, photo, or audio"
          className="inline-flex h-8 items-center gap-1 border px-2.5 text-xs font-semibold cursor-pointer md:hidden"
          style={{
            backgroundColor: importActive ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
            color: importActive ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
            borderColor: importActive ? 'var(--hzf-accent)' : 'var(--hzf-border)',
          }}
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span>Import</span>
        </button>

        <button
          type="button"
          onClick={undo}
          disabled={pastLen === 0}
          title={`Undo (${pastLen})`}
          className="inline-flex h-8 w-8 items-center justify-center border disabled:opacity-30 cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
        >
          <Undo2 className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={futureLen === 0}
          title={`Redo (${futureLen})`}
          className="inline-flex h-8 w-8 items-center justify-center border disabled:opacity-30 cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
        >
          <Redo2 className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>

        <div className="hidden items-center gap-1.5 lg:flex">
          <LockBadge
            label="Layout"
            locked={locks.layoutLocked}
            onClick={() => toggleLock('layoutLocked')}
            title="Lock panel layout"
          />
          <LockBadge
            label="Brand"
            locked={locks.brandLocked}
            onClick={() => toggleLock('brandLocked')}
            title="Lock logo and subtitles"
          />
          <button
            type="button"
            onClick={requestLayoutReset}
            disabled={locks.layoutLocked}
            title="Reset layout"
            className="inline-flex h-8 w-8 items-center justify-center border disabled:opacity-30 cursor-pointer"
            style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setThemeDrawerOpen(!themeDrawerOpen)}
          title="Themes & Appearance"
          className="inline-flex h-8 items-center gap-1 border px-2.5 text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: themeDrawerOpen ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
            color: themeDrawerOpen ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
            borderColor: themeDrawerOpen ? 'var(--hzf-accent)' : 'var(--hzf-border)',
          }}
        >
          {locks.themeLocked ? <ShieldCheck className="h-3.5 w-3.5" /> : <Palette className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">Theme</span>
        </button>
      </div>
    </header>
  );
}
```
