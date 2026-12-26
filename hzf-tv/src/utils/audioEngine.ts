import type { AudioMixState } from '../stores/mediaEffectsStore';

export type EqMixParams = Pick<AudioMixState, 'volume' | 'bass' | 'treble' | 'clarity'>;

export interface EqChain {
  bass: BiquadFilterNode;
  clarity: BiquadFilterNode;
  treble: BiquadFilterNode;
  gain: GainNode;
  update: (mix: EqMixParams) => void;
}

export function buildEqChain(
  ctx: AudioContext,
  source: AudioNode,
  destination: AudioNode,
  mix: EqMixParams,
): EqChain {
  const bass = ctx.createBiquadFilter();
  bass.type = 'lowshelf';
  bass.frequency.value = 120;

  const clarity = ctx.createBiquadFilter();
  clarity.type = 'peaking';
  clarity.frequency.value = 3200;
  clarity.Q.value = 1.1;

  const treble = ctx.createBiquadFilter();
  treble.type = 'highshelf';
  treble.frequency.value = 8000;

  const gain = ctx.createGain();

  const update = (m: EqMixParams) => {
    bass.gain.value = Math.max(-12, Math.min(12, m.bass || 0));
    clarity.gain.value = (Math.max(0, Math.min(100, m.clarity || 0)) / 100) * 8;
    treble.gain.value = Math.max(-12, Math.min(12, m.treble || 0));
    gain.gain.value = Math.max(0, Math.min(1.5, (m.volume ?? 100) / 100));
  };

  update(mix);

  source.connect(bass);
  bass.connect(clarity);
  clarity.connect(treble);
  treble.connect(gain);
  gain.connect(destination);

  return { bass, clarity, treble, gain, update };
}
