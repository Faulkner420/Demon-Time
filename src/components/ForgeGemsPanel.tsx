import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Diamond, Gem, Hammer, Plus, Sparkles, X } from 'lucide-react';
import {
  ELEMENT_META,
  FORGE_MAX_LEVEL,
  RARITY_META,
  getForgeBonusPercent,
  getForgeCost,
  getForgeTierName,
} from '../game/data';
import {
  ALL_GEM_TYPES,
  GEAR_MAX_LEVEL,
  GEAR_SLOT_META,
  GEM_MAX_TIER,
  GEM_META,
  canFuseGems,
  createGem,
  formatGearStats,
  formatGemBonus,
  getGearEffectiveStats,
  getGearUpgradeCost,
  getRomanTier,
} from '../game/gearSystem';
import type { ElementType, GearItem, GemItem, GemType, PersistentSave } from '../game/types';
import { ElementIcon } from './CreaturePortrait';

interface ForgeGemsPanelProps {
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
  initialGearUid?: string;
}

type ForgeSubTab = 'upgrade' | 'sockets' | 'craft';

const ALL_ELEMENTS: ElementType[] = [
  'nature',
  'fire',
  'water',
  'wind',
  'thunder',
  'earth',
  'ice',
  'light',
  'shadow',
  'arcane',
  'poison',
  'steel',
];

export function ForgeGemsPanel({ save, onUpdateSave, initialGearUid }: ForgeGemsPanelProps) {
  const [subTab, setSubTab] = useState<ForgeSubTab>('upgrade');
  const [selectedGearUid, setSelectedGearUid] = useState<string>(
    initialGearUid ?? save.equippedGear.weapon ?? save.gearBag[0]?.uid ?? ''
  );
  const [activeSocketIdx, setActiveSocketIdx] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialGearUid && save.gearBag.some((g) => g.uid === initialGearUid)) {
      setSelectedGearUid(initialGearUid);
      setActiveSocketIdx(null);
    }
  }, [initialGearUid, save.gearBag]);

  const equippedUids = new Set(Object.values(save.equippedGear).filter(Boolean) as string[]);
  const selectedGear: GearItem | undefined =
    save.gearBag.find((g) => g.uid === selectedGearUid) ?? save.gearBag[0];

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  // Hero Aura Forge (existing stone upgrade preserved inside Forge & Gems)
  const auraCost = getForgeCost(save.forgeLevel);
  const canUpgradeAura =
    save.forgeLevel < FORGE_MAX_LEVEL &&
    save.essence >= auraCost.essence &&
    save.stones[auraCost.tier] >= auraCost.stones;

  const handleUpgradeAura = () => {
    if (!canUpgradeAura) return;
    onUpdateSave((prev) => ({
      ...prev,
      essence: prev.essence - auraCost.essence,
      stones: {
        ...prev.stones,
        [auraCost.tier]: prev.stones[auraCost.tier] - auraCost.stones,
      },
      forgeLevel: prev.forgeLevel + 1,
    }));
    flash(`Weapon Aura upgraded to +${save.forgeLevel + 1}`);
  };

  // Gear piece +level upgrade
  const handleUpgradeGear = (item: GearItem) => {
    if (item.level >= GEAR_MAX_LEVEL) return;
    const cost = getGearUpgradeCost(item);
    if (save.essence < cost.essence || save.crystals < cost.crystals) return;
    onUpdateSave((prev) => ({
      ...prev,
      essence: prev.essence - cost.essence,
      crystals: prev.crystals - cost.crystals,
      gearBag: prev.gearBag.map((g) => (g.uid === item.uid ? { ...g, level: g.level + 1 } : g)),
    }));
    flash(`Upgraded ${item.name} to +${item.level + 1}`);
  };

  // Socket gem into gear piece
  const handleSocketGem = (item: GearItem, socketIdx: number, gem: GemItem) => {
    onUpdateSave((prev) => {
      const target = prev.gearBag.find((g) => g.uid === item.uid);
      if (!target || socketIdx < 0 || socketIdx >= target.sockets.length) return prev;
      if (!prev.gemBag.some((b) => b.uid === gem.uid)) return prev;

      const prevGem = target.sockets[socketIdx];
      const nextGemBag = prev.gemBag.filter((b) => b.uid !== gem.uid);
      if (prevGem) nextGemBag.push(prevGem);

      return {
        ...prev,
        gemBag: nextGemBag,
        gearBag: prev.gearBag.map((g) =>
          g.uid === item.uid
            ? {
                ...g,
                sockets: g.sockets.map((s, idx) => (idx === socketIdx ? gem : s)),
              }
            : g
        ),
      };
    });
    setActiveSocketIdx(null);
    flash(`Socketed ${GEM_META[gem.type].name} ${getRomanTier(gem.tier)} into ${item.name}`);
  };

  // Unsocket gem back to bag
  const handleUnsocketGem = (item: GearItem, socketIdx: number) => {
    const existing = item.sockets[socketIdx];
    if (!existing) return;
    onUpdateSave((prev) => ({
      ...prev,
      gemBag: [...prev.gemBag, existing],
      gearBag: prev.gearBag.map((g) =>
        g.uid === item.uid
          ? {
              ...g,
              sockets: g.sockets.map((s, idx) => (idx === socketIdx ? null : s)),
            }
          : g
      ),
    }));
    flash(`Returned ${GEM_META[existing.type].name} ${getRomanTier(existing.tier)} to bag`);
  };

  // Fuse 3 matching gems into next tier
  const handleFuseGem = (type: GemType, tier: number) => {
    if (!canFuseGems(save.gemBag, type, tier)) return;
    onUpdateSave((prev) => {
      if (!canFuseGems(prev.gemBag, type, tier)) return prev;
      let removed = 0;
      const nextGemBag = prev.gemBag.filter((g) => {
        if (removed < 3 && g.type === type && g.tier === tier) {
          removed += 1;
          return false;
        }
        return true;
      });
      nextGemBag.push(createGem(type, tier + 1));
      return { ...prev, gemBag: nextGemBag };
    });
    flash(`Fused 3× ${GEM_META[type].name} ${getRomanTier(tier)} into ${GEM_META[type].name} ${getRomanTier(tier + 1)}`);
  };

  const renderGearPicker = () => (
    <div className="space-y-2 max-h-[380px] overflow-y-auto lumanto-scroll pr-1">
      {save.gearBag.map((item) => {
        const active = selectedGear?.uid === item.uid;
        const rarity = RARITY_META[item.rarity];
        const eq = equippedUids.has(item.uid);
        return (
          <button
            key={item.uid}
            onClick={() => {
              setSelectedGearUid(item.uid);
              setActiveSocketIdx(null);
            }}
            className={`w-full text-left rounded-xl p-3 border transition-all cursor-pointer ${
              active
                ? 'bg-[#1c362c] border-[#f0c46c] shadow-[0_0_16px_rgba(240,196,108,0.16)]'
                : 'lumanto-card lumanto-card-interactive'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#f6ead0] truncate">
                  {item.name}
                  {item.level > 0 && <span className="ml-1 font-mono-nums text-[#ffd966]">+{item.level}</span>}
                </div>
                <div className="text-[11px] flex items-center gap-1.5 mt-0.5">
                  <span style={{ color: rarity.color }}>{item.rarity}</span>
                  <span className="text-white/25">·</span>
                  <span className="text-[#bfb59f]">{GEAR_SLOT_META[item.slot].label}</span>
                  {eq && <span className="text-[#6ee09a]">· Equipped</span>}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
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
          </button>
        );
      })}
    </div>
  );

  return (
    <motion.div
      key="forge"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="lumanto-panel rounded-2xl p-5 md:p-6 max-w-6xl mx-auto flex flex-col gap-5"
    >
      {/* Header & Currency Strip */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#d9a043]/15">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f6e8c8]">Forge & Gems</h2>
          <p className="text-xs text-[#bfb59f] mt-1">
            Upgrade gear pieces up to +{GEAR_MAX_LEVEL}, slot elemental gems into sockets, fuse higher tiers, and empower your weapon aura.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-nums">
          <span className="text-[#f0c46c]">{save.essence} Essence</span>
          <span className="text-[#7fe3ff] flex items-center gap-1">
            <Diamond className="w-3.5 h-3.5" />
            {save.crystals} Crystals
          </span>
          <span className="text-[#a8d5ba]">{save.stones.rough}R</span>
          <span className="text-[#78c6f2]">{save.stones.cut}C</span>
          <span className="text-[#d88cff]">{save.stones.pure}P</span>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0b1512]/80 border border-[#d9a043]/20 text-xs">
          {[
            { id: 'upgrade' as ForgeSubTab, label: 'Gear Upgrade', icon: Hammer },
            { id: 'sockets' as ForgeSubTab, label: 'Gem Sockets', icon: Gem },
            { id: 'craft' as ForgeSubTab, label: 'Fuse & Drops', icon: Sparkles },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => {
                setSubTab(id);
                setActiveSocketIdx(null);
              }}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold cursor-pointer transition-colors ${
                subTab === id
                  ? 'bg-[#d9a043]/25 text-[#fae3a7] border border-[#d9a043]/50'
                  : 'text-[#b5ab96] hover:text-[#f3ead8]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {notice && (
          <div className="rounded-lg px-3.5 py-1.5 bg-[#1b3a2e]/90 border border-[#6ee09a]/50 text-xs text-[#dcffe9]">
            {notice}
          </div>
        )}
      </div>

      {/* Sub-Tab 1: Gear Upgrade + Weapon Aura */}
      {subTab === 'upgrade' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5">
              <div className="text-xs font-semibold text-[#d9c9a3] mb-2">Select Gear to Upgrade</div>
              {save.gearBag.length === 0 ? (
                <div className="lumanto-card rounded-xl p-5 text-xs text-slate-400">
                  No gear pieces available yet. Hunt monsters, elites, and bosses to find random gear drops and open treasure chests.
                </div>
              ) : (
                renderGearPicker()
              )}
            </div>

            <div className="lg:col-span-7">
              {selectedGear ? (
                (() => {
                  const rarity = RARITY_META[selectedGear.rarity];
                  const isMax = selectedGear.level >= GEAR_MAX_LEVEL;
                  const cost = getGearUpgradeCost(selectedGear);
                  const canAfford = !isMax && save.essence >= cost.essence && save.crystals >= cost.crystals;
                  const curStats = formatGearStats(getGearEffectiveStats(selectedGear, false));
                  const nextStats = formatGearStats(
                    getGearEffectiveStats(selectedGear, false, Math.min(GEAR_MAX_LEVEL, selectedGear.level + 1))
                  );

                  return (
                    <div
                      className="rounded-2xl p-5 border bg-[#11201a]/90 flex flex-col gap-5"
                      style={{ borderColor: `${rarity.border}88` }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold" style={{ color: rarity.color }}>
                            {selectedGear.rarity} · {GEAR_SLOT_META[selectedGear.slot].label}
                          </div>
                          <h3 className="font-display text-2xl font-bold text-[#f8ecd2] mt-0.5">
                            {selectedGear.name}
                          </h3>
                        </div>
                        <div className="font-mono-nums text-xl font-bold text-[#ffd966]">
                          +{selectedGear.level} / +{GEAR_MAX_LEVEL}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="lumanto-card rounded-xl p-4">
                          <div className="text-[11px] uppercase tracking-wider text-[#9f9785] mb-2">Current Base Stats</div>
                          <div className="space-y-1.5 text-sm font-mono-nums text-[#e6dac0]">
                            {curStats.map((st) => (
                              <div key={st.key} className="flex items-center justify-between">
                                <span className="text-[#bfb59f]">{st.label}</span>
                                <span>{st.value}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className="rounded-xl p-4 border border-[#6ee09a]/35 bg-[#122b22]/75">
                          <div className="text-[11px] uppercase tracking-wider text-[#8ce6b0] mb-2">
                            {isMax ? 'Maximum Level' : `At +${selectedGear.level + 1}`}
                          </div>
                          <div className="space-y-1.5 text-sm font-mono-nums text-[#dcffe9]">
                            {nextStats.map((st) => (
                              <div key={st.key} className="flex items-center justify-between">
                                <span className="text-[#9fd4b3]">{st.label}</span>
                                <span className="font-bold text-[#7ee8a8]">{st.value}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          onClick={() => handleUpgradeGear(selectedGear)}
                          disabled={!canAfford}
                          className="lumanto-btn-primary flex-1 py-3 px-5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Hammer className="w-4 h-4" />
                          {isMax ? (
                            <span>Max Upgrade Reached</span>
                          ) : (
                            <span className="font-mono-nums">
                              Upgrade to +{selectedGear.level + 1} · {cost.essence} Ess · {cost.crystals} Crystals
                            </span>
                          )}
                        </button>
                        <button
                          onClick={() => setSubTab('sockets')}
                          className="lumanto-btn-ghost py-3 px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Gem className="w-3.5 h-3.5 text-[#c27dff]" />
                          <span>Manage Sockets</span>
                        </button>
                      </div>
                    </div>
                  );
                })()
              ) : null}
            </div>
          </div>

          {/* Preserved Hero Weapon Aura Elemental Forge */}
          <div className="pt-5 border-t border-[#d9a043]/20 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-5 lumanto-card rounded-2xl p-4 flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center border-2 shrink-0"
                style={{
                  borderColor: ELEMENT_META[save.forgeElement].color,
                  boxShadow: `0 0 ${10 + save.forgeLevel * 3}px ${ELEMENT_META[save.forgeElement].glow}`,
                  background: `radial-gradient(circle, ${ELEMENT_META[save.forgeElement].softBg}, rgba(10,18,15,0.9))`,
                }}
              >
                <ElementIcon element={save.forgeElement} className="w-8 h-8" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold" style={{ color: RARITY_META[getForgeTierName(save.forgeLevel)].color }}>
                  Hero Weapon Aura · {getForgeTierName(save.forgeLevel)}
                </div>
                <div className="font-display text-lg font-bold text-[#f8ecd2] font-mono-nums">
                  +{save.forgeLevel}/{FORGE_MAX_LEVEL} · +{getForgeBonusPercent(save.forgeLevel)}% Global Dmg
                </div>
                <button
                  onClick={handleUpgradeAura}
                  disabled={!canUpgradeAura}
                  className="lumanto-btn-ghost mt-2 py-1.5 px-3 rounded-lg text-[11px] font-mono-nums font-semibold cursor-pointer disabled:opacity-45"
                >
                  {save.forgeLevel >= FORGE_MAX_LEVEL
                    ? 'Max Aura'
                    : `Enchant +${save.forgeLevel + 1} · ${auraCost.essence} Ess · ${auraCost.stones} ${auraCost.tier}`}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="text-xs font-semibold text-[#e8d9b5] mb-2">Aura Element Color</div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {ALL_ELEMENTS.map((el) => {
                  const active = save.forgeElement === el;
                  return (
                    <button
                      key={el}
                      onClick={() => onUpdateSave((prev) => ({ ...prev, forgeElement: el }))}
                      className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#223b31] border-[#f0c46c] text-[#f8ecd2]'
                          : 'lumanto-card text-[#bfb59f] hover:text-[#f8ecd2]'
                      }`}
                    >
                      <ElementIcon element={el} className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{ELEMENT_META[el].name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 2: Gem Sockets */}
      {subTab === 'sockets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5">
            <div className="text-xs font-semibold text-[#d9c9a3] mb-2">Choose Gear Piece</div>
            {renderGearPicker()}
          </div>

          <div className="lg:col-span-7 space-y-4">
            {selectedGear && (
              <div className="lumanto-card rounded-2xl p-5 space-y-4">
                <div>
                  <div className="text-xs font-semibold" style={{ color: RARITY_META[selectedGear.rarity].color }}>
                    {selectedGear.rarity} · {selectedGear.sockets.length} {selectedGear.sockets.length === 1 ? 'Socket' : 'Sockets'}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#f8ecd2]">
                    {selectedGear.name}
                    {selectedGear.level > 0 && (
                      <span className="ml-1.5 font-mono-nums text-[#ffd966]">+{selectedGear.level}</span>
                    )}
                  </h3>
                </div>

                {/* Sockets Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {selectedGear.sockets.map((gem, idx) => {
                    const isSelected = activeSocketIdx === idx;
                    const meta = gem ? GEM_META[gem.type] : null;
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl p-4 border text-center flex flex-col items-center justify-between gap-2.5 transition-all ${
                          isSelected
                            ? 'bg-[#213a30] border-[#ffd966] shadow-[0_0_18px_rgba(255,217,102,0.2)]'
                            : 'bg-[#0b1512]/80 border-white/15'
                        }`}
                      >
                        <div className="text-[11px] uppercase tracking-wider text-[#9c9482]">
                          Socket {idx + 1}
                        </div>
                        {gem && meta ? (
                          <>
                            <div
                              className="w-12 h-12 rounded-full flex items-center justify-center border-2"
                              style={{
                                borderColor: meta.color,
                                background: `radial-gradient(circle, ${meta.glow}, rgba(8,12,11,0.9))`,
                                boxShadow: `0 0 14px ${meta.glow}`,
                              }}
                            >
                              <Gem className="w-5 h-5" style={{ color: meta.color }} />
                            </div>
                            <div>
                              <div className="text-xs font-bold text-[#f8ecd2]">
                                {meta.name} {getRomanTier(gem.tier)}
                              </div>
                              <div className="text-[11px] font-mono-nums text-[#8ce6b0]">
                                {formatGemBonus(gem)}
                              </div>
                            </div>
                            <button
                              onClick={() => handleUnsocketGem(selectedGear, idx)}
                              className="w-full py-1.5 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-[#3a1f1c] text-[#d6c9b2] hover:text-[#ffbdb0] flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => setActiveSocketIdx(idx)}
                              className="w-12 h-12 rounded-full border-2 border-dashed border-[#d9a043]/55 flex items-center justify-center text-[#d9a043] hover:border-[#ffd966] hover:text-[#ffd966] cursor-pointer"
                            >
                              <Plus className="w-5 h-5" />
                            </button>
                            <div className="text-xs text-[#9e9682]">
                              {isSelected ? 'Pick a gem below' : 'Empty Socket'}
                            </div>
                            <button
                              onClick={() => setActiveSocketIdx(idx)}
                              className="w-full py-1.5 rounded-lg text-[11px] font-semibold lumanto-btn-ghost cursor-pointer"
                            >
                              {isSelected ? 'Selecting...' : 'Add Gem'}
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Loose Gems Picker */}
                <div className="pt-4 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs mb-2.5">
                    <span className="font-semibold text-[#e8d9b5]">
                      Available Gems ({save.gemBag.length})
                    </span>
                    <span className="text-[#a89f8d]">
                      {activeSocketIdx !== null
                        ? `Slotting into Socket ${activeSocketIdx + 1}`
                        : 'Click a gem to fill the next empty socket'}
                    </span>
                  </div>

                  {save.gemBag.length === 0 ? (
                    <div className="rounded-xl p-4 bg-black/35 border border-white/10 text-xs text-slate-400 text-center">
                      No loose gems in your bag. Gems drop randomly from monsters, elite commanders, bosses, and treasure chests during runs.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto lumanto-scroll pr-1">
                      {save.gemBag.map((gem) => {
                        const meta = GEM_META[gem.type];
                        const targetIdx =
                          activeSocketIdx !== null
                            ? activeSocketIdx
                            : selectedGear.sockets.findIndex((s) => s === null);
                        const disabled = targetIdx < 0;

                        return (
                          <button
                            key={gem.uid}
                            disabled={disabled}
                            onClick={() => !disabled && handleSocketGem(selectedGear, targetIdx, gem)}
                            className={`rounded-xl p-3 border text-left flex items-center gap-2.5 transition-all ${
                              disabled
                                ? 'bg-[#0b1411]/60 border-white/5 opacity-45 cursor-not-allowed'
                                : 'bg-[#0f1d18]/90 hover:bg-[#1a3329] cursor-pointer'
                            }`}
                            style={{ borderColor: disabled ? undefined : `${meta.color}66` }}
                          >
                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                              style={{
                                borderColor: `${meta.color}88`,
                                background: `radial-gradient(circle, ${meta.glow}, rgba(8,12,11,0.9))`,
                              }}
                            >
                              <Gem className="w-4 h-4" style={{ color: meta.color }} />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#f5ead4] truncate">
                                {meta.name} {getRomanTier(gem.tier)}
                              </div>
                              <div className="text-[10px] font-mono-nums text-[#8ce6b0]">
                                {formatGemBonus(gem)}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Fuse & Craft */}
      {subTab === 'craft' && (
        <div className="space-y-5">
          {/* Field Drop Loot Table (Gems, Gear, Crystals & Stones are earned in combat) */}
          <div className="lumanto-card rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-lg font-bold text-white">Battlefield Drop Sources</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Gems, Gear, Crystals, and Enhancement Stones drop physically on the field from defeated foes. Higher difficulties boost drop odds and rarity.
                </p>
              </div>
              <span className="text-[11px] font-mono-nums text-[#fbbf24]">
                Hard +28% Luck · Hell +55% Luck
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg p-3.5 bg-white/[0.03] border border-white/[0.08] space-y-2">
                <div className="font-display text-sm font-bold text-slate-200">Monsters</div>
                <div className="space-y-1 font-mono-nums text-[11px] text-slate-400">
                  <div className="flex justify-between"><span>Crystals</span><span className="text-[#38bdf8]">3.2%</span></div>
                  <div className="flex justify-between"><span>Rough / Cut Stone</span><span className="text-[#6ee7b7]">1.9%</span></div>
                  <div className="flex justify-between"><span>Gem (Tier I–II)</span><span className="text-[#d8b4fe]">0.85%</span></div>
                  <div className="flex justify-between"><span>Gear Relic</span><span className="text-[#fbbf24]">0.32%</span></div>
                </div>
              </div>
              <div className="rounded-lg p-3.5 bg-white/[0.03] border border-[#fbbf24]/25 space-y-2">
                <div className="font-display text-sm font-bold text-[#fbbf24]">Elites & Commanders</div>
                <div className="space-y-1 font-mono-nums text-[11px] text-slate-300">
                  <div className="flex justify-between"><span>1–2 Crystals</span><span className="text-[#38bdf8]">58%</span></div>
                  <div className="flex justify-between"><span>Cut / Pure Stone</span><span className="text-[#6ee7b7]">42%</span></div>
                  <div className="flex justify-between"><span>Gem (Tier I–II)</span><span className="text-[#d8b4fe]">28%</span></div>
                  <div className="flex justify-between"><span>Gear Relic + Chest</span><span className="text-[#fbbf24]">18% / 50%</span></div>
                </div>
              </div>
              <div className="rounded-lg p-3.5 bg-red-950/20 border border-red-400/30 space-y-2">
                <div className="font-display text-sm font-bold text-red-300">Bosses & Sovereigns</div>
                <div className="space-y-1 font-mono-nums text-[11px] text-slate-200">
                  <div className="flex justify-between"><span>Crystal Fountain</span><span className="text-[#38bdf8]">3–6 Guaranteed</span></div>
                  <div className="flex justify-between"><span>Cut / Pure Stones</span><span className="text-[#6ee7b7]">1–2 Guaranteed</span></div>
                  <div className="flex justify-between"><span>Gems (Tier II–III)</span><span className="text-[#d8b4fe]">1–2 Guaranteed</span></div>
                  <div className="flex justify-between"><span>High-Rarity Gear</span><span className="text-[#fbbf24]">1 Guaranteed</span></div>
                </div>
              </div>
            </div>
          </div>

          {/* 3-to-1 Gem Fusion Matrix */}
          <div>
            <div className="text-xs font-semibold text-[#e8d9b5] mb-3">
              Gem Fusion — Combine 3 matching gems to create the next tier (up to Tier {getRomanTier(GEM_MAX_TIER)})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {ALL_GEM_TYPES.map((type) => {
                const meta = GEM_META[type];
                return (
                  <div
                    key={type}
                    className="rounded-xl p-4 border bg-[#0f1d18]/90 space-y-2.5"
                    style={{ borderColor: `${meta.color}44` }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Gem className="w-4 h-4" style={{ color: meta.color }} />
                        <span className="font-display text-base font-bold text-[#f8ecd2]">{meta.name}</span>
                      </div>
                      <span className="text-[11px] text-[#a6e0bc]">{meta.label}</span>
                    </div>

                    <div className="space-y-1.5">
                      {[1, 2, 3, 4].map((tier) => {
                        const count = save.gemBag.filter((g) => g.type === type && g.tier === tier).length;
                        const ready = canFuseGems(save.gemBag, type, tier);
                        return (
                          <div
                            key={tier}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#09120f]/80 border border-white/5 text-xs font-mono-nums"
                          >
                            <span className="text-[#d6ccb6]">
                              {getRomanTier(tier)} <ArrowRight className="inline w-3 h-3 text-[#d9a043]" /> {getRomanTier(tier + 1)}
                            </span>
                            <span className={ready ? 'text-[#ffd966] font-bold' : 'text-[#8e8878]'}>
                              {count}/3
                            </span>
                            <button
                              disabled={!ready}
                              onClick={() => handleFuseGem(type, tier)}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                                ready
                                  ? 'lumanto-btn-primary cursor-pointer'
                                  : 'bg-white/5 text-[#6e6a60] cursor-not-allowed'
                              }`}
                            >
                              Fuse
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
