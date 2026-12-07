import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {UserAccount} from '../types/models';
import {requireCafeId} from '../utils/formatters';
import {getTodayDateKey} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';

function serializeFirestoreValue(val: unknown): unknown {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (Array.isArray(val)) {
    return val.map(serializeFirestoreValue);
  }
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = serializeFirestoreValue(v);
    }
    return out;
  }
  return val;
}

const BACKUP_CAFE_COLLECTIONS = [
  'users',
  'shifts',
  'inventory',
  'stockMovements',
  'categories',
  'products',
  'orders',
  'cancelRequests',
  'attendance',
  'advances',
  'advanceRequests',
  'payroll',
  'expenseCategories',
  'expenses',
  'recurringExpenses',
  'dailySummaries',
  'shiftClosings',
  'notifications',
  'customers',
  'customerTransactions',
  'auditLog',
] as const;

export interface BackupExportResult {
  filename: string;
  collectionsCount: number;
  documentsCount: number;
}

export async function exportCafeBackupJson(
  adminUser: UserAccount
): Promise<BackupExportResult> {
  if (adminUser.role !== 'admin') {
    throw new Error('UNAUTHORIZED');
  }
  const cafeId = requireCafeId(adminUser.cafeId);
  const dateKey = getTodayDateKey();

  try {
    const [cafeSnap, settingsSnap, ...colSnaps] = await Promise.all([
      getDoc(doc(db, 'cafes', cafeId)),
      getDoc(doc(db, 'cafeSettings', cafeId)),
      ...BACKUP_CAFE_COLLECTIONS.map((colName) =>
        getDocs(query(collection(db, colName), where('cafeId', '==', cafeId)))
      ),
    ]);

    const collectionsData: Record<string, unknown[]> = {};
    let totalDocs = 0;

    if (cafeSnap.exists()) {
      collectionsData.cafes = [serializeFirestoreValue(cafeSnap.data())];
      totalDocs += 1;
    }
    if (settingsSnap.exists()) {
      collectionsData.cafeSettings = [serializeFirestoreValue(settingsSnap.data())];
      totalDocs += 1;
    }

    BACKUP_CAFE_COLLECTIONS.forEach((colName, idx) => {
      const snap = colSnaps[idx];
      const docsList = snap.docs.map((d) =>
        serializeFirestoreValue({id: d.id, ...d.data()})
      );
      collectionsData[colName] = docsList;
      totalDocs += docsList.length;
    });

    const payload = {
      schemaVersion: 6,
      exportedAt: new Date().toISOString(),
      exportedByUid: adminUser.uid,
      exportedByUsername: adminUser.username,
      cafeId,
      totalDocuments: totalDocs,
      collections: collectionsData,
    };

    const jsonString = JSON.stringify(payload, null, 2);
    const filename = `cafe-backup-${cafeId}-${dateKey}.json`;
    const blob = new Blob([jsonString], {type: 'application/json;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    try {
      const auditRef = createAuditDocRef();
      await addDoc(
        collection(db, 'auditLog'),
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'EXPORT_BACKUP',
          targetUid: cafeId,
          targetUsername: filename,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Exported JSON backup (${totalDocs} documents across ${Object.keys(collectionsData).length} collections).`,
        })
      );
    } catch {
      // Do not fail backup download if offline audit write fails
    }

    return {
      filename,
      collectionsCount: Object.keys(collectionsData).length,
      documentsCount: totalDocs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'backup');
  }
}
