const TEXT = {
  'notifications.newApplication': {
    en: '{workerName} applied for your job "{jobTitle}".',
    hi: '{workerName} ने आपकी नौकरी "{jobTitle}" के लिए आवेदन किया है।',
    gu: '{workerName} એ તમારી નોકરી "{jobTitle}" માટે અરજી કરી છે.',
  },
  'notifications.applicationStatus': {
    en: 'Update on "{jobTitle}" at {companyName}: {status}.',
    hi: '{companyName} में "{jobTitle}" पर अपडेट: {status}।',
    gu: '{companyName} માં "{jobTitle}" પર અપડેટ: {status}.',
  },
  'notifications.jobApproved': {
    en: 'Your job "{jobTitle}" is now live.',
    hi: 'आपकी नौकरी "{jobTitle}" अब लाइव है।',
    gu: 'તમારી નોકરી "{jobTitle}" હવે લાઇવ છે.',
  },
  'notifications.jobRejected': {
    en: 'Your job "{jobTitle}" was not approved. Please check and edit it.',
    hi: 'आपकी नौकरी "{jobTitle}" स्वीकृत नहीं हुई। कृपया जाँचें और बदलें।',
    gu: 'તમારી નોકરી "{jobTitle}" મંજૂર થઈ નથી. કૃપા કરીને તપાસો અને સુધારો.',
  },
  'notifications.jobExpiring': {
    en: 'Your job "{jobTitle}" expires in {days} day(s). Renew it to keep it live.',
    hi: 'आपकी नौकरी "{jobTitle}" {days} दिन में समाप्त होगी। चालू रखने के लिए रिन्यू करें।',
    gu: 'તમારી નોકરી "{jobTitle}" {days} દિવસમાં પૂરી થશે. ચાલુ રાખવા રિન્યૂ કરો.',
  },
  'notifications.jobAlert': {
    en: 'New job for you: "{jobTitle}" at {companyName}, {place}.',
    hi: 'आपके लिए नई नौकरी: "{jobTitle}", {companyName}, {place}।',
    gu: 'તમારા માટે નવી નોકરી: "{jobTitle}", {companyName}, {place}.',
  },
  'notifications.companyVerified': {
    en: 'Your company is now verified.',
    hi: 'आपकी कंपनी अब सत्यापित है।',
    gu: 'તમારી કંપની હવે ચકાસાયેલ છે.',
  },
  'notifications.companyVerificationRejected': {
    en: 'Your company verification was not approved. Please check your details.',
    hi: 'आपकी कंपनी का सत्यापन स्वीकृत नहीं हुआ। कृपया अपनी जानकारी जाँचें।',
    gu: 'તમારી કંપનીની ચકાસણી મંજૂર થઈ નથી. કૃપા કરીને તમારી વિગતો તપાસો.',
  },
};

const STATUS = {
  shortlisted: { en: 'shortlisted', hi: 'शॉर्टलिस्ट', gu: 'શોર્ટલિસ્ટ' },
  rejected: { en: 'not selected', hi: 'चयन नहीं हुआ', gu: 'પસંદગી થઈ નથી' },
  hired: { en: 'hired', hi: 'चयनित', gu: 'પસંદ થયા' },
};

function fill(template, params) {
  return template.replace(/\{(\w+)\}/g, (match, key) => (params[key] === undefined || params[key] === null ? '' : String(params[key])));
}

function render(messageKey, params = {}, language = 'en') {
  const entry = TEXT[messageKey];
  if (!entry) return null;
  const lang = entry[language] ? language : 'en';
  const values = { ...params };
  if (values.status && STATUS[values.status]) values.status = STATUS[values.status][lang];
  if (values.place && typeof values.place === 'object') values.place = values.place[lang] || values.place.en || '';
  return fill(entry[lang], values).slice(0, 900);
}

function hasText(messageKey) {
  return Boolean(TEXT[messageKey]);
}

module.exports = { render, hasText };
