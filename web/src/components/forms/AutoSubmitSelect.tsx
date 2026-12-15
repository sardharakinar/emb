'use client';

import { useRouter } from 'next/navigation';
import { toQueryString } from '@/lib/query';

type Props = {
  label: string;
  name: string;
  value: string;
  options: { value: string; label: string }[];
  basePath: string;
  query: Record<string, string>;
};

export function AutoSubmitSelect({ label, name, value, options, basePath, query }: Props) {
  const router = useRouter();
  return (
    <label className="sort-select">
      <span className="subtle">{label}</span>
      <select
        className="select"
        value={value}
        onChange={(e) => router.push(`${basePath}${toQueryString({ ...query, [name]: e.target.value, page: undefined })}`)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}
