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
  const cafeId = String(data?.cafeId || '').trim();
  if (data?.role !== 'admin' || data?.status !== 'active' || !cafeId) {
    throw new HttpsError('permission-denied', 'Admin privileges required.');
  }

  const cafeDoc = await db.collection('cafes').doc(cafeId).get();
  if (!cafeDoc.exists || cafeDoc.data()?.status === 'suspended') {
    throw new HttpsError('permission-denied', 'Cafe is inactive or suspended.');
  }

  const cafeData = cafeDoc.data() || {};
  const isLegacyEmail =
    typeof cafeData.isLegacyEmail === 'boolean'
      ? cafeData.isLegacyEmail
      : cafeId === 'cafe_main';
  const cafeCode = String(cafeData.cafeCode || (cafeId === 'cafe_main' ? 'cafe-main' : cafeId))
    .trim()
    .toLowerCase();

  return {
    uid: callerUid,
    username: String(data.username || 'admin'),
    cafeId,
    cafeCode,
    isLegacyEmail,
  };
}

export const createWorkerAccount = onCall(async (request) => {
  const adminInfo = await assertAdmin(request.auth?.uid);
  const {fullName, username, password, phone, monthlySalary, shiftId, restDays, status, cafeId} =
    request.data as {
      fullName: string;
      username: string;
      password: string;
      phone?: string;
      monthlySalary?: number;
      shiftId?: string;
      restDays?: number[];
      status?: 'active' | 'suspended';
      cafeId?: string;
    };

  if (cafeId && String(cafeId).trim() !== adminInfo.cafeId) {
    throw new HttpsError('permission-denied', 'Cross-tenant worker creation is forbidden.');
  }

  const cleanFullName = String(fullName || '').trim().slice(0, 100);
  if (cleanFullName.length < 2) {
    throw new HttpsError('invalid-argument', 'Full name must be at least 2 characters.');
  }

  const normalizedUsername = String(username || '').trim().toLowerCase();
  if (!/^[a-zA-Z0-9._-]{3,40}$/.test(normalizedUsername)) {
    throw new HttpsError('invalid-argument', 'Invalid username format.');
  }
  if (!password || password.length < 8) {
    throw new HttpsError('invalid-argument', 'Password must be at least 8 characters.');
  }

  const cleanShiftId = String(shiftId || '').trim();
  if (cleanShiftId) {
    const shiftDoc = await db.collection('shifts').doc(cleanShiftId).get();
    if (!shiftDoc.exists || String(shiftDoc.data()?.cafeId || '') !== adminInfo.cafeId) {
      throw new HttpsError('permission-denied', 'Shift does not belong to this cafe.');
    }
  }

  const internalEmail =
    adminInfo.isLegacyEmail ||
    !adminInfo.cafeCode ||
    adminInfo.cafeCode === 'cafe-main' ||
    adminInfo.cafeCode === 'cafe_main'
      ? `${normalizedUsername}@cafe.local`
      : `${normalizedUsername}@${adminInfo.cafeCode}.cafe.local`;

  let userRecord: admin.auth.UserRecord;
  try {
    userRecord = await auth.createUser({
      email: internalEmail,
      password,
      displayName: cleanFullName,
      disabled: status === 'suspended',
    });
  } catch (error) {
    const code = (error as {code?: string})?.code;
    if (code === 'auth/email-already-exists' || code === 'auth/email-already-in-use') {
      throw new HttpsError(
        'already-exists',
        `Username "@${normalizedUsername}" is already in use.`
      );
    }
    throw error;
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  const targetCafeId = adminInfo.cafeId;
  const sanitizedRestDays = Array.isArray(restDays)
    ? Array.from(
        new Set(
          restDays
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        )
      ).sort((a, b) => a - b)
    : [];

  const batch = db.batch();

  batch.set(db.collection('users').doc(userRecord.uid), {
    uid: userRecord.uid,
    cafeId: targetCafeId,
    fullName: cleanFullName,
    username: normalizedUsername,
    role: 'worker',
    phone: String(phone || '').trim().slice(0, 24),
    monthlySalary: Number(Math.max(0, Number(monthlySalary || 0)).toFixed(3)),
    shiftId: cleanShiftId,
    restDays: sanitizedRestDays,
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
    details: `Created worker "${cleanFullName}" (@${normalizedUsername}) via Cloud Function.`,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    try {
      await auth.deleteUser(userRecord.uid);
    } catch {
      // Ignore Auth cleanup error if user deletion also fails
    }
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError(
      'internal',
      'Failed to save worker profile after creating Auth account.'
    );
  }
  return {uid: userRecord.uid};
});

export const updateWorkerPassword = onCall(async (request) => {
  const adminInfo = await assertAdmin(request.auth?.uid);
  const {uid, newPassword} = request.data as {uid: string; newPassword: string};

  if (!uid || !newPassword || newPassword.length < 8) {
    throw new HttpsError('invalid-argument', 'Valid uid and password (min 8 chars) required.');
  }

  const targetDoc = await db.collection('users').doc(uid).get();
  if (!targetDoc.exists || targetDoc.data()?.role !== 'worker') {
    throw new HttpsError('not-found', 'Worker account not found.');
  }
  if (String(targetDoc.data()?.cafeId || '') !== adminInfo.cafeId) {
    throw new HttpsError('permission-denied', 'Worker belongs to another cafe.');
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
  if (String(targetDoc.data()?.cafeId || '') !== adminInfo.cafeId) {
    throw new HttpsError('permission-denied', 'Worker belongs to another cafe.');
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
