import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MediaAssetStub } from '../types/studio';

export interface MediaItem extends MediaAssetStub {
  isLocal?: boolean;
  objectUrl?: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  waveform?: number[];
}

interface ProjectState {
  projectName: string;
  assets: MediaItem[];
  activeVideoId: string | null;
  activeImageId: string | null;
  activeAudioId: string | null;
  setProjectName: (name: string) => void;
  addAssetStub: (asset: MediaAssetStub) => void;
  addMediaItem: (item: MediaItem) => void;
  replaceAssetWithMedia: (oldId: string, item: MediaItem) => void;
  removeAssetStub: (id: string) => void;
  setActiveMedia: (type: 'video' | 'image' | 'audio', id: string | null) => void;
  clearPlaceholders: () => void;
}

function revokeAssetUrls(item?: MediaItem) {
  if (!item) return;
  if (item.objectUrl && item.objectUrl.startsWith('blob:')) {
    URL.revokeObjectURL(item.objectUrl);
  }
  if (item.thumbnailUrl && item.thumbnailUrl.startsWith('blob:')) {
    URL.revokeObjectURL(item.thumbnailUrl);
  }
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      projectName: 'Untitled HZF Project',
      assets: [
        {
          id: 'sample-1',
          name: 'Blank Canvas (16:9 / 9:16)',
          type: 'video',
          durationSec: 15,
          sizeLabel: 'Demo background stage',
          addedAt: Date.now(),
        },
      ],
      activeVideoId: null,
      activeImageId: null,
      activeAudioId: null,

      setProjectName: (projectName) => set({ projectName }),

      addAssetStub: (asset) => set((s) => ({ assets: [asset, ...s.assets] })),

      addMediaItem: (item) =>
        set((s) => ({
          assets: [item, ...s.assets],
          activeVideoId: item.type === 'video' ? item.id : s.activeVideoId,
          activeImageId: item.type === 'image' ? item.id : s.activeImageId,
          activeAudioId: item.type === 'audio' ? item.id : s.activeAudioId,
        })),

      replaceAssetWithMedia: (oldId, item) => {
        const old = get().assets.find((a) => a.id === oldId);
        revokeAssetUrls(old);
        set((s) => ({
          assets: s.assets.map((a) => (a.id === oldId ? item : a)),
          activeVideoId: item.type === 'video' ? item.id : s.activeVideoId === oldId ? null : s.activeVideoId,
          activeImageId: item.type === 'image' ? item.id : s.activeImageId === oldId ? null : s.activeImageId,
          activeAudioId: item.type === 'audio' ? item.id : s.activeAudioId === oldId ? null : s.activeAudioId,
        }));
      },

      removeAssetStub: (id) => {
        const target = get().assets.find((a) => a.id === id);
        revokeAssetUrls(target);
        set((s) => ({
          assets: s.assets.filter((a) => a.id !== id),
          activeVideoId: s.activeVideoId === id ? null : s.activeVideoId,
          activeImageId: s.activeImageId === id ? null : s.activeImageId,
          activeAudioId: s.activeAudioId === id ? null : s.activeAudioId,
        }));
      },

      setActiveMedia: (type, id) => {
        if (type === 'video') set({ activeVideoId: id });
        else if (type === 'image') set({ activeImageId: id });
        else set({ activeAudioId: id });
      },

      clearPlaceholders: () =>
        set((s) => ({
          assets: s.assets.filter((a) => a.isLocal || a.id === 'sample-1'),
        })),
    }),
    {
      name: 'hzf-tv-project-v1',
      partialize: (state) => ({
        projectName: state.projectName,
        assets: state.assets
          .filter((a) => !a.isLocal)
          .map((a) => ({
            id: a.id,
            name: a.name,
            type: a.type,
            durationSec: a.durationSec,
            sizeLabel: a.sizeLabel,
            addedAt: a.addedAt,
          })),
      }),
    }
  )
);
