import { ensureDailyBounties, getStarterLoadout, getTodayDateKey } from './gearSystem';
import type { MusicTrackId, PersistentSave } from './types';

const VALID_TRACKS = new Set<MusicTrackId>([
  'vigil_keep',
  'emerald_shrine',
  'catacomb_echoes',
  'astral_sanctum',
  'crimson_citadel',
  'off',
]);

const STORAGE_KEY = 'lumanto_vigil_save_v1';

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
      autoPick: false,
      muted: false,
      musicTrack: 'vigil_keep',
      musicVolume: 0.65,
      sfxVolume: 0.8,
      reducedShake: false,
      showDamageNumbers: true,
    },
  };
  return ensureDailyBounties(base);
}

export const DEFAULT_SAVE: PersistentSave = buildDefaultSave();

export function loadSave(): PersistentSave {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaultSave();
    const parsed = JSON.parse(raw) as Partial<PersistentSave>;
    const defaults = buildDefaultSave();
    const hasGearBag = Array.isArray(parsed.gearBag) && parsed.gearBag.length > 0;
    const merged: PersistentSave = {
      ...defaults,
      ...parsed,
      crystals: typeof parsed.crystals === 'number' && Number.isFinite(parsed.crystals) ? parsed.crystals : defaults.crystals,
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
      },
      unlockedHeroes:
        Array.isArray(parsed.unlockedHeroes) && parsed.unlockedHeroes.length > 0
          ? parsed.unlockedHeroes
          : defaults.unlockedHeroes,
      unlockedCreatures:
        Array.isArray(parsed.unlockedCreatures) && parsed.unlockedCreatures.length > 0
          ? parsed.unlockedCreatures
          : defaults.unlockedCreatures,
      equippedCreatures:
        Array.isArray(parsed.equippedCreatures) && parsed.equippedCreatures.length > 0
          ? parsed.equippedCreatures.slice(0, 1)
          : defaults.equippedCreatures,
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
