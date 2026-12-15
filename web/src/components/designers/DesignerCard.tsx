import Link from 'next/link';
import type { DesignerCard as Designer } from '@/types/api';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { interpolate } from '@/lib/i18n/format';
import { initials, placeText, rateText } from '@/lib/format';
import styles from './DesignerCard.module.scss';

export function experienceLabel(years: number, dict: Dictionary) {
  return years === 1 ? dict.designers.experienceOne : interpolate(dict.designers.experienceYears, { count: years });
}

export function DesignerCard({ designer, locale, dict, softwareName }: { designer: Designer; locale: Locale; dict: Dictionary; softwareName: (slug: string) => string }) {
  const href = `/${locale}/designer/${designer.id}`;
  const name = designer.name || designer.headline || '—';
  const place = placeText(designer.area, designer.city, locale);
  const available = designer.availability !== 'not-available';

  return (
    <article className={`${styles.card} ${designer.isFeatured ? styles.featured : ''}`}>
      <div className={styles.top}>
        {designer.photoUrl ? (
          <img src={designer.photoUrl} alt="" className={styles.avatar} width={56} height={56} loading="lazy" decoding="async" />
        ) : (
          <span className={styles.avatar} aria-hidden="true">{initials(name)}</span>
        )}
        <div className={styles.who}>
          <h3><Link href={href}>{name}</Link></h3>
          {place && <p className="subtle">{place}</p>}
        </div>
      </div>
      <div className="chips">
        {designer.isFeatured && <span className="chip chip-featured">{dict.common.featured}</span>}
        {designer.isVerified && <span className="chip chip-verified">{dict.common.verified}</span>}
        <span className={`chip ${available ? 'chip-approved' : 'chip-closed'}`}>
          {dict.enums.availability[designer.availability as keyof typeof dict.enums.availability] ?? designer.availability}
        </span>
      </div>
      {designer.headline && <p className={styles.headline}>{designer.headline}</p>}
      <p className="subtle">{experienceLabel(designer.experienceYears, dict)}</p>
      {designer.software.length > 0 && (
        <div className="chips">
          {designer.software.slice(0, 3).map((s) => <span key={s} className="chip chip-soft">{softwareName(s)}</span>)}
        </div>
      )}
      <div className={styles.foot}>
        <span className={styles.rate}>{rateText(designer.rate, dict, locale)}</span>
        <Link href={href} className="btn btn-outline">{dict.designers.viewProfile}</Link>
      </div>
    </article>
  );
}
