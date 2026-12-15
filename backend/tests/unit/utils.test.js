const slugify = require('../../src/utils/slugify');
const { jobFingerprint } = require('../../src/utils/fingerprint');
const { parsePagination, pageMeta, encodeCursor, decodeCursor } = require('../../src/utils/pagination');

describe('slugify', () => {
  it('makes lowercase, dash-separated slugs', () => {
    expect(slugify('Computer Embroidery Operator')).toBe('computer-embroidery-operator');
    expect(slugify('  Suit / Dress  ')).toBe('suit-dress');
  });
});

describe('jobFingerprint', () => {
  const base = { employer: 'e1', category: 'c1', city: 'ci1', area: 'a1', title: 'Aari Work Karigar' };

  it('ignores case and punctuation in the title', () => {
    expect(jobFingerprint(base)).toBe(jobFingerprint({ ...base, title: 'aari work - KARIGAR!' }));
  });

  it('changes when the area changes', () => {
    expect(jobFingerprint(base)).not.toBe(jobFingerprint({ ...base, area: 'a2' }));
  });
});

describe('pagination', () => {
  it('clamps page and limit', () => {
    expect(parsePagination({ page: '0', limit: '500' })).toEqual({ page: 1, limit: 50, skip: 0 });
    expect(parsePagination({ page: '3', limit: '10' })).toEqual({ page: 3, limit: 10, skip: 20 });
  });

  it('builds page meta', () => {
    expect(pageMeta({ page: 2, limit: 20 }, 45)).toEqual({ page: 2, limit: 20, total: 45, totalPages: 3 });
  });

  it('round-trips a cursor and rejects garbage', () => {
    const doc = { _id: '6759a1f0c2b4e8a1d4f00001', createdAt: new Date('2026-12-12T10:00:00Z') };
    expect(decodeCursor(encodeCursor(doc))).toEqual({ createdAt: doc.createdAt, id: doc._id });
    expect(decodeCursor('not-a-cursor')).toBeNull();
  });
});
