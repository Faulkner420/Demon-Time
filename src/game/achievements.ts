import { RELICS } from './data';
import type {
  AchievementDefinition,
  AchievementMetric,
  CollectibleRelicDefinition,
  ElementType,
  GearRarity,
  PersistentSave,
  RelicBonusStats,
} from './types';

export const MAX_EQUIPPED_RELICS = 3;

export interface EquippableRelicInfo {
  id: string;
  source: 'trophy' | 'field';
  name: string;
  subtitle: string;
  element: ElementType;
  rarity: GearRarity;
  perkLabel: string;
  description: string;
  bonus: RelicBonusStats;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  // Combat
  {
    id: 'first_blood',
    title: 'First Vigil',
    description: 'Slay 100 monsters across any region.',
    category: 'combat',
    rarity: 'Common',
    metric: 'totalKills',
    target: 100,
    points: 10,
    rewards: { crystals: 6, essence: 120, stoneTier: 'rough', stoneAmount: 2 },
  },
  {
    id: 'slayer_500',
    title: 'Blight Reaper',
    description: 'Slay 500 monsters across your Hunts.',
    category: 'combat',
    rarity: 'Uncommon',
    metric: 'totalKills',
    target: 500,
    points: 20,
    rewards: { crystals: 12, essence: 220, gemTier: 1 },
  },
  {
    id: 'slayer_2000',
    title: 'Nightfall Legend',
    description: 'Slay 2,000 monsters across the realms.',
    category: 'combat',
    rarity: 'Epic',
    metric: 'totalKills',
    target: 2000,
    points: 40,
    rewards: { crystals: 28, essence: 420, gearRarity: 'Epic' },
  },
  {
    id: 'veteran_runs',
    title: 'Sworn Hunter',
    description: 'Complete 5 Vigil runs (victory or defeat).',
    category: 'combat',
    rarity: 'Uncommon',
    metric: 'runsCompleted',
    target: 5,
    points: 15,
    rewards: { crystals: 10, essence: 180, stoneTier: 'cut', stoneAmount: 2 },
  },

  // Bosses & Elites
  {
    id: 'elite_breaker',
    title: 'Champion Bane',
    description: 'Defeat 10 golden Elite Champions.',
    category: 'bosses',
    rarity: 'Rare',
    metric: 'totalElites',
    target: 10,
    points: 20,
    rewards: { crystals: 14, essence: 240, gemTier: 2 },
  },
  {
    id: 'elite_slayer_35',
    title: 'Crownbreaker',
    description: 'Defeat 35 golden Elite Champions.',
    category: 'bosses',
    rarity: 'Epic',
    metric: 'totalElites',
    target: 35,
    points: 35,
    rewards: { crystals: 24, essence: 360, stoneTier: 'pure', stoneAmount: 2 },
  },
  {
    id: 'boss_first',
    title: 'Guardian Toppled',
    description: 'Vanquish your first Sovereign Boss.',
    category: 'bosses',
    rarity: 'Rare',
    metric: 'totalBosses',
    target: 1,
    points: 20,
    rewards: { crystals: 12, essence: 200, gearRarity: 'Rare' },
  },
  {
    id: 'boss_hunter_6',
    title: 'Sovereign Scourge',
    description: 'Vanquish 6 Sovereign Boss Guardians.',
    category: 'bosses',
    rarity: 'Ancestral',
    metric: 'totalBosses',
    target: 6,
    points: 45,
    rewards: { crystals: 32, essence: 480, gearRarity: 'Ancestral' },
  },

  // Exploration
  {
    id: 'chest_plunder',
    title: 'Relic Seeker',
    description: 'Open 8 ancient treasure chests during combat.',
    category: 'exploration',
    rarity: 'Uncommon',
    metric: 'totalChests',
    target: 8,
    points: 15,
    rewards: { crystals: 10, essence: 180, gemTier: 2 },
  },
  {
    id: 'realm_clear_3',
    title: 'Pathfinder',
    description: 'Clear 3 different mystical regions.',
    category: 'exploration',
    rarity: 'Rare',
    metric: 'clearedBiomes',
    target: 3,
    points: 25,
    rewards: { crystals: 18, essence: 280, gearRarity: 'Rare' },
  },
  {
    id: 'realm_clear_6',
    title: 'Warden of Six Realms',
    description: 'Clear all 6 regions across DemonTime™.',
    category: 'exploration',
    rarity: 'Ancestral',
    metric: 'clearedBiomes',
    target: 6,
    points: 50,
    rewards: { crystals: 40, essence: 600, gearRarity: 'Ancestral' },
  },
  {
    id: 'tamer_8',
    title: 'Beastmaster',
    description: 'Tame 8 unique companion creatures.',
    category: 'exploration',
    rarity: 'Rare',
    metric: 'unlockedCreatures',
    target: 8,
    points: 25,
    rewards: { crystals: 16, essence: 240, stoneTier: 'cut', stoneAmount: 3 },
  },

  // Mastery
  {
    id: 'level_12',
    title: 'Ascended Spirit',
    description: 'Reach Level 12 in a single Hunt.',
    category: 'mastery',
    rarity: 'Rare',
    metric: 'highestLevel',
    target: 12,
    points: 20,
    rewards: { crystals: 14, essence: 220, gemTier: 2 },
  },
  {
    id: 'evolve_first',
    title: 'Catalyst Forged',
    description: 'Evolve a combat move using its Relic catalyst.',
    category: 'mastery',
    rarity: 'Rare',
    metric: 'evolvedMoves',
    target: 1,
    points: 20,
    rewards: { crystals: 14, essence: 240, stoneTier: 'cut', stoneAmount: 2 },
  },
  {
    id: 'relic_archivist',
    title: 'Relic Archivist',
    description: 'Discover all 8 Field Relics in combat.',
    category: 'mastery',
    rarity: 'Epic',
    metric: 'discoveredRelics',
    target: RELICS.length,
    points: 35,
    rewards: { crystals: 24, essence: 340, gearRarity: 'Epic' },
  },
  {
    id: 'hell_victor',
    title: 'Hellforged Champion',
    description: 'Claim victory on Hell difficulty mode.',
    category: 'mastery',
    rarity: 'Ancestral',
    metric: 'hellVictories',
    target: 1,
    points: 50,
    rewards: { crystals: 40, essence: 600, stoneTier: 'pure', stoneAmount: 3 },
  },
];

export const COLLECTIBLE_RELICS: CollectibleRelicDefinition[] = [
  {
    id: 'emerald_crown',
    name: 'Verdant Crown',
    title: 'Trophy of the Canopy',
    element: 'nature',
    rarity: 'Uncommon',
    lore: 'Woven from living kapok bark by the first guardians of the rainforest glade.',
    bonusLabel: '+35 Max HP',
    bonus: { maxHp: 35 },
    crystalCost: 22,
    unlockMetric: 'clearedBiomes',
    unlockTarget: 1,
    unlockLabel: 'Clear 1 region',
  },
  {
    id: 'crimson_hourglass',
    name: 'Bloodglass Vial',
    title: 'Chalice of the Fallen',
    element: 'fire',
    rarity: 'Rare',
    lore: 'Sands glow brighter for every monster felled beneath the eclipsed moon.',
    bonusLabel: '+6% Damage',
    bonus: { power: 0.06 },
    crystalCost: 30,
    unlockMetric: 'totalKills',
    unlockTarget: 300,
    unlockLabel: 'Slay 300 monsters',
  },
  {
    id: 'tide_astrolabe',
    name: 'Tide Astrolabe',
    title: 'Compass of Mistfall',
    element: 'water',
    rarity: 'Rare',
    lore: 'Brass rings pulled from flooded flagstones that guide every strike true.',
    bonusLabel: '+5% Cooldown',
    bonus: { cooldownReduction: 0.05 },
    crystalCost: 34,
    unlockMetric: 'totalChests',
    unlockTarget: 5,
    unlockLabel: 'Open 5 treasure chests',
  },
  {
    id: 'cinder_sigil',
    name: 'Cinderheart Seal',
    title: 'Ember Ridge Crest',
    element: 'thunder',
    rarity: 'Epic',
    lore: 'A cracked basalt emblem radiating steady lightning in the bearer’s palm.',
    bonusLabel: '+5% Crit Chance',
    bonus: { critChance: 0.05 },
    crystalCost: 42,
    unlockMetric: 'totalElites',
    unlockTarget: 12,
    unlockLabel: 'Defeat 12 Elite Champions',
  },
  {
    id: 'frost_diadem',
    name: 'Frostveil Diadem',
    title: 'Silver Fern Relic',
    element: 'ice',
    rarity: 'Epic',
    lore: 'Moonlit rime that never melts, shielding its wearer from mortal blows.',
    bonusLabel: '+10 Armor · +1.2 HP/s',
    bonus: { armor: 10, regen: 1.2 },
    crystalCost: 44,
    unlockMetric: 'totalBosses',
    unlockTarget: 3,
    unlockLabel: 'Vanquish 3 Boss Guardians',
  },
  {
    id: 'gale_warhorn',
    name: 'Vigilant Warhorn',
    title: 'Echo of the Hunt',
    element: 'wind',
    rarity: 'Rare',
    lore: 'Carved from ancient bone; its silent call hastens every step in the wild.',
    bonusLabel: '+6% Move Speed · +28 Pickup',
    bonus: { moveSpeed: 0.06, pickupRange: 28 },
    crystalCost: 32,
    unlockMetric: 'unlockedCreatures',
    unlockTarget: 6,
    unlockLabel: 'Tame 6 creatures',
  },
  {
    id: 'astral_shard',
    name: 'Nebular Shard',
    title: 'Heart of the Sanctum',
    element: 'arcane',
    rarity: 'Ancestral',
    lore: 'A fragment of drifting starlight that amplifies every spell and companion.',
    bonusLabel: '+8% Damage · +4% Cooldown',
    bonus: { power: 0.08, cooldownReduction: 0.04 },
    crystalCost: 58,
    unlockMetric: 'clearedBiomes',
    unlockTarget: 4,
    unlockLabel: 'Clear 4 regions',
  },
  {
    id: 'hellforged_eye',
    name: 'Hellforged Signet',
    title: 'Apex Demonbane Relic',
    element: 'shadow',
    rarity: 'Ancestral',
    lore: 'Claimed from the deepest rift, burning with relentless power and fury.',
    bonusLabel: '+10% Damage · +6% Crit · +30 HP',
    bonus: { power: 0.1, critChance: 0.06, maxHp: 30 },
    crystalCost: 75,
    unlockMetric: 'hellVictories',
    unlockTarget: 1,
    unlockLabel: 'Win a Hell difficulty Hunt',
  },
];

// Cost in Crystals to unlock an undiscovered in-run Field Relic in the collection codex
export const FIELD_RELIC_CODEX_CRYSTAL_COST = 12;

// Tiny permanent codex bonus granted per discovered Field Relic
export const FIELD_RELIC_CODEX_BONUS: Record<string, { label: string; bonus: RelicBonusStats }> = {
  power_sigil: { label: '+2% Damage', bonus: { power: 0.02 } },
  swift_boots: { label: '+2% Speed', bonus: { moveSpeed: 0.02 } },
  vital_sap: { label: '+12 Max HP', bonus: { maxHp: 12 } },
  cooldown_feather: { label: '+1.5% Cooldown', bonus: { cooldownReduction: 0.015 } },
  crit_fang: { label: '+1.5% Crit', bonus: { critChance: 0.015 } },
  magnet_charm: { label: '+16 Pickup', bonus: { pickupRange: 16 } },
  shield_brooch: { label: '+3 Armor', bonus: { armor: 3 } },
  dew_vial: { label: '+0.4 HP/s', bonus: { regen: 0.4 } },
};

export function getMetricValue(metric: AchievementMetric, save: PersistentSave): number {
  switch (metric) {
    case 'totalKills':
      return save.totalKills ?? 0;
    case 'totalElites':
      return save.totalElitesDefeated ?? 0;
    case 'totalBosses':
      return save.totalBossesDefeated ?? 0;
    case 'totalChests':
      return save.totalChestsOpened ?? 0;
    case 'runsCompleted':
      return save.runsCompleted ?? 0;
    case 'victories':
      return save.victoriesCount ?? save.clearedBiomes?.length ?? 0;
    case 'hellVictories':
      return save.hellVictoriesCount ?? 0;
    case 'highestLevel':
      return save.highestLevelReached ?? 0;
    case 'clearedBiomes':
      return save.clearedBiomes?.length ?? 0;
    case 'unlockedCreatures':
      return save.unlockedCreatures?.length ?? 0;
    case 'shinyCreatures':
      return save.shinyCreatures?.length ?? 0;
    case 'unlockedHeroes':
      return save.unlockedHeroes?.length ?? 0;
    case 'discoveredRelics':
      return save.discoveredRelics?.length ?? 0;
    case 'evolvedMoves':
      return save.evolvedMovesCount ?? 0;
    case 'forgeLevel':
      return save.forgeLevel ?? 0;
    case 'maxGearLevel':
      return (save.gearBag ?? []).reduce((max, g) => Math.max(max, g.level), 0);
  }
}

export function getAchievementProgress(ach: AchievementDefinition, save: PersistentSave): number {
  return Math.min(ach.target, getMetricValue(ach.metric, save));
}

export function getClaimableAchievementCount(save: PersistentSave): number {
  const claimed = new Set(save.claimedAchievements ?? []);
  return ACHIEVEMENTS.filter(
    (a) => !claimed.has(a.id) && getMetricValue(a.metric, save) >= a.target
  ).length;
}

export function getTotalAchievementPoints(save: PersistentSave): { earned: number; total: number } {
  const claimed = new Set(save.claimedAchievements ?? []);
  const total = ACHIEVEMENTS.reduce((sum, a) => sum + a.points, 0);
  const earned = ACHIEVEMENTS.reduce((sum, a) => sum + (claimed.has(a.id) ? a.points : 0), 0);
  return { earned, total };
}

export function getEquippableRelicCatalog(): EquippableRelicInfo[] {
  const trophies: EquippableRelicInfo[] = COLLECTIBLE_RELICS.map((r) => ({
    id: r.id,
    source: 'trophy',
    name: r.name,
    subtitle: r.title,
    element: r.element,
    rarity: r.rarity,
    perkLabel: r.bonusLabel,
    description: r.lore,
    bonus: r.bonus,
  }));

  const fields: EquippableRelicInfo[] = RELICS.map((r) => {
    const codex = FIELD_RELIC_CODEX_BONUS[r.id];
    const mappedRarity: GearRarity =
      r.rarity === 'Common' ||
      r.rarity === 'Uncommon' ||
      r.rarity === 'Rare' ||
      r.rarity === 'Epic' ||
      r.rarity === 'Ancestral'
        ? r.rarity
        : 'Rare';
    return {
      id: r.id,
      source: 'field',
      name: r.name,
      subtitle: 'Field Relic',
      element: r.element,
      rarity: mappedRarity,
      perkLabel: codex?.label ?? '',
      description: r.description,
      bonus: codex?.bonus ?? {},
    };
  });

  return [...trophies, ...fields];
}

export function getEquippableRelicById(id: string): EquippableRelicInfo | undefined {
  return getEquippableRelicCatalog().find((r) => r.id === id);
}

export function isRelicCollected(id: string, save: PersistentSave): boolean {
  return (save.unlockedCollectibles ?? []).includes(id) || (save.discoveredRelics ?? []).includes(id);
}

export function sanitizeEquippedRelics(save: PersistentSave): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const validIds = new Set(getEquippableRelicCatalog().map((r) => r.id));
  for (const id of save.equippedRelics ?? []) {
    if (out.length >= MAX_EQUIPPED_RELICS) break;
    if (seen.has(id) || !validIds.has(id) || !isRelicCollected(id, save)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function computeRelicCollectionBonuses(save: PersistentSave): Required<RelicBonusStats> {
  const out: Required<RelicBonusStats> = {
    power: 0,
    maxHp: 0,
    armor: 0,
    moveSpeed: 0,
    critChance: 0,
    cooldownReduction: 0,
    pickupRange: 0,
    regen: 0,
  };
  const add = (b?: RelicBonusStats) => {
    if (!b) return;
    out.power += b.power ?? 0;
    out.maxHp += b.maxHp ?? 0;
    out.armor += b.armor ?? 0;
    out.moveSpeed += b.moveSpeed ?? 0;
    out.critChance += b.critChance ?? 0;
    out.cooldownReduction += b.cooldownReduction ?? 0;
    out.pickupRange += b.pickupRange ?? 0;
    out.regen += b.regen ?? 0;
  };

  const equippedIds = sanitizeEquippedRelics(save);
  const byId = new Map(getEquippableRelicCatalog().map((r) => [r.id, r]));
  for (const id of equippedIds) {
    add(byId.get(id)?.bonus);
  }

  return out;
}

export function formatRelicBonusList(b: Required<RelicBonusStats>): { key: string; label: string; value: string }[] {
  const rows: { key: string; label: string; value: string }[] = [];
  if (b.power > 0) rows.push({ key: 'power', label: 'Damage', value: `+${Math.round(b.power * 100)}%` });
  if (b.maxHp > 0) rows.push({ key: 'maxHp', label: 'Max HP', value: `+${Math.round(b.maxHp)}` });
  if (b.armor > 0) rows.push({ key: 'armor', label: 'Armor', value: `+${Math.round(b.armor)}` });
  if (b.critChance > 0) rows.push({ key: 'critChance', label: 'Crit', value: `+${Math.round(b.critChance * 100)}%` });
  if (b.cooldownReduction > 0)
    rows.push({ key: 'cooldownReduction', label: 'Cooldown', value: `+${Math.round(b.cooldownReduction * 100)}%` });
  if (b.moveSpeed > 0) rows.push({ key: 'moveSpeed', label: 'Speed', value: `+${Math.round(b.moveSpeed * 100)}%` });
  if (b.pickupRange > 0) rows.push({ key: 'pickupRange', label: 'Pickup', value: `+${Math.round(b.pickupRange)}px` });
  if (b.regen > 0) rows.push({ key: 'regen', label: 'Regen', value: `+${b.regen.toFixed(1)}/s` });
  return rows;
}
