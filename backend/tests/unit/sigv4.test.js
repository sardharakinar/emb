const { presignUrl } = require('../../src/utils/sigv4');
const { signToken, readToken } = require('../../src/utils/signed-token');
const { detectImageType } = require('../../src/utils/image-type');

describe('presignUrl', () => {
  it('matches the AWS SigV4 query-signing example', () => {
    const url = presignUrl({
      method: 'GET',
      url: 'https://examplebucket.s3.amazonaws.com/test.txt',
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      expiresIn: 86400,
      date: new Date('2013-05-24T00:00:00Z'),
    });
    expect(url).toMatch(/X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
  });

  it('signs content type and length for uploads', () => {
    const url = presignUrl({ method: 'PUT', url: 'https://acc.r2.cloudflarestorage.com/b/users/a/x.jpg', region: 'auto', accessKeyId: 'k', secretAccessKey: 's', expiresIn: 300, headers: { 'content-type': 'image/jpeg', 'content-length': 10 } });
    expect(url).toContain('X-Amz-SignedHeaders=content-length%3Bcontent-type%3Bhost');
  });
});

describe('signed tokens', () => {
  it('round-trips and rejects tampering and expiry', () => {
    const token = signToken({ k: 'a', e: Date.now() + 1000 }, 'secret-secret-secret-secret-secret');
    expect(readToken(token, 'secret-secret-secret-secret-secret')).toMatchObject({ ok: true, payload: { k: 'a' } });
    expect(readToken(`${token}x`, 'secret-secret-secret-secret-secret').ok).toBe(false);
    expect(readToken(token, 'another-secret-another-secret-xx').ok).toBe(false);
    const old = signToken({ k: 'a', e: Date.now() - 1 }, 'secret-secret-secret-secret-secret');
    expect(readToken(old, 'secret-secret-secret-secret-secret')).toMatchObject({ ok: false, reason: 'expired' });
  });
});

describe('detectImageType', () => {
  it('recognises jpeg, png and webp by their first bytes', () => {
    expect(detectImageType(Buffer.from('ffd8ffe000104a4649460001', 'hex'))).toBe('image/jpeg');
    expect(detectImageType(Buffer.from('89504e470d0a1a0a0000000d', 'hex'))).toBe('image/png');
    expect(detectImageType(Buffer.from('RIFF\u0000\u0000\u0000\u0000WEBPVP8 ', 'binary'))).toBe('image/webp');
    expect(detectImageType(Buffer.from('<svg xmlns="http://w'))).toBeNull();
  });
});

describe('isInternal', () => {
  it('accepts only the exact internal key', () => {
    jest.isolateModules(() => {
      process.env.INTERNAL_API_KEY = 'internal-key-0123456789-abcdefghijklmnop';
      const { isInternal } = require('../../src/middlewares/rate-limit');
      const req = (value) => ({ get: (name) => (name === 'x-internal-key' ? value : undefined) });
      expect(isInternal(req('internal-key-0123456789-abcdefghijklmnop'))).toBe(true);
      expect(isInternal(req('internal-key-0123456789-abcdefghijklmnoq'))).toBe(false);
      expect(isInternal(req(undefined))).toBe(false);
      delete process.env.INTERNAL_API_KEY;
    });
  });
});
