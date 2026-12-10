import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';
import {
  resolveFirebaseClientConfig,
  type FirebaseConfigSource,
  type IFirebaseClientConfig,
} from './firebaseConfigResolver';

declare const __WTP_FIREBASE_ENV__: Partial<IFirebaseClientConfig> | undefined;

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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

const envOverrides: Partial<IFirebaseClientConfig> =
  typeof __WTP_FIREBASE_ENV__ !== 'undefined' && __WTP_FIREBASE_ENV__
    ? __WTP_FIREBASE_ENV__
    : {};

const resolved = resolveFirebaseClientConfig(envOverrides);

export const isFirebaseConfigured: boolean = resolved.isConfigured;
export const firebaseConfigSource: FirebaseConfigSource = resolved.source;

export const firebaseApp: FirebaseApp | null = resolved.isConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp(resolved.config)
  : null;

export const auth: Auth | null = firebaseApp ? getAuth(firebaseApp) : null;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const db: Firestore | null = firebaseApp
  ? resolved.config.firestoreDatabaseId
    ? getFirestore(firebaseApp, resolved.config.firestoreDatabaseId)
    : getFirestore(firebaseApp)
  : null;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested || !db) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration. Firestore client appears offline.');
    }
    // Expected permission-denied on default-deny /test/connection confirms live server reachability.
  }
}

if (typeof window !== 'undefined' && db) {
  void testFirestoreConnection();
}
