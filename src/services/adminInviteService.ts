import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {AccountStatus, AdminInvite, UserAccount} from '../types/models';
import {isValidEmail, requireCafeId} from '../utils/formatters';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {mapUserDoc} from './authService';

export const INVITE_TTL_DAYS = 6;

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

export function subscribeToAdmins(
  cafeId: string,
  onData: (admins: UserAccount[]) => void,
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
        .filter((u) => u.role === 'admin')
        .sort((a, b) => (a.createdAt?.getTime() || 0) - (b.createdAt?.getTime() || 0));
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

export function subscribeToAdminInvites(
  onData: (invites: AdminInvite[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const path = 'adminInvites';
  return onSnapshot(
    collection(db, path),
    (snapshot) => {
      const list: AdminInvite[] = snapshot.docs
        .map((d) => {
          const data = d.data();
          return {
            email: String(data.email || d.id).toLowerCase(),
            invitedBy: String(data.invitedBy || ''),
            createdAt: toDate(data.createdAt),
            expiresAt: toDate(data.expiresAt),
            status: 'pending' as const,
          };
        })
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

export async function createAdminInvite(
  primaryAdmin: UserAccount,
  rawEmail: string
): Promise<void> {
  const cafeId = requireCafeId(primaryAdmin.cafeId);
  const normalizedEmail = rawEmail.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    throw new Error('INVALID_INVITE_EMAIL');
  }

  const path = `adminInvites/${normalizedEmail}`;
  const expiresAt = Timestamp.fromDate(
    new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000)
  );

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'adminInvites', normalizedEmail), {
      email: normalizedEmail,
      invitedBy: primaryAdmin.uid,
      createdAt: serverTimestamp(),
      expiresAt,
      status: 'pending',
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'CREATE_ADMIN_INVITE',
        targetUid: normalizedEmail,
        targetUsername: normalizedEmail,
        performedByUid: primaryAdmin.uid,
        performedByUsername: primaryAdmin.username,
        details: `Invited secondary admin via Google Sign-In (expires in ${INVITE_TTL_DAYS} days).`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelAdminInvite(
  primaryAdmin: UserAccount,
  email: string
): Promise<void> {
  const cafeId = requireCafeId(primaryAdmin.cafeId);
  const normalizedEmail = email.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    throw new Error('INVALID_INVITE_EMAIL');
  }

  const path = `adminInvites/${normalizedEmail}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'adminInvites', normalizedEmail));

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'CANCEL_ADMIN_INVITE',
        targetUid: normalizedEmail,
        targetUsername: normalizedEmail,
        performedByUid: primaryAdmin.uid,
        performedByUsername: primaryAdmin.username,
        details: 'Cancelled pending Google admin invite.',
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleAdminStatus(
  primaryAdmin: UserAccount,
  targetAdmin: UserAccount,
  nextStatus: AccountStatus
): Promise<void> {
  const cafeId = requireCafeId(primaryAdmin.cafeId);
  if (targetAdmin.cafeId !== cafeId || targetAdmin.role !== 'admin') {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  if (targetAdmin.uid === primaryAdmin.uid) {
    throw new Error('CANNOT_MODIFY_SELF');
  }

  const userPath = `users/${targetAdmin.uid}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', targetAdmin.uid), {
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
        targetUid: targetAdmin.uid,
        targetUsername: targetAdmin.username,
        performedByUid: primaryAdmin.uid,
        performedByUsername: primaryAdmin.username,
        details: `Changed secondary admin status for @${targetAdmin.username} to ${nextStatus}.`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}
