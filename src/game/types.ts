export type ElementType =
  | 'fire'
  | 'water'
  | 'nature'
  | 'wind'
  | 'thunder'
  | 'earth'
  | 'ice'
  | 'light'
  | 'shadow'
  | 'arcane'
  | 'poison'
  | 'steel';

export type RarityTier =
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Epic'
  | 'Ancestral'
  | 'Astral'
  | 'Boreal'
  | 'Solar'
  | 'Nebular';

export type MusicTrackId =
  | 'vigil_keep'
  | 'emerald_shrine'
  | 'catacomb_echoes'
  | 'astral_sanctum'
  | 'crimson_citadel'
  | 'off';

export type HeroId = 'guardian' | 'arcanist' | 'scout' | 'weaver' | 'duelist';

export type BiomeId =
  | 'emerald_canopy'
  | 'amber_hollow'
  | 'mistfall_ruins'
  | 'ember_ridge'
  | 'frostveil_clearing'
  | 'astral_sanctum';

export type GameMode = 'TITLE_MENU' | 'PLAYING' | 'LEVEL_UP' | 'CHEST' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

export type MenuTab = 'play' | 'heroes' | 'creatures' | 'bounties' | 'gear' | 'bestiary' | 'market';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type GearSlot = 'weapon' | 'armor' | 'helm' | 'ring' | 'amulet' | 'boots';

export type GemType = 'ruby' | 'emerald' | 'sapphire' | 'topaz' | 'amethyst' | 'opal';

export type GearRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Ancestral';

export interface GearStats {
  power?: number; // decimal additive multiplier, e.g. 0.08 = +8%
  maxHp?: number;
  armor?: number;
  moveSpeed?: number; // decimal additive multiplier, e.g. 0.05 = +5%
  critChance?: number; // decimal additive, e.g. 0.04 = +4%
  cooldownReduction?: number; // decimal additive, e.g. 0.04 = +4%
}

export interface GemItem {
  uid: string;
  type: GemType;
  tier: number; // 1..5
}

export interface GearItem {
  uid: string;
  name: string;
  slot: GearSlot;
  rarity: GearRarity;
  element: ElementType;
  level: number; // +0..+10 upgrade level
  baseStats: GearStats;
  sockets: (GemItem | null)[]; // length 1..3 based on rarity
}

export type BountyMetric = 'kills' | 'elites' | 'bosses' | 'chests' | 'surviveSec' | 'runs' | 'level';

export interface DailyBountyQuest {
  id: string;
  title: string;
  description: string;
  metric: BountyMetric;
  target: number;
  progress: number;
  claimed: boolean;
  rewards: {
    crystals: number;
    essence: number;
    stoneTier?: StoneTier;
    stoneAmount?: number;
    gemTier?: number;
    gearRarity?: GearRarity;
  };
}

export type AchievementCategory = 'combat' | 'bosses' | 'exploration' | 'mastery';

export type AchievementMetric =
  | 'totalKills'
  | 'totalElites'
  | 'totalBosses'
  | 'totalChests'
  | 'runsCompleted'
  | 'victories'
  | 'hellVictories'
  | 'highestLevel'
  | 'clearedBiomes'
  | 'unlockedCreatures'
  | 'shinyCreatures'
  | 'unlockedHeroes'
  | 'discoveredRelics'
  | 'evolvedMoves'
  | 'forgeLevel'
  | 'maxGearLevel';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  rarity: GearRarity;
  metric: AchievementMetric;
  target: number;
  points: number;
  rewards: {
    crystals: number;
    essence: number;
    stoneTier?: StoneTier;
    stoneAmount?: number;
    gemTier?: number;
    gearRarity?: GearRarity;
  };
}

export interface RelicBonusStats extends GearStats {
  pickupRange?: number;
  regen?: number;
}

export interface CollectibleRelicDefinition {
  id: string;
  name: string;
  title: string;
  element: ElementType;
  rarity: GearRarity;
  lore: string;
  bonusLabel: string;
  bonus: RelicBonusStats;
  crystalCost: number;
  unlockMetric: AchievementMetric;
  unlockTarget: number;
  unlockLabel: string;
}

export type StoneTier = 'rough' | 'cut' | 'pure';

export type DifficultyMode = 'normal' | 'medium' | 'hard' | 'hell';

export interface HeroDefinition {
  id: HeroId;
  name: string;
  title: string;
  primaryElement: ElementType;
  secondaryElement: ElementType;
  portraitUrl?: string;
  cloakColor: string;
  cloakTrim: string;
  eyeColor: string;
  weaponType: 'shield' | 'staff' | 'bow' | 'lotus' | 'blade';
  startingMoveId: string;
  description: string;
  unlockCost: number;
  stats: {
    maxHp: number;
    moveSpeed: number;
    power: number;
    armor: number;
    critChance: number;
    cooldownReduction: number;
  };
}

export interface CreatureDefinition {
  id: string;
  name: string;
  species: string;
  element: ElementType;
  rarity: RarityTier;
  shape: 'capy' | 'toucan' | 'armadillo' | 'morpho' | 'jaguar' | 'axolotl' | 'owl' | 'frog' | 'fox' | 'moth' | 'beetle' | 'sloth' | 'macaw' | 'tapir' | 'spirit';
  bodyColor: string;
  accentColor: string;
  shinyBodyColor: string;
  shinyAccentColor: string;
  attackName: string;
  attackPattern: 'bolt' | 'arc' | 'pulse' | 'leaf' | 'spark' | 'frost' | 'spore' | 'beam';
  damage: number;
  cooldown: number;
  range: number;
  unlockCost: number;
  bonusLabel: string;
  bonusStat: { kind: 'hp' | 'power' | 'speed' | 'crit' | 'pickup' | 'cdr'; value: number };
  abilityDescription: string;
}

export interface BiomeDefinition {
  id: BiomeId;
  name: string;
  regionLabel: string;
  description: string;
  recommendedLevel: number;
  unlockKills: number;
  mapTextureUrl: string;
  groundTint: string;
  fogColor: string;
  ambientParticleColor: string;
  sunbeamColor: string;
  accentColor: string;
  enemyElements: ElementType[];
  bossName: string;
  bossElement: ElementType;
  stoneDropBonus: ElementType;
}

export type MovePattern =
  | 'projectile'
  | 'fan'
  | 'orbit'
  | 'nova'
  | 'chain'
  | 'meteor'
  | 'wave'
  | 'lash'
  | 'slash'
  | 'blossom';

export interface MoveDefinition {
  id: string;
  name: string;
  evolvedName: string;
  element: ElementType;
  pattern: MovePattern;
  description: string;
  evolvedDescription: string;
  catalystRelicId: string;
  baseDamage: number;
  baseCooldown: number;
  baseCount: number;
  baseRange: number;
  baseSpeed: number;
  statusEffect?: 'burn' | 'chill' | 'poison' | 'shock';
  rarity: RarityTier;
}

export interface RelicDefinition {
  id: string;
  name: string;
  element: ElementType;
  description: string;
  rarity: RarityTier;
  statKey: 'maxHp' | 'moveSpeed' | 'power' | 'pickupRange' | 'critChance' | 'cooldownReduction' | 'armor' | 'regen';
  perLevel: number;
  unit: string;
}

export interface ActiveMove {
  id: string;
  level: number;
  evolved: boolean;
  cooldownTimer: number;
}

export interface ActiveRelic {
  id: string;
  level: number;
}

export interface UpgradeChoice {
  uid: string;
  kind: 'move' | 'relic' | 'evolve' | 'heal';
  id: string;
  name: string;
  subtitle: string;
  description: string;
  element: ElementType;
  rarity: RarityTier;
  currentLevel: number;
  nextLevel: number;
  isNew?: boolean;
  isEvolution?: boolean;
}

export interface ChestReward {
  gold: number;
  crystals?: number;
  stones: { tier: StoneTier; element: ElementType; amount: number }[];
  bonusUpgrade?: UpgradeChoice;
  discoveredCreature?: { id: string; shiny: boolean };
  duplicateCreature?: { id: string; shiny: boolean; count: number; xpValue: number };
  gearDrop?: GearItem;
  gemDrop?: GemItem;
}

export interface EnemyArchetype {
  id: string;
  name: string;
  element: ElementType;
  shape:
    | 'slime'
    | 'imp'
    | 'beetle'
    | 'wisp'
    | 'golem'
    | 'mushroom'
    | 'reaper'
    | 'bat'
    | 'knight'
    | 'cultist'
    | 'seraph'
    | 'spider'
    | 'beholder'
    | 'drake'
    | 'boss';
  color: string;
  accent: string;
  hp: number;
  speed: number;
  damage: number;
  radius: number;
  xpValue: number;
  goldValue: number;
  scoreValue: number;
  winged?: boolean;
  outfit?: 'robe' | 'armor' | 'cloak' | 'crown' | 'spikes';
}

export interface PersistentSave {
  essence: number;
  crystals: number;
  totalKills: number;
  runsCompleted: number;
  stones: Record<StoneTier, number>;
  forgeLevel: number;
  forgeElement: ElementType;
  unlockedHeroes: HeroId[];
  selectedHero: HeroId;
  unlockedCreatures: string[];
  shinyCreatures: string[];
  equippedCreatures: string[];
  secondCompanionUnlocked?: boolean;
  companionLevels?: Record<string, number>;
  companionXp?: Record<string, number>;
  companionDuplicates?: Record<string, number>;
  equippedGear: Partial<Record<GearSlot, string>>;
  gearBag: GearItem[];
  gemBag: GemItem[];
  dailyBountyDate: string;
  dailyBounties: DailyBountyQuest[];
  totalBossesDefeated: number;
  totalElitesDefeated: number;
  totalChestsOpened: number;
  highestLevelReached: number;
  victoriesCount: number;
  hellVictoriesCount: number;
  evolvedMovesCount: number;
  discoveredRelics: string[];
  unlockedCollectibles: string[];
  equippedRelics: string[];
  claimedAchievements: string[];
  claimedBestiaryRewards: string[];
  bestiaryKills: Record<string, number>;
  bestTimes: Record<BiomeId, number>;
  clearedBiomes: BiomeId[];
  selectedBiome: BiomeId;
  selectedDifficulty: DifficultyMode;
  settings: {
    autoAim: boolean;
    muted: boolean;
    musicTrack: MusicTrackId;
    musicVolume: number;
    sfxVolume: number;
    reducedShake: boolean;
    showDamageNumbers: boolean;
    autoCloudBackup?: boolean;
    graphicsQuality?: GraphicsQuality;
  };
}

export interface RunSummary {
  victory: boolean;
  biomeId: BiomeId;
  heroId: HeroId;
  difficulty?: DifficultyMode;
  timeSurvived: number;
  waveReached: number;
  levelReached: number;
  kills: number;
  bossesDefeated: number;
  essenceEarned: number;
  crystalsEarned: number;
  stonesEarned: Record<StoneTier, number>;
  newRecord: boolean;
  newCreatures: { id: string; shiny: boolean }[];
  duplicateDrops?: { id: string; count: number }[];
  gearFound: GearItem[];
  gemsFound: GemItem[];
  newBestiaryIds?: string[];
  companionXpGained?: number;
  bountyProgressSummary?: string[];
  weeklyWeekKey?: string;
  weeklyModifierName?: string;
}

export interface EncounterWarning {
  id: number;
  kind: 'elite' | 'boss' | 'final_boss' | 'phase';
  title: string;
  subtitle: string;
  element: ElementType;
  phase?: number;
}

export interface HudSnapshot {
  mode: GameMode;
  heroId: HeroId;
  biomeId: BiomeId;
  difficulty: DifficultyMode;
  time: number;
  targetTime: number;
  wave: number;
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  kills: number;
  essenceRun: number;
  combo: number;
  comboTimerPct: number; // 0..1 remaining decay timer
  comboMultiplier: number; // 1.0..2.0
  comboTierLabel: string;
  nextComboMilestone: number;
  comboCrystalsEarned: number;
  comboMilestonePulse: number; // increments when a milestone awards crystals
  dashCharge: number; // 0..1
  dashReady: boolean;
  bossActive: boolean;
  bossName: string;
  bossElement: ElementType;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  bossIsFinal: boolean;
  eliteActive: boolean;
  eliteName: string;
  eliteElement: ElementType;
  eliteHp: number;
  eliteMaxHp: number;
  elitePhase: number;
  warning: EncounterWarning | null;
  moves: ActiveMove[];
  relics: ActiveRelic[];
  companions: { id: string; shiny: boolean }[];
  rerollsLeft: number;
  levelUpChoices: UpgradeChoice[];
  chestReward: ChestReward | null;
  runSummary: RunSummary | null;
  hordeRage: number;
  hordeRageMax: number;
  hordeRageActive: boolean;
  hordeRageTimer: number;
  hordeRageDuration: number;
  hordeRageCount: number;
  toastMessage: string | null;
  autoAim: boolean;
  muted: boolean;
  miniMode: boolean;
  fpsEstimate: number;
}
