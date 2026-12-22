import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Music, SlidersHorizontal, Volume2, VolumeX, Check, Sparkles, X, Cloud, Monitor } from 'lucide-react';
import { MUSIC_TRACKS } from '../game/audio';
import type { GraphicsQuality, MusicTrackId, PersistentSave } from '../game/types';

interface AudioSettingsPopoverProps {
  open: boolean;
  onClose: () => void;
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
  onToggleMute: () => void;
  onUnlockAudio?: () => void;
  onPreviewSfx?: () => void;
  onOpenBackup?: () => void;
}

export function AudioSettingsPopover({
  open,
  onClose,
  save,
  onUpdateSave,
  onToggleMute,
  onUnlockAudio,
  onPreviewSfx,
  onOpenBackup,
}: AudioSettingsPopoverProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest('[data-audio-trigger="true"]')) return;
      onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [open, onClose]);

  const { muted, musicTrack, musicVolume, sfxVolume, graphicsQuality = 'high' } = save.settings;
  const musicPct = Math.round(musicVolume * 100);
  const sfxPct = Math.round(sfxVolume * 100);

  const handleGraphicsQuality = (quality: GraphicsQuality) => {
    onUpdateSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        graphicsQuality: quality,
      },
    }));
  };

  const handleSelectTrack = (id: MusicTrackId) => {
    onUnlockAudio?.();
    onUpdateSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        musicTrack: id,
        muted: id === 'off' ? prev.settings.muted : false,
      },
    }));
  };

  const handleMusicVolume = (val: number) => {
    onUnlockAudio?.();
    const clamped = Math.max(0, Math.min(1, val));
    onUpdateSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        musicVolume: clamped,
        muted: clamped > 0 ? false : prev.settings.muted,
      },
    }));
  };

  const handleSfxVolume = (val: number) => {
    onUnlockAudio?.();
    const clamped = Math.max(0, Math.min(1, val));
    onUpdateSave((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        sfxVolume: clamped,
      },
    }));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.16 }}
          className="absolute right-0 top-full mt-2.5 w-[320px] sm:w-[348px] z-50 lumanto-panel rounded-2xl p-4 shadow-[0_20px_50px_rgba(0,0,0,0.68)]"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#d9a043]/18">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#f0c46c]" />
              <h3 className="font-display text-base font-bold text-[#f6e8c8]">
                Settings
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                  muted
                    ? 'bg-[#7d2620]/45 border-[#f06e54]/55 text-[#ffc9be]'
                    : 'bg-[#1a3329] border-[#6ee39a]/35 text-[#8fd9ad]'
                }`}
              >
                {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                <span>{muted ? 'Muted' : 'Active'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close audio settings"
                className="p-1 rounded-md text-[#b5ab96] hover:text-[#f6e8c8] hover:bg-white/5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Volume Sliders */}
          <div className="py-3.5 space-y-3.5 border-b border-[#d9a043]/15">
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#e8d9b5]">
                  <Music className="w-3.5 h-3.5 text-[#f0c46c]" />
                  <span>Music Volume</span>
                </span>
                <span className="font-mono-nums text-[11px] text-[#f0c46c]">
                  {muted || musicTrack === 'off' ? '0%' : `${musicPct}%`}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={musicPct}
                onChange={(e) => handleMusicVolume(Number(e.target.value) / 100)}
                aria-label="Music Volume"
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#f0c46c] bg-[#0a1310]"
                style={{
                  background: `linear-gradient(90deg, #d9a043 0%, #f5cc78 ${musicPct}%, #0c1713 ${musicPct}%)`,
                }}
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#e8d9b5]">
                  <Volume2 className="w-3.5 h-3.5 text-[#8fd9ad]" />
                  <span>Sound Effects</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPreviewSfx?.()}
                    className="text-[10px] font-semibold text-[#7fe3ff] hover:text-[#b8f0ff] cursor-pointer inline-flex items-center gap-0.5"
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    <span>Test</span>
                  </button>
                  <span className="font-mono-nums text-[11px] text-[#8fd9ad]">
                    {muted ? '0%' : `${sfxPct}%`}
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={sfxPct}
                onChange={(e) => handleSfxVolume(Number(e.target.value) / 100)}
                aria-label="Sound Effects Volume"
                className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-[#6ee39a] bg-[#0a1310]"
                style={{
                  background: `linear-gradient(90deg, #3ea873 0%, #6ee39a ${sfxPct}%, #0c1713 ${sfxPct}%)`,
                }}
              />
            </div>
          </div>

          {/* Synthesized Track Selector */}
          <div className="pt-3.5">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-semibold text-[#e8d9b5]">Atmosphere Track</span>
              <span className="text-[10px] text-[#9ea69c]">Dungeon Synth</span>
            </div>

            <div className="space-y-1.5 max-h-[250px] overflow-y-auto lumanto-scroll pr-0.5">
              {MUSIC_TRACKS.map((track) => {
                const active = musicTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => handleSelectTrack(track.id)}
                    className={`w-full text-left rounded-xl px-3 py-2 border transition-colors flex items-center justify-between gap-2.5 cursor-pointer ${
                      active
                        ? 'bg-[#1d342a] border-[#f0c46c]/70'
                        : 'bg-[#0b1512]/75 border-white/8 hover:border-[#d9a043]/35 hover:bg-[#13221c]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{
                          background: active ? track.accent : 'rgba(255,255,255,0.16)',
                        }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f5ead4] truncate">
                          {track.name}
                        </div>
                        <div className="text-[10px] text-[#a7b0a6] truncate">{track.mood}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {track.bpm > 0 && (
                        <span className="text-[10px] font-mono-nums text-[#96a098]">
                          {track.bpm} BPM
                        </span>
                      )}
                      {active && <Check className="w-3.5 h-3.5 text-[#f0c46c]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Graphics Quality Presets */}
          <div className="pt-3.5 mt-3.5 border-t border-[#d9a043]/15">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#e8d9b5]">
                <Monitor className="w-3.5 h-3.5 text-[#7fe3ff]" />
                <span>Graphics Quality</span>
              </span>
              <span className="text-[10px] text-[#9ea69c] capitalize">
                {graphicsQuality === 'low' ? 'Best FPS' : graphicsQuality === 'medium' ? 'Balanced' : 'Full Detail'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0a1310] border border-white/10">
              {(
                [
                  { id: 'low', label: 'Low' },
                  { id: 'medium', label: 'Medium' },
                  { id: 'high', label: 'High' },
                ] as { id: GraphicsQuality; label: string }[]
              ).map((preset) => {
                const active = graphicsQuality === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleGraphicsQuality(preset.id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#fbbf24]/25 text-[#fde68a] border border-[#fbbf24]/55'
                        : 'text-[#a8b0a8] hover:text-white border border-transparent'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {onOpenBackup && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenBackup();
              }}
              className="mt-3 pt-2.5 w-full flex items-center justify-center gap-2 border-t border-white/10 text-xs font-semibold text-[#7dd3fc] hover:text-[#bae6fd] cursor-pointer transition-colors"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Cloud Save & JSON Backup</span>
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
