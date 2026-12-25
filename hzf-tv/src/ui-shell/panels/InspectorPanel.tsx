import { Eye, EyeOff, Lock, RotateCcw, Unlock } from 'lucide-react';
import { useState } from 'react';
import { useTimelineStore } from '../../stores/timelineStore';
import { useUiStore } from '../../stores/uiStore';
import type { BlendModeValue, MaskShape } from '../../types/studio';

type TargetLayer = 'text' | 'image' | 'video' | 'subtitle';

const LAYER_TABS: { key: TargetLayer; label: string; trackId: string }[] = [
  { key: 'video', label: 'Video', trackId: 'trk-video' },
  { key: 'image', label: 'Photo', trackId: 'trk-image' },
  { key: 'text', label: 'Title', trackId: 'trk-text' },
  { key: 'subtitle', label: 'Sub Box', trackId: 'trk-subtitle' },
];

const BLEND_OPTIONS: { value: BlendModeValue; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'plus-lighter', label: 'Glow' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'darken', label: 'Darken' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
  { value: 'hue', label: 'Hue' },
  { value: 'color', label: 'Color' },
  { value: 'luminosity', label: 'Bright' },
];

export function InspectorPanel() {
  const tracks = useTimelineStore((s) => s.tracks);
  const preview = useTimelineStore((s) => s.layerPreview);
  const toggleTrackFlag = useTimelineStore((s) => s.toggleTrackFlag);
  const updateTrackBlend = useTimelineStore((s) => s.updateTrackBlend);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);
  const cropMask = useTimelineStore((s) => s.cropMask);
  const updateCropMask = useTimelineStore((s) => s.updateCropMask);
  const resetCropMask = useTimelineStore((s) => s.resetCropMask);
  const videoFit = useTimelineStore((s) => s.videoFit);
  const setVideoFit = useTimelineStore((s) => s.setVideoFit);
  const brandLocked = useUiStore((s) => s.locks.brandLocked);

  const [selected, setSelected] = useState<TargetLayer>('text');

  const meta = LAYER_TABS.find((t) => t.key === selected) ?? LAYER_TABS[2];
  const track = tracks.find((t) => t.id === meta.trackId);
  const isLocked = (track?.locked ?? false) || (selected === 'subtitle' && brandLocked);
  const isHidden = track?.hidden ?? false;

  const currentBlend: BlendModeValue =
    selected === 'text' ? preview.blendMode : track?.blendMode ?? 'normal';
  const currentOpacity = selected === 'text' ? preview.opacity : track?.opacity ?? 100;
  const currentFill = selected === 'text' ? preview.fill : track?.fill ?? 100;

  const applyBlend = (mode: BlendModeValue) => {
    if (isLocked) return;
    if (selected === 'text') {
      updateLayerPreview({ blendMode: mode }, `Title look: ${mode}`);
      updateTrackBlend('trk-text', { blendMode: mode });
    } else if (track) {
      updateTrackBlend(track.id, { blendMode: mode });
    }
  };

  const applyOpacity = (val: number) => {
    if (isLocked) return;
    if (selected === 'text') {
      updateLayerPreview({ opacity: val }, 'Title visibility');
      updateTrackBlend('trk-text', { opacity: val });
    } else if (track) {
      updateTrackBlend(track.id, { opacity: val });
    }
  };

  const applyFill = (val: number) => {
    if (isLocked) return;
    if (selected === 'text') {
      updateLayerPreview({ fill: val }, 'Title strength');
      updateTrackBlend('trk-text', { fill: val });
    } else if (track) {
      updateTrackBlend(track.id, { fill: val });
    }
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-xs">
      <div>
        <h3 className="font-semibold">Text & Look</h3>
        <p className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
          Pick a layer below to type words, change blending, or make it see-through.
        </p>
      </div>
      {/* Sticky Layer Picker + 1-Tap Default Reset */}
      <div
        className="sticky top-0 z-20 -mx-3 flex items-center gap-1.5 overflow-x-auto border-b px-3 py-2 backdrop-blur-md"
        style={{
          borderColor: 'var(--hzf-border)',
          backgroundColor: 'color-mix(in srgb, var(--hzf-surface) 88%, transparent)',
        }}
      >
        {LAYER_TABS.map((tab) => {
          const active = selected === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelected(tab.key)}
              className="shrink-0 rounded-[var(--hzf-radius-sm)] border px-3 py-1.5 font-semibold cursor-pointer"
              style={{
                borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-surface-alt)',
                color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
              }}
            >
              {tab.label}
            </button>
          );
        })}
        <button
          type="button"
          disabled={isLocked}
          onClick={() => {
            applyBlend('normal');
            applyOpacity(100);
            applyFill(100);
            if (selected === 'video' || selected === 'image') resetCropMask(selected);
            if (selected === 'subtitle') updateLayerPreview({ glassBlurPx: 0, glassOpacity: 0 }, 'Reset sub box');
          }}
          title="Reset this layer to clean default"
          className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 text-[11px] font-semibold cursor-pointer disabled:opacity-40"
          style={{
            borderColor: 'var(--hzf-border)',
            backgroundColor: 'var(--hzf-surface-alt)',
            color: 'var(--hzf-text-muted)',
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Default
        </button>
      </div>
      {/* Quick Hide / Lock */}
      <div className="flex flex-wrap items-center gap-2">
        {track && (
          <button
            type="button"
            onClick={() => toggleTrackFlag(track.id, 'hidden')}
            className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
            style={{
              borderColor: isHidden ? '#F59E0B' : 'var(--hzf-border)',
              color: isHidden ? '#F59E0B' : 'var(--hzf-text)',
              backgroundColor: 'var(--hzf-bg)',
            }}
          >
            {isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {isHidden ? 'Show Layer' : 'Hide Layer'}
          </button>
        )}

        {track && !(selected === 'subtitle' && brandLocked) && (
          <button
            type="button"
            onClick={() => toggleTrackFlag(track.id, 'locked')}
            className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
            style={{
              borderColor: track.locked ? 'var(--hzf-accent)' : 'var(--hzf-border)',
              color: track.locked ? 'var(--hzf-accent)' : 'var(--hzf-text)',
              backgroundColor: 'var(--hzf-bg)',
            }}
          >
            {track.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            {track.locked ? 'Unlock' : 'Lock'}
          </button>
        )}

        <button
          type="button"
          onClick={() => updateLayerPreview({ showSafeZone: !preview.showSafeZone }, 'Toggle frame guide')}
          className="ml-auto rounded border px-2.5 py-1 text-[11px] cursor-pointer"
          style={{
            borderColor: preview.showSafeZone ? 'var(--hzf-accent)' : 'var(--hzf-border)',
            color: preview.showSafeZone ? 'var(--hzf-accent)' : 'var(--hzf-text-muted)',
            backgroundColor: 'var(--hzf-bg)',
          }}
        >
          Frame Guide: {preview.showSafeZone ? 'On' : 'Off'}
        </button>
      </div>

      {isLocked && (
        <div
          className="rounded-[var(--hzf-radius-sm)] border px-2.5 py-2 text-[11px]"
          style={{
            borderColor: 'var(--hzf-accent)',
            backgroundColor: 'color-mix(in srgb, var(--hzf-accent) 12%, var(--hzf-surface))',
          }}
        >
          {selected === 'subtitle' && brandLocked
            ? 'Brand lock is turned on at the top bar. Tap Brand above to unlock subtitles.'
            : 'This layer is locked. Tap Unlock above to make changes.'}
        </div>
      )}

      {/* Title Words */}
      {selected === 'text' && (
        <label className="flex flex-col gap-1">
          <span className="font-medium" style={{ color: 'var(--hzf-text-muted)' }}>
            Title Words on Screen
          </span>
          <input
            type="text"
            disabled={isLocked}
            value={preview.sampleText}
            onChange={(e) => updateLayerPreview({ sampleText: e.target.value }, 'Edit title text')}
            placeholder="Type your title..."
            className="rounded-[var(--hzf-radius-sm)] border px-3 py-2 text-sm disabled:opacity-50"
            style={{
              borderColor: 'var(--hzf-border)',
              backgroundColor: 'var(--hzf-bg)',
              color: 'var(--hzf-text)',
            }}
          />
        </label>
      )}

      {/* Subtitle Box Controls */}
      {selected === 'subtitle' && (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-medium" style={{ color: 'var(--hzf-text-muted)' }}>
              Main Subtitle Words
            </span>
            <textarea
              rows={2}
              disabled={isLocked}
              value={preview.subtitleText}
              onChange={(e) => updateLayerPreview({ subtitleText: e.target.value }, 'Edit subtitle text')}
              placeholder="Type your subtitle..."
              className="rounded-[var(--hzf-radius-sm)] border px-3 py-2 text-sm disabled:opacity-50"
              style={{
                borderColor: 'var(--hzf-border)',
                backgroundColor: 'var(--hzf-bg)',
                color: 'var(--hzf-text)',
              }}
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--hzf-text-muted)' }}>Box Darkness</span>
              <span className="font-mono tabular-nums">{Math.round(preview.glassOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={0}
              max={1}
              step={0.02}
              value={preview.glassOpacity}
              onChange={(e) => updateLayerPreview({ glassOpacity: Number(e.target.value) }, 'Subtitle darkness')}
              className="accent-[var(--hzf-accent)]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--hzf-text-muted)' }}>Glass Blur</span>
              <span className="font-mono tabular-nums">{preview.glassBlurPx}px</span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={0}
              max={28}
              step={1}
              value={preview.glassBlurPx}
              onChange={(e) => updateLayerPreview({ glassBlurPx: Number(e.target.value) }, 'Subtitle blur')}
              className="accent-[var(--hzf-accent)]"
            />
          </label>
        </div>
            )}
          {/* Opacity & Fill Sliders */}
          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--hzf-text-muted)' }}>Visibility (See-through)</span>
              <span className="font-mono tabular-nums">{currentOpacity}%</span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={0}
              max={100}
              step={1}
              value={currentOpacity}
              onChange={(e) => applyOpacity(Number(e.target.value))}
              className="accent-[var(--hzf-accent)]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px]">
              <span style={{ color: 'var(--hzf-text-muted)' }}>Strength (Fill)</span>
              <span className="font-mono tabular-nums">{currentFill}%</span>
            </div>
            <input
              type="range"
              disabled={isLocked}
              min={0}
              max={100}
              step={1}
              value={currentFill}
              onChange={(e) => applyFill(Number(e.target.value))}
              className="accent-[var(--hzf-accent)]"
            />
          </label>

                    {/* Crop & Mask (Video & Photo) */}
          {(selected === 'video' || selected === 'image') && (() => {
            const cm = cropMask?.[selected] ?? { cropTop: 0, cropBottom: 0, cropLeft: 0, cropRight: 0, maskShape: 'none' as MaskShape };
            const shapes: { value: MaskShape; label: string }[] = [
              { value: 'none', label: 'None' },
              { value: 'rect', label: 'Box' },
              { value: 'rounded', label: 'Rounded' },
              { value: 'circle', label: 'Circle' },
              { value: 'diamond', label: 'Diamond' },
            ];
            return (
              <div
                className="flex flex-col gap-2.5 rounded-[var(--hzf-radius-sm)] border p-2.5"
                style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Crop & Mask</span>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => resetCropMask(selected)}
                    className="rounded border px-2 py-0.5 text-[10px] cursor-pointer disabled:opacity-40"
                    style={{ borderColor: 'var(--hzf-border)', color: 'var(--hzf-text-muted)' }}
                  >
                    Reset
                  </button>
                </div>

                {selected === 'video' && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVideoFit('contain')}
                      className="flex-1 rounded border px-2 py-1 text-[10px] font-semibold cursor-pointer"
                      style={{
                        borderColor: videoFit === 'contain' ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                        backgroundColor: videoFit === 'contain' ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                        color: videoFit === 'contain' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                      }}
                    >
                      Fit (No Crop)
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoFit('cover')}
                      className="flex-1 rounded border px-2 py-1 text-[10px] font-semibold cursor-pointer"
                      style={{
                        borderColor: videoFit === 'cover' ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                        backgroundColor: videoFit === 'cover' ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                        color: videoFit === 'cover' ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                      }}
                    >
                      Fill (Cover)
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['cropTop', 'Top'],
                    ['cropBottom', 'Bottom'],
                    ['cropLeft', 'Left'],
                    ['cropRight', 'Right'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="flex flex-col gap-0.5">
                      <div className="flex justify-between text-[10px]">
                        <span style={{ color: 'var(--hzf-text-muted)' }}>{label}</span>
                        <span className="font-mono tabular-nums">{cm[key]}%</span>
                      </div>
                      <input
                        type="range"
                        disabled={isLocked}
                        min={0}
                        max={45}
                        step={1}
                        value={cm[key]}
                        onChange={(e) => updateCropMask(selected, { [key]: Number(e.target.value) })}
                        className="accent-[var(--hzf-accent)]"
                      />
                    </label>
                  ))}
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>Mask Shape</span>
                  <div className="grid grid-cols-3 gap-1">
                    {shapes.map((sh) => {
                      const active = cm.maskShape === sh.value;
                      return (
                        <button
                          key={sh.value}
                          type="button"
                          disabled={isLocked}
                          onClick={() => updateCropMask(selected, { maskShape: sh.value })}
                          className="rounded border px-1.5 py-1 text-[10px] font-medium cursor-pointer disabled:opacity-45"
                          style={{
                            borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                            backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                            color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                          }}
                        >
                          {sh.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Blend Modes */}
          <div className="flex flex-col gap-1.5">
            <span className="font-medium" style={{ color: 'var(--hzf-text-muted)' }}>
              Blend Look
            </span>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {BLEND_OPTIONS.map((opt) => {
                const active = currentBlend === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isLocked}
                    onClick={() => applyBlend(opt.value)}
                    className="rounded-[var(--hzf-radius-sm)] border px-2 py-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-45"
                    style={{
                      borderColor: active ? 'var(--hzf-accent)' : 'var(--hzf-border)',
                      backgroundColor: active ? 'var(--hzf-accent)' : 'var(--hzf-bg)',
                      color: active ? 'var(--hzf-accent-ink, #FFFFFF)' : 'var(--hzf-text)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
    </div>
  );
}

export default InspectorPanel;
