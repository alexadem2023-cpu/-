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
  if (message === 'ACCOUNT_SUSPENDED' || code === 'auth/user-disabled') {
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
  if (
    message === 'GOOGLE_POPUP_BLOCKED' ||
    code === 'auth/popup-blocked' ||
    code === 'auth/web-storage-unsupported'
  ) {
    return t.auth.errors.googlePopupBlocked;
  }
  if (code === 'auth/unauthorized-domain') {
    return t.auth.errors.googleUnauthorizedDomain;
  }
  if (message === 'GOOGLE_AUTH_DISABLED') {
    return t.auth.errors.googleAuthDisabled;
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return t.auth.errors.accountExistsDifferentCredential;
  }
  if (message === 'SESSION_VERIFICATION_FAILED') {
    return t.auth.errors.sessionVerificationFailed;
  }
  if (
    code === 'auth/network-request-failed' ||
    code === 'unavailable' ||
    message.toLowerCase().includes('client is offline')
  ) {
    return t.auth.errors.networkError;
  }
  return t.auth.errors.unknown;
}

function extractUnderlyingErrorText(error: unknown): {message: string; code: string} {
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const code = String((error as {code?: string})?.code || '').toLowerCase();

  if (rawMessage.startsWith('{') && rawMessage.includes('"error"')) {
    try {
      const parsed = JSON.parse(rawMessage) as {error?: unknown};
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        return {message: parsed.error.trim(), code};
      }
    } catch {
      // Not valid JSON; fall back to raw message
    }
  }

  return {message: rawMessage.trim(), code};
}

export function mapAppError(error: unknown, t: TranslationSchema): string {
  const {message, code} = extractUnderlyingErrorText(error);
  const lower = message.toLowerCase();

  if (message === 'ORDER_SPLIT_CREDIT') {
    return t.pos.orderSplitCreditError;
  }
  if (message === 'ORDER_SPLIT_REQUIRED' || message === 'INVALID_CART_SIZE') {
    return t.pos.orderSplitRequiredError;
  }
  if (message === 'CREDIT_LIMIT_EXCEEDED' || message === 'CUSTOMER_CREDIT_LIMIT_EXCEEDED') {
    return t.pos.creditLimitExceededError;
  }
  if (message === 'CREDIT_REQUIRES_ONLINE') {
    return t.pos.creditRequiresOnlineError;
  }
  if (
    message === 'CREDIT_CUSTOMER_REQUIRED' ||
    message === 'CUSTOMER_REQUIRED_FOR_CREDIT' ||
    message === 'CUSTOMER_NOT_FOUND'
  ) {
    return t.pos.creditCustomerRequiredError;
  }
  if (message === 'CREDIT_ZERO_AMOUNT') {
    return t.pos.creditZeroAmountError;
  }
  if (message === 'CUSTOMER_BLOCKED' || message === 'CUSTOMER_BLOCKED_FOR_CREDIT') {
    return t.pos.customerBlockedError;
  }
  if (message === 'CUSTOMER_HAS_DEBT') {
    return t.customers.hasDebtDeleteError;
  }
  if (message === 'EXCEEDS_GLOBAL_CREDIT_LIMIT') {
    return t.auth.errors.exceedsGlobalCreditLimit;
  }
  if (message === 'NO_OUTSTANDING_DEBT') {
    return t.auth.errors.noOutstandingDebt;
  }
  if (message === 'INVALID_PAYMENT_AMOUNT') {
    return t.auth.errors.invalidPaymentAmount;
  }
  if (message === 'INVALID_CUSTOMER_NAME') {
    return t.common.requiredField;
  }
  if (message === 'CLOUD_FUNCTION_REQUIRED') {
    return t.workers.passwordResetRequiresFunction;
  }
  if (message === 'CROSS_TENANT_ACCESS_DENIED' || message === 'UNAUTHORIZED' || message === 'MISSING_CAFE_ID') {
    return t.auth.errors.crossTenantDenied;
  }
  if (message === 'OFFLINE_NOT_ALLOWED') {
    return t.auth.errors.offlineNotAllowed;
  }
  if (message === 'REASON_REQUIRED') {
    return t.auth.errors.reasonRequired;
  }
  if (message === 'ALREADY_CLOSED') {
    return t.shiftClosings.alreadyClosedTitle;
  }
  if (message === 'ALREADY_CHECKED_IN') {
    return t.auth.errors.alreadyCheckedIn;
  }
  if (message === 'WIFI_REQUIRED') {
    return t.auth.errors.wifiRequired;
  }
  if (message === 'TOO_MANY_INGREDIENTS') {
    return t.auth.errors.tooManyIngredients;
  }
  if (message === 'NO_PRODUCTS_SELECTED' || message === 'NO_ITEMS') {
    return t.common.requiredField;
  }
  if (message === 'NO_RECIPE_INGREDIENTS') {
    return t.inventory.productNoRecipeError;
  }
  if (message === 'ORDER_OR_REQUEST_NOT_FOUND' || message === 'ORDER_NOT_FOUND') {
    return t.auth.errors.orderNotFound;
  }
  if (message === 'ALREADY_CANCELLED' || message === 'INVALID_CANCELLATION_STATE') {
    return t.auth.errors.alreadyCancelled;
  }
  if (message.startsWith('PRODUCT_NOT_FOUND:') || message.startsWith('PRODUCT_INACTIVE:')) {
    return t.common.noData;
  }

  const authMapped = mapAuthError(error, t);
  if (authMapped !== t.auth.errors.unknown) {
    return authMapped;
  }

  if (
    code === 'permission-denied' ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied') ||
    lower.includes('permission denied')
  ) {
    return t.auth.errors.permissionDenied;
  }
  if (
    code === 'aborted' ||
    code === 'failed-precondition' ||
    lower.includes('contention') ||
    lower.includes('aborted') ||
    lower.includes('too much contention')
  ) {
    return t.auth.errors.transactionConflict;
  }
  if (
    code === 'resource-exhausted' ||
    lower.includes('resource-exhausted') ||
    lower.includes('quota')
  ) {
    return t.auth.errors.quotaExceeded;
  }
  if (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    lower.includes('unavailable') ||
    lower.includes('offline') ||
    lower.includes('network')
  ) {
    return t.auth.errors.networkError;
  }

  return t.auth.errors.unknown;
}
