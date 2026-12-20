import { signInWithPopup, signOut } from 'firebase/auth';
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { sanitizeSaveObject } from '../game/storage';
import type { PersistentSave } from '../game/types';
import {
  FIREBASE_DATABASE_ID,
  FIREBASE_PROJECT_ID,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';

export interface CloudSaveSummary {
  essence: number;
  crystals: number;
  totalKills: number;
  unlockedHeroesCount: number;
  unlockedCreaturesCount: number;
  bestiaryCount: number;
  gearCount: number;
  selectedHero: string;
}

export interface CloudSaveRecord {
  slotId: string;
  slotLabel: string;
  summary: CloudSaveSummary;
  updatedAtMs: number | null;
  save: PersistentSave;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]+$/;
const MAX_GEAR_BAG = 300;
const MAX_GEM_BAG = 400;

export function buildCloudSaveSummary(save: PersistentSave): CloudSaveSummary {
  const bestiaryCount = Object.values(save.bestiaryKills ?? {}).filter(
    (v) => typeof v === 'number' && v > 0
  ).length;
  return {
    essence: Math.max(0, Math.min(1_000_000_000, Math.floor(save.essence ?? 0))),
    crystals: Math.max(0, Math.min(100_000_000, Math.floor(save.crystals ?? 0))),
    totalKills: Math.max(0, Math.min(1_000_000_000, Math.floor(save.totalKills ?? 0))),
    unlockedHeroesCount: Math.max(0, Math.min(30, save.unlockedHeroes?.length ?? 0)),
    unlockedCreaturesCount: Math.max(0, Math.min(100, save.unlockedCreatures?.length ?? 0)),
    bestiaryCount: Math.max(0, Math.min(500, bestiaryCount)),
    gearCount: Math.max(0, Math.min(300, save.gearBag?.length ?? 0)),
    selectedHero: VALID_ID_RE.test(save.selectedHero) ? save.selectedHero.slice(0, 40) : 'guardian',
  };
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function prepareSafeSaveData(save: PersistentSave): PersistentSave {
  const clamped: PersistentSave = {
    ...save,
    essence: Math.max(0, Math.min(1_000_000_000, Math.floor(save.essence ?? 0))),
    crystals: Math.max(0, Math.min(100_000_000, Math.floor(save.crystals ?? 0))),
    unlockedHeroes: (save.unlockedHeroes?.length ? save.unlockedHeroes : (['guardian'] as PersistentSave['unlockedHeroes'])).slice(0, 30),
    unlockedCreatures: (save.unlockedCreatures?.length ? save.unlockedCreatures : ['capy_sage']).slice(0, 100),
    equippedCreatures: (save.equippedCreatures ?? []).slice(0, 5),
    gearBag: (save.gearBag ?? []).slice(0, MAX_GEAR_BAG),
    gemBag: (save.gemBag ?? []).slice(0, MAX_GEM_BAG),
  };
  return stripUndefined(clamped);
}

export async function signInCloud() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutCloud() {
  return signOut(auth);
}

function cloudSlotPath(uid: string, slotId: string): string {
  return `users/${uid}/cloudSaves/${slotId}`;
}

export async function fetchCloudSaveSlot(
  uid: string,
  slotId = 'main'
): Promise<CloudSaveRecord | null> {
  const path = cloudSlotPath(uid, slotId);
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'cloudSaves', slotId));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const rawSave = raw.saveData && typeof raw.saveData === 'object' ? (raw.saveData as Partial<PersistentSave>) : {};
    const sanitized = sanitizeSaveObject(rawSave);
    const updatedTs = raw.updatedAt instanceof Timestamp ? raw.updatedAt.toMillis() : null;
    const summary =
      raw.summary && typeof raw.summary === 'object'
        ? (raw.summary as CloudSaveSummary)
        : buildCloudSaveSummary(sanitized);

    return {
      slotId,
      slotLabel: typeof raw.slotLabel === 'string' ? raw.slotLabel : 'Main Save',
      summary,
      updatedAtMs: updatedTs,
      save: sanitized,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function uploadCloudSaveSlot(
  uid: string,
  save: PersistentSave,
  slotId = 'main',
  slotLabel = 'Main Save'
): Promise<CloudSaveRecord> {
  const path = cloudSlotPath(uid, slotId);
  const safeLabel = slotLabel.replace(/[^a-zA-Z0-9 _-]/g, '').trim().slice(0, 60) || 'Main Save';
  const summary = buildCloudSaveSummary(save);
  const saveData = prepareSafeSaveData(save);
  const ref = doc(db, 'users', uid, 'cloudSaves', slotId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        slotLabel: safeLabel,
        schemaVersion: 1,
        summary,
        saveData,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        slotLabel: safeLabel,
        schemaVersion: 1,
        summary,
        saveData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      slotId,
      slotLabel: safeLabel,
      summary,
      updatedAtMs: Date.now(),
      save: sanitizeSaveObject(saveData),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCloudSaveSlot(uid: string, slotId = 'main'): Promise<void> {
  const path = cloudSlotPath(uid, slotId);
  try {
    await deleteDoc(doc(db, 'users', uid, 'cloudSaves', slotId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function formatFriendlyCloudError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes('popup-closed-by-user')) return 'Sign-in popup was closed before finishing.';
  if (msg.includes('popup-blocked')) return 'Sign-in popup was blocked by your browser.';
  if (msg.includes('Free daily') && msg.includes('quota')) {
    return `Daily Firestore free-tier quota reached (resets midnight Pacific). Manage quota at https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/databases/${FIREBASE_DATABASE_ID}/data?openUpgradeDialog=true`;
  }
  if (msg.toLowerCase().includes('quota exceeded')) {
    return 'Cloud storage quota exceeded for today. Quota resets at midnight Pacific.';
  }
  if (msg.includes('offline')) return 'You appear to be offline. Local JSON export is still available.';
  if (msg.includes('Missing or insufficient permissions')) {
    return 'Cloud save permission denied. Make sure you are signed in with a verified Google account.';
  }
  return 'Could not reach cloud save right now. Use JSON export as an instant backup.';
}

export function formatRelativeBackupTime(ms: number | null): string {
  if (!ms) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString();
}
