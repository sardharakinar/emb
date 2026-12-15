const env = require('../../config/env');
const logger = require('../../config/logger');
const { maskMobile } = require('../../utils/mobile');

const outbox = [];

const WHATSAPP_LANG = { en: 'en', hi: 'hi', gu: 'gu' };

async function postJson(url, headers, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data.error && data.error.message) || data.message || `HTTP ${res.status}`);
  return data;
}

function consoleSender(channel) {
  return async (message) => {
    if (env.isTest) {
      outbox.push({ channel, ...message, at: new Date() });
      return;
    }
    logger.info({ channel, to: maskMobile(message.mobile), text: message.text, link: message.link }, 'Notification (console provider, development only)');
  };
}

const whatsapp = {
  off: null,
  console: consoleSender('whatsapp'),
  async meta({ mobile, text, link, language }) {
    const url = `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    await postJson(url, { Authorization: `Bearer ${env.WHATSAPP_TOKEN}` }, {
      messaging_product: 'whatsapp',
      to: mobile.replace(/^\+/, ''),
      type: 'template',
      template: {
        name: env.WHATSAPP_TEMPLATE,
        language: { code: WHATSAPP_LANG[language] || 'en' },
        components: [{ type: 'body', parameters: [{ type: 'text', text }, { type: 'text', text: link }] }],
      },
    });
  },
};

const sms = {
  off: null,
  console: consoleSender('sms'),
  async msg91({ mobile, text, link }) {
    const data = await postJson('https://control.msg91.com/api/v5/flow', { authkey: env.MSG91_AUTH_KEY }, {
      template_id: env.MSG91_NOTIFY_TEMPLATE_ID,
      short_url: '1',
      recipients: [{ mobiles: mobile.replace(/^\+/, ''), var1: text.slice(0, 160), var2: link }],
    });
    if (data.type && data.type !== 'success') throw new Error(data.message || 'MSG91 flow failed');
  },
};

const senders = {
  whatsapp: whatsapp[env.WHATSAPP_PROVIDER],
  sms: sms[env.NOTIFY_SMS_PROVIDER],
};

function available() {
  return { whatsapp: Boolean(senders.whatsapp), sms: Boolean(senders.sms) };
}

async function send(channel, message) {
  const sender = senders[channel];
  if (!sender) return false;
  try {
    await sender(message);
    return true;
  } catch (err) {
    logger.warn({ channel, err: err.message, to: maskMobile(message.mobile) }, 'Notification send failed');
    return false;
  }
}

module.exports = { send, available, outbox };
