import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { JobDetailPage } from './job-detail';
import { JobDetail } from '../../core/models';
import { API, flushMicrotasks, setup, signInAs } from '../../../testing/session';

const job = (status: JobDetail['status']): JobDetail => ({
  id: 'j1',
  slug: 'zari-karigar-1a2b3c',
  title: 'Zari Karigar',
  companyName: 'Shree Hari Embroidery',
  status,
  category: { id: 'c1', slug: 'zardosi-work', name: { en: 'Zardosi Work' } },
  city: { id: 'l1', slug: 'surat', name: { en: 'Surat' } },
  area: null,
  salary: { min: 15000, max: 20000, paymentType: 'monthly', negotiable: false },
  jobType: 'full-time',
  employer: { id: 'e1', companyName: 'Shree Hari Embroidery', verified: true, userId: 'u1', mobile: '+919825012345', userStatus: 'active' },
  counts: { views: 0, applications: 0, contacts: 0 },
  isFeatured: false,
  featuredUntil: null,
  rejectionReason: null,
  createdAt: '2026-12-10T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
  submittedAt: '2026-12-10T10:00:00.000Z',
  approvedAt: status === 'approved' ? '2026-12-11T10:00:00.000Z' : null,
  expiresAt: null,
  closedAt: null,
  categoryId: 'c1',
  cityId: 'l1',
  areaId: null,
  address: null,
  experience: { min: 0, max: null, fresherAllowed: true },
  education: null,
  workFromHome: false,
  vacancies: 2,
  skills: [],
  products: [],
  description: 'Zari and zardosi work on bridal lehengas.',
  contactNumber: '+919825012345',
  whatsappNumber: null,
  deadline: null,
  applications: 0,
});

describe('JobDetailPage', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    backend = setup();
  });

  afterEach(() => backend.verify());

  async function open(role: 'moderator' | 'support', status: JobDetail['status']) {
    await signInAs(backend, role);
    const fixture = TestBed.createComponent(JobDetailPage);
    fixture.componentRef.setInput('id', 'j1');
    fixture.detectChanges();
    const req = backend.expectOne(`${API}/admin/jobs/j1`);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer token-${role}`);
    req.flush({ success: true, data: job(status) });
    await flushMicrotasks();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const button = (label: string) => [...el.querySelectorAll('button')].find((b) => b.textContent?.trim().endsWith(label));
    return { fixture, el, button };
  }

  it('lets a moderator approve a pending job', async () => {
    const { fixture, el, button } = await open('moderator', 'pending');
    expect(el.textContent).toContain('This job is waiting for approval.');
    button('Approve')!.click();
    const req = backend.expectOne(`${API}/admin/jobs/j1/approve`);
    expect(req.request.method).toBe('POST');
    req.flush({ success: true, data: job('approved') });
    await flushMicrotasks();
    await fixture.whenStable();
    expect(el.textContent).not.toContain('This job is waiting for approval.');
    expect(el.querySelector('a[href$="/job/zari-karigar-1a2b3c"]')).not.toBeNull();
  });

  it('hides moderation buttons from support staff', async () => {
    const { el, button } = await open('support', 'pending');
    expect(el.textContent).toContain('Zari Karigar');
    expect(el.textContent).not.toContain('This job is waiting for approval.');
    expect(button('Approve')).toBeUndefined();
    expect(button('Edit')).toBeUndefined();
    expect(button('Delete job')).toBeUndefined();
  });
});
