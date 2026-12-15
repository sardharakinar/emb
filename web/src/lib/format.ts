import type { Dictionary } from './i18n/dictionaries';
import { formatNumber, interpolate, localName } from './i18n/format';
import type { Locale } from './i18n/config';
import type { Experience, MasterItem, Place, Rate, Salary } from '@/types/api';

export function salaryText(salary: Salary, dict: Dictionary, locale: Locale): string {
  const unit = dict.enums.salaryUnit[salary.paymentType] ?? '';
  const { min, max } = salary;
  if (min == null && max == null) {
    return salary.negotiable ? dict.jobs.salaryNegotiable : dict.enums.paymentType[salary.paymentType];
  }
  const amount = min != null && max != null && max !== min
    ? `₹${formatNumber(min, locale)} – ${formatNumber(max, locale)}`
    : `₹${formatNumber((min ?? max) as number, locale)}`;
  return `${amount} ${unit}`.trim();
}

export function experienceText(exp: Experience, dict: Dictionary): string {
  const min = exp.min ?? 0;
  if (exp.fresherAllowed || min === 0) return dict.jobs.fresherOk;
  if (exp.max != null && exp.max > min) return interpolate(dict.jobs.expRange, { min, max: exp.max });
  return interpolate(dict.jobs.expYears, { min });
}

export function vacancyText(count: number, dict: Dictionary): string {
  return count === 1 ? dict.jobs.vacancyOne : interpolate(dict.jobs.vacancies, { count });
}

export function placeText(area: Place | null | undefined, city: Place | null | undefined, locale: Locale): string {
  return [localName(area?.name, locale), localName(city?.name, locale)].filter(Boolean).join(', ');
}

export function rateText(rate: Rate | null, dict: Dictionary, locale: Locale): string {
  if (!rate) return '';
  const unit = dict.enums.rateUnit[rate.per];
  if (rate.amount == null) return dict.enums.ratePer[rate.per];
  const amount = rate.maxAmount && rate.maxAmount > rate.amount
    ? `₹${formatNumber(rate.amount, locale)} – ${formatNumber(rate.maxAmount, locale)}`
    : `₹${formatNumber(rate.amount, locale)}`;
  return `${amount} ${unit}`;
}

export function initials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function masterLookup(items: MasterItem[], locale: Locale) {
  const map = new Map(items.map((i) => [i.slug, localName(i.name, locale)]));
  return (slug: string) => map.get(slug) || slug.replace(/-/g, ' ');
}

export function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function maskMobile(mobile: string): string {
  if (!mobile || mobile.length < 9) return mobile;
  return `${mobile.slice(0, 3)} ${mobile.slice(3, 5)}•••••${mobile.slice(-3)}`;
}
