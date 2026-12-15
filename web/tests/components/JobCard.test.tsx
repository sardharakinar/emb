import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { JobCard } from '@/components/jobs/JobCard';
import { Pagination } from '@/components/ui/Pagination';
import type { JobCard as Job } from '@/types/api';
import { dict } from '../helpers';
import { getDictionary } from '@/lib/i18n/dictionaries';

const job: Job = {
  id: 'j1',
  slug: 'multi-head-machine-operator-1a2b3c',
  title: 'Multi-head Machine Operator',
  companyName: 'Shree Hari Embroidery',
  verifiedEmployer: true,
  category: { id: 'c1', slug: 'embroidery-machine-operator', name: { en: 'Embroidery Machine Operator', gu: 'ભરતકામ મશીન ઓપરેટર' } },
  city: { id: 'l1', slug: 'surat', name: { en: 'Surat', gu: 'સુરત' } },
  area: { id: 'l2', slug: 'varachha', name: { en: 'Varachha', gu: 'વરાછા' } },
  salary: { min: 15000, max: 20000, paymentType: 'monthly' },
  experience: { min: 0, fresherAllowed: true },
  jobType: 'full-time',
  workFromHome: false,
  vacancies: 3,
  isFeatured: true,
  isOpen: true,
  postedAt: '2026-12-10T10:00:00.000Z',
  deadline: null,
};

describe('JobCard', () => {
  it('shows the key facts and links to the job page', () => {
    render(<JobCard job={job} locale="en" dict={dict} />);
    const card = screen.getByRole('article');
    expect(within(card).getByRole('link', { name: job.title }).getAttribute('href')).toBe('/en/job/multi-head-machine-operator-1a2b3c');
    expect(card.textContent).toContain('Shree Hari Embroidery');
    expect(card.textContent).toContain('Varachha, Surat');
    expect(card.textContent).toMatch(/₹15,000 – 20,000/);
    expect(card.textContent).toContain(dict.common.featured);
    expect(card.textContent).not.toMatch(/98\d{8}/);
  });

  it('uses Gujarati place names and links on the Gujarati site', () => {
    render(<JobCard job={job} locale="gu" dict={getDictionary('gu')} />);
    expect(screen.getByRole('article').textContent).toContain('વરાછા, સુરત');
    expect(screen.getByRole('link', { name: job.title }).getAttribute('href')).toBe('/gu/job/multi-head-machine-operator-1a2b3c');
  });
});

describe('Pagination', () => {
  it('renders nothing for a single page', () => {
    const { container } = render(<Pagination basePath="/en/jobs" query={{}} page={1} totalPages={1} dict={dict} />);
    expect(container.innerHTML).toBe('');
  });

  it('keeps filters, drops page=1 and marks the current page', () => {
    render(<Pagination basePath="/en/jobs" query={{ city: 'surat' }} page={2} totalPages={8} dict={dict} />);
    const nav = screen.getByRole('navigation');
    const links = within(nav).getAllByRole('link');
    expect(links[0].getAttribute('href')).toBe('/en/jobs?city=surat');
    expect(links[0].getAttribute('rel')).toBe('prev');
    expect(within(nav).getByRole('link', { current: 'page' }).textContent).toBe('2');
    expect(links.at(-1)?.getAttribute('href')).toBe('/en/jobs?city=surat&page=3');
  });
});
