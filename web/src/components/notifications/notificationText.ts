import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { interpolate, localName, type LocalizedName } from '@/lib/i18n/format';
import type { AppNotification } from '@/types/api';

export const NOTIFICATIONS_CHANGED = 'ej:notifications-changed';

export function notificationText(n: AppNotification, dict: Dictionary, locale: Locale): string {
  const t = dict.notifications;
  const key = n.messageKey.replace(/^notifications\./, '') as keyof typeof t.messages;
  const template = t.messages[key] ?? t.messages.default;
  const vars: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(n.params || {})) {
    if (typeof value === 'string' || typeof value === 'number') vars[name] = value;
    else if (value && typeof value === 'object') vars[name] = localName(value as LocalizedName, locale);
  }
  const status = n.params?.status;
  if (typeof status === 'string' && status in dict.applications.status) {
    vars.status = dict.applications.status[status as keyof typeof dict.applications.status];
  }
  const target = n.params?.targetType;
  if (typeof target === 'string' && target in dict.report.targets) vars.target = dict.report.targets[target as keyof typeof dict.report.targets];
  const outcome = n.params?.outcome;
  if (typeof outcome === 'string' && outcome in t.outcome) vars.outcome = t.outcome[outcome as keyof typeof t.outcome];
  for (const name of ['reason', 'note', 'place', 'companyName', 'workerName', 'jobTitle']) if (!(name in vars)) vars[name] = '';
  return interpolate(template, vars).replace(/\s+([.।])/g, '$1').trim();
}
