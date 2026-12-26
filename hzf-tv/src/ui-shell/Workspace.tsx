import { DockviewReact, themeDark } from 'dockview-react';
import type { DockviewApi, DockviewReadyEvent, IDockviewPanelProps } from 'dockview-react';
import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useUiStore } from '../stores/uiStore';
import { SmartTimeline } from './components/SmartTimeline';
import { InspectorPanel } from './panels/InspectorPanel';
import { MediaPanel } from './panels/MediaPanel';
import { PreviewPanel } from './panels/PreviewPanel';
import { TimelinePanel } from './panels/TimelinePanel';
import { TranscriptPanel } from './panels/TranscriptPanel';

const PANEL_COMPONENTS: Record<string, React.FunctionComponent<IDockviewPanelProps>> = {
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
  api.addPanel({ id: 'inspector', component: 'inspector', title: 'Edit Layer', position: { referencePanel: preview, direction: 'right' }, initialWidth: 320 });
  api.addPanel({ id: 'transcript', component: 'transcript', title: 'Captions', position: { referencePanel: 'media', direction: 'below' } });
  api.addPanel({ id: 'timeline', component: 'timeline', title: 'Timeline', position: { referencePanel: preview, direction: 'below' }, initialHeight: 230 });
}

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

  // Default split pushed down so the timeline sits lower by default (58% preview / 42% timeline).
  // Users can still drag the handle up or down anytime.
  const [splitPct, setSplitPct] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('hzf-tv-mobile-split-v2'));
      if (Number.isFinite(saved) && saved >= 26 && saved <= 74) return saved;
    } catch { /* ignore */ }
    return 58;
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
    const next = Math.max(26, Math.min(74, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    setSplitPct(next);
  };
  const handleSplitPointerUp = () => {
    if (!draggingSplitRef.current) return;
    draggingSplitRef.current = false;
    try { localStorage.setItem('hzf-tv-mobile-split-v2', String(splitPct)); } catch { /* ignore */ }
  };

  const apiRef = useRef<DockviewApi | null>(null);
  const lockedRef = useRef(layoutLocked);
  lockedRef.current = layoutLocked;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const savedLayoutRef = useRef(savedLayoutJson);
  savedLayoutRef.current = savedLayoutJson;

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

      if (modeRef.current === 'studio' && savedLayoutRef.current) {
        try { api.fromJSON(savedLayoutRef.current as Parameters<DockviewApi['fromJSON']>[0]); return; } catch { /* fallback */ }
      }
      buildDefaultLayout(api, modeRef.current);
    },
    [setSavedLayoutJson],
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

  const isSubView = mobileTab !== 'preview';
  const subViewTitle =
    mobileTab === 'inspector'
      ? 'Edit Layer'
      : mobileTab === 'transcript'
        ? 'Captions'
        : mobileTab === 'media'
          ? 'Import Media'
          : '';

  return (
    <>
      {/* Desktop Dockview Workspace */}
      <div className={`hzf-dockview hidden min-h-0 flex-1 overflow-hidden md:block ${layoutLocked ? 'hzf-layout-locked' : ''}`}>
        <DockviewReact theme={themeDark} components={PANEL_COMPONENTS} onReady={onReady} />
      </div>

      {/* Mobile Liquid Glass Workspace — NO bottom dock buttons; timeline pushed down by default */}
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
          title="Drag up or down to resize preview & timeline"
          className="relative z-30 flex h-5 shrink-0 cursor-ns-resize touch-none items-center justify-center border-y select-none"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface-solid)',
          }}
        >
          <span className="h-1 w-12 rounded-full bg-white/35" />
        </div>

        <div
          className="relative z-20 flex min-h-0 flex-1 flex-col overflow-hidden"
          style={{ backgroundColor: 'var(--hzf-surface-solid)' }}
        >
          {isSubView && (
            <div
              className="flex shrink-0 items-center justify-between border-b px-2.5 py-1.5"
              style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'rgba(255,255,255,0.03)' }}
            >
              <button
                type="button"
                onClick={() => setMobileTab('preview')}
                className="hzf-glass-pill inline-flex cursor-pointer items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Timeline
              </button>
              <span className="text-[11px] font-bold tracking-tight" style={{ color: 'var(--hzf-text)' }}>
                {subViewTitle}
              </span>
              <span className="w-[74px]" aria-hidden="true" />
            </div>
          )}

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {mobileTab === 'media' && <MediaPanel />}
            {mobileTab === 'preview' && <SmartTimeline />}
            {mobileTab === 'inspector' && <InspectorPanel />}
            {mobileTab === 'transcript' && <TranscriptPanel />}
          </div>
        </div>
      </div>
    </>
  );
}
