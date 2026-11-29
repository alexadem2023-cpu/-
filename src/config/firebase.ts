import {deleteApp, FirebaseApp, initializeApp} from 'firebase/app';
import {
  Auth,
  getAuth,
  inMemoryPersistence,
  setPersistence,
  signOut,
} from 'firebase/auth';
import {
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  onSnapshotsInSync,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import {getFunctions} from 'firebase/functions';
import {FirebaseStorage, getStorage} from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const functions = getFunctions(app);

// --- Offline Pending Write & Sync State Tracker ---
let activePendingWrites = 0;
const syncListeners = new Set<(hasPending: boolean) => void>();

function notifySyncListeners(): void {
  const hasPending = activePendingWrites > 0;
  for (const cb of syncListeners) {
    cb(hasPending);
  }
}

export function registerPendingWrite(): () => void {
  activePendingWrites += 1;
  notifySyncListeners();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activePendingWrites = Math.max(0, activePendingWrites - 1);
    notifySyncListeners();
  };
}

export function subscribePendingWrites(
  listener: (hasPending: boolean) => void
): () => void {
  syncListeners.add(listener);
  listener(activePendingWrites > 0);
  const unsubSync = onSnapshotsInSync(db, () => {
    listener(activePendingWrites > 0);
  });
  return () => {
    syncListeners.delete(listener);
    unsubSync();
  };
}

let storageInstance: FirebaseStorage | null = null;
try {
  if ((firebaseConfig as {storageBucket?: string}).storageBucket) {
    storageInstance = getStorage(app);
  }
} catch {
  storageInstance = null;
}
export const storage = storageInstance;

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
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

export async function testConnection(): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore operating in offline cache mode.');
    }
  }
}

void testConnection();

/**
 * Runs an Auth creation callback using an isolated secondary FirebaseApp instance
 * with in-memory persistence so the currently signed-in admin is never signed out.
 */
export async function withSecondaryAuth<T>(fn: (secondaryAuth: Auth) => Promise<T>): Promise<T> {
  const secondaryName = `worker-creator-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const secondaryApp: FirebaseApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);
  try {
    await setPersistence(secondaryAuth, inMemoryPersistence);
    return await fn(secondaryAuth);
  } finally {
    try {
      await signOut(secondaryAuth);
    } catch {
      // Ignore cleanup sign-out error
    }
    try {
      await deleteApp(secondaryApp);
    } catch {
      // Ignore cleanup deleteApp error
    }
  }
}
