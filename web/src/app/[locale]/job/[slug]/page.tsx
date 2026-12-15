import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { localeFrom } from '@/lib/routes';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { formatDate, interpolate, localName } from '@/lib/i18n/format';
import { getJob, getMasterData } from '@/lib/api/server';
import { siteName, siteUrl } from '@/lib/api/config';
import { pageMetadata } from '@/lib/seo';
import { experienceText, masterLookup, placeText, salaryText } from '@/lib/format';
import { Breadcrumbs } from '@/components/seo/Breadcrumbs';
import { JsonLd } from '@/components/seo/JsonLd';
import { JobCard } from '@/components/jobs/JobCard';
import { jobPostingLd } from '@/components/jobs/jobPostingLd';
import { ContactButtons } from '@/components/contact/ContactButtons';
import { JobActions } from '@/components/jobs/JobActions';
import { ShareButton } from '@/components/contact/ShareButton';
import { ReportButton } from '@/components/report/ReportButton';
import { DetailSkeleton } from '@/components/ui/ListingSkeleton';
import { Icon } from '@/components/ui/Icon';
import styles from './page.module.scss';

type Props = PageProps<'/[locale]/job/[slug]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await localeFrom(params);
  const { slug } = await params;
  const dict = getDictionary(locale);
  const job = await getJob(slug);
  if (!job) return { title: dict.common.notFoundTitle, robots: { index: false } };
  const place = placeText(job.area, job.city, locale);
  const description = interpolate(dict.meta.jobDescriptionFallback, {
    title: job.title,
    company: job.companyName,
    place,
    salary: salaryText(job.salary, dict, locale),
  });
  return pageMetadata({ locale, path: `/job/${job.slug}`, title: `${job.title} – ${place}`, description, noindex: !job.isOpen, image: `/${locale}/job/${job.slug}/opengraph-image` });
}

async function Content({ params }: Props) {
  const locale = await localeFrom(params);
  const { slug } = await params;
  const dict = getDictionary(locale);
  const [job, skills, products, education] = await Promise.all([
    getJob(slug),
    getMasterData('skill'),
    getMasterData('product'),
    getMasterData('education'),
  ]);
  if (!job) notFound();

  const t = dict.job;
  const skillName = masterLookup(skills, locale);
  const productName = masterLookup(products, locale);
  const educationName = masterLookup(education, locale);
  const place = placeText(job.area, job.city, locale);
  const path = `/${locale}/job/${job.slug}`;
  const url = `${siteUrl}${path}`;

  const facts: [string, string][] = [
    [t.facts.location, place],
    [t.facts.jobType, dict.enums.jobType[job.jobType as keyof typeof dict.enums.jobType] ?? job.jobType],
    [t.facts.experience, experienceText(job.experience, dict)],
    [t.facts.education, job.education ? educationName(job.education) : t.noRequirement],
    [t.facts.vacancies, job.vacancies === 1 ? t.positionOne : interpolate(t.positions, { count: job.vacancies })],
    [t.facts.payment, dict.enums.paymentType[job.salary.paymentType]],
    [t.facts.workFromHome, job.workFromHome ? dict.common.yes : dict.common.no],
  ];
  if (job.deadline) facts.push([t.facts.applyBy, formatDate(job.deadline, locale)]);

  const crumbs = [
    { label: dict.common.home, href: `/${locale}` },
    { label: dict.jobs.title, href: `/${locale}/jobs` },
    ...(job.city ? [{ label: localName(job.city.name, locale), href: `/${locale}/jobs/${job.city.slug}` }] : []),
    ...(job.city && job.category ? [{ label: localName(job.category.name, locale), href: `/${locale}/jobs/${job.city.slug}/${job.category.slug}` }] : []),
    { label: job.title },
  ];

  const similarPlace = job.similar.basis === 'area' ? localName(job.area?.name, locale) : localName(job.city?.name, locale);

  return (
    <div className="page">
      {job.isOpen && <JsonLd data={jobPostingLd(job, url)} />}
      <Breadcrumbs items={crumbs} />

      <div className={styles.layout}>
        <article className={styles.main}>
          <header className={`card ${styles.head}`}>
            <div className="chips">
              {job.isFeatured && <span className="chip chip-featured">{dict.common.featured}</span>}
              {job.verifiedEmployer && <span className="chip chip-verified">{dict.common.verified}</span>}
              {job.isOpen ? (
                <span className="chip chip-approved">{job.deadline ? interpolate(t.openUntil, { date: formatDate(job.deadline, locale) }) : t.open}</span>
              ) : (
                <span className="chip chip-closed">{dict.jobs.closed}</span>
              )}
            </div>
            <h1>{job.title}</h1>
            <p className={styles.company}>{job.companyName}{place ? ` · ${place}` : ''}</p>
            <p className={styles.salary}>{salaryText(job.salary, dict, locale)}</p>
            {!job.isOpen && <p className="alert">{t.closedNotice}</p>}
            <dl className={styles.facts}>
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </header>

          <section className={`card ${styles.section}`}>
            <h2>{t.description}</h2>
            <p className="prose">{job.description}</p>
            {job.skills.length > 0 && (
              <>
                <h3>{t.skills}</h3>
                <div className="chips">{job.skills.map((s) => <span key={s} className="chip chip-soft">{skillName(s)}</span>)}</div>
              </>
            )}
            {job.products.length > 0 && (
              <>
                <h3>{t.products}</h3>
                <div className="chips">{job.products.map((p) => <span key={p} className="chip">{productName(p)}</span>)}</div>
              </>
            )}
            <p className={`subtle ${styles.meta}`}>
              {interpolate(t.postedOn, { date: formatDate(job.postedAt, locale) })} · {interpolate(t.jobId, { id: job.id.slice(-6).toUpperCase() })}
            </p>
          </section>

          {job.similar.items.length > 0 && (
            <section className={styles.similar}>
              <h2>{interpolate(t.moreIn, { place: similarPlace })}</h2>
              <div className="grid-cards">
                {job.similar.items.map((j) => <JobCard key={j.id} job={j} locale={locale} dict={dict} variant="tile" />)}
              </div>
            </section>
          )}
        </article>

        <aside className={styles.side}>
          <div className={`card ${styles.section}`}>
            <h2>{t.contactTitle}</h2>
            <p className="muted">{t.contactText}</p>
            <JobActions jobId={job.id} jobPath={path} isOpen={job.isOpen} />
            <ContactButtons
              endpoint={`/jobs/${job.id}/contact`}
              loginNext={path}
              whatsappText={interpolate(t.whatsappMessage, { title: job.title, site: siteName })}
              disabled={!job.isOpen}
            />
            <ShareButton title={job.title} url={url} />
          </div>

          <div className={`card ${styles.warn}`}>
            <Icon name="shield" size={22} />
            <div>
              <strong>{t.neverPay}</strong>
              <p>{t.neverPayText}</p>
              <ReportButton targetType="job" targetId={job.id} />
            </div>
          </div>

          {job.employer && (
            <div className={`card ${styles.section}`}>
              <h2>{t.aboutWorkshop}</h2>
              <p><strong>{job.employer.companyName}</strong></p>
              {job.employer.verified && <span className="chip chip-verified">{t.verifiedEmployer}</span>}
              <p className="subtle">
                {[placeText(job.employer.area, job.employer.city, locale), job.employer.machineCount ? interpolate(t.machines, { count: job.employer.machineCount }) : '']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {job.employer.about && <p className="prose">{job.employer.about}</p>}
              {job.employer.openJobs > 0 && (
                <Link href={`/${locale}/jobs?employer=${job.employer.id}`}>
                  {job.employer.openJobs === 1 ? t.openJobOne : interpolate(t.openJobs, { count: job.employer.openJobs })}
                </Link>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function JobPage(props: Props) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
