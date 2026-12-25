import { DockviewReact, themeDark } from 'dockview-react';
import type { DockviewApi, DockviewReadyEvent } from 'dockview-react';
import { Captions, Clapperboard, Film, Layers, Sliders } from 'lucide-react';
import { useCallback, useEffect, useRef } from 'react';
import { usePlaybackStore } from '../stores/playbackStore';
import { useProjectStore } from '../stores/projectStore';
import { buildClipPath, useTimelineStore } from '../stores/timelineStore';
import { useUiStore } from '../stores/uiStore';
import type { MobileTab } from '../stores/uiStore';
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

function MobileMiniPreview() {
  const assets = useProjectStore((s) => s.assets);
  const activeVideoId = useProjectStore((s) => s.activeVideoId);
  const activeImageId = useProjectStore((s) => s.activeImageId);
  const preview = useTimelineStore((s) => s.layerPreview);
  const cropMask = useTimelineStore((s) => s.cropMask);
  const videoFit = useTimelineStore((s) => s.videoFit);
  const tracks = useTimelineStore((s) => s.tracks);
  const subtitleCues = useTimelineStore((s) => s.subtitleCues);
  const timedSubsEnabled = useTimelineStore((s) => s.timedSubsEnabled);
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const activeVideo = assets.find((a) => a.id === activeVideoId && !a.id.startsWith('demo-'));
  const activeImage = assets.find((a) => a.id === activeImageId);
  const subTrack = tracks.find((t) => t.id === 'trk-subtitle');
  const textTrack = tracks.find((t) => t.id === 'trk-text');
  const activeCue = timedSubsEnabled
    ? subtitleCues.find((c) => currentTime >= c.start && currentTime <= c.end)
    : undefined;
  const subText = activeCue?.text || preview.subtitleText || '';

  return (
    <button
      type="button"
      onClick={() => setMobileTab('preview')}
      className="relative mx-3 mt-2 flex h-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border cursor-pointer"
      style={{
        borderColor: 'var(--hzf-border)',
        backgroundColor: '#000000',
      }}
      title="Tap to open full Monitor"
    >
      {activeVideo?.thumbnailUrl ? (
        <img
          src={activeVideo.thumbnailUrl}
          alt=""
          className="h-full w-full"
          style={{
            objectFit: videoFit === 'cover' ? 'cover' : 'contain',
            clipPath: buildClipPath(cropMask?.video),
          }}
        />
      ) : activeImage?.thumbnailUrl ? (
        <img
          src={activeImage.thumbnailUrl}
          alt=""
          className="h-full w-full object-contain"
          style={{ clipPath: buildClipPath(cropMask?.image) }}
        />
      ) : (
        <span className="text-[10px] text-white/40">Tap to open Monitor</span>
      )}

      {preview.sampleText && !textTrack?.hidden && (
        <span
          className="pointer-events-none absolute top-3 px-2 text-center text-sm font-extrabold tracking-tight text-white"
          style={{
            mixBlendMode: preview.blendMode,
            opacity: (preview.opacity * preview.fill) / 10000,
            textShadow: '0 2px 8px rgba(0,0,0,0.75)',
          }}
        >
          {preview.sampleText}
        </span>
      )}

      {subText && !subTrack?.hidden && (
        <span
          className="pointer-events-none absolute bottom-2 max-w-[90%] truncate rounded-md px-2 py-0.5 text-[10px] font-semibold text-white"
          style={{
            backgroundColor: preview.glassOpacity > 0 ? `rgba(0,0,0,${preview.glassOpacity})` : 'transparent',
            backdropFilter: preview.glassBlurPx > 0 ? `blur(${preview.glassBlurPx}px)` : undefined,
            mixBlendMode: subTrack?.blendMode ?? 'normal',
            opacity: ((subTrack?.opacity ?? 100) * (subTrack?.fill ?? 100)) / 10000,
            textShadow: preview.glassOpacity <= 0 ? '0 1px 4px rgba(0,0,0,0.9)' : undefined,
          }}
        >
          {subText}
        </span>
      )}

      <span className="absolute right-2 top-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-medium text-white/80 backdrop-blur-sm">
        LIVE • {currentTime.toFixed(1)}s
      </span>
    </button>
  );
}

const MOBILE_TABS: { id: MobileTab; label: string; Icon: any }[] = [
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

      {/* Mobile: Touch-Friendly Single-Pane Workspace with Live Mini Preview & Glass Tab Bar */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:hidden">
        {(mobileTab === 'inspector' || mobileTab === 'timeline') && <MobileMiniPreview />}
        <div className="min-h-0 flex-1 overflow-hidden" style={{ backgroundColor: 'var(--hzf-surface)' }}>
          {mobileTab === 'media' && <MediaPanel />}
          {mobileTab === 'preview' && <PreviewPanel />}
          {mobileTab === 'inspector' && <InspectorPanel />}
          {mobileTab === 'transcript' && <TranscriptPanel />}
          {mobileTab === 'timeline' && <TimelinePanel />}
        </div>
        <nav
          className="grid shrink-0 grid-cols-5 gap-1 border-t px-2 py-1.5"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'color-mix(in srgb, var(--hzf-surface) 84%, transparent)',
          }}
        >
          {MOBILE_TABS.map(({ id, label, Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMobileTab(id)}
                className="flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold cursor-pointer"
                style={{
                  color: active ? '#FFFFFF' : 'var(--hzf-text-muted)',
                  backgroundColor: active ? 'var(--hzf-accent)' : 'transparent',
                  boxShadow: active ? undefined : 'none',
                }}
              >
                <Icon className="h-4 w-4" strokeWidth={active ? 2.3 : 1.8} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
}
