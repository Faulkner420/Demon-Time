import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Lock, Sparkles, Shield, Wind, Zap, Heart, Swords, Timer } from 'lucide-react';
import { ELEMENT_META, HEROES, RARITY_META, getHeroById, getMoveById } from '../game/data';
import { computeHeroVisualMods } from '../game/gearSystem';
import type { HeroId, PersistentSave } from '../game/types';
import { ElementIcon } from './CreaturePortrait';
import { Hero3DPreview } from './Hero3DPreview';

interface HeroesPanelProps {
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
}

export function HeroesPanel({ save, onUpdateSave }: HeroesPanelProps) {
  const [selectedId, setSelectedId] = useState<HeroId>(save.selectedHero);

  const selected = getHeroById(selectedId);
  const selectedUnlocked = save.unlockedHeroes.includes(selected.id);
  const selectedEquipped = save.selectedHero === selected.id;
  const selectedElMeta = ELEMENT_META[selected.primaryElement];
  const secondaryElMeta = ELEMENT_META[selected.secondaryElement];
  const selectedMove = getMoveById(selected.startingMoveId);
  const canBuySelected = !selectedUnlocked && save.essence >= selected.unlockCost;
  const heroVisualMods = computeHeroVisualMods(save);

  const handleEquipOrUnlock = () => {
    if (!selectedUnlocked) {
      if (save.essence < selected.unlockCost) return;
      onUpdateSave((prev) => ({
        ...prev,
        essence: prev.essence - selected.unlockCost,
        unlockedHeroes: [...prev.unlockedHeroes, selected.id],
        selectedHero: selected.id,
      }));
      return;
    }
    onUpdateSave((prev) => ({
      ...prev,
      selectedHero: selected.id,
    }));
  };

  return (
    <motion.div
      key="heroes"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
    >
      {/* Left Stage: Interactive 360° 3D Preview & Hero Dossier */}
      <section className="lg:col-span-5 lumanto-panel rounded-xl overflow-hidden flex flex-col justify-between">
        <div>
          <Hero3DPreview
            hero={selected}
            unlocked={selectedUnlocked}
            forgeLevel={save.forgeLevel}
            forgeElement={save.forgeElement}
            visualMods={heroVisualMods}
          />

          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-medium flex-wrap">
                  <span className="text-[#fbbf24]">{selected.title}</span>
                  <span className="text-white/25">·</span>
                  <span style={{ color: selectedElMeta.color }}>{selectedElMeta.name}</span>
                  <span className="text-white/20">/</span>
                  <span style={{ color: secondaryElMeta.color }}>{secondaryElMeta.name}</span>
                  {heroVisualMods.weaponRarity && (
                    <>
                      <span className="text-white/25">·</span>
                      <span
                        className="inline-flex items-center gap-1"
                        style={{
                          color: RARITY_META[heroVisualMods.weaponRarity].color,
                        }}
                      >
                        <span>{heroVisualMods.weaponRarity} Glow</span>
                        {(heroVisualMods.weaponGemColors ?? []).slice(0, 3).map((hex, i) => (
                          <span
                            key={i}
                            className="w-2 h-2 rounded-full border border-white/40"
                            style={{ backgroundColor: hex, boxShadow: `0 0 6px ${hex}` }}
                          />
                        ))}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-white mt-0.5 truncate">
                  {selected.name}
                </h2>
              </div>
              <div
                className="w-10 h-10 rounded-lg border flex items-center justify-center shrink-0"
                style={{
                  borderColor: `${selectedElMeta.color}55`,
                  background: `radial-gradient(circle, ${selectedElMeta.softBg}, rgba(7,11,17,0.92))`,
                }}
              >
                <ElementIcon element={selected.primaryElement} className="w-5 h-5" />
              </div>
            </div>

            <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
              {selected.description}
            </p>

            {/* Combat Stats Grid */}
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              {[
                { label: 'Max HP', val: selected.stats.maxHp, icon: Heart, color: '#6ee7b7' },
                { label: 'Speed', val: selected.stats.moveSpeed, icon: Wind, color: '#7dd3fc' },
                { label: 'Power', val: `${Math.round(selected.stats.power * 100)}%`, icon: Swords, color: '#fbbf24' },
                { label: 'Armor', val: selected.stats.armor, icon: Shield, color: '#cbd5e1' },
                { label: 'Crit', val: `${Math.round(selected.stats.critChance * 100)}%`, icon: Zap, color: '#fde047' },
                { label: 'Cooldown', val: `-${Math.round(selected.stats.cooldownReduction * 100)}%`, icon: Timer, color: '#c4b5fd' },
              ].map(({ label, val, icon: StatIcon, color }) => (
                <div
                  key={label}
                  className="rounded-lg p-2.5 bg-white/[0.03] border border-white/[0.08]"
                >
                  <div className="flex items-center gap-1 text-[10px] text-slate-400">
                    <StatIcon className="w-3 h-3 shrink-0" style={{ color }} />
                    <span>{label}</span>
                  </div>
                  <div className="font-mono-nums text-sm font-bold text-white mt-0.5">{val}</div>
                </div>
              ))}
            </div>

            {/* Signature Starting Move */}
            <div className="rounded-lg p-3.5 bg-white/[0.03] border border-white/[0.08] space-y-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#fbbf24]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Signature: {selectedMove.name}</span>
                </div>
                <ElementIcon element={selectedMove.element} className="w-3.5 h-3.5 shrink-0" />
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{selectedMove.description}</p>
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 pb-5 sm:pb-6">
          <button
            type="button"
            onClick={handleEquipOrUnlock}
            disabled={selectedEquipped || (!selectedUnlocked && !canBuySelected)}
            className={`w-full py-3.5 px-6 font-display text-base font-extrabold tracking-wide uppercase flex items-center justify-center gap-2 transition-all ${
              selectedEquipped
                ? 'rounded-lg bg-[#10b981]/20 text-[#6ee7b7] border border-[#10b981]/45 cursor-default'
                : selectedUnlocked
                  ? 'lumanto-btn-primary dt-cut-btn cursor-pointer'
                  : canBuySelected
                    ? 'lumanto-btn-primary dt-cut-btn cursor-pointer'
                    : 'rounded-lg bg-white/[0.05] border border-white/10 text-slate-500 cursor-not-allowed'
            }`}
          >
            {selectedEquipped ? (
              <>
                <Check className="w-5 h-5" />
                <span>Active Hero</span>
              </>
            ) : selectedUnlocked ? (
              <span>Select Hero</span>
            ) : (
              <>
                <Lock className="w-4 h-4" />
                <span className="font-mono-nums">Unlock · {selected.unlockCost} Essence</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Right Column: Studio-Lit Hero Roster Grid */}
      <section className="lg:col-span-7 lumanto-panel rounded-xl p-5 sm:p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Hooded Heroes
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Click any hero to rotate their 3D model 360°, trigger weapon attacks, and inspect their combat profile.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono-nums text-slate-300">
            <span>
              {save.unlockedHeroes.length}/{HEROES.length} Unlocked
            </span>
            <span className="text-white/20">/</span>
            <span className="text-[#fbbf24] font-semibold">
              {save.essence.toLocaleString()} Essence
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {HEROES.map((hero) => {
            const unlocked = save.unlockedHeroes.includes(hero.id);
            const equipped = save.selectedHero === hero.id;
            const isSelected = selectedId === hero.id;
            const elColor = ELEMENT_META[hero.primaryElement].color;
            const move = getMoveById(hero.startingMoveId);

            return (
              <button
                key={hero.id}
                type="button"
                onClick={() => setSelectedId(hero.id)}
                className={`group relative overflow-hidden rounded-xl border text-left flex flex-col transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'border-[#fbbf24] bg-[#121c27] shadow-[0_12px_32px_rgba(245,158,11,0.22)] -translate-y-0.5'
                    : equipped
                      ? 'border-[#10b981]/65 bg-[#0f1c1d]'
                      : unlocked
                        ? 'border-white/[0.10] bg-white/[0.03] hover:border-white/30 hover:-translate-y-0.5'
                        : 'border-white/[0.06] bg-white/[0.015] opacity-80 hover:opacity-100 hover:border-white/25'
                }`}
              >
                {/* Studio-Lit Portrait Stage */}
                <div
                  className="relative w-full h-44 overflow-hidden border-b border-white/[0.08] bg-[#080d12]"
                  style={{
                    boxShadow: `inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -16px 26px rgba(0,0,0,0.65)`,
                  }}
                >
                  {hero.portraitUrl ? (
                    <img
                      src={hero.portraitUrl}
                      alt={`${hero.name} the ${hero.title}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{
                        background: `radial-gradient(ellipse 80% 70% at 50% 30%, ${elColor}44, #070b10 85%)`,
                      }}
                    >
                      <ElementIcon element={hero.primaryElement} className="w-16 h-16" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b1017] via-[#0b1017]/20 to-transparent" />

                  {/* Rim accent top sheen */}
                  <div
                    className="absolute inset-x-0 top-0 h-14 pointer-events-none"
                    style={{ background: `linear-gradient(to bottom, ${elColor}24, transparent)` }}
                  />

                  {/* Top status badges */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
                    {equipped ? (
                      <span className="px-1.5 py-[2px] rounded bg-[#10b981]/95 text-[9px] font-bold uppercase tracking-wide text-[#04140e]">
                        ON
                      </span>
                    ) : (
                      <span />
                    )}
                    <div className="flex items-center gap-1.5">
                      {!unlocked && (
                        <span className="w-5 h-5 rounded-md bg-black/75 border border-white/15 flex items-center justify-center text-slate-300">
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                      <span className="w-6 h-6 rounded-md bg-black/65 border border-white/15 flex items-center justify-center">
                        <ElementIcon element={hero.primaryElement} className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>

                  {/* Hero Identity */}
                  <div className="absolute bottom-3 left-3.5 right-3.5">
                    <div className="text-[11px] font-medium text-[#fbbf24]">
                      {hero.title} · {ELEMENT_META[hero.primaryElement].name}
                    </div>
                    <div className="font-display text-2xl font-extrabold text-white tracking-tight leading-tight">
                      {hero.name}
                    </div>
                  </div>
                </div>

                {/* Compact Card Footer */}
                <div className="p-3.5 flex flex-col gap-2.5 flex-1 justify-between">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-400 truncate">{move.name}</span>
                    {!unlocked && (
                      <span className="font-mono-nums font-semibold text-[#fbbf24] shrink-0">
                        {hero.unlockCost} Ess
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono-nums text-slate-300 pt-2 border-t border-white/[0.08]">
                    <span>HP {hero.stats.maxHp}</span>
                    <span>SPD {hero.stats.moveSpeed}</span>
                    <span>CRT {Math.round(hero.stats.critChance * 100)}%</span>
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
