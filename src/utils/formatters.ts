import {LanguageCode} from '../types/models';

export const DEFAULT_CAFE_ID = 'cafe_main';
export const INTERNAL_EMAIL_DOMAIN = 'cafe.local';

/**
 * Converts a user-facing username to the hidden internal Firebase Auth email.
 * Never display this email in the UI.
 */
export function toInternalEmail(username: string): string {
  const normalized = username.trim().toLowerCase();
  return `${normalized}@${INTERNAL_EMAIL_DOMAIN}`;
}

export function isValidUsername(username: string): boolean {
  const trimmed = username.trim();
  return /^[a-zA-Z0-9._-]{3,40}$/.test(trimmed);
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
