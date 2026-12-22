import type { BiomeId, DifficultyMode, RunSummary } from './types';

export interface WeeklyChallenge {
  weekKey: string;
  title: string;
  modifierName: string;
  description: string;
  biomeId: BiomeId;
  difficulty: DifficultyMode;
  enemyHpMult: number;
  enemySpeedMult: number;
  lootMult: number;
  bonusEssence: number;
  bonusCrystals: number;
  accentColor: string;
}

const CHALLENGE_POOL: Omit<WeeklyChallenge, 'weekKey'>[] = [
  {
    title: 'Blood Moon Vigil',
    modifierName: 'Frenzied Horde',
    description: 'Enemies surge 18% faster with 25% more health, yielding +40% loot and bonus crystals.',
    biomeId: 'emerald_canopy',
    difficulty: 'hard',
    enemyHpMult: 1.25,
    enemySpeedMult: 1.18,
    lootMult: 1.4,
    bonusEssence: 220,
    bonusCrystals: 12,
    accentColor: '#f87171',
  },
  {
    title: 'Sovereign Gauntlet',
    modifierName: 'Iron Carapace',
    description: 'Armored legions march with +35% health. Survive to claim rich Forge rewards.',
    biomeId: 'ember_ridge',
    difficulty: 'hard',
    enemyHpMult: 1.35,
    enemySpeedMult: 1.08,
    lootMult: 1.5,
    bonusEssence: 260,
    bonusCrystals: 15,
    accentColor: '#fb923c',
  },
  {
    title: 'Ashen Tempest',
    modifierName: 'Galebound Hunt',
    description: 'Swift foes pursue relentlessly (+24% speed). High risk, high crystal payout.',
    biomeId: 'mistfall_ruins',
    difficulty: 'medium',
    enemyHpMult: 1.15,
    enemySpeedMult: 1.24,
    lootMult: 1.35,
    bonusEssence: 190,
    bonusCrystals: 10,
    accentColor: '#38bdf8',
  },
  {
    title: 'Astral Reckoning',
    modifierName: 'Rift Overload',
    description: 'Hell-touched anomalies fortify the Sanctum with +30% HP and +15% speed.',
    biomeId: 'astral_sanctum',
    difficulty: 'hell',
    enemyHpMult: 1.3,
    enemySpeedMult: 1.15,
    lootMult: 1.65,
    bonusEssence: 340,
    bonusCrystals: 20,
    accentColor: '#c084fc',
  },
  {
    title: 'Amber Eclipse',
    modifierName: 'Relentless Swarm',
    description: 'Tougher packs ambush early (+20% HP, +16% speed) for boosted run mastery.',
    biomeId: 'amber_hollow',
    difficulty: 'hard',
    enemyHpMult: 1.2,
    enemySpeedMult: 1.16,
    lootMult: 1.4,
    bonusEssence: 230,
    bonusCrystals: 13,
    accentColor: '#fbbf24',
  },
  {
    title: 'Frostveil Siege',
    modifierName: 'Boreal Endurance',
    description: 'Glacial horrors resist blows (+40% HP) with slightly slower stride (+5% speed).',
    biomeId: 'frostveil_clearing',
    difficulty: 'hard',
    enemyHpMult: 1.4,
    enemySpeedMult: 1.05,
    lootMult: 1.5,
    bonusEssence: 270,
    bonusCrystals: 16,
    accentColor: '#67e8f9',
  },
];

export function getCurrentWeekKey(date = new Date()): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getActiveWeeklyChallenge(date = new Date()): WeeklyChallenge {
  const weekKey = getCurrentWeekKey(date);
  let hash = 0;
  for (let i = 0; i < weekKey.length; i++) {
    hash = (hash * 31 + weekKey.charCodeAt(i)) >>> 0;
  }
  const tpl = CHALLENGE_POOL[hash % CHALLENGE_POOL.length];
  return {
    weekKey,
    ...tpl,
  };
}

export function computeRunScore(summary: Pick<RunSummary, 'kills' | 'timeSurvived' | 'levelReached' | 'bossesDefeated' | 'victory' | 'difficulty'>): number {
  const diffMult =
    summary.difficulty === 'hell'
      ? 1.75
      : summary.difficulty === 'hard'
        ? 1.35
        : summary.difficulty === 'medium'
          ? 1.15
          : 1.0;
  const raw =
    summary.kills * 10 +
    Math.round(summary.timeSurvived) * 4 +
    summary.levelReached * 35 +
    summary.bossesDefeated * 450 +
    (summary.victory ? 1200 : 0);
  return Math.max(0, Math.round(raw * diffMult));
}
