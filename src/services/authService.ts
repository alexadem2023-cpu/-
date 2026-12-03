import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getAdditionalUserInfo,
  getRedirectResult,
  GoogleAuthProvider,
  linkWithPopup,
  linkWithRedirect,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  unlink,
  updatePassword,
  User,
  UserCredential,
} from 'firebase/auth';
import {
  doc,
  DocumentData,
  getDoc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from '../config/firebase';
import {Cafe, CafeCodeLookup, UserAccount} from '../types/models';
import {
  DEFAULT_CAFE_ID,
  isValidCafeCode,
  isValidEmail,
  isValidUsername,
  toInternalEmail,
} from '../utils/formatters';
import {buildAuditPayload, createAuditDocRef} from './auditService';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

export function mapUserDoc(uid: string, data: DocumentData): UserAccount {
  const rawEmail = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  return {
    uid,
    cafeId: String(data.cafeId || ''),
    fullName: String(data.fullName || ''),
    username: String(data.username || ''),
    ...(rawEmail ? {email: rawEmail} : {}),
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
  const cafeId = String(data.cafeId || '');
  const isLegacy =
    typeof data.isLegacyEmail === 'boolean' ? data.isLegacyEmail : cafeId === DEFAULT_CAFE_ID;
  return {
    cafeId,
    cafeCode: String(data.cafeCode || (cafeId === DEFAULT_CAFE_ID ? 'cafe-main' : cafeId)),
    name: String(data.name || ''),
    currency: 'TND',
    paymentMethod: 'cash_only',
    status: data.status === 'suspended' ? 'suspended' : 'active',
    isLegacyEmail: isLegacy,
    ownerUid: String(data.ownerUid || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function checkBootstrapStatus(): Promise<boolean> {
  const path = 'system/bootstrap';
  try {
    const snap = await getDocFromServer(doc(db, 'system', 'bootstrap'));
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
  const cleanCafeName = params.cafeName.trim();
  if (cleanCafeName.length < 1 || cleanCafeName.length > 100) {
    throw new Error('INVALID_CAFE_NAME');
  }
  const cleanFullName = params.fullName.trim();
  if (cleanFullName.length < 2 || cleanFullName.length > 100) {
    throw new Error('INVALID_FULL_NAME');
  }
  const normalizedUsername = params.username.trim().toLowerCase();
  if (!isValidUsername(normalizedUsername)) {
    throw new Error('INVALID_USERNAME_FORMAT');
  }
  if (params.password.length < 8) {
    throw new Error('WEAK_PASSWORD');
  }

  const alreadyBootstrapped = await checkBootstrapStatus();
  if (alreadyBootstrapped) {
    throw new Error('ALREADY_BOOTSTRAPPED');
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
      cafeCode: 'cafe-main',
      name: params.cafeName.trim().slice(0, 100),
      currency: 'TND',
      paymentMethod: 'cash_only',
      status: 'active',
      isLegacyEmail: true,
      ownerUid: uid,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'cafeCodes', 'cafe-main'), {
      cafeCode: 'cafe-main',
      cafeId: DEFAULT_CAFE_ID,
      status: 'active',
      isLegacyEmail: true,
      updatedAt: now,
    });

    batch.set(doc(db, 'cafeSettings', DEFAULT_CAFE_ID), {
      cafeId: DEFAULT_CAFE_ID,
      allowedNetworks: [],
      lateToleranceMinutes: 10,
      earlyLeaveToleranceMinutes: 10,
      mockModeEnabled: false,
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

export async function resolveCafeByCode(cafeCode: string): Promise<CafeCodeLookup | null> {
  const normalized = cafeCode.trim().toLowerCase();
  if (!isValidCafeCode(normalized)) {
    return null;
  }
  const path = `cafeCodes/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'cafeCodes', normalized));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      cafeCode: String(data.cafeCode || normalized),
      cafeId: String(data.cafeId || ''),
      status: data.status === 'suspended' ? 'suspended' : 'active',
      isLegacyEmail: Boolean(data.isLegacyEmail),
      updatedAt: toDate(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function signInWithUsername(
  username: string,
  password: string,
  cafeCode?: string
): Promise<UserAccount> {
  const normalizedUsername = username.trim().toLowerCase();
  if (!isValidUsername(normalizedUsername)) {
    throw new Error('INVALID_CREDENTIALS');
  }

  const rawCode = String(cafeCode || '').trim().toLowerCase();
  let effectiveEmailCode: string | undefined;

  if (rawCode && rawCode !== 'cafe_main' && rawCode !== 'cafe-main' && rawCode !== 'legacy') {
    if (!isValidCafeCode(rawCode)) {
      throw new Error('INVALID_CREDENTIALS');
    }
    const lookup = await resolveCafeByCode(rawCode);
    if (!lookup || lookup.status === 'suspended') {
      throw new Error('INVALID_CREDENTIALS');
    }
    effectiveEmailCode = lookup.isLegacyEmail ? undefined : lookup.cafeCode;
  }

  const email = toInternalEmail(normalizedUsername, effectiveEmailCode);
  let credential;
  try {
    credential = await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    const code = (error as {code?: string})?.code || '';
    if (
      code === 'auth/invalid-email' ||
      code === 'auth/user-not-found' ||
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-credential'
    ) {
      throw new Error('INVALID_CREDENTIALS');
    }
    throw error;
  }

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
    throw new Error('INVALID_CREDENTIALS');
  }

  const account = mapUserDoc(uid, snap.data());
  if (account.status !== 'active') {
    await signOut(auth);
    throw new Error('ACCOUNT_OR_CAFE_SUSPENDED');
  }

  if (account.cafeId) {
    try {
      const cafeSnap = await getDoc(doc(db, 'cafes', account.cafeId));
      if (cafeSnap.exists() && (cafeSnap.data()?.status || 'active') !== 'active') {
        await signOut(auth);
        throw new Error('ACCOUNT_OR_CAFE_SUSPENDED');
      }
    } catch (error) {
      if (error instanceof Error && error.message === 'ACCOUNT_OR_CAFE_SUSPENDED') {
        throw error;
      }
    }
  }

  return account;
}

export async function signInAsOwner(email: string, password: string): Promise<void> {
  const cleanEmail = email.trim();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('INVALID_OWNER_EMAIL');
  }
  const credential = await signInWithEmailAndPassword(auth, cleanEmail, password);
  const ownerOk = await checkIsOwner(credential.user.uid);
  if (!ownerOk) {
    await signOut(auth);
    throw new Error('NOT_OWNER');
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.email) {
    const err = new Error('REQUIRES_RECENT_LOGIN') as Error & {code?: string};
    err.code = 'auth/requires-recent-login';
    throw err;
  }

  const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
  await reauthenticateWithCredential(currentUser, credential);
  await updatePassword(currentUser, newPassword);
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

export async function getCafeInfo(cafeId: string): Promise<Cafe | null> {
  if (!cafeId) return null;
  const path = `cafes/${cafeId}`;
  try {
    const snap = await getDoc(doc(db, 'cafes', cafeId));
    if (!snap.exists()) return null;
    return mapCafeDoc(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkIsOwner(uid: string): Promise<boolean> {
  if (!uid) return false;
  try {
    const snap = await getDoc(doc(db, 'owners', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

let activeGoogleFlowPromise: Promise<unknown> | null = null;
let cachedRedirectPromise: Promise<UserAccount | null> | null = null;

export async function waitForActiveGoogleAuthFlow(): Promise<void> {
  if (activeGoogleFlowPromise) {
    try {
      await activeGoogleFlowPromise;
    } catch {
      // Errors are surfaced to the caller that initiated the flow
    }
  }
}

function runWithGoogleFlowLock<T>(task: () => Promise<T>): Promise<T> {
  const p = task().finally(() => {
    if (activeGoogleFlowPromise === p) {
      activeGoogleFlowPromise = null;
    }
  });
  activeGoogleFlowPromise = p;
  return p;
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({prompt: 'select_account'});
  return provider;
}

function deriveInviteUsername(normalizedEmail: string, uid: string): string {
  const localRaw = normalizedEmail.split('@')[0] || 'admin';
  const cleaned = localRaw
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '');
  const base = (cleaned || 'admin').slice(0, 30);
  const suffix = uid
    .slice(0, 6)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, 'x')
    .padEnd(4, '0');
  let candidate = `${base}.${suffix}`.slice(0, 40);
  if (candidate.length < 3 || !isValidUsername(candidate)) {
    candidate = `adm_${suffix}`.slice(0, 40);
  }
  return candidate;
}

function deriveInviteFullName(firebaseUser: User, normalizedEmail: string): string {
  const display = (firebaseUser.displayName || '').trim();
  if (display.length >= 2) {
    return display.slice(0, 100);
  }
  const local = (normalizedEmail.split('@')[0] || '').trim();
  if (local.length >= 2) {
    return local.slice(0, 100);
  }
  return 'Admin';
}

async function cleanupUninvitedGoogleUser(
  firebaseUser: User,
  isNewUser: boolean
): Promise<void> {
  if (isNewUser) {
    try {
      await deleteUser(firebaseUser);
      return;
    } catch {
      // Fall back to signOut if deleteUser requires recent login or fails
    }
  }
  try {
    await signOut(auth);
  } catch {
    // Ignore signOut cleanup failure
  }
}

async function finishGoogleCredential(credential: UserCredential): Promise<UserAccount> {
  const firebaseUser = credential.user;
  const isNewUser = getAdditionalUserInfo(credential)?.isNewUser === true;
  const uid = firebaseUser.uid;

  const userSnap = await getDoc(doc(db, 'users', uid));
  if (userSnap.exists()) {
    const account = mapUserDoc(uid, userSnap.data());
    if (account.role !== 'admin') {
      await signOut(auth);
      throw new Error('INVALID_CREDENTIALS');
    }
    if (account.status !== 'active') {
      await signOut(auth);
      throw new Error('ACCOUNT_OR_CAFE_SUSPENDED');
    }
    if (account.cafeId) {
      try {
        const cafeSnap = await getDoc(doc(db, 'cafes', account.cafeId));
        if (cafeSnap.exists() && (cafeSnap.data()?.status || 'active') !== 'active') {
          await signOut(auth);
          throw new Error('ACCOUNT_OR_CAFE_SUSPENDED');
        }
      } catch (err) {
        if (err instanceof Error && err.message === 'ACCOUNT_OR_CAFE_SUSPENDED') {
          throw err;
        }
      }
    }
    return account;
  }

  const normalizedEmail = (firebaseUser.email || '').trim().toLowerCase();
  if (!firebaseUser.emailVerified || !isValidEmail(normalizedEmail)) {
    await cleanupUninvitedGoogleUser(firebaseUser, isNewUser);
    throw new Error('INVALID_CREDENTIALS');
  }

  let inviteSnap;
  try {
    inviteSnap = await getDoc(doc(db, 'adminInvites', normalizedEmail));
  } catch {
    await cleanupUninvitedGoogleUser(firebaseUser, isNewUser);
    throw new Error('INVALID_CREDENTIALS');
  }

  if (!inviteSnap.exists()) {
    await cleanupUninvitedGoogleUser(firebaseUser, isNewUser);
    throw new Error('INVALID_CREDENTIALS');
  }

  const inviteData = inviteSnap.data();
  const expiresAt = inviteData.expiresAt instanceof Timestamp ? inviteData.expiresAt.toDate() : null;
  if (
    inviteData.status !== 'pending' ||
    !expiresAt ||
    expiresAt.getTime() <= Date.now()
  ) {
    await cleanupUninvitedGoogleUser(firebaseUser, isNewUser);
    throw new Error('INVALID_CREDENTIALS');
  }

  let cafeId = DEFAULT_CAFE_ID;
  try {
    const bootSnap = await getDocFromServer(doc(db, 'system', 'bootstrap'));
    if (!bootSnap.exists()) {
      await cleanupUninvitedGoogleUser(firebaseUser, isNewUser);
      throw new Error('INVALID_CREDENTIALS');
    }
    cafeId = String(bootSnap.data()?.cafeId || DEFAULT_CAFE_ID);
  } catch (err) {
    if (err instanceof Error && err.message === 'INVALID_CREDENTIALS') {
      throw err;
    }
    await cleanupUninvitedGoogleUser(firebaseUser, isNewUser);
    throw new Error('INVALID_CREDENTIALS');
  }

  try {
    const cafeSnap = await getDoc(doc(db, 'cafes', cafeId));
    if (cafeSnap.exists() && (cafeSnap.data()?.status || 'active') !== 'active') {
      await cleanupUninvitedGoogleUser(firebaseUser, isNewUser);
      throw new Error('ACCOUNT_OR_CAFE_SUSPENDED');
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'ACCOUNT_OR_CAFE_SUSPENDED') {
      throw err;
    }
  }

  const fullName = deriveInviteFullName(firebaseUser, normalizedEmail);
  const username = deriveInviteUsername(normalizedEmail, uid);

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    const userPayload = {
      uid,
      cafeId,
      fullName,
      username,
      email: normalizedEmail,
      role: 'admin' as const,
      phone: '',
      monthlySalary: 0,
      shiftId: '',
      restDays: [] as number[],
      status: 'active' as const,
      createdBy: uid,
      createdAt: now,
      updatedAt: now,
    };

    batch.set(doc(db, 'users', uid), userPayload);
    batch.set(doc(db, 'admins', uid), {
      uid,
      cafeId,
      createdAt: now,
    });
    batch.delete(doc(db, 'adminInvites', normalizedEmail));

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'CLAIM_ADMIN_INVITE',
        targetUid: uid,
        targetUsername: username,
        performedByUid: uid,
        performedByUsername: username,
        details: `Claimed Google admin invitation as @${username}.`,
      })
    );

    await batch.commit();

    return {
      ...userPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch {
    await cleanupUninvitedGoogleUser(firebaseUser, isNewUser);
    throw new Error('INVALID_CREDENTIALS');
  }
}

export async function signInWithGoogle(): Promise<UserAccount | null> {
  return runWithGoogleFlowLock(async () => {
    const provider = buildGoogleProvider();
    let credential: UserCredential;
    try {
      credential = await signInWithPopup(auth, provider);
    } catch (error) {
      const code = (error as {code?: string})?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        await signInWithRedirect(auth, provider);
        return null;
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        throw new Error('GOOGLE_POPUP_CLOSED');
      }
      if (code === 'auth/network-request-failed') {
        throw error;
      }
      throw new Error('INVALID_CREDENTIALS');
    }

    return finishGoogleCredential(credential);
  });
}

export function consumeGoogleRedirectResult(): Promise<UserAccount | null> {
  if (cachedRedirectPromise) {
    return cachedRedirectPromise;
  }
  cachedRedirectPromise = runWithGoogleFlowLock(async () => {
    let result: UserCredential | null = null;
    try {
      result = await getRedirectResult(auth);
    } catch (error) {
      const code = (error as {code?: string})?.code || '';
      if (code === 'auth/network-request-failed') {
        throw error;
      }
      throw new Error('INVALID_CREDENTIALS');
    }
    if (!result) {
      return null;
    }
    return finishGoogleCredential(result);
  });
  return cachedRedirectPromise;
}

export interface AuthProviderSummary {
  hasPassword: boolean;
  hasGoogle: boolean;
  googleEmail: string | null;
  providersCount: number;
}

export function getAuthProviderSummary(firebaseUser: User | null): AuthProviderSummary {
  const providers = firebaseUser?.providerData || [];
  const googleInfo = providers.find((p) => p.providerId === 'google.com');
  return {
    hasPassword: providers.some((p) => p.providerId === 'password'),
    hasGoogle: Boolean(googleInfo),
    googleEmail: googleInfo?.email ? googleInfo.email.toLowerCase() : null,
    providersCount: providers.length,
  };
}

export async function linkGoogleAccount(): Promise<AuthProviderSummary> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    const err = new Error('REQUIRES_RECENT_LOGIN') as Error & {code?: string};
    err.code = 'auth/requires-recent-login';
    throw err;
  }

  const provider = buildGoogleProvider();
  try {
    await linkWithPopup(currentUser, provider);
  } catch (error) {
    const code = (error as {code?: string})?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await linkWithRedirect(currentUser, provider);
      return getAuthProviderSummary(currentUser);
    }
    throw error;
  }

  await currentUser.reload();
  return getAuthProviderSummary(auth.currentUser);
}

export async function unlinkGoogleAccount(): Promise<AuthProviderSummary> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    const err = new Error('REQUIRES_RECENT_LOGIN') as Error & {code?: string};
    err.code = 'auth/requires-recent-login';
    throw err;
  }
  if (currentUser.providerData.length <= 1) {
    throw new Error('CANNOT_UNLINK_SOLE_PROVIDER');
  }
  await unlink(currentUser, 'google.com');
  await currentUser.reload();
  return getAuthProviderSummary(auth.currentUser);
}
