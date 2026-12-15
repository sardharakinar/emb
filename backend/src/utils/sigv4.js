const crypto = require('node:crypto');

const ALGORITHM = 'AWS4-HMAC-SHA256';

function encodeRfc3986(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodePath(pathname) {
  return pathname.split('/').map((segment) => encodeRfc3986(decodeURIComponent(segment))).join('/');
}

function hmac(key, value) {
  return crypto.createHmac('sha256', key).update(value, 'utf8').digest();
}

function amzDate(date) {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

function presignUrl({ method, url, region, service = 's3', accessKeyId, secretAccessKey, expiresIn, headers = {}, date = new Date() }) {
  const target = new URL(url);
  const stamp = amzDate(date);
  const day = stamp.slice(0, 8);
  const scope = `${day}/${region}/${service}/aws4_request`;

  const signedHeaders = { host: target.host };
  for (const [name, value] of Object.entries(headers)) signedHeaders[name.toLowerCase()] = String(value).trim();
  const headerNames = Object.keys(signedHeaders).sort();

  const query = [...target.searchParams.entries()];
  query.push(['X-Amz-Algorithm', ALGORITHM]);
  query.push(['X-Amz-Credential', `${accessKeyId}/${scope}`]);
  query.push(['X-Amz-Date', stamp]);
  query.push(['X-Amz-Expires', String(expiresIn)]);
  query.push(['X-Amz-SignedHeaders', headerNames.join(';')]);
  const canonicalQuery = query
    .map(([k, v]) => [encodeRfc3986(k), encodeRfc3986(v)])
    .sort(([a, av], [b, bv]) => (a < b ? -1 : a > b ? 1 : av < bv ? -1 : av > bv ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');

  const canonicalRequest = [
    method.toUpperCase(),
    encodePath(target.pathname),
    canonicalQuery,
    headerNames.map((h) => `${h}:${signedHeaders[h]}\n`).join(''),
    headerNames.join(';'),
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [ALGORITHM, stamp, scope, crypto.createHash('sha256').update(canonicalRequest, 'utf8').digest('hex')].join('\n');
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${secretAccessKey}`, day), region), service), 'aws4_request');
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');

  return `${target.origin}${encodePath(target.pathname)}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

module.exports = { presignUrl, encodeRfc3986 };
