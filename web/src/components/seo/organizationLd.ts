import { siteName, siteUrl } from '@/lib/api/config';
import type { PublicSettings } from '@/types/api';

export const ORGANIZATION_ID = `${siteUrl}/#organization`;

export function organizationLd(settings: PublicSettings | null) {
  const contact = settings?.contact;
  const hasContact = !!(contact?.phone || contact?.email);
  return {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: settings?.siteName || siteName,
    url: siteUrl,
    logo: { '@type': 'ImageObject', url: `${siteUrl}/logo.png`, width: 512, height: 512 },
    ...(hasContact
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            areaServed: 'IN',
            availableLanguage: ['English', 'Hindi', 'Gujarati'],
            ...(contact?.phone ? { telephone: contact.phone } : {}),
            ...(contact?.email ? { email: contact.email } : {}),
          },
        }
      : {}),
  };
}
