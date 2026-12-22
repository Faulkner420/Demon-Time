import { useState } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, Star, Play, Home, Sparkles, Crown, Heart, Trophy, Check, BookOpen, ScrollText } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  ELEMENT_META,
  RARITY_META,
  getBiomeById,
  getCreatureById,
  getHeroById,
  getMoveById,
  getRelicById,
} from '../game/data';
import { GEM_META, getRomanTier } from '../game/gearSystem';
import { computeRunScore } from '../game/weeklyChallenge';
import { submitRunToLeaderboard } from '../lib/leaderboard';
import type { HudSnapshot, UpgradeChoice } from '../game/types';
import { CreatureCanvasIcon, ElementIcon } from './CreaturePortrait';

interface OverlaysProps {
  snap: HudSnapshot;
  cloudUser?: User | null;
  onSelectUpgrade: (uid: string) => void;
  onReroll: () => void;
  onCloseChest: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToMenu: () => void;
  onToggleMute: () => void;
  onToggleAutoAim: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function FiligreeCorner({ color, className }: { color: string; className: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none absolute w-6 h-6 ${className}`}
    >
      <path d="M2 26V8C2 4.686 4.686 2 8 2H26" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M6 19V10C6 7.79 7.79 6 10 6H19" stroke={color} strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="5.5" cy="5.5" r="1.7" fill={color} />
    </svg>
  );
}

function getChoiceSynergy(choice: UpgradeChoice, snap: HudSnapshot): { label: string; ready: boolean } | null {
  if (choice.isEvolution) {
    return { label: 'Catalyst Forged', ready: true };
  }
  if (choice.kind === 'move') {
    const moveDef = getMoveById(choice.id);
    if (!moveDef?.catalystRelicId) return null;
    const relicDef = getRelicById(moveDef.catalystRelicId);
    const hasRelic = snap.relics.some((r) => r.id === moveDef.catalystRelicId);
    return {
      label: hasRelic ? `Pairs w/ ${relicDef.name}` : `Catalyst: ${relicDef.name}`,
      ready: hasRelic,
    };
  }
  if (choice.kind === 'relic') {
    const matchingMove = snap.moves.find((m) => !m.evolved && getMoveById(m.id).catalystRelicId === choice.id);
    if (matchingMove) {
      const mDef = getMoveById(matchingMove.id);
      return { label: `Evolves ${mDef.name}`, ready: true };
    }
  }
  return null;
}

export function Overlays({
  snap,
  cloudUser = null,
  onSelectUpgrade,
  onReroll,
  onCloseChest,
  onResume,
  onRestart,
  onReturnToMenu,
  onToggleMute,
  onToggleAutoAim,
}: OverlaysProps) {
  const [lbState, setLbState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lbMessage, setLbMessage] = useState<string | null>(null);
  if (snap.mode === 'LEVEL_UP') {
    const hasEvolution = snap.levelUpChoices.some((c) => c.isEvolution);
    const frameAccent = hasEvolution ? '#ffd966' : '#d9a043';

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-[#040706]/82 backdrop-blur-md pointer-events-auto overflow-y-auto lumanto-scroll">
        {/* Ambient radiant altar halo behind dialog */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden"
        >
          <div
            className="dt-halo-pulse w-[780px] h-[540px] rounded-full blur-3xl"
            style={{
              background: hasEvolution
                ? 'radial-gradient(circle, rgba(255,204,77,0.22) 0%, rgba(168,62,48,0.14) 45%, transparent 72%)'
                : 'radial-gradient(circle, rgba(217,160,67,0.16) 0%, rgba(112,38,54,0.12) 48%, transparent 72%)',
            }}
          />
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.93, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="dt-altar-frame relative rounded-2xl p-5 sm:p-7 max-w-4xl w-full my-auto"
        >
          {/* Outer corner filigree */}
          <FiligreeCorner color={frameAccent} className="top-2 left-2" />
          <FiligreeCorner color={frameAccent} className="top-2 right-2 -scale-x-100" />
          <FiligreeCorner color={frameAccent} className="bottom-2 left-2 -scale-y-100" />
          <FiligreeCorner color={frameAccent} className="bottom-2 right-2 -scale-100" />

          {/* Top decorative diamond divider */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#0e1513] border border-[#e3b25a]/65 shadow-[0_0_16px_rgba(217,160,67,0.35)]"
          >
            <span className="w-1.5 h-1.5 rotate-45 bg-[#ffd966]" />
            <span className="font-mono-nums text-[11px] font-bold tracking-[0.18em] text-[#f6d98a] uppercase">
              Level {snap.level}
            </span>
            <span className="w-1.5 h-1.5 rotate-45 bg-[#ffd966]" />
          </div>

          {/* Header */}
          <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-4 pt-2 pb-5 mb-5 border-b border-[#d9a043]/25">
            <div className="flex flex-col items-center md:items-start text-center md:text-left">
              <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.2em] uppercase text-[#e6b360]">
                <Sparkles className="w-3.5 h-3.5 text-[#ffd966]" />
                <span>{hasEvolution ? 'Rift Evolution Awakened' : 'Arcane Altar Offering'}</span>
              </div>
              <h2
                className="font-display text-2xl sm:text-4xl font-bold tracking-wide text-transparent bg-clip-text mt-1"
                style={{
                  backgroundImage: 'linear-gradient(180deg, #fff4d2 0%, #f0c264 62%, #bd822d 100%)',
                  filter: 'drop-shadow(0 2px 10px rgba(217,160,67,0.28))',
                }}
              >
                Choose an Upgrade
              </h2>
            </div>

            <div className="flex items-center justify-center md:justify-end gap-2.5 shrink-0">
              <button
                onClick={onReroll}
                disabled={snap.rerollsLeft <= 0}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold lumanto-btn-ghost disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#f0c46c]" />
                <span>Reroll</span>
                <span className="font-mono-nums text-[#ffd966]">({snap.rerollsLeft})</span>
              </button>
            </div>
          </div>

          {/* Ornate Arcana Upgrade Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {snap.levelUpChoices.map((choice, idx) => {
              const rarity = RARITY_META[choice.rarity];
              const elMeta = ELEMENT_META[choice.element];
              const isEvo = Boolean(choice.isEvolution);
              const isHeal = choice.kind === 'heal';
              const accent = isEvo ? '#ffd966' : isHeal ? '#ff6f85' : rarity.color;
              const borderCol = isEvo ? '#ffdc6b' : isHeal ? '#ff6f85' : rarity.border;
              const synergy = getChoiceSynergy(choice, snap);
              const maxStars = isEvo ? 1 : 5;
              const currentStars = Math.min(choice.currentLevel, maxStars);
              const nextStar = Math.min(choice.nextLevel, maxStars);

              const ctaLabel = isEvo
                ? 'Awaken Evolution'
                : isHeal
                  ? 'Restore Vitality'
                  : choice.kind === 'move'
                    ? choice.isNew
                      ? 'Inscribe Move'
                      : 'Empower Move'
                    : choice.isNew
                      ? 'Claim Relic'
                      : 'Empower Relic';

              const typeLabel = isEvo
                ? 'Evolution'
                : isHeal
                  ? 'Blessing'
                  : choice.kind === 'move'
                    ? choice.isNew
                      ? 'New Move'
                      : 'Move Upgrade'
                    : choice.isNew
                      ? 'New Relic'
                      : 'Relic Upgrade';

              return (
                <motion.button
                  key={choice.uid}
                  initial={{ opacity: 0, y: 20, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.32, delay: idx * 0.065, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -7, scale: 1.015 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => onSelectUpgrade(choice.uid)}
                  className={`dt-upgrade-card ${isEvo ? 'dt-upgrade-card-evo' : ''} group relative text-left rounded-xl p-[1.5px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd966]`}
                  style={{
                    background: isEvo
                      ? 'linear-gradient(160deg, #fff0a8 0%, #c98c24 45%, #7a4212 100%)'
                      : `linear-gradient(165deg, ${borderCol} 0%, rgba(255,255,255,0.12) 48%, rgba(20,16,22,0.85) 100%)`,
                    boxShadow: isEvo
                      ? '0 14px 40px rgba(0,0,0,0.6), 0 0 36px rgba(255,204,77,0.34)'
                      : `0 12px 32px rgba(0,0,0,0.58), 0 0 22px ${elMeta.softBg}`,
                  }}
                >
                  {/* Shimmer light sweep */}
                  <div className="dt-card-shimmer" />

                  <div
                    className="relative h-full rounded-[10.5px] p-4 sm:p-5 flex flex-col justify-between gap-4 overflow-hidden"
                    style={{
                      background: isEvo
                        ? 'radial-gradient(circle at 50% 18%, rgba(120,76,18,0.68) 0%, rgba(28,19,10,0.96) 56%, rgba(16,11,7,0.99) 100%)'
                        : `radial-gradient(circle at 50% 16%, ${elMeta.softBg} 0%, rgba(17,24,22,0.96) 54%, rgba(10,14,14,0.99) 100%)`,
                    }}
                  >
                    {/* Inner corner filigree */}
                    <FiligreeCorner color={accent} className="top-1.5 left-1.5 opacity-75 group-hover:opacity-100 transition-opacity" />
                    <FiligreeCorner color={accent} className="top-1.5 right-1.5 -scale-x-100 opacity-75 group-hover:opacity-100 transition-opacity" />
                    <FiligreeCorner color={accent} className="bottom-1.5 left-1.5 -scale-y-100 opacity-50 group-hover:opacity-90 transition-opacity" />
                    <FiligreeCorner color={accent} className="bottom-1.5 right-1.5 -scale-100 opacity-50 group-hover:opacity-90 transition-opacity" />

                    {/* Top label row */}
                    <div className="relative flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 font-bold uppercase tracking-[0.14em]" style={{ color: accent }}>
                        {isEvo && <Crown className="w-3.5 h-3.5 fill-[#ffd966] text-[#ffd966]" />}
                        <span>{isEvo ? 'Evolution' : choice.rarity}</span>
                      </div>
                      <span
                        className="font-mono-nums text-[11px] font-bold w-6 h-6 rounded-md flex items-center justify-center border bg-[#0c1211]/80 transition-colors group-hover:text-[#fff3cc]"
                        style={{ borderColor: `${borderCol}88`, color: '#d8cfb8' }}
                      >
                        {idx + 1}
                      </span>
                    </div>

                    {/* Centerpiece Crest Medallion */}
                    <div className="relative flex flex-col items-center text-center pt-1">
                      <div className="relative flex items-center justify-center mb-3.5">
                        {/* Outer aura ring */}
                        <div
                          className="absolute w-20 h-20 rounded-full opacity-55 group-hover:opacity-90 transition-all duration-300 group-hover:scale-110"
                          style={{
                            background: `radial-gradient(circle, ${elMeta.glow}55 0%, transparent 70%)`,
                          }}
                        />
                        {/* Rotating compass bezel */}
                        <svg
                          viewBox="0 0 80 80"
                          aria-hidden="true"
                          className="w-[74px] h-[74px] transition-transform duration-700 ease-out group-hover:rotate-45"
                        >
                          <circle
                            cx="40"
                            cy="40"
                            r="36"
                            fill="none"
                            stroke={accent}
                            strokeOpacity="0.45"
                            strokeWidth="1"
                            strokeDasharray="4 4"
                          />
                          <circle
                            cx="40"
                            cy="40"
                            r="30"
                            fill="rgba(9,13,12,0.88)"
                            stroke={accent}
                            strokeOpacity="0.8"
                            strokeWidth="1.5"
                          />
                          {[0, 90, 180, 270].map((deg) => (
                            <polygon
                              key={deg}
                              points="40,1 43,6 40,8 37,6"
                              fill={accent}
                              transform={`rotate(${deg} 40 40)`}
                            />
                          ))}
                        </svg>
                        <div
                          className="absolute w-12 h-12 rounded-full flex items-center justify-center shadow-inner"
                          style={{
                            background: `radial-gradient(circle at 32% 28%, ${elMeta.glow}66 0%, ${elMeta.softBg} 65%, rgba(6,9,9,0.95) 100%)`,
                            boxShadow: `inset 0 1px 4px rgba(255,255,255,0.22), 0 0 16px ${elMeta.glow}44`,
                          }}
                        >
                          {isHeal ? (
                            <Heart className="w-6 h-6 text-[#ff7389] fill-[#ff4d6d]/60" />
                          ) : (
                            <ElementIcon element={choice.element} className="w-6 h-6 drop-shadow-[0_0_8px_rgba(255,255,255,0.35)]" />
                          )}
                        </div>
                      </div>

                      <div className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#a8a08e] mb-0.5">
                        {typeLabel}
                      </div>
                      <div className="font-display text-lg sm:text-xl font-bold text-[#fff2d2] leading-tight">
                        {choice.name}
                      </div>
                      <div className="text-xs font-medium mt-1" style={{ color: isEvo ? '#ffe07d' : '#e0a94f' }}>
                        {choice.subtitle}
                      </div>

                      {/* Level Star Pips */}
                      {!isHeal && (
                        <div className="flex items-center justify-center gap-1.5 mt-2.5" aria-label={`Level ${choice.nextLevel}`}>
                          {isEvo ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wider uppercase text-[#ffe47a]">
                              <Crown className="w-3.5 h-3.5 fill-[#ffd966]" />
                              Max Ascended Form
                            </span>
                          ) : (
                            Array.from({ length: maxStars }).map((_, starIdx) => {
                              const filled = starIdx < currentStars;
                              const isNext = starIdx === currentStars && nextStar > currentStars;
                              return (
                                <Star
                                  key={starIdx}
                                  className={`w-3.5 h-3.5 transition-transform ${
                                    isNext ? 'dt-star-next' : ''
                                  }`}
                                  style={{
                                    color: filled || isNext ? accent : 'rgba(200,190,168,0.28)',
                                    fill: filled ? accent : isNext ? `${accent}88` : 'transparent',
                                  }}
                                />
                              );
                            })
                          )}
                        </div>
                      )}

                      <p className="text-xs text-[#cfc6b2] mt-3 leading-relaxed">
                        {choice.description}
                      </p>

                      {/* Catalyst / Evolution Synergy Hint */}
                      {synergy && (
                        <div
                          className="mt-3 text-[11px] font-medium flex items-center gap-1.5"
                          style={{ color: synergy.ready ? '#ffe37a' : '#9aa198' }}
                        >
                          <Sparkles className="w-3 h-3 shrink-0" />
                          <span>{synergy.label}</span>
                        </div>
                      )}
                    </div>

                    {/* Footer Action Divider */}
                    <div className="relative pt-3 mt-auto">
                      <div
                        className="h-px w-full mb-2.5"
                        style={{
                          background: `linear-gradient(90deg, transparent 0%, ${accent}aa 50%, transparent 100%)`,
                        }}
                      />
                      <div
                        className="flex items-center justify-center gap-2 text-xs font-display font-bold tracking-[0.14em] uppercase transition-transform duration-200 group-hover:scale-[1.03]"
                        style={{ color: isEvo ? '#fff099' : '#f7d586' }}
                      >
                        <span className="w-1.5 h-1.5 rotate-45" style={{ backgroundColor: accent }} />
                        <span>{ctaLabel}</span>
                        <span className="w-1.5 h-1.5 rotate-45" style={{ backgroundColor: accent }} />
                      </div>
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Compact Current Loadout Strip */}
          {(snap.moves.length > 0 || snap.relics.length > 0) && (
            <div className="mt-5 pt-4 border-t border-[#d9a043]/20 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9e9682] mr-1">
                  Moves
                </span>
                {snap.moves.map((m) => {
                  const def = getMoveById(m.id);
                  const el = ELEMENT_META[def.element];
                  return (
                    <div
                      key={m.id}
                      title={`${def.evolvedName && m.evolved ? def.evolvedName : def.name} Lv.${m.level}`}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-md border bg-[#0d1412]/85"
                      style={{
                        borderColor: m.evolved ? '#ffd966' : `${el.glow}66`,
                      }}
                    >
                      <ElementIcon element={def.element} className="w-3.5 h-3.5" />
                      <span className="font-mono-nums text-[11px] font-semibold text-[#f0e5cc]">
                        {m.evolved ? '★' : m.level}
                      </span>
                    </div>
                  );
                })}
              </div>

              {snap.relics.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9e9682] mr-1">
                    Relics
                  </span>
                  {snap.relics.map((r) => {
                    const def = getRelicById(r.id);
                    const el = ELEMENT_META[def.element];
                    return (
                      <div
                        key={r.id}
                        title={`${def.name} Lv.${r.level}`}
                        className="flex items-center gap-1.5 px-2 py-1 rounded-md border bg-[#0d1412]/85"
                        style={{ borderColor: `${el.glow}55` }}
                      >
                        <ElementIcon element={def.element} className="w-3.5 h-3.5" />
                        <span className="font-mono-nums text-[11px] font-semibold text-[#d9d0bb]">
                          {r.level}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </motion.div>
      </div>
    );
  }

  if (snap.mode === 'CHEST' && snap.chestReward) {
    const reward = snap.chestReward;
    const found = reward.discoveredCreature ? getCreatureById(reward.discoveredCreature.id) : null;
    const dupFound = reward.duplicateCreature ? getCreatureById(reward.duplicateCreature.id) : null;
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060d0a]/78 backdrop-blur-sm pointer-events-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="lumanto-panel rounded-2xl p-6 max-w-md w-full text-center flex flex-col items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#d9a043]/20 border border-[#f0c46c] flex items-center justify-center">
            <Sparkles className="w-7 h-7 text-[#ffd966]" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#f0c46c]">Rift Relic Found</div>
            <h2 className="font-display text-2xl font-bold text-[#f8ecd2] mt-0.5">
              Ancient Treasure Chest
            </h2>
          </div>

          <div className="w-full space-y-2 text-sm">
            <div className="lumanto-card rounded-lg px-4 py-2.5 flex items-center justify-between">
              <span className="text-[#c7bda6]">Essence</span>
              <span className="font-mono-nums font-bold text-[#f5cb66]">+{reward.gold}</span>
            </div>
            {Boolean(reward.crystals && reward.crystals > 0) && (
              <div className="lumanto-card rounded-lg px-4 py-2.5 flex items-center justify-between">
                <span className="text-[#c7bda6]">Crystals</span>
                <span className="font-mono-nums font-bold text-[#7fe3ff]">+{reward.crystals}</span>
              </div>
            )}
            {reward.stones.map((st, i) => (
              <div key={i} className="lumanto-card rounded-lg px-4 py-2.5 flex items-center justify-between">
                <span className="text-[#c7bda6] capitalize">{st.tier} Elemental Stone</span>
                <span className="font-mono-nums font-bold text-[#9de6bc]">+{st.amount}</span>
              </div>
            ))}
            {reward.gearDrop && (
              <div className="lumanto-card rounded-lg px-4 py-2.5 flex items-center justify-between">
                <span className="text-[#c7bda6]">Gear Found</span>
                <span className="font-semibold" style={{ color: RARITY_META[reward.gearDrop.rarity].color }}>
                  {reward.gearDrop.rarity} {reward.gearDrop.name}
                </span>
              </div>
            )}
            {reward.gemDrop && (
              <div className="lumanto-card rounded-lg px-4 py-2.5 flex items-center justify-between">
                <span className="text-[#c7bda6]">Gem Found</span>
                <span className="font-semibold" style={{ color: GEM_META[reward.gemDrop.type].color }}>
                  {GEM_META[reward.gemDrop.type].name} {getRomanTier(reward.gemDrop.tier)}
                </span>
              </div>
            )}
            {reward.bonusUpgrade && (
              <div className="lumanto-card rounded-lg px-4 py-2.5 flex items-center justify-between">
                <span className="text-[#c7bda6]">Bonus Upgrade</span>
                <span className="font-semibold text-[#f8e4a8]">{reward.bonusUpgrade.name}</span>
              </div>
            )}
          </div>

          {found && reward.discoveredCreature && (
            <div className="w-full rounded-xl p-3.5 bg-[#1b362b] border border-[#f0c46c]/55 flex items-center gap-3 text-left">
              <CreatureCanvasIcon creatureId={found.id} shiny={reward.discoveredCreature.shiny} size={52} />
              <div>
                <div className="text-xs font-semibold text-[#ffe066] flex items-center gap-1">
                  <span>{reward.discoveredCreature.shiny ? 'Shiny Creature Tamed!' : 'New Creature Tamed!'}</span>
                  {reward.discoveredCreature.shiny && <Star className="w-3.5 h-3.5 fill-[#ffe066]" />}
                </div>
                <div className="font-display text-base font-bold text-[#f8ecd2]">{found.name}</div>
                <div className="text-xs text-[#9ce0b5]">{found.bonusLabel}</div>
              </div>
            </div>
          )}

          {dupFound && reward.duplicateCreature && (
            <div className="w-full rounded-xl p-3.5 bg-[#0e2230] border border-[#38bdf8]/55 flex items-center gap-3 text-left">
              <CreatureCanvasIcon creatureId={dupFound.id} shiny={reward.duplicateCreature.shiny} size={48} />
              <div>
                <div className="text-xs font-semibold text-[#7fe3ff] flex items-center gap-1">
                  <span>Duplicate Spirit Drop ×{reward.duplicateCreature.count}</span>
                </div>
                <div className="font-display text-base font-bold text-[#f8ecd2]">{dupFound.name}</div>
                <div className="text-xs font-mono-nums text-[#fde68a]">
                  Feed in Companions for +{reward.duplicateCreature.xpValue} XP
                </div>
              </div>
            </div>
          )}

          <button
            onClick={onCloseChest}
            className="lumanto-btn-primary w-full py-3 rounded-xl font-display font-bold text-base cursor-pointer"
          >
            Continue Vigil
          </button>
        </motion.div>
      </div>
    );
  }

  if (snap.mode === 'PAUSED') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060d0a]/72 backdrop-blur-sm pointer-events-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="lumanto-panel rounded-2xl p-6 max-w-sm w-full flex flex-col gap-4"
        >
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold text-[#f8ecd2]">Vigil Paused</h2>
            <p className="text-xs text-[#bfb59f] mt-1 font-mono-nums capitalize">
              {getBiomeById(snap.biomeId).name} · {snap.difficulty} · {formatTime(snap.time)} · Wave {snap.wave}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono-nums">
            <button onClick={onToggleMute} className="lumanto-btn-ghost py-2 px-3 rounded-lg cursor-pointer">
              Audio: {snap.muted ? 'Off' : 'On'}
            </button>
            <button onClick={onToggleAutoAim} className="lumanto-btn-ghost py-2 px-3 rounded-lg cursor-pointer">
              Aim: {snap.autoAim ? 'Auto' : 'Manual'}
            </button>
          </div>

          <div className="flex flex-col gap-2.5 pt-2">
            <button
              onClick={onResume}
              className="lumanto-btn-primary w-full py-3 rounded-xl font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume</span>
            </button>
            <button
              onClick={onRestart}
              className="lumanto-btn-ghost w-full py-2.5 rounded-xl font-semibold cursor-pointer"
            >
              Restart Vigil
            </button>
            <button
              onClick={onReturnToMenu}
              className="lumanto-btn-ghost w-full py-2.5 rounded-xl font-semibold flex items-center justify-center gap-2 text-[#e0b8a6] cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Return to Camp</span>
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if ((snap.mode === 'GAME_OVER' || snap.mode === 'VICTORY') && snap.runSummary) {
    const sum = snap.runSummary;
    const hero = getHeroById(sum.heroId);
    const biome = getBiomeById(sum.biomeId);
    const runScore = computeRunScore({ ...sum, difficulty: sum.difficulty ?? snap.difficulty });

    const handleSubmitScore = async () => {
      if (!cloudUser) return;
      setLbState('saving');
      setLbMessage(null);
      try {
        const res = await submitRunToLeaderboard(cloudUser, { ...sum, difficulty: sum.difficulty ?? snap.difficulty });
        setLbState('saved');
        setLbMessage(
          res.submittedBoards.length > 0
            ? `Ranked ${res.score.toLocaleString()} pts on ${res.submittedBoards.length} board${res.submittedBoards.length > 1 ? 's' : ''}!`
            : `Existing personal best is higher than ${res.score.toLocaleString()} pts.`
        );
      } catch {
        setLbState('error');
        setLbMessage('Could not submit score right now. Ensure your account email is verified.');
      }
    };

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060d0a]/82 backdrop-blur-sm pointer-events-auto overflow-y-auto lumanto-scroll">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="lumanto-panel rounded-2xl p-6 max-w-lg w-full my-auto flex flex-col gap-4"
        >
          <div className="text-center">
            <div className={`text-xs font-semibold capitalize ${sum.victory ? 'text-[#ffd966]' : 'text-[#f08b7d]'}`}>
              {biome.name} · {sum.difficulty ?? snap.difficulty} · {hero.name} the {hero.title}
              {sum.newRecord ? ' · New Record' : ''}
            </div>
            {sum.weeklyModifierName && (
              <div className="text-[11px] font-mono-nums font-bold text-[#c084fc] mt-0.5">
                Weekly Challenge · {sum.weeklyModifierName} ({sum.weeklyWeekKey})
              </div>
            )}
            <h2 className="font-display text-3xl font-bold text-[#f8ecd2] mt-1">
              {sum.victory ? 'Vigil Victorious' : 'Fallen in the Glade'}
            </h2>
            <div className="text-xs font-mono-nums text-[#fde68a] mt-1">
              Run Score: <span className="font-bold">{runScore.toLocaleString()} pts</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="lumanto-card rounded-xl p-3">
              <div className="text-[11px] text-[#afa794]">Time</div>
              <div className="font-mono-nums text-base font-bold text-[#f8ecd2] mt-0.5">
                {formatTime(sum.timeSurvived)}
              </div>
            </div>
            <div className="lumanto-card rounded-xl p-3">
              <div className="text-[11px] text-[#afa794]">Kills</div>
              <div className="font-mono-nums text-base font-bold text-[#f8ecd2] mt-0.5">
                {sum.kills}
              </div>
            </div>
            <div className="lumanto-card rounded-xl p-3">
              <div className="text-[11px] text-[#afa794]">Level</div>
              <div className="font-mono-nums text-base font-bold text-[#f8ecd2] mt-0.5">
                {sum.levelReached}
              </div>
            </div>
            <div className="lumanto-card rounded-xl p-3">
              <div className="text-[11px] text-[#afa794]">Bosses</div>
              <div className="font-mono-nums text-base font-bold text-[#f8ecd2] mt-0.5">
                {sum.bossesDefeated}
              </div>
            </div>
          </div>

          <div className="lumanto-card rounded-xl p-4 flex flex-col gap-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#c7bda6]">Essence Earned</span>
              <span className="font-mono-nums font-bold text-[#f5cb66]">+{sum.essenceEarned}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#c7bda6]">Crystals Earned</span>
              <span className="font-mono-nums font-bold text-[#7fe3ff]">+{sum.crystalsEarned}</span>
            </div>
            {Boolean(sum.companionXpGained && sum.companionXpGained > 0) && (
              <div className="flex items-center justify-between">
                <span className="text-[#c7bda6]">Companion XP</span>
                <span className="font-mono-nums font-bold text-[#86efac]">+{sum.companionXpGained} XP</span>
              </div>
            )}
            <div className="flex items-center justify-between text-xs font-mono-nums text-[#cfc3aa]">
              <span>Elemental Stones</span>
              <span>
                +{sum.stonesEarned.rough} Rough · +{sum.stonesEarned.cut} Cut · +{sum.stonesEarned.pure} Pure
              </span>
            </div>
            {(sum.gearFound.length > 0 || sum.gemsFound.length > 0 || (sum.duplicateDrops?.length ?? 0) > 0) && (
              <div className="flex items-center justify-between text-xs font-mono-nums text-[#b8e0c7] pt-1 border-t border-white/10">
                <span>Loot Stashed</span>
                <span>
                  {sum.gearFound.length} Gear · {sum.gemsFound.length} {sum.gemsFound.length === 1 ? 'Gem' : 'Gems'}
                  {(sum.duplicateDrops?.length ?? 0) > 0
                    ? ` · ${sum.duplicateDrops!.reduce((s, d) => s + d.count, 0)} Dupes`
                    : ''}
                </span>
              </div>
            )}
            {Boolean(sum.newBestiaryIds && sum.newBestiaryIds.length > 0) && (
              <div className="flex items-center justify-between text-xs text-[#fde68a] pt-1 border-t border-white/10">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>New Bestiary Entries</span>
                </span>
                <span className="font-mono-nums font-bold">+{sum.newBestiaryIds!.length} discovered</span>
              </div>
            )}
            {Boolean(sum.bountyProgressSummary && sum.bountyProgressSummary.length > 0) && (
              <div className="pt-1.5 border-t border-white/10 space-y-1">
                <div className="text-[11px] font-semibold text-[#fbbf24] flex items-center gap-1">
                  <ScrollText className="w-3 h-3" />
                  <span>Bounty Progress</span>
                </div>
                {sum.bountyProgressSummary!.map((line, i) => (
                  <div key={i} className="text-xs font-mono-nums text-[#d8e8dc]">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>

          {cloudUser && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => void handleSubmitScore()}
                disabled={lbState === 'saving' || lbState === 'saved'}
                className="w-full py-2.5 px-4 rounded-xl bg-[#1a2f26] hover:bg-[#234134] border border-[#34d399]/45 text-xs font-bold text-[#a7f3d0] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-65 transition-colors"
              >
                {lbState === 'saved' ? <Check className="w-4 h-4" /> : <Trophy className="w-4 h-4 text-[#fbbf24]" />}
                <span>
                  {lbState === 'saving'
                    ? 'Submitting...'
                    : lbState === 'saved'
                      ? 'Submitted to Leaderboard'
                      : 'Submit to Cloud Leaderboard'}
                </span>
              </button>
              {lbMessage && (
                <div className={`text-[11px] text-center ${lbState === 'error' ? 'text-rose-300' : 'text-[#86efac]'}`}>
                  {lbMessage}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={onRestart}
              className="lumanto-btn-primary flex-1 py-3 rounded-xl font-display font-bold text-base cursor-pointer"
            >
              Play Again
            </button>
            <button
              onClick={onReturnToMenu}
              className="lumanto-btn-ghost flex-1 py-3 rounded-xl font-semibold text-sm cursor-pointer"
            >
              Return to Camp
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return null;
}
