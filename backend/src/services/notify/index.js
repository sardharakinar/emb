const env = require('../../config/env');
const logger = require('../../config/logger');
const { Notification, User } = require('../../models');
const { NOTIFY_CHANNELS } = require('../../constants');
const channels = require('./channels');
const { render, hasText } = require('./messages');

const pending = new Set();

function track(promise) {
  pending.add(promise);
  promise.finally(() => pending.delete(promise));
}

function absoluteLink(link, language) {
  const base = env.PUBLIC_WEB_URL.replace(/\/$/, '');
  return `${base}/${language || 'en'}${link || '/account/notifications'}`;
}

async function deliverOutside(notification) {
  const available = channels.available();
  if (!NOTIFY_CHANNELS.some((c) => available[c]) || !hasText(notification.messageKey)) return;
  const user = await User.findById(notification.user).select('mobile status notifyBy preferredLanguage').lean();
  if (!user || user.status !== 'active' || !user.notifyBy) return;
  const language = user.preferredLanguage || 'en';
  const text = render(notification.messageKey, notification.params, language);
  const message = { mobile: user.mobile, text, link: absoluteLink(notification.link, language), language, type: notification.type };
  for (const channel of NOTIFY_CHANNELS) {
    if (user.notifyBy[channel] && available[channel]) await channels.send(channel, message);
  }
}

function sendOutside(docs) {
  const work = (async () => {
    for (const doc of docs) {
      try {
        await deliverOutside(doc);
      } catch (err) {
        logger.warn({ err: err.message, type: doc.type }, 'Outside notification failed');
      }
    }
  })();
  track(work);
}

async function notify({ user, type, messageKey, params = {}, link }) {
  const doc = await Notification.create({ user, type, messageKey, params, link });
  sendOutside([doc]);
  return doc;
}

async function notifyMany(list) {
  if (!list.length) return [];
  const docs = await Notification.insertMany(list.map(({ user, type, messageKey, params = {}, link }) => ({ user, type, messageKey, params, link })));
  sendOutside(docs);
  return docs;
}

async function drain() {
  while (pending.size) await Promise.allSettled([...pending]);
}

module.exports = { notify, notifyMany, drain, available: channels.available, outbox: channels.outbox, render };
