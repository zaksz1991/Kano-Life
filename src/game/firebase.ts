import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  initializeFirestore,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore/lite';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CareerSave, NaijaCulture } from './types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface PublicLeaderboardRow {
  uid: string;
  playerName: string;
  playerLocation: string;
  tribe: NaijaCulture;
  bestScore: number;
  totalEarnings: number;
  tripsCompleted: number;
  rating: number;
  achievementsCount: number;
}

export interface GlobalStatsSnapshot {
  totalPlayers: number;
  totalRuns: number;
}

// Strict blueprint validation constants (keep verbatim synced with firebase-blueprint.json)
const MAX_PLAYER_NAME_LEN = 40;
const MAX_LOCATION_LEN = 60;
const MAX_LIST_LEN = 50;
const VALID_TRIBES: NaijaCulture[] = ['Hausa', 'Yoruba', 'Igbo'];

const app = initializeApp(firebaseConfig);
// REST-only Firestore Lite SDK avoids persistent WebChannel Listen/channel streams that stall on mobile/proxy networks
const FIRESTORE_DATABASE_ID =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-kanorun-ce16b79f-5762-4535-9e2e-6f1b197233c9';

export const db = initializeFirestore(
  app,
  {
    ignoreUndefinedProperties: true,
  },
  FIRESTORE_DATABASE_ID,
);
export const auth = getAuth(app);

let connectionPromise: Promise<boolean> | null = null;
let firestoreOfflineUntil = 0;

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    firestoreOfflineUntil = 0;
    connectionPromise = null;
  });
}

function isFirestoreOfflineNow(): boolean {
  return Date.now() < firestoreOfflineUntil;
}

function markFirestoreOffline(): void {
  firestoreOfflineUntil = Date.now() + 15_000;
}

function isOfflineFirestoreError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore') ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('timed out')
  );
}

const CONNECTION_TIMEOUT_MS = 10_000;

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    markFirestoreOffline();
    return false;
  }
  if (isFirestoreOfflineNow()) return false;
  if (connectionPromise) return connectionPromise;

  connectionPromise = (async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Firestore connection timed out')), CONNECTION_TIMEOUT_MS);
      });
      await Promise.race([getDoc(doc(db, 'stats', 'global')), timeout]);
      firestoreOfflineUntil = 0;
      return true;
    } catch (error) {
      if (isOfflineFirestoreError(error)) {
        markFirestoreOffline();
        console.warn('Firestore unavailable — running with local offline save.');
        return false;
      }
      return true;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      connectionPromise = null;
    }
  })();

  return connectionPromise;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function sanitizeName(raw: string, fallback = 'Kano Driver'): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_PLAYER_NAME_LEN);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function sanitizeLocation(raw: string, fallback = 'Kano'): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_LOCATION_LEN);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeTribe(raw: unknown): NaijaCulture {
  return VALID_TRIBES.includes(raw as NaijaCulture) ? (raw as NaijaCulture) : 'Hausa';
}

function safeBoundedList(arr: string[]): string[] {
  return Array.from(new Set(arr.filter((s) => typeof s === 'string' && s.length > 0))).slice(0, MAX_LIST_LEN);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGooglePlayer(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutPlayer(): Promise<void> {
  await signOut(auth);
}

export async function fetchGlobalStats(): Promise<GlobalStatsSnapshot | null> {
  if (isFirestoreOfflineNow()) return null;
  const path = 'stats/global';
  try {
    const snap = await getDoc(doc(db, 'stats', 'global'));
    if (!snap.exists()) return null;
    firestoreOfflineUntil = 0;
    const data = snap.data() as Partial<GlobalStatsSnapshot>;
    return {
      totalPlayers: typeof data.totalPlayers === 'number' && data.totalPlayers >= 0 ? Math.floor(data.totalPlayers) : 0,
      totalRuns: typeof data.totalRuns === 'number' && data.totalRuns >= 0 ? Math.floor(data.totalRuns) : 0,
    };
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      markFirestoreOffline();
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Atomically registers a signed-in verified user once and increments stats/global.totalPlayers by +1.
 * Strictly guarded on both client and Firestore rules via existsAfter().
 */
export async function registerPlayerOnce(uid: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || user.uid !== uid || isFirestoreOfflineNow()) return false;
  const regRef = doc(db, 'players', uid);
  const statsRef = doc(db, 'stats', 'global');
  try {
    const existingReg = await getDoc(regRef);
    if (existingReg.exists()) return false;

    const existingStats = await getDoc(statsRef);
    const batch = writeBatch(db);
    batch.set(regRef, {
      uid,
      registeredAt: serverTimestamp(),
    });
    if (existingStats.exists()) {
      batch.update(statsRef, {
        totalPlayers: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(statsRef, {
        totalPlayers: 1,
        totalRuns: 0,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    firestoreOfflineUntil = 0;
    return true;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      markFirestoreOffline();
      return false;
    }
    handleFirestoreError(error, OperationType.WRITE, `players/${uid}`);
  }
}

const GLOBAL_COUNTED_KEY = 'kano_run_global_player_counted_v2';

function hasLocalGlobalCountFlag(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(GLOBAL_COUNTED_KEY) === '1';
  } catch {
    return false;
  }
}

function setLocalGlobalCountFlag(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(GLOBAL_COUNTED_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

/**
 * Ensures EVERY unique player browser/device is counted once in Firestore stats/global,
 * whether signed in with Google or playing as a guest (no dependency on anonymous auth).
 */
export async function ensureGuestPlayerCounted(): Promise<GlobalStatsSnapshot | null> {
  if (isFirestoreOfflineNow()) return null;
  const statsRef = doc(db, 'stats', 'global');
  try {
    const user = auth.currentUser;
    if (user?.uid) {
      const didReg = await registerPlayerOnce(user.uid);
      if (didReg) setLocalGlobalCountFlag();
      return await fetchGlobalStats();
    }

    if (!hasLocalGlobalCountFlag()) {
      // Optional anonymous sign-in attempt only if enabled in console; otherwise use atomic guest increment
      try {
        const cred = await signInAnonymously(auth);
        if (cred.user?.uid) {
          const didReg = await registerPlayerOnce(cred.user.uid);
          if (didReg || (await getDoc(doc(db, 'players', cred.user.uid))).exists()) {
            setLocalGlobalCountFlag();
          }
          return await fetchGlobalStats();
        }
      } catch {
        // Anonymous auth is disabled by default — proceed with direct atomic +1 increment on /stats/global
      }

      const snap = await getDoc(statsRef);
      if (snap.exists()) {
        await setDoc(
          statsRef,
          {
            totalPlayers: increment(1),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } else {
        await setDoc(statsRef, {
          totalPlayers: 1,
          totalRuns: 0,
          updatedAt: serverTimestamp(),
        });
      }
      setLocalGlobalCountFlag();
      firestoreOfflineUntil = 0;
    }

    return await fetchGlobalStats();
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      markFirestoreOffline();
    }
    return null;
  }
}

export async function incrementGlobalRuns(): Promise<void> {
  if (isFirestoreOfflineNow()) return;
  const statsRef = doc(db, 'stats', 'global');
  try {
    const snap = await getDoc(statsRef);
    if (!snap.exists()) return;
    await setDoc(
      statsRef,
      {
        totalRuns: increment(1),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    firestoreOfflineUntil = 0;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      markFirestoreOffline();
      return;
    }
    console.warn('Could not increment global runs:', error);
  }
}

export async function syncCloudCareerSave(save: CareerSave): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || isFirestoreOfflineNow()) return;
  const uid = user.uid;
  const ref = doc(db, 'users', uid);
  try {
    const existing = await getDoc(ref);
    const playerName = sanitizeName(save.playerName || user.displayName || 'Kano Driver');
    const playerLocation = sanitizeLocation(save.playerLocation || 'Kano');
    const tribe = sanitizeTribe(save.activeNaijaCulture);

    const payload = {
      uid,
      playerName,
      playerLocation,
      activeNaijaCulture: tribe,
      cash: Math.max(0, Math.min(1_000_000_000, Number(save.cash) || 0)),
      scorePoints: Math.max(0, Math.min(100_000_000, Math.floor(Number(save.scorePoints) || 0))),
      bestRunScore: Math.max(0, Math.min(100_000_000, Math.floor(Number(save.bestRunScore) || 0))),
      totalEarnings: Math.max(0, Math.min(1_000_000_000, Number(save.totalEarnings) || 0)),
      tripsCompleted: Math.max(0, Math.min(1_000_000, Math.floor(Number(save.tripsCompleted) || 0))),
      level: Math.max(1, Math.min(999, Math.floor(Number(save.level) || 1))),
      reputation: Math.max(1, Math.min(5, Number((Number(save.reputation) || 4.5).toFixed(2)))),
      dayNumber: Math.max(1, Math.min(100_000, Math.floor(Number(save.dayNumber) || 1))),
      claimedAchievements: safeBoundedList(save.claimedAchievements || []),
      completedNaijaChallenges: safeBoundedList(save.completedNaijaChallenges || []),
      claimedChallenges: safeBoundedList(save.claimedChallenges || []),
      saveJson: {
        fuel: Math.max(0, Math.min(100, Number(save.fuel) || 100)),
        health: Math.max(0, Math.min(100, Number(save.health) || 100)),
        energy: Math.max(0, Math.min(100, Number(save.energy) || 80)),
        mood: Math.max(0, Math.min(100, Number(save.mood) || 80)),
        smoothTrips: Math.max(0, Math.floor(Number(save.smoothTrips) || 0)),
        nightTrips: Math.max(0, Math.floor(Number(save.nightTrips) || 0)),
        distanceKm: Math.max(0, Number(save.distanceKm) || 0),
        driftMeters: Math.max(0, Number(save.driftMeters) || 0),
        activeVehicleId: save.activeVehicleId,
        activePaintId: save.activePaintId,
        activePowertrain: save.activePowertrain,
        resumeRouteId: save.resumeSnapshot?.routeId || 'free-drive',
        resumeModeId: save.resumeSnapshot?.modeId || 'CAREER',
        resumeX: save.resumeSnapshot?.px ?? 0,
        resumeZ: save.resumeSnapshot?.pz ?? 12,
        resumeHeading: save.resumeSnapshot?.heading ?? 0,
        resumeSavedAt: save.resumeSnapshot?.savedAt || new Date().toISOString(),
      },
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };

    if (existing.exists()) {
      const { ...updateData } = payload;
      await setDoc(ref, updateData, { merge: true });
    } else {
      await setDoc(ref, payload);
    }
    firestoreOfflineUntil = 0;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      markFirestoreOffline();
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function loadCloudCareerSave(): Promise<Partial<CareerSave> | null> {
  const user = auth.currentUser;
  if (!user || isFirestoreOfflineNow()) return null;
  const uid = user.uid;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    firestoreOfflineUntil = 0;
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    const sj = (d.saveJson && typeof d.saveJson === 'object' ? d.saveJson : {}) as Record<string, unknown>;
    return {
      playerName: typeof d.playerName === 'string' ? d.playerName : undefined,
      playerLocation: typeof d.playerLocation === 'string' ? d.playerLocation : undefined,
      activeNaijaCulture: sanitizeTribe(d.activeNaijaCulture),
      cash: typeof d.cash === 'number' ? d.cash : undefined,
      scorePoints: typeof d.scorePoints === 'number' ? d.scorePoints : undefined,
      bestRunScore: typeof d.bestRunScore === 'number' ? d.bestRunScore : undefined,
      totalEarnings: typeof d.totalEarnings === 'number' ? d.totalEarnings : undefined,
      tripsCompleted: typeof d.tripsCompleted === 'number' ? d.tripsCompleted : undefined,
      level: typeof d.level === 'number' ? d.level : undefined,
      reputation: typeof d.reputation === 'number' ? d.reputation : undefined,
      dayNumber: typeof d.dayNumber === 'number' ? d.dayNumber : undefined,
      claimedAchievements: Array.isArray(d.claimedAchievements) ? (d.claimedAchievements as string[]) : undefined,
      completedNaijaChallenges: Array.isArray(d.completedNaijaChallenges)
        ? (d.completedNaijaChallenges as string[])
        : undefined,
      claimedChallenges: Array.isArray(d.claimedChallenges) ? (d.claimedChallenges as string[]) : undefined,
      fuel: typeof sj.fuel === 'number' ? sj.fuel : undefined,
      health: typeof sj.health === 'number' ? sj.health : undefined,
      energy: typeof sj.energy === 'number' ? sj.energy : undefined,
      mood: typeof sj.mood === 'number' ? sj.mood : undefined,
      smoothTrips: typeof sj.smoothTrips === 'number' ? sj.smoothTrips : undefined,
      nightTrips: typeof sj.nightTrips === 'number' ? sj.nightTrips : undefined,
      distanceKm: typeof sj.distanceKm === 'number' ? sj.distanceKm : undefined,
      driftMeters: typeof sj.driftMeters === 'number' ? sj.driftMeters : undefined,
      resumeSnapshot:
        typeof sj.resumeRouteId === 'string'
          ? {
              routeId: sj.resumeRouteId,
              modeId: (sj.resumeModeId as CareerSave['resumeSnapshot'] extends infer R ? (R extends { modeId: infer M } ? M : never) : never) || 'CAREER',
              px: typeof sj.resumeX === 'number' ? sj.resumeX : 0,
              pz: typeof sj.resumeZ === 'number' ? sj.resumeZ : 12,
              heading: typeof sj.resumeHeading === 'number' ? sj.resumeHeading : 0,
              fuel: typeof sj.fuel === 'number' ? sj.fuel : 100,
              health: typeof sj.health === 'number' ? sj.health : 100,
              energy: typeof sj.energy === 'number' ? sj.energy : 80,
              savedAt: typeof sj.resumeSavedAt === 'string' ? sj.resumeSavedAt : new Date().toISOString(),
            }
          : undefined,
    };
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      markFirestoreOffline();
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitCloudLeaderboardScore(save: CareerSave): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || isFirestoreOfflineNow()) return;
  const uid = user.uid;
  const ref = doc(db, 'leaderboard', uid);
  try {
    const existing = await getDoc(ref);
    const prevBest = existing.exists() ? Number(existing.data()?.bestScore || 0) : 0;
    const candidateBest = Math.max(
      prevBest,
      Math.floor(Number(save.bestRunScore) || 0),
      Math.floor(Number(save.scorePoints) || 0),
    );
    const payload = {
      uid,
      playerName: sanitizeName(save.playerName || user.displayName || 'Kano Driver'),
      playerLocation: sanitizeLocation(save.playerLocation || 'Kano'),
      tribe: sanitizeTribe(save.activeNaijaCulture),
      bestScore: Math.max(0, Math.min(100_000_000, candidateBest)),
      totalEarnings: Math.max(0, Math.min(1_000_000_000, Number(save.totalEarnings) || 0)),
      tripsCompleted: Math.max(0, Math.min(1_000_000, Math.floor(Number(save.tripsCompleted) || 0))),
      rating: Math.max(1, Math.min(5, Number((Number(save.reputation) || 4.5).toFixed(2)))),
      achievementsCount: Math.min(MAX_LIST_LEN, (save.claimedAchievements || []).length),
      updatedAt: serverTimestamp(),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    };
    if (existing.exists()) {
      await setDoc(ref, payload, { merge: true });
    } else {
      await setDoc(ref, payload);
    }
    firestoreOfflineUntil = 0;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      markFirestoreOffline();
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${uid}`);
  }
}

export async function fetchTribeTopLeaderboard(tribe?: NaijaCulture): Promise<PublicLeaderboardRow[]> {
  if (isFirestoreOfflineNow()) return [];
  const path = 'leaderboard';
  try {
    const q = tribe
      ? query(
          collection(db, path),
          where('tribe', '==', tribe),
          orderBy('bestScore', 'desc'),
          orderBy(documentId()),
          limit(3),
        )
      : query(
          collection(db, path),
          where('tribe', 'in', VALID_TRIBES),
          orderBy('bestScore', 'desc'),
          orderBy(documentId()),
          limit(3),
        );
    const snap = await getDocs(q);
    firestoreOfflineUntil = 0;
    return snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        uid: String(d.uid || docSnap.id),
        playerName: sanitizeName(String(d.playerName || 'Kano Driver')),
        playerLocation: sanitizeLocation(String(d.playerLocation || 'Kano')),
        tribe: sanitizeTribe(d.tribe),
        bestScore: Math.max(0, Math.floor(Number(d.bestScore) || 0)),
        totalEarnings: Math.max(0, Number(d.totalEarnings) || 0),
        tripsCompleted: Math.max(0, Math.floor(Number(d.tripsCompleted) || 0)),
        rating: Math.max(1, Math.min(5, Number(d.rating) || 4.5)),
        achievementsCount: Math.max(0, Math.floor(Number(d.achievementsCount) || 0)),
      };
    });
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      markFirestoreOffline();
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
