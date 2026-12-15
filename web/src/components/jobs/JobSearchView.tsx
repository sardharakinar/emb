import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { interpolate, localName } from '@/lib/i18n/format';
import { getCategories, getCities, getMasterData, searchJobs } from '@/lib/api/server';
import { Breadcrumbs, type Crumb } from '@/components/seo/Breadcrumbs';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState } from '@/components/ui/EmptyState';
import { AutoSubmitSelect } from '@/components/forms/AutoSubmitSelect';
import { searchQuery } from '@/lib/query';
import { JobCard } from './JobCard';
import { JobFilters } from './JobFilters';
import { CreateAlertButton } from './CreateAlertButton';
import styles from './JobSearchView.module.scss';

type Props = {
  locale: Locale;
  basePath: string;
  pathQuery: { city?: string; category?: string };
  userQuery: Record<string, string>;
};

export async function JobSearchView({ locale, basePath, pathQuery, userQuery }: Props) {
  const dict = getDictionary(locale);
  const query = searchQuery(userQuery, pathQuery);
  const [result, categories, cities, products] = await Promise.all([
    searchJobs(query),
    getCategories(),
    getCities(),
    getMasterData('product'),
  ]);

  if (pathQuery.category?.includes(',')) notFound();
  const cityPlace = result?.meta.filters?.city ?? null;
  const categoryPlace = pathQuery.category ? result?.meta.filters?.categories?.[0] ?? null : null;
  if ((pathQuery.city && !cityPlace) || (pathQuery.category && !categoryPlace)) notFound();

  const cityName = localName(cityPlace?.name, locale);
  const categoryName = localName(categoryPlace?.name, locale);
  const title = categoryPlace
    ? interpolate(dict.jobs.titleCategoryInCity, { category: categoryName, city: cityName })
    : pathQuery.city
      ? interpolate(dict.jobs.titleInCity, { city: cityName })
      : dict.jobs.title;

  const crumbs: Crumb[] = [{ label: dict.common.home, href: `/${locale}` }, { label: dict.jobs.title, href: `/${locale}/jobs` }];
  if (pathQuery.city) crumbs.push({ label: cityName, href: `/${locale}/jobs/${pathQuery.city}` });
  if (categoryPlace) crumbs.push({ label: categoryName, href: basePath });

  const nearby = result?.meta.nearby;
  const single = (value?: string) => (value && !value.includes(',') ? value : undefined);
  const total = result?.meta.total ?? 0;
  const page = result?.meta.page ?? 1;

  return (
    <div className="page">
      <Breadcrumbs items={crumbs} />
      <header className={styles.head}>
        <h1>{title}</h1>
        <p className="muted">{dict.jobs.subtitle}</p>
      </header>

      <div className={styles.layout}>
        <JobFilters locale={locale} dict={dict} query={query} categories={categories} cities={cities} products={products} />

        <section aria-labelledby="results-count">
          <div className={styles.bar}>
            <p id="results-count">
              <strong>{total === 1 ? dict.jobs.resultsOne : interpolate(dict.jobs.results, { count: total })}</strong>{' '}
              <span className="muted">{dict.jobs.matchFilters}</span>
            </p>
            <AutoSubmitSelect
              label={dict.jobs.sort}
              name="sort"
              value={userQuery.sort || 'newest'}
              options={[{ value: 'newest', label: dict.jobs.sortNewest }, { value: 'salary', label: dict.jobs.sortSalary }]}
              basePath={basePath}
              query={userQuery}
            />
          </div>

          {nearby && (
            <p className={`alert alert-info ${styles.nearby}`}>
              {nearby.available
                ? interpolate(dict.jobs.nearbyIncludes, { km: nearby.radiusKm, areas: nearby.areas.map((a) => localName(a.name, locale)).join(', ') })
                : dict.jobs.nearbyUnavailable}
            </p>
          )}

          <CreateAlertButton category={single(query.category)} city={query.city} area={query.area} jobType={single(query.jobType)} />

          {result && result.items.length > 0 ? (
            <div className={styles.list}>
              {result.items.map((job) => <JobCard key={job.id} job={job} locale={locale} dict={dict} />)}
            </div>
          ) : (
            <EmptyState
              title={dict.jobs.noResults}
              text={dict.jobs.noResultsHint}
              action={<Link href={`/${locale}/jobs`} className="btn btn-outline">{dict.jobs.clearAll}</Link>}
            />
          )}

          <Pagination basePath={basePath} query={userQuery} page={page} totalPages={result?.meta.totalPages ?? 0} dict={dict} />

          {!pathQuery.city && !Object.keys(userQuery).length && (
            <nav className={styles.cities} aria-label={dict.home.byCity}>
              <h2>{dict.home.byCity}</h2>
              <div className="chips">
                {cities.map((c) => <Link key={c.id} href={`/${locale}/jobs/${c.slug}`} className="chip">{localName(c.name, locale)}</Link>)}
              </div>
            </nav>
          )}
          {pathQuery.city && !categoryPlace && (
            <nav className={styles.cities} aria-label={dict.jobs.category}>
              <h2>{dict.home.byCategory}</h2>
              <div className="chips">
                {categories.map((c) => (
                  <Link key={c.id} href={`/${locale}/jobs/${pathQuery.city}/${c.slug}`} className="chip">
                    {interpolate(dict.jobs.titleCategoryInCity, { category: localName(c.name, locale), city: cityName })}
                  </Link>
                ))}
              </div>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
