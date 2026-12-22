import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Check,
  Crown,
  Diamond,
  Lock,
  MapPin,
  Shield,
  ShieldAlert,
  Skull,
  Sparkles,
  Sword,
  Wind,
  Zap,
} from 'lucide-react';
import {
  BESTIARY_ENTRIES,
  bestiaryRewardKey,
  getBestiaryEntryKills,
  getBestiaryStats,
  type BestiaryEntry,
} from '../game/bestiary';
import { ELEMENT_META } from '../game/data';
import type { PersistentSave } from '../game/types';
import { ElementIcon } from './CreaturePortrait';
import { Bestiary3DPreview } from './Bestiary3DPreview';

interface BestiaryPanelProps {
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
}

type BestiaryFilter = 'all' | 'monsters' | 'elites' | 'rifts' | 'bosses' | 'claimable';

function rankAccent(rank: BestiaryEntry['rank']): string {
  switch (rank) {
    case 'Sovereign Boss':
      return '#ffd966';
    case 'Rift Guardian':
      return '#a78bfa';
    case 'Elite Commander':
      return '#ffb84d';
    case 'Heavy':
      return '#f0a668';
    case 'Stalker':
      return '#c69bff';
    default:
      return '#8fd9ad';
  }
}

function getEntryClaimableCrystals(
  entry: BestiaryEntry,
  kills: number,
  claimed: Set<string>
): number {
  let sum = 0;
  for (const tier of entry.tiers) {
    if (kills >= tier.target && !claimed.has(bestiaryRewardKey(entry.id, tier.index))) {
      sum += tier.crystals;
    }
  }
  return sum;
}

function getNextTierInfo(
  entry: BestiaryEntry,
  kills: number,
  claimed: Set<string>
): { current: number; target: number; pct: number; allClaimed: boolean; ready: boolean } {
  let ready = false;
  for (const tier of entry.tiers) {
    const isClaimed = claimed.has(bestiaryRewardKey(entry.id, tier.index));
    if (!isClaimed && kills >= tier.target) {
      ready = true;
    }
  }
  const nextUnclaimed = entry.tiers.find(
    (t) => !claimed.has(bestiaryRewardKey(entry.id, t.index))
  );
  if (!nextUnclaimed) {
    const finalTarget = entry.tiers[entry.tiers.length - 1]?.target ?? 1;
    return { current: kills, target: finalTarget, pct: 100, allClaimed: true, ready: false };
  }
  const pct = Math.min(100, Math.round((kills / Math.max(1, nextUnclaimed.target)) * 100));
  return {
    current: kills,
    target: nextUnclaimed.target,
    pct,
    allClaimed: false,
    ready,
  };
}

function MonsterCrestGlyph({
  entry,
  discovered,
  size = 'sm',
}: {
  entry: BestiaryEntry;
  discovered: boolean;
  size?: 'sm' | 'lg';
}) {
  const iconCls = size === 'lg' ? 'w-14 h-14' : 'w-6 h-6';
  const strokeColor = discovered ? entry.accent : '#5a635e';
  const fillColor = discovered ? `${entry.color}dd` : '#1a2320';

  if (!discovered) {
    return (
      <div className="relative flex items-center justify-center">
        <Skull className={`${iconCls} text-[#3f4b46]`} />
        <Lock
          className={
            size === 'lg'
              ? 'w-5 h-5 text-[#9ca398] absolute bottom-0 right-0 translate-x-1 translate-y-1 bg-[#0b1512] rounded-full p-0.5'
              : 'w-3 h-3 text-[#9ca398] absolute -bottom-0.5 -right-0.5 bg-[#0b1512] rounded-full p-0.5'
          }
        />
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      className={iconCls}
      aria-hidden="true"
      style={{
        filter: size === 'lg' ? `drop-shadow(0 0 14px ${entry.color}99)` : undefined,
      }}
    >
      {entry.shape === 'slime' && (
        <>
          <path
            d="M12 44 C12 24, 22 14, 32 14 C42 14, 52 24, 52 44 C52 50, 44 52, 32 52 C20 52, 12 50, 12 44 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.5"
          />
          <circle cx="25" cy="34" r="3.2" fill="#0d1714" />
          <circle cx="39" cy="34" r="3.2" fill="#0d1714" />
          <circle cx="24" cy="32.5" r="1.1" fill="#f9f2d8" />
          <circle cx="38" cy="32.5" r="1.1" fill="#f9f2d8" />
        </>
      )}
      {(entry.shape === 'bat' || entry.shape === 'imp') && (
        <>
          <path
            d="M6 26 Q16 14 26 28 L32 18 L38 28 Q48 14 58 26 Q50 38 42 40 L32 48 L22 40 Q14 38 6 26 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="31" r="2.6" fill={strokeColor} />
          <circle cx="37" cy="31" r="2.6" fill={strokeColor} />
        </>
      )}
      {entry.shape === 'mushroom' && (
        <>
          <path
            d="M10 34 C10 18, 22 10, 32 10 C42 10, 54 18, 54 34 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.5"
          />
          <rect
            x="23"
            y="34"
            width="18"
            height="19"
            rx="6"
            fill="#d9c9a3"
            stroke={strokeColor}
            strokeWidth="2"
          />
          <circle cx="24" cy="22" r="3.2" fill={strokeColor} opacity="0.85" />
          <circle cx="39" cy="20" r="2.6" fill={strokeColor} opacity="0.85" />
          <circle cx="32" cy="28" r="2" fill={strokeColor} opacity="0.7" />
        </>
      )}
      {entry.shape === 'beholder' && (
        <>
          <path
            d="M6 32 Q32 8 58 32 Q32 56 6 32 Z"
            fill="#ece3cc"
            stroke={strokeColor}
            strokeWidth="2.6"
          />
          <circle cx="32" cy="32" r="11" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
          <ellipse cx="32" cy="32" rx="4" ry="8.5" fill="#0d1412" />
          <circle cx="28" cy="27" r="2.2" fill="#ffffff" opacity="0.9" />
        </>
      )}
      {entry.shape === 'beetle' && (
        <>
          <ellipse cx="32" cy="35" rx="16" ry="18" fill={fillColor} stroke={strokeColor} strokeWidth="2.5" />
          <path d="M32 17 L32 53" stroke="#0d1412" strokeWidth="2.2" />
          <path d="M22 17 L18 9 M42 17 L46 9" stroke={strokeColor} strokeWidth="2.8" strokeLinecap="round" />
          <path d="M16 30 L8 26 M16 40 L8 44 M48 30 L56 26 M48 40 L56 44" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {entry.shape === 'spider' && (
        <>
          <circle cx="32" cy="34" r="11" fill={fillColor} stroke={strokeColor} strokeWidth="2.4" />
          <path
            d="M22 28 L10 18 M21 34 L8 34 M22 40 L10 50 M42 28 L54 18 M43 34 L56 34 M42 40 L54 50"
            stroke={strokeColor}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="28" cy="31" r="2" fill="#ffe89c" />
          <circle cx="36" cy="31" r="2" fill="#ffe89c" />
          <circle cx="32" cy="35" r="1.4" fill="#ffe89c" />
        </>
      )}
      {entry.shape === 'knight' && (
        <>
          <path
            d="M18 18 L32 10 L46 18 L44 44 L32 54 L20 44 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="22" y="28" width="20" height="5" rx="2" fill="#0d1412" />
          <circle cx="27" cy="30.5" r="1.6" fill={strokeColor} />
          <circle cx="37" cy="30.5" r="1.6" fill={strokeColor} />
          <path d="M32 33 L32 48" stroke={strokeColor} strokeWidth="2" opacity="0.7" />
        </>
      )}
      {entry.shape === 'wisp' && (
        <>
          <path
            d="M32 10 C42 22, 48 30, 44 42 C41 50, 36 52, 32 54 C28 52, 23 50, 20 42 C16 30, 22 22, 32 10 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.4"
          />
          <circle cx="27" cy="34" r="2.6" fill="#f7f2df" />
          <circle cx="37" cy="34" r="2.6" fill="#f7f2df" />
        </>
      )}
      {entry.shape === 'cultist' && (
        <>
          <path
            d="M32 8 L48 28 L52 54 L12 54 L16 28 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M22 28 Q32 36 42 28" fill="#0c1311" />
          <circle cx="28" cy="31" r="2.2" fill={strokeColor} />
          <circle cx="36" cy="31" r="2.2" fill={strokeColor} />
        </>
      )}
      {entry.shape === 'golem' && (
        <>
          <path
            d="M14 22 L24 12 L40 12 L50 22 L48 48 L36 54 L28 54 L16 48 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M20 26 L44 26 M26 38 L38 42" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="26" cy="21" r="2.3" fill={strokeColor} />
          <circle cx="38" cy="21" r="2.3" fill={strokeColor} />
        </>
      )}
      {(entry.shape === 'reaper' || entry.shape === 'seraph') && (
        <>
          <path
            d="M32 10 L44 24 L56 18 L48 38 L44 54 L32 46 L20 54 L16 38 L8 18 L20 24 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="28" cy="28" r="2.2" fill={strokeColor} />
          <circle cx="36" cy="28" r="2.2" fill={strokeColor} />
        </>
      )}
      {entry.shape === 'drake' && (
        <>
          <path
            d="M8 22 L22 18 L32 10 L42 18 L56 22 L46 36 L40 50 L32 42 L24 50 L18 36 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="27" r="2.5" fill="#fff0a6" />
          <circle cx="37" cy="27" r="2.5" fill="#fff0a6" />
        </>
      )}
      {entry.shape === 'boss' && entry.isRiftGuardian && (
        <>
          <circle cx="32" cy="32" r="21" fill="none" stroke={discovered ? '#c084fc' : '#4a5550'} strokeWidth="2.4" strokeDasharray="7 4" />
          <path
            d="M32 9 L46 26 L38 54 L32 45 L26 54 L18 26 Z"
            fill={fillColor}
            stroke={discovered ? '#f0abfc' : strokeColor}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M32 18 L38 32 L32 42 L26 32 Z" fill={discovered ? '#e879f9' : '#303b36'} />
          <circle cx="32" cy="31" r="3" fill={discovered ? '#ffffff' : '#63706a'} />
        </>
      )}
      {entry.shape === 'boss' && !entry.isRiftGuardian && (
        <>
          <path
            d="M12 20 L22 28 L32 8 L42 28 L52 20 L48 44 L32 56 L16 44 Z"
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M22 20 L32 12 L42 20"
            fill="none"
            stroke="#ffe078"
            strokeWidth="2.2"
          />
          <circle cx="25" cy="34" r="3" fill="#ffe89c" />
          <circle cx="39" cy="34" r="3" fill="#ffe89c" />
          <path d="M27 44 L32 47 L37 44" stroke="#ffe89c" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function BestiaryPanel({ save, onUpdateSave }: BestiaryPanelProps) {
  const [filter, setFilter] = useState<BestiaryFilter>('all');
  const [selectedId, setSelectedId] = useState<string>(BESTIARY_ENTRIES[0].id);
  const [toast, setToast] = useState<string | null>(null);

  const claimedSet = useMemo(
    () => new Set(save.claimedBestiaryRewards ?? []),
    [save.claimedBestiaryRewards]
  );

  const stats = useMemo(() => getBestiaryStats(save), [save]);

  const counts = useMemo(() => {
    let monsters = 0;
    let elites = 0;
    let rifts = 0;
    let bosses = 0;
    let claimableEntries = 0;
    let totalClaimableCrystals = 0;
    for (const entry of BESTIARY_ENTRIES) {
      if (entry.isRiftGuardian) rifts += 1;
      else if (entry.isBoss) bosses += 1;
      else if (entry.isElite) elites += 1;
      else monsters += 1;
      const kills = getBestiaryEntryKills(entry.id, save);
      const reward = getEntryClaimableCrystals(entry, kills, claimedSet);
      if (reward > 0) {
        claimableEntries += 1;
        totalClaimableCrystals += reward;
      }
    }
    return { monsters, elites, rifts, bosses, claimableEntries, totalClaimableCrystals };
  }, [save, claimedSet]);

  const filteredEntries = useMemo(() => {
    return BESTIARY_ENTRIES.filter((entry) => {
      if (filter === 'monsters') return !entry.isBoss && !entry.isElite;
      if (filter === 'elites') return Boolean(entry.isElite);
      if (filter === 'rifts') return Boolean(entry.isRiftGuardian);
      if (filter === 'bosses') return entry.isBoss && !entry.isRiftGuardian;
      if (filter === 'claimable') {
        const kills = getBestiaryEntryKills(entry.id, save);
        return getEntryClaimableCrystals(entry, kills, claimedSet) > 0;
      }
      return true;
    });
  }, [filter, save, claimedSet]);

  const selectedEntry = useMemo(() => {
    return (
      filteredEntries.find((e) => e.id === selectedId) ??
      filteredEntries[0] ??
      BESTIARY_ENTRIES.find((e) => e.id === selectedId) ??
      BESTIARY_ENTRIES[0]
    );
  }, [selectedId, filteredEntries]);

  const flashToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const handleClaimTier = (entry: BestiaryEntry, tierIndex: number, crystals: number) => {
    const key = bestiaryRewardKey(entry.id, tierIndex);
    onUpdateSave((prev) => {
      const existing = prev.claimedBestiaryRewards ?? [];
      if (existing.includes(key)) return prev;
      return {
        ...prev,
        crystals: prev.crystals + crystals,
        claimedBestiaryRewards: [...existing, key],
      };
    });
    flashToast(`+${crystals} Crystals claimed`);
  };

  const handleClaimAll = () => {
    if (counts.totalClaimableCrystals <= 0) return;
    let totalAward = 0;
    onUpdateSave((prev) => {
      const existing = new Set(prev.claimedBestiaryRewards ?? []);
      const added: string[] = [];
      let gain = 0;
      for (const entry of BESTIARY_ENTRIES) {
        const kills = getBestiaryEntryKills(entry.id, prev);
        for (const tier of entry.tiers) {
          const key = bestiaryRewardKey(entry.id, tier.index);
          if (kills >= tier.target && !existing.has(key)) {
            existing.add(key);
            added.push(key);
            gain += tier.crystals;
          }
        }
      }
      totalAward = gain;
      if (added.length === 0) return prev;
      return {
        ...prev,
        crystals: prev.crystals + gain,
        claimedBestiaryRewards: [...(prev.claimedBestiaryRewards ?? []), ...added],
      };
    });
    if (totalAward > 0) {
      flashToast(`+${totalAward} Crystals claimed!`);
    }
  };

  const selectedKills = getBestiaryEntryKills(selectedEntry.id, save);
  const selectedDiscovered = selectedKills > 0;
  const selectedElMeta = ELEMENT_META[selectedEntry.element];
  const selectedNext = getNextTierInfo(selectedEntry, selectedKills, claimedSet);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22 }}
      className="flex flex-col gap-5"
    >
      {/* Header Summary Card */}
      <section className="lumanto-panel rounded-2xl p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl border border-[#d9a043]/45 bg-[#193026] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-[#f4cf77]" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-[#f6e8c8] leading-tight">
                Bestiary Codex
              </h2>
              <p className="text-xs text-[#bfb59f] mt-0.5">
                Inspect defeated monsters, Elite Commanders, Rift Guardians, and Final Sovereigns in interactive 360° 3D, study weaknesses, and claim crystal rewards.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {toast && (
              <span className="text-xs font-semibold text-[#7fe3ff] flex items-center gap-1 bg-[#112c33]/85 border border-[#7fe3ff]/40 px-3 py-1.5 rounded-lg">
                <Sparkles className="w-3.5 h-3.5" />
                {toast}
              </span>
            )}
            {counts.totalClaimableCrystals > 0 && (
              <button
                onClick={handleClaimAll}
                className="lumanto-btn-primary px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Diamond className="w-3.5 h-3.5" />
                <span>Claim All (+{counts.totalClaimableCrystals})</span>
              </button>
            )}
          </div>
        </div>

        {/* Codex Stats & Filter Row */}
        <div className="mt-5 pt-4 border-t border-[#d9a043]/15 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 p-1 bg-[#0b1512]/80 rounded-lg border border-[#d9a043]/15">
            {(
              [
                { id: 'all', label: `All (${stats.total})` },
                { id: 'monsters', label: `Monsters (${counts.monsters})` },
                { id: 'elites', label: `Elites (${counts.elites})` },
                { id: 'rifts', label: `Rift Guardians (${counts.rifts})` },
                { id: 'bosses', label: `Sovereigns (${counts.bosses})` },
                {
                  id: 'claimable',
                  label: `Ready (${counts.claimableEntries})`,
                  badge: counts.totalClaimableCrystals,
                },
              ] as Array<{ id: BestiaryFilter; label: string; badge?: number }>
            ).map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => setFilter(opt.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#d9a043]/25 text-[#fae3a7] border border-[#d9a043]/45'
                      : 'text-[#b5ab96] hover:text-[#f3ead8] border border-transparent'
                  }`}
                >
                  <span>{opt.label}</span>
                  {opt.badge && opt.badge > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#7fe3ff] text-[#091c22] font-mono-nums text-[10px] font-bold leading-none">
                      +{opt.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono-nums text-[#d8ccb0]">
            <span>
              <strong className="text-[#f6e8c8]">
                {stats.discovered}/{stats.total}
              </strong>{' '}
              discovered
            </span>
            <span className="text-[#d9a043]/35">·</span>
            <span>
              <strong className="text-[#f6e8c8]">{stats.totalKills.toLocaleString()}</strong> slain
            </span>
            <span className="text-[#d9a043]/35">·</span>
            <span>
              <strong className="text-[#8fd9ad]">
                {stats.claimedTiers}/{stats.totalTiers}
              </strong>{' '}
              milestones
            </span>
            <span className="text-[#d9a043]/35">·</span>
            <span className="text-[#7fe3ff] flex items-center gap-1">
              <Diamond className="w-3.5 h-3.5" />
              {save.crystals}
            </span>
          </div>
        </div>
      </section>

      {/* Master-Detail Codex Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Entry Cards Grid */}
        <section className="lg:col-span-7">
          {filteredEntries.length === 0 ? (
            <div className="lumanto-panel rounded-2xl p-10 text-center">
              <BookOpen className="w-8 h-8 text-[#7a8278] mx-auto mb-2.5" />
              <div className="font-display text-lg font-bold text-[#f3ead8]">
                No milestones ready right now
              </div>
              <p className="text-xs text-[#aba390] mt-1">
                Keep hunting monsters, Elite Commanders, and Sovereign Bosses to unlock new Bestiary crystal rewards.
              </p>
              <button
                onClick={() => setFilter('all')}
                className="mt-4 lumanto-btn-ghost px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Show All Entries
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredEntries.map((entry) => {
                const kills = getBestiaryEntryKills(entry.id, save);
                const discovered = kills > 0;
                const claimable = getEntryClaimableCrystals(entry, kills, claimedSet);
                const next = getNextTierInfo(entry, kills, claimedSet);
                const selected = selectedEntry.id === entry.id;
                const rColor = rankAccent(entry.rank);

                return (
                  <button
                    key={entry.id}
                    onClick={() => setSelectedId(entry.id)}
                    className={`relative text-left rounded-xl p-3.5 border transition-all cursor-pointer flex flex-col gap-3 ${
                      selected
                        ? 'bg-[#1d352b]/95 border-[#f0c46c] shadow-[0_0_22px_rgba(240,196,108,0.18)]'
                        : claimable > 0
                          ? 'bg-[#132924]/90 border-[#7fe3ff]/55 hover:border-[#7fe3ff]'
                          : discovered
                            ? 'lumanto-card lumanto-card-interactive'
                            : 'bg-[#0c1613]/75 border-white/8 hover:border-[#d9a043]/30 opacity-85'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 relative"
                        style={{
                          background: discovered
                            ? `radial-gradient(circle at 35% 30%, ${entry.color}42, #0d1915 85%)`
                            : '#0b1411',
                          borderColor: discovered ? `${entry.color}66` : 'rgba(255,255,255,0.08)',
                        }}
                      >
                        <MonsterCrestGlyph entry={entry} discovered={discovered} size="sm" />
                        {entry.isRiftGuardian && (
                          <Zap className="w-3.5 h-3.5 text-[#a78bfa] fill-[#a78bfa]/30 absolute -top-1.5 -right-1.5 drop-shadow" />
                        )}
                        {entry.isBoss && !entry.isRiftGuardian && (
                          <Crown className="w-3 h-3 text-[#ffd966] fill-[#ffd966]/35 absolute -top-1.5 -right-1.5 drop-shadow" />
                        )}
                        {entry.isElite && !entry.isBoss && (
                          <ShieldAlert className="w-3.5 h-3.5 text-[#ffb84d] fill-[#ffb84d]/25 absolute -top-1.5 -right-1.5 drop-shadow" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[10px] font-semibold tracking-wide uppercase"
                            style={{ color: discovered ? rColor : '#7f8780' }}
                          >
                            {entry.rank}
                          </span>
                          {claimable > 0 ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#7fe3ff] text-[#091c22] font-mono-nums text-[10px] font-bold leading-none shrink-0">
                              <Diamond className="w-2.5 h-2.5" />+{claimable}
                            </span>
                          ) : next.allClaimed ? (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#ffd966]">
                              <Check className="w-3 h-3" />
                              Mastered
                            </span>
                          ) : (
                            <ElementIcon element={entry.element} className="w-3.5 h-3.5 shrink-0" />
                          )}
                        </div>

                        <div
                          className={`font-display text-base font-bold leading-snug truncate mt-0.5 ${
                            discovered ? 'text-[#f6ead0]' : 'text-[#8c948e]'
                          }`}
                        >
                          {discovered ? entry.name : '???'}
                        </div>

                        <div className="text-[11px] text-[#a7b0a6] truncate mt-0.5">
                          {discovered ? entry.habitat : `Habitat: ${entry.habitat}`}
                        </div>
                      </div>
                    </div>

                    {/* Progress bar toward next milestone */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-mono-nums">
                        <span className={discovered ? 'text-[#d9ceb5]' : 'text-[#7b847e]'}>
                          {kills.toLocaleString()} {kills === 1 ? 'kill' : 'kills'}
                        </span>
                        <span
                          className={
                            next.ready
                              ? 'text-[#7fe3ff] font-semibold'
                              : next.allClaimed
                                ? 'text-[#ffd966]'
                                : 'text-[#9ba59d]'
                          }
                        >
                          {next.allClaimed
                            ? 'All tiers claimed'
                            : next.ready
                              ? 'Reward ready'
                              : `${next.current}/${next.target} next`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#09120f] overflow-hidden border border-white/5">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${next.pct}%`,
                            background: next.allClaimed
                              ? 'linear-gradient(90deg, #d9a043, #ffe078)'
                              : next.ready
                                ? 'linear-gradient(90deg, #3ac7eb, #8ef0ff)'
                                : discovered
                                  ? `linear-gradient(90deg, ${entry.color}, ${entry.accent})`
                                  : '#33403a',
                          }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Sticky Dossier Inspector */}
        <aside className="lg:col-span-5 lg:sticky lg:top-0">
          <div className="lumanto-panel rounded-2xl overflow-hidden">
            {/* Interactive 3D Rotating Preview Stage */}
            <Bestiary3DPreview entry={selectedEntry} discovered={selectedDiscovered} />

            {/* Identity Strip */}
            <div className="px-5 pt-4 pb-3 border-b border-[#d9a043]/15 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="text-[11px] font-semibold uppercase tracking-wide"
                    style={{
                      color: selectedDiscovered ? rankAccent(selectedEntry.rank) : '#838c86',
                    }}
                  >
                    {selectedEntry.rank}
                  </span>
                  {selectedDiscovered && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#e8dcc2]">
                      <span className="text-[#d9a043]/40">·</span>
                      <ElementIcon element={selectedEntry.element} className="w-3.5 h-3.5" />
                      <span>{selectedElMeta.name}</span>
                    </span>
                  )}
                </div>

                <h3 className="font-display text-2xl font-bold text-[#f8ecd2] leading-tight mt-0.5 truncate">
                  {selectedDiscovered ? selectedEntry.name : 'Unknown Creature'}
                </h3>

                <div className="flex items-center gap-1.5 text-xs text-[#c2b8a3] mt-1">
                  <MapPin className="w-3.5 h-3.5 text-[#d9a043] shrink-0" />
                  <span className="truncate">{selectedEntry.habitat}</span>
                </div>
              </div>

              <div className="text-right shrink-0 pt-0.5">
                <div className="inline-flex items-center gap-1 text-xs font-mono-nums font-semibold text-[#8fd9ad]">
                  <Skull className="w-3.5 h-3.5" />
                  <span>{selectedKills.toLocaleString()}</span>
                </div>
                <div className="text-[10px] text-[#9aa59d]">
                  {selectedNext.allClaimed ? (
                    <span className="text-[#ffd966] font-semibold">Mastered</span>
                  ) : (
                    'defeated'
                  )}
                </div>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {/* Base Stats */}
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  {
                    label: 'Base HP',
                    val: selectedDiscovered ? selectedEntry.hp.toLocaleString() : '???',
                    icon: Shield,
                    color: '#8fd9ad',
                  },
                  {
                    label: 'Damage',
                    val: selectedDiscovered ? selectedEntry.damage.toLocaleString() : '???',
                    icon: Sword,
                    color: '#f29b7e',
                  },
                  {
                    label: 'Speed',
                    val: selectedDiscovered ? selectedEntry.speed.toString() : '???',
                    icon: Wind,
                    color: '#85d2ff',
                  },
                ].map(({ label, val, icon: StatIcon, color }) => (
                  <div
                    key={label}
                    className="rounded-xl px-3 py-2.5 bg-[#0b1512]/80 border border-white/8"
                  >
                    <div className="flex items-center gap-1 text-[10px] text-[#9ea69c]">
                      <StatIcon className="w-3 h-3" style={{ color }} />
                      <span>{label}</span>
                    </div>
                    <div className="font-mono-nums text-sm font-bold text-[#f3ead8] mt-0.5">
                      {val}
                    </div>
                  </div>
                ))}
              </div>

              {/* Elemental Weaknesses */}
              <div>
                <div className="text-xs font-semibold text-[#e8d9b5] mb-2">
                  Elemental Weaknesses
                </div>
                {selectedDiscovered ? (
                  selectedEntry.weaknesses.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {selectedEntry.weaknesses.map((w) => {
                        const meta = ELEMENT_META[w];
                        return (
                          <span
                            key={w}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border"
                            style={{
                              background: `${meta.color}18`,
                              borderColor: `${meta.color}55`,
                              color: '#f3ead8',
                            }}
                          >
                            <ElementIcon element={w} className="w-3.5 h-3.5" />
                            <span>{meta.name}</span>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#9da79f]">No known elemental vulnerability.</p>
                  )
                ) : (
                  <div className="rounded-lg px-3 py-2 bg-[#0b1512]/70 border border-dashed border-white/10 text-xs text-[#8f9791]">
                    Defeat once to reveal weaknesses.
                  </div>
                )}
              </div>

              {/* Lore Chronicle */}
              <div>
                <div className="text-xs font-semibold text-[#e8d9b5] mb-1.5">Lore Chronicle</div>
                <div className="rounded-xl p-3.5 bg-[#0a1310]/80 border border-[#d9a043]/15">
                  <p
                    className={`text-xs leading-relaxed ${
                      selectedDiscovered ? 'text-[#d8ccb0] italic' : 'text-[#8c948e]'
                    }`}
                  >
                    {selectedDiscovered
                      ? `“${selectedEntry.lore}”`
                      : 'Defeat this creature once in combat to unlock its lore entry.'}
                  </p>
                </div>
              </div>

              {/* Kill-Count Crystal Milestones */}
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-[#e8d9b5]">Kill Milestones</span>
                  <span className="text-[11px] font-mono-nums text-[#7fe3ff] flex items-center gap-1">
                    <Diamond className="w-3 h-3" />
                    Crystal Rewards
                  </span>
                </div>

                <div className="space-y-2.5">
                  {selectedEntry.tiers.map((tier) => {
                    const key = bestiaryRewardKey(selectedEntry.id, tier.index);
                    const claimed = claimedSet.has(key);
                    const reached = selectedKills >= tier.target;
                    const pct = Math.min(100, Math.round((selectedKills / tier.target) * 100));

                    return (
                      <div
                        key={tier.index}
                        className={`rounded-xl p-3 border transition-colors ${
                          claimed
                            ? 'bg-[#12241d]/70 border-[#6ee39a]/25'
                            : reached
                              ? 'bg-[#122c31]/85 border-[#7fe3ff]/55'
                              : 'bg-[#0b1512]/75 border-white/8'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-[#f5ead4]">
                                {tier.label}
                              </span>
                              <span className="text-[11px] font-mono-nums text-[#a8b2a9]">
                                {Math.min(selectedKills, tier.target)} / {tier.target} kills
                              </span>
                            </div>
                          </div>

                          {claimed ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6ee39a] shrink-0">
                              <Check className="w-3.5 h-3.5" />
                              Claimed
                            </span>
                          ) : reached ? (
                            <button
                              onClick={() => handleClaimTier(selectedEntry, tier.index, tier.crystals)}
                              className="lumanto-btn-primary px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <Diamond className="w-3 h-3" />
                              <span>Claim +{tier.crystals}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-mono-nums text-[#7fe3ff]/75 shrink-0">
                              <Diamond className="w-3 h-3" />+{tier.crystals}
                            </span>
                          )}
                        </div>

                        <div className="mt-2 h-1.5 w-full rounded-full bg-[#08100d] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              background: claimed
                                ? '#6ee39a'
                                : reached
                                  ? 'linear-gradient(90deg, #3ac7eb, #8ef0ff)'
                                  : `linear-gradient(90deg, ${selectedEntry.color}, ${selectedEntry.accent})`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </motion.div>
  );
}
