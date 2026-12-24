import { DockviewReact, themeDark } from 'dockview-react';
import type { DockviewApi, DockviewReadyEvent, IDockviewPanelProps } from 'dockview-react';
import { Captions, Clapperboard, Film, Layers, Sliders } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import type { FC } from 'react';
import { useUiStore } from '../stores/uiStore';
import type { MobileTab } from '../stores/uiStore';
import { InspectorPanel } from './panels/InspectorPanel';
import { MediaPanel } from './panels/MediaPanel';
import { PreviewPanel } from './panels/PreviewPanel';
import { TimelinePanel } from './panels/TimelinePanel';
import { TranscriptPanel } from './panels/TranscriptPanel';

const PANEL_COMPONENTS: Record<string, FC<IDockviewPanelProps>> = {
  media: () => <MediaPanel />,
  preview: () => <PreviewPanel />,
  inspector: () => <InspectorPanel />,
  transcript: () => <TranscriptPanel />,
  timeline: () => <TimelinePanel />,
};

function buildDefaultLayout(api: DockviewApi, mode: 'quick' | 'studio') {
  api.clear();
  if (mode === 'quick') {
    const preview = api.addPanel({
      id: 'preview',
      component: 'preview',
      title: 'Monitor',
    });
    api.addPanel({
      id: 'transcript',
      component: 'transcript',
      title: 'AI Subtitles',
      position: { referencePanel: preview, direction: 'right' },
      initialWidth: 340,
    });
    return;
  }

  const preview = api.addPanel({
    id: 'preview',
    component: 'preview',
    title: 'Monitor',
  });
  api.addPanel({
    id: 'media',
    component: 'media',
    title: 'Media Bin',
    position: { referencePanel: preview, direction: 'left' },
    initialWidth: 250,
  });
  api.addPanel({
    id: 'inspector',
    component: 'inspector',
    title: 'Blend & Layer',
    position: { referencePanel: preview, direction: 'right' },
    initialWidth: 300,
  });
  api.addPanel({
    id: 'transcript',
    component: 'transcript',
    title: 'AI Subtitles',
    position: { referencePanel: 'media', direction: 'below' },
  });
  api.addPanel({
    id: 'timeline',
    component: 'timeline',
    title: 'Timeline',
    position: { referencePanel: preview, direction: 'below' },
    initialHeight: 230,
  });
}

const MOBILE_TABS: { id: MobileTab; label: string; Icon: FC<{ className?: string }> }[] = [
  { id: 'media', label: 'Media', Icon: Film },
  { id: 'preview', label: 'Monitor', Icon: Clapperboard },
  { id: 'inspector', label: 'Blend', Icon: Sliders },
  { id: 'transcript', label: 'Subs', Icon: Captions },
  { id: 'timeline', label: 'Tracks', Icon: Layers },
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

      // Hard Tier-1 Workspace Layout Lock hooks (confirmed Dockview 8.x events)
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

      // Debounced layout auto-save to JSON in uiStore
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
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          api.fromJSON(savedLayoutJson as any);
          return;
        } catch {
          // Fallback cleanly to default layout if stored JSON is invalid
        }
      }
      buildDefaultLayout(api, mode);
    },
    [mode, savedLayoutJson, setSavedLayoutJson]
  );

  // Switch Quick/Studio layouts or respond to Reset button
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    if (mode === 'studio' && savedLayoutJson) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
        <DockviewReact
          theme={themeDark}
          components={PANEL_COMPONENTS}
          onReady={onReady}
        />
      </div>

      {/* Mobile: Touch-Friendly Single-Pane Workspace with Bottom Bar */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:hidden">
        <div className="flex-1 overflow-hidden" style={{ backgroundColor: 'var(--hzf-surface)' }}>
          {mobileTab === 'media' && <MediaPanel />}
          {mobileTab === 'preview' && <PreviewPanel />}
          {mobileTab === 'inspector' && <InspectorPanel />}
          {mobileTab === 'transcript' && <TranscriptPanel />}
          {mobileTab === 'timeline' && <TimelinePanel />}
        </div>
        <nav
          className="grid grid-cols-5 border-t px-1 py-1.5"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface)' }}
        >
          {MOBILE_TABS.map(({ id, label, Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMobileTab(id)}
                className="flex flex-col items-center gap-0.5 rounded py-1 text-[10px] font-medium cursor-pointer"
                style={{
                  color: active ? 'var(--hzf-accent)' : 'var(--hzf-text-muted)',
                  backgroundColor: active ? 'color-mix(in srgb, var(--hzf-accent) 14%, transparent)' : 'transparent',
                }}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
}
