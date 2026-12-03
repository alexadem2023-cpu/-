import {LanguageCode} from '../types/models';

export const DEFAULT_CAFE_ID = 'cafe_main';
export const INTERNAL_EMAIL_DOMAIN = 'cafe.local';

export function requireCafeId(cafeId: string | undefined | null): string {
  const normalized = String(cafeId || '').trim();
  if (!normalized) {
    throw new Error('MISSING_CAFE_ID');
  }
  return normalized;
}

export function isValidCafeCode(code: string): boolean {
  const trimmed = code.trim();
  return trimmed.length >= 2 && trimmed.length <= 40 && /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(trimmed);
}

/**
 * Converts a user-facing username (and optional cafeCode) to the hidden internal Firebase Auth email.
 * Café 1 (legacy / empty / cafe-main / cafe_main) preserves `@cafe.local`; all new cafés use `@<cafeCode>.cafe.local`.
 * Never display this email in the UI.
 */
export function toInternalEmail(username: string, cafeCode?: string): string {
  const normalized = username.trim().toLowerCase();
  const rawCode = String(cafeCode || '').trim().toLowerCase();
  if (!rawCode || rawCode === 'cafe_main' || rawCode === 'cafe-main' || rawCode === 'legacy') {
    return `${normalized}@${INTERNAL_EMAIL_DOMAIN}`;
  }
  return `${normalized}@${rawCode}.${INTERNAL_EMAIL_DOMAIN}`;
}

export function isValidUsername(username: string): boolean {
  const trimmed = username.trim();
  return /^[a-zA-Z0-9._-]{3,40}$/.test(trimmed);
}

export function isValidEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return (
    normalized.length >= 5 &&
    normalized.length <= 254 &&
    /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(normalized)
  );
}

/**
 * Formats an amount in Tunisian Dinars with strictly 3 decimal places.
 */
export function formatTND(amount: number, _lang: LanguageCode, currencyLabel: string): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toFixed(3);
  return `${formatted} ${currencyLabel}`;
}

export function formatDateTime(date: Date | null, lang: LanguageCode): string {
  if (!date) return '—';
  const locale = lang === 'ar' ? 'ar-TN' : lang === 'fr' ? 'fr-TN' : 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function getLocalizedName(
  item: {nameAr: string; nameEn: string; nameFr: string},
  lang: LanguageCode
): string {
  if (lang === 'en') return item.nameEn || item.nameAr;
  if (lang === 'fr') return item.nameFr || item.nameAr;
  return item.nameAr || item.nameEn;
}
