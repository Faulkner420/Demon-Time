import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Clock, Diamond, Gem, ScrollText, Shield, Sparkles } from 'lucide-react';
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
  return `${quest.progress} / ${quest.target}`;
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
    const t = window.setTimeout(() => setClaimedNotice(null), 4200);
    return () => window.clearTimeout(t);
  }, [claimedNotice]);

  const synced = ensureDailyBounties(save);
  const bounties = synced.dailyBounties;
  const completedCount = bounties.filter((q) => q.progress >= q.target).length;
  const claimableCount = bounties.filter((q) => q.progress >= q.target && !q.claimed).length;

  const handleClaim = (questId: string) => {
    let summary = '';
    onUpdateSave((prev) => {
      const fresh = ensureDailyBounties(prev);
      const q = fresh.dailyBounties.find((b) => b.id === questId);
      if (!q || q.claimed || q.progress < q.target) return fresh;

      const nextStones = { ...fresh.stones };
      const nextGems = [...fresh.gemBag];
      const nextGear = [...fresh.gearBag];
      const parts: string[] = [];

      parts.push(`+${q.rewards.crystals} Crystals`);
      parts.push(`+${q.rewards.essence} Essence`);

      if (q.rewards.stoneTier && q.rewards.stoneAmount) {
        nextStones[q.rewards.stoneTier] = (nextStones[q.rewards.stoneTier] ?? 0) + q.rewards.stoneAmount;
        parts.push(`+${q.rewards.stoneAmount} ${q.rewards.stoneTier} stone`);
      }

      if (q.rewards.gemTier) {
        const gem = createGem(undefined, q.rewards.gemTier);
        nextGems.push(gem);
        parts.push(`${GEM_META[gem.type].name} ${getRomanTier(gem.tier)}`);
      }

      if (q.rewards.gearRarity) {
        const item = createGearItem({ rarity: q.rewards.gearRarity });
        nextGear.push(item);
        parts.push(`${item.rarity} ${item.name}`);
      }

      summary = parts.join(' · ');

      return {
        ...fresh,
        crystals: fresh.crystals + q.rewards.crystals,
        essence: fresh.essence + q.rewards.essence,
        stones: nextStones,
        gemBag: nextGems,
        gearBag: nextGear,
        dailyBounties: fresh.dailyBounties.map((b) => (b.id === questId ? { ...b, claimed: true } : b)),
      };
    });

    if (summary) {
      setClaimedNotice(`Claimed: ${summary}`);
    }
  };

  return (
    <motion.div
      key="bounties"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="lumanto-panel rounded-2xl p-5 md:p-6 max-w-5xl mx-auto"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 mb-5 pb-4 border-b border-[#d9a043]/15">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#d9a043] font-semibold">
            <ScrollText className="w-4 h-4" />
            <span>Daily Vigil Board</span>
          </div>
          <h2 className="font-display text-2xl font-bold text-[#f6e8c8] mt-0.5">Daily Bounties</h2>
          <p className="text-xs text-[#bfb59f] mt-1">
            Complete hunting contracts across any region to earn Crystals, Essence, gems, and rare gear.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-nums">
          <div className="lumanto-card rounded-lg px-3 py-2 flex items-center gap-1.5 text-[#7fe3ff]">
            <Diamond className="w-3.5 h-3.5" />
            <span>{save.crystals} Crystals</span>
          </div>
          <div className="lumanto-card rounded-lg px-3 py-2 flex items-center gap-1.5 text-[#e6d7b4]">
            <Clock className="w-3.5 h-3.5 text-[#d9a043]" />
            <span>Resets in {resetLabel}</span>
          </div>
        </div>
      </div>

      {claimedNotice && (
        <div className="mb-4 rounded-xl px-4 py-2.5 bg-[#1b3a2e]/90 border border-[#6ee09a]/50 text-xs text-[#dcffe9] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#ffd966] shrink-0" />
          <span>{claimedNotice}</span>
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-[#c7bda6] mb-3 px-0.5">
        <span>
          Completed today: <strong className="text-[#f6e8c8] font-mono-nums">{completedCount}/{bounties.length}</strong>
        </span>
        {claimableCount > 0 && (
          <span className="text-[#ffd966] font-semibold">
            {claimableCount} {claimableCount === 1 ? 'reward' : 'rewards'} ready to claim
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bounties.map((quest) => {
          const pct = Math.min(100, Math.round((quest.progress / Math.max(1, quest.target)) * 100));
          const ready = quest.progress >= quest.target && !quest.claimed;
          const gearRarityColor = quest.rewards.gearRarity ? RARITY_META[quest.rewards.gearRarity].color : undefined;

          return (
            <div
              key={quest.id}
              className={`rounded-xl p-4 border flex flex-col justify-between gap-4 transition-all ${
                ready
                  ? 'bg-[#1a342a]/95 border-[#f0c46c] shadow-[0_0_24px_rgba(240,196,108,0.18)]'
                  : quest.claimed
                    ? 'bg-[#0e1915]/65 border-white/10 opacity-70'
                    : 'lumanto-card'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-bold text-[#f8ecd2] flex items-center gap-2">
                      <span>{quest.title}</span>
                      {quest.claimed && <Check className="w-4 h-4 text-[#6ee09a] shrink-0" />}
                    </h3>
                    <p className="text-xs text-[#bfb59f] mt-0.5 leading-relaxed">{quest.description}</p>
                  </div>
                  <span
                    className={`font-mono-nums text-xs font-semibold shrink-0 ${
                      quest.claimed ? 'text-[#6ee09a]' : ready ? 'text-[#ffd966]' : 'text-[#d9cbb0]'
                    }`}
                  >
                    {quest.claimed ? 'Done' : `${pct}%`}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="mt-3">
                  <div className="h-2 rounded-full bg-[#09120f] border border-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        background: quest.claimed
                          ? 'linear-gradient(90deg, #43a36f, #6ee09a)'
                          : ready
                            ? 'linear-gradient(90deg, #d99732, #ffe066)'
                            : 'linear-gradient(90deg, #2d7a5e, #66c99a)',
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-nums text-[#aaa18f] mt-1.5">
                    <span>Progress</span>
                    <span>{formatProgress(quest)}</span>
                  </div>
                </div>
              </div>

              {/* Rewards & Claim */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-nums">
                  <span className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#0b1719] border border-[#52b8ff]/35 text-[#8ce7ff]">
                    <Diamond className="w-3 h-3" />+{quest.rewards.crystals}
                  </span>
                  <span className="px-2 py-1 rounded-md bg-[#16190e] border border-[#d9a043]/35 text-[#f5cb66]">
                    +{quest.rewards.essence} Ess
                  </span>
                  {quest.rewards.stoneTier && quest.rewards.stoneAmount && (
                    <span className="px-2 py-1 rounded-md bg-[#111e18] border border-[#6ee09a]/35 text-[#a0e8be] capitalize">
                      +{quest.rewards.stoneAmount} {quest.rewards.stoneTier}
                    </span>
                  )}
                  {quest.rewards.gemTier && (
                    <span className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#1a1324] border border-[#c27dff]/40 text-[#dfb3ff]">
                      <Gem className="w-3 h-3" />
                      Tier {getRomanTier(quest.rewards.gemTier)}
                    </span>
                  )}
                  {quest.rewards.gearRarity && (
                    <span
                      className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#141714] border"
                      style={{
                        borderColor: `${gearRarityColor}66`,
                        color: gearRarityColor,
                      }}
                    >
                      <Shield className="w-3 h-3" />
                      {quest.rewards.gearRarity}
                    </span>
                  )}
                </div>

                {quest.claimed ? (
                  <span className="text-xs font-semibold text-[#6ee09a] px-3 py-1.5">Claimed</span>
                ) : ready ? (
                  <button
                    onClick={() => handleClaim(quest.id)}
                    className="lumanto-btn-primary px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    Claim
                  </button>
                ) : (
                  <span className="text-[11px] font-medium text-[#9a9281] px-2 py-1">In Progress</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
