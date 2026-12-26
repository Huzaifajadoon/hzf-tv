import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { MediaAssetStub } from '../types/studio';
import { useMediaEffectsStore } from './mediaEffectsStore';
import { usePlaybackStore } from './playbackStore';
import { useTimelineStore } from './timelineStore';
import { useLayerTransformStore } from './transformStore';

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
  thumbnailUrl?: string;
  filmstrip?: string[];
  waveform?: number[];
}

const safeLocalStorage = createJSONStorage(() => ({
  getItem: (name: string): string | null => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name: string, value: string): void => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Never crash or wipe app state if browser localStorage quota is hit.
    }
  },
  removeItem: (name: string): void => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Ignore cleanup errors.
    }
  },
}));

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Device storage is not available in this browser.'));
      return;
    }
    const req = indexedDB['open'](DB_NAME, DB_VERSION);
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

async function saveMediaRecord(item: MediaItem, blob: Blob): Promise<void> {
  const db = await openMediaDb();
  const dataImagePrefix = 'data:' + 'image/';
  try {
    const record: StoredMediaRecord = {
      id: item['id'],
      blob,
      thumbnailUrl:
        item.thumbnailUrl && item.thumbnailUrl.startsWith(dataImagePrefix)
          ? item.thumbnailUrl
          : undefined,
      filmstrip:
        item.filmstrip && item.filmstrip.length > 0
          ? item.filmstrip.slice(0, 12)
          : undefined,
      waveform:
        item.waveform && item.waveform.length > 0
          ? item.waveform
          : undefined,
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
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

async function loadAllMediaRecords(): Promise<StoredMediaRecord[]> {
  const db = await openMediaDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result ?? []) as StoredMediaRecord[];
        resolve(rows.filter((row) => Boolean(row && row['id'] && row.blob)));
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
          addedAt: Date['now'](),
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
        // Always start every newly imported file at clean default settings
        if (item.type === 'video') {
          useLayerTransformStore.getState().resetLayer('video');
          useTimelineStore.getState().resetCropMask('video');
          useTimelineStore.getState().setVideoFit('contain');
          useMediaEffectsStore.getState().resetColor();
          useMediaEffectsStore.getState().resetTransition();
        } else if (item.type === 'image') {
          useLayerTransformStore.getState().resetLayer('image');
          useTimelineStore.getState().resetCropMask('image');
        } else if (item.type === 'audio') {
          useMediaEffectsStore.getState().resetAudio();
        }

        set((s) => ({
          assets: [item, ...s.assets],
          activeVideoId: item.type === 'video' ? item['id'] : s.activeVideoId,
          activeImageId: item.type === 'image' ? item['id'] : s.activeImageId,
          activeAudioId: item.type === 'audio' ? item['id'] : s.activeAudioId,
          storageError: null,
        }));

        if (blob) {
          void saveMediaRecord(item, blob)
            .then(() => {
              set((s) => ({
                assets: s.assets['map']((a) =>
                  a['id'] === item['id'] ? { ...a, savedOnDevice: true } : a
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
        const old = get().assets.find((a) => a['id'] === oldId);
        revokeAssetUrls(old);
        void deleteMediaBlob(oldId);

        set((s) => ({
          assets: s.assets['map']((a) => (a['id'] === oldId ? item : a)),
          activeVideoId:
            item.type === 'video' ? item['id'] : s.activeVideoId === oldId ? null : s.activeVideoId,
          activeImageId:
            item.type === 'image' ? item['id'] : s.activeImageId === oldId ? null : s.activeImageId,
          activeAudioId:
            item.type === 'audio' ? item['id'] : s.activeAudioId === oldId ? null : s.activeAudioId,
          storageError: null,
        }));

        if (blob) {
          void saveMediaRecord(item, blob)
            .then(() => {
              set((s) => ({
                assets: s.assets['map']((a) =>
                  a['id'] === item['id'] ? { ...a, savedOnDevice: true } : a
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
        const target = get().assets.find((a) => a['id'] === id);
        revokeAssetUrls(target);
        void deleteMediaBlob(id);
        set((s) => ({
          assets: s.assets.filter((a) => a['id'] !== id),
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
          assets: s.assets.filter((a) => a.isLocal || a['id'] === 'sample-1'),
        })),

      hydrateLocalMedia: () => {
        if (hydratePromise) return hydratePromise;
        set({ storageStatus: 'loading' });

        hydratePromise = (async () => {
          try {
            const rows = await loadAllMediaRecords();
            const recordById: Record<string, StoredMediaRecord> = {};
            for (const row of rows) {
              recordById[row['id']] = row;
            }

            const current = get();
            const nextAssets: MediaItem[] = [];
            let missingCount = 0;

            for (const asset of current.assets) {
              if (!asset.isLocal) {
                nextAssets.push(asset);
                continue;
              }
              if (asset.objectUrl) {
                nextAssets.push(asset);
                continue;
              }
              const rec = recordById[asset['id']];
              if (!rec || !rec.blob) {
                missingCount++;
                nextAssets.push({ ...asset, savedOnDevice: false });
                continue;
              }

              const objectUrl = URL.createObjectURL(rec.blob);
              nextAssets.push({
                ...asset,
                savedOnDevice: true,
                objectUrl,
                filmstrip: rec.filmstrip ?? asset.filmstrip,
                waveform: rec.waveform ?? asset.waveform,
                thumbnailUrl:
                  asset.type === 'image'
                    ? objectUrl
                    : rec.thumbnailUrl ?? asset.thumbnailUrl,
              });
            }

            const hasLive = (id: string | null) =>
              Boolean(id && nextAssets.some((a) => a['id'] === id && a.objectUrl));
            const firstLive = (type: 'video' | 'image' | 'audio') =>
              nextAssets.find((a) => a.type === type && a.objectUrl)?.['id'] ?? null;

            const nextVideoId = hasLive(current.activeVideoId)
              ? current.activeVideoId
              : firstLive('video');
            const nextImageId = hasLive(current.activeImageId)
              ? current.activeImageId
              : firstLive('image');
            const nextAudioId = hasLive(current.activeAudioId)
              ? current.activeAudioId
              : firstLive('audio');

            set({
              assets: nextAssets,
              activeVideoId: nextVideoId,
              activeImageId: nextImageId,
              activeAudioId: nextAudioId,
              storageStatus: 'ready',
              storageError:
                missingCount > 0
                  ? `${missingCount} file(s) need re-import because browser storage cleared them.`
                  : null,
            });

            const activeVid = nextAssets.find((a) => a['id'] === nextVideoId);
            const activeAud = nextAssets.find((a) => a['id'] === nextAudioId);
            const playback = usePlaybackStore.getState();
            if (activeVid?.durationSec && activeVid.durationSec > 0) {
              playback.setDuration(Math.max(1, activeVid.durationSec));
            } else if (activeAud?.durationSec && activeAud.durationSec > 0) {
              playback.setDuration(Math.max(1, activeAud.durationSec));
            }
          } catch {
            set({
              storageStatus: 'error',
              storageError: 'Could not read saved media from device storage.',
            });
          } finally {
            hydratePromise = null;
          }
        })();

        return hydratePromise;
      },
    }),
    {
      name: 'hzf-tv-project-v1',
      storage: safeLocalStorage,
      partialize: (state) => ({
        projectName: state.projectName,
        activeVideoId: state.activeVideoId,
        activeImageId: state.activeImageId,
        activeAudioId: state.activeAudioId,
        assets: state.assets['map']((a) => ({
          id: a['id'],
          name: a['name'],
          type: a.type,
          durationSec: a.durationSec,
          sizeLabel: a.sizeLabel,
          addedAt: a.addedAt,
          isLocal: a.isLocal,
          savedOnDevice: a.savedOnDevice,
          width: a.width,
          height: a.height,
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
