```react
import { DockviewReact, themeDark } from 'dockview-react';
import type { DockviewApi, DockviewReadyEvent } from 'dockview-react';
import { Captions, Clock, Layers, Scissors } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import { useUiStore } from '../stores/uiStore';
import type { MobileTab } from '../stores/uiStore';
import { QuickActionBar } from './components/QuickActionBar';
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
      title: 'Subtitles',
      position: { referencePanel: preview, direction: 'right' },
      initialWidth: 340,
    });
    return;
  }

  const preview = api.addPanel({ id: 'preview', component: 'preview', title: 'Monitor' });
  api.addPanel({
    id: 'media',
    component: 'media',
    title: 'Import',
    position: { referencePanel: preview, direction: 'left' },
    initialWidth: 250,
  });
  api.addPanel({
    id: 'inspector',
    component: 'inspector',
    title: 'Layers',
    position: { referencePanel: preview, direction: 'right' },
    initialWidth: 300,
  });
  api.addPanel({
    id: 'transcript',
    component: 'transcript',
    title: 'Subtitles',
    position: { referencePanel: 'media', direction: 'below' },
  });
  api.addPanel({
    id: 'timeline',
    component: 'timeline',
    title: 'Cut',
    position: { referencePanel: preview, direction: 'below' },
    initialHeight: 230,
  });
}

const DOCK_ITEMS: { id: MobileTab; label: string; Icon: any }[] = [
  { id: 'preview', label: 'Timeline', Icon: Clock },
  { id: 'inspector', label: 'Layers', Icon: Layers },
  { id: 'transcript', label: 'Subtitles', Icon: Captions },
  { id: 'timeline', label: 'Cut', Icon: Scissors },
];

export function Workspace() {
  const mode = useUiStore((s) => s.mode);
  const layoutLocked = useUiStore((s) => s.locks.layoutLocked);
  const savedLayoutJson = useUiStore((s) => s.savedLayoutJson);
  const setSavedLayoutJson = useUiStore((s) => s.setSavedLayoutJson);
  const layoutResetNonce = useUiStore((s) => s.layoutResetNonce);
  const mobileTab = useUiStore((s) => s.mobileTab);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const apiRef = useRef<DockviewApi | null>(null);
  const lockedRef = useRef(layoutLocked);
  lockedRef.current = layoutLocked;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const onReady = useCallback(
    (event: DockviewReadyEvent) => {
      const api = event.api;
      apiRef.current = api;

      api.onWillDragPanel((e) => {
        if (lockedRef.current) e.nativeEvent.preventDefault();
      });
      api.onWillDragGroup((e) => {
        if (lockedRef.current) e.nativeEvent.preventDefault();
      });
      api.onWillShowOverlay((e) => {
        if (lockedRef.current) e.preventDefault();
      });
      api.onWillDrop((e) => {
        if (lockedRef.current) e.preventDefault();
      });

      let timer: number | undefined;
      api.onDidLayoutChange(() => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          if (modeRef.current === 'studio') {
            setSavedLayoutJson(api.toJSON());
          }
        }, 250);
      });

      if (mode === 'studio' && savedLayoutJson) {
        try {
          api.fromJSON(savedLayoutJson as any);
          return;
        } catch {
          // Fallback cleanly to default layout
        }
      }
      buildDefaultLayout(api, mode);
    },
    [mode, savedLayoutJson, setSavedLayoutJson],
  );

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    if (mode === 'studio' && savedLayoutJson) {
      try {
        api.fromJSON(savedLayoutJson as any);
        return;
      } catch {
        // ignore and rebuild default
      }
    }
    buildDefaultLayout(api, mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, layoutResetNonce]);

  return (
    <>
      {/* Desktop / Tablet: Full Dockview Workspace */}
      <div
        className={`hzf-dockview hidden min-h-0 flex-1 overflow-hidden md:block ${layoutLocked ? 'hzf-layout-locked' : ''}`}
      >
        <DockviewReact theme={themeDark} components={PANEL_COMPONENTS} onReady={onReady} />
      </div>

      {/* Mobile: Live Preview ALWAYS pinned on top, selected tab panel sits cleanly beneath */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:hidden">
        {/* Pinned Live Preview Stage (never disappears or jumps across tabs) */}
        <div
          className="flex shrink-0 flex-col overflow-hidden border-b"
          style={{
            height: mobileTab === 'preview' ? '50%' : '42%',
            minHeight: '210px',
            maxHeight: '420px',
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-bg)',
            transition: 'height 0.22s ease',
          }}
        >
          <PreviewPanel />
        </div>

        {/* Active Panel Area Directly Beneath Preview */}
        <div
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          style={{ backgroundColor: 'var(--hzf-surface)' }}
        >
          {mobileTab === 'preview' && (
            <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto pt-1.5">
              <SmartTimeline />
              <QuickActionBar />
            </div>
          )}
          {mobileTab === 'media' && <MediaPanel />}
          {mobileTab === 'inspector' && <InspectorPanel />}
          {mobileTab === 'transcript' && <TranscriptPanel />}
          {mobileTab === 'timeline' && <TimelinePanel />}
        </div>

        {/* Clean 4-Tab Bottom Dock (Import moved up to TopBar) */}
        <div className="hzf-dock mx-2 mb-2 mt-1 flex shrink-0 items-center justify-around gap-1 border p-1">
          {DOCK_ITEMS.map(({ id, label, Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMobileTab(id)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold cursor-pointer"
                style={{
                  color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text-muted)',
                  backgroundColor: active ? 'var(--hzf-accent)' : 'transparent',
                  boxShadow: active ? undefined : 'none',
                }}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={active ? 2.4 : 1.9} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
```
