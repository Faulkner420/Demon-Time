import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Shield,
  Sparkles,
  Hammer,
  Compass,
  Lock,
  Check,
  Volume2,
  VolumeX,
  Star,
  Crosshair,
  ScrollText,
  Backpack,
  Diamond,
  Trophy,
  BookOpen,
  SlidersHorizontal,
  ArrowUpRight,
  ChevronRight,
} from 'lucide-react';
import {
  ASSETS,
  BIOMES,
  CREATURES,
  ELEMENT_META,
  HEROES,
  RARITY_META,
  getCreatureById,
  getHeroById,
  getMoveById,
} from '../game/data';
import {
  MAX_EQUIPPED_RELICS,
  getClaimableAchievementCount,
  getEquippableRelicById,
  sanitizeEquippedRelics,
} from '../game/achievements';
import { getClaimableBestiaryCount } from '../game/bestiary';
import { ensureDailyBounties } from '../game/gearSystem';
import type {
  BiomeId,
  DifficultyMode,
  HeroId,
  MenuTab,
  PersistentSave,
} from '../game/types';
import { CreatureCanvasIcon, ElementIcon } from './CreaturePortrait';
import { BountiesPanel } from './BountiesPanel';
import { GearBagPanel } from './GearBagPanel';
import { ForgeGemsPanel } from './ForgeGemsPanel';
import { AchievementsRelicsPanel, type AchievementsSubTab } from './AchievementsRelicsPanel';
import { BestiaryPanel } from './BestiaryPanel';
import { AudioSettingsPopover } from './AudioSettingsPopover';

interface TitleMenuProps {
  save: PersistentSave;
  onStartRun: (heroId: HeroId, biomeId: BiomeId, difficulty: DifficultyMode) => void;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
  onToggleMute: () => void;
  onUnlockAudio?: () => void;
  onPreviewSfx?: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function TitleMenu({
  save,
  onStartRun,
  onUpdateSave,
  onToggleMute,
  onUnlockAudio,
  onPreviewSfx,
}: TitleMenuProps) {
  const [tab, setTab] = useState<MenuTab>('play');
  const [forgeTargetUid, setForgeTargetUid] = useState<string | undefined>(undefined);
  const [achInitialSubTab, setAchInitialSubTab] = useState<AchievementsSubTab>('achievements');
  const [audioOpen, setAudioOpen] = useState(false);

  const selectedHero = getHeroById(save.selectedHero);
  const selectedBiome = BIOMES.find((b) => b.id === save.selectedBiome) ?? BIOMES[0];
  const claimableBounties = ensureDailyBounties(save).dailyBounties.filter(
    (q) => q.progress >= q.target && !q.claimed
  ).length;
  const claimableAchievements = getClaimableAchievementCount(save);
  const claimableBestiary = getClaimableBestiaryCount(save);
  const equippedRelicIds = sanitizeEquippedRelics(save);

  const handleSelectHero = (heroId: HeroId) => {
    const hero = getHeroById(heroId);
    if (save.unlockedHeroes.includes(heroId)) {
      onUpdateSave((prev) => ({ ...prev, selectedHero: heroId }));
    } else if (save.essence >= hero.unlockCost) {
      onUpdateSave((prev) => ({
        ...prev,
        essence: prev.essence - hero.unlockCost,
        unlockedHeroes: [...prev.unlockedHeroes, heroId],
        selectedHero: heroId,
      }));
    }
  };

  const handleToggleCreature = (cid: string) => {
    const creature = getCreatureById(cid);
    if (!save.unlockedCreatures.includes(cid)) {
      if (save.essence >= creature.unlockCost) {
        onUpdateSave((prev) => ({
          ...prev,
          essence: prev.essence - creature.unlockCost,
          unlockedCreatures: [...prev.unlockedCreatures, cid],
          equippedCreatures: [cid],
        }));
      }
      return;
    }
    onUpdateSave((prev) => ({
      ...prev,
      equippedCreatures: [cid],
    }));
  };

  const handleOpenForge = (gearUid?: string) => {
    setForgeTargetUid(gearUid);
    setTab('forge');
  };

  const navItems = [
    { id: 'play' as MenuTab, label: 'Play', icon: Compass, badge: 0 },
    { id: 'heroes' as MenuTab, label: 'Heroes', icon: Shield, badge: 0 },
    { id: 'creatures' as MenuTab, label: 'Companions', icon: Sparkles, badge: 0 },
    { id: 'bounties' as MenuTab, label: 'Bounties', icon: ScrollText, badge: claimableBounties },
    { id: 'gear' as MenuTab, label: 'Gear', icon: Backpack, badge: 0 },
    { id: 'forge' as MenuTab, label: 'Forge', icon: Hammer, badge: 0 },
    { id: 'achievements' as MenuTab, label: 'Relics', icon: Trophy, badge: claimableAchievements },
    { id: 'bestiary' as MenuTab, label: 'Bestiary', icon: BookOpen, badge: claimableBestiary },
  ];

  const activeCreatureId = save.equippedCreatures[0] ?? 'capy_sage';
  const activeCreature = getCreatureById(activeCreatureId);
  const activeCreatureShiny = save.shinyCreatures.includes(activeCreatureId);

  return (
    <div className="fixed inset-0 z-20 flex flex-col overflow-hidden pointer-events-auto bg-[#06090d]">
      {/* Cinematic Backdrop */}
      <img
        src={ASSETS.titleBackdrop}
        alt="Enchanted rainforest shrine in DemonTime™"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.03] saturate-[0.9] brightness-[0.68] -z-20"
      />
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(circle at 30% 25%, rgba(16, 185, 129, 0.08) 0%, transparent 45%), linear-gradient(180deg, rgba(6, 9, 13, 0.72) 0%, rgba(6, 9, 13, 0.52) 48%, rgba(6, 9, 13, 0.90) 100%)',
        }}
      />
      <div className="pointer-events-none absolute inset-0 -z-10 dt-page-grain opacity-95" />

      {/* Sleek 2026 Single-Row Frosted Glass Navigation Bar */}
      <header className="relative z-30 flex items-center justify-between gap-6 px-5 md:px-10 h-16 border-b border-white/[0.08] dt-header-bar shrink-0">
        {/* Zone 1: Crisp Geometric Brand Wordmark */}
        <button
          type="button"
          onClick={() => setTab('play')}
          className="font-display text-xl md:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-0.5 hover:opacity-90 transition-opacity"
        >
          <span>DEMON</span>
          <span className="text-[#fbbf24]">TIME</span>
          <span className="text-[10px] font-sans font-semibold text-slate-400 align-top ml-0.5 -mt-2">™</span>
        </button>

        {/* Zone 2: Clean Underline Typography Tabs (Zero Boxed Pill Clutter) */}
        <nav className="flex items-center gap-1 md:gap-2 overflow-x-auto lumanto-scroll h-full">
          {navItems.map(({ id, label, badge }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => {
                  if (id === 'achievements') setAchInitialSubTab('achievements');
                  setTab(id);
                }}
                className={`relative h-full flex items-center gap-1.5 px-2.5 md:px-3 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <span>{label}</span>
                {badge > 0 && (
                  <span className="font-mono-nums text-[11px] font-bold text-[#fbbf24]">
                    {badge}
                  </span>
                )}
                {active && (
                  <motion.span
                    layoutId="dt-nav-underline"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute left-2 right-2 bottom-0 h-[2px] bg-gradient-to-r from-[#34d399] via-[#fbbf24] to-[#f59e0b]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Unboxed Currency Readout & Minimal Audio Controls */}
        <div className="relative flex items-center gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-3 text-xs font-mono-nums text-slate-200 mr-2">
            <span>{save.essence.toLocaleString()} Essence</span>
            <span className="text-white/20">/</span>
            <span className="text-[#38bdf8] inline-flex items-center gap-1">
              <Diamond className="w-3.5 h-3.5" />
              {save.crystals.toLocaleString()}
            </span>
            <span className="text-white/20">/</span>
            <span className="text-slate-400">
              <span className="text-[#6ee7b7]">{save.stones.rough}R</span>{' '}
              <span className="text-[#7dd3fc]">{save.stones.cut}C</span>{' '}
              <span className="text-[#d8b4fe]">{save.stones.pure}P</span>
            </span>
          </div>
          <button
            type="button"
            data-audio-trigger="true"
            onClick={() => {
              onUnlockAudio?.();
              setAudioOpen((o) => !o);
            }}
            aria-label="Open audio settings"
            aria-expanded={audioOpen}
            className={`p-2 rounded-lg cursor-pointer transition-colors border ${
              audioOpen
                ? 'bg-white/15 text-[#fbbf24] border-[#fbbf24]/50'
                : 'lumanto-btn-ghost'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={save.settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-lg lumanto-btn-ghost cursor-pointer"
          >
            {save.settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <AudioSettingsPopover
            open={audioOpen}
            onClose={() => setAudioOpen(false)}
            save={save}
            onUpdateSave={onUpdateSave}
            onToggleMute={onToggleMute}
            onUnlockAudio={onUnlockAudio}
            onPreviewSfx={onPreviewSfx}
          />
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="relative z-10 flex-1 overflow-y-auto lumanto-scroll px-5 md:px-10 py-6 md:py-8">
        <div className="max-w-[1380px] mx-auto">
          <AnimatePresence mode="wait">
            {tab === 'play' && (
              <motion.div
                key="play"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-stretch"
              >
                {/* Left Column: Edge-to-Edge Hero Showcase & Launch Controls */}
                <section className="lg:col-span-5 lumanto-panel rounded-xl overflow-hidden flex flex-col justify-between">
                  {/* Full-Bleed Hero Banner with Scrim */}
                  <div>
                    <div className="relative h-60 sm:h-64 w-full overflow-hidden bg-[#0a0f15]">
                      {selectedHero.portraitUrl ? (
                        <img
                          src={selectedHero.portraitUrl}
                          alt={`${selectedHero.name} the ${selectedHero.title}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top scale-[1.03] transition-transform duration-700"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={{ background: `linear-gradient(135deg, ${selectedHero.cloakColor}, #070b10)` }}
                        >
                          <ElementIcon element={selectedHero.primaryElement} className="w-16 h-16" />
                        </div>
                      )}
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(6,9,13,0.18) 0%, rgba(6,9,13,0.08) 38%, rgba(8,12,17,0.86) 80%, rgba(8,12,17,1) 100%)',
                        }}
                      />

                      <button
                        type="button"
                        onClick={() => setTab('heroes')}
                        className="absolute top-4 right-4 px-3 py-1.5 rounded-lg bg-black/50 backdrop-blur-md border border-white/15 text-xs font-medium text-slate-200 hover:text-white hover:border-white/35 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <span>Change Hero</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>

                      <div className="absolute bottom-4 left-6 right-6">
                        <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
                          <span className="text-[#fbbf24]">{selectedHero.title}</span>
                          <span className="text-white/25">·</span>
                          <span>{ELEMENT_META[selectedHero.primaryElement].name}</span>
                          {save.forgeLevel > 0 && (
                            <>
                              <span className="text-white/25">·</span>
                              <span className="font-mono-nums text-[#34d399]">Forge +{save.forgeLevel}</span>
                            </>
                          )}
                        </div>
                        <h2 className="font-display text-4xl sm:text-[42px] font-extrabold tracking-tight text-white leading-[1.02] mt-1">
                          {selectedHero.name}
                        </h2>
                      </div>
                    </div>

                    <div className="px-6 pt-3 pb-5 space-y-5">
                      <p className="text-[13px] text-slate-400 leading-relaxed max-w-[46ch]">
                        {selectedHero.description}
                      </p>

                      {/* Clean Hairline Loadout Rows */}
                      <div className="space-y-4 pt-4 border-t border-white/[0.08]">
                        {/* Companion Pet */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-medium text-slate-300">Companion</span>
                            <button
                              type="button"
                              onClick={() => setTab('creatures')}
                              className="text-slate-400 hover:text-[#fbbf24] transition-colors inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>Switch</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTab('creatures')}
                            className="w-full flex items-center gap-3.5 p-2.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] hover:border-white/20 transition-all text-left cursor-pointer"
                          >
                            <CreatureCanvasIcon creatureId={activeCreatureId} shiny={activeCreatureShiny} size={46} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                                <span>{activeCreature.name}</span>
                                {activeCreatureShiny && <Star className="w-3.5 h-3.5 text-[#fbbf24] fill-[#fbbf24]" />}
                                <span className="ml-auto text-[11px] font-mono-nums font-medium text-[#34d399]">
                                  {activeCreature.bonusLabel}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400 truncate mt-0.5">
                                {activeCreature.attackName} · {activeCreature.abilityDescription}
                              </div>
                            </div>
                          </button>
                        </div>

                        {/* Active Relics (3 Minimal Slots) */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-medium text-slate-300">Active Relics</span>
                            <button
                              type="button"
                              onClick={() => {
                                setAchInitialSubTab('loadout');
                                setTab('achievements');
                              }}
                              className="text-slate-400 hover:text-[#fbbf24] transition-colors inline-flex items-center gap-0.5 font-mono-nums cursor-pointer"
                            >
                              <span>{equippedRelicIds.length}/{MAX_EQUIPPED_RELICS} Equipped</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setAchInitialSubTab('loadout');
                              setTab('achievements');
                            }}
                            className="w-full grid grid-cols-3 gap-2 text-left cursor-pointer"
                          >
                            {Array.from({ length: MAX_EQUIPPED_RELICS }).map((_, idx) => {
                              const rid = equippedRelicIds[idx];
                              const info = rid ? getEquippableRelicById(rid) : undefined;
                              if (!info) {
                                return (
                                  <div
                                    key={idx}
                                    className="rounded-lg px-2.5 py-2.5 border border-dashed border-white/15 bg-white/[0.02] hover:border-white/30 flex items-center justify-center text-[11px] font-medium text-slate-500 transition-colors"
                                  >
                                    Empty Slot
                                  </div>
                                );
                              }
                              return (
                                <div
                                  key={idx}
                                  title={`${info.name} · ${info.perkLabel}`}
                                  className="rounded-lg px-2.5 py-2.5 bg-white/[0.04] border flex items-center gap-2 min-w-0 transition-colors hover:bg-white/[0.07]"
                                  style={{ borderColor: `${RARITY_META[info.rarity].border}` }}
                                >
                                  <ElementIcon element={info.element} className="w-4 h-4 shrink-0" />
                                  <span className="text-xs font-medium text-slate-100 truncate">
                                    {info.name}
                                  </span>
                                </div>
                              );
                            })}
                          </button>
                        </div>

                        {/* Modern Segmented Difficulty Control */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-medium text-slate-300">Difficulty</span>
                            <span className="text-[11px] font-mono-nums text-slate-400">
                              {save.selectedDifficulty === 'normal'
                                ? '1.0× Loot'
                                : save.selectedDifficulty === 'medium'
                                  ? '1.15× Loot'
                                  : save.selectedDifficulty === 'hard'
                                    ? '1.35× Loot'
                                    : '1.75× Loot · Bonus Stone'}
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-1 p-1 bg-black/45 rounded-lg border border-white/[0.08]">
                            {[
                              { id: 'normal' as DifficultyMode, label: 'Normal', isHell: false },
                              { id: 'medium' as DifficultyMode, label: 'Medium', isHell: false },
                              { id: 'hard' as DifficultyMode, label: 'Hard', isHell: false },
                              { id: 'hell' as DifficultyMode, label: 'Hell', isHell: true },
                            ].map((d) => {
                              const active = save.selectedDifficulty === d.id;
                              return (
                                <button
                                  key={d.id}
                                  type="button"
                                  onClick={() => onUpdateSave((prev) => ({ ...prev, selectedDifficulty: d.id }))}
                                  className={`py-2 px-2 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                                    active
                                      ? d.isHell
                                        ? 'bg-red-500/25 text-red-200 ring-1 ring-red-400/60 shadow-[0_0_16px_rgba(239,68,68,0.22)]'
                                        : 'bg-white text-slate-950 shadow-sm'
                                      : d.isHell
                                        ? 'text-red-300/80 hover:text-red-200'
                                        : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  {d.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Commanding Chamfered Launch Footer */}
                  <div className="px-6 pb-6 pt-1 space-y-3">
                    <button
                      type="button"
                      onClick={() => onStartRun(save.selectedHero, save.selectedBiome, save.selectedDifficulty)}
                      className="lumanto-btn-primary dt-cut-btn w-full py-4 px-6 font-display text-base sm:text-lg font-extrabold tracking-wide uppercase flex items-center justify-center gap-2.5 whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-5 h-5 fill-current shrink-0" />
                      <span className="truncate">Play · {selectedBiome.name}</span>
                    </button>
                    <div className="flex items-center justify-between text-xs text-slate-400 px-0.5">
                      <span>WASD / Arrows · Space to Dash</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSave((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, autoAim: !prev.settings.autoAim },
                          }))
                        }
                        className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        <span>{save.settings.autoAim ? 'Auto-Aim On' : 'Manual Aim'}</span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Right Column: Cinematic Hunt Road Biome Showcase */}
                <section className="lg:col-span-7 lumanto-panel rounded-xl p-6 md:p-7 flex flex-col gap-5">
                  <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-white/[0.08]">
                    <div>
                      <h3 className="font-display text-3xl md:text-[34px] font-extrabold tracking-tight text-white leading-none">
                        Hunt Road
                      </h3>
                      <p className="text-sm text-slate-400 mt-1.5">
                        Select a region · Survive 6:00 and defeat the Sovereign Guardian
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-mono-nums text-slate-300">
                      <span>{save.totalKills.toLocaleString()} Kills</span>
                      <span className="text-white/20">/</span>
                      <span className="text-[#34d399] font-semibold">{save.clearedBiomes.length} of 6 Cleared</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 flex-1">
                    {BIOMES.map((biome, index) => {
                      const unlocked = save.totalKills >= biome.unlockKills;
                      const active = save.selectedBiome === biome.id;
                      const cleared = save.clearedBiomes.includes(biome.id);
                      const bestTime = save.bestTimes[biome.id] ?? 0;

                      return (
                        <motion.button
                          key={biome.id}
                          type="button"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.24, delay: index * 0.04, ease: [0.16, 1, 0.3, 1] }}
                          onClick={() => unlocked && onUpdateSave((prev) => ({ ...prev, selectedBiome: biome.id }))}
                          disabled={!unlocked}
                          className={`group relative overflow-hidden text-left dt-cut-card p-4 min-h-[168px] border transition-all flex flex-col justify-between gap-3 ${
                            active
                              ? 'border-[#fbbf24] shadow-[0_12px_36px_rgba(245,158,11,0.20)] cursor-pointer'
                              : unlocked
                                ? 'border-white/[0.10] hover:border-white/35 cursor-pointer'
                                : 'border-white/[0.05] opacity-55 cursor-not-allowed'
                          }`}
                        >
                          {/* Vibrant Region Artwork */}
                          <img
                            src={biome.mapTextureUrl}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className={`absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out ${
                              unlocked ? 'group-hover:scale-105' : 'grayscale'
                            } ${active ? 'opacity-85' : 'opacity-65 group-hover:opacity-80'}`}
                          />
                          {/* Measured Legibility Scrim */}
                          <div
                            className="absolute inset-0"
                            style={{
                              background: active
                                ? 'linear-gradient(180deg, rgba(6,9,13,0.34) 0%, rgba(6,9,13,0.58) 45%, rgba(6,9,13,0.94) 100%)'
                                : 'linear-gradient(180deg, rgba(6,9,13,0.45) 0%, rgba(6,9,13,0.68) 45%, rgba(6,9,13,0.95) 100%)',
                            }}
                          />
                          {/* Subtle Selected Top Accent Line */}
                          {active && (
                            <div
                              className="absolute top-0 left-0 right-0 h-[2px]"
                              style={{ background: 'linear-gradient(90deg, #fbbf24, #34d399)' }}
                            />
                          )}

                          <div className="relative z-10 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono-nums font-medium tracking-wide" style={{ color: biome.accentColor }}>
                                0{index + 1} · {biome.regionLabel}
                              </div>
                              <div className="font-display text-xl font-bold text-white flex items-center gap-2 mt-0.5 tracking-tight">
                                <span className="truncate">{biome.name}</span>
                                {cleared && <Check className="w-4 h-4 text-[#34d399] shrink-0" />}
                                {!unlocked && <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                              </div>
                            </div>
                            <ElementIcon element={biome.bossElement} className="w-5 h-5 shrink-0 opacity-90" />
                          </div>

                          <div className="relative z-10 space-y-2.5">
                            <p className="text-xs text-slate-300 leading-snug line-clamp-2">
                              {biome.description}
                            </p>
                            <div className="flex items-center justify-between text-[11px] font-mono-nums pt-2 border-t border-white/10">
                              <span className="text-slate-200 truncate">
                                {unlocked ? biome.bossName : `Unlock at ${biome.unlockKills} kills`}
                              </span>
                              <span className={active ? 'text-[#fbbf24] font-semibold' : 'text-slate-300'}>
                                {bestTime > 0 ? `Best ${formatTime(bestTime)}` : `Lv.${biome.recommendedLevel}`}
                              </span>
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </section>
              </motion.div>
            )}

            {tab === 'heroes' && (
              <motion.div
                key="heroes"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="lumanto-panel rounded-xl p-6 md:p-7"
              >
                <div className="flex flex-wrap items-end justify-between gap-4 pb-5 mb-6 border-b border-white/[0.08]">
                  <div>
                    <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">Hooded Heroes</h2>
                    <p className="text-sm text-slate-400 mt-1">
                      Each hero begins with a signature elemental move and distinct combat profile.
                    </p>
                  </div>
                  <div className="text-sm font-mono-nums text-[#fbbf24] font-semibold">
                    {save.essence.toLocaleString()} Essence available
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {HEROES.map((hero) => {
                    const unlocked = save.unlockedHeroes.includes(hero.id);
                    const selected = save.selectedHero === hero.id;
                    const move = getMoveById(hero.startingMoveId);
                    const canBuy = !unlocked && save.essence >= hero.unlockCost;

                    return (
                      <div
                        key={hero.id}
                        className={`rounded-xl overflow-hidden border flex flex-col transition-all ${
                          selected
                            ? 'border-[#fbbf24] bg-[#101822]/95 shadow-[0_12px_32px_rgba(245,158,11,0.16)]'
                            : 'lumanto-card'
                        }`}
                      >
                        <div className="relative h-48 bg-[#080d12] overflow-hidden">
                          {hero.portraitUrl ? (
                            <img
                              src={hero.portraitUrl}
                              alt={`${hero.name} the ${hero.title}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center"
                              style={{ background: `radial-gradient(circle, ${hero.cloakColor}, #070b10)` }}
                            >
                              <ElementIcon element={hero.primaryElement} className="w-16 h-16" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1017] via-[#0b1017]/20 to-transparent" />
                          <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between">
                            <div>
                              <div className="text-xs font-medium text-[#fbbf24]">
                                {hero.title} · {ELEMENT_META[hero.primaryElement].name}
                              </div>
                              <div className="font-display text-2xl font-bold text-white tracking-tight">
                                {hero.name}
                              </div>
                            </div>
                            <ElementIcon element={hero.primaryElement} className="w-5 h-5" />
                          </div>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-3">
                            <p className="text-xs text-slate-400 leading-relaxed">{hero.description}</p>
                            <div className="text-xs text-slate-300">
                              Signature: <span className="font-semibold text-white">{move.name}</span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-xs font-mono-nums text-slate-300 pt-2.5 border-t border-white/[0.08]">
                              <span>HP {hero.stats.maxHp}</span>
                              <span>SPD {hero.stats.moveSpeed}</span>
                              <span>CRT {Math.round(hero.stats.critChance * 100)}%</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSelectHero(hero.id)}
                            disabled={!unlocked && !canBuy}
                            className={`w-full py-2.5 px-4 rounded-lg text-xs font-bold tracking-wide cursor-pointer ${
                              selected
                                ? 'bg-white text-slate-950'
                                : unlocked
                                  ? 'lumanto-btn-ghost'
                                  : 'lumanto-btn-primary dt-cut-sm'
                            }`}
                          >
                            {selected
                              ? 'Selected'
                              : unlocked
                                ? 'Select Hero'
                                : `Unlock · ${hero.unlockCost} Essence`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {tab === 'creatures' && (
              <motion.div
                key="creatures"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="lumanto-panel rounded-xl p-6 md:p-7"
              >
                <div className="flex flex-wrap items-end justify-between gap-4 pb-5 mb-6 border-b border-white/[0.08]">
                  <div>
                    <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">Companions</h2>
                    <p className="text-sm text-slate-400 mt-1">
                      Deploy one companion into battle. Every companion brings a unique ability and gathers loot automatically.
                    </p>
                  </div>
                  <div className="text-xs font-mono-nums text-slate-300">
                    {save.unlockedCreatures.length}/{CREATURES.length} Tamed · <span className="text-[#fbbf24]">{save.shinyCreatures.length} Shiny</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
                  {CREATURES.map((creature) => {
                    const unlocked = save.unlockedCreatures.includes(creature.id);
                    const equipped = save.equippedCreatures[0] === creature.id;
                    const shiny = save.shinyCreatures.includes(creature.id);
                    const rarity = RARITY_META[creature.rarity];
                    const canBuy = !unlocked && save.essence >= creature.unlockCost;

                    return (
                      <button
                        key={creature.id}
                        type="button"
                        onClick={() => handleToggleCreature(creature.id)}
                        disabled={!unlocked && !canBuy}
                        className={`rounded-xl p-3.5 border text-left flex flex-col items-center gap-2.5 transition-all ${
                          equipped
                            ? 'bg-[#111b24]/95 border-[#fbbf24] shadow-[0_8px_28px_rgba(245,158,11,0.18)] cursor-pointer'
                            : unlocked
                              ? 'lumanto-card lumanto-card-interactive cursor-pointer'
                              : canBuy
                                ? 'lumanto-card lumanto-card-interactive opacity-85 cursor-pointer'
                                : 'bg-white/[0.02] border-white/[0.05] opacity-50 cursor-not-allowed'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between text-[11px] font-medium">
                          <span style={{ color: rarity.color }}>{creature.rarity}</span>
                          <ElementIcon element={creature.element} className="w-3.5 h-3.5" />
                        </div>
                        <CreatureCanvasIcon creatureId={creature.id} shiny={shiny} size={58} />
                        <div className="text-center w-full">
                          <div className="font-display text-base font-bold text-white flex items-center justify-center gap-1">
                            <span>{creature.name}</span>
                            {shiny && <Star className="w-3.5 h-3.5 text-[#fbbf24] fill-[#fbbf24]" />}
                          </div>
                          <div className="text-[11px] text-slate-400">{creature.species}</div>
                          <div className="text-[11px] font-mono-nums text-[#34d399] mt-1">{creature.bonusLabel}</div>
                          <div className="text-[11px] text-slate-400 leading-snug mt-1">
                            <span className="text-slate-200 font-medium">{creature.attackName}:</span>{' '}
                            {creature.abilityDescription}
                          </div>
                        </div>
                        <div className="w-full pt-2.5 border-t border-white/[0.08] text-center text-xs font-semibold mt-auto">
                          {equipped ? (
                            <span className="text-[#fbbf24]">Equipped</span>
                          ) : unlocked ? (
                            <span className="text-slate-300">Equip</span>
                          ) : (
                            <span className="text-[#fbbf24] font-mono-nums">{creature.unlockCost} Essence</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {tab === 'bounties' && (
              <BountiesPanel key="bounties" save={save} onUpdateSave={onUpdateSave} />
            )}

            {tab === 'gear' && (
              <GearBagPanel
                key="gear"
                save={save}
                onUpdateSave={onUpdateSave}
                onOpenForge={handleOpenForge}
              />
            )}

            {tab === 'forge' && (
              <ForgeGemsPanel
                key="forge"
                save={save}
                onUpdateSave={onUpdateSave}
                initialGearUid={forgeTargetUid}
              />
            )}

            {tab === 'achievements' && (
              <AchievementsRelicsPanel
                key={`achievements_${achInitialSubTab}`}
                save={save}
                onUpdateSave={onUpdateSave}
                initialSubTab={achInitialSubTab}
              />
            )}

            {tab === 'bestiary' && (
              <BestiaryPanel key="bestiary" save={save} onUpdateSave={onUpdateSave} />
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
