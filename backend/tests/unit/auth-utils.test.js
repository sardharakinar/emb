const { normalizeMobile, maskMobile } = require('../../src/utils/mobile');
const { hashPassword, verifyPassword, passwordProblems, DUMMY_HASH } = require('../../src/utils/password');
const { parseCookies } = require('../../src/utils/cookies');
const { safeEqual, numericCode } = require('../../src/utils/crypto');
const { effectivePermissions, PERMISSIONS } = require('../../src/constants/permissions');

describe('normalizeMobile', () => {
  it.each([
    ['9876543210', '+919876543210'],
    ['98765 43210', '+919876543210'],
    ['09876543210', '+919876543210'],
    ['919876543210', '+919876543210'],
    ['+91 98765-43210', '+919876543210'],
    ['0091 9876543210', '+919876543210'],
    ['+14155550123', '+14155550123'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeMobile(input)).toBe(expected);
  });

  it.each(['12345', '+911234567890', '5876543210', 'abcdefghij', '', null, 9876543210])('rejects %p', (input) => {
    expect(normalizeMobile(input)).toBeNull();
  });

  it('masks the middle digits', () => {
    expect(maskMobile('+919876543210')).toBe('+9198•••••210');
  });
});

describe('password hashing', () => {
  it('hashes with a random salt and verifies', async () => {
    const a = await hashPassword('Embroidery2026');
    const b = await hashPassword('Embroidery2026');
    expect(a).not.toBe(b);
    expect(a.startsWith('scrypt$')).toBe(true);
    await expect(verifyPassword('Embroidery2026', a)).resolves.toBe(true);
    await expect(verifyPassword('embroidery2026', a)).resolves.toBe(false);
  });

  it('never matches the dummy hash or garbage', async () => {
    await expect(verifyPassword('anything', DUMMY_HASH)).resolves.toBe(false);
    await expect(verifyPassword('anything', 'not-a-hash')).resolves.toBe(false);
    await expect(verifyPassword('anything', undefined)).resolves.toBe(false);
  });

  it('lists password problems', () => {
    expect(passwordProblems('short1')).toEqual(['at least 10 characters']);
    expect(passwordProblems('onlyletterslong')).toEqual(['at least one number']);
    expect(passwordProblems('Embroidery2026')).toEqual([]);
  });
});

describe('small helpers', () => {
  it('parses cookies and keeps the first duplicate', () => {
    expect(parseCookies('a=1; ej_rt=abc%2Fdef; a=2; bad; q="x"')).toEqual({ a: '1', ej_rt: 'abc/def', q: 'x' });
    expect(parseCookies(undefined)).toEqual({});
  });

  it('compares safely and makes 6-digit codes', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abcd')).toBe(false);
    for (let i = 0; i < 50; i += 1) expect(numericCode(6)).toMatch(/^\d{6}$/);
  });

  it('works out admin permissions', () => {
    expect(effectivePermissions({ role: 'super-admin' })).toEqual(PERMISSIONS);
    const support = effectivePermissions({ role: 'support', permissions: ['reports.action'] });
    expect(support).toEqual(expect.arrayContaining(['dashboard.view', 'reports.view', 'reports.action']));
    expect(support).not.toContain('admins.manage');
    expect(effectivePermissions(null)).toEqual([]);
  });
});
