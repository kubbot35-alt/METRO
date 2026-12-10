import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import type { IHubSaveProfile } from '../storage/hubSaveTypes';
import { auth, firebaseConfigSource, googleProvider } from './firebaseClient';
import type { FirebaseConfigSource } from './firebaseConfigResolver';
import {
  loadCloudDriverProfile,
  syncDriverProfileAndLeaderboard,
} from './wtpCloudSyncService';
import {
  computeProfileSyncFingerprint,
  type ICloudDriverProfileData,
} from './wtpFirestorePayloads';

export type CloudSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface IFirebaseAuthContextValue {
  readonly user: User | null;
  readonly isAuthReady: boolean;
  readonly isSigningIn: boolean;
  readonly authError: string | null;
  readonly configSource: FirebaseConfigSource;
  readonly syncStatus: CloudSyncStatus;
  readonly lastSyncedAtIso: string | null;
  readonly signInWithGoogle: () => Promise<void>;
  readonly signOutUser: () => Promise<void>;
  readonly pullCloudProfile: () => Promise<ICloudDriverProfileData | null>;
  readonly syncProfileNow: (profile: IHubSaveProfile) => Promise<void>;
  readonly scheduleProfileSync: (profile: IHubSaveProfile) => void;
}

const FirebaseAuthContext = createContext<IFirebaseAuthContextValue | null>(null);

const SYNC_DEBOUNCE_MS = 2500;

export function FirebaseProvider({ children }: { readonly children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('idle');
  const [lastSyncedAtIso, setLastSyncedAtIso] = useState<string | null>(null);

  const lastSyncedFingerprintRef = useRef<string | null>(null);
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!auth) {
      setIsAuthReady(true);
      return undefined;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setIsAuthReady(true);
      if (!nextUser) {
        lastSyncedFingerprintRef.current = null;
        setSyncStatus('idle');
      }
    });
    return () => {
      unsub();
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<void> => {
    if (!auth) {
      setAuthError('Firebase secrets are not configured in environment variables.');
      return;
    }
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(null);
      } else {
        setAuthError(error instanceof Error ? error.message : 'Sign-in failed');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async (): Promise<void> => {
    if (!auth) return;
    setAuthError(null);
    try {
      await signOut(auth);
      lastSyncedFingerprintRef.current = null;
      setSyncStatus('idle');
      setLastSyncedAtIso(null);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Sign-out failed');
    }
  }, []);

  const pullCloudProfile = useCallback(async (): Promise<ICloudDriverProfileData | null> => {
    if (!auth?.currentUser) return null;
    try {
      return await loadCloudDriverProfile(auth.currentUser.uid);
    } catch {
      return null;
    }
  }, []);

  const syncProfileNow = useCallback(async (profile: IHubSaveProfile): Promise<void> => {
    const activeUser = auth?.currentUser;
    if (!activeUser) return;
    const fingerprint = computeProfileSyncFingerprint(profile);
    setSyncStatus('syncing');
    try {
      await syncDriverProfileAndLeaderboard(activeUser.uid, profile);
      lastSyncedFingerprintRef.current = fingerprint;
      setSyncStatus('synced');
      setLastSyncedAtIso(new Date().toISOString());
    } catch {
      setSyncStatus('error');
    }
  }, []);

  const scheduleProfileSync = useCallback(
    (profile: IHubSaveProfile): void => {
      const activeUser = auth?.currentUser;
      if (!activeUser) return;
      const fingerprint = computeProfileSyncFingerprint(profile);
      if (fingerprint === lastSyncedFingerprintRef.current) return;

      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        void syncProfileNow(profile);
      }, SYNC_DEBOUNCE_MS);
    },
    [syncProfileNow],
  );

  const value = useMemo<IFirebaseAuthContextValue>(
    () => ({
      user,
      isAuthReady,
      isSigningIn,
      authError,
      configSource: firebaseConfigSource,
      syncStatus,
      lastSyncedAtIso,
      signInWithGoogle,
      signOutUser,
      pullCloudProfile,
      syncProfileNow,
      scheduleProfileSync,
    }),
    [
      authError,
      isAuthReady,
      isSigningIn,
      lastSyncedAtIso,
      pullCloudProfile,
      scheduleProfileSync,
      signInWithGoogle,
      signOutUser,
      syncProfileNow,
      syncStatus,
      user,
    ],
  );

  return <FirebaseAuthContext.Provider value={value}>{children}</FirebaseAuthContext.Provider>;
}

export function useFirebaseAuth(): IFirebaseAuthContextValue {
  const ctx = useContext(FirebaseAuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used inside FirebaseProvider');
  }
  return ctx;
}
