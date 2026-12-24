import { Captions, Wand2 } from 'lucide-react';
import { useTimelineStore } from '../../stores/timelineStore';

export function TranscriptPanel() {
  const subtitleText = useTimelineStore((s) => s.layerPreview.subtitleText);
  const updateLayerPreview = useTimelineStore((s) => s.updateLayerPreview);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3 text-xs">
      <div className="flex items-center gap-2">
        <Captions className="h-4 w-4" style={{ color: 'var(--hzf-accent)' }} />
        <div>
          <h3 className="font-semibold">AI Subtitles & Transcript</h3>
          <p className="text-[11px]" style={{ color: 'var(--hzf-text-muted)' }}>
            Step 5 (Module 5) adds Whisper via Transformers.js v4 (Urdu / Hindi / English).
          </p>
        </div>
      </div>

      <label className="space-y-1">
        <span style={{ color: 'var(--hzf-text-muted)' }}>Live Caption Line (updates monitor instantly)</span>
        <textarea
          rows={3}
          value={subtitleText}
          onChange={(e) => updateLayerPreview({ subtitleText: e.target.value }, 'Edited subtitle text')}
          className="w-full resize-none rounded-[var(--hzf-radius-sm)] border p-2 outline-none"
          style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)', color: 'var(--hzf-text)' }}
        />
      </label>

      <div className="space-y-1.5">
        <div className="font-semibold">Planned Free Local AI Slots</div>
        {[
          'Auto-Subtitles (Whisper Tiny ~28 MB to Large v3 Turbo)',
          'Dual-Language Captions + .SRT / .VTT Export',
          'Remove Filler Words & Cut Silence',
          'Audio Stem Separation (demucs-web)',
          'AI Voiceover (KittenTTS / Kokoro)',
        ].map((item) => (
          <div
            key={item}
            className="flex items-center gap-2 rounded-[var(--hzf-radius-sm)] border px-2.5 py-1.5 text-[11px]"
            style={{ borderColor: 'var(--hzf-border)', backgroundColor: 'var(--hzf-bg)', color: 'var(--hzf-text-muted)' }}
          >
            <Wand2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--hzf-accent)' }} />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
