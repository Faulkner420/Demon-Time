import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Lock,
  Sparkles,
  Star,
  ArrowUpCircle,
  Plus,
  Diamond,
  Gem,
  Layers,
  Zap,
  Flame,
} from 'lucide-react';
import { CREATURES, ELEMENT_META, RARITY_META, getCreatureById } from '../game/data';
import { GEM_META, getRomanTier } from '../game/gearSystem';
import {
  MAX_COMPANION_LEVEL,
  SECOND_COMPANION_UNLOCK_COST,
  applyCompanionXp,
  getCompanionCombatStats,
  getCompanionDuplicateCount,
  getCompanionDuplicateXpValue,
  getCompanionGemXpValue,
  getCompanionLevel,
  getCompanionUpgradeCost,
  getCompanionXp,
  getCompanionXpToNext,
  getTotalDuplicateCount,
} from '../game/storage';
import type { GemItem, PersistentSave } from '../game/types';
import { Companion3DPreview } from './Companion3DPreview';
import { CreatureCanvasIcon, ElementIcon } from './CreaturePortrait';

interface CompanionsPanelProps {
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
}

type FeedTab = 'duplicates' | 'gems' | 'train';

export function CompanionsPanel({ save, onUpdateSave }: CompanionsPanelProps) {
  const initialId = save.equippedCreatures[0] ?? CREATURES[0].id;
  const [selectedId, setSelectedId] = useState<string>(initialId);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [previewShiny, setPreviewShiny] = useState<boolean>(save.shinyCreatures.includes(initialId));
  const [feedTab, setFeedTab] = useState<FeedTab>('duplicates');
  const [celebrateTick, setCelebrateTick] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ text: string; isLevelUp: boolean; id: number } | null>(null);

  const secondUnlocked = Boolean(save.secondCompanionUnlocked);
  const slot0Id = save.equippedCreatures[0];
  const slot1Id = secondUnlocked ? save.equippedCreatures[1] : undefined;

  const selected = getCreatureById(selectedId);
  const selectedUnlocked = save.unlockedCreatures.includes(selected.id);
  const selectedSlotIndex = save.equippedCreatures.indexOf(selected.id);
  const selectedEquipped =
    selectedSlotIndex !== -1 && (selectedSlotIndex === 0 || secondUnlocked);
  const selectedOwnedShiny = save.shinyCreatures.includes(selected.id);
  const selectedLevel = getCompanionLevel(save, selected.id);
  const selectedXp = getCompanionXp(save, selected.id);
  const xpToNext = getCompanionXpToNext(selectedLevel);
  const isMaxLevel = selectedLevel >= MAX_COMPANION_LEVEL;
  const xpPct = isMaxLevel ? 100 : Math.min(100, Math.round((selectedXp / xpToNext) * 100));

  const curStats = getCompanionCombatStats(selected, selectedLevel, selectedOwnedShiny);
  const nextStats = getCompanionCombatStats(
    selected,
    Math.min(MAX_COMPANION_LEVEL, selectedLevel + 1),
    selectedOwnedShiny
  );

  const upgradeCost = getCompanionUpgradeCost(selectedLevel);
  const canUpgrade =
    selectedUnlocked &&
    !isMaxLevel &&
    save.essence >= upgradeCost.essence &&
    save.crystals >= upgradeCost.crystals &&
    save.stones.rough >= upgradeCost.stones;

  const selectedRarity = RARITY_META[selected.rarity];
  const selectedElMeta = ELEMENT_META[selected.element];
  const canBuySelected = !selectedUnlocked && save.essence >= selected.unlockCost;
  const canUnlockSlot2 = !secondUnlocked && save.essence >= SECOND_COMPANION_UNLOCK_COST;

  const totalDuplicates = getTotalDuplicateCount(save);

  const availableDuplicates = useMemo(() => {
    const raw = save.companionDuplicates ?? {};
    return Object.entries(raw)
      .filter(([, count]) => typeof count === 'number' && count > 0)
      .map(([cid, count]) => {
        const cDef = getCreatureById(cid);
        const shiny = save.shinyCreatures.includes(cid);
        const { xp, sameSpecies } = getCompanionDuplicateXpValue(cid, selected.id, shiny);
        return { id: cid, def: cDef, count: Math.floor(count), shiny, xp, sameSpecies };
      })
      .sort((a, b) => {
        if (a.sameSpecies !== b.sameSpecies) return a.sameSpecies ? -1 : 1;
        return b.xp - a.xp;
      });
  }, [save.companionDuplicates, save.shinyCreatures, selected.id]);

  const sortedGems = useMemo(() => {
    return [...save.gemBag]
      .map((gem) => {
        const { xp, resonant } = getCompanionGemXpValue(gem, selected.element);
        return { gem, xp, resonant };
      })
      .sort((a, b) => {
        if (a.resonant !== b.resonant) return a.resonant ? -1 : 1;
        if (a.gem.tier !== b.gem.tier) return a.gem.tier - b.gem.tier;
        return b.xp - a.xp;
      });
  }, [save.gemBag, selected.element]);

  const tier1Gems = useMemo(() => sortedGems.filter((entry) => entry.gem.tier === 1), [sortedGems]);
  const tier1TotalXp = useMemo(
    () => tier1Gems.reduce((sum, entry) => sum + entry.xp, 0),
    [tier1Gems]
  );

  const triggerFeedback = (text: string, isLevelUp: boolean) => {
    setCelebrateTick((n) => n + 1);
    const id = Date.now() + Math.random();
    setFeedback({ text, isLevelUp, id });
    window.setTimeout(() => {
      setFeedback((cur) => (cur?.id === id ? null : cur));
    }, 2400);
  };

  const handleSelectCard = (cid: string) => {
    setSelectedId(cid);
    setPreviewShiny(save.shinyCreatures.includes(cid));
    setFeedback(null);
  };

  const handleEquipOrUnlock = () => {
    if (!selectedUnlocked) {
      if (save.essence < selected.unlockCost) return;
      onUpdateSave((prev) => {
        const nextEq = [...prev.equippedCreatures];
        const targetIdx = prev.secondCompanionUnlocked ? activeSlot : 0;
        if (!nextEq.includes(selected.id)) {
          nextEq[targetIdx] = selected.id;
        }
        return {
          ...prev,
          essence: prev.essence - selected.unlockCost,
          unlockedCreatures: [...prev.unlockedCreatures, selected.id],
          equippedCreatures: nextEq.slice(0, prev.secondCompanionUnlocked ? 2 : 1),
        };
      });
      triggerFeedback(`${selected.name} Tamed!`, true);
      return;
    }

    onUpdateSave((prev) => {
      const maxSlots = prev.secondCompanionUnlocked ? 2 : 1;
      const targetIdx = Math.min(activeSlot, maxSlots - 1);
      const nextEq = [...prev.equippedCreatures.slice(0, maxSlots)];
      const existingIdx = nextEq.indexOf(selected.id);
      if (existingIdx !== -1 && existingIdx !== targetIdx) {
        const prevInTarget = nextEq[targetIdx];
        nextEq[targetIdx] = selected.id;
        if (prevInTarget) nextEq[existingIdx] = prevInTarget;
      } else {
        nextEq[targetIdx] = selected.id;
      }
      return {
        ...prev,
        equippedCreatures: nextEq.filter(Boolean).slice(0, maxSlots),
      };
    });
  };

  const handleUnlockSlot2 = () => {
    if (!canUnlockSlot2) return;
    onUpdateSave((prev) => {
      const fallback = prev.unlockedCreatures.find((id) => id !== prev.equippedCreatures[0]);
      const nextEq = fallback
        ? [prev.equippedCreatures[0], fallback].filter(Boolean)
        : prev.equippedCreatures;
      return {
        ...prev,
        essence: prev.essence - SECOND_COMPANION_UNLOCK_COST,
        secondCompanionUnlocked: true,
        equippedCreatures: nextEq,
      };
    });
    setActiveSlot(1);
    triggerFeedback('Slot 2 Unlocked!', true);
  };

  const handleFeedDuplicate = (sourceId: string, quantity: number) => {
    if (!selectedUnlocked || isMaxLevel || quantity <= 0) return;
    let gainedLevels = 0;
    let gainedXp = 0;
    let newLvl = selectedLevel;

    onUpdateSave((prev) => {
      const avail = getCompanionDuplicateCount(prev, sourceId);
      const useCount = Math.min(avail, quantity);
      if (useCount <= 0) return prev;
      if (getCompanionLevel(prev, selected.id) >= MAX_COMPANION_LEVEL) return prev;

      const srcShiny = prev.shinyCreatures.includes(sourceId);
      const { xp } = getCompanionDuplicateXpValue(sourceId, selected.id, srcShiny);
      gainedXp = xp * useCount;

      const nextDups = { ...(prev.companionDuplicates ?? {}) };
      const rem = avail - useCount;
      if (rem > 0) nextDups[sourceId] = rem;
      else delete nextDups[sourceId];

      const res = applyCompanionXp({ ...prev, companionDuplicates: nextDups }, selected.id, gainedXp);
      gainedLevels = res.levelsGained;
      newLvl = res.nextLevel;
      return res.save;
    });

    if (gainedXp > 0) {
      triggerFeedback(
        gainedLevels > 0 ? `LEVEL UP! Lv.${newLvl} (+${gainedXp} XP)` : `+${gainedXp} XP`,
        gainedLevels > 0
      );
    }
  };

  const handleFeedGem = (gem: GemItem) => {
    if (!selectedUnlocked || isMaxLevel) return;
    let gainedLevels = 0;
    let gainedXp = 0;
    let newLvl = selectedLevel;
    let wasResonant = false;

    onUpdateSave((prev) => {
      if (getCompanionLevel(prev, selected.id) >= MAX_COMPANION_LEVEL) return prev;
      const idx = prev.gemBag.findIndex((g) => g.uid === gem.uid);
      if (idx === -1) return prev;
      const { xp, resonant } = getCompanionGemXpValue(prev.gemBag[idx], selected.element);
      gainedXp = xp;
      wasResonant = resonant;
      const nextBag = prev.gemBag.filter((g) => g.uid !== gem.uid);
      const res = applyCompanionXp({ ...prev, gemBag: nextBag }, selected.id, xp);
      gainedLevels = res.levelsGained;
      newLvl = res.nextLevel;
      return res.save;
    });

    if (gainedXp > 0) {
      triggerFeedback(
        gainedLevels > 0
          ? `LEVEL UP! Lv.${newLvl} (+${gainedXp} XP)`
          : `+${gainedXp} XP${wasResonant ? ' · Resonance!' : ''}`,
        gainedLevels > 0
      );
    }
  };

  const handleFeedAllTier1Gems = () => {
    if (!selectedUnlocked || isMaxLevel || tier1Gems.length === 0) return;
    let gainedLevels = 0;
    let gainedXp = 0;
    let newLvl = selectedLevel;
    let usedCount = 0;

    onUpdateSave((prev) => {
      if (getCompanionLevel(prev, selected.id) >= MAX_COMPANION_LEVEL) return prev;
      const t1 = prev.gemBag.filter((g) => g.tier === 1);
      if (t1.length === 0) return prev;

      let totalXp = 0;
      const consumedUids = new Set<string>();
      let simLevel = getCompanionLevel(prev, selected.id);
      let simXp = getCompanionXp(prev, selected.id);

      for (const g of t1) {
        if (simLevel >= MAX_COMPANION_LEVEL) break;
        const { xp } = getCompanionGemXpValue(g, selected.element);
        totalXp += xp;
        consumedUids.add(g.uid);
        simXp += xp;
        while (simLevel < MAX_COMPANION_LEVEL && simXp >= getCompanionXpToNext(simLevel)) {
          simXp -= getCompanionXpToNext(simLevel);
          simLevel += 1;
        }
      }

      if (consumedUids.size === 0) return prev;
      usedCount = consumedUids.size;
      gainedXp = totalXp;
      const nextBag = prev.gemBag.filter((g) => !consumedUids.has(g.uid));
      const res = applyCompanionXp({ ...prev, gemBag: nextBag }, selected.id, totalXp);
      gainedLevels = res.levelsGained;
      newLvl = res.nextLevel;
      return res.save;
    });

    if (usedCount > 0) {
      triggerFeedback(
        gainedLevels > 0
          ? `LEVEL UP! Lv.${newLvl} (${usedCount} Gems · +${gainedXp} XP)`
          : `Fed ${usedCount} T1 Gems (+${gainedXp} XP)`,
        gainedLevels > 0
      );
    }
  };

  const handleDirectTrain = () => {
    if (!canUpgrade) return;
    let newLvl = selectedLevel;
    onUpdateSave((prev) => {
      const curLvl = getCompanionLevel(prev, selected.id);
      if (curLvl >= MAX_COMPANION_LEVEL) return prev;
      const cost = getCompanionUpgradeCost(curLvl);
      if (
        prev.essence < cost.essence ||
        prev.crystals < cost.crystals ||
        prev.stones.rough < cost.stones
      ) {
        return prev;
      }
      newLvl = curLvl + 1;
      return {
        ...prev,
        essence: prev.essence - cost.essence,
        crystals: prev.crystals - cost.crystals,
        stones: {
          ...prev.stones,
          rough: prev.stones.rough - cost.stones,
        },
        companionLevels: {
          ...(prev.companionLevels ?? {}),
          [selected.id]: newLvl,
        },
        companionXp: {
          ...(prev.companionXp ?? {}),
          [selected.id]: 0,
        },
      };
    });
    triggerFeedback(`LEVEL UP! Lv.${newLvl}`, true);
  };

  return (
    <motion.div
      key="creatures"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
    >
      {/* Left Stage: Interactive 360° 3D Preview & Companion Leveling Studio */}
      <section className="lg:col-span-5 lumanto-panel rounded-xl overflow-hidden flex flex-col justify-between">
        <div>
          <div className="relative">
            <Companion3DPreview
              creature={selected}
              unlocked={selectedUnlocked}
              ownedShiny={selectedOwnedShiny}
              previewShiny={previewShiny}
              onTogglePreviewShiny={() => setPreviewShiny((v) => !v)}
              celebrateTrigger={celebrateTick}
            />
            <AnimatePresence>
              {feedback && (
                <motion.div
                  key={feedback.id}
                  initial={{ opacity: 0, y: 10, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -12, scale: 0.96 }}
                  className={`pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg text-xs font-mono-nums font-extrabold shadow-lg border whitespace-nowrap ${
                    feedback.isLevelUp
                      ? 'bg-[#f59e0b]/95 border-[#fef08a] text-[#110c02] shadow-[0_0_24px_rgba(251,191,36,0.55)]'
                      : 'bg-[#08131d]/95 border-[#38bdf8]/70 text-[#bae6fd]'
                  }`}
                >
                  {feedback.text}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="p-5 space-y-3.5">
            {/* Identity + Level XP Bar */}
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <span style={{ color: selectedRarity.color }}>{selected.rarity}</span>
                    <span className="text-white/25">·</span>
                    <span className="text-slate-300">{selected.species}</span>
                    <span className="text-white/25">·</span>
                    <span style={{ color: selectedElMeta.color }}>{selectedElMeta.name}</span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-0.5 flex items-center gap-2">
                    <span className="truncate">{selected.name}</span>
                    {selectedUnlocked && (
                      <span className="text-xs font-mono-nums font-bold px-2 py-0.5 rounded-md bg-[#fbbf24]/20 border border-[#fbbf24]/45 text-[#fde68a] shrink-0">
                        Lv.{selectedLevel}
                      </span>
                    )}
                    {selectedOwnedShiny && (
                      <Star className="w-4 h-4 text-[#fbbf24] fill-[#fbbf24] shrink-0" />
                    )}
                  </h2>
                </div>
                <div
                  className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0"
                  style={{
                    borderColor: `${selectedElMeta.color}55`,
                    background: `radial-gradient(circle, ${selectedElMeta.softBg}, rgba(7,11,17,0.92))`,
                  }}
                >
                  <ElementIcon element={selected.element} className="w-5 h-5" />
                </div>
              </div>

              {selectedUnlocked && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono-nums">
                    <span className="text-slate-400">
                      {isMaxLevel ? 'Max Level Reached' : `XP to Lv.${selectedLevel + 1}`}
                    </span>
                    <span className={isMaxLevel ? 'text-[#34d399] font-bold' : 'text-[#fde68a]'}>
                      {isMaxLevel ? 'MAX' : `${selectedXp} / ${xpToNext} XP`}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden border border-white/[0.06]">
                    <motion.div
                      initial={false}
                      animate={{ width: `${xpPct}%` }}
                      transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                      className="h-full rounded-full"
                      style={{
                        background: isMaxLevel
                          ? 'linear-gradient(90deg, #10b981, #6ee7b7)'
                          : 'linear-gradient(90deg, #38bdf8, #fbbf24)',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Live Combat Stats Grid (with next-level preview) */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg p-2.5 bg-white/[0.03] border border-white/[0.08]">
                <div className="text-[10px] text-slate-400">Attack Damage</div>
                <div className="font-mono-nums font-bold text-white mt-0.5 flex items-center gap-1">
                  <span>{curStats.damage}</span>
                  {selectedUnlocked && !isMaxLevel && (
                    <span className="text-[10px] text-[#34d399]">→ {nextStats.damage}</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg p-2.5 bg-white/[0.03] border border-white/[0.08]">
                <div className="text-[10px] text-slate-400">Cooldown</div>
                <div className="font-mono-nums font-bold text-white mt-0.5 flex items-center gap-1">
                  <span>{curStats.cooldown.toFixed(2)}s</span>
                  {selectedUnlocked && !isMaxLevel && nextStats.cooldown < curStats.cooldown && (
                    <span className="text-[10px] text-[#34d399]">→ {nextStats.cooldown.toFixed(2)}s</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg p-2.5 bg-white/[0.03] border border-white/[0.08]">
                <div className="text-[10px] text-slate-400">Attack Range</div>
                <div className="font-mono-nums font-bold text-white mt-0.5 flex items-center gap-1">
                  <span>{curStats.range}</span>
                  {selectedUnlocked && !isMaxLevel && (
                    <span className="text-[10px] text-[#34d399]">→ {nextStats.range}</span>
                  )}
                </div>
              </div>
              <div className="rounded-lg p-2.5 bg-white/[0.03] border border-white/[0.08]">
                <div className="text-[10px] text-slate-400">Passive Bonus</div>
                <div className="font-mono-nums font-semibold text-[#34d399] mt-0.5 truncate">
                  {selected.bonusLabel}
                  {curStats.passivePct > 0 && (
                    <span className="text-[#fbbf24] ml-1 text-[10px]">+{curStats.passivePct}%</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 bg-white/[0.03] border border-white/[0.08] text-[11px]">
              <div className="flex items-center gap-1.5 text-[#fbbf24] font-semibold min-w-0">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{selected.attackName}</span>
              </div>
              <span
                className={`inline-flex items-center gap-1 font-mono-nums shrink-0 ${
                  selectedLevel >= 7 ? 'text-[#fde047] font-bold' : 'text-slate-400'
                }`}
              >
                <Zap className="w-3 h-3" />
                {selectedLevel >= 7 ? 'Overcharge: 2nd Cast' : 'Lv.7: 2nd Cast OC'}
              </span>
            </div>

            {/* Tabbed Feeding & Leveling Studio */}
            {selectedUnlocked && !isMaxLevel && (
              <div className="rounded-xl bg-[#0a121b]/95 border border-white/[0.10] overflow-hidden">
                <div className="grid grid-cols-3 border-b border-white/[0.08] bg-white/[0.02]">
                  {(
                    [
                      { id: 'duplicates', label: `Dupes (${totalDuplicates})`, icon: Layers },
                      { id: 'gems', label: `Gems (${save.gemBag.length})`, icon: Gem },
                      { id: 'train', label: 'Train', icon: ArrowUpCircle },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    const active = feedTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setFeedTab(t.id)}
                        className={`py-2 px-1.5 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#38bdf8]/15 text-[#7fe3ff] border-b-2 border-[#38bdf8]'
                            : 'text-slate-400 hover:text-slate-200 border-b-2 border-transparent'
                        }`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span className="truncate">{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-2.5 max-h-[168px] overflow-y-auto space-y-1.5">
                  {feedTab === 'duplicates' && (
                    <>
                      {availableDuplicates.length === 0 ? (
                        <div className="py-4 px-2 text-center text-[11px] text-slate-400 leading-relaxed">
                          No duplicate companion spirits banked yet.
                          <div className="text-slate-500 mt-0.5">
                            Defeat Rift Guardians, Sovereigns, or open Treasure Chests to earn duplicate drops.
                          </div>
                        </div>
                      ) : (
                        availableDuplicates.map((dup) => (
                          <div
                            key={dup.id}
                            className={`flex items-center justify-between gap-2 rounded-lg p-2 border ${
                              dup.sameSpecies
                                ? 'bg-[#fbbf24]/[0.08] border-[#fbbf24]/35'
                                : 'bg-white/[0.025] border-white/[0.07]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <CreatureCanvasIcon creatureId={dup.id} shiny={dup.shiny} size={30} />
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold text-white truncate flex items-center gap-1">
                                  <span className="truncate">{dup.def.name}</span>
                                  <span className="font-mono-nums text-[#fbbf24]">×{dup.count}</span>
                                </div>
                                <div className="text-[10px] font-mono-nums text-slate-300 flex items-center gap-1.5">
                                  <span className="text-[#38bdf8]">+{dup.xp} XP</span>
                                  {dup.sameSpecies ? (
                                    <span className="text-[#fde047]">Same Species</span>
                                  ) : (
                                    <span className="text-slate-500">Cross-feed</span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleFeedDuplicate(dup.id, 1)}
                                className="px-2 py-1 rounded-md text-[10px] font-bold bg-[#38bdf8]/20 border border-[#38bdf8]/50 text-[#bae6fd] hover:bg-[#38bdf8]/30 cursor-pointer"
                              >
                                Feed 1
                              </button>
                              {dup.count > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleFeedDuplicate(dup.id, dup.count)}
                                  className="px-2 py-1 rounded-md text-[10px] font-bold bg-[#fbbf24]/20 border border-[#fbbf24]/50 text-[#fde68a] hover:bg-[#fbbf24]/30 cursor-pointer"
                                >
                                  All
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </>
                  )}

                  {feedTab === 'gems' && (
                    <>
                      {sortedGems.length === 0 ? (
                        <div className="py-4 px-2 text-center text-[11px] text-slate-400">
                          No unequipped spirit gems in your bag. Collect gems dropped by monsters, elites, and bosses.
                        </div>
                      ) : (
                        <>
                          {tier1Gems.length >= 2 && (
                            <button
                              type="button"
                              onClick={handleFeedAllTier1Gems}
                              className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold font-mono-nums bg-[#10b981]/15 border border-[#10b981]/45 text-[#6ee7b7] hover:bg-[#10b981]/25 flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Flame className="w-3 h-3" />
                              <span>
                                Feed All {tier1Gems.length} T1 Gems (+{tier1TotalXp} XP)
                              </span>
                            </button>
                          )}
                          {sortedGems.map(({ gem, xp, resonant }) => {
                            const gMeta = GEM_META[gem.type];
                            return (
                              <div
                                key={gem.uid}
                                className={`flex items-center justify-between gap-2 rounded-lg p-2 border ${
                                  resonant
                                    ? 'bg-[#38bdf8]/[0.07] border-[#38bdf8]/35'
                                    : 'bg-white/[0.025] border-white/[0.07]'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-6 h-6 rounded-md border flex items-center justify-center shrink-0"
                                    style={{
                                      borderColor: `${gMeta.color}66`,
                                      background: `${gMeta.color}22`,
                                      color: gMeta.color,
                                    }}
                                  >
                                    <Gem className="w-3.5 h-3.5" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-[11px] font-bold truncate" style={{ color: gMeta.color }}>
                                      {gMeta.name} {getRomanTier(gem.tier)}
                                    </div>
                                    <div className="text-[10px] font-mono-nums flex items-center gap-1.5">
                                      <span className="text-[#bae6fd]">+{xp} XP</span>
                                      {resonant && (
                                        <span className="text-[#fde047]">+30% Affinity</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleFeedGem(gem)}
                                  className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-[#38bdf8]/20 border border-[#38bdf8]/50 text-[#bae6fd] hover:bg-[#38bdf8]/30 shrink-0 cursor-pointer"
                                >
                                  Feed
                                </button>
                              </div>
                            );
                          })}
                        </>
                      )}
                    </>
                  )}

                  {feedTab === 'train' && (
                    <div className="flex items-center justify-between gap-3 py-1.5 px-1">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          Instant Train → Lv.{selectedLevel + 1}
                        </div>
                        <div className="text-[11px] font-mono-nums text-slate-300 mt-0.5 flex flex-wrap items-center gap-2">
                          <span className={save.essence >= upgradeCost.essence ? 'text-[#fbbf24]' : 'text-rose-400'}>
                            {upgradeCost.essence} Ess
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[#7fe3ff]">
                            <Diamond className="w-2.5 h-2.5" />
                            <span className={save.crystals >= upgradeCost.crystals ? '' : 'text-rose-400'}>
                              {upgradeCost.crystals}
                            </span>
                          </span>
                          {upgradeCost.stones > 0 && (
                            <span className={save.stones.rough >= upgradeCost.stones ? 'text-[#8ce0b3]' : 'text-rose-400'}>
                              {upgradeCost.stones} Rough
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleDirectTrain}
                        disabled={!canUpgrade}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                          canUpgrade
                            ? 'bg-[#38bdf8]/20 border border-[#38bdf8]/55 text-[#bae6fd] hover:bg-[#38bdf8]/30 cursor-pointer'
                            : 'bg-white/[0.04] border border-white/10 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Level Up
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedUnlocked && isMaxLevel && (
              <div className="rounded-lg p-3 bg-[#10b981]/10 border border-[#10b981]/35 text-xs text-center text-[#6ee7b7] font-semibold">
                Mastered Lv.{MAX_COMPANION_LEVEL} · +162% DMG · +90% Passive · Overcharge Every 2nd Cast
              </div>
            )}
          </div>
        </div>

        <div className="px-5 pb-5">
          <button
            type="button"
            onClick={handleEquipOrUnlock}
            disabled={
              (selectedEquipped && selectedSlotIndex === (secondUnlocked ? activeSlot : 0)) ||
              (!selectedUnlocked && !canBuySelected)
            }
            className={`w-full py-3.5 px-6 font-display text-base font-extrabold tracking-wide uppercase flex items-center justify-center gap-2 transition-all ${
              selectedEquipped && selectedSlotIndex === (secondUnlocked ? activeSlot : 0)
                ? 'rounded-lg bg-[#10b981]/20 text-[#6ee7b7] border border-[#10b981]/45 cursor-default'
                : selectedUnlocked
                  ? 'lumanto-btn-primary dt-cut-btn cursor-pointer'
                  : canBuySelected
                    ? 'lumanto-btn-primary dt-cut-btn cursor-pointer'
                    : 'rounded-lg bg-white/[0.05] border border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            {selectedEquipped && selectedSlotIndex === (secondUnlocked ? activeSlot : 0) ? (
              <>
                <Check className="w-5 h-5" />
                <span>Active in Slot {selectedSlotIndex + 1}</span>
              </>
            ) : selectedUnlocked ? (
              <span>
                {selectedEquipped
                  ? `Move to Slot ${activeSlot + 1}`
                  : secondUnlocked
                    ? `Equip to Slot ${activeSlot + 1}`
                    : 'Equip Companion'}
              </span>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span className="font-mono-nums">Unlock · {selected.unlockCost} Essence</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Right Column: Active Squad Slots + Dimensional 3D-Lit Companion Roster Grid */}
      <section className="lg:col-span-7 lumanto-panel rounded-xl p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Companions
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Feed duplicate spirit drops or excess gems to level up pets and unlock 2nd-cast Overcharge at Lv.7.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono-nums text-slate-300">
            <span>{save.unlockedCreatures.length}/{CREATURES.length} Tamed</span>
            <span className="text-white/20">/</span>
            <span className="text-[#fbbf24]">{totalDuplicates} Dupes</span>
            <span className="text-white/20">/</span>
            <span className="text-[#7fe3ff] inline-flex items-center gap-1">
              <Gem className="w-3 h-3" />
              {save.gemBag.length}
            </span>
          </div>
        </div>

        {/* Squad Slots Strip (Slot 1 + Unlockable Slot 2) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([0, 1] as const).map((slotIdx) => {
            if (slotIdx === 1 && !secondUnlocked) {
              return (
                <button
                  key="slot-lock"
                  type="button"
                  onClick={handleUnlockSlot2}
                  disabled={!canUnlockSlot2}
                  className={`rounded-xl p-3 border border-dashed flex items-center justify-between gap-3 text-left transition-all ${
                    canUnlockSlot2
                      ? 'border-[#fbbf24]/60 bg-[#fbbf24]/[0.07] hover:bg-[#fbbf24]/[0.14] cursor-pointer'
                      : 'border-white/15 bg-white/[0.02] opacity-80 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-black/50 border border-white/10 flex items-center justify-center shrink-0">
                      <Plus className="w-5 h-5 text-[#fbbf24]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white">Unlock 2nd Pet Slot</div>
                      <div className="text-[11px] text-slate-400">
                        Deploy two companions together
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-nums font-bold text-[#fbbf24] shrink-0">
                    {SECOND_COMPANION_UNLOCK_COST} Ess
                  </span>
                </button>
              );
            }

            const cid = slotIdx === 0 ? slot0Id : slot1Id;
            const cDef = cid ? getCreatureById(cid) : null;
            const isSlotSelected = activeSlot === slotIdx;
            const cLvl = cid ? getCompanionLevel(save, cid) : 1;

            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => {
                  setActiveSlot(slotIdx);
                  if (cid) handleSelectCard(cid);
                }}
                className={`rounded-xl p-2.5 border flex items-center gap-3 text-left transition-all cursor-pointer ${
                  isSlotSelected
                    ? 'border-[#10b981] bg-[#10b981]/[0.10]'
                    : 'border-white/[0.10] bg-white/[0.03] hover:border-white/25'
                }`}
              >
                <div className="w-10 h-10 rounded-lg bg-[#080e14] border border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
                  {cDef ? (
                    <CreatureCanvasIcon
                      creatureId={cDef.id}
                      shiny={save.shinyCreatures.includes(cDef.id)}
                      size={36}
                    />
                  ) : (
                    <Plus className="w-4 h-4 text-slate-500" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#6ee7b7]">
                    Slot {slotIdx + 1} {isSlotSelected ? '· Active Target' : ''}
                  </div>
                  <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                    <span>{cDef ? cDef.name : 'Empty Slot'}</span>
                    {cDef && (
                      <span className="text-[10px] font-mono-nums text-[#fbbf24]">Lv.{cLvl}</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
          {CREATURES.map((creature) => {
            const unlocked = save.unlockedCreatures.includes(creature.id);
            const eqIdx = save.equippedCreatures.indexOf(creature.id);
            const equipped = eqIdx !== -1 && (eqIdx === 0 || secondUnlocked);
            const isSelected = selectedId === creature.id;
            const shiny = save.shinyCreatures.includes(creature.id);
            const lvl = getCompanionLevel(save, creature.id);
            const dupCount = getCompanionDuplicateCount(save, creature.id);
            const rarity = RARITY_META[creature.rarity];
            const elColor = shiny ? creature.shinyAccentColor : ELEMENT_META[creature.element].color;

            return (
              <button
                key={creature.id}
                type="button"
                onClick={() => handleSelectCard(creature.id)}
                className={`group relative overflow-hidden rounded-xl p-2.5 border text-left flex flex-col items-center gap-2 transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'border-[#fbbf24] bg-[#121c27] shadow-[0_10px_28px_rgba(245,158,11,0.22)] -translate-y-0.5'
                    : equipped
                      ? 'border-[#10b981]/65 bg-[#0f1c1d]'
                      : unlocked
                        ? 'border-white/[0.10] bg-white/[0.03] hover:border-white/30 hover:-translate-y-0.5'
                        : 'border-white/[0.06] bg-white/[0.015] opacity-75 hover:opacity-100 hover:border-white/25'
                }`}
              >
                {/* Top Rarity & Element Row */}
                <div className="w-full flex items-center justify-between text-[10px] font-medium z-10">
                  <span style={{ color: rarity.color }}>{creature.rarity}</span>
                  <ElementIcon element={creature.element} className="w-3.5 h-3.5" />
                </div>

                {/* 3D Studio Pedestal Portrait Stage */}
                <div
                  className="relative w-full aspect-square rounded-lg flex items-center justify-center overflow-hidden border border-white/[0.08]"
                  style={{
                    background: `radial-gradient(ellipse 80% 70% at 50% 30%, ${elColor}38 0%, rgba(12,18,26,0.92) 66%, rgba(5,8,12,0.98) 100%)`,
                    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -10px 20px rgba(0,0,0,0.65)`,
                  }}
                >
                  <div
                    className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[74%] h-[22%] rounded-full pointer-events-none"
                    style={{
                      background: `radial-gradient(ellipse at center, ${elColor}66 0%, transparent 72%)`,
                      transform: 'translateX(-50%) perspective(90px) rotateX(62deg)',
                      filter: 'blur(2px)',
                    }}
                  />
                  <div className="absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/[0.10] to-transparent pointer-events-none" />
                  <div className="relative z-10 transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-0.5 drop-shadow-[0_10px_14px_rgba(0,0,0,0.85)]">
                    <CreatureCanvasIcon creatureId={creature.id} shiny={shiny} size={62} />
                  </div>
                  {!unlocked && (
                    <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-md bg-black/70 border border-white/15 flex items-center justify-center text-slate-300">
                      <Lock className="w-3 h-3" />
                    </div>
                  )}
                  {equipped && (
                    <div className="absolute bottom-1.5 left-1.5 px-1.5 py-[1px] rounded bg-[#10b981]/90 text-[9px] font-bold text-[#04140e]">
                      S{eqIdx + 1}
                    </div>
                  )}
                  {unlocked && lvl > 1 && (
                    <div className="absolute top-1.5 left-1.5 px-1 py-[1px] rounded bg-[#0b151f]/85 border border-[#fbbf24]/50 text-[9px] font-mono-nums font-bold text-[#fde047]">
                      Lv.{lvl}
                    </div>
                  )}
                  {dupCount > 0 && (
                    <div className="absolute bottom-1.5 right-1.5 px-1 py-[1px] rounded bg-[#38bdf8]/90 text-[9px] font-mono-nums font-bold text-[#04131d]">
                      +{dupCount}
                    </div>
                  )}
                </div>

                {/* Label */}
                <div className="w-full text-center">
                  <div className="font-display text-[13px] font-bold text-white flex items-center justify-center gap-1 leading-tight">
                    <span className="truncate">{creature.name}</span>
                    {shiny && <Star className="w-3 h-3 text-[#fbbf24] fill-[#fbbf24] shrink-0" />}
                  </div>
                  <div className="text-[10px] font-mono-nums text-[#34d399] truncate mt-0.5">
                    {unlocked ? creature.bonusLabel : `${creature.unlockCost} Ess`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </motion.div>
  );
}
