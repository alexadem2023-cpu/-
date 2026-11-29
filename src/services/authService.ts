import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  doc,
  DocumentData,
  getDoc,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from '../config/firebase';
import {Cafe, UserAccount} from '../types/models';
import {DEFAULT_CAFE_ID, isValidUsername, toInternalEmail} from '../utils/formatters';
import {buildAuditPayload, createAuditDocRef} from './auditService';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

export function mapUserDoc(uid: string, data: DocumentData): UserAccount {
  return {
    uid,
    cafeId: String(data.cafeId || DEFAULT_CAFE_ID),
    fullName: String(data.fullName || ''),
    username: String(data.username || ''),
    role: data.role === 'admin' ? 'admin' : 'worker',
    phone: String(data.phone || ''),
    monthlySalary: Number(data.monthlySalary || 0),
    shiftId: String(data.shiftId || ''),
    restDays: Array.isArray(data.restDays)
      ? Array.from(
          new Set(
            data.restDays
              .map((d) => Number(d))
              .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
          )
        ).sort((a, b) => a - b)
      : [],
    status: data.status === 'suspended' ? 'suspended' : 'active',
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapCafeDoc(data: DocumentData): Cafe {
  return {
    cafeId: String(data.cafeId || DEFAULT_CAFE_ID),
    name: String(data.name || ''),
    currency: 'TND',
    paymentMethod: 'cash_only',
    ownerUid: String(data.ownerUid || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function checkBootstrapStatus(): Promise<boolean> {
  const path = 'system/bootstrap';
  try {
    const snap = await getDoc(doc(db, 'system', 'bootstrap'));
    return snap.exists() && snap.data()?.initialized === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function bootstrapFirstAdmin(params: {
  cafeName: string;
  fullName: string;
  username: string;
  password: string;
  phone: string;
}): Promise<UserAccount> {
  const normalizedUsername = params.username.trim().toLowerCase();
  if (!isValidUsername(normalizedUsername)) {
    throw new Error('INVALID_USERNAME_FORMAT');
  }
  if (params.password.length < 6) {
    throw new Error('WEAK_PASSWORD');
  }

  const email = toInternalEmail(normalizedUsername);
  const credential = await createUserWithEmailAndPassword(auth, email, params.password);
  const uid = credential.user.uid;

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'system', 'bootstrap'), {
      initialized: true,
      cafeId: DEFAULT_CAFE_ID,
    });

    batch.set(doc(db, 'admins', uid), {
      uid,
      cafeId: DEFAULT_CAFE_ID,
      createdAt: now,
    });

    batch.set(doc(db, 'cafes', DEFAULT_CAFE_ID), {
      cafeId: DEFAULT_CAFE_ID,
      name: params.cafeName.trim().slice(0, 100),
      currency: 'TND',
      paymentMethod: 'cash_only',
      ownerUid: uid,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'cafeSettings', DEFAULT_CAFE_ID), {
      cafeId: DEFAULT_CAFE_ID,
      allowedNetworks: [],
      lateToleranceMinutes: 10,
      earlyLeaveToleranceMinutes: 10,
      mockModeEnabled: true,
      autoAttendanceDeductionEnabled: false,
      latePenaltyPerMinute: 0.05,
      absencePenaltyPerDay: 25,
      shiftClosingDiffThreshold: 5,
      updatedBy: uid,
      updatedAt: now,
    });

    const userPayload = {
      uid,
      cafeId: DEFAULT_CAFE_ID,
      fullName: params.fullName.trim().slice(0, 100),
      username: normalizedUsername,
      role: 'admin' as const,
      phone: params.phone.trim().slice(0, 24),
      monthlySalary: 0,
      shiftId: '',
      restDays: [] as number[],
      status: 'active' as const,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    };
    batch.set(doc(db, 'users', uid), userPayload);

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId: DEFAULT_CAFE_ID,
        action: 'BOOTSTRAP_ADMIN',
        targetUid: uid,
        targetUsername: normalizedUsername,
        performedByUid: uid,
        performedByUsername: normalizedUsername,
        details: `Initialized cafe "${params.cafeName.trim()}" and primary admin "${normalizedUsername}".`,
      })
    );

    await batch.commit();

    return {
      ...userPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    try {
      await deleteUser(credential.user);
    } catch {
      // Ignore cleanup error
    }
    handleFirestoreError(error, OperationType.WRITE, 'system/bootstrap');
  }
}

export async function signInWithUsername(username: string, password: string): Promise<UserAccount> {
  const normalizedUsername = username.trim().toLowerCase();
  if (!isValidUsername(normalizedUsername)) {
    throw new Error('INVALID_USERNAME_FORMAT');
  }

  const email = toInternalEmail(normalizedUsername);
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const uid = credential.user.uid;
  const userPath = `users/${uid}`;

  let snap;
  try {
    snap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    await signOut(auth);
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (!snap.exists()) {
    await signOut(auth);
    throw new Error('ACCOUNT_NOT_FOUND');
  }

  const account = mapUserDoc(uid, snap.data());
  if (account.status === 'suspended') {
    await signOut(auth);
    throw new Error('ACCOUNT_SUSPENDED');
  }

  return account;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function subscribeToUserAccount(
  uid: string,
  onData: (account: UserAccount | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapUserDoc(snap.id, snap.data()));
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function getCafeInfo(cafeId: string = DEFAULT_CAFE_ID): Promise<Cafe | null> {
  const path = `cafes/${cafeId}`;
  try {
    const snap = await getDoc(doc(db, 'cafes', cafeId));
    if (!snap.exists()) return null;
    return mapCafeDoc(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
