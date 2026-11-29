import {TranslationSchema} from '../i18n';

export function mapAuthError(error: unknown, t: TranslationSchema): string {
  const message = error instanceof Error ? error.message : String(error);
  const code = (error as {code?: string})?.code || '';

  if (message === 'INVALID_USERNAME_FORMAT' || code === 'auth/invalid-email') {
    return t.auth.errors.invalidUsernameFormat;
  }
  if (message === 'WEAK_PASSWORD' || code === 'auth/weak-password') {
    return t.auth.errors.weakPassword;
  }
  if (message === 'ACCOUNT_SUSPENDED') {
    return t.auth.errors.accountSuspended;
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
  if (code === 'auth/network-request-failed') {
    return t.auth.errors.networkError;
  }
  return t.auth.errors.unknown;
}
