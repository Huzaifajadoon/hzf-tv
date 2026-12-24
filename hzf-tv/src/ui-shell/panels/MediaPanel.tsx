import { Film, FolderPlus, Image, Music } from 'lucide-react';
import { useProjectStore } from '../../stores/projectStore';

export function MediaPanel() {
  const assets = useProjectStore((s) => s.assets);
  const addAssetStub = useProjectStore((s) => s.addAssetStub);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-xs">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Media Bin</h3>
          <p className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
            Step 2 (Module 2) connects Mediabunny upload & decoding here.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            addAssetStub({
              id: `stub-${Date.now()}`,
              name: `Clip_${assets.length + 1}.mp4`,
              type: 'video',
              durationSec: 12,
              sizeLabel: 'Placeholder',
              addedAt: Date.now(),
            })
          }
          className="inline-flex items-center gap-1 rounded-[var(--hzf-radius-sm)] border px-2 py-1 font-medium cursor-pointer"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-surface-alt)' }}
        >
          <FolderPlus className="h-3.5 w-3.5" /> Add Slot
        </button>
      </div>

      <div className="space-y-1.5">
        {assets.map((asset) => (
          <div
            key={asset.id}
            className="flex items-center justify-between rounded-[var(--hzf-radius-sm)] border p-2"
            style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)' }}
          >
            <div className="flex items-center gap-2 min-w-0">
              {asset.type === 'video' ? (
                <Film className="h-4 w-4 shrink-0" style={{ color: 'var(--hzf-accent)' }} />
              ) : asset.type === 'image' ? (
                <Image className="h-4 w-4 shrink-0" style={{ color: 'var(--hzf-accent-2)' }} />
              ) : (
                <Music className="h-4 w-4 shrink-0" style={{ color: '#F59E0B' }} />
              )}
              <div className="min-w-0">
                <div className="truncate font-medium">{asset.name}</div>
                <div className="text-[10px]" style={{ color: 'var(--hzf-text-muted)' }}>
                  {asset.sizeLabel}
                </div>
              </div>
            </div>
            {asset.durationSec && (
              <span className="text-[10px] tabular-nums" style={{ color: 'var(--hzf-text-muted)' }}>
                00:{String(asset.durationSec).padStart(2, '0')}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
