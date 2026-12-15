import { formatMobile, formatSalary, humanize, placeName } from './format';
import { slugify } from './forms';

describe('format helpers', () => {
  it('formats Indian mobile numbers', () => {
    expect(formatMobile('+919825012345')).toBe('+91 98250 12345');
    expect(formatMobile(null)).toBe('');
  });

  it('formats salary ranges', () => {
    expect(formatSalary({ min: 15000, max: 20000, paymentType: 'monthly', negotiable: false })).toBe('₹15,000 – ₹20,000 · monthly');
    expect(formatSalary({ min: null, max: null, paymentType: 'monthly', negotiable: true })).toBe('negotiable');
    expect(formatSalary({ min: 500, paymentType: 'per-piece', negotiable: true })).toBe('From ₹500 · per piece · negotiable');
  });

  it('turns slugs into words and reads place names', () => {
    expect(humanize('multi-head-machine')).toBe('Multi head machine');
    expect(placeName({ id: '1', slug: 'surat', name: { en: 'Surat', gu: 'સુરત' } })).toBe('Surat');
  });

  it('makes slugs from English names', () => {
    expect(slugify('  Hand Embroidery & Zari Work ')).toBe('hand-embroidery-zari-work');
  });
});
