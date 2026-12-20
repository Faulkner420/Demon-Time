import type {
  BountyMetric,
  DailyBountyQuest,
  ElementType,
  GearItem,
  GearRarity,
  GearSlot,
  GearStats,
  GemItem,
  GemType,
  PersistentSave,
} from './types';

export const GEAR_SLOTS: GearSlot[] = ['weapon', 'armor', 'helm', 'ring', 'amulet', 'boots'];

export const GEAR_SLOT_META: Record<GearSlot, { label: string; short: string }> = {
  weapon: { label: 'Weapon', short: 'WPN' },
  armor: { label: 'Armor', short: 'ARM' },
  helm: { label: 'Helm', short: 'HLM' },
  ring: { label: 'Ring', short: 'RNG' },
  amulet: { label: 'Amulet', short: 'AMU' },
  boots: { label: 'Boots', short: 'BTS' },
};

export const GEM_META: Record<
  GemType,
  { name: string; color: string; glow: string; statKey: keyof GearStats; label: string; perTier: number; isPct: boolean }
> = {
  ruby: {
    name: 'Ruby',
    color: '#ff5e5b',
    glow: 'rgba(255, 94, 91, 0.5)',
    statKey: 'power',
    label: 'Damage',
    perTier: 0.04,
    isPct: true,
  },
  emerald: {
    name: 'Emerald',
    color: '#4fd889',
    glow: 'rgba(79, 216, 137, 0.5)',
    statKey: 'maxHp',
    label: 'Max HP',
    perTier: 22,
    isPct: false,
  },
  sapphire: {
    name: 'Sapphire',
    color: '#52b8ff',
    glow: 'rgba(82, 184, 255, 0.5)',
    statKey: 'cooldownReduction',
    label: 'Cooldown',
    perTier: 0.025,
    isPct: true,
  },
  topaz: {
    name: 'Topaz',
    color: '#ffd24d',
    glow: 'rgba(255, 210, 77, 0.5)',
    statKey: 'critChance',
    label: 'Crit',
    perTier: 0.025,
    isPct: true,
  },
  amethyst: {
    name: 'Amethyst',
    color: '#c27dff',
    glow: 'rgba(194, 125, 255, 0.5)',
    statKey: 'armor',
    label: 'Armor',
    perTier: 5,
    isPct: false,
  },
  opal: {
    name: 'Opal',
    color: '#88f0ec',
    glow: 'rgba(136, 240, 236, 0.5)',
    statKey: 'moveSpeed',
    label: 'Speed',
    perTier: 0.03,
    isPct: true,
  },
};

export const ALL_GEM_TYPES: GemType[] = ['ruby', 'emerald', 'sapphire', 'topaz', 'amethyst', 'opal'];
export const GEAR_MAX_LEVEL = 10;
export const GEM_MAX_TIER = 5;

const RARITY_MULT: Record<GearRarity, number> = {
  Common: 1.0,
  Uncommon: 1.28,
  Rare: 1.62,
  Epic: 2.05,
  Ancestral: 2.55,
};

const RARITY_SOCKETS: Record<GearRarity, number> = {
  Common: 1,
  Uncommon: 1,
  Rare: 2,
  Epic: 2,
  Ancestral: 3,
};

const ALL_ELEMENTS: ElementType[] = [
  'fire',
  'water',
  'nature',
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

const SLOT_BASE_NAMES: Record<GearSlot, string[]> = {
  weapon: ['Glaive', 'Warblade', 'Crescent Staff', 'Longbow', 'Runic Mace', 'Spellscythe'],
  armor: ['Brigandine', 'Mail Hauberk', 'Spellplate', 'Vigil Coat', 'Raven Cuirass'],
  helm: ['Warhelm', 'Cowl', 'Iron Crown', 'Veiled Hood', 'Visor'],
  ring: ['Signet', 'Band', 'Loop', 'Seal Ring', 'Coil'],
  amulet: ['Talisman', 'Locket', 'Relic Charm', 'Medallion', 'Pendant'],
  boots: ['Greaves', 'Striders', 'Treads', 'Sabatons', 'Pathwalkers'],
};

const RARITY_PREFIXES: Record<GearRarity, string[]> = {
  Common: ['Worn', 'Iron', 'Sturdy', 'Simple'],
  Uncommon: ['Forged', 'Tempered', 'Mossy', 'Gilded'],
  Rare: ['Runic', 'Stormborn', 'Vigilant', 'Sanctified'],
  Epic: ['Nightfall', 'Dreadforged', 'Starwoven', 'Warden’s'],
  Ancestral: ['Sovereign', 'Demonbane', 'Immortal', 'Mythic'],
};

let uidCounter = 1;
function makeUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}_${Math.floor(Math.random() * 9999).toString(36)}`;
}

export function getRomanTier(tier: number): string {
  return ['I', 'II', 'III', 'IV', 'V'][Math.max(0, Math.min(4, tier - 1))] ?? 'I';
}

export function getGemStatBonus(gem: GemItem): GearStats {
  const m = GEM_META[gem.type];
  const scale = gem.tier * (1 + (gem.tier - 1) * 0.16);
  return { [m.statKey]: m.isPct ? Number((m.perTier * scale).toFixed(3)) : Math.round(m.perTier * scale) };
}

export function formatGemBonus(gem: GemItem): string {
  const m = GEM_META[gem.type];
  const bonus = getGemStatBonus(gem);
  const val = bonus[m.statKey] ?? 0;
  return m.isPct ? `+${Math.round(val * 100)}% ${m.label}` : `+${Math.round(val)} ${m.label}`;
}

export function createGem(type?: GemType, tier = 1): GemItem {
  const t = type ?? ALL_GEM_TYPES[Math.floor(Math.random() * ALL_GEM_TYPES.length)];
  return {
    uid: makeUid('gem'),
    type: t,
    tier: Math.max(1, Math.min(GEM_MAX_TIER, tier)),
  };
}

export function rollGearRarity(bonusLuck = 0): GearRarity {
  const r = Math.random() - bonusLuck;
  if (r < 0.05) return 'Ancestral';
  if (r < 0.18) return 'Epic';
  if (r < 0.42) return 'Rare';
  if (r < 0.72) return 'Uncommon';
  return 'Common';
}

export function createGearItem(opts: { slot?: GearSlot; rarity?: GearRarity; element?: ElementType; level?: number } = {}): GearItem {
  const slot = opts.slot ?? GEAR_SLOTS[Math.floor(Math.random() * GEAR_SLOTS.length)];
  const rarity = opts.rarity ?? rollGearRarity();
  const element = opts.element ?? ALL_ELEMENTS[Math.floor(Math.random() * ALL_ELEMENTS.length)];
  const mult = RARITY_MULT[rarity];

  const baseStats: GearStats = {};
  switch (slot) {
    case 'weapon':
      baseStats.power = Number((0.06 * mult).toFixed(3));
      baseStats.critChance = Number((0.02 * mult).toFixed(3));
      break;
    case 'armor':
      baseStats.maxHp = Math.round(24 * mult);
      baseStats.armor = Math.round(5 * mult);
      break;
    case 'helm':
      baseStats.maxHp = Math.round(16 * mult);
      baseStats.cooldownReduction = Number((0.022 * mult).toFixed(3));
      break;
    case 'ring':
      baseStats.critChance = Number((0.026 * mult).toFixed(3));
      baseStats.power = Number((0.03 * mult).toFixed(3));
      break;
    case 'amulet':
      baseStats.cooldownReduction = Number((0.028 * mult).toFixed(3));
      baseStats.maxHp = Math.round(14 * mult);
      baseStats.armor = Math.round(2.5 * mult);
      break;
    case 'boots':
      baseStats.moveSpeed = Number((0.036 * mult).toFixed(3));
      baseStats.armor = Math.round(3 * mult);
      break;
  }

  const prefixes = RARITY_PREFIXES[rarity];
  const nouns = SLOT_BASE_NAMES[slot];
  const name = `${prefixes[Math.floor(Math.random() * prefixes.length)]} ${nouns[Math.floor(Math.random() * nouns.length)]}`;
  const socketCount = RARITY_SOCKETS[rarity];

  return {
    uid: makeUid('gear'),
    name,
    slot,
    rarity,
    element,
    level: opts.level ?? 0,
    baseStats,
    sockets: Array.from({ length: socketCount }, () => null),
  };
}

export function getGearEffectiveStats(item: GearItem, includeGems = true, overrideLevel?: number): GearStats {
  const lvl = overrideLevel ?? item.level;
  const lvlMult = 1 + lvl * 0.14;
  const out: GearStats = {};
  const add = (src: GearStats, mult: number) => {
    if (src.power) out.power = (out.power ?? 0) + src.power * mult;
    if (src.maxHp) out.maxHp = (out.maxHp ?? 0) + Math.round(src.maxHp * mult);
    if (src.armor) out.armor = (out.armor ?? 0) + Math.round(src.armor * mult);
    if (src.moveSpeed) out.moveSpeed = (out.moveSpeed ?? 0) + src.moveSpeed * mult;
    if (src.critChance) out.critChance = (out.critChance ?? 0) + src.critChance * mult;
    if (src.cooldownReduction) out.cooldownReduction = (out.cooldownReduction ?? 0) + src.cooldownReduction * mult;
  };
  add(item.baseStats, lvlMult);
  if (includeGems) {
    for (const gem of item.sockets) {
      if (gem) add(getGemStatBonus(gem), 1);
    }
  }
  return out;
}

export function getGearUpgradeCost(item: GearItem): { essence: number; crystals: number } {
  const rMult = RARITY_MULT[item.rarity];
  const next = item.level + 1;
  return {
    essence: Math.round((45 + next * 38) * (0.75 + rMult * 0.28)),
    crystals: Math.max(1, Math.round((1 + Math.floor(next * 0.8)) * (0.8 + rMult * 0.22))),
  };
}

export function getGearSalvageValue(item: GearItem): { essence: number; crystals: number } {
  const rMult = RARITY_MULT[item.rarity];
  return {
    essence: Math.round((28 + item.level * 18) * rMult),
    crystals: Math.max(1, Math.round((1 + item.level * 0.45) * rMult * 0.8)),
  };
}

export function formatGearStats(stats: GearStats): { key: string; label: string; value: string }[] {
  const rows: { key: string; label: string; value: string }[] = [];
  if (stats.power) rows.push({ key: 'power', label: 'Damage', value: `+${Math.round(stats.power * 100)}%` });
  if (stats.maxHp) rows.push({ key: 'maxHp', label: 'Max HP', value: `+${Math.round(stats.maxHp)}` });
  if (stats.armor) rows.push({ key: 'armor', label: 'Armor', value: `+${Math.round(stats.armor)}` });
  if (stats.critChance) rows.push({ key: 'critChance', label: 'Crit', value: `+${Math.round(stats.critChance * 100)}%` });
  if (stats.cooldownReduction) rows.push({ key: 'cooldownReduction', label: 'Cooldown', value: `+${Math.round(stats.cooldownReduction * 100)}%` });
  if (stats.moveSpeed) rows.push({ key: 'moveSpeed', label: 'Speed', value: `+${Math.round(stats.moveSpeed * 100)}%` });
  return rows;
}

export function computeEquippedGearTotals(save: PersistentSave): Required<GearStats> {
  const totals: Required<GearStats> = {
    power: 0,
    maxHp: 0,
    armor: 0,
    moveSpeed: 0,
    critChance: 0,
    cooldownReduction: 0,
  };
  for (const slot of GEAR_SLOTS) {
    const uid = save.equippedGear?.[slot];
    if (!uid) continue;
    const item = save.gearBag?.find((g) => g.uid === uid);
    if (!item) continue;
    const st = getGearEffectiveStats(item, true);
    totals.power += st.power ?? 0;
    totals.maxHp += st.maxHp ?? 0;
    totals.armor += st.armor ?? 0;
    totals.moveSpeed += st.moveSpeed ?? 0;
    totals.critChance += st.critChance ?? 0;
    totals.cooldownReduction += st.cooldownReduction ?? 0;
  }
  return totals;
}

export function getStarterLoadout(): { gearBag: GearItem[]; equippedGear: Partial<Record<GearSlot, string>>; gemBag: GemItem[] } {
  const weapon: GearItem = {
    uid: 'starter_weapon',
    name: 'Vigil Iron Blade',
    slot: 'weapon',
    rarity: 'Uncommon',
    element: 'fire',
    level: 0,
    baseStats: { power: 0.08, critChance: 0.025 },
    sockets: [null],
  };
  const armor: GearItem = {
    uid: 'starter_armor',
    name: 'Warden Hauberk',
    slot: 'armor',
    rarity: 'Common',
    element: 'earth',
    level: 0,
    baseStats: { maxHp: 24, armor: 5 },
    sockets: [null],
  };
  const ring: GearItem = {
    uid: 'starter_ring',
    name: 'Runic Signet',
    slot: 'ring',
    rarity: 'Rare',
    element: 'arcane',
    level: 0,
    baseStats: { critChance: 0.04, power: 0.05 },
    sockets: [null, null],
  };
  const spareHelm = createGearItem({ slot: 'helm', rarity: 'Uncommon', element: 'nature' });
  const spareBoots = createGearItem({ slot: 'boots', rarity: 'Common', element: 'wind' });
  const gemBag: GemItem[] = [
    { uid: 'starter_ruby_1', type: 'ruby', tier: 1 },
    { uid: 'starter_emerald_1', type: 'emerald', tier: 1 },
    { uid: 'starter_topaz_1', type: 'topaz', tier: 1 },
    { uid: 'starter_ruby_2', type: 'ruby', tier: 1 },
  ];
  return {
    gearBag: [weapon, armor, ring, spareHelm, spareBoots],
    equippedGear: {
      weapon: weapon.uid,
      armor: armor.uid,
      ring: ring.uid,
    },
    gemBag,
  };
}

// =========================================================================
// DAILY BOUNTY QUEST SYSTEM (auto-refreshes every calendar day!)
// =========================================================================
export function getTodayDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTimeUntilDailyReset(): string {
  const now = new Date();
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  return `${h}h ${m}m`;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BOUNTY_POOL: {
  id: string;
  title: string;
  metric: BountyMetric;
  targets: number[];
  desc: (t: number) => string;
  rewards: DailyBountyQuest['rewards'];
}[] = [
  {
    id: 'slayer',
    title: 'Nightfall Purge',
    metric: 'kills',
    targets: [120, 180, 260],
    desc: (t) => `Slay ${t} monsters across any region.`,
    rewards: { crystals: 8, essence: 120, gemTier: 1 },
  },
  {
    id: 'elite_hunter',
    title: 'Elite Stalker',
    metric: 'elites',
    targets: [3, 5, 7],
    desc: (t) => `Defeat ${t} golden Elite Champions.`,
    rewards: { crystals: 10, essence: 150, stoneTier: 'cut', stoneAmount: 2 },
  },
  {
    id: 'boss_breaker',
    title: 'Sovereign Bane',
    metric: 'bosses',
    targets: [1, 2],
    desc: (t) => `Vanquish ${t} Boss ${t === 1 ? 'Guardian' : 'Guardians'} in combat.`,
    rewards: { crystals: 14, essence: 220, gearRarity: 'Rare' },
  },
  {
    id: 'treasure_seeker',
    title: 'Relic Plunderer',
    metric: 'chests',
    targets: [2, 3, 4],
    desc: (t) => `Open ${t} treasure chests dropped on the field.`,
    rewards: { crystals: 9, essence: 140, gemTier: 2 },
  },
  {
    id: 'survivor',
    title: 'Enduring Vigil',
    metric: 'surviveSec',
    targets: [180, 240, 300],
    desc: (t) => `Survive for ${Math.round(t / 60)} minutes in a single Hunt.`,
    rewards: { crystals: 11, essence: 160, stoneTier: 'rough', stoneAmount: 4 },
  },
  {
    id: 'ascendant',
    title: 'Power Unbound',
    metric: 'level',
    targets: [8, 10, 12],
    desc: (t) => `Reach Level ${t} during any Vigil run.`,
    rewards: { crystals: 10, essence: 150, gearRarity: 'Epic' },
  },
  {
    id: 'veteran',
    title: 'Seasoned Hunter',
    metric: 'runs',
    targets: [2, 3],
    desc: (t) => `Complete ${t} Hunts (victory or defeat).`,
    rewards: { crystals: 12, essence: 180, gemTier: 2 },
  },
];

export function generateDailyBounties(dateKey = getTodayDateKey()): DailyBountyQuest[] {
  let seed = 0;
  for (let i = 0; i < dateKey.length; i++) seed = (seed * 31 + dateKey.charCodeAt(i)) >>> 0;
  const rng = seededRand(seed);

  const pool = [...BOUNTY_POOL];
  const picks: DailyBountyQuest[] = [];
  for (let i = 0; i < 4 && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length);
    const tpl = pool.splice(idx, 1)[0];
    const target = tpl.targets[Math.floor(rng() * tpl.targets.length)];
    picks.push({
      id: `${dateKey}_${tpl.id}`,
      title: tpl.title,
      description: tpl.desc(target),
      metric: tpl.metric,
      target,
      progress: 0,
      claimed: false,
      rewards: { ...tpl.rewards },
    });
  }
  return picks;
}

export function ensureDailyBounties(save: PersistentSave): PersistentSave {
  const today = getTodayDateKey();
  if (save.dailyBountyDate === today && Array.isArray(save.dailyBounties) && save.dailyBounties.length > 0) {
    return save;
  }
  return {
    ...save,
    dailyBountyDate: today,
    dailyBounties: generateDailyBounties(today),
  };
}

export function applyRunToBounties(
  bounties: DailyBountyQuest[],
  run: { kills: number; elites: number; bosses: number; chests: number; surviveSec: number; level: number }
): DailyBountyQuest[] {
  return bounties.map((q) => {
    if (q.claimed) return q;
    let next = q.progress;
    switch (q.metric) {
      case 'kills':
        next = q.progress + run.kills;
        break;
      case 'elites':
        next = q.progress + run.elites;
        break;
      case 'bosses':
        next = q.progress + run.bosses;
        break;
      case 'chests':
        next = q.progress + run.chests;
        break;
      case 'runs':
        next = q.progress + 1;
        break;
      case 'surviveSec':
        next = Math.max(q.progress, Math.floor(run.surviveSec));
        break;
      case 'level':
        next = Math.max(q.progress, run.level);
        break;
    }
    return { ...q, progress: Math.min(q.target, next) };
  });
}

export function canFuseGems(gemBag: GemItem[], type: GemType, tier: number): boolean {
  if (tier >= GEM_MAX_TIER) return false;
  return gemBag.filter((g) => g.type === type && g.tier === tier).length >= 3;
}

export interface HeroVisualMods {
  weaponRarity?: GearRarity;
  shieldRarity?: GearRarity;
  gemColor?: string;
  gemTier?: number;
  weaponGemColors?: string[];
  hordeRage?: boolean;
  overcharge?: boolean;
}

export function computeHeroVisualMods(
  save: PersistentSave,
  hordeRage = false,
  overcharge = false
): HeroVisualMods {
  const weaponUid = save.equippedGear.weapon;
  const weaponItem = weaponUid ? save.gearBag.find((g) => g.uid === weaponUid) : undefined;
  const armorUid = save.equippedGear.armor;
  const armorItem = armorUid ? save.gearBag.find((g) => g.uid === armorUid) : undefined;
  const helmUid = save.equippedGear.helm;
  const helmItem = helmUid ? save.gearBag.find((g) => g.uid === helmUid) : undefined;

  let bestGem: GemItem | undefined;
  const weaponGems = weaponItem ? weaponItem.sockets.filter((g): g is GemItem => g !== null) : [];
  const weaponGemColors = weaponGems.map((g) => GEM_META[g.type].color);

  if (weaponGems.length > 0) {
    for (const g of weaponGems) {
      if (!bestGem || g.tier > bestGem.tier) bestGem = g;
    }
  } else {
    for (const uid of Object.values(save.equippedGear)) {
      if (!uid) continue;
      const item = save.gearBag.find((g) => g.uid === uid);
      if (!item) continue;
      for (const g of item.sockets) {
        if (g && (!bestGem || g.tier > bestGem.tier)) bestGem = g;
      }
    }
  }

  return {
    weaponRarity: weaponItem?.rarity,
    shieldRarity: armorItem?.rarity ?? helmItem?.rarity ?? weaponItem?.rarity,
    gemColor: bestGem ? GEM_META[bestGem.type].color : undefined,
    gemTier: bestGem?.tier,
    weaponGemColors: weaponGemColors.length > 0 ? weaponGemColors : undefined,
    hordeRage,
    overcharge,
  };
}
