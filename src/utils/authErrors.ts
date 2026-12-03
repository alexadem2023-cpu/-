import {TranslationSchema} from '../i18n';

export function mapAuthError(error: unknown, t: TranslationSchema): string {
  const message = error instanceof Error ? error.message : String(error);
  const code = (error as {code?: string})?.code || '';

  if (message === 'INVALID_CREDENTIALS') {
    return t.auth.errors.invalidCredentials;
  }
  if (message === 'ACCOUNT_OR_CAFE_SUSPENDED') {
    return t.auth.errors.accountOrCafeSuspended;
  }
  if (message === 'RESERVED_CAFE_CODE') {
    return t.auth.errors.reservedCafeCode;
  }
  if (message === 'INVALID_USERNAME_FORMAT' || code === 'auth/invalid-email') {
    return t.auth.errors.invalidUsernameFormat;
  }
  if (message === 'INVALID_CAFE_CODE') {
    return t.auth.errors.invalidCafeCode;
  }
  if (message === 'CAFE_NOT_FOUND') {
    return t.auth.errors.invalidCredentials;
  }
  if (message === 'CAFE_SUSPENDED') {
    return t.auth.errors.accountOrCafeSuspended;
  }
  if (message === 'INVALID_OWNER_EMAIL') {
    return t.auth.errors.invalidOwnerEmail;
  }
  if (message === 'NOT_OWNER') {
    return t.auth.errors.notOwner;
  }
  if (message === 'CAFE_CODE_IN_USE') {
    return t.auth.errors.cafeCodeInUse;
  }
  if (message === 'INVALID_CAFE_NAME') {
    return t.auth.errors.invalidCafeName;
  }
  if (message === 'INVALID_FULL_NAME') {
    return t.auth.errors.invalidFullName;
  }
  if (message === 'WEAK_PASSWORD' || code === 'auth/weak-password') {
    return t.auth.errors.weakPassword;
  }
  if (message === 'ACCOUNT_SUSPENDED') {
    return t.auth.errors.accountOrCafeSuspended;
  }
  if (message === 'ACCOUNT_NOT_FOUND') {
    return t.auth.errors.accountNotFound;
  }
  if (code === 'auth/email-already-in-use') {
    return t.auth.errors.usernameInUse;
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return t.auth.errors.invalidCredentials;
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
    return t.auth.errors.emailAuthDisabled;
  }
  if (code === 'auth/too-many-requests') {
    return t.auth.errors.tooManyRequests;
  }
  if (message === 'GOOGLE_POPUP_CLOSED') {
    return t.auth.errors.googlePopupClosed;
  }
  if (code === 'auth/network-request-failed') {
    return t.auth.errors.networkError;
  }
  return t.auth.errors.unknown;
}
