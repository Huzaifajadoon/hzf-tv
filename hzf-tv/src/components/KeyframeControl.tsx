import { Diamond, RotateCcw, Trash2 } from 'lucide-react';
import {
  applyEasing,
  type EasingType,
  type KeyframeProp,
  type KeyframeTarget,
  useKeyframeStore,
} from '../stores/keyframeStore';
import { usePlaybackStore } from '../stores/playbackStore';

const EASING_OPTIONS: { id: EasingType; label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'easeIn', label: 'Ease In' },
  { id: 'easeOut', label: 'Ease Out' },
  { id: 'easeInOut', label: 'Smooth' },
  { id: 'spring', label: 'Spring' },
];

function buildEasingPath(easing: EasingType): string {
  const pts: string[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const v = applyEasing(t, easing);
    const x = 6 + t * 88;
    const y = 38 - v * 28;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

interface KeyframeControlProps {
  target: KeyframeTarget;
  prop: KeyframeProp;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  defaultValue: number;
  onBaseChange: (val: number) => void;
  disabled?: boolean;
}

export function KeyframeControl({
  target,
  prop,
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  defaultValue,
  onBaseChange,
  disabled = false,
}: KeyframeControlProps) {
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const setTime = usePlaybackStore((s) => s.setTime);

  const allKeyframes = useKeyframeStore((s) => s.keyframes);
  const addKeyframe = useKeyframeStore((s) => s.addKeyframe);
  const removeKeyframeAt = useKeyframeStore((s) => s.removeKeyframeAt);
  const clearPropertyKeyframes = useKeyframeStore((s) => s.clearPropertyKeyframes);
  const setSegmentEasing = useKeyframeStore((s) => s.setSegmentEasing);

  const propKfs = allKeyframes
    .filter((k) => k.target === target && k.prop === prop)
    .sort((a, b) => a.time - b.time);

  const hasKfAtNow = propKfs.some((k) => Math.abs(k.time - currentTime) < 0.08);
  const activeEasing: EasingType =
    propKfs.length >= 2 ? propKfs[propKfs.length - 1].easing : propKfs[0]?.easing ?? 'easeInOut';

  const safeDur = Math.max(0.5, duration);
  const playPct = Math.max(0, Math.min(100, (currentTime / safeDur) * 100));

  let graphDot: { x: number; y: number } | null = null;
  if (propKfs.length >= 2) {
    const start = propKfs[0].time;
    const end = propKfs[propKfs.length - 1].time;
    if (end > start) {
      const tNorm = Math.max(0, Math.min(1, (currentTime - start) / (end - start)));
      const yVal = applyEasing(tNorm, activeEasing);
      graphDot = { x: 6 + tNorm * 88, y: 38 - yVal * 28 };
    }
  }

  const handleSliderChange = (nextVal: number) => {
    if (disabled) return;
    if (propKfs.length > 0) {
      addKeyframe(target, prop, currentTime, nextVal, activeEasing);
    } else {
      onBaseChange(nextVal);
    }
  };

  const handleToggleKeyframe = () => {
    if (disabled) return;
    if (hasKfAtNow) {
      removeKeyframeAt(target, prop, currentTime);
    } else {
      addKeyframe(target, prop, currentTime, value, activeEasing);
    }
  };

  const handleReset = () => {
    if (disabled) return;
    clearPropertyKeyframes(target, prop);
    onBaseChange(defaultValue);
  };

  const safeValue = Number.isFinite(value) ? value : defaultValue;
  const displayValue = Number.isInteger(step) ? Math.round(safeValue) : safeValue.toFixed(1);

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-2">
      <div className="flex items-center justify-between gap-1.5 text-[10px]">
        <span className="truncate font-medium" style={{ color: 'var(--hzf-text-muted)' }}>
          {label}
          {propKfs.length > 0 && (
            <span className="ml-1.5 rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[8.5px] font-bold text-amber-300">
              {propKfs.length} KF
            </span>
          )}
        </span>

        <div className="flex shrink-0 items-center gap-1">
          <span className="min-w-[34px] text-right font-mono font-semibold tabular-nums">
            {displayValue}
            {unit}
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={handleToggleKeyframe}
            title={hasKfAtNow ? 'Remove keyframe at playhead' : 'Add keyframe at playhead'}
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border transition-colors disabled:opacity-40"
            style={{
              borderColor: hasKfAtNow ? '#FFD60A' : 'rgba(255,255,255,0.2)',
              backgroundColor: hasKfAtNow ? '#FFD60A' : 'transparent',
              color: hasKfAtNow ? '#0A0A0D' : propKfs.length > 0 ? '#FFD60A' : 'var(--hzf-text-muted)',
            }}
          >
            <Diamond className="h-2.5 w-2.5" fill={hasKfAtNow ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={handleReset}
            title={`Reset ${label} to default`}
            className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-white/15 opacity-70 hover:opacity-100 disabled:opacity-30"
          >
            <RotateCcw className="h-2.5 w-2.5" />
          </button>
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={safeValue}
        aria-label={label}
        disabled={disabled}
        onChange={(e) => handleSliderChange(Number(e.target.value))}
        className="w-full"
      />

      {propKfs.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-0.5">
          <div className="relative h-5 w-full overflow-hidden rounded-full bg-black/35 px-1">
            {propKfs.length >= 2 && (
              <div
                className="pointer-events-none absolute top-1/2 h-1 -translate-y-1/2 rounded-full"
                style={{
                  left: `${(propKfs[0].time / safeDur) * 100}%`,
                  width: `${Math.max(1, ((propKfs[propKfs.length - 1].time - propKfs[0].time) / safeDur) * 100)}%`,
                  background: 'linear-gradient(90deg, rgba(255,214,10,0.45), rgba(10,132,255,0.65))',
                }}
              />
            )}

            <div
              className="pointer-events-none absolute top-0 bottom-0 w-[1.5px]"
              style={{ left: `${playPct}%`, backgroundColor: 'rgba(255,255,255,0.55)' }}
            />

            {propKfs.map((kf) => {
              const leftPct = Math.max(3, Math.min(97, (kf.time / safeDur) * 100));
              const isNear = Math.abs(kf.time - currentTime) < 0.08;
              return (
                <button
                  key={kf.id}
                  type="button"
                  onClick={() => setTime(kf.time)}
                  title={`Jump to ${kf.time.toFixed(2)}s (${kf.value}${unit})`}
                  className="absolute top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 cursor-pointer border"
                  style={{
                    left: `${leftPct}%`,
                    backgroundColor: isNear ? '#FFFFFF' : '#FFD60A',
                    borderColor: isNear ? '#0A84FF' : '#000000',
                  }}
                />
              );
            })}
          </div>

          {propKfs.length >= 2 && (
            <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/25 p-2">
              <svg width="100" height="46" viewBox="0 0 100 46" className="shrink-0 overflow-visible">
                <line x1="6" y1="38" x2="94" y2="38" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
                <line x1="6" y1="10" x2="6" y2="38" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
                <path
                  d={buildEasingPath(activeEasing)}
                  fill="none"
                  stroke="#0A84FF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                {graphDot && (
                  <circle cx={graphDot.x} cy={graphDot.y} r="3.5" fill="#FFD60A" stroke="#000" strokeWidth="1" />
                )}
              </svg>

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-center justify-between text-[9px]" style={{ color: 'var(--hzf-text-muted)' }}>
                  <span>Curve: <strong className="text-white">{EASING_OPTIONS.find((e) => e.id === activeEasing)?.label}</strong></span>
                  <button
                    type="button"
                    onClick={() => clearPropertyKeyframes(target, prop)}
                    className="inline-flex cursor-pointer items-center gap-0.5 text-red-400 hover:text-red-300"
                    title="Clear all keyframes for this control"
                  >
                    <Trash2 className="h-2.5 w-2.5" /> Clear
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {EASING_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSegmentEasing(target, prop, opt.id)}
                      className={`cursor-pointer px-1.5 py-0.5 text-[8.5px] font-semibold ${activeEasing === opt.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
