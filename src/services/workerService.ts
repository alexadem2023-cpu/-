import {createUserWithEmailAndPassword, deleteUser} from 'firebase/auth';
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
import {isValidUsername, requireCafeId, toInternalEmail} from '../utils/formatters';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {getCafeInfo, mapUserDoc} from './authService';

const USE_CLOUD_FUNCTIONS = import.meta.env.VITE_USE_CLOUD_FUNCTIONS === 'true';

export function subscribeToWorkers(
  cafeId: string,
  onData: (workers: UserAccount[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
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
  input: CreateWorkerInput,
  cafeCode?: string
): Promise<string> {
  const cafeId = requireCafeId(adminUser.cafeId);
  const normalizedUsername = input.username.trim().toLowerCase();
  if (!isValidUsername(normalizedUsername)) {
    throw new Error('INVALID_USERNAME_FORMAT');
  }
  if (input.password.length < 8) {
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
      cafeId,
    });
    return result.data.uid;
  }

  let effectiveCafeCode = cafeCode;
  if (effectiveCafeCode === undefined) {
    const cafeInfo = await getCafeInfo(cafeId);
    effectiveCafeCode = cafeInfo && !cafeInfo.isLegacyEmail ? cafeInfo.cafeCode : undefined;
  }

  const email = toInternalEmail(normalizedUsername, effectiveCafeCode);
  return withSecondaryAuth(async (secondaryAuth) => {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, input.password);
    const newUid = cred.user.uid;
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
        cafeId,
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
          cafeId,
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
      try {
        await deleteUser(cred.user);
      } catch {
        // Ignore cleanup failure
      }
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  });
}

export async function updateWorkerAccount(
  adminUser: UserAccount,
  worker: UserAccount,
  input: UpdateWorkerInput
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (worker.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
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
        cafeId,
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
  const cafeId = requireCafeId(adminUser.cafeId);
  if (worker.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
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
        cafeId,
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
  const cafeId = requireCafeId(adminUser.cafeId);
  if (worker.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  if (newPassword.length < 8) {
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
        cafeId,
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
          cafeId,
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
  const cafeId = requireCafeId(adminUser.cafeId);
  if (worker.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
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
        cafeId,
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
