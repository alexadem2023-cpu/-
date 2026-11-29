import {createUserWithEmailAndPassword} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import {httpsCallable} from 'firebase/functions';
import {
  db,
  functions,
  handleFirestoreError,
  OperationType,
  withSecondaryAuth,
} from '../config/firebase';
import {
  AccountStatus,
  CreateWorkerInput,
  UpdateWorkerInput,
  UserAccount,
} from '../types/models';
import {DEFAULT_CAFE_ID, isValidUsername, toInternalEmail} from '../utils/formatters';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {mapUserDoc} from './authService';

const USE_CLOUD_FUNCTIONS = import.meta.env.VITE_USE_CLOUD_FUNCTIONS === 'true';

export function subscribeToWorkers(
  cafeId: string,
  onData: (workers: UserAccount[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'users';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapUserDoc(d.id, d.data()))
        .filter((u) => u.role === 'worker')
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

/**
 * Creates a worker account without signing out the currently logged-in Admin.
 * Uses Cloud Function when enabled, otherwise creates the Auth user via an isolated
 * secondary FirebaseApp instance and writes the profile + audit log under the Admin session.
 */
export async function createWorkerAccount(
  adminUser: UserAccount,
  input: CreateWorkerInput
): Promise<string> {
  const normalizedUsername = input.username.trim().toLowerCase();
  if (!isValidUsername(normalizedUsername)) {
    throw new Error('INVALID_USERNAME_FORMAT');
  }
  if (input.password.length < 6) {
    throw new Error('WEAK_PASSWORD');
  }

  if (USE_CLOUD_FUNCTIONS) {
    const fn = httpsCallable<
      CreateWorkerInput & {cafeId: string},
      {uid: string}
    >(functions, 'createWorkerAccount');
    const result = await fn({
      ...input,
      username: normalizedUsername,
      cafeId: adminUser.cafeId || DEFAULT_CAFE_ID,
    });
    return result.data.uid;
  }

  const email = toInternalEmail(normalizedUsername);
  const newUid = await withSecondaryAuth(async (secondaryAuth) => {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, input.password);
    return cred.user.uid;
  });

  const userPath = `users/${newUid}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const sanitizedRestDays = Array.from(
      new Set(
        (input.restDays || [])
          .map((d) => Number(d))
          .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      )
    ).sort((a, b) => a - b);

    batch.set(doc(db, 'users', newUid), {
      uid: newUid,
      cafeId: adminUser.cafeId || DEFAULT_CAFE_ID,
      fullName: input.fullName.trim().slice(0, 100),
      username: normalizedUsername,
      role: 'worker',
      phone: input.phone.trim().slice(0, 24),
      monthlySalary: Number(Math.max(0, input.monthlySalary).toFixed(3)),
      shiftId: input.shiftId.trim(),
      restDays: sanitizedRestDays,
      status: input.status,
      createdBy: adminUser.uid,
      createdAt: now,
      updatedAt: now,
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId: adminUser.cafeId || DEFAULT_CAFE_ID,
        action: 'CREATE_ACCOUNT',
        targetUid: newUid,
        targetUsername: normalizedUsername,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Created worker "${input.fullName.trim()}" (@${normalizedUsername}), salary ${Number(input.monthlySalary).toFixed(3)} TND.`,
      })
    );

    await batch.commit();
    return newUid;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }
}

export async function updateWorkerAccount(
  adminUser: UserAccount,
  worker: UserAccount,
  input: UpdateWorkerInput
): Promise<void> {
  const userPath = `users/${worker.uid}`;
  try {
    const batch = writeBatch(db);
    const sanitizedRestDays = Array.from(
      new Set(
        (input.restDays || [])
          .map((d) => Number(d))
          .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      )
    ).sort((a, b) => a - b);

    batch.update(doc(db, 'users', worker.uid), {
      fullName: input.fullName.trim().slice(0, 100),
      phone: input.phone.trim().slice(0, 24),
      monthlySalary: Number(Math.max(0, input.monthlySalary).toFixed(3)),
      shiftId: input.shiftId.trim(),
      restDays: sanitizedRestDays,
      status: input.status,
      updatedAt: serverTimestamp(),
    });

    const action =
      worker.status !== input.status
        ? input.status === 'suspended'
          ? 'SUSPEND_ACCOUNT'
          : 'ACTIVATE_ACCOUNT'
        : 'UPDATE_ACCOUNT';

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId: adminUser.cafeId || DEFAULT_CAFE_ID,
        action,
        targetUid: worker.uid,
        targetUsername: worker.username,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Updated worker "${input.fullName.trim()}" (@${worker.username}), status=${input.status}, salary=${Number(input.monthlySalary).toFixed(3)} TND.`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function toggleWorkerStatus(
  adminUser: UserAccount,
  worker: UserAccount,
  nextStatus: AccountStatus
): Promise<void> {
  const userPath = `users/${worker.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', worker.uid), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId: adminUser.cafeId || DEFAULT_CAFE_ID,
        action: nextStatus === 'suspended' ? 'SUSPEND_ACCOUNT' : 'ACTIVATE_ACCOUNT',
        targetUid: worker.uid,
        targetUsername: worker.username,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Changed account status for @${worker.username} to ${nextStatus}.`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function resetWorkerPassword(
  adminUser: UserAccount,
  worker: UserAccount,
  newPassword: string
): Promise<void> {
  if (newPassword.length < 6) {
    throw new Error('WEAK_PASSWORD');
  }

  try {
    const fn = httpsCallable<{uid: string; newPassword: string}, {success: boolean}>(
      functions,
      'updateWorkerPassword'
    );
    await fn({uid: worker.uid, newPassword});

    const auditRef = createAuditDocRef();
    const batch = writeBatch(db);
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId: adminUser.cafeId || DEFAULT_CAFE_ID,
        action: 'RESET_PASSWORD',
        targetUid: worker.uid,
        targetUsername: worker.username,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Reset password for @${worker.username}.`,
      })
    );
    await batch.commit();
  } catch (err) {
    // Log attempt if audit write allowed, then surface friendly Cloud Function notice
    try {
      const auditRef = createAuditDocRef();
      const batch = writeBatch(db);
      batch.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId: adminUser.cafeId || DEFAULT_CAFE_ID,
          action: 'RESET_PASSWORD',
          targetUid: worker.uid,
          targetUsername: worker.username,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Password reset requested for @${worker.username} (awaiting Cloud Function deployment).`,
        })
      );
      await batch.commit();
    } catch {
      // Ignore secondary audit error
    }
    throw new Error('CLOUD_FUNCTION_REQUIRED', {cause: err});
  }
}

export async function deleteWorkerAccount(
  adminUser: UserAccount,
  worker: UserAccount
): Promise<void> {
  if (USE_CLOUD_FUNCTIONS) {
    const fn = httpsCallable<{uid: string}, {success: boolean}>(
      functions,
      'deleteWorkerAccount'
    );
    await fn({uid: worker.uid});
    return;
  }

  const userPath = `users/${worker.uid}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', worker.uid));

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId: adminUser.cafeId || DEFAULT_CAFE_ID,
        action: 'DELETE_ACCOUNT',
        targetUid: worker.uid,
        targetUsername: worker.username,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Deleted worker account "${worker.fullName}" (@${worker.username}).`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, userPath);
  }
}
