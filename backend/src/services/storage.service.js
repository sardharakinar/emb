const fs = require('node:fs/promises');
const path = require('node:path');
const env = require('../config/env');
const logger = require('../config/logger');
const { presignUrl } = require('../utils/sigv4');
const { signToken } = require('../utils/signed-token');

const KEY_PATTERN = /^[a-z0-9][a-z0-9/_.-]{5,200}$/i;
const localRoot = path.resolve(env.LOCAL_UPLOAD_DIR);

function assertKey(key) {
  if (!KEY_PATTERN.test(key) || key.includes('..')) throw new Error(`Unsafe storage key: ${key}`);
}

function r2ObjectUrl(key) {
  return `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET}/${key}`;
}

function r2Presign(method, key, expiresIn, headers) {
  return presignUrl({
    method,
    url: r2ObjectUrl(key),
    region: 'auto',
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    expiresIn,
    headers,
  });
}

function localPath(key) {
  assertKey(key);
  const full = path.resolve(localRoot, key);
  if (!full.startsWith(localRoot + path.sep)) throw new Error('Path escapes upload dir');
  return full;
}

const r2 = {
  presignPut({ key, contentType, size, expiresIn }) {
    return r2Presign('PUT', key, expiresIn, { 'content-type': contentType, 'content-length': size });
  },
  async stat(key) {
    const res = await fetch(r2Presign('HEAD', key, 60), { method: 'HEAD' });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`R2 HEAD failed with ${res.status}`);
    return { size: Number(res.headers.get('content-length')), contentType: res.headers.get('content-type') };
  },
  async readStart(key, bytes) {
    const res = await fetch(r2Presign('GET', key, 60), { headers: { Range: `bytes=0-${bytes - 1}` } });
    if (!res.ok) throw new Error(`R2 GET failed with ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  },
  async remove(key) {
    const res = await fetch(r2Presign('DELETE', key, 60), { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(`R2 DELETE failed with ${res.status}`);
  },
  publicUrl(key) {
    return `${env.R2_PUBLIC_URL.replace(/\/$/, '')}/${key}`;
  },
};

const local = {
  presignPut({ key, contentType, size, expiresIn }) {
    const token = signToken({ k: key, ct: contentType, sz: size, e: Date.now() + expiresIn * 1000 }, env.uploadSecret);
    return `${env.PUBLIC_API_URL}/api/v1/uploads/local/${token}`;
  },
  async stat(key) {
    try {
      const info = await fs.stat(localPath(key));
      return { size: info.size, contentType: null };
    } catch (err) {
      if (err.code === 'ENOENT') return null;
      throw err;
    }
  },
  async readStart(key, bytes) {
    const handle = await fs.open(localPath(key), 'r');
    try {
      const buffer = Buffer.alloc(bytes);
      const { bytesRead } = await handle.read(buffer, 0, bytes, 0);
      return buffer.subarray(0, bytesRead);
    } finally {
      await handle.close();
    }
  },
  async write(key, data) {
    const full = localPath(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
  },
  async remove(key) {
    await fs.rm(localPath(key), { force: true });
  },
  publicUrl(key) {
    return `${env.PUBLIC_API_URL}/files/${key}`;
  },
};

const driver = env.STORAGE_DRIVER === 'r2' ? r2 : local;

async function removeQuietly(key) {
  try {
    await driver.remove(key);
  } catch (err) {
    logger.warn({ err, key }, 'Could not delete stored file');
  }
}

module.exports = {
  driverName: env.STORAGE_DRIVER,
  localRoot,
  presignPut: (args) => driver.presignPut(args),
  stat: (key) => driver.stat(key),
  readStart: (key, bytes) => driver.readStart(key, bytes),
  publicUrl: (key) => driver.publicUrl(key),
  writeLocal: (key, data) => local.write(key, data),
  removeQuietly,
};
