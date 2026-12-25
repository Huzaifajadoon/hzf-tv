import { DockviewReact, themeDark } from 'dockview-react';
import type { DockviewApi, DockviewReadyEvent } from 'dockview-react';
import { Captions, Clapperboard, Film, Layers, Pause, Play, Sliders } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { evaluateKeyframeValue, useKeyframeStore } from '../stores/keyframeStore';
import type { KeyframeItem, KeyframeTarget, ShapeOverlay } from '../stores/keyframeStore';
import { usePlaybackStore } from '../stores/playbackStore';
import { useProjectStore } from '../stores/projectStore';
import { buildClipPath, useTimelineStore } from '../stores/timelineStore';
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

function evalLayerStyle(keyframes: KeyframeItem[], target: KeyframeTarget, time: number, baseOpacity: number) {
  const scale = evaluateKeyframeValue(keyframes, target, 'scale', time, 100);
  const x = evaluateKeyframeValue(keyframes, target, 'x', time, 0);
  const y = evaluateKeyframeValue(keyframes, target, 'y', time, 0);
  const rotate = evaluateKeyframeValue(keyframes, target, 'rotate', time, 0);
  const kfOpacity = evaluateKeyframeValue(keyframes, target, 'opacity', time, 100);
  return {
    transform: `translate(${x}%, ${y}%) scale(${scale / 100}) rotate(${rotate}deg)`,
    opacity: baseOpacity * (kfOpacity / 100),
  };
}

function ShapeLayer({ shape }: { shape: ShapeOverlay }) {
  const baseStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${50 + shape.x}%`,
    top: `${50 + shape.y}%`,
    transform: 'translate(-50%, -50%)',
    opacity: shape.opacity / 100,
    pointerEvents: 'none',
  };
  const s = Math.max(16, shape.size);

  if (shape.kind === 'line') {
    return (
      <div
        style={{
          ...baseStyle,
          width: `${s * 1.4}px`,
          height: '4px',
          borderRadius: '999px',
          backgroundColor: shape.color,
        }}
      />
    );
  }
  if (shape.kind === 'arrow') {
    return (
      <svg width={s * 1.3} height={s * 0.6} viewBox="0 0 130 60" style={baseStyle}>
        <line x1="6" y1="30" x2="108" y2="30" stroke={shape.color} strokeWidth="8" strokeLinecap="round" />
        <polyline
          points="86,10 116,30 86,50"
          fill="none"
          stroke={shape.color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (shape.kind === 'circle') {
    return (
      <div
        style={{
          ...baseStyle,
          width: `${s}px`,
          height: `${s}px`,
          borderRadius: '9999px',
          backgroundColor: shape.color,
        }}
      />
    );
  }
  if (shape.kind === 'pill') {
    return (
      <div
        style={{
          ...baseStyle,
          width: `${s * 1.4}px`,
          height: `${s * 0.5}px`,
          borderRadius: '9999px',
          backgroundColor: shape.color,
        }}
      />
    );
  }
  return (
    <div
      style={{
        ...baseStyle,
        width: `${s * 1.2}px`,
        height: `${s * 0.72}px`,
        borderRadius: shape.kind === 'rounded' ? '14px' : '2px',
        backgroundColor: shape.color,
      }}
    />
  );
}

function buildDefaultLayout(api: DockviewApi, mode: 'quick' | 'studio') {
  api.clear();
  if (mode === 'quick') {
    const preview = api.addPanel({ id: 'preview', component: 'preview', title: 'Monitor' });
    api.addPanel({
      id: 'transcript',
      component: 'transcript',
      title: 'AI Subtitles',
      position: { referencePanel: preview, direction: 'right' },
      initialWidth: 340,
    });
    return;
  }

  const preview = api.addPanel({ id: 'preview', component: 'preview', title: 'Monitor' });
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
  const keyframes = useKeyframeStore((s) => s.keyframes);
  const shapes = useKeyframeStore((s) => s.shapes);
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const isPlaying = usePlaybackStore((s) => s.isPlaying);
  const togglePlay = usePlaybackStore((s) => s.togglePlay);
  const setMobileTab = useUiStore((s) => s.setMobileTab);

  const [customHeight, setCustomHeight] = useState<number | null>(null);
  const [canvasBg, setCanvasBg] = useState<string>(() => {
    try { return localStorage.getItem('hzf-tv-canvas-bg') || '#000000'; } catch { return '#000000'; }
  });
  const dragStartY = useRef<number | null>(null);
  const dragStartH = useRef<number>(220);

  useEffect(() => {
    const onBg = (e: Event) => {
      const next = (e as CustomEvent).detail;
      if (typeof next === 'string') setCanvasBg(next);
    };
    window.addEventListener('hzf-canvas-bg', onBg);
    return () => window.removeEventListener('hzf-canvas-bg', onBg);
  }, []);
  const isLightCanvas = canvasBg.toLowerCase() === '#ffffff' || canvasBg.toLowerCase() === '#fff';
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const activeVideo = assets.find((a) => a.id === activeVideoId && !a.id.startsWith('demo-'));
  const activeImage = assets.find((a) => a.id === activeImageId);
  const subTrack = tracks.find((t) => t.id === 'trk-subtitle');
  const textTrack = tracks.find((t) => t.id === 'trk-text');
  const activeCue = timedSubsEnabled
    ? subtitleCues.find((c) => currentTime >= c.start && currentTime <= c.end)
    : undefined;
  const subText = activeCue?.text || preview.subtitleText || '';

  const videoKf = evalLayerStyle(keyframes, 'video', currentTime, 1);
  const imageKf = evalLayerStyle(keyframes, 'image', currentTime, 1);
  const textKf = evalLayerStyle(keyframes, 'text', currentTime, (preview.opacity * preview.fill) / 10000);
  const subKf = evalLayerStyle(
    keyframes,
    'subtitle',
    currentTime,
    ((subTrack?.opacity ?? 100) * (subTrack?.fill ?? 100)) / 10000,
  );
  const audioVol = Math.max(0, Math.min(1, evaluateKeyframeValue(keyframes, 'audio', 'volume', currentTime, 100) / 100));

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.volume = audioVol;
    if (isPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [isPlaying, audioVol]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || isPlaying) return;
    if (Math.abs(el.currentTime - currentTime) > 0.2) {
      try {
        el.currentTime = currentTime;
      } catch {
        // ignore seek before ready
      }
    }
  }, [currentTime, isPlaying]);

  const autoHeight =
    preview.aspectPreset === '9:16'
      ? 400
      : preview.aspectPreset === '4:5'
      ? 330
      : preview.aspectPreset === '1:1'
      ? 280
      : 210;
  const boxHeight = customHeight ?? autoHeight;

  const onDragStart = (e: any) => {
    dragStartY.current = e.clientY;
    dragStartH.current = boxHeight;
    e.currentTarget?.setPointerCapture?.(e.pointerId);
  };
  const onDragMove = (e: any) => {
    if (dragStartY.current === null) return;
    const next = Math.max(96, Math.min(560, dragStartH.current + (e.clientY - dragStartY.current)));
    setCustomHeight(Math.round(next));
  };
  const onDragEnd = () => {
    dragStartY.current = null;
  };

  return (
    <div className="mx-2 mt-2 flex shrink-0 flex-col">
      <div
        onClick={() => setMobileTab('preview')}
        title="Tap to edit layers directly on Monitor"
        className="relative flex w-full shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border"
        style={{
          height: `${boxHeight}px`,
          borderColor: 'var(--hzf-border)',
          backgroundColor: canvasBg,
        }}
      >
        {activeVideo?.objectUrl ? (
          <video
            ref={videoRef}
            src={activeVideo.objectUrl}
            playsInline
            muted
            preload="auto"
            className="h-full w-full"
            style={{
              objectFit: videoFit === 'cover' ? 'cover' : 'contain',
              clipPath: buildClipPath({
                maskShape: cropMask?.video?.maskShape ?? 'none',
                cropTop: evaluateKeyframeValue(keyframes, 'video', 'cropTop', currentTime, cropMask?.video?.cropTop ?? 0),
                cropBottom: evaluateKeyframeValue(keyframes, 'video', 'cropBottom', currentTime, cropMask?.video?.cropBottom ?? 0),
                cropLeft: evaluateKeyframeValue(keyframes, 'video', 'cropLeft', currentTime, cropMask?.video?.cropLeft ?? 0),
                cropRight: evaluateKeyframeValue(keyframes, 'video', 'cropRight', currentTime, cropMask?.video?.cropRight ?? 0),
              }),
              transform: videoKf.transform,
              opacity: videoKf.opacity,
            }}
          />
        ) : activeImage?.thumbnailUrl ? (
          <img
            src={activeImage.thumbnailUrl}
            alt=""
            className="h-full w-full object-contain"
            style={{
              clipPath: buildClipPath({
                maskShape: cropMask?.image?.maskShape ?? 'none',
                cropTop: evaluateKeyframeValue(keyframes, 'image', 'cropTop', currentTime, cropMask?.image?.cropTop ?? 0),
                cropBottom: evaluateKeyframeValue(keyframes, 'image', 'cropBottom', currentTime, cropMask?.image?.cropBottom ?? 0),
                cropLeft: evaluateKeyframeValue(keyframes, 'image', 'cropLeft', currentTime, cropMask?.image?.cropLeft ?? 0),
                cropRight: evaluateKeyframeValue(keyframes, 'image', 'cropRight', currentTime, cropMask?.image?.cropRight ?? 0),
              }),
              transform: imageKf.transform,
              opacity: imageKf.opacity,
            }}
          />
        ) : (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setMobileTab('media'); }}
            className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-medium text-white/80 cursor-pointer"
          >
            Import Video / Photo
          </button>
        )}

        {shapes.map((sh) => (
          <ShapeLayer key={sh.id} shape={sh} />
        ))}

        {preview.sampleText && !textTrack?.hidden && (
          <span
            className="pointer-events-none absolute top-4 px-3 text-center text-base font-extrabold tracking-tight"
            style={{
              mixBlendMode: preview.blendMode,
              transform: textKf.transform,
              opacity: textKf.opacity,
              color: isLightCanvas ? '#0A0A0D' : '#FFFFFF',
              textShadow: isLightCanvas ? 'none' : '0 2px 10px rgba(0,0,0,0.8)',
            }}
          >
            {preview.sampleText}
          </span>
        )}

        {subText && !subTrack?.hidden && (
          <span
            className="pointer-events-none absolute bottom-10 max-w-[90%] truncate rounded-lg px-2.5 py-0.5 text-xs font-semibold"
            style={{
              backgroundColor: preview.glassOpacity > 0 ? `rgba(0,0,0,${preview.glassOpacity})` : 'transparent',
              backdropFilter: preview.glassBlurPx > 0 ? `blur(${preview.glassBlurPx}px)` : undefined,
              mixBlendMode: subTrack?.blendMode ?? 'normal',
              transform: subKf.transform,
              opacity: subKf.opacity,
              color: isLightCanvas && preview.glassOpacity <= 0 ? '#0A0A0D' : '#FFFFFF',
              textShadow: preview.glassOpacity <= 0 ? (isLightCanvas ? 'none' : '0 2px 6px rgba(0,0,0,0.9)') : undefined,
            }}
          >
            {subText}
          </span>
        )}

        <div className="absolute right-2 bottom-2 left-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); togglePlay(); }}
            className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-md cursor-pointer"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {currentTime.toFixed(1)}s
          </button>

          <span className="rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-semibold text-white/85 backdrop-blur-md">
            {preview.aspectPreset} · {Math.round(boxHeight)}px
            {keyframes.length > 0 ? ` · ${keyframes.length} ◆` : ''}
          </span>
        </div>
      </div>
      <div
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        onDoubleClick={() => setCustomHeight(null)}
        className="flex h-5 w-full cursor-ns-resize touch-none items-center justify-center"
        title="Drag to resize preview · Double-tap to auto-fit"
      >
        <div className="h-1 w-12 rounded-full" style={{ backgroundColor: 'var(--hzf-border-strong)' }} />
      </div>
    </div>
  );
}

const SLIDE_DOCK_ITEMS: { id: MobileTab; label: string; Icon: any }[] = [
  { id: 'preview', label: 'Edit', Icon: Clapperboard },
  { id: 'media', label: 'Import', Icon: Film },
  { id: 'inspector', label: 'Blend', Icon: Sliders },
  { id: 'transcript', label: 'AI Subs', Icon: Captions },
  { id: 'timeline', label: 'Cut', Icon: Layers },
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
    [mode, savedLayoutJson, setSavedLayoutJson],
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
        <DockviewReact theme={themeDark} components={PANEL_COMPONENTS} onReady={onReady} />
      </div>

      {/* Mobile: Dynamic SmartTimeline + Sliding Apple Liquid Glass Dock (no fixed 5-tab bar) */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:hidden">
        {(mobileTab === 'inspector' || mobileTab === 'transcript' || mobileTab === 'timeline') && (
          <MobileMiniPreview />
        )}
        <div className="min-h-0 flex-1 overflow-hidden" style={{ backgroundColor: 'var(--hzf-surface)' }}>
          {mobileTab === 'media' && <MediaPanel />}
          {mobileTab === 'preview' && <PreviewPanel />}
          {mobileTab === 'inspector' && <InspectorPanel />}
          {mobileTab === 'transcript' && <TranscriptPanel />}
          {mobileTab === 'timeline' && <TimelinePanel />}
        </div>

        {mobileTab === 'preview' && (
          <>
            <SmartTimeline />
            <QuickActionBar />
          </>
        )}

        {/* Single Sleek Sliding Pill Dock */}
        <div
          className="mx-2 mb-2 flex shrink-0 items-center gap-1.5 overflow-x-auto rounded-full border p-1"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'color-mix(in srgb, var(--hzf-surface) 84%, transparent)',
            backdropFilter: 'blur(24px) saturate(190%)',
            WebkitBackdropFilter: 'blur(24px) saturate(190%)',
          }}
        >
          {SLIDE_DOCK_ITEMS.map(({ id, label, Icon }) => {
            const active = mobileTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMobileTab(id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text-muted)',
                  backgroundColor: active ? 'var(--hzf-accent)' : 'transparent',
                }}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={active ? 2.3 : 1.8} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
