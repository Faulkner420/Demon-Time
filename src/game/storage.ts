import { getCreatureById } from './data';
import { ensureDailyBounties, getStarterLoadout, getTodayDateKey } from './gearSystem';
import type { CreatureDefinition, ElementType, GemItem, GemType, GraphicsQuality, MusicTrackId, PersistentSave, RarityTier } from './types';

const VALID_TRACKS = new Set<MusicTrackId>([
  'vigil_keep',
  'emerald_shrine',
  'catacomb_echoes',
  'astral_sanctum',
  'crimson_citadel',
  'off',
]);

const STORAGE_KEY = 'lumanto_vigil_save_v1';

export const SECOND_COMPANION_UNLOCK_COST = 350;
export const MAX_COMPANION_LEVEL = 10;

const GEM_ELEMENT_AFFINITY: Record<GemType, ElementType[]> = {
  ruby: ['fire', 'steel'],
  emerald: ['nature', 'poison'],
  sapphire: ['water', 'ice'],
  topaz: ['thunder', 'light'],
  amethyst: ['shadow', 'arcane'],
  opal: ['wind', 'earth'],
};

const GEM_XP_BY_TIER = [0, 40, 95, 195, 340, 580];

const DUPLICATE_RARITY_BONUS: Partial<Record<RarityTier, number>> = {
  Common: 0,
  Uncommon: 15,
  Rare: 35,
  Epic: 60,
  Ancestral: 90,
  Astral: 90,
  Boreal: 90,
  Solar: 90,
  Nebular: 90,
};

export function getCompanionLevel(save: PersistentSave, creatureId: string): number {
  const raw = save.companionLevels?.[creatureId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(MAX_COMPANION_LEVEL, Math.floor(raw)));
}

export function getCompanionXp(save: PersistentSave, creatureId: string): number {
  const raw = save.companionXp?.[creatureId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.floor(raw));
}

export function getCompanionXpToNext(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_COMPANION_LEVEL, Math.floor(level)));
  return 100 + (clamped - 1) * 55 + Math.max(0, clamped - 4) * 35;
}

export function getCompanionDuplicateCount(save: PersistentSave, creatureId: string): number {
  const raw = save.companionDuplicates?.[creatureId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.floor(raw));
}

export function getTotalDuplicateCount(save: PersistentSave): number {
  if (!save.companionDuplicates) return 0;
  return Object.values(save.companionDuplicates).reduce(
    (sum, v) => sum + (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0),
    0
  );
}

export function getCompanionDuplicateXpValue(
  sourceCreatureId: string,
  targetCreatureId: string,
  sourceShiny = false
): { xp: number; sameSpecies: boolean } {
  const src = getCreatureById(sourceCreatureId);
  const sameSpecies = sourceCreatureId === targetCreatureId;
  const base = 110 + (DUPLICATE_RARITY_BONUS[src.rarity] ?? 0) + (sourceShiny ? 50 : 0);
  return {
    xp: sameSpecies ? base : Math.round(base * 0.6),
    sameSpecies,
  };
}

export function getCompanionGemXpValue(
  gem: GemItem,
  companionElement: ElementType
): { xp: number; resonant: boolean } {
  const base = GEM_XP_BY_TIER[Math.max(1, Math.min(5, gem.tier))] ?? 40;
  const resonant = GEM_ELEMENT_AFFINITY[gem.type]?.includes(companionElement) ?? false;
  return {
    xp: resonant ? Math.round(base * 1.3) : base,
    resonant,
  };
}

export function getCompanionCombatStats(
  creature: CreatureDefinition,
  level: number,
  shiny: boolean
): {
  damage: number;
  cooldown: number;
  range: number;
  passivePct: number;
  passiveValue: number;
  overchargeEvery: number;
} {
  const lvl = Math.max(1, Math.min(MAX_COMPANION_LEVEL, Math.floor(level)));
  const dmgMult = 1 + (lvl - 1) * 0.18;
  const cdMult = Math.max(0.62, 1 - (lvl - 1) * 0.04);
  const rangeMult = 1 + (lvl - 1) * 0.04;
  const passiveMult = 1 + (lvl - 1) * 0.1;
  return {
    damage: Math.round(creature.damage * dmgMult * (shiny ? 1.35 : 1)),
    cooldown: Number((creature.cooldown * cdMult).toFixed(2)),
    range: Math.round(creature.range * rangeMult),
    passivePct: Math.round((passiveMult - 1) * 100),
    passiveValue: Number((creature.bonusStat.value * passiveMult).toFixed(3)),
    overchargeEvery: lvl >= 7 ? 2 : 3,
  };
}

export function applyCompanionXp(
  save: PersistentSave,
  creatureId: string,
  xpGain: number
): { save: PersistentSave; prevLevel: number; nextLevel: number; nextXp: number; levelsGained: number } {
  const prevLevel = getCompanionLevel(save, creatureId);
  if (prevLevel >= MAX_COMPANION_LEVEL || xpGain <= 0) {
    return {
      save,
      prevLevel,
      nextLevel: prevLevel,
      nextXp: prevLevel >= MAX_COMPANION_LEVEL ? 0 : getCompanionXp(save, creatureId),
      levelsGained: 0,
    };
  }

  let level = prevLevel;
  let xp = getCompanionXp(save, creatureId) + Math.floor(xpGain);
  while (level < MAX_COMPANION_LEVEL) {
    const needed = getCompanionXpToNext(level);
    if (xp >= needed) {
      xp -= needed;
      level += 1;
    } else {
      break;
    }
  }
  if (level >= MAX_COMPANION_LEVEL) {
    xp = 0;
  }

  return {
    save: {
      ...save,
      companionLevels: {
        ...(save.companionLevels ?? {}),
        [creatureId]: level,
      },
      companionXp: {
        ...(save.companionXp ?? {}),
        [creatureId]: xp,
      },
    },
    prevLevel,
    nextLevel: level,
    nextXp: xp,
    levelsGained: level - prevLevel,
  };
}

export function getCompanionUpgradeCost(level: number): { essence: number; crystals: number; stones: number } {
  const clamped = Math.max(1, Math.min(MAX_COMPANION_LEVEL, level));
  return {
    essence: 75 + (clamped - 1) * 55,
    crystals: 4 + (clamped - 1) * 3,
    stones: clamped >= 4 ? Math.max(1, Math.floor((clamped - 2) / 2)) : 0,
  };
}

function buildDefaultSave(): PersistentSave {
  const starter = getStarterLoadout();
  const base: PersistentSave = {
    essence: 240,
    crystals: 18,
    totalKills: 0,
    runsCompleted: 0,
    stones: {
      rough: 6,
      cut: 1,
      pure: 0,
    },
    forgeLevel: 0,
    forgeElement: 'nature',
    unlockedHeroes: ['guardian', 'arcanist', 'scout'],
    selectedHero: 'guardian',
    unlockedCreatures: ['capy_sage', 'toucan_zephyr', 'frog_ember'],
    shinyCreatures: [],
    equippedCreatures: ['capy_sage'],
    secondCompanionUnlocked: false,
    companionLevels: {},
    companionXp: {},
    companionDuplicates: {},
    equippedGear: starter.equippedGear,
    gearBag: starter.gearBag,
    gemBag: starter.gemBag,
    dailyBountyDate: getTodayDateKey(),
    dailyBounties: [],
    totalBossesDefeated: 0,
    totalElitesDefeated: 0,
    totalChestsOpened: 0,
    highestLevelReached: 0,
    victoriesCount: 0,
    hellVictoriesCount: 0,
    evolvedMovesCount: 0,
    discoveredRelics: [],
    unlockedCollectibles: [],
    equippedRelics: [],
    claimedAchievements: [],
    claimedBestiaryRewards: [],
    bestiaryKills: {},
    bestTimes: {
      emerald_canopy: 0,
      amber_hollow: 0,
      mistfall_ruins: 0,
      ember_ridge: 0,
      frostveil_clearing: 0,
      astral_sanctum: 0,
    },
    clearedBiomes: [],
    selectedBiome: 'emerald_canopy',
    selectedDifficulty: 'normal',
    settings: {
      autoAim: true,
      muted: false,
      musicTrack: 'vigil_keep',
      musicVolume: 0.65,
      sfxVolume: 0.8,
      reducedShake: false,
      showDamageNumbers: true,
      graphicsQuality: 'high',
    },
  };
  return ensureDailyBounties(base);
}

export const DEFAULT_SAVE: PersistentSave = buildDefaultSave();

function sanitizeCompanionLevels(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 1) {
      out[k] = Math.max(1, Math.min(MAX_COMPANION_LEVEL, Math.floor(v)));
    }
  }
  return out;
}

function sanitizeNonNegRecord(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
      out[k] = Math.floor(v);
    }
  }
  return out;
}

export function sanitizeSaveObject(parsed: Partial<PersistentSave>): PersistentSave {
  const defaults = buildDefaultSave();
  const hasGearBag = Array.isArray(parsed.gearBag) && parsed.gearBag.length > 0;
  const secondSlot = Boolean(parsed.secondCompanionUnlocked);
  const maxCompSlots = secondSlot ? 2 : 1;
  const rawEquipped = Array.isArray(parsed.equippedCreatures)
    ? Array.from(new Set(parsed.equippedCreatures.filter((id): id is string => typeof id === 'string')))
    : [];

  const merged: PersistentSave = {
    ...defaults,
    ...parsed,
    crystals:
      typeof parsed.crystals === 'number' && Number.isFinite(parsed.crystals)
        ? Math.max(0, Math.floor(parsed.crystals))
        : defaults.crystals,
    essence:
      typeof parsed.essence === 'number' && Number.isFinite(parsed.essence)
        ? Math.max(0, Math.floor(parsed.essence))
        : defaults.essence,
    stones: {
      ...defaults.stones,
      ...(parsed.stones ?? {}),
    },
    bestTimes: {
      ...defaults.bestTimes,
      ...(parsed.bestTimes ?? {}),
    },
    settings: {
      ...defaults.settings,
      ...(parsed.settings ?? {}),
      musicTrack:
        parsed.settings?.musicTrack && VALID_TRACKS.has(parsed.settings.musicTrack)
          ? parsed.settings.musicTrack
          : defaults.settings.musicTrack,
      musicVolume:
        typeof parsed.settings?.musicVolume === 'number' && Number.isFinite(parsed.settings.musicVolume)
          ? Math.max(0, Math.min(1, parsed.settings.musicVolume))
          : defaults.settings.musicVolume,
      sfxVolume:
        typeof parsed.settings?.sfxVolume === 'number' && Number.isFinite(parsed.settings.sfxVolume)
          ? Math.max(0, Math.min(1, parsed.settings.sfxVolume))
          : defaults.settings.sfxVolume,
      graphicsQuality: ((): GraphicsQuality => {
        const gq = parsed.settings?.graphicsQuality;
        return gq === 'low' || gq === 'medium' || gq === 'high' ? gq : 'high';
      })(),
    },
    unlockedHeroes:
      Array.isArray(parsed.unlockedHeroes) && parsed.unlockedHeroes.length > 0
        ? parsed.unlockedHeroes
        : defaults.unlockedHeroes,
    unlockedCreatures:
      Array.isArray(parsed.unlockedCreatures) && parsed.unlockedCreatures.length > 0
        ? parsed.unlockedCreatures
        : defaults.unlockedCreatures,
    secondCompanionUnlocked: secondSlot,
    companionLevels: sanitizeCompanionLevels(parsed.companionLevels),
    companionXp: sanitizeNonNegRecord(parsed.companionXp),
    companionDuplicates: sanitizeNonNegRecord(parsed.companionDuplicates),
    equippedCreatures:
      rawEquipped.length > 0 ? rawEquipped.slice(0, maxCompSlots) : defaults.equippedCreatures,
    gearBag: hasGearBag ? parsed.gearBag! : defaults.gearBag,
    equippedGear: hasGearBag && parsed.equippedGear ? parsed.equippedGear : defaults.equippedGear,
    gemBag: Array.isArray(parsed.gemBag) ? parsed.gemBag : defaults.gemBag,
    totalBossesDefeated:
      typeof parsed.totalBossesDefeated === 'number' && Number.isFinite(parsed.totalBossesDefeated)
        ? parsed.totalBossesDefeated
        : 0,
    totalElitesDefeated:
      typeof parsed.totalElitesDefeated === 'number' && Number.isFinite(parsed.totalElitesDefeated)
        ? parsed.totalElitesDefeated
        : 0,
    totalChestsOpened:
      typeof parsed.totalChestsOpened === 'number' && Number.isFinite(parsed.totalChestsOpened)
        ? parsed.totalChestsOpened
        : 0,
    highestLevelReached:
      typeof parsed.highestLevelReached === 'number' && Number.isFinite(parsed.highestLevelReached)
        ? parsed.highestLevelReached
        : 0,
    victoriesCount:
      typeof parsed.victoriesCount === 'number' && Number.isFinite(parsed.victoriesCount)
        ? parsed.victoriesCount
        : Array.isArray(parsed.clearedBiomes)
          ? parsed.clearedBiomes.length
          : 0,
    hellVictoriesCount:
      typeof parsed.hellVictoriesCount === 'number' && Number.isFinite(parsed.hellVictoriesCount)
        ? parsed.hellVictoriesCount
        : 0,
    evolvedMovesCount:
      typeof parsed.evolvedMovesCount === 'number' && Number.isFinite(parsed.evolvedMovesCount)
        ? parsed.evolvedMovesCount
        : 0,
    discoveredRelics: Array.isArray(parsed.discoveredRelics) ? parsed.discoveredRelics : [],
    unlockedCollectibles: Array.isArray(parsed.unlockedCollectibles) ? parsed.unlockedCollectibles : [],
    equippedRelics: Array.isArray(parsed.equippedRelics)
      ? parsed.equippedRelics.slice(0, 3)
      : [
          ...(Array.isArray(parsed.unlockedCollectibles) ? parsed.unlockedCollectibles : []),
          ...(Array.isArray(parsed.discoveredRelics) ? parsed.discoveredRelics : []),
        ].slice(0, 3),
    claimedAchievements: Array.isArray(parsed.claimedAchievements) ? parsed.claimedAchievements : [],
    claimedBestiaryRewards: Array.isArray(parsed.claimedBestiaryRewards) ? parsed.claimedBestiaryRewards : [],
    bestiaryKills:
      parsed.bestiaryKills && typeof parsed.bestiaryKills === 'object' ? parsed.bestiaryKills : {},
    shinyCreatures: Array.isArray(parsed.shinyCreatures) ? parsed.shinyCreatures : [],
    clearedBiomes: Array.isArray(parsed.clearedBiomes) ? parsed.clearedBiomes : [],
    selectedDifficulty: (() => {
      const rawDiff = parsed.selectedDifficulty as unknown;
      if (rawDiff === 'normal' || rawDiff === 'medium' || rawDiff === 'hard' || rawDiff === 'hell') {
        return rawDiff;
      }
      if (rawDiff === 'vigilante') return 'hard';
      if (rawDiff === 'nuzlocke') return 'hell';
      return 'normal';
    })(),
  };
  return ensureDailyBounties(merged);
}

export function loadSave(): PersistentSave {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaultSave();
    const parsed = JSON.parse(raw) as Partial<PersistentSave>;
    if (!parsed || typeof parsed !== 'object') return buildDefaultSave();
    return sanitizeSaveObject(parsed);
  } catch {
    return buildDefaultSave();
  }
}

export function persistSave(save: PersistentSave): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function exportSaveJson(save: PersistentSave): string {
  return JSON.stringify(
    {
      format: 'demontime_save_v1',
      exportedAt: new Date().toISOString(),
      data: save,
    },
    null,
    2
  );
}

export function importSaveJson(
  raw: string
): { ok: true; save: PersistentSave } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Backup data is empty.' };
  }
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, error: 'Invalid backup JSON structure.' };
    }
    const candidate =
      parsed.format === 'demontime_save_v1' && parsed.data && typeof parsed.data === 'object'
        ? (parsed.data as Partial<PersistentSave>)
        : (parsed as Partial<PersistentSave>);

    const hasKnownField =
      'essence' in candidate ||
      'unlockedHeroes' in candidate ||
      'gearBag' in candidate ||
      'bestiaryKills' in candidate ||
      'selectedHero' in candidate;
    if (!hasKnownField) {
      return { ok: false, error: 'This JSON does not look like a DemonTime™ save backup.' };
    }

    const sanitized = sanitizeSaveObject(candidate);
    return { ok: true, save: sanitized };
  } catch {
    return { ok: false, error: 'Could not parse JSON backup. Check that the entire text was copied.' };
  }
}
