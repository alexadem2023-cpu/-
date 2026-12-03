import {
  collection,
  doc,
  DocumentData,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  serverTimestamp,
  startAfter,
  Timestamp,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {AuditAction, AuditLogEntry, PaginatedResult} from '../types/models';
import {requireCafeId} from '../utils/formatters';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

function isMissingIndexError(error: unknown): boolean {
  const code = (error as {code?: string})?.code || '';
  const msg = (error as {message?: string})?.message || '';
  return code === 'failed-precondition' || msg.includes('index');
}

export function mapAuditLogDoc(id: string, data: DocumentData): AuditLogEntry {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    action: data.action as AuditAction,
    targetUid: String(data.targetUid || ''),
    targetUsername: String(data.targetUsername || ''),
    performedByUid: String(data.performedByUid || ''),
    performedByUsername: String(data.performedByUsername || ''),
    details: String(data.details || ''),
    createdAt: toDate(data.createdAt),
  };
}

export function createAuditDocRef() {
  return doc(collection(db, 'auditLog'));
}

export function buildAuditPayload(params: {
  id: string;
  cafeId: string;
  action: AuditAction;
  targetUid: string;
  targetUsername: string;
  performedByUid: string;
  performedByUsername: string;
  details: string;
}) {
  return {
    id: params.id,
    cafeId: requireCafeId(params.cafeId),
    action: params.action,
    targetUid: params.targetUid.slice(0, 256),
    targetUsername: params.targetUsername.slice(0, 100),
    performedByUid: params.performedByUid,
    performedByUsername: params.performedByUsername.slice(0, 60),
    details: params.details.slice(0, 500),
    createdAt: serverTimestamp(),
  };
}

export function subscribeToAuditLogs(
  cafeId: string,
  onData: (entries: AuditLogEntry[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'auditLog';
  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    orderBy('createdAt', 'desc'),
    limit(40)
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    activeUnsub = onSnapshot(
      qFallback,
      (snapshot) => {
        const items = snapshot.docs
          .map((d) => mapAuditLogDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
          .slice(0, 40);
        onData(items);
      },
      (error) => {
        if (onError) onError(error);
        else handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  };

  activeUnsub = onSnapshot(
    qIndexed,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapAuditLogDoc(d.id, d.data())));
    },
    (error) => {
      if (!fallbackUsed && isMissingIndexError(error)) {
        fallbackUsed = true;
        activeUnsub();
        attachFallback();
        return;
      }
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );

  return () => activeUnsub();
}

export async function fetchAuditLogsPage(params: {
  cafeId: string;
  pageSize?: number;
  cursor?: unknown | null;
}): Promise<PaginatedResult<AuditLogEntry>> {
  const {cafeId, pageSize = 40, cursor = null} = params;
  if (!cafeId) {
    return {items: [], hasMore: false, lastDoc: null};
  }
  const path = 'auditLog';

  try {
    const constraints: QueryConstraint[] = [
      where('cafeId', '==', cafeId),
      orderBy('createdAt', 'desc'),
    ];
    if (cursor) {
      constraints.push(startAfter(cursor as QueryDocumentSnapshot));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map((d) => mapAuditLogDoc(d.id, d.data())),
      hasMore,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      const items = snap.docs
        .map((d) => mapAuditLogDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      return {items, hasMore: false, lastDoc: null};
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
