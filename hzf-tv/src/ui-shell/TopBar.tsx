import { Layers, Palette, Redo2, RotateCcw, ShieldCheck, Undo2, Zap } from 'lucide-react';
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
  const locks = useUiStore((s) => s.locks);
  const toggleLock = useUiStore((s) => s.toggleLock);
  const themeDrawerOpen = useUiStore((s) => s.themeDrawerOpen);
  const setThemeDrawerOpen = useUiStore((s) => s.setThemeDrawerOpen);
  const requestLayoutReset = useUiStore((s) => s.requestLayoutReset);

  const isolated = typeof window !== 'undefined' && window.crossOriginIsolated;

  return (
    <header
      className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2"
      style={{
        backgroundColor: 'var(--hzf-surface)',
        borderColor: 'var(--hzf-border)',
        color: 'var(--hzf-text)',
      }}
    >
      {/* Left: Brand & Project Title */}
      <div className="flex items-center gap-2.5">
        <div
          className="flex h-8 w-8 items-center justify-center rounded-[var(--hzf-radius-sm)] font-bold text-xs tracking-wider"
          style={{
            background: 'linear-gradient(135deg, var(--hzf-accent), var(--hzf-accent-2))',
            color: '#0A0A0C',
          }}
        >
          HZ
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold tracking-tight">HZF.TV</span>
            <span
              className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: isolated
                  ? 'color-mix(in srgb, #22C55E 20%, transparent)'
                  : 'color-mix(in srgb, #F59E0B 20%, transparent)',
                color: isolated ? '#22C55E' : '#F59E0B',
              }}
              title={
                isolated
                  ? 'COOP/COEP active: multi-threaded AI & stem separation unlocked'
                  : 'COOP/COEP inactive: local dev/Cloudflare _headers unlocks full AI threads'
              }
            >
              {isolated ? 'AI Ready' : 'Standard'}
            </span>
          </div>
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project name"
            className="w-40 bg-transparent text-[11px] outline-none sm:w-52"
            style={{ color: 'var(--hzf-text-muted)' }}
          />
        </div>
      </div>

      {/* Center: Quick vs Studio + Undo/Redo */}
      <div className="flex items-center gap-1.5">
        <div
          className="inline-flex rounded-[var(--hzf-radius-sm)] border p-0.5"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-bg)',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('quick')}
            className="inline-flex items-center gap-1 rounded-[calc(var(--hzf-radius-sm)-2px)] px-2.5 py-1 text-xs font-medium transition cursor-pointer"
            style={{
              backgroundColor: mode === 'quick' ? 'var(--hzf-accent)' : 'transparent',
              color: mode === 'quick' ? '#0A0A0C' : 'var(--hzf-text-muted)',
            }}
          >
            <Zap className="h-3.5 w-3.5" />
            Quick
          </button>
          <button
            type="button"
            onClick={() => setMode('studio')}
            className="inline-flex items-center gap-1 rounded-[calc(var(--hzf-radius-sm)-2px)] px-2.5 py-1 text-xs font-medium transition cursor-pointer"
            style={{
              backgroundColor: mode === 'studio' ? 'var(--hzf-accent)' : 'transparent',
              color: mode === 'studio' ? '#0A0A0C' : 'var(--hzf-text-muted)',
            }}
          >
            <Layers className="h-3.5 w-3.5" />
            Studio
          </button>
        </div>

        <button
          type="button"
          onClick={undo}
          disabled={pastLen === 0}
          title={`Undo (${pastLen} steps)`}
          className="rounded-[var(--hzf-radius-sm)] border p-1.5 transition disabled:opacity-35 cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={futureLen === 0}
          title={`Redo (${futureLen} steps)`}
          className="rounded-[var(--hzf-radius-sm)] border p-1.5 transition disabled:opacity-35 cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Right: 4-Tier Lock Controls + Theme Customizer */}
      <div className="flex flex-wrap items-center gap-1.5">
        <LockBadge
          label="Layout"
          locked={locks.layoutLocked}
          onClick={() => toggleLock('layoutLocked')}
          title="Prevent dragging, docking, or resizing workspace panels"
        />
        <LockBadge
          label="Brand"
          locked={locks.brandLocked}
          onClick={() => toggleLock('brandLocked')}
          title="Freeze logo safe zone and Glastic subtitle style"
        />
        <button
          type="button"
          onClick={requestLayoutReset}
          disabled={locks.layoutLocked}
          title="Reset docked panels to default layout"
          className="hidden items-center gap-1 rounded-[var(--hzf-radius-sm)] border px-2 py-1 text-xs transition disabled:opacity-35 md:inline-flex cursor-pointer"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface-alt)',
            color: 'var(--hzf-text-muted)',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
        <button
          type="button"
          onClick={() => setThemeDrawerOpen(!themeDrawerOpen)}
          className="inline-flex items-center gap-1.5 rounded-[var(--hzf-radius-sm)] px-2.5 py-1 text-xs font-semibold transition cursor-pointer"
          style={{
            backgroundColor: themeDrawerOpen ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
            color: themeDrawerOpen ? '#0A0A0C' : 'var(--hzf-text)',
            border: '1px solid var(--hzf-border)',
          }}
        >
          {locks.themeLocked ? <ShieldCheck className="h-3.5 w-3.5" /> : <Palette className="h-3.5 w-3.5" />}
          Theme & Locks
        </button>
      </div>
    </header>
  );
}
