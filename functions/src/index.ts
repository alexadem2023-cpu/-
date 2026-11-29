import * as admin from 'firebase-admin';
import {HttpsError, onCall} from 'firebase-functions/v2/https';

admin.initializeApp();

const auth = admin.auth();
const db = admin.firestore();

async function assertAdmin(callerUid: string | undefined) {
  if (!callerUid) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  const userDoc = await db.collection('users').doc(callerUid).get();
  if (!userDoc.exists) {
    throw new HttpsError('permission-denied', 'Caller profile not found.');
  }
  const data = userDoc.data();
  if (data?.role !== 'admin' || data?.status !== 'active') {
    throw new HttpsError('permission-denied', 'Admin privileges required.');
  }
  return {
    uid: callerUid,
    username: String(data.username || 'admin'),
    cafeId: String(data.cafeId || 'cafe_main'),
  };
}

export const createWorkerAccount = onCall(async (request) => {
  const adminInfo = await assertAdmin(request.auth?.uid);
  const {fullName, username, password, phone, monthlySalary, shiftId, status, cafeId} =
    request.data as {
      fullName: string;
      username: string;
      password: string;
      phone?: string;
      monthlySalary?: number;
      shiftId?: string;
      status?: 'active' | 'suspended';
      cafeId?: string;
    };

  const normalizedUsername = String(username || '').trim().toLowerCase();
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(normalizedUsername)) {
    throw new HttpsError('invalid-argument', 'Invalid username format.');
  }
  if (!password || password.length < 6) {
    throw new HttpsError('invalid-argument', 'Password must be at least 6 characters.');
  }

  const internalEmail = `${normalizedUsername}@cafe.local`;
  const userRecord = await auth.createUser({
    email: internalEmail,
    password,
    displayName: String(fullName || '').trim(),
    disabled: status === 'suspended',
  });

  const now = admin.firestore.FieldValue.serverTimestamp();
  const targetCafeId = String(cafeId || adminInfo.cafeId);
  const batch = db.batch();

  batch.set(db.collection('users').doc(userRecord.uid), {
    uid: userRecord.uid,
    cafeId: targetCafeId,
    fullName: String(fullName || '').trim(),
    username: normalizedUsername,
    role: 'worker',
    phone: String(phone || '').trim(),
    monthlySalary: Number(monthlySalary || 0),
    shiftId: String(shiftId || ''),
    status: status === 'suspended' ? 'suspended' : 'active',
    createdBy: adminInfo.uid,
    createdAt: now,
    updatedAt: now,
  });

  const auditRef = db.collection('auditLog').doc();
  batch.set(auditRef, {
    id: auditRef.id,
    cafeId: targetCafeId,
    action: 'CREATE_ACCOUNT',
    targetUid: userRecord.uid,
    targetUsername: normalizedUsername,
    performedByUid: adminInfo.uid,
    performedByUsername: adminInfo.username,
    details: `Created worker "${fullName}" (@${normalizedUsername}) via Cloud Function.`,
    createdAt: now,
  });

  await batch.commit();
  return {uid: userRecord.uid};
});

export const updateWorkerPassword = onCall(async (request) => {
  const adminInfo = await assertAdmin(request.auth?.uid);
  const {uid, newPassword} = request.data as {uid: string; newPassword: string};

  if (!uid || !newPassword || newPassword.length < 6) {
    throw new HttpsError('invalid-argument', 'Valid uid and password (min 6 chars) required.');
  }

  const targetDoc = await db.collection('users').doc(uid).get();
  if (!targetDoc.exists || targetDoc.data()?.role !== 'worker') {
    throw new HttpsError('not-found', 'Worker account not found.');
  }

  await auth.updateUser(uid, {password: newPassword});

  const auditRef = db.collection('auditLog').doc();
  await auditRef.set({
    id: auditRef.id,
    cafeId: adminInfo.cafeId,
    action: 'RESET_PASSWORD',
    targetUid: uid,
    targetUsername: String(targetDoc.data()?.username || ''),
    performedByUid: adminInfo.uid,
    performedByUsername: adminInfo.username,
    details: `Reset password for @${targetDoc.data()?.username} via Cloud Function.`,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return {success: true};
});

export const deleteWorkerAccount = onCall(async (request) => {
  const adminInfo = await assertAdmin(request.auth?.uid);
  const {uid} = request.data as {uid: string};

  if (!uid || uid === adminInfo.uid) {
    throw new HttpsError('invalid-argument', 'Invalid target worker UID.');
  }

  const targetDoc = await db.collection('users').doc(uid).get();
  if (!targetDoc.exists || targetDoc.data()?.role !== 'worker') {
    throw new HttpsError('not-found', 'Worker account not found.');
  }

  try {
    await auth.deleteUser(uid);
  } catch (error) {
    const code = (error as {code?: string})?.code;
    if (code !== 'auth/user-not-found') {
      throw error;
    }
  }

  const batch = db.batch();
  batch.delete(db.collection('users').doc(uid));

  const auditRef = db.collection('auditLog').doc();
  batch.set(auditRef, {
    id: auditRef.id,
    cafeId: adminInfo.cafeId,
    action: 'DELETE_ACCOUNT',
    targetUid: uid,
    targetUsername: String(targetDoc.data()?.username || ''),
    performedByUid: adminInfo.uid,
    performedByUsername: adminInfo.username,
    details: `Deleted worker account @${targetDoc.data()?.username} via Cloud Function.`,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  await batch.commit();
  return {success: true};
});
