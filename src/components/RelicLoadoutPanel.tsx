import { useState } from 'react';
import { Check, Crown, Plus, Shield, Sparkles, X } from 'lucide-react';
import {
  MAX_EQUIPPED_RELICS,
  computeRelicCollectionBonuses,
  formatRelicBonusList,
  getEquippableRelicById,
  getEquippableRelicCatalog,
  isRelicCollected,
  sanitizeEquippedRelics,
} from '../game/achievements';
import { ELEMENT_META, RARITY_META } from '../game/data';
import type { PersistentSave } from '../game/types';
import { ElementIcon } from './CreaturePortrait';

interface RelicLoadoutPanelProps {
  save: PersistentSave;
  onUpdateSave: (updater: (prev: PersistentSave) => PersistentSave) => void;
  onOpenCollection: () => void;
}

type PoolFilter = 'all' | 'trophy' | 'field';

export function RelicLoadoutPanel({ save, onUpdateSave, onOpenCollection }: RelicLoadoutPanelProps) {
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [filter, setFilter] = useState<PoolFilter>('all');
  const [notice, setNotice] = useState<string | null>(null);

  const equippedIds = sanitizeEquippedRelics(save);
  const equippedSet = new Set(equippedIds);
  const catalog = getEquippableRelicCatalog();
  const collected = catalog.filter((r) => isRelicCollected(r.id, save));
  const filteredPool = collected.filter((r) => filter === 'all' || r.source === filter);

  const activeBonuses = computeRelicCollectionBonuses(save);
  const bonusRows = formatRelicBonusList(activeBonuses);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const handleEquip = (relicId: string, name: string) => {
    onUpdateSave((prev) => {
      const cur = sanitizeEquippedRelics(prev);
      if (cur.includes(relicId)) return prev;
      let next = [...cur];
      if (selectedSlot !== null && selectedSlot >= 0 && selectedSlot < MAX_EQUIPPED_RELICS) {
        if (selectedSlot < next.length) {
          next[selectedSlot] = relicId;
        } else {
          next.push(relicId);
        }
      } else if (next.length < MAX_EQUIPPED_RELICS) {
        next.push(relicId);
      } else {
        return prev;
      }
      return {
        ...prev,
        equippedRelics: next.slice(0, MAX_EQUIPPED_RELICS),
      };
    });
    if (selectedSlot !== null) {
      flash(`Equipped ${name} into Slot ${selectedSlot + 1}`);
      setSelectedSlot(null);
    } else if (equippedIds.length < MAX_EQUIPPED_RELICS) {
      flash(`Equipped ${name} to active loadout`);
    }
  };

  const handleUnequip = (relicId: string, name?: string) => {
    onUpdateSave((prev) => ({
      ...prev,
      equippedRelics: sanitizeEquippedRelics(prev).filter((id) => id !== relicId),
    }));
    if (name) flash(`Unequipped ${name}`);
  };

  const handleClearAll = () => {
    onUpdateSave((prev) => ({ ...prev, equippedRelics: [] }));
    setSelectedSlot(null);
    flash('Cleared active relic loadout');
  };

  return (
    <div className="space-y-5">
      {/* 3 Active Relic Loadout Slots */}
      <section className="rounded-2xl p-5 border border-[#d9a043]/30 bg-[#0d1915]/90 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-[#d9a043] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Active Combat Loadout</span>
            </div>
            <h3 className="font-display text-xl font-bold text-[#f8ecd2] mt-0.5">
              Equipped Relics ({equippedIds.length}/{MAX_EQUIPPED_RELICS})
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {equippedIds.length > 0 && (
              <button
                onClick={handleClearAll}
                className="lumanto-btn-ghost px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Clear All
              </button>
            )}
            <button
              onClick={onOpenCollection}
              className="lumanto-btn-ghost px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer text-[#f0cf82]"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Unlock More Relics</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: MAX_EQUIPPED_RELICS }).map((_, slotIdx) => {
            const relicId = equippedIds[slotIdx];
            const info = relicId ? getEquippableRelicById(relicId) : undefined;
            const isTargeting = selectedSlot === slotIdx;

            if (!info) {
              return (
                <button
                  key={slotIdx}
                  onClick={() => setSelectedSlot(isTargeting ? null : slotIdx)}
                  className={`rounded-xl p-5 border-2 border-dashed flex flex-col items-center justify-center text-center gap-2 min-h-[172px] transition-all cursor-pointer ${
                    isTargeting
                      ? 'bg-[#1a3329]/80 border-[#ffd966] shadow-[0_0_20px_rgba(255,217,102,0.18)]'
                      : 'bg-[#09120f]/75 border-[#d9a043]/30 hover:border-[#d9a043]/65'
                  }`}
                >
                  <div className="w-11 h-11 rounded-full border border-dashed border-[#d9a043]/55 flex items-center justify-center text-[#d9a043]">
                    <Plus className="w-5 h-5" />
                  </div>
                  <div className="text-xs font-bold uppercase tracking-wider text-[#cfc3aa]">
                    Relic Slot {slotIdx + 1}
                  </div>
                  <div className="text-[11px] text-[#8f8878]">
                    {isTargeting ? 'Pick a collected relic below' : 'Empty · Click to assign'}
                  </div>
                </button>
              );
            }

            const rarity = RARITY_META[info.rarity];
            const elMeta = ELEMENT_META[info.element];

            return (
              <div
                key={slotIdx}
                className={`rounded-xl p-4 border flex flex-col justify-between gap-3 min-h-[172px] transition-all ${
                  isTargeting
                    ? 'bg-[#213b30]/95 border-[#ffd966] shadow-[0_0_22px_rgba(255,217,102,0.22)]'
                    : 'bg-[#142821]/92'
                }`}
                style={isTargeting ? undefined : { borderColor: `${rarity.border}99`, boxShadow: `0 0 18px ${rarity.glow}` }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono-nums uppercase tracking-wider text-[#bfb59f]">
                      Slot {slotIdx + 1}
                    </span>
                    <span className="font-semibold" style={{ color: rarity.color }}>
                      {info.source === 'trophy' ? 'Trophy' : 'Field'} · {info.rarity}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 mt-2.5">
                    <div
                      className="w-12 h-12 rounded-full border-2 flex items-center justify-center shrink-0"
                      style={{
                        borderColor: elMeta.color,
                        background: `radial-gradient(circle, ${elMeta.glow}, rgba(8,14,12,0.92))`,
                        boxShadow: `0 0 14px ${elMeta.glow}`,
                      }}
                    >
                      <ElementIcon element={info.element} className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold text-[#f8ecd2] truncate">{info.name}</div>
                      <div className="text-xs font-mono-nums font-semibold text-[#8ce8b2] mt-0.5">
                        {info.perkLabel}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                  <button
                    onClick={() => setSelectedSlot(isTargeting ? null : slotIdx)}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      isTargeting
                        ? 'bg-[#d9a043]/30 text-[#fff0c2] border border-[#ffd966]/70'
                        : 'lumanto-btn-ghost'
                    }`}
                  >
                    {isTargeting ? 'Pick Replacement...' : 'Swap'}
                  </button>
                  <button
                    onClick={() => handleUnequip(info.id, info.name)}
                    className="py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-[#3a1f1c] text-[#d6c9b2] hover:text-[#ffbdb0] flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Combined Active Combat Perks Bar */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#e8d9b5]">Active Run Perks from Loadout</span>
          {bonusRows.length === 0 ? (
            <span className="text-xs text-[#9c9482]">
              No relics equipped. Equip collected relics below to activate passive buffs in runs.
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-nums">
              {bonusRows.map((row) => (
                <span
                  key={row.key}
                  className="px-2.5 py-1 rounded-md bg-[#122a20] border border-[#6ee09a]/40 text-[#8ce8b2] font-semibold"
                >
                  {row.value} {row.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </section>

      {notice && (
        <div className="rounded-xl px-4 py-2.5 bg-[#1b3a2e]/90 border border-[#6ee09a]/50 text-xs text-[#dcffe9] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#ffd966] shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Collected Relics Pool */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[#f6e8c8]">
              Collected Relics ({collected.length}/{catalog.length})
            </h3>
            <p className="text-xs text-[#bfb59f]">
              {selectedSlot !== null
                ? `Select a relic to equip into Slot ${selectedSlot + 1}.`
                : equippedIds.length >= MAX_EQUIPPED_RELICS
                  ? 'All 3 slots are filled — click Swap on a slot above to replace a relic.'
                  : 'Click Equip to activate a collected relic for your upcoming Vigil runs.'}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0b1512]/80 border border-[#d9a043]/15 text-xs">
            {[
              { id: 'all' as PoolFilter, label: `All (${collected.length})` },
              { id: 'trophy' as PoolFilter, label: 'Trophy' },
              { id: 'field' as PoolFilter, label: 'Field' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                  filter === f.id
                    ? 'bg-[#d9a043]/25 text-[#fae3a7] border border-[#d9a043]/45'
                    : 'text-[#b5ab96] hover:text-[#f3ead8]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {collected.length === 0 ? (
          <div className="lumanto-card rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <Crown className="w-8 h-8 text-[#d9a043]/80" />
            <div className="font-display text-lg font-bold text-[#f6e8c8]">No Relics Collected Yet</div>
            <p className="text-xs text-[#bfb59f] max-w-md leading-relaxed">
              Discover Field Relics during your Vigil runs, complete combat challenges, or awaken Sacred Trophy Relics with Crystals in the Relics Collection.
            </p>
            <button
              onClick={onOpenCollection}
              className="lumanto-btn-primary px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer mt-1"
            >
              Browse Relics Collection
            </button>
          </div>
        ) : filteredPool.length === 0 ? (
          <div className="lumanto-card rounded-xl p-6 text-center text-xs text-[#9c9482]">
            No relics collected in this category yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredPool.map((info) => {
              const equipped = equippedSet.has(info.id);
              const rarity = RARITY_META[info.rarity];
              const elMeta = ELEMENT_META[info.element];
              const canEquip = !equipped && (selectedSlot !== null || equippedIds.length < MAX_EQUIPPED_RELICS);

              return (
                <div
                  key={info.id}
                  className={`rounded-xl p-3.5 border flex flex-col justify-between gap-3 transition-all ${
                    equipped
                      ? 'bg-[#193329]/95 border-[#f0c46c] shadow-[0_0_16px_rgba(240,196,108,0.16)]'
                      : 'lumanto-card'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold uppercase tracking-wider" style={{ color: rarity.color }}>
                        {info.source === 'trophy' ? 'Trophy' : 'Field'} · {info.rarity}
                      </span>
                      <ElementIcon element={info.element} className="w-4 h-4" />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-10 h-10 rounded-full border flex items-center justify-center shrink-0"
                        style={{
                          borderColor: `${elMeta.color}99`,
                          background: `radial-gradient(circle, ${elMeta.softBg}, rgba(8,12,11,0.9))`,
                        }}
                      >
                        <ElementIcon element={info.element} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#f8ecd2] truncate">{info.name}</div>
                        <div className="text-[11px] font-mono-nums font-semibold text-[#8ce8b2]">
                          {info.perkLabel}
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#aea694] leading-snug line-clamp-2">{info.description}</p>
                  </div>

                  <div className="pt-2 border-t border-white/10">
                    {equipped ? (
                      <button
                        onClick={() => handleUnequip(info.id, info.name)}
                        className="w-full py-1.5 rounded-lg text-xs font-semibold bg-[#d9a043]/20 border border-[#f0c46c]/60 text-[#fae3a7] hover:bg-[#3a1f1c] hover:border-[#f06e54]/50 hover:text-[#ffbdb0] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Equipped</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleEquip(info.id, info.name)}
                        disabled={!canEquip}
                        className={`w-full py-1.5 rounded-lg text-xs font-bold ${
                          canEquip
                            ? 'lumanto-btn-primary cursor-pointer'
                            : 'bg-white/5 border border-white/10 text-[#7d786b] cursor-not-allowed'
                        }`}
                      >
                        {selectedSlot !== null
                          ? `Equip to Slot ${selectedSlot + 1}`
                          : canEquip
                            ? 'Equip'
                            : 'Slots Full (3/3)'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
