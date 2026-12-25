import { DockviewReact, themeDark } from 'dockview-react';
import type { DockviewApi, DockviewReadyEvent } from 'dockview-react';
import { Captions, Clock, Layers, Music, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useUiStore } from '../stores/uiStore';
import type { MobileTab } from '../stores/uiStore';
import { QuickActionBar } from './components/QuickActionBar';
import { SmartTimeline } from './components/SmartTimeline';
import { AudioPanel } from './panels/AudioPanel';
import { ColorPanel } from './panels/ColorPanel';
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
  color: () => <ColorPanel />,
  audio: () => <AudioPanel />,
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
    title: 'Captions',
    position: { referencePanel: 'media', direction: 'below' },
  });
  api.addPanel({
    id: 'color',
    component: 'color',
    title: 'Color',
    position: { referencePanel: 'inspector', direction: 'within' },
  });
  api.addPanel({
    id: 'audio',
    component: 'audio',
    title: 'Audio',
    position: { referencePanel: 'inspector', direction: 'within' },
  });
  api.addPanel({
    id: 'timeline',
    component: 'timeline',
    title: 'Edit',
    position: { referencePanel: preview, direction: 'below' },
    initialHeight: 230,
  });
}

type DockId = 'edit' | 'captions' | 'color' | 'audio' | 'layers';

export function Workspace() {
  const mode = useUiStore((s) => s.mode);
  const layoutLocked = useUiStore((s) => s.locks.layoutLocked);
  const savedLayoutJson = useUiStore((s) => s.savedLayoutJson);
  const setSavedLayoutJson = useUiStore((s) => s.setSavedLayoutJson);
  const layoutResetNonce = useUiStore((s) => s.layoutResetNonce);
  const mobileTab = useUiStore((s) => s.mobileTab);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  // Local state for new DaVinci Color & Audio tabs (no extra store file needed)
  const [extraTab, setExtraTab] = useState<'color' | 'audio' | null>(null);

  useEffect(() => {
    if (mobileTab === 'timeline') setMobileTab('preview');
    if (mobileTab === 'media') setExtraTab(null);
  }, [mobileTab, setMobileTab]);

  const activeDock: DockId =
    extraTab === 'color'
      ? 'color'
      : extraTab === 'audio'
        ? 'audio'
        : mobileTab === 'transcript'
          ? 'captions'
          : mobileTab === 'inspector'
            ? 'layers'
            : 'edit';

  const pickDock = (id: DockId) => {
    if (id === 'color' || id === 'audio') {
      setExtraTab(id);
      return;
    }
    setExtraTab(null);
    const map: Record<'edit' | 'captions' | 'layers', MobileTab> = {
      edit: 'preview',
      captions: 'transcript',
      layers: 'inspector',
    };
    setMobileTab(map[id]);
  };

  const dockItems: { id: DockId; label: string; Icon: any }[] = [
    { id: 'edit', label: 'Edit', Icon: Clock },
    { id: 'captions', label: 'Captions', Icon: Captions },
    { id: 'color', label: 'Color', Icon: Sparkles },
    { id: 'audio', label: 'Audio', Icon: Music },
    { id: 'layers', label: 'Layers', Icon: Layers },
  ];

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
      {/* Desktop / Tablet */}
      <div className={`hzf-dockview hidden min-h-0 flex-1 overflow-hidden md:block ${layoutLocked ? 'hzf-layout-locked' : ''}`}>
        <DockviewReact theme={themeDark} components={PANEL_COMPONENTS} onReady={onReady} />
      </div>

      {/* Mobile: Liquid Glass DaVinci Layout (Clean Pinned Monitor + Active Panel + Floating Glass Dock) */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:hidden">
        <div
          className="relative z-10 flex shrink-0 flex-col overflow-hidden border-b"
          style={{
            height: activeDock === 'edit' ? '45%' : '37%',
            minHeight: '210px',
            maxHeight: '380px',
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'rgba(6, 8, 12, 0.72)',
          }}
        >
          <PreviewPanel />
        </div>

        <div
          className="relative z-20 flex min-h-0 flex-1 flex-col overflow-hidden"
          style={{ backgroundColor: 'var(--hzf-surface-solid)' }}
        >
          {mobileTab === 'media' && !extraTab && <MediaPanel />}
          {extraTab === 'color' && <ColorPanel />}
          {extraTab === 'audio' && <AudioPanel />}
          {!extraTab && mobileTab === 'preview' && (
            <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto pt-1.5">
              <SmartTimeline />
              <QuickActionBar />
            </div>
          )}
          {!extraTab && mobileTab === 'inspector' && <InspectorPanel />}
          {!extraTab && mobileTab === 'transcript' && <TranscriptPanel />}
        </div>

        {/* Floating Apple Liquid Glass DaVinci Dock */}
        <nav className="hzf-dock mx-2 mb-2 mt-1.5 flex shrink-0 items-center justify-around gap-1 p-1">
          {dockItems.map(({ id, label, Icon }) => {
            const active = activeDock === id && !(mobileTab === 'media' && !extraTab);
            return (
              <button
                key={id}
                type="button"
                onClick={() => pickDock(id)}
                className={`inline-flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 px-1.5 py-1.5 text-[10px] font-semibold ${active ? 'hzf-glass-pill-active' : ''}`}
                style={{ color: active ? '#FFFFFF' : 'var(--hzf-text-muted)' }}
              >
                <Icon className="h-4 w-4" strokeWidth={active ? 2.3 : 1.85} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
}
