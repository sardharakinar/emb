import Link from 'next/link';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { interpolate } from '@/lib/i18n/format';
import { toQueryString } from '@/lib/query';
import styles from './Pagination.module.scss';

export function Pagination({ basePath, query, page, totalPages, dict }: { basePath: string; query: Record<string, string>; page: number; totalPages: number; dict: Dictionary }) {
  if (totalPages <= 1) return null;
  const href = (p: number) => `${basePath}${toQueryString({ ...query, page: p > 1 ? p : undefined })}`;
  const from = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => from + i);

  return (
    <nav aria-label={dict.pagination.label} className={styles.nav}>
      {page > 1 && <Link href={href(page - 1)} className="btn btn-outline" rel="prev">{dict.pagination.previous}</Link>}
      {pages.map((p) => (
        <Link key={p} href={href(p)} className={`btn ${p === page ? 'btn-primary' : 'btn-outline'} ${styles.num}`} aria-current={p === page ? 'page' : undefined}>
          {p}
        </Link>
      ))}
      {page < totalPages && <Link href={href(page + 1)} className="btn btn-outline" rel="next">{dict.pagination.next}</Link>}
      <span className="visually-hidden">{interpolate(dict.pagination.pageOf, { page, total: totalPages })}</span>
    </nav>
  );
}
