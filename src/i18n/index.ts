import {LanguageCode} from '../types/models';
import {ar, TranslationSchema} from './ar';
import {en} from './en';
import {fr} from './fr';

export type {TranslationSchema};

export const translations: Record<LanguageCode, TranslationSchema> = {
  ar,
  en,
  fr,
};

export function getDirection(lang: LanguageCode): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}
