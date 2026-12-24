import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MediaAssetStub } from '../types/studio';

interface ProjectState {
  projectName: string;
  assets: MediaAssetStub[];
  setProjectName: (name: string) => void;
  addAssetStub: (asset: MediaAssetStub) => void;
  removeAssetStub: (id: string) => void;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set) => ({
      projectName: 'Untitled HZF Project',
      assets: [
        {
          id: 'sample-1',
          name: 'Blank Canvas (16:9 / 9:16)',
          type: 'video',
          durationSec: 15,
          sizeLabel: 'Ready for Module 2',
          addedAt: Date.now(),
        },
      ],
      setProjectName: (projectName) => set({ projectName }),
      addAssetStub: (asset) => set((s) => ({ assets: [asset, ...s.assets] })),
      removeAssetStub: (id) => set((s) => ({ assets: s.assets.filter((a) => a.id !== id) })),
    }),
    {
      name: 'hzf-tv-project-v1',
    }
  )
);
