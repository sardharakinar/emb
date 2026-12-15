import en from '@/messages/en.json';
import hi from '@/messages/hi.json';
import gu from '@/messages/gu.json';
import type { Locale } from './config';

export type Dictionary = typeof en;

const dictionaries: Record<Locale, Dictionary> = { en, hi, gu };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
