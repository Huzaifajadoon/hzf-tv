import { create } from 'zustand';

interface PlaybackState {
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  fps: number;
  playbackRate: number;
  setTime: (time: number) => void;
  setDuration: (duration: number) => void;
  togglePlay: () => void;
  setPlaying: (playing: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  stepFrame: (deltaFrames: number) => void;
}

/**
 * SEPARATE HIGH-FREQUENCY STORE (Module 0 Split-Brain)
 * Intentionally NOT persisted and kept out of timelineStore / uiStore
 * so 30/60 fps playhead updates never re-render the entire editor shell.
 */
export const usePlaybackStore = create<PlaybackState>()((set, get) => ({
  currentTime: 0,
  duration: 15,
  isPlaying: false,
  fps: 30,
  playbackRate: 1,
  setTime: (time) => {
    const dur = get().duration;
    const clamped = Math.max(0, Math.min(dur, time));
    set({ currentTime: clamped });
  },
  setDuration: (duration) => set({ duration: Math.max(1, duration) }),
  togglePlay: () => set((s) => ({ isPlaying: !s.isPlaying })),
  setPlaying: (playing) => set({ isPlaying: playing }),
  setPlaybackRate: (rate) => set({ playbackRate: Math.max(0.25, Math.min(4, rate)) }),
  stepFrame: (deltaFrames) => {
    const { currentTime, fps, duration } = get();
    const next = currentTime + deltaFrames / fps;
    set({ currentTime: Math.max(0, Math.min(duration, next)) });
  },
}));
