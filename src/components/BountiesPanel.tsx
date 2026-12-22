import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Clock,
  Coins,
  Crown,
  Diamond,
  Gem,
  Hourglass,
  Package,
  ScrollText,
  Shield,
  ShieldAlert,
  Skull,
  Sparkles,
  Swords,
} from 'lucide-react';
import { RARITY_META } from '../game/data';
import {
  GEM_META,
  createGearItem,
  createGem,
  ensureDailyBounties,
  getRomanTier,
  getTimeUntilDailyReset,
} from '../game/gearSystem';
import type { DailyBountyQuest, PersistentSave } from '../game/types';

interface BountiesPanelProps {
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
}

function formatProgress(quest: DailyBountyQuest): string {
  if (quest.metric === 'surviveSec') {
    const curM = Math.floor(quest.progress / 60);
    const curS = Math.floor(quest.progress % 60);
    const tgtM = Math.floor(quest.target / 60);
    const tgtS = Math.floor(quest.target % 60);
    return `${curM}:${curS.toString().padStart(2, '0')} / ${tgtM}:${tgtS.toString().padStart(2, '0')}`;
  }
  return `${quest.progress.toLocaleString()} / ${quest.target.toLocaleString()}`;
}

function getMetricMeta(metric: DailyBountyQuest['metric']) {
  switch (metric) {
    case 'kills':
      return { icon: Skull, label: 'Slayer Contract', accent: '#f97316' };
    case 'elites':
      return { icon: ShieldAlert, label: 'Elite Hunt', accent: '#c084fc' };
    case 'bosses':
      return { icon: Crown, label: 'Sovereign Trial', accent: '#fbbf24' };
    case 'chests':
      return { icon: Package, label: 'Treasure Seeker', accent: '#38bdf8' };
    case 'surviveSec':
      return { icon: Hourglass, label: 'Endurance Vigil', accent: '#34d399' };
    case 'runs':
      return { icon: Swords, label: 'Expedition Duty', accent: '#f43f5e' };
    default:
      return { icon: Sparkles, label: 'Ascension Pact', accent: '#a78bfa' };
  }
}

export function BountiesPanel({ save, onUpdateSave }: BountiesPanelProps) {
  const [resetLabel, setResetLabel] = useState(() => getTimeUntilDailyReset());
  const [claimedNotice, setClaimedNotice] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setResetLabel(getTimeUntilDailyReset());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!claimedNotice) return;
    const t = window.setTimeout(() => setClaimedNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [claimedNotice]);

  const synced = ensureDailyBounties(save);
  const bounties = synced.dailyBounties;
  const completedCount = bounties.filter((q) => q.progress >= q.target).length;
  const claimable = bounties.filter((q) => q.progress >= q.target && !q.claimed);
  const claimableCount = claimable.length;
  const overallPct = Math.round(
    (completedCount / Math.max(1, bounties.length)) * 100
  );

  const applyClaim = (questIds: string[]) => {
    if (questIds.length === 0) return;
    let summary = '';
    onUpdateSave((prev) => {
      const fresh = ensureDailyBounties(prev);
      const idSet = new Set(questIds);
      const nextStones = { ...fresh.stones };
      const nextGems = [...fresh.gemBag];
      const nextGear = [...fresh.gearBag];
      let totalCrystals = 0;
      let totalEssence = 0;
      let claimedAny = 0;
      const bonusParts: string[] = [];

      const nextBounties = fresh.dailyBounties.map((q) => {
        if (!idSet.has(q.id) || q.claimed || q.progress < q.target) return q;
        claimedAny += 1;
        totalCrystals += q.rewards.crystals;
        totalEssence += q.rewards.essence;
        if (q.rewards.stoneTier && q.rewards.stoneAmount) {
          nextStones[q.rewards.stoneTier] = (nextStones[q.rewards.stoneTier] ?? 0) + q.rewards.stoneAmount;
          bonusParts.push(`+${q.rewards.stoneAmount} ${q.rewards.stoneTier} stone`);
        }
        if (q.rewards.gemTier) {
          const gem = createGem(undefined, q.rewards.gemTier);
          nextGems.push(gem);
          bonusParts.push(`${GEM_META[gem.type].name} ${getRomanTier(gem.tier)}`);
        }
        if (q.rewards.gearRarity) {
          const item = createGearItem({ rarity: q.rewards.gearRarity });
          nextGear.push(item);
          bonusParts.push(`${item.rarity} ${item.name}`);
        }
        return { ...q, claimed: true };
      });

      if (claimedAny === 0) return fresh;

      const summaryParts = [
        `+${totalCrystals.toLocaleString()} Crystals`,
        `+${totalEssence.toLocaleString()} Essence`,
        ...bonusParts,
      ];
      summary = summaryParts.join(' · ');

      return {
        ...fresh,
        crystals: fresh.crystals + totalCrystals,
        essence: fresh.essence + totalEssence,
        stones: nextStones,
        gemBag: nextGems,
        gearBag: nextGear,
        dailyBounties: nextBounties,
      };
    });

    if (summary) {
      setClaimedNotice(
        questIds.length > 1 ? `Claimed ${questIds.length} contracts: ${summary}` : `Claimed: ${summary}`
      );
    }
  };

  return (
    <motion.div
      key="bounties"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="relative max-w-6xl mx-auto rounded-2xl overflow-hidden border border-[#d9a043]/30 shadow-[0_24px_70px_rgba(0,0,0,0.62)]"
      style={{
        background:
          'linear-gradient(165deg, rgba(16, 18, 22, 0.96) 0%, rgba(11, 16, 15, 0.97) 55%, rgba(17, 13, 12, 0.98) 100%)',
      }}
    >
      {/* Top gilded accent line */}
      <div
        className="h-[3px] w-full"
        style={{
          background:
            'linear-gradient(90deg, rgba(217,160,67,0.12) 0%, #f59e0b 25%, #fde68a 50%, #f59e0b 75%, rgba(217,160,67,0.12) 100%)',
        }}
      />

      {/* Corner metallic flourishes */}
      <div className="pointer-events-none absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-[#fbbf24]/45 rounded-tl-sm" />
      <div className="pointer-events-none absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-[#fbbf24]/45 rounded-tr-sm" />
      <div className="pointer-events-none absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-[#fbbf24]/35 rounded-bl-sm" />
      <div className="pointer-events-none absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-[#fbbf24]/35 rounded-br-sm" />

      <div className="p-5 sm:p-7">
        {/* Ornate Guild Contract Header */}
        <div className="flex flex-wrap items-start justify-between gap-5 pb-5 mb-5 border-b border-[#d9a043]/20">
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.14em] uppercase text-[#fbbf24]">
              <ScrollText className="w-4 h-4" />
              <span>Guild Vigil Contract Board</span>
            </div>
            <h2 className="font-display text-3xl sm:text-[34px] font-extrabold tracking-tight text-[#fff5dc] leading-none">
              Daily Bounties
            </h2>
            <p className="text-xs sm:text-[13px] text-[#c4b89f] leading-relaxed">
              Accept daily hunting contracts across any realm to earn bonus Gold Essence, Crystals, forging stones, gems, and rare forged gear.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-nums">
            <div className="px-3.5 py-2 rounded-lg bg-[#0d1419] border border-[#38bdf8]/35 text-[#8ce7ff] flex items-center gap-1.5 shadow-inner">
              <Diamond className="w-3.5 h-3.5" />
              <span className="font-semibold">{save.crystals.toLocaleString()}</span>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-[#19150b] border border-[#fbbf24]/35 text-[#fde68a] flex items-center gap-1.5 shadow-inner">
              <Coins className="w-3.5 h-3.5" />
              <span className="font-semibold">{save.essence.toLocaleString()}</span>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-[#141114] border border-white/15 text-[#e6d7b4] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#fbbf24]" />
              <span>Resets in {resetLabel}</span>
            </div>
          </div>
        </div>

        {/* Claim Feedback Banner */}
        <AnimatePresence>
          {claimedNotice && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mb-5 rounded-xl px-4 py-3 bg-gradient-to-r from-[#173628] via-[#1c4030] to-[#173628] border border-[#6ee09a]/55 text-xs sm:text-[13px] text-[#e1ffed] flex items-center gap-2.5 shadow-[0_0_24px_rgba(52,211,153,0.18)]"
            >
              <Sparkles className="w-4 h-4 text-[#ffd966] shrink-0" />
              <span className="font-medium">{claimedNotice}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Daily Progress Summary Strip */}
        <div className="mb-5 rounded-xl p-4 bg-black/35 border border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div className="flex-1 min-w-[220px] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#e6d7b4]">
                Daily Contracts Completed:{' '}
                <strong className="font-mono-nums text-[#fde68a]">
                  {completedCount} / {bounties.length}
                </strong>
              </span>
              <span className="font-mono-nums text-[11px] text-[#b9ae98]">{overallPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#090d0c] border border-white/10 overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                style={{
                  background: 'linear-gradient(90deg, #b45309 0%, #f59e0b 55%, #fde047 100%)',
                  boxShadow: '0 0 12px rgba(245,158,11,0.45)',
                }}
                initial={{ width: 0 }}
                animate={{ width: `${overallPct}%` }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            {claimableCount > 0 ? (
              <button
                type="button"
                onClick={() => applyClaim(claimable.map((q) => q.id))}
                className="px-5 py-2.5 rounded-lg font-display text-xs sm:text-sm font-bold tracking-wide text-[#1a1003] cursor-pointer transition-all hover:brightness-110 active:scale-[0.98] flex items-center gap-2 shadow-[0_6px_22px_rgba(245,158,11,0.35)]"
                style={{
                  background: 'linear-gradient(135deg, #fde68a 0%, #f59e0b 55%, #d97706 100%)',
                }}
              >
                <Sparkles className="w-4 h-4" />
                <span>{claimableCount > 1 ? `Claim All (${claimableCount})` : 'Claim Reward'}</span>
              </button>
            ) : (
              <span className="text-xs text-[#9c927d] font-medium">
                {completedCount === bounties.length ? 'All contracts claimed today' : 'Hunt to unlock rewards'}
              </span>
            )}
          </div>
        </div>

        {/* Contract Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bounties.map((quest, index) => {
            const pct = Math.min(100, Math.round((quest.progress / Math.max(1, quest.target)) * 100));
            const ready = quest.progress >= quest.target && !quest.claimed;
            const meta = getMetricMeta(quest.metric);
            const MetricIcon = meta.icon;
            const gearRarityColor = quest.rewards.gearRarity
              ? RARITY_META[quest.rewards.gearRarity].color
              : undefined;

            return (
              <motion.div
                key={quest.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.04 }}
                className={`relative rounded-xl overflow-hidden border flex flex-col justify-between transition-all ${
                  ready
                    ? 'border-[#fbbf24] shadow-[0_0_28px_rgba(251,191,36,0.20)]'
                    : quest.claimed
                      ? 'border-white/[0.08] opacity-70'
                      : 'border-white/[0.11] hover:border-[#d9a043]/45'
                }`}
                style={{
                  background: ready
                    ? 'linear-gradient(155deg, rgba(42, 34, 14, 0.96) 0%, rgba(16, 28, 22, 0.96) 100%)'
                    : quest.claimed
                      ? 'rgba(12, 16, 15, 0.78)'
                      : 'linear-gradient(155deg, rgba(22, 24, 28, 0.94) 0%, rgba(13, 18, 17, 0.96) 100%)',
                }}
              >
                {/* Left Accent Spine */}
                <div
                  className="absolute left-0 top-0 bottom-0 w-1"
                  style={{
                    background: quest.claimed ? '#34d399' : ready ? '#fbbf24' : meta.accent,
                  }}
                />

                <div className="p-4 sm:p-5 pl-5 sm:pl-6 flex-1 flex flex-col justify-between gap-4">
                  {/* Top Row: Contract Crest + Title + Progress Pct */}
                  <div className="flex items-start gap-3.5">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
                      style={{
                        background: `radial-gradient(circle at 30% 25%, ${
                          quest.claimed ? '#34d399' : meta.accent
                        }33 0%, rgba(8,10,14,0.92) 78%)`,
                        borderColor: `${quest.claimed ? '#34d399' : meta.accent}55`,
                      }}
                    >
                      {quest.claimed ? (
                        <Check className="w-5 h-5 text-[#6ee7b7]" />
                      ) : (
                        <MetricIcon className="w-5 h-5" style={{ color: ready ? '#fde68a' : meta.accent }} />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[10px] font-semibold uppercase tracking-[0.14em]"
                          style={{ color: quest.claimed ? '#6ee7b7' : ready ? '#fde68a' : meta.accent }}
                        >
                          {meta.label}
                        </span>
                        <span
                          className={`font-mono-nums text-xs font-bold shrink-0 ${
                            quest.claimed ? 'text-[#6ee7b7]' : ready ? 'text-[#fde047]' : 'text-[#d9cbb0]'
                          }`}
                        >
                          {quest.claimed ? 'Completed' : `${pct}%`}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#fff4d8] leading-snug mt-0.5">
                        {quest.title}
                      </h3>
                      <p className="text-xs text-[#bfb59f] mt-1 leading-relaxed">
                        {quest.description}
                      </p>
                    </div>
                  </div>

                  {/* Progress Track */}
                  <div>
                    <div className="h-2.5 rounded-full bg-black/65 border border-white/10 overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{
                          background: quest.claimed
                            ? 'linear-gradient(90deg, #059669, #6ee7b7)'
                            : ready
                              ? 'linear-gradient(90deg, #d97706, #fbbf24, #fef08a)'
                              : `linear-gradient(90deg, ${meta.accent}aa, ${meta.accent})`,
                          boxShadow: ready ? '0 0 12px rgba(251,191,36,0.55)' : undefined,
                        }}
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.4, ease: 'easeOut' }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono-nums text-[#b5aa95] mt-1.5">
                      <span>{ready ? 'Ready to turn in' : quest.claimed ? 'Reward collected' : 'Progress'}</span>
                      <span className="text-[#ebe0c8] font-semibold">{formatProgress(quest)}</span>
                    </div>
                  </div>
                </div>

                {/* Hairline Reward Footer */}
                <div className="px-4 sm:px-5 pl-5 sm:pl-6 py-3 bg-black/35 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] font-mono-nums font-medium">
                    <span className="inline-flex items-center gap-1 text-[#7dd3fc]">
                      <Diamond className="w-3.5 h-3.5" />+{quest.rewards.crystals}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#fde68a]">
                      <Coins className="w-3.5 h-3.5" />+{quest.rewards.essence} Ess
                    </span>
                    {quest.rewards.stoneTier && quest.rewards.stoneAmount && (
                      <span className="text-[#86efac] capitalize">
                        +{quest.rewards.stoneAmount} {quest.rewards.stoneTier}
                      </span>
                    )}
                    {quest.rewards.gemTier && (
                      <span className="inline-flex items-center gap-1 text-[#d8b4fe]">
                        <Gem className="w-3.5 h-3.5" />
                        Tier {getRomanTier(quest.rewards.gemTier)} Gem
                      </span>
                    )}
                    {quest.rewards.gearRarity && (
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: gearRarityColor }}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        {quest.rewards.gearRarity} Gear
                      </span>
                    )}
                  </div>

                  {quest.claimed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6ee7b7]">
                      <Check className="w-3.5 h-3.5" />
                      Claimed
                    </span>
                  ) : ready ? (
                    <button
                      type="button"
                      onClick={() => applyClaim([quest.id])}
                      className="px-4 py-1.5 rounded-lg text-xs font-extrabold tracking-wide text-[#1a1003] cursor-pointer transition-all hover:brightness-110 active:scale-[0.97] shadow-[0_0_16px_rgba(251,191,36,0.38)]"
                      style={{
                        background: 'linear-gradient(135deg, #fde68a 0%, #f59e0b 65%, #d97706 100%)',
                      }}
                    >
                      Claim
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-[#8f8776]">In Progress</span>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
