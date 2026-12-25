                    <input type="range" min={24} max={260} value={sh.size} onChange={(e) => updateShape(sh.id, { size: Number(e.target.value) })} />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span style={{ color: 'var(--hzf-text-muted)' }}>Opacity {sh.opacity}%</span>
                    <input type="range" min={10} max={100} value={sh.opacity} onChange={(e) => updateShape(sh.id, { opacity: Number(e.target.value) })} />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </AccordionSection>
      );
    }

    if (key === 'voice' && selected === 'voice') {
      const audioTrack = tracks.find((t) => t.id === 'trk-audio');
      return (
        <AccordionSection
          key="voice"
          title="Voice & Audio Mixer"
          Icon={Music}
          open={openSec.voice}
          onToggle={() => toggleSec('voice')}
          onMoveUp={upFn}
          onMoveDown={downFn}
          onReset={() => { setSepModelId('quick-eq'); setSepStem('Original'); setSepStatus(''); setSepProgress(0); setSepResults([]); resetAudio(); }}
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 p-2">
              <span className="truncate text-[11px] font-medium">
                {activeAudio ? activeAudio.name : 'No audio imported'}
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                {audioTrack && (
                  <button
                    type="button"
                    onClick={() => toggleTrackFlag(audioTrack.id, 'muted')}
                    className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center ${audioTrack.muted ? 'bg-red-500/80 text-white' : 'hzf-glass-pill'}`}
                  >
                    {audioTrack.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => audioFileRef.current?.click()}
                  className="hzf-glass-pill-active inline-flex h-7 cursor-pointer items-center gap-1 px-2.5 text-[10px] font-semibold"
                >
                  <Upload className="h-3 w-3" /> Import
                </button>
              </div>
            </div>

            <KeyframeControl
              target="audio"
              prop="volume"
              label="Volume"
              value={audioMix.volume}
              min={0}
              max={150}
              unit="%"
              defaultValue={100}
              onBaseChange={(val) => setAudio({ volume: val })}
            />

            {/* Voice Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              {AUDIO_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyAudioPreset(p.id)}
                  className={`cursor-pointer py-1.5 text-[10px] font-semibold ${audioMix.presetId === p.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[10px]">
              <label className="flex flex-col gap-1">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Clarity</span><span className="font-semibold tabular-nums">{audioMix.clarity}%</span></div>
                <input type="range" min={0} max={100} value={audioMix.clarity} onChange={(e) => setAudio({ clarity: Number(e.target.value) })} />
              </label>
              <label className="flex flex-col gap-1">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Bass</span><span className="font-semibold tabular-nums">{audioMix.bass} dB</span></div>
                <input type="range" min={-12} max={12} value={audioMix.bass} onChange={(e) => setAudio({ bass: Number(e.target.value) })} />
              </label>
              <label className="flex flex-col gap-1">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Treble</span><span className="font-semibold tabular-nums">{audioMix.treble} dB</span></div>
                <input type="range" min={-12} max={12} value={audioMix.treble} onChange={(e) => setAudio({ treble: Number(e.target.value) })} />
              </label>
              <label className="flex flex-col gap-1">
                <div className="flex justify-between"><span style={{ color: 'var(--hzf-text-muted)' }}>Fade In</span><span className="font-semibold tabular-nums">{audioMix.fadeInSec.toFixed(1)}s</span></div>
                <input type="range" min={0} max={5} step={0.1} value={audioMix.fadeInSec} onChange={(e) => setAudio({ fadeInSec: Number(e.target.value) })} />
              </label>
            </div>

            {/* AI Audio Separation */}
            <div className="hzf-glass-card flex flex-col gap-2 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold">AI Audio Separation</span>
                <span className="hzf-glass-pill px-2 py-0.5 text-[9px] font-semibold" style={{ color: 'var(--hzf-accent)' }}>
                  Free · In-Browser
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {AUDIO_SEPARATION_MODELS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => { setSepModelId(m.id); setSepStem(m.stems[0]); setSepStatus(''); setSepProgress(0); }}
                    className={`flex cursor-pointer flex-col items-start gap-0.5 px-2.5 py-1.5 text-left ${sepModelId === m.id ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                  >
                    <span className="text-[10px] font-bold">{m.label}</span>
                    <span className="text-[8.5px] opacity-80">{m.size}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                {activeSepModel.stems.map((stem) => (
                  <button
                    key={stem}
                    type="button"
                    onClick={() => setSepStem(stem)}
                    className={`cursor-pointer px-2 py-1 text-[9.5px] font-semibold ${sepStem === stem ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                  >
                    {stem}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={sepBusy}
                onClick={() => { void handleRunAudioSeparation(); }}
                className="hzf-glass-pill-active inline-flex w-full cursor-pointer items-center justify-center gap-1.5 py-2 text-[10.5px] font-bold disabled:opacity-55"
              >
                <Cpu className="h-3.5 w-3.5" />
                {sepBusy ? `Separating… ${sepProgress}%` : `Apply ${sepStem} (${activeSepModel.label})`}
              </button>
              {sepResults.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  {sepResults.map((stem) => (
                    <div key={stem.name} className="rounded-xl border border-white/10 bg-white/5 p-2">
                      <div className="mb-1 flex items-center justify-between text-[9.5px] font-semibold">
                        <span>{stem.name}</span>
                        <a
                          href={stem.url}
                          download={`${(activeAudio?.name || 'audio').replace(/\.[^.]+$/, '')}-${stem.name.toLowerCase()}.wav`}
                          className="hzf-glass-pill inline-flex items-center gap-1 px-2 py-0.5 text-[9px]"
                        >
                          <Download className="h-2.5 w-2.5" /> WAV
                        </a>
                      </div>
                      <audio controls src={stem.url} className="h-7 w-full" />
                    </div>
                  ))}
                </div>
              )}
              {sepStatus && (
                <p className="rounded-lg border border-[#0A84FF]/35 bg-[#0A84FF]/10 px-2 py-1 text-[9px]">
                  {sepStatus}
                </p>
              )}
            </div>
          </div>
        </AccordionSection>
      );
    }

    return null;
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden text-xs">
      <input
        ref={audioFileRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleImportAudioFile(f);
          e.target.value = '';
        }}
      />

      {/* Layer Switcher Tabs */}
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/10 px-2.5 py-2">
        {LAYER_TABS.map((tab) => {
          const active = selected === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelected(tab.key)}
              className={`shrink-0 cursor-pointer px-3 py-1.5 text-[11px] font-semibold ${active ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
              style={{ color: active ? '#FFFFFF' : 'var(--hzf-text-muted)' }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Active Layer Name + Frame Readout + Dropdown Picker at Playhead */}
      <div className="flex shrink-0 flex-col gap-1.5 border-b border-white/10 px-2.5 py-2">
        <div className="flex items-center gap-1.5">
          {renderLayerDropdown()}
          <span
            className="shrink-0 rounded-full border border-white/15 bg-black/30 px-2 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums"
            style={{ color: '#FFD60A' }}
          >
            F{currentFrame} · {currentTime.toFixed(2)}s
          </span>
        </div>

        {/* Hide / Lock / Layer Z-Order Up/Down Bar */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {track && (
              <>
                <button
                  type="button"
                  onClick={() => toggleTrackFlag(track.id, 'hidden')}
                  className={`inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold ${isHidden ? 'bg-amber-500/80 text-white' : 'hzf-glass-pill'}`}
                >
                  {isHidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  {isHidden ? 'Show' : 'Hide'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleTrackFlag(track.id, 'locked')}
                  className={`inline-flex cursor-pointer items-center gap-1 px-2 py-1 text-[10px] font-semibold ${isLocked ? 'hzf-glass-pill-active' : 'hzf-glass-pill'}`}
                >
                  {isLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                  {isLocked ? 'Locked' : 'Lock'}
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[9px]" style={{ color: 'var(--hzf-text-muted)' }}>Order:</span>
            <button
              type="button"
              disabled={zIdx <= 0}
              onClick={() => moveTrackOrder(zOrderKey, -1)}
              title="Move layer forward (above)"
              className="hzf-glass-pill inline-flex h-6 w-6 cursor-pointer items-center justify-center disabled:opacity-30"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={zIdx === -1 || zIdx >= trackOrder.length - 1}
              onClick={() => moveTrackOrder(zOrderKey, 1)}
              title="Move layer backward (behind)"
              className="hzf-glass-pill inline-flex h-6 w-6 cursor-pointer items-center justify-center disabled:opacity-30"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setOpenSec({
                  transform: false,
                  crop: false,
                  blend: false,
                  color: false,
                  text: false,
                  shapes: false,
                  voice: false,
                });
              }}
              title="Collapse all sections"
              className="hzf-glass-pill inline-flex h-6 cursor-pointer items-center px-1.5 text-[9px] font-semibold"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable, Reorderable Accordion Sections */}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-2.5 pb-6">
        {sectionOrder.map((key, idx) => renderSection(key, idx))}
      </div>
    </div>
  );
}

export default InspectorPanel;
