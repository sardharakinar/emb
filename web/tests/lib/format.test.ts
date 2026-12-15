import { describe, expect, it } from 'vitest';
import { experienceText, placeText, salaryText } from '@/lib/format';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { interpolate, localName } from '@/lib/i18n/format';
import { locales } from '@/lib/i18n/config';

const en = getDictionary('en');

describe('format helpers', () => {
  it('formats salary ranges in Indian style', () => {
    expect(salaryText({ min: 150000, max: 200000, paymentType: 'monthly' }, en, 'en')).toMatch(/^₹1,50,000 – 2,00,000/);
    expect(salaryText({ min: 500, paymentType: 'daily' }, en, 'en')).toMatch(/^₹500/);
    expect(salaryText({ paymentType: 'monthly', negotiable: true }, en, 'en')).toBe(en.jobs.salaryNegotiable);
  });

  it('describes experience', () => {
    expect(experienceText({ min: 0 }, en)).toBe(en.jobs.fresherOk);
    expect(experienceText({ min: 2, max: 5 }, en)).toBe(interpolate(en.jobs.expRange, { min: 2, max: 5 }));
  });

  it('joins area and city in the right language', () => {
    const area = { id: 'a', slug: 'adajan', name: { en: 'Adajan', hi: 'अडाजण' } };
    const city = { id: 'c', slug: 'surat', name: { en: 'Surat', hi: 'सूरत' } };
    expect(placeText(area, city, 'hi')).toBe('अडाजण, सूरत');
    expect(placeText(null, city, 'en')).toBe('Surat');
    expect(localName({ en: 'Surat' }, 'gu')).toBe('Surat');
  });

  it('keeps unknown placeholders', () => {
    expect(interpolate('{a} and {b}', { a: 1 })).toBe('1 and {b}');
  });

  it('has the same placeholders in every language', () => {
    const flat = (obj: object, prefix = ''): [string, string][] =>
      Object.entries(obj).flatMap(([k, v]) => (typeof v === 'string' ? [[prefix + k, v] as [string, string]] : flat(v as object, `${prefix}${k}.`)));
    const vars = (text: string) => (text.match(/\{\w+\}/g) || []).sort().join(',');
    const base = new Map(flat(en));
    for (const locale of locales) {
      for (const [key, text] of flat(getDictionary(locale))) {
        expect({ key, vars: vars(text) }).toEqual({ key, vars: vars(base.get(key) as string) });
      }
    }
  });
});
