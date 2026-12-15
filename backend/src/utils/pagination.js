const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

function parsePagination({ page, limit } = {}) {
  const p = Math.max(1, Number.parseInt(page, 10) || 1);
  const l = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(limit, 10) || DEFAULT_LIMIT));
  return { page: p, limit: l, skip: (p - 1) * l };
}

function pageMeta({ page, limit }, total) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

function encodeCursor(doc) {
  return Buffer.from(JSON.stringify({ c: doc.createdAt.toISOString(), i: String(doc._id) })).toString('base64url');
}

function decodeCursor(cursor) {
  if (!cursor) return null;
  try {
    const { c, i } = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    const createdAt = new Date(c);
    if (Number.isNaN(createdAt.getTime()) || !/^[a-f\d]{24}$/i.test(i)) return null;
    return { createdAt, id: i };
  } catch {
    return null;
  }
}

function cursorFilter(cursor) {
  const decoded = decodeCursor(cursor);
  if (!decoded) return {};
  return {
    $or: [
      { createdAt: { $lt: decoded.createdAt } },
      { createdAt: decoded.createdAt, _id: { $lt: decoded.id } },
    ],
  };
}

module.exports = { DEFAULT_LIMIT, MAX_LIMIT, parsePagination, pageMeta, encodeCursor, decodeCursor, cursorFilter };
