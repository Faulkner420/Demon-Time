import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Backpack,
  Crown,
  Footprints,
  Gem,
  Hammer,
  Shield,
  Sparkles,
  Sword,
  Trash2,
} from 'lucide-react';
import { RARITY_META } from '../game/data';
import {
  GEAR_SLOTS,
  GEAR_SLOT_META,
  GEM_META,
  computeEquippedGearTotals,
  formatGearStats,
  formatGemBonus,
  getGearEffectiveStats,
  getGearSalvageValue,
  getRomanTier,
} from '../game/gearSystem';
import type { GearItem, GearSlot, GearStats, GemItem, PersistentSave } from '../game/types';

const STAT_META: { key: keyof GearStats; label: string; pct: boolean }[] = [
  { key: 'power', label: 'Power', pct: true },
  { key: 'maxHp', label: 'Max HP', pct: false },
  { key: 'armor', label: 'Armor', pct: false },
  { key: 'moveSpeed', label: 'Move', pct: true },
  { key: 'critChance', label: 'Crit', pct: true },
  { key: 'cooldownReduction', label: 'CDR', pct: true },
];

function scoreGearItem(item: GearItem): number {
  const s = getGearEffectiveStats(item, true);
  return (
    (s.power ?? 0) * 1000 +
    (s.critChance ?? 0) * 900 +
    (s.cooldownReduction ?? 0) * 850 +
    (s.moveSpeed ?? 0) * 520 +
    (s.maxHp ?? 0) * 1.8 +
    (s.armor ?? 0) * 14
  );
}

function getGearDeltas(candidate: GearItem, equipped?: GearItem): { key: string; label: string; positive: boolean }[] {
  const next = getGearEffectiveStats(candidate, true);
  const cur = equipped ? getGearEffectiveStats(equipped, true) : {};
  const out: { key: string; label: string; positive: boolean }[] = [];
  for (const meta of STAT_META) {
    const diff = (next[meta.key] ?? 0) - (cur[meta.key] ?? 0);
    if (meta.pct) {
      const pct = Math.round(diff * 100);
      if (pct !== 0) {
        out.push({ key: meta.key, label: `${pct > 0 ? '+' : ''}${pct}% ${meta.label}`, positive: pct > 0 });
      }
    } else {
      const val = Math.round(diff);
      if (val !== 0) {
        out.push({ key: meta.key, label: `${val > 0 ? '+' : ''}${val} ${meta.label}`, positive: val > 0 });
      }
    }
  }
  return out;
}

interface GearBagPanelProps {
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
  onOpenForge: (gearUid?: string) => void;
}

type BagFilter = 'all' | 'gear' | 'gems';

function SlotIcon({ slot, className = 'w-4 h-4' }: { slot: GearSlot; className?: string }) {
  switch (slot) {
    case 'weapon':
      return <Sword className={className} />;
    case 'armor':
      return <Shield className={className} />;
    case 'helm':
      return <Crown className={className} />;
    case 'ring':
      return <Gem className={className} />;
    case 'amulet':
      return <Gem className={className} />;
    case 'boots':
      return <Footprints className={className} />;
  }
}

export function GearBagPanel({ save, onUpdateSave, onOpenForge }: GearBagPanelProps) {
  const [filter, setFilter] = useState<BagFilter>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmSalvageLow, setConfirmSalvageLow] = useState(false);

  const equippedUids = new Set(Object.values(save.equippedGear).filter(Boolean) as string[]);
  const equippedBySlot: Partial<Record<GearSlot, GearItem>> = {};
  for (const slot of GEAR_SLOTS) {
    const uid = save.equippedGear[slot];
    if (uid) {
      const found = save.gearBag.find((g) => g.uid === uid);
      if (found) equippedBySlot[slot] = found;
    }
  }
  const unequippedGear = save.gearBag.filter((g) => !equippedUids.has(g.uid));
  const lowRarityGear = unequippedGear.filter((g) => g.rarity === 'Common' || g.rarity === 'Uncommon');
  const upgradeCount = GEAR_SLOTS.reduce((acc, slot) => {
    const cur = equippedBySlot[slot];
    const curScore = cur ? scoreGearItem(cur) : -1;
    const better = unequippedGear.some((g) => g.slot === slot && scoreGearItem(g) > curScore + 0.01);
    return acc + (better ? 1 : 0);
  }, 0);
  const totals = computeEquippedGearTotals(save);
  const totalRows = formatGearStats(totals);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  const handleEquip = (item: GearItem) => {
    onUpdateSave((prev) => ({
      ...prev,
      equippedGear: {
        ...prev.equippedGear,
        [item.slot]: item.uid,
      },
    }));
    flash(`Equipped ${item.name}`);
  };

  const handleUnequip = (slot: GearSlot) => {
    onUpdateSave((prev) => {
      const nextEq = { ...prev.equippedGear };
      delete nextEq[slot];
      return { ...prev, equippedGear: nextEq };
    });
  };

  const handleSalvage = (item: GearItem) => {
    const val = getGearSalvageValue(item);
    onUpdateSave((prev) => {
      if (Object.values(prev.equippedGear).includes(item.uid)) return prev;
      const recoveredGems: GemItem[] = item.sockets.filter((g): g is GemItem => Boolean(g));
      return {
        ...prev,
        essence: prev.essence + val.essence,
        crystals: prev.crystals + val.crystals,
        gearBag: prev.gearBag.filter((g) => g.uid !== item.uid),
        gemBag: [...prev.gemBag, ...recoveredGems],
      };
    });
    const gemCount = item.sockets.filter(Boolean).length;
    flash(
      `Salvaged ${item.name}: +${val.essence} Essence, +${val.crystals} Crystals${
        gemCount > 0 ? ` (${gemCount} gem${gemCount > 1 ? 's' : ''} returned)` : ''
      }`
    );
  };

  const handleEquipBest = () => {
    let swapped = 0;
    onUpdateSave((prev) => {
      const nextEq = { ...prev.equippedGear };
      for (const slot of GEAR_SLOTS) {
        const curUid = nextEq[slot];
        const curItem = curUid ? prev.gearBag.find((g) => g.uid === curUid) : undefined;
        let best = curItem;
        let bestScore = curItem ? scoreGearItem(curItem) : -1;
        for (const candidate of prev.gearBag) {
          if (candidate.slot !== slot) continue;
          const sc = scoreGearItem(candidate);
          if (sc > bestScore + 0.01) {
            best = candidate;
            bestScore = sc;
          }
        }
        if (best && best.uid !== curUid) {
          nextEq[slot] = best.uid;
          swapped += 1;
        }
      }
      if (swapped === 0) return prev;
      return { ...prev, equippedGear: nextEq };
    });
    setConfirmSalvageLow(false);
    flash(
      swapped > 0
        ? `Equipped ${swapped} stronger gear upgrade${swapped > 1 ? 's' : ''}!`
        : 'Already wearing your strongest gear in every slot.'
    );
  };

  const handleSalvageLow = () => {
    if (lowRarityGear.length === 0) return;
    if (!confirmSalvageLow) {
      setConfirmSalvageLow(true);
      return;
    }
    let totalEss = 0;
    let totalCry = 0;
    let gemsReturned = 0;
    onUpdateSave((prev) => {
      const eqSet = new Set(Object.values(prev.equippedGear).filter(Boolean) as string[]);
      const toSalvage = prev.gearBag.filter(
        (g) => !eqSet.has(g.uid) && (g.rarity === 'Common' || g.rarity === 'Uncommon')
      );
      if (toSalvage.length === 0) return prev;
      const salvageIds = new Set(toSalvage.map((g) => g.uid));
      const recoveredGems: GemItem[] = [];
      for (const item of toSalvage) {
        const val = getGearSalvageValue(item);
        totalEss += val.essence;
        totalCry += val.crystals;
        for (const gm of item.sockets) {
          if (gm) {
            recoveredGems.push(gm);
            gemsReturned += 1;
          }
        }
      }
      return {
        ...prev,
        essence: prev.essence + totalEss,
        crystals: prev.crystals + totalCry,
        gearBag: prev.gearBag.filter((g) => !salvageIds.has(g.uid)),
        gemBag: [...prev.gemBag, ...recoveredGems],
      };
    });
    setConfirmSalvageLow(false);
    flash(
      `Salvaged ${lowRarityGear.length} Common/Uncommon piece${lowRarityGear.length > 1 ? 's' : ''}: +${totalEss} Essence, +${totalCry} Crystals${
        gemsReturned > 0 ? ` (${gemsReturned} gem${gemsReturned > 1 ? 's' : ''} returned)` : ''
      }`
    );
  };

  const sortedGems = [...save.gemBag].sort((a, b) => {
    if (a.type !== b.type) return a.type.localeCompare(b.type);
    return b.tier - a.tier;
  });

  return (
    <motion.div
      key="gear"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {/* Left: Equipped Gear & Stat Totals */}
      <section className="lg:col-span-5 lumanto-panel rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs text-[#d9a043] font-semibold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Active Loadout</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#f6e8c8]">Equipped Gear</h2>
          </div>
          <button
            onClick={() => onOpenForge()}
            className="lumanto-btn-ghost px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Hammer className="w-3.5 h-3.5 text-[#f0c46c]" />
            <span>Forge & Gems</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
          {GEAR_SLOTS.map((slot) => {
            const uid = save.equippedGear[slot];
            const item = uid ? save.gearBag.find((g) => g.uid === uid) : undefined;
            const slotMeta = GEAR_SLOT_META[slot];

            if (!item) {
              return (
                <div
                  key={slot}
                  className="rounded-xl p-3 border border-dashed border-white/15 bg-[#0a1310]/60 flex items-center gap-3 text-[#8f8878]"
                >
                  <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                    <SlotIcon slot={slot} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">{slotMeta.label}</div>
                    <div className="text-[11px] text-[#736d60]">Empty slot</div>
                  </div>
                </div>
              );
            }

            const rarity = RARITY_META[item.rarity];
            const stats = formatGearStats(getGearEffectiveStats(item, true));

            return (
              <div
                key={slot}
                className="rounded-xl p-3 border bg-[#12221c]/90 flex flex-col gap-2"
                style={{ borderColor: `${rarity.border}99` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border"
                      style={{
                        borderColor: `${rarity.color}88`,
                        background: `radial-gradient(circle, ${rarity.color}26, rgba(8,14,12,0.9))`,
                        color: rarity.color,
                      }}
                    >
                      <SlotIcon slot={slot} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#f6ead0] truncate">
                        {item.name}
                        {item.level > 0 && (
                          <span className="ml-1.5 font-mono-nums text-[#ffd966]">+{item.level}</span>
                        )}
                      </div>
                      <div className="text-[11px] flex items-center gap-1.5" style={{ color: rarity.color }}>
                        <span>{item.rarity}</span>
                        <span className="text-white/25">·</span>
                        <span className="text-[#b8b09c]">{slotMeta.label}</span>
                      </div>
                    </div>
                  </div>

                  {/* Socket pips */}
                  <div className="flex items-center gap-1 shrink-0 pt-1">
                    {item.sockets.map((gem, idx) => (
                      <span
                        key={idx}
                        title={gem ? `${GEM_META[gem.type].name} ${getRomanTier(gem.tier)} (${formatGemBonus(gem)})` : 'Empty socket'}
                        className="w-3 h-3 rounded-full border"
                        style={
                          gem
                            ? {
                                backgroundColor: GEM_META[gem.type].color,
                                borderColor: '#fff5dd',
                                boxShadow: `0 0 6px ${GEM_META[gem.type].glow}`,
                              }
                            : {
                                backgroundColor: 'rgba(6, 12, 10, 0.8)',
                                borderColor: 'rgba(217, 160, 67, 0.4)',
                              }
                        }
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-nums text-[#a6e0bc]">
                  {stats.map((st) => (
                    <span key={st.key}>
                      {st.value} {st.label}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1.5 border-t border-white/10">
                  <button
                    onClick={() => onOpenForge(item.uid)}
                    className="flex-1 py-1.5 px-2.5 rounded-md lumanto-btn-ghost text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Hammer className="w-3 h-3 text-[#f0c46c]" />
                    <span>Upgrade / Socket</span>
                  </button>
                  <button
                    onClick={() => handleUnequip(slot)}
                    className="py-1.5 px-3 rounded-md text-[11px] font-medium text-[#cfc5b0] hover:text-[#fff3d2] bg-white/5 hover:bg-white/10 cursor-pointer"
                  >
                    Unequip
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Combined Stat Bonuses */}
        <div className="pt-3 border-t border-[#d9a043]/15">
          <div className="text-xs font-semibold text-[#e8d9b5] mb-2">Total Gear & Gem Bonuses</div>
          {totalRows.length === 0 ? (
            <div className="text-xs text-[#9c9482]">Equip gear pieces or socket gems to empower your hero.</div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {totalRows.map((row) => (
                <div
                  key={row.key}
                  className="lumanto-card rounded-lg px-3 py-2 flex items-center justify-between text-xs font-mono-nums"
                >
                  <span className="text-[#bfb59f]">{row.label}</span>
                  <span className="text-[#7ee3a8] font-bold">{row.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Right: Bag Inventory (Gear + Gems) */}
      <section className="lg:col-span-7 lumanto-panel rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[#d9a043] font-semibold flex items-center gap-1.5">
              <Backpack className="w-3.5 h-3.5" />
              <span>Inventory Stash</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#f6e8c8]">Bag</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleEquipBest}
              disabled={upgradeCount === 0}
              className="lumanto-btn-primary px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{upgradeCount > 0 ? `Equip Best (${upgradeCount})` : 'Equip Best'}</span>
            </button>

            <button
              type="button"
              onClick={handleSalvageLow}
              disabled={lowRarityGear.length === 0}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed border transition-colors ${
                confirmSalvageLow
                  ? 'bg-[#6b201b] border-[#ff8066] text-[#ffe1db]'
                  : 'bg-[#2a1615]/80 hover:bg-[#421f1d] border-[#f06e54]/35 text-[#f2a08f]'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {confirmSalvageLow
                  ? `Confirm Salvage (${lowRarityGear.length})`
                  : `Salvage Low (${lowRarityGear.length})`}
              </span>
            </button>

            {confirmSalvageLow && (
              <button
                type="button"
                onClick={() => setConfirmSalvageLow(false)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#cfc5b0] bg-white/5 hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0b1512]/80 border border-[#d9a043]/15 text-xs self-start">
          {[
            { id: 'all' as BagFilter, label: `All (${unequippedGear.length + save.gemBag.length})` },
            { id: 'gear' as BagFilter, label: `Gear (${unequippedGear.length})` },
            { id: 'gems' as BagFilter, label: `Gems (${save.gemBag.length})` },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
                filter === f.id
                  ? 'bg-[#d9a043]/25 text-[#fae3a7] border border-[#d9a043]/45'
                  : 'text-[#b5ab96] hover:text-[#f3ead8]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {notice && (
          <div className="rounded-lg px-3.5 py-2 bg-[#1a3529] border border-[#6ee09a]/45 text-xs text-[#dcffe9]">
            {notice}
          </div>
        )}

        {/* Gear Section */}
        {(filter === 'all' || filter === 'gear') && (
          <div className="space-y-2.5">
            {filter === 'all' && (
              <div className="text-xs font-semibold text-[#d9c9a3]">
                Stored Gear ({unequippedGear.length})
              </div>
            )}
            {unequippedGear.length === 0 ? (
              <div className="lumanto-card rounded-xl p-5 text-center text-xs text-slate-400">
                No spare gear in your bag. Defeat monsters, elite commanders, and bosses or open treasure chests during runs.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {unequippedGear.map((item) => {
                  const rarity = RARITY_META[item.rarity];
                  const stats = formatGearStats(getGearEffectiveStats(item, true));
                  const salvage = getGearSalvageValue(item);
                  const equippedInSlot = equippedBySlot[item.slot];
                  const isUpgrade =
                    scoreGearItem(item) > (equippedInSlot ? scoreGearItem(equippedInSlot) : -1) + 0.01;
                  const deltas = getGearDeltas(item, equippedInSlot);

                  return (
                    <div
                      key={item.uid}
                      className="rounded-xl p-3.5 border bg-[#11201a]/88 flex flex-col justify-between gap-3"
                      style={{ borderColor: isUpgrade ? '#34d399aa' : `${rarity.border}77` }}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#f6ead0] truncate flex items-center gap-1.5">
                              <span className="truncate">{item.name}</span>
                              {item.level > 0 && (
                                <span className="font-mono-nums text-[#ffd966] shrink-0">+{item.level}</span>
                              )}
                            </div>
                            <div className="text-[11px] flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span style={{ color: rarity.color }}>{item.rarity}</span>
                              <span className="text-white/25">·</span>
                              <span className="text-[#bfb59f]">{GEAR_SLOT_META[item.slot].label}</span>
                              {isUpgrade && (
                                <span className="font-mono-nums font-bold text-[#34d399]">▲ Upgrade</span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 pt-0.5">
                            {item.sockets.map((gem, idx) => (
                              <span
                                key={idx}
                                className="w-2.5 h-2.5 rounded-full border"
                                style={
                                  gem
                                    ? { backgroundColor: GEM_META[gem.type].color, borderColor: '#fff5dd' }
                                    : { backgroundColor: '#09120f', borderColor: 'rgba(217,160,67,0.4)' }
                                }
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] font-mono-nums text-[#a6e0bc] mt-2">
                          {stats.map((st) => (
                            <span key={st.key}>
                              {st.value} {st.label}
                            </span>
                          ))}
                        </div>

                        {deltas.length > 0 && (
                          <div className="flex flex-wrap gap-x-2 gap-y-1 text-[10px] font-mono-nums mt-2 pt-1.5 border-t border-white/[0.07]">
                            <span className="text-[#948b78]">vs equipped:</span>
                            {deltas.map((d) => (
                              <span
                                key={d.key}
                                className={d.positive ? 'text-[#6ee7b7] font-semibold' : 'text-[#fca5a5]'}
                              >
                                {d.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 pt-2 border-t border-white/10">
                        <button
                          onClick={() => handleEquip(item)}
                          className="lumanto-btn-primary flex-1 py-1.5 px-2.5 rounded-md text-xs font-bold cursor-pointer"
                        >
                          Equip
                        </button>
                        <button
                          onClick={() => onOpenForge(item.uid)}
                          title="Open in Forge & Gems"
                          className="lumanto-btn-ghost py-1.5 px-2 rounded-md cursor-pointer"
                        >
                          <Hammer className="w-3.5 h-3.5 text-[#f0c46c]" />
                        </button>
                        <button
                          onClick={() => handleSalvage(item)}
                          title={`Salvage for ${salvage.essence} Essence & ${salvage.crystals} Crystals`}
                          className="py-1.5 px-2 rounded-md bg-[#2a1615]/80 hover:bg-[#47201e] border border-[#f06e54]/30 text-[#f2a08f] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Gems Section */}
        {(filter === 'all' || filter === 'gems') && (
          <div className={`space-y-2.5 ${filter === 'all' ? 'pt-3 border-t border-white/10' : ''}`}>
            {filter === 'all' && (
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#d9c9a3]">Unsocketed Gems ({sortedGems.length})</span>
                <button
                  onClick={() => onOpenForge()}
                  className="text-[#d9a043] hover:text-[#f5cc78] cursor-pointer"
                >
                  Socket or Fuse →
                </button>
              </div>
            )}
            {sortedGems.length === 0 ? (
              <div className="lumanto-card rounded-xl p-5 text-center text-xs text-slate-400">
                No loose gems right now. Hunt monsters, elites, and bosses to collect random gem drops during runs.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {sortedGems.map((gem) => {
                  const meta = GEM_META[gem.type];
                  return (
                    <div
                      key={gem.uid}
                      className="rounded-xl p-3 border bg-[#0f1c18]/90 flex flex-col items-center text-center gap-1.5"
                      style={{ borderColor: `${meta.color}55` }}
                    >
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center border"
                        style={{
                          borderColor: `${meta.color}88`,
                          background: `radial-gradient(circle, ${meta.glow}, rgba(8,12,11,0.9))`,
                        }}
                      >
                        <Gem className="w-4 h-4" style={{ color: meta.color }} />
                      </div>
                      <div className="text-xs font-semibold text-[#f5ead4]">
                        {meta.name} {getRomanTier(gem.tier)}
                      </div>
                      <div className="text-[11px] font-mono-nums text-[#a6e0bc]">
                        {formatGemBonus(gem)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </motion.div>
  );
}
