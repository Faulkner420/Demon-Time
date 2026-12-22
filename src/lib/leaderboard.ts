import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { computeRunScore, getCurrentWeekKey } from '../game/weeklyChallenge';
import type { BiomeId, DifficultyMode, HeroId, RunSummary } from '../game/types';

export type LeaderboardBoardId = 'all_time' | 'highest_kills' | 'hell_mode' | 'weekly';

export interface LeaderboardRecord {
  id: string;
  ownerId: string;
  boardKey: string;
  displayName: string;
  heroId: HeroId;
  biomeId: BiomeId;
  difficulty: DifficultyMode;
  victory: boolean;
  score: number;
  kills: number;
  timeSurvived: number;
  level: number;
  bossesDefeated: number;
  weekKey: string;
  updatedAt?: Timestamp | null;
}

const COLLECTION_NAME = 'leaderboards';

export function resolveBoardKey(board: LeaderboardBoardId, weekKey = getCurrentWeekKey()): string {
  if (board === 'weekly') return `weekly_${weekKey}`;
  return board;
}

export function sanitizeDisplayName(user: User, customAlias?: string): string {
  const raw = (customAlias?.trim() || user.displayName?.trim() || 'Hunter')
    .replace(/[^a-zA-Z0-9 _\-.]/g, '')
    .trim()
    .slice(0, 32);
  return raw.length > 0 ? raw : 'Hunter';
}

export async function fetchLeaderboard(
  board: LeaderboardBoardId,
  maxRows = 25,
  weekKey = getCurrentWeekKey()
): Promise<LeaderboardRecord[]> {
  const boardKey = resolveBoardKey(board, weekKey);
  const sortField = board === 'highest_kills' ? 'kills' : 'score';
  const q = query(
    collection(db, COLLECTION_NAME),
    where('schemaVersion', '==', 1),
    where('isPublic', '==', true),
    where('boardKey', '==', boardKey),
    limit(100)
  );
  try {
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId ?? ''),
        boardKey: String(data.boardKey ?? boardKey),
        displayName: String(data.displayName ?? 'Hunter'),
        heroId: (data.heroId ?? 'guardian') as HeroId,
        biomeId: (data.biomeId ?? 'emerald_canopy') as BiomeId,
        difficulty: (data.difficulty ?? 'normal') as DifficultyMode,
        victory: Boolean(data.victory),
        score: Number(data.score ?? 0),
        kills: Number(data.kills ?? 0),
        timeSurvived: Number(data.timeSurvived ?? 0),
        level: Number(data.level ?? 1),
        bossesDefeated: Number(data.bossesDefeated ?? 0),
        weekKey: String(data.weekKey ?? ''),
        updatedAt: (data.updatedAt as Timestamp | null) ?? null,
      };
    });
    rows.sort((a, b) => (sortField === 'kills' ? b.kills - a.kills : b.score - a.score));
    return rows.slice(0, Math.min(50, Math.max(1, maxRows)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, COLLECTION_NAME);
  }
}

export async function submitRunToLeaderboard(
  user: User,
  summary: RunSummary,
  customAlias?: string
): Promise<{ submittedBoards: string[]; skippedBoards: string[]; score: number }> {
  const difficulty: DifficultyMode = summary.difficulty ?? 'normal';
  const score = computeRunScore({ ...summary, difficulty });
  const displayName = sanitizeDisplayName(user, customAlias);
  const weekKey = summary.weeklyWeekKey ?? '';

  const targetBoards: string[] = ['all_time', 'highest_kills'];
  if (difficulty === 'hell') {
    targetBoards.push('hell_mode');
  }
  if (weekKey && /^20\d{2}-W\d{2}$/.test(weekKey)) {
    targetBoards.push(`weekly_${weekKey}`);
  }

  const submittedBoards: string[] = [];
  const skippedBoards: string[] = [];

  for (const boardKey of targetBoards) {
    const entryId = `${boardKey}_${user.uid}`;
    const ref = doc(db, COLLECTION_NAME, entryId);
    try {
      const existing = await getDoc(ref);
      const prevScore = existing.exists() ? Number(existing.data()?.score ?? 0) : -1;
      if (existing.exists() && score < prevScore) {
        skippedBoards.push(boardKey);
        continue;
      }

      const basePayload = {
        ownerId: user.uid,
        boardKey,
        displayName,
        heroId: summary.heroId,
        biomeId: summary.biomeId,
        difficulty,
        victory: Boolean(summary.victory),
        score: Math.min(100000000, Math.max(0, Math.round(score))),
        kills: Math.min(1000000, Math.max(0, Math.floor(summary.kills))),
        timeSurvived: Math.min(7200, Math.max(0, Number(summary.timeSurvived.toFixed(1)))),
        level: Math.min(999, Math.max(1, Math.floor(summary.levelReached))),
        bossesDefeated: Math.min(100, Math.max(0, Math.floor(summary.bossesDefeated))),
        weekKey,
        isPublic: true,
        schemaVersion: 1,
        updatedAt: serverTimestamp(),
      };

      if (existing.exists()) {
        await setDoc(ref, basePayload, { merge: true });
      } else {
        await setDoc(ref, {
          ...basePayload,
          createdAt: serverTimestamp(),
        });
      }
      submittedBoards.push(boardKey);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${COLLECTION_NAME}/${entryId}`);
    }
  }

  return { submittedBoards, skippedBoards, score };
}
