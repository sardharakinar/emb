import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { Plus_Jakarta_Sans, Noto_Sans_Devanagari, Noto_Sans_Gujarati } from 'next/font/google';
import { hasLocale, locales } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { I18nProvider } from '@/lib/i18n/I18nProvider';
import { AuthProvider } from '@/lib/auth/AuthProvider';
import { siteName, siteUrl } from '@/lib/api/config';
import { brand as colors } from '@/lib/brand';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import '@/styles/globals.scss';

const brand = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-brand', display: 'swap' });
const hindi = Noto_Sans_Devanagari({ subsets: ['devanagari'], variable: '--font-hindi', display: 'swap', weight: ['400', '500', '600', '700'] });
const gujarati = Noto_Sans_Gujarati({ subsets: ['gujarati'], variable: '--font-gujarati', display: 'swap', weight: ['400', '500', '600', '700'] });

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: colors.primary,
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata({ params }: LayoutProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const dict = getDictionary(locale);
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${dict.meta.homeTitle} | ${siteName}`, template: `%s | ${siteName}` },
    description: dict.meta.siteDescription,
    applicationName: siteName,
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const dict = getDictionary(locale);

  return (
    <html lang={locale} className={`${brand.variable} ${hindi.variable} ${gujarati.variable}`}>
      <body>
        <a href="#main" className="skip-link">{dict.common.skipToContent}</a>
        <I18nProvider locale={locale} dict={dict}>
          <AuthProvider>
            <Header />
            <main id="main">{children}</main>
            <Footer locale={locale} dict={dict} />
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
