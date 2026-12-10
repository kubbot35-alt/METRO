import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import type { IHubSaveProfile } from '../storage/hubSaveTypes';
import { db, handleFirestoreError, OperationType } from './firebaseClient';
import {
  buildCloudDriverProfilePayload,
  buildCloudLeaderboardPayload,
  buildCloudShiftRunPayload,
  isValidFirestoreId,
  type ICloudDriverProfileData,
  type ICloudLeaderboardRow,
  type IShiftRunInput,
} from './wtpFirestorePayloads';

function extractTimestampMs(val: unknown): number | null {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    try {
      return (val as { toMillis(): number }).toMillis();
    } catch {
      return null;
    }
  }
  return null;
}

export async function loadCloudDriverProfile(uid: string): Promise<ICloudDriverProfileData | null> {
  if (!db || !isValidFirestoreId(uid)) return null;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return {
      ownerId: String(raw.ownerId ?? uid),
      driverName: String(raw.driverName ?? 'Kierowca WTP'),
      totalXp: Number(raw.totalXp ?? 0),
      globalRankId: String(raw.globalRankId ?? 'trainee'),
      isMasterDispatcherUnlocked: Boolean(raw.isMasterDispatcherUnlocked),
      metroXp: Number(raw.metroXp ?? 0),
      tramsXp: Number(raw.tramsXp ?? 0),
      busesXp: Number(raw.busesXp ?? 0),
      totalDistanceKm: Number(raw.totalDistanceKm ?? 0),
      completedCourses: Number(raw.completedCourses ?? 0),
      surfaceLicenses: Array.isArray(raw.surfaceLicenses)
        ? raw.surfaceLicenses.filter((x): x is ICloudDriverProfileData['surfaceLicenses'][number] => typeof x === 'string')
        : [],
      multimodalBadges: Array.isArray(raw.multimodalBadges)
        ? raw.multimodalBadges.filter((x): x is ICloudDriverProfileData['multimodalBadges'][number] => typeof x === 'string')
        : [],
      dailyContractDate: String(raw.dailyContractDate ?? new Date().toISOString().slice(0, 10)),
      dailyCompletedModules: Array.isArray(raw.dailyCompletedModules)
        ? raw.dailyCompletedModules.filter(
            (x): x is ICloudDriverProfileData['dailyCompletedModules'][number] =>
              x === 'metro' || x === 'trams' || x === 'buses',
          )
        : [],
      dailyBonusClaimed: Boolean(raw.dailyBonusClaimed),
      multimodalStreakDays: Number(raw.multimodalStreakDays ?? 0),
      saveVersion: String(raw.saveVersion ?? 'wtp-hub-v2.0'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Atomically writes both `/users/{uid}` and PII-free `/leaderboard/{uid}` in a single
 * Firestore WriteBatch so cross-document XP consistency rules always pass cleanly.
 */
export async function syncDriverProfileAndLeaderboard(
  uid: string,
  profile: IHubSaveProfile,
): Promise<void> {
  if (!db || !isValidFirestoreId(uid)) return;
  const userPath = `users/${uid}`;
  const leaderboardPath = `leaderboard/${uid}`;

  const userRef = doc(db, 'users', uid);
  const leaderboardRef = doc(db, 'leaderboard', uid);

  let userExists = false;
  let leaderboardExists = false;
  try {
    const [userSnap, boardSnap] = await Promise.all([getDoc(userRef), getDoc(leaderboardRef)]);
    userExists = userSnap.exists();
    leaderboardExists = boardSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const driverPayload = buildCloudDriverProfilePayload(uid, profile);
  const leaderboardPayload = buildCloudLeaderboardPayload(uid, profile);

  try {
    const batch = writeBatch(db);
    if (userExists) {
      const { ownerId: _ignoredOwner, ...mutableUserFields } = driverPayload;
      batch.update(userRef, {
        ...mutableUserFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(userRef, {
        ...driverPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (leaderboardExists) {
      const { ownerId: _ignoredBoardOwner, ...mutableBoardFields } = leaderboardPayload;
      batch.update(leaderboardRef, {
        ...mutableBoardFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(leaderboardRef, {
        ...leaderboardPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      userExists ? OperationType.UPDATE : OperationType.CREATE,
      `${userPath} + ${leaderboardPath}`,
    );
  }
}

export async function recordCloudShiftRun(
  uid: string,
  input: IShiftRunInput,
): Promise<void> {
  if (!db || !isValidFirestoreId(uid)) return;
  const runId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `users/${uid}/runs/${runId}`;
  const payload = buildCloudShiftRunPayload(uid, input);
  try {
    await setDoc(doc(db, 'users', uid, 'runs', runId), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchWtpCloudLeaderboard(
  maxEntries = 15,
): Promise<readonly ICloudLeaderboardRow[]> {
  if (!db) return [];
  const safeLimit = Math.min(25, Math.max(1, Math.round(maxEntries)));
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      orderBy('totalXp', 'desc'),
      limit(safeLimit),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      return {
        ownerId: String(data.ownerId ?? docSnap.id),
        driverName: String(data.driverName ?? 'Kierowca WTP'),
        totalXp: Number(data.totalXp ?? 0),
        globalRankId: String(data.globalRankId ?? 'trainee'),
        isMasterDispatcherUnlocked: Boolean(data.isMasterDispatcherUnlocked),
        licensesCount: Number(data.licensesCount ?? 0),
        totalDistanceKm: Number(data.totalDistanceKm ?? 0),
        completedCourses: Number(data.completedCourses ?? 0),
        updatedAtMs: extractTimestampMs(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
