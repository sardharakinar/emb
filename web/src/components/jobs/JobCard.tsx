import Link from 'next/link';
import type { JobCard as Job } from '@/types/api';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { formatDate, interpolate } from '@/lib/i18n/format';
import { experienceText, initials, placeText, salaryText, vacancyText } from '@/lib/format';
import styles from './JobCard.module.scss';

export function JobCard({ job, locale, dict, variant = 'row' }: { job: Job; locale: Locale; dict: Dictionary; variant?: 'row' | 'tile' }) {
  const href = `/${locale}/job/${job.slug}`;
  const place = placeText(job.area, job.city, locale);
  const className = [styles.card, variant === 'tile' ? styles.compact : '', variant === 'tile' && job.isFeatured ? styles.featured : ''].join(' ');

  return (
    <article className={className}>
      {variant === 'row' && <span className={styles.logo} aria-hidden="true">{initials(job.companyName)}</span>}
      <div className={styles.body}>
        <div className={styles.titleRow}>
          <h3><Link href={href}>{job.title}</Link></h3>
          {job.isFeatured && <span className="chip chip-featured">{dict.common.featured}</span>}
          {!job.isOpen && <span className="chip chip-closed">{dict.jobs.closed}</span>}
        </div>
        <p className={styles.company}>
          {job.companyName}
          {job.verifiedEmployer && <span className={styles.verified}> · {dict.common.verified}</span>}
        </p>
        <p className={styles.salary}>{salaryText(job.salary, dict, locale)}</p>
        <div className="chips">
          {place && <span className="chip">{place}</span>}
          <span className="chip">{dict.enums.jobType[job.jobType as keyof typeof dict.enums.jobType] ?? job.jobType}</span>
          <span className="chip">{experienceText(job.experience, dict)}</span>
          {variant === 'row' && <span className="chip">{vacancyText(job.vacancies, dict)}</span>}
        </div>
      </div>
      {variant === 'row' && <span className={styles.posted}>{interpolate(dict.jobs.posted, { date: formatDate(job.postedAt, locale) })}</span>}
    </article>
  );
}
