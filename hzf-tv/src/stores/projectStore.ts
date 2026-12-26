import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MediaAssetStub } from '../types/studio';
import { usePlaybackStore } from './playbackStore';

export interface MediaItem extends MediaAssetStub {
  isLocal?: boolean;
  savedOnDevice?: boolean;
  objectUrl?: string;
  thumbnailUrl?: string;
  filmstrip?: string[];
  width?: number;
  height?: number;
  waveform?: number[];
}

const DB_NAME = 'hzf-tv-media-db';
const DB_VERSION = 1;
const STORE_NAME = 'media';

interface StoredMediaRecord {
  id: string;
  blob: Blob;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Device storage is not available in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Could not open device storage.'));
  });
}

async function saveMediaBlob(id: string, blob: Blob): Promise<void> {
  const db = await openMediaDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ id, blob } as StoredMediaRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Could not save file.'));
    });
  } finally {
    db.close();
  }
}

async function deleteMediaBlob(id: string): Promise<void> {
  try {
    const db = await openMediaDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Could not delete file.'));
      });
    } finally {
      db.close();
    }
  } catch {
    // Ignore storage cleanup errors
  }
}

async function loadAllMediaBlobs() {
  const db = await openMediaDb();
  try {
              return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const map = new Map<string, Blob>();
        const rows = (req.result ?? []) as StoredMediaRecord[];
        for (const row of rows) {
          if (row && row.id && row.blob) map.set(row.id, row.blob);
        }
        resolve(map);
      };
      req.onerror = () => reject(req.error ?? new Error('Could not read saved files.'));
    });
  } finally {
    db.close();
  }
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

let hydratePromise: Promise<void> | null = null;

interface ProjectState {
  projectName: string;
  assets: MediaItem[];
  activeVideoId: string | null;
  activeImageId: string | null;
  activeAudioId: string | null;
  storageStatus: 'idle' | 'loading' | 'ready' | 'error';
  storageError: string | null;
  setProjectName: (name: string) => void;
  addAssetStub: (asset: MediaAssetStub) => void;
  addMediaItem: (item: MediaItem, blob?: Blob) => void;
  replaceAssetWithMedia: (oldId: string, item: MediaItem, blob?: Blob) => void;
  removeAssetStub: (id: string) => void;
  setActiveMedia: (type: 'video' | 'image' | 'audio', id: string | null) => void;
  clearPlaceholders: () => void;
  hydrateLocalMedia: () => Promise<void>;
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      projectName: 'Untitled Jadoon Project',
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
      storageStatus: 'idle',
      storageError: null,

      setProjectName: (projectName) => set({ projectName }),

      addAssetStub: (asset) => set((s) => ({ assets: [asset, ...s.assets] })),

      addMediaItem: (item, blob) => {
        set((s) => ({
          assets: [item, ...s.assets],
          activeVideoId: item.type === 'video' ? item.id : s.activeVideoId,
          activeImageId: item.type === 'image' ? item.id : s.activeImageId,
          activeAudioId: item.type === 'audio' ? item.id : s.activeAudioId,
          storageError: null,
        }));

        if (blob) {
          void saveMediaBlob(item.id, blob)
            .then(() => {
              set((s) => ({
                assets: s.assets.map((a) =>
                  a.id === item.id ? { ...a, savedOnDevice: true } : a
                ),
              }));
            })
            .catch(() => {
              set({
                storageError: 'Loaded for now, but phone storage is full or private tab blocked saving.',
              });
            });
        }
      },

      replaceAssetWithMedia: (oldId, item, blob) => {
        const old = get().assets.find((a) => a.id === oldId);
        revokeAssetUrls(old);
        void deleteMediaBlob(oldId);

        set((s) => ({
          assets: s.assets.map((a) => (a.id === oldId ? item : a)),
          activeVideoId:
            item.type === 'video' ? item.id : s.activeVideoId === oldId ? null : s.activeVideoId,
          activeImageId:
            item.type === 'image' ? item.id : s.activeImageId === oldId ? null : s.activeImageId,
          activeAudioId:
            item.type === 'audio' ? item.id : s.activeAudioId === oldId ? null : s.activeAudioId,
          storageError: null,
        }));

        if (blob) {
          void saveMediaBlob(item.id, blob)
            .then(() => {
              set((s) => ({
                assets: s.assets.map((a) =>
                  a.id === item.id ? { ...a, savedOnDevice: true } : a
                ),
              }));
            })
            .catch(() => {
              set({
                storageError: 'Loaded for now, but phone storage is full or private tab blocked saving.',
              });
            });
        }
      },

      removeAssetStub: (id) => {
        const target = get().assets.find((a) => a.id === id);
        revokeAssetUrls(target);
        void deleteMediaBlob(id);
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

      hydrateLocalMedia: () => {
        if (hydratePromise) return hydratePromise;
        set({ storageStatus: 'loading' });

        hydratePromise = (async () => {
          try {
            const blobs: any = await loadAllMediaBlobs();
            const current = get();
            const nextAssets: MediaItem[] = [];

            for (const asset of current.assets) {
              if (!asset.isLocal) {
                nextAssets.push(asset);
                continue;
              }
              if (asset.objectUrl) {
                nextAssets.push(asset);
                continue;
              }
              const blob = blobs.get(asset.id);
              if (!blob) continue;

              const objectUrl = URL.createObjectURL(blob);
              nextAssets.push({
                ...asset,
                savedOnDevice: true,
                objectUrl,
                thumbnailUrl:
                  asset.type === 'image' ? objectUrl : asset.thumbnailUrl,
              });
            }

            const hasLive = (id: string | null) =>
              Boolean(id && nextAssets.some((a) => a.id === id && a.objectUrl));

            const nextVideoId = hasLive(current.activeVideoId) ? current.activeVideoId : null;
            const nextImageId = hasLive(current.activeImageId) ? current.activeImageId : null;
            const nextAudioId = hasLive(current.activeAudioId) ? current.activeAudioId : null;

            set({
              assets: nextAssets,
              activeVideoId: nextVideoId,
              activeImageId: nextImageId,
              activeAudioId: nextAudioId,
              storageStatus: 'ready',
            });

            const activeVid = nextAssets.find((a) => a.id === nextVideoId);
            const activeAud = nextAssets.find((a) => a.id === nextAudioId);
            const playback = usePlaybackStore.getState();
            if (activeVid?.durationSec && activeVid.durationSec > 0) {
              playback.setDuration(Math.max(1, activeVid.durationSec));
            } else if (activeAud?.durationSec && activeAud.durationSec > 0) {
              playback.setDuration(Math.max(1, activeAud.durationSec));
            }
          } catch {
            set({ storageStatus: 'error' });
          }
        })();

        return hydratePromise;
      },
    }),
    {
      name: 'hzf-tv-project-v1',
      partialize: (state) => ({
        projectName: state.projectName,
        activeVideoId: state.activeVideoId,
        activeImageId: state.activeImageId,
        activeAudioId: state.activeAudioId,
        assets: state.assets.map((a) => ({
          id: a.id,
          name: a.name,
          type: a.type,
          durationSec: a.durationSec,
          sizeLabel: a.sizeLabel,
          addedAt: a.addedAt,
          isLocal: a.isLocal,
          savedOnDevice: a.savedOnDevice,
          width: a.width,
          height: a.height,
          waveform: a.waveform,
          filmstrip: a.filmstrip?.slice(0, 8),
          thumbnailUrl:
            a.thumbnailUrl && a.thumbnailUrl.startsWith('data:image/') && a.thumbnailUrl.length < 90000
              ? a.thumbnailUrl
              : undefined,
        })),
      }),
      onRehydrateStorage: () => () => {
        window.setTimeout(() => {
          void useProjectStore.getState().hydrateLocalMedia();
        }, 0);
      },
    }
  )
);
