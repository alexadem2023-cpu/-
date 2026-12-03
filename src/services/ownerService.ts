import {createUserWithEmailAndPassword, deleteUser} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  withSecondaryAuth,
} from '../config/firebase';
import {Cafe, CafeStatus, UserAccount} from '../types/models';
import {
  isValidCafeCode,
  isValidUsername,
  toInternalEmail,
} from '../utils/formatters';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {mapCafeDoc, mapUserDoc} from './authService';

export interface OwnerCafeItem {
  cafe: Cafe;
  admin: UserAccount | null;
}

export async function fetchCafesForOwner(): Promise<OwnerCafeItem[]> {
  try {
    const [cafesSnap, adminsSnap] = await Promise.all([
      getDocs(collection(db, 'cafes')),
      getDocs(query(collection(db, 'users'), where('role', '==', 'admin'))),
    ]);

    const adminByUid = new Map<string, UserAccount>();
    const adminByCafeId = new Map<string, UserAccount>();

    for (const d of adminsSnap.docs) {
      const acc = mapUserDoc(d.id, d.data());
      adminByUid.set(acc.uid, acc);
      if (acc.cafeId && !adminByCafeId.has(acc.cafeId)) {
        adminByCafeId.set(acc.cafeId, acc);
      }
    }

    return cafesSnap.docs
      .map((d) => {
        const cafe = mapCafeDoc(d.data());
        const admin = adminByUid.get(cafe.ownerUid) || adminByCafeId.get(cafe.cafeId) || null;
        return {cafe, admin};
      })
      .sort((a, b) => {
        const tA = a.cafe.createdAt?.getTime() || 0;
        const tB = b.cafe.createdAt?.getTime() || 0;
        return tB - tA;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cafes');
  }
}

export interface CreateCafeWithAdminInput {
  cafeName: string;
  cafeCode: string;
  adminFullName: string;
  adminUsername: string;
  adminPassword: string;
  adminPhone: string;
  ownerUid: string;
  ownerLabel: string;
}

export async function createCafeWithAdmin(
  input: CreateCafeWithAdminInput
): Promise<OwnerCafeItem> {
  const cafeName = input.cafeName.trim().slice(0, 100);
  const cafeCode = input.cafeCode.trim().toLowerCase();
  const adminFullName = input.adminFullName.trim().slice(0, 100);
  const adminUsername = input.adminUsername.trim().toLowerCase();
  const adminPhone = input.adminPhone.trim().slice(0, 24);

  if (!cafeName) {
    throw new Error('INVALID_CAFE_NAME');
  }
  if (!isValidCafeCode(cafeCode)) {
    throw new Error('INVALID_CAFE_CODE');
  }
  if (cafeCode === 'cafe-main' || cafeCode === 'legacy') {
    throw new Error('RESERVED_CAFE_CODE');
  }
  if (adminFullName.length < 2) {
    throw new Error('INVALID_FULL_NAME');
  }
  if (!isValidUsername(adminUsername)) {
    throw new Error('INVALID_USERNAME_FORMAT');
  }
  if (input.adminPassword.length < 8) {
    throw new Error('WEAK_PASSWORD');
  }

  const existingCodeSnap = await getDoc(doc(db, 'cafeCodes', cafeCode));
  if (existingCodeSnap.exists()) {
    throw new Error('CAFE_CODE_IN_USE');
  }

  const baseCafeId = `cafe_${cafeCode.replace(/-/g, '_')}`.slice(0, 52);
  let cafeId = baseCafeId;
  const existingCafeSnap = await getDoc(doc(db, 'cafes', cafeId));
  if (existingCafeSnap.exists()) {
    cafeId = `${baseCafeId}_${Math.random().toString(36).slice(2, 7)}`.slice(0, 64);
  }

  const email = toInternalEmail(adminUsername, cafeCode);

  return withSecondaryAuth(async (secondaryAuth) => {
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      email,
      input.adminPassword
    );
    const newAdminUid = credential.user.uid;

    try {
      const batch = writeBatch(db);
      const now = serverTimestamp();

      batch.set(doc(db, 'cafes', cafeId), {
        cafeId,
        cafeCode,
        name: cafeName,
        currency: 'TND',
        paymentMethod: 'cash_only',
        status: 'active',
        isLegacyEmail: false,
        ownerUid: newAdminUid,
        createdAt: now,
        updatedAt: now,
      });

      batch.set(doc(db, 'cafeCodes', cafeCode), {
        cafeCode,
        cafeId,
        status: 'active',
        isLegacyEmail: false,
        updatedAt: now,
      });

      batch.set(doc(db, 'admins', newAdminUid), {
        uid: newAdminUid,
        cafeId,
        createdAt: now,
      });

      batch.set(doc(db, 'users', newAdminUid), {
        uid: newAdminUid,
        cafeId,
        fullName: adminFullName,
        username: adminUsername,
        role: 'admin',
        phone: adminPhone,
        monthlySalary: 0,
        shiftId: '',
        restDays: [],
        status: 'active',
        createdBy: input.ownerUid,
        createdAt: now,
        updatedAt: now,
      });

      // Initial settings for any new cafe ALWAYS start with mockModeEnabled: false
      batch.set(doc(db, 'cafeSettings', cafeId), {
        cafeId,
        allowedNetworks: [],
        lateToleranceMinutes: 10,
        earlyLeaveToleranceMinutes: 10,
        mockModeEnabled: false,
        autoAttendanceDeductionEnabled: false,
        latePenaltyPerMinute: 0.05,
        absencePenaltyPerDay: 25,
        shiftClosingDiffThreshold: 5,
        updatedBy: input.ownerUid,
        updatedAt: now,
      });

      const auditRef = createAuditDocRef();
      batch.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'CREATE_CAFE',
          targetUid: newAdminUid,
          targetUsername: adminUsername,
          performedByUid: input.ownerUid,
          performedByUsername: input.ownerLabel.slice(0, 60) || 'owner',
          details: `Owner created cafe "${cafeName}" (${cafeCode}) with admin @${adminUsername}.`,
        })
      );

      await batch.commit();

      const nowDate = new Date();
      return {
        cafe: {
          cafeId,
          cafeCode,
          name: cafeName,
          currency: 'TND',
          paymentMethod: 'cash_only',
          status: 'active',
          isLegacyEmail: false,
          ownerUid: newAdminUid,
          createdAt: nowDate,
          updatedAt: nowDate,
        },
        admin: {
          uid: newAdminUid,
          cafeId,
          fullName: adminFullName,
          username: adminUsername,
          role: 'admin',
          phone: adminPhone,
          monthlySalary: 0,
          shiftId: '',
          restDays: [],
          status: 'active',
          createdBy: input.ownerUid,
          createdAt: nowDate,
          updatedAt: nowDate,
        },
      };
    } catch (error) {
      try {
        await deleteUser(credential.user);
      } catch {
        // Ignore cleanup failure
      }
      handleFirestoreError(error, OperationType.WRITE, `cafes/${cafeId}`);
    }
  });
}

export async function updateCafeNameByOwner(params: {
  cafe: Cafe;
  newName: string;
  ownerUid: string;
  ownerLabel: string;
}): Promise<void> {
  const cleanName = params.newName.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error('INVALID_CAFE_NAME');
  }
  const path = `cafes/${params.cafe.cafeId}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, 'cafes', params.cafe.cafeId), {
      name: cleanName,
      updatedAt: now,
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId: params.cafe.cafeId,
        action: 'UPDATE_CAFE',
        targetUid: params.cafe.cafeId,
        targetUsername: params.cafe.cafeCode || params.cafe.cafeId,
        performedByUid: params.ownerUid,
        performedByUsername: params.ownerLabel.slice(0, 60) || 'owner',
        details: `Updated cafe name from "${params.cafe.name}" to "${cleanName}".`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleCafeStatusByOwner(params: {
  cafe: Cafe;
  nextStatus: CafeStatus;
  ownerUid: string;
  ownerLabel: string;
}): Promise<void> {
  const path = `cafes/${params.cafe.cafeId}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, 'cafes', params.cafe.cafeId), {
      status: params.nextStatus,
      updatedAt: now,
    });

    if (params.cafe.cafeCode) {
      const codeRef = doc(db, 'cafeCodes', params.cafe.cafeCode);
      const codeSnap = await getDoc(codeRef);
      if (codeSnap.exists()) {
        batch.update(codeRef, {
          status: params.nextStatus,
          updatedAt: now,
        });
      }
    }

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId: params.cafe.cafeId,
        action: 'TOGGLE_CAFE_STATUS',
        targetUid: params.cafe.cafeId,
        targetUsername: params.cafe.cafeCode || params.cafe.cafeId,
        performedByUid: params.ownerUid,
        performedByUsername: params.ownerLabel.slice(0, 60) || 'owner',
        details: `Set cafe "${params.cafe.name}" status to ${params.nextStatus}.`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
