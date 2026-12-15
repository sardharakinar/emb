const { Notification } = require('../models');

function notificationDto(n) {
  return {
    id: String(n._id),
    type: n.type,
    messageKey: n.messageKey,
    params: n.params || {},
    link: n.link || null,
    read: Boolean(n.readAt),
    readAt: n.readAt || null,
    createdAt: n.createdAt,
  };
}

function unreadCount(userId) {
  return Notification.countDocuments({ user: userId, readAt: null });
}

async function listNotifications(userId, { unread, page, limit }) {
  const filter = { user: userId };
  if (unread) filter.readAt = null;
  const [docs, total, unreadTotal] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
    unreadCount(userId),
  ]);
  return { items: docs.map(notificationDto), meta: { page, limit, total, totalPages: Math.ceil(total / limit), unread: unreadTotal } };
}

async function markRead(userId, body) {
  const filter = { user: userId, readAt: null };
  if (body.ids) filter._id = { $in: body.ids };
  const result = await Notification.updateMany(filter, { $set: { readAt: new Date() } });
  return { updated: result.modifiedCount || 0, unread: await unreadCount(userId) };
}

module.exports = { listNotifications, markRead, unreadCount };
