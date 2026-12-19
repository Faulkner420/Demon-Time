import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Award,
  Check,
  Crown,
  Diamond,
  Gem,
  Lock,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  COLLECTIBLE_RELICS,
  FIELD_RELIC_CODEX_BONUS,
  FIELD_RELIC_CODEX_CRYSTAL_COST,
  MAX_EQUIPPED_RELICS,
  computeRelicCollectionBonuses,
  formatRelicBonusList,
  getAchievementProgress,
  getClaimableAchievementCount,
  getMetricValue,
  getTotalAchievementPoints,
  sanitizeEquippedRelics,
} from '../game/achievements';
import { ELEMENT_META, MOVES, RARITY_META, RELICS } from '../game/data';
import { GEM_META, createGearItem, createGem, getRomanTier } from '../game/gearSystem';
import type {
  AchievementCategory,
  AchievementDefinition,
  CollectibleRelicDefinition,
  PersistentSave,
} from '../game/types';
import { ElementIcon } from './CreaturePortrait';
import { RelicLoadoutPanel } from './RelicLoadoutPanel';

export type AchievementsSubTab = 'loadout' | 'achievements' | 'relics';

interface AchievementsRelicsPanelProps {
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
  initialSubTab?: AchievementsSubTab;
}

type CatFilter = 'all' | AchievementCategory;

function formatRelicInRunStat(statKey: string, perLevel: number, unit: string): string {
  if (unit === '%') return `+${Math.round(perLevel * 100)}% per Lv`;
  return `+${perLevel}${unit} per Lv`;
}

export function AchievementsRelicsPanel({
  save,
  onUpdateSave,
  initialSubTab = 'achievements',
}: AchievementsRelicsPanelProps) {
  const [subTab, setSubTab] = useState<AchievementsSubTab>(initialSubTab);
  const [category, setCategory] = useState<CatFilter>('all');
  const [notice, setNotice] = useState<string | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 4200);
  };

  const claimedSet = new Set(save.claimedAchievements ?? []);
  const unlockedCollectibles = new Set(save.unlockedCollectibles ?? []);
  const discoveredFieldRelics = new Set(save.discoveredRelics ?? []);
  const equippedRelics = sanitizeEquippedRelics(save);
  const equippedRelicSet = new Set(equippedRelics);

  const claimableCount = getClaimableAchievementCount(save);
  const points = getTotalAchievementPoints(save);
  const passiveTotals = computeRelicCollectionBonuses(save);
  const passiveRows = formatRelicBonusList(passiveTotals);

  const awardAchievementIntoSave = (prev: PersistentSave, ach: AchievementDefinition): { next: PersistentSave; summary: string } => {
    const prevClaimed = prev.claimedAchievements ?? [];
    if (prevClaimed.includes(ach.id) || getMetricValue(ach.metric, prev) < ach.target) {
      return { next: prev, summary: '' };
    }
    const nextStones = { ...prev.stones };
    const nextGems = [...prev.gemBag];
    const nextGear = [...prev.gearBag];
    const parts: string[] = [`+${ach.rewards.crystals} Crystals`, `+${ach.rewards.essence} Essence`];

    if (ach.rewards.stoneTier && ach.rewards.stoneAmount) {
      nextStones[ach.rewards.stoneTier] = (nextStones[ach.rewards.stoneTier] ?? 0) + ach.rewards.stoneAmount;
      parts.push(`+${ach.rewards.stoneAmount} ${ach.rewards.stoneTier}`);
    }
    if (ach.rewards.gemTier) {
      const gem = createGem(undefined, ach.rewards.gemTier);
      nextGems.push(gem);
      parts.push(`${GEM_META[gem.type].name} ${getRomanTier(gem.tier)}`);
    }
    if (ach.rewards.gearRarity) {
      const item = createGearItem({ rarity: ach.rewards.gearRarity });
      nextGear.push(item);
      parts.push(`${item.rarity} ${item.name}`);
    }

    return {
      next: {
        ...prev,
        crystals: prev.crystals + ach.rewards.crystals,
        essence: prev.essence + ach.rewards.essence,
        stones: nextStones,
        gemBag: nextGems,
        gearBag: nextGear,
        claimedAchievements: [...prevClaimed, ach.id],
      },
      summary: parts.join(' · '),
    };
  };

  const handleClaim = (ach: AchievementDefinition) => {
    let summary = '';
    onUpdateSave((prev) => {
      const res = awardAchievementIntoSave(prev, ach);
      summary = res.summary;
      return res.next;
    });
    if (summary) flash(`Claimed ${ach.title}: ${summary}`);
  };

  const handleClaimAll = () => {
    let count = 0;
    let totalCrystals = 0;
    let totalEssence = 0;
    onUpdateSave((prev) => {
      let cur = prev;
      for (const ach of ACHIEVEMENTS) {
        const res = awardAchievementIntoSave(cur, ach);
        if (res.next !== cur) {
          cur = res.next;
          count += 1;
          totalCrystals += ach.rewards.crystals;
          totalEssence += ach.rewards.essence;
        }
      }
      return cur;
    });
    if (count > 0) {
      flash(`Claimed ${count} ${count === 1 ? 'milestone' : 'milestones'}: +${totalCrystals} Crystals · +${totalEssence} Essence`);
    }
  };

  const handleClaimCollectibleByChallenge = (relic: CollectibleRelicDefinition) => {
    onUpdateSave((prev) => {
      const list = prev.unlockedCollectibles ?? [];
      if (list.includes(relic.id)) return prev;
      if (getMetricValue(relic.unlockMetric, prev) < relic.unlockTarget) return prev;
      return {
        ...prev,
        unlockedCollectibles: [...list, relic.id],
      };
    });
    flash(`Unlocked ${relic.name} (${relic.bonusLabel})!`);
  };

  const handleUnlockCollectibleWithCrystals = (relic: CollectibleRelicDefinition) => {
    if (save.crystals < relic.crystalCost) return;
    onUpdateSave((prev) => {
      const list = prev.unlockedCollectibles ?? [];
      if (list.includes(relic.id) || prev.crystals < relic.crystalCost) return prev;
      return {
        ...prev,
        crystals: prev.crystals - relic.crystalCost,
        unlockedCollectibles: [...list, relic.id],
      };
    });
    flash(`Forged ${relic.name} with Crystals (${relic.bonusLabel})!`);
  };

  const handleUnlockFieldRelicCodex = (relicId: string, name: string) => {
    if (save.crystals < FIELD_RELIC_CODEX_CRYSTAL_COST) return;
    onUpdateSave((prev) => {
      const list = prev.discoveredRelics ?? [];
      if (list.includes(relicId) || prev.crystals < FIELD_RELIC_CODEX_CRYSTAL_COST) return prev;
      return {
        ...prev,
        crystals: prev.crystals - FIELD_RELIC_CODEX_CRYSTAL_COST,
        discoveredRelics: [...list, relicId],
      };
    });
    const bonus = FIELD_RELIC_CODEX_BONUS[relicId]?.label ?? '';
    flash(`Cataloged ${name}${bonus ? ` (${bonus})` : ''}!`);
  };

  const handleToggleEquipRelic = (relicId: string, name: string) => {
    let feedback = '';
    onUpdateSave((prev) => {
      const cur = sanitizeEquippedRelics(prev);
      if (cur.includes(relicId)) {
        feedback = `Unequipped ${name}`;
        return { ...prev, equippedRelics: cur.filter((id) => id !== relicId) };
      }
      if (cur.length >= MAX_EQUIPPED_RELICS) {
        feedback = `All ${MAX_EQUIPPED_RELICS} loadout slots are full — open Relic Loadout to swap.`;
        return prev;
      }
      feedback = `Equipped ${name} (${cur.length + 1}/${MAX_EQUIPPED_RELICS})`;
      return { ...prev, equippedRelics: [...cur, relicId] };
    });
    if (feedback) flash(feedback);
  };

  const filteredAchievements = ACHIEVEMENTS.filter((a) => category === 'all' || a.category === category);

  const readyCollectibles = COLLECTIBLE_RELICS.filter(
    (r) => !unlockedCollectibles.has(r.id) && getMetricValue(r.unlockMetric, save) >= r.unlockTarget
  ).length;

  return (
    <motion.div
      key="achievements"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="lumanto-panel rounded-2xl p-5 md:p-6 max-w-6xl mx-auto flex flex-col gap-5"
    >
      {/* Header & Overview */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#d9a043]/15">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#d9a043] font-semibold">
            <Trophy className="w-4 h-4" />
            <span>Hall of Legends</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#f6e8c8] mt-0.5">Achievements & Relics</h2>
          <p className="text-xs text-[#bfb59f] mt-1">
            Claim milestone rewards for combat feats and unlock permanent Relic passives through challenges or Crystals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-nums">
          <div className="lumanto-card rounded-lg px-3 py-2 flex items-center gap-1.5 text-[#ffd966]">
            <Award className="w-3.5 h-3.5" />
            <span>
              {points.earned}/{points.total} pts
            </span>
          </div>
          <div className="lumanto-card rounded-lg px-3 py-2 flex items-center gap-1.5 text-[#7fe3ff]">
            <Diamond className="w-3.5 h-3.5" />
            <span>{save.crystals} Crystals</span>
          </div>
          <div className="lumanto-card rounded-lg px-3 py-2 text-[#a6e0bc]">
            {unlockedCollectibles.size}/{COLLECTIBLE_RELICS.length} Trophy · {discoveredFieldRelics.size}/{RELICS.length} Field
          </div>
        </div>
      </div>

      {/* Active Permanent Relic Bonus Strip */}
      <div className="lumanto-card rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#e8d9b5]">
          <Crown className="w-4 h-4 text-[#f0c46c]" />
          <span>Equipped Relic Perks ({equippedRelics.length}/{MAX_EQUIPPED_RELICS})</span>
        </div>
        {passiveRows.length === 0 ? (
          <button
            onClick={() => setSubTab('loadout')}
            className="text-xs text-[#f0cf82] hover:text-[#ffe08a] cursor-pointer"
          >
            Equip up to {MAX_EQUIPPED_RELICS} collected relics for active combat perks →
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-nums">
            {passiveRows.map((row) => (
              <span
                key={row.key}
                className="px-2.5 py-1 rounded-md bg-[#132920] border border-[#6ee09a]/35 text-[#8ce8b2]"
              >
                {row.value} {row.label}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0b1512]/80 border border-[#d9a043]/20 text-xs">
          <button
            onClick={() => setSubTab('loadout')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold cursor-pointer transition-colors ${
              subTab === 'loadout'
                ? 'bg-[#d9a043]/25 text-[#fae3a7] border border-[#d9a043]/50'
                : 'text-[#b5ab96] hover:text-[#f3ead8]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Relic Loadout ({equippedRelics.length}/{MAX_EQUIPPED_RELICS})</span>
          </button>
          <button
            onClick={() => setSubTab('achievements')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold cursor-pointer transition-colors ${
              subTab === 'achievements'
                ? 'bg-[#d9a043]/25 text-[#fae3a7] border border-[#d9a043]/50'
                : 'text-[#b5ab96] hover:text-[#f3ead8]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Achievements ({claimedSet.size}/{ACHIEVEMENTS.length})</span>
            {claimableCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#ffd966] text-[#141a14] font-mono-nums text-[10px] font-bold leading-none">
                {claimableCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setSubTab('relics')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold cursor-pointer transition-colors ${
              subTab === 'relics'
                ? 'bg-[#d9a043]/25 text-[#fae3a7] border border-[#d9a043]/50'
                : 'text-[#b5ab96] hover:text-[#f3ead8]'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span>Relics Collection ({unlockedCollectibles.size + discoveredFieldRelics.size}/{COLLECTIBLE_RELICS.length + RELICS.length})</span>
            {readyCollectibles > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#6ee09a] text-[#0e1a13] font-mono-nums text-[10px] font-bold leading-none">
                {readyCollectibles}
              </span>
            )}
          </button>
        </div>

        {subTab === 'achievements' && claimableCount > 1 && (
          <button
            onClick={handleClaimAll}
            className="lumanto-btn-primary px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Claim All ({claimableCount})</span>
          </button>
        )}
      </div>

      {notice && (
        <div className="rounded-xl px-4 py-2.5 bg-[#1b3a2e]/90 border border-[#6ee09a]/50 text-xs text-[#dcffe9] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#ffd966] shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* RELIC LOADOUT EQUIP SCREEN */}
      {subTab === 'loadout' && (
        <RelicLoadoutPanel
          save={save}
          onUpdateSave={onUpdateSave}
          onOpenCollection={() => setSubTab('relics')}
        />
      )}

      {/* ACHIEVEMENTS VIEW */}
      {subTab === 'achievements' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              { id: 'all' as CatFilter, label: 'All' },
              { id: 'combat' as CatFilter, label: 'Combat' },
              { id: 'bosses' as CatFilter, label: 'Bosses & Elites' },
              { id: 'exploration' as CatFilter, label: 'Exploration' },
              { id: 'mastery' as CatFilter, label: 'Mastery' },
            ].map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer transition-colors ${
                  category === c.id
                    ? 'bg-[#223b31] border-[#f0c46c] text-[#f8ecd2]'
                    : 'lumanto-card text-[#b5ab96] hover:text-[#f3ead8]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredAchievements.map((ach) => {
              const progress = getAchievementProgress(ach, save);
              const pct = Math.min(100, Math.round((progress / Math.max(1, ach.target)) * 100));
              const claimed = claimedSet.has(ach.id);
              const ready = !claimed && progress >= ach.target;
              const rarity = RARITY_META[ach.rarity];

              return (
                <div
                  key={ach.id}
                  className={`rounded-xl p-4 border flex flex-col justify-between gap-3 transition-all ${
                    ready
                      ? 'bg-[#1a342a]/95 border-[#f0c46c] shadow-[0_0_22px_rgba(240,196,108,0.18)]'
                      : claimed
                        ? 'bg-[#0e1915]/68 border-white/10 opacity-75'
                        : 'lumanto-card'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: `${rarity.color}77`,
                            background: `radial-gradient(circle, ${rarity.glow}, rgba(8,14,12,0.92))`,
                            color: rarity.color,
                          }}
                        >
                          {claimed ? <Check className="w-5 h-5 text-[#6ee09a]" /> : <Trophy className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold flex items-center gap-1.5" style={{ color: rarity.color }}>
                            <span>{ach.rarity}</span>
                            <span className="text-white/25">·</span>
                            <span className="text-[#c7bda6] font-mono-nums">{ach.points} pts</span>
                          </div>
                          <h3 className="font-display text-base font-bold text-[#f8ecd2] truncate">{ach.title}</h3>
                          <p className="text-xs text-[#bfb59f] mt-0.5 leading-snug">{ach.description}</p>
                        </div>
                      </div>

                      <span
                        className={`font-mono-nums text-xs font-semibold shrink-0 ${
                          claimed ? 'text-[#6ee09a]' : ready ? 'text-[#ffd966]' : 'text-[#cfc3aa]'
                        }`}
                      >
                        {claimed ? 'Done' : `${pct}%`}
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="mt-3">
                      <div className="h-2 rounded-full bg-[#09120f] border border-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            background: claimed
                              ? 'linear-gradient(90deg, #43a36f, #6ee09a)'
                              : ready
                                ? 'linear-gradient(90deg, #d99732, #ffe066)'
                                : `linear-gradient(90deg, #2d7a5e, ${rarity.color})`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono-nums text-[#aaa18f] mt-1">
                        <span>Progress</span>
                        <span>
                          {progress.toLocaleString()} / {ach.target.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Rewards & Claim */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-white/10">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-nums">
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#0b1719] border border-[#52b8ff]/35 text-[#8ce7ff]">
                        <Diamond className="w-3 h-3" />+{ach.rewards.crystals}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#16190e] border border-[#d9a043]/35 text-[#f5cb66]">
                        +{ach.rewards.essence} Ess
                      </span>
                      {ach.rewards.stoneTier && ach.rewards.stoneAmount && (
                        <span className="px-2 py-0.5 rounded bg-[#111e18] border border-[#6ee09a]/35 text-[#a0e8be] capitalize">
                          +{ach.rewards.stoneAmount} {ach.rewards.stoneTier}
                        </span>
                      )}
                      {ach.rewards.gemTier && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#1a1324] border border-[#c27dff]/40 text-[#dfb3ff]">
                          <Gem className="w-3 h-3" />
                          Tier {getRomanTier(ach.rewards.gemTier)}
                        </span>
                      )}
                      {ach.rewards.gearRarity && (
                        <span
                          className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#141714] border"
                          style={{
                            borderColor: `${RARITY_META[ach.rewards.gearRarity].color}66`,
                            color: RARITY_META[ach.rewards.gearRarity].color,
                          }}
                        >
                          <Shield className="w-3 h-3" />
                          {ach.rewards.gearRarity}
                        </span>
                      )}
                    </div>

                    {claimed ? (
                      <span className="text-xs font-semibold text-[#6ee09a] px-2">Claimed</span>
                    ) : ready ? (
                      <button
                        onClick={() => handleClaim(ach)}
                        className="lumanto-btn-primary px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Claim
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#8f8878]">Locked</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* RELICS COLLECTION VIEW */}
      {subTab === 'relics' && (
        <div className="space-y-6">
          {/* Sacred Trophy Relics */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-bold text-[#f6e8c8]">Sacred Trophy Relics</h3>
                <p className="text-xs text-[#bfb59f]">
                  Complete each combat challenge to unlock free, or awaken early using Crystals. All bonuses stack permanently.
                </p>
              </div>
              <span className="text-xs font-mono-nums text-[#d9a043]">
                {unlockedCollectibles.size}/{COLLECTIBLE_RELICS.length} awakened
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {COLLECTIBLE_RELICS.map((relic) => {
                const owned = unlockedCollectibles.has(relic.id);
                const curVal = getMetricValue(relic.unlockMetric, save);
                const challengeReady = !owned && curVal >= relic.unlockTarget;
                const canBuy = !owned && save.crystals >= relic.crystalCost;
                const rarity = RARITY_META[relic.rarity];
                const elMeta = ELEMENT_META[relic.element];

                return (
                  <div
                    key={relic.id}
                    className={`rounded-xl p-4 border flex flex-col justify-between gap-3 transition-all ${
                      owned
                        ? 'bg-[#193329]/92 border-[#f0c46c]/75 shadow-[0_0_20px_rgba(240,196,108,0.14)]'
                        : challengeReady
                          ? 'bg-[#1b362b]/92 border-[#6ee09a] shadow-[0_0_20px_rgba(110,224,154,0.16)]'
                          : 'lumanto-card'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold" style={{ color: rarity.color }}>
                          {relic.rarity}
                        </span>
                        <ElementIcon element={relic.element} className="w-4 h-4" />
                      </div>

                      <div className="flex flex-col items-center text-center pt-1">
                        <div
                          className={`w-14 h-14 rounded-full border-2 flex items-center justify-center mb-2 transition-opacity ${
                            owned ? 'opacity-100' : 'opacity-65'
                          }`}
                          style={{
                            borderColor: owned ? elMeta.color : 'rgba(200,190,170,0.28)',
                            background: owned
                              ? `radial-gradient(circle, ${elMeta.glow}, rgba(8,14,12,0.92))`
                              : 'radial-gradient(circle, rgba(25,35,32,0.7), rgba(8,12,11,0.95))',
                            boxShadow: owned ? `0 0 18px ${elMeta.glow}` : undefined,
                          }}
                        >
                          {owned ? (
                            <ElementIcon element={relic.element} className="w-7 h-7" />
                          ) : (
                            <Lock className="w-5 h-5 text-[#9c9482]" />
                          )}
                        </div>
                        <div className="font-display text-base font-bold text-[#f8ecd2] leading-tight">
                          {relic.name}
                        </div>
                        <div className="text-[11px] font-semibold text-[#8ce8b2] mt-1 font-mono-nums">
                          {relic.bonusLabel}
                        </div>
                        <p className="text-[11px] text-[#aea694] mt-1.5 leading-snug">{relic.lore}</p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/10 space-y-1.5">
                      {owned ? (
                        <button
                          onClick={() => handleToggleEquipRelic(relic.id, relic.name)}
                          className={`w-full py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                            equippedRelicSet.has(relic.id)
                              ? 'bg-[#d9a043]/25 border border-[#f0c46c] text-[#fff0c2]'
                              : 'lumanto-btn-ghost text-[#8ce8b2]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 text-[#6ee09a]" />
                          <span>{equippedRelicSet.has(relic.id) ? 'Equipped (Remove)' : 'Equip to Loadout'}</span>
                        </button>
                      ) : challengeReady ? (
                        <button
                          onClick={() => handleClaimCollectibleByChallenge(relic)}
                          className="lumanto-btn-primary w-full py-2 rounded-lg text-xs font-bold cursor-pointer"
                        >
                          Claim Free
                        </button>
                      ) : (
                        <>
                          <div className="flex items-center justify-between text-[10px] font-mono-nums text-[#aea694]">
                            <span className="truncate">{relic.unlockLabel}</span>
                            <span className="shrink-0 ml-1">
                              {Math.min(curVal, relic.unlockTarget)}/{relic.unlockTarget}
                            </span>
                          </div>
                          <button
                            onClick={() => handleUnlockCollectibleWithCrystals(relic)}
                            disabled={!canBuy}
                            className={`w-full py-1.5 rounded-lg text-[11px] font-bold font-mono-nums flex items-center justify-center gap-1 ${
                              canBuy
                                ? 'bg-[#173342] hover:bg-[#1f4659] border border-[#52b8ff]/60 text-[#9cebff] cursor-pointer'
                                : 'bg-white/5 border border-white/10 text-[#7d786b] cursor-not-allowed'
                            }`}
                          >
                            <Diamond className="w-3 h-3" />
                            <span>Unlock · {relic.crystalCost} Crystals</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* In-Run Field Relics Codex */}
          <section className="space-y-3 pt-4 border-t border-[#d9a043]/15">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-bold text-[#f6e8c8]">Field Relics Codex</h3>
                <p className="text-xs text-[#bfb59f]">
                  Pick up these relics during a Vigil run to evolve moves—discovering each grants a permanent codex bonus.
                </p>
              </div>
              <span className="text-xs font-mono-nums text-[#d9a043]">
                {discoveredFieldRelics.size}/{RELICS.length} cataloged
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {RELICS.map((relic) => {
                const discovered = discoveredFieldRelics.has(relic.id);
                const rarity = RARITY_META[relic.rarity];
                const codexBonus = FIELD_RELIC_CODEX_BONUS[relic.id]?.label;
                const pairedMove = MOVES.find((m) => m.catalystRelicId === relic.id);
                const canBuy = !discovered && save.crystals >= FIELD_RELIC_CODEX_CRYSTAL_COST;

                return (
                  <div
                    key={relic.id}
                    className={`rounded-xl p-3.5 border flex flex-col justify-between gap-2.5 ${
                      discovered ? 'bg-[#12261f]/90 border-[#d9a043]/45' : 'lumanto-card opacity-85'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <ElementIcon element={relic.element} className="w-4 h-4 shrink-0" />
                          <span className="text-sm font-semibold text-[#f5ead4] truncate">{relic.name}</span>
                        </div>
                        <span className="text-[10px] font-semibold shrink-0" style={{ color: rarity.color }}>
                          {relic.rarity}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#b8b09c] leading-snug">{relic.description}</p>
                      <div className="text-[11px] font-mono-nums text-[#d9c9a3]">
                        In-Run: {formatRelicInRunStat(relic.statKey, relic.perLevel, relic.unit)}
                      </div>
                      {pairedMove && (
                        <div className="text-[10px] text-[#f0cf82]">
                          Evolves: {pairedMove.name} → {pairedMove.evolvedName}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-white/10">
                      {discovered ? (
                        <button
                          onClick={() => handleToggleEquipRelic(relic.id, relic.name)}
                          className={`w-full py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-between px-2.5 cursor-pointer transition-colors ${
                            equippedRelicSet.has(relic.id)
                              ? 'bg-[#d9a043]/25 border border-[#f0c46c] text-[#fff0c2]'
                              : 'lumanto-btn-ghost text-[#dcffe9]'
                          }`}
                        >
                          <span className="flex items-center gap-1">
                            <Check className="w-3 h-3 text-[#6ee09a]" />
                            {equippedRelicSet.has(relic.id) ? 'Equipped' : 'Equip'}
                          </span>
                          {codexBonus && <span className="font-mono-nums text-[#8ce8b2]">{codexBonus}</span>}
                        </button>
                      ) : (
                        <button
                          onClick={() => handleUnlockFieldRelicCodex(relic.id, relic.name)}
                          disabled={!canBuy}
                          className={`w-full py-1.5 rounded-lg text-[10px] font-bold font-mono-nums flex items-center justify-center gap-1 ${
                            canBuy
                              ? 'bg-[#173342] hover:bg-[#1f4659] border border-[#52b8ff]/55 text-[#9cebff] cursor-pointer'
                              : 'bg-white/5 border border-white/10 text-[#7d786b] cursor-not-allowed'
                          }`}
                        >
                          <Diamond className="w-3 h-3" />
                          <span>Catalog · {FIELD_RELIC_CODEX_CRYSTAL_COST} Crystals</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </motion.div>
  );
}
