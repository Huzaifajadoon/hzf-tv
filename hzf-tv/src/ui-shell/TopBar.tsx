import { Layers, Plus, Redo2, RotateCcw, Undo2, Zap } from 'lucide-react';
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
  const requestLayoutReset = useUiStore((s) => s.requestLayoutReset);

  const importActive = mobileTab === 'media';

  return (
    <header
      className="flex h-12 shrink-0 items-center justify-between gap-2 px-2.5"
      style={{ color: 'var(--hzf-text)' }}
    >
      {/* Brand */}
      <div className="flex min-w-0 items-center gap-2">
        <div
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tracking-wider"
          style={{
            background: 'linear-gradient(180deg, var(--hzf-accent-top), var(--hzf-accent-bottom))',
            color: '#FFFFFF',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), 0 4px 12px var(--hzf-accent-glow)',
          }}
        >
          JA
        </div>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[13px] font-semibold tracking-tight">Jadoon Agency</span>
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project name"
            className="hidden w-44 border-0 bg-transparent p-0 text-[11px] shadow-none outline-none sm:block"
            style={{ color: 'var(--hzf-text-muted)' }}
          />
        </div>
      </div>

      {/* Desktop Quick vs Studio */}
      <div className="hidden items-center gap-1.5 md:flex">
        <div className="hzf-glass-pill inline-flex p-0.5">
          <button
            type="button"
            onClick={() => setMode('quick')}
            className={`inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-medium ${mode === 'quick' ? 'hzf-glass-pill-active' : ''}`}
            style={{ color: mode === 'quick' ? '#FFFFFF' : 'var(--hzf-text-muted)' }}
          >
            <Zap className="h-3.5 w-3.5" />
            Quick
          </button>
          <button
            type="button"
            onClick={() => setMode('studio')}
            className={`inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-xs font-medium ${mode === 'studio' ? 'hzf-glass-pill-active' : ''}`}
            style={{ color: mode === 'studio' ? '#FFFFFF' : 'var(--hzf-text-muted)' }}
          >
            <Layers className="h-3.5 w-3.5" />
            Studio
          </button>
        </div>
      </div>

      {/* Right: Import + Undo/Redo */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMobileTab(importActive ? 'preview' : 'media')}
          title="Import video, photo, or audio"
          className={`inline-flex h-8 cursor-pointer items-center gap-1 px-3 text-xs font-semibold md:hidden ${importActive ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
          style={{ color: '#FFFFFF' }}
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span>Import</span>
        </button>

        <button
          type="button"
          onClick={undo}
          disabled={pastLen === 0}
          title={`Undo (${pastLen})`}
          className="hzf-glass-pill inline-flex h-8 w-8 cursor-pointer items-center justify-center disabled:opacity-30"
        >
          <Undo2 className="h-3.5 w-3.5" strokeWidth={2.2} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={futureLen === 0}
          title={`Redo (${futureLen})`}
          className="hzf-glass-pill inline-flex h-8 w-8 cursor-pointer items-center justify-center disabled:opacity-30"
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
            className="hzf-glass-pill inline-flex h-8 w-8 cursor-pointer items-center justify-center disabled:opacity-30"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
