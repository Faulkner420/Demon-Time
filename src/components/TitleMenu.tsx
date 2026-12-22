import { lazy, Suspense, useState } from 'react';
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
  Save,
  Cloud,
  Store,
  Calendar,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ASSETS,
  BIOMES,
  ELEMENT_META,
  RARITY_META,
  getCreatureById,
  getHeroById,
} from '../game/data';
import {
  MAX_EQUIPPED_RELICS,
  getClaimableAchievementCount,
  getEquippableRelicById,
  sanitizeEquippedRelics,
} from '../game/achievements';
import { getClaimableBestiaryCount } from '../game/bestiary';
import { computeHeroVisualMods, ensureDailyBounties } from '../game/gearSystem';
import { getCompanionLevel } from '../game/storage';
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
import { CompanionsPanel } from './CompanionsPanel';
import { HeroesPanel } from './HeroesPanel';
import { PlayHeroStage3D } from './PlayHeroStage3D';
import { AudioSettingsPopover } from './AudioSettingsPopover';
import { SaveBackupPopover } from './SaveBackupPopover';
import { LeaderboardPanel } from './LeaderboardPanel';
import { getActiveWeeklyChallenge, type WeeklyChallenge } from '../game/weeklyChallenge';

const LazyMarketPanel = lazy(() =>
  import('./MarketPanel').then((m) => ({ default: m.MarketPanel }))
);

interface TitleMenuProps {
  save: PersistentSave;
  onStartRun: (
    heroId: HeroId,
    biomeId: BiomeId,
    difficulty: DifficultyMode,
    weeklyChallenge?: WeeklyChallenge | null
  ) => void;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
  onToggleMute: () => void;
  onUnlockAudio?: () => void;
  onPreviewSfx?: () => void;
  cloudUser?: User | null;
  authReady?: boolean;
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
  cloudUser = null,
  authReady = false,
}: TitleMenuProps) {
  const [tab, setTab] = useState<MenuTab>('play');
  const [gearSubTab, setGearSubTab] = useState<'bag' | 'forge' | 'relics'>('bag');
  const [forgeTargetUid, setForgeTargetUid] = useState<string | undefined>(undefined);
  const [achInitialSubTab, setAchInitialSubTab] = useState<AchievementsSubTab>('achievements');
  const [audioOpen, setAudioOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const weeklyChallenge = getActiveWeeklyChallenge();

  const selectedHero = getHeroById(save.selectedHero);
  const selectedBiome = BIOMES.find((b) => b.id === save.selectedBiome) ?? BIOMES[0];
  const claimableBounties = ensureDailyBounties(save).dailyBounties.filter(
    (q) => q.progress >= q.target && !q.claimed
  ).length;
  const claimableAchievements = getClaimableAchievementCount(save);
  const claimableBestiary = getClaimableBestiaryCount(save);
  const equippedRelicIds = sanitizeEquippedRelics(save);

  const handleOpenForge = (gearUid?: string) => {
    setForgeTargetUid(gearUid);
    setGearSubTab('forge');
    setTab('gear');
  };

  const navItems = [
    { id: 'play' as MenuTab, label: 'Play', icon: Compass, badge: 0 },
    { id: 'heroes' as MenuTab, label: 'Heroes', icon: Shield, badge: 0 },
    { id: 'creatures' as MenuTab, label: 'Companions', icon: Sparkles, badge: 0 },
    { id: 'bounties' as MenuTab, label: 'Bounties', icon: ScrollText, badge: claimableBounties },
    { id: 'gear' as MenuTab, label: 'Gear', icon: Backpack, badge: claimableAchievements },
    { id: 'bestiary' as MenuTab, label: 'Bestiary', icon: BookOpen, badge: claimableBestiary },
  ];

  const maxCompSlots = save.secondCompanionUnlocked ? 2 : 1;
  const activeCompanionIds = (save.equippedCreatures.length > 0 ? save.equippedCreatures : ['capy_sage']).slice(0, maxCompSlots);
  const activeCompanionList = activeCompanionIds.map((id) => ({
    def: getCreatureById(id),
    shiny: save.shinyCreatures.includes(id),
    level: getCompanionLevel(save, id),
  }));
  const heroVisualMods = computeHeroVisualMods(save);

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
                  setTab(id);
                }}
                className={`relative h-full flex items-center gap-1.5 px-3 md:px-4 text-[13px] font-semibold tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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
            data-backup-trigger="true"
            onClick={() => {
              setAudioOpen(false);
              setBackupOpen((o) => !o);
            }}
            aria-label="Open cloud save and backup"
            aria-expanded={backupOpen}
            title="Cloud Save & JSON Backup"
            className={`relative p-2 rounded-lg cursor-pointer transition-colors border ${
              backupOpen
                ? 'bg-white/15 text-[#fbbf24] border-[#fbbf24]/50'
                : 'lumanto-btn-ghost'
            }`}
          >
            {cloudUser ? <Cloud className="w-4 h-4 text-[#34d399]" /> : <Save className="w-4 h-4" />}
            {cloudUser && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#34d399] shadow-[0_0_8px_#34d399]" />
            )}
          </button>
          <button
            type="button"
            data-audio-trigger="true"
            onClick={() => {
              onUnlockAudio?.();
              setBackupOpen(false);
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
            onOpenBackup={() => setBackupOpen(true)}
          />
          <SaveBackupPopover
            open={backupOpen}
            onClose={() => setBackupOpen(false)}
            save={save}
            onUpdateSave={onUpdateSave}
            onRestoreSave={(restored) => onUpdateSave(() => restored)}
            cloudUser={cloudUser}
            authReady={authReady}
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
                    <div className="relative h-64 sm:h-72 w-full overflow-hidden bg-[#06090e]">
                      <PlayHeroStage3D
                        hero={selectedHero}
                        forgeLevel={save.forgeLevel}
                        forgeElement={save.forgeElement}
                        visualMods={heroVisualMods}
                        companions={activeCompanionList}
                      />
                      <div
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(6,9,13,0.12) 0%, rgba(6,9,13,0.0) 45%, rgba(8,12,17,0.72) 84%, rgba(8,12,17,1) 100%)',
                        }}
                      />
                      <div className="pointer-events-none absolute top-4 left-4 text-[10px] font-mono-nums text-slate-300/85 px-2 py-0.5 rounded bg-black/45 border border-white/10">
                        360° Live Squad
                      </div>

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
                        {/* Active Companion Squad */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-medium text-slate-300">
                              {activeCompanionList.length > 1 ? 'Active Companions (2)' : 'Companion'}
                            </span>
                            <button
                              type="button"
                              onClick={() => setTab('creatures')}
                              className="text-slate-400 hover:text-[#fbbf24] transition-colors inline-flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>{save.secondCompanionUnlocked ? 'Manage' : 'Switch / Unlock Slot 2'}</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="space-y-2">
                            {activeCompanionList.map((entry, idx) => (
                              <button
                                key={`${entry.def.id}_${idx}`}
                                type="button"
                                onClick={() => setTab('creatures')}
                                className="w-full flex items-center gap-3.5 p-2.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] hover:border-white/20 transition-all text-left cursor-pointer"
                              >
                                <div
                                  className="relative w-11 h-11 rounded-lg flex items-center justify-center shrink-0 border border-white/10 overflow-hidden"
                                  style={{
                                    background: `radial-gradient(ellipse 80% 70% at 50% 25%, ${
                                      entry.shiny ? entry.def.shinyAccentColor : ELEMENT_META[entry.def.element].color
                                    }44 0%, rgba(10,16,24,0.94) 70%, rgba(5,8,12,0.98) 100%)`,
                                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -6px 12px rgba(0,0,0,0.65)',
                                  }}
                                >
                                  <div className="drop-shadow-[0_6px_8px_rgba(0,0,0,0.85)]">
                                    <CreatureCanvasIcon creatureId={entry.def.id} shiny={entry.shiny} size={38} />
                                  </div>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                                    <span>{entry.def.name}</span>
                                    <span className="text-[10px] font-mono-nums text-[#fbbf24]">
                                      Lv.{entry.level}
                                    </span>
                                    {entry.shiny && <Star className="w-3.5 h-3.5 text-[#fbbf24] fill-[#fbbf24]" />}
                                    <span className="ml-auto text-[11px] font-mono-nums font-medium text-[#34d399]">
                                      {entry.def.bonusLabel}
                                    </span>
                                  </div>
                                  <div className="text-xs text-slate-400 truncate mt-0.5">
                                    {entry.def.attackName} · {entry.def.abilityDescription}
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Active Relics (3 Minimal Slots) */}
                        <div>
                          <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-medium text-slate-300">Active Relics</span>
                            <button
                              type="button"
                              onClick={() => {
                                setAchInitialSubTab('loadout');
                                setGearSubTab('relics');
                                setTab('gear');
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
                              setGearSubTab('relics');
                              setTab('gear');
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

                    {/* Community Discord (blue) & Market (yellowish-orange) Buttons */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href="https://discord.gg/rnPNbWQfB4"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group py-2.5 px-3 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] active:scale-[0.98] text-white font-display text-xs sm:text-sm font-bold tracking-wide flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(88,101,242,0.34)] border border-white/15 transition-all"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        >
                          <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                        </svg>
                        <span>Discord</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setTab('market')}
                        className="group py-2.5 px-3 rounded-lg bg-gradient-to-r from-[#f59e0b] to-[#ea8a0c] hover:from-[#fbbf24] hover:to-[#f59e0b] active:scale-[0.98] text-[#1a1102] font-display text-xs sm:text-sm font-extrabold tracking-wide flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(245,158,11,0.34)] border border-[#fde68a]/45 transition-all cursor-pointer"
                      >
                        <Store className="w-4 h-4 shrink-0" />
                        <span>Market</span>
                      </button>
                    </div>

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
                      <button
                        type="button"
                        onClick={() => setLeaderboardOpen(true)}
                        className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#fbbf24]/15 hover:bg-[#fbbf24]/25 border border-[#fbbf24]/40 text-[#fde68a] font-sans text-xs font-bold cursor-pointer transition-colors"
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>Ranks</span>
                      </button>
                    </div>
                  </div>

                  {/* Weekly Challenge Card */}
                  <div
                    className="rounded-xl p-3.5 border bg-[#0b131d]/85 flex flex-wrap items-center justify-between gap-3"
                    style={{ borderColor: `${weeklyChallenge.accentColor}4d` }}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-[11px] font-mono-nums font-bold uppercase tracking-wider flex items-center gap-1.5"
                        style={{ color: weeklyChallenge.accentColor }}
                      >
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>{weeklyChallenge.weekKey} · {weeklyChallenge.modifierName}</span>
                      </div>
                      <div className="text-sm font-bold text-white mt-0.5 truncate">
                        {weeklyChallenge.title} — {BIOMES.find((b) => b.id === weeklyChallenge.biomeId)?.name} ({weeklyChallenge.difficulty.toUpperCase()})
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                        {weeklyChallenge.description} Bonus clear: +{weeklyChallenge.bonusEssence} Essence, +{weeklyChallenge.bonusCrystals} Crystals.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onStartRun(
                          save.selectedHero,
                          weeklyChallenge.biomeId,
                          weeklyChallenge.difficulty,
                          weeklyChallenge
                        )
                      }
                      className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-current text-[#fbbf24]" />
                      <span>Run Weekly</span>
                    </button>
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
              <HeroesPanel key="heroes" save={save} onUpdateSave={onUpdateSave} />
            )}

            {tab === 'creatures' && (
              <CompanionsPanel key="creatures" save={save} onUpdateSave={onUpdateSave} />
            )}

            {tab === 'bounties' && (
              <BountiesPanel key="bounties" save={save} onUpdateSave={onUpdateSave} />
            )}

            {tab === 'gear' && (
              <motion.div
                key="gear-hub"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-5"
              >
                {/* Clean Sub-Tab Bar inside Gear: Gear Bag / Forge / Relics */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0a0f15]/90 border border-white/[0.09] backdrop-blur-md shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
                    {(
                      [
                        { id: 'bag', label: 'Gear Bag', icon: Backpack, badge: 0 },
                        { id: 'forge', label: 'Forge', icon: Hammer, badge: 0 },
                        { id: 'relics', label: 'Relics', icon: Trophy, badge: claimableAchievements },
                      ] as const
                    ).map(({ id, label, icon: SubIcon, badge }) => {
                      const active = gearSubTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            if (id === 'relics') setAchInitialSubTab('achievements');
                            setGearSubTab(id);
                          }}
                          className={`relative px-4 py-2 rounded-lg text-xs sm:text-[13px] font-semibold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                            active ? 'text-[#1a1102]' : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="dt-gear-subtab-pill"
                              transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#fde047] via-[#fbbf24] to-[#f59e0b] shadow-[0_4px_16px_rgba(245,158,11,0.35)]"
                            />
                          )}
                          <SubIcon className="relative z-10 w-4 h-4 shrink-0" />
                          <span className="relative z-10">{label}</span>
                          {badge > 0 && (
                            <span
                              className={`relative z-10 font-mono-nums text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                                active
                                  ? 'bg-[#1a1102]/20 text-[#1a1102]'
                                  : 'bg-[#fbbf24]/20 text-[#fbbf24]'
                              }`}
                            >
                              {badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {gearSubTab === 'bag' && (
                  <GearBagPanel
                    key="gear-bag"
                    save={save}
                    onUpdateSave={onUpdateSave}
                    onOpenForge={handleOpenForge}
                  />
                )}

                {gearSubTab === 'forge' && (
                  <ForgeGemsPanel
                    key="gear-forge"
                    save={save}
                    onUpdateSave={onUpdateSave}
                    initialGearUid={forgeTargetUid}
                  />
                )}

                {gearSubTab === 'relics' && (
                  <AchievementsRelicsPanel
                    key={`gear-relics_${achInitialSubTab}`}
                    save={save}
                    onUpdateSave={onUpdateSave}
                    initialSubTab={achInitialSubTab}
                  />
                )}
              </motion.div>
            )}

            {tab === 'bestiary' && (
              <BestiaryPanel key="bestiary" save={save} onUpdateSave={onUpdateSave} />
            )}

            {tab === 'market' && (
              <Suspense
                key="market"
                fallback={
                  <div className="lumanto-panel rounded-2xl p-12 text-center text-sm text-slate-300">
                    Loading Market...
                  </div>
                }
              >
                <LazyMarketPanel save={save} onBack={() => setTab('play')} />
              </Suspense>
            )}
          </AnimatePresence>
        </div>
      </main>

      <LeaderboardPanel
        open={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        cloudUser={cloudUser}
        onStartWeekly={() =>
          onStartRun(
            save.selectedHero,
            weeklyChallenge.biomeId,
            weeklyChallenge.difficulty,
            weeklyChallenge
          )
        }
      />
    </div>
  );
}
