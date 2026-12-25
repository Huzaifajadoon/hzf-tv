import { DockviewReact, themeDark } from 'dockview-react';
import type { DockviewApi, DockviewReadyEvent } from 'dockview-react';
import { Captions, Clock, Layers } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useUiStore } from '../stores/uiStore';
import type { MobileTab } from '../stores/uiStore';
import { SmartTimeline } from './components/SmartTimeline';
import { InspectorPanel } from './panels/InspectorPanel';
import { MediaPanel } from './panels/MediaPanel';
import { PreviewPanel } from './panels/PreviewPanel';
import { TimelinePanel } from './panels/TimelinePanel';
import { TranscriptPanel } from './panels/TranscriptPanel';

const PANEL_COMPONENTS: Record<string, any> = {
  media: () => <MediaPanel />,
  preview: () => <PreviewPanel />,
  inspector: () => <InspectorPanel />,
  transcript: () => <TranscriptPanel />,
  timeline: () => <TimelinePanel />,
};

function buildDefaultLayout(api: DockviewApi, mode: 'quick' | 'studio') {
  api.clear();
  if (mode === 'quick') {
    const preview = api.addPanel({ id: 'preview', component: 'preview', title: 'Monitor' });
    api.addPanel({
      id: 'transcript',
      component: 'transcript',
      title: 'Captions',
      position: { referencePanel: preview, direction: 'right' },
      initialWidth: 340,
    });
    return;
  }

  const preview = api.addPanel({ id: 'preview', component: 'preview', title: 'Monitor' });
  api.addPanel({ id: 'media', component: 'media', title: 'Import', position: { referencePanel: preview, direction: 'left' }, initialWidth: 250 });
  api.addPanel({ id: 'inspector', component: 'inspector', title: 'Layers', position: { referencePanel: preview, direction: 'right' }, initialWidth: 320 });
  api.addPanel({ id: 'transcript', component: 'transcript', title: 'Captions', position: { referencePanel: 'media', direction: 'below' } });
  api.addPanel({ id: 'timeline', component: 'timeline', title: 'Edit', position: { referencePanel: preview, direction: 'below' }, initialHeight: 230 });
}

type DockId = 'edit' | 'captions' | 'layers';

export function Workspace() {
  const mode = useUiStore((s) => s.mode);
  const layoutLocked = useUiStore((s) => s.locks.layoutLocked);
  const savedLayoutJson = useUiStore((s) => s.savedLayoutJson);
  const setSavedLayoutJson = useUiStore((s) => s.setSavedLayoutJson);
  const layoutResetNonce = useUiStore((s) => s.layoutResetNonce);
  const mobileTab = useUiStore((s) => s.mobileTab);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  useEffect(() => {
    if (mobileTab === 'timeline') setMobileTab('preview');
  }, [mobileTab, setMobileTab]);

  const activeDock: DockId =
    mobileTab === 'transcript' ? 'captions' : mobileTab === 'inspector' ? 'layers' : 'edit';

  const pickDock = (id: DockId) => {
    const map: Record<DockId, MobileTab> = {
      edit: 'preview',
      captions: 'transcript',
      layers: 'inspector',
    };
    setMobileTab(map[id]);
  };

  const dockItems: { id: DockId; label: string; Icon: any }[] = [
    { id: 'edit', label: 'Edit', Icon: Clock },
    { id: 'captions', label: 'Captions', Icon: Captions },
    { id: 'layers', label: 'Layers', Icon: Layers },
  ];

  // Draggable split height on mobile (25%..72%)
  const [splitPct, setSplitPct] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('hzf-tv-mobile-split'));
      if (Number.isFinite(saved) && saved >= 26 && saved <= 70) return saved;
    } catch { /* ignore */ }
    return 44;
  });
  const mobileWrapRef = useRef<HTMLDivElement | null>(null);
  const draggingSplitRef = useRef(false);

  const handleSplitPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingSplitRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const handleSplitPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingSplitRef.current || !mobileWrapRef.current) return;
    const rect = mobileWrapRef.current.getBoundingClientRect();
    if (rect.height <= 0) return;
    const next = Math.max(26, Math.min(70, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    setSplitPct(next);
  };
  const handleSplitPointerUp = () => {
    if (!draggingSplitRef.current) return;
    draggingSplitRef.current = false;
    try { localStorage.setItem('hzf-tv-mobile-split', String(splitPct)); } catch { /* ignore */ }
  };

  const apiRef = useRef<DockviewApi | null>(null);
  const lockedRef = useRef(layoutLocked);
  lockedRef.current = layoutLocked;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const onReady = useCallback(
    (event: DockviewReadyEvent) => {
      const api = event.api;
      apiRef.current = api;
      api.onWillDragPanel((e) => { if (lockedRef.current) e.nativeEvent.preventDefault(); });
      api.onWillDragGroup((e) => { if (lockedRef.current) e.nativeEvent.preventDefault(); });
      api.onWillShowOverlay((e) => { if (lockedRef.current) e.preventDefault(); });
      api.onWillDrop((e) => { if (lockedRef.current) e.preventDefault(); });

      let timer: number | undefined;
      api.onDidLayoutChange(() => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (modeRef.current === 'studio') setSavedLayoutJson(api.toJSON());
        }, 250);
      });

      if (mode === 'studio' && savedLayoutJson) {
        try { api.fromJSON(savedLayoutJson as any); return; } catch { /* fallback */ }
      }
      buildDefaultLayout(api, mode);
    },
    [mode, savedLayoutJson, setSavedLayoutJson],
  );

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    if (mode === 'studio' && savedLayoutJson) {
      try { api.fromJSON(savedLayoutJson as any); return; } catch { /* fallback */ }
    }
    buildDefaultLayout(api, mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, layoutResetNonce]);

  return (
    <>
      <div className={`hzf-dockview hidden min-h-0 flex-1 overflow-hidden md:block ${layoutLocked ? 'hzf-layout-locked' : ''}`}>
        <DockviewReact theme={themeDark} components={PANEL_COMPONENTS} onReady={onReady} />
      </div>

      <div ref={mobileWrapRef} className="flex min-h-0 flex-1 flex-col overflow-hidden md:hidden">
        <div
          className="relative z-10 flex shrink-0 flex-col overflow-hidden"
          style={{
            height: `${splitPct}%`,
            minHeight: '190px',
            backgroundColor: 'rgba(6, 8, 12, 0.78)',
          }}
        >
          <PreviewPanel />
        </div>

        {/* Draggable Split Resize Handle */}
        <div
          onPointerDown={handleSplitPointerDown}
          onPointerMove={handleSplitPointerMove}
          onPointerUp={handleSplitPointerUp}
          onPointerCancel={handleSplitPointerUp}
          title="Drag up or down to resize panels"
          className="relative z-30 flex h-4 shrink-0 cursor-ns-resize touch-none items-center justify-center border-y select-none"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface-solid)',
          }}
        >
          <span className="h-1 w-10 rounded-full bg-white/30" />
        </div>

        <div
          className="relative z-20 flex min-h-0 flex-1 flex-col overflow-hidden"
          style={{ backgroundColor: 'var(--hzf-surface-solid)' }}
        >
          {mobileTab === 'media' && <MediaPanel />}
          {mobileTab === 'preview' && <SmartTimeline />}
          {mobileTab === 'inspector' && <InspectorPanel />}
          {mobileTab === 'transcript' && <TranscriptPanel />}
        </div>

        <nav className="hzf-dock mx-3 mb-2 mt-1 flex shrink-0 items-center justify-around gap-1.5 p-1">
          {dockItems.map(({ id, label, Icon }) => {
            const active = activeDock === id && mobileTab !== 'media';
            return (
              <button
                key={id}
                type="button"
                onClick={() => pickDock(id)}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-semibold ${active ? 'hzf-glass-pill-active' : ''}`}
                style={{ color: active ? '#FFFFFF' : 'var(--hzf-text-muted)' }}
              >
                <Icon className="h-4 w-4" strokeWidth={active ? 2.3 : 1.9} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
}
