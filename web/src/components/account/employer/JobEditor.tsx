'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { apiRequest } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { localName } from '@/lib/i18n/format';
import { errorText, fieldErrors } from '@/lib/errors';
import { CheckGroup } from '@/components/forms/CheckGroup';
import type { Category, EmployerProfile, Location, MasterItem, MyJobDetail } from '@/types/api';
import { setFlash } from './flash';
import styles from '../Account.module.scss';

const JOB_TYPES = ['full-time', 'part-time', 'work-from-home', 'freelance', 'per-design', 'contract'] as const;
const PAYMENT_TYPES = ['monthly', 'weekly', 'daily', 'per-piece', 'per-design', 'contract'] as const;

type Props = {
  jobId?: string;
  categories: Category[];
  cities: Location[];
  skills: MasterItem[];
  products: MasterItem[];
  education: MasterItem[];
};

type Form = {
  title: string;
  category: string;
  jobType: string;
  vacancies: string;
  workFromHome: boolean;
  city: string;
  area: string;
  address: string;
  paymentType: string;
  salaryMin: string;
  salaryMax: string;
  negotiable: boolean;
  expMin: string;
  expMax: string;
  fresherAllowed: boolean;
  education: string;
  skills: string[];
  products: string[];
  description: string;
  contactNumber: string;
  whatsappNumber: string;
  deadline: string;
};

const EMPTY: Form = {
  title: '', category: '', jobType: 'full-time', vacancies: '1', workFromHome: false, city: '', area: '', address: '',
  paymentType: 'monthly', salaryMin: '', salaryMax: '', negotiable: false, expMin: '0', expMax: '', fresherAllowed: true,
  education: '', skills: [], products: [], description: '', contactNumber: '', whatsappNumber: '', deadline: '',
};

const local10 = (mobile: string | null | undefined) => (mobile ? mobile.replace(/^\+91/, '') : '');
const num = (v: string) => (v.trim() === '' ? null : Number(v));

function toForm(j: MyJobDetail): Form {
  return {
    title: j.title,
    category: j.categoryId ?? '',
    jobType: j.jobType,
    vacancies: String(j.vacancies ?? 1),
    workFromHome: j.workFromHome,
    city: j.cityId ?? '',
    area: j.areaId ?? '',
    address: j.address ?? '',
    paymentType: j.salary.paymentType,
    salaryMin: j.salary.min != null ? String(j.salary.min) : '',
    salaryMax: j.salary.max != null ? String(j.salary.max) : '',
    negotiable: Boolean(j.salary.negotiable),
    expMin: String(j.experience?.min ?? 0),
    expMax: j.experience?.max != null ? String(j.experience.max) : '',
    fresherAllowed: Boolean(j.experience?.fresherAllowed),
    education: j.education ?? '',
    skills: j.skills,
    products: j.products,
    description: j.description,
    contactNumber: local10(j.contactNumber),
    whatsappNumber: local10(j.whatsappNumber),
    deadline: j.deadline ? j.deadline.slice(0, 10) : '',
  };
}

type Loaded = { kind: 'new'; company: EmployerProfile | null } | { kind: 'edit'; job: MyJobDetail };

function freshForm(company: EmployerProfile | null, mobile: string | undefined): Form {
  if (!company) return EMPTY;
  return {
    ...EMPTY,
    city: company.city?.id ?? '',
    area: company.area?.id ?? '',
    address: company.address ?? '',
    products: company.products,
    contactNumber: local10(mobile),
  };
}

export function JobEditor({ jobId, categories, cities, skills, products, education }: Props) {
  const { locale, dict } = useI18n();
  const { authRequest, user } = useAuth();
  const router = useRouter();
  const t = dict.jobForm;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [areas, setAreas] = useState<{ cityId: string; items: Location[] }>({ cityId: '', items: [] });
  const [busy, setBusy] = useState<'draft' | 'submit' | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [duplicateOf, setDuplicateOf] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    const load = jobId
      ? authRequest<MyJobDetail>(`/me/jobs/${jobId}`).then((job) => {
          if (!alive) return;
          setLoaded({ kind: 'edit', job });
          setForm(toForm(job));
        })
      : authRequest<EmployerProfile | null>('/me/employer-profile').then((company) => {
          if (!alive) return;
          setLoaded({ kind: 'new', company });
          setForm(freshForm(company, user?.mobile));
        });
    load.catch((err) => {
      if (alive) setLoadError(errorText(err, dict));
    });
    return () => {
      alive = false;
    };
  }, [authRequest, dict, jobId, user?.mobile]);

  useEffect(() => {
    if (!form.city) return;
    const controller = new AbortController();
    apiRequest<Location[]>(`/locations?type=area&parent=${form.city}`, { signal: controller.signal })
      .then(({ data }) => setAreas({ cityId: form.city, items: data }))
      .catch(() => {});
    return () => controller.abort();
  }, [form.city]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  function body() {
    return {
      title: form.title.trim(),
      category: form.category,
      city: form.city,
      area: form.area || null,
      address: form.address.trim() || null,
      salary: { min: num(form.salaryMin), max: num(form.salaryMax), paymentType: form.paymentType, negotiable: form.negotiable },
      experience: { min: Number(form.expMin || 0), max: num(form.expMax), fresherAllowed: form.fresherAllowed },
      education: form.education || null,
      jobType: form.jobType,
      workFromHome: form.workFromHome,
      vacancies: Number(form.vacancies || 1),
      skills: form.skills,
      products: form.products,
      description: form.description.trim(),
      contactNumber: form.contactNumber.trim(),
      whatsappNumber: form.whatsappNumber.trim() || null,
      deadline: form.deadline || null,
    };
  }

  function localErrors() {
    const out: Record<string, string> = {};
    if (form.title.trim().length < 3) out.title = t.required;
    if (!form.category) out.category = t.required;
    if (!form.city) out.city = t.required;
    if (form.description.trim().length < 20) out.description = t.descriptionShort;
    if (!form.contactNumber.trim()) out.contactNumber = t.required;
    if (!form.negotiable && !form.salaryMin.trim() && !form.salaryMax.trim()) out.salary = t.salaryNeeded;
    return out;
  }

  async function save(intent: 'draft' | 'submit') {
    const local = localErrors();
    setErrors(local);
    setDuplicateOf(null);
    if (Object.keys(local).length) {
      setMessage({ ok: false, text: dict.errors.VALIDATION_ERROR });
      return;
    }
    setBusy(intent);
    setMessage(null);
    let saved: MyJobDetail | null = null;
    try {
      let sentForReview = false;
      if (loaded?.kind === 'edit') {
        saved = await authRequest<MyJobDetail>(`/me/jobs/${loaded.job.id}`, { method: 'PUT', body: body() });
        sentForReview = saved.status === 'pending' && loaded.job.status === 'approved';
      } else {
        saved = await authRequest<MyJobDetail>('/me/jobs', { method: 'POST', body: body() });
      }
      let job = saved;
      if (intent === 'submit' && job.canSubmit) {
        job = await authRequest<MyJobDetail>(`/me/jobs/${job.id}/submit`, { method: 'POST' });
      }
      const text =
        job.status === 'approved' && intent === 'submit' && loaded?.kind !== 'edit'
          ? t.publishedNow
          : sentForReview
            ? t.sentForReview
            : job.status === 'pending' && intent === 'submit'
              ? t.submitted
              : job.status === 'draft'
                ? t.draftSaved
                : t.saved;
      setFlash(text);
      setErrors({});
      setMessage(null);
      if (loaded?.kind === 'edit') {
        setLoaded({ kind: 'edit', job });
        setForm(toForm(job));
      } else if (loaded) {
        setForm(freshForm(loaded.company, user?.mobile));
      }
      router.push(`/${locale}/account/jobs`);
    } catch (err) {
      if (saved && loaded?.kind === 'new') {
        setLoaded({ kind: 'edit', job: saved });
        window.history.replaceState(null, '', `/${locale}/account/jobs/${saved.id}/edit`);
      }
      if (err instanceof ApiError && err.code === 'DUPLICATE_JOB') {
        const details = err.details as { jobId?: string } | undefined;
        setDuplicateOf(details?.jobId ?? null);
      }
      setErrors(fieldErrors(err));
      setMessage({ ok: false, text: errorText(err, dict) });
    } finally {
      setBusy(null);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const status = loaded?.kind === 'edit' ? loaded.job.status : 'draft';
    save(status === 'draft' || status === 'rejected' ? 'submit' : 'draft');
  }

  if (loadError) return <p className="alert" role="alert">{loadError}</p>;
  if (!loaded) return <div className={`skeleton ${styles.bodySkeleton}`} />;

  if (loaded.kind === 'new' && !loaded.company) {
    return (
      <section className={styles.panel}>
        <h1>{t.newTitle}</h1>
        <p>{t.needCompany}</p>
        <Link href={`/${locale}/account/company?next=${encodeURIComponent(`/${locale}/account/jobs/new`)}`} className="btn btn-primary">{dict.employer.createCompany}</Link>
      </section>
    );
  }

  if (loaded.kind === 'edit' && !loaded.job.canEdit) {
    return (
      <section className={styles.panel}>
        <h1>{loaded.job.title}</h1>
        <p>{t.notEditable}</p>
        <Link href={`/${locale}/account/jobs`} className="btn btn-outline">{dict.myJobs.back}</Link>
      </section>
    );
  }

  const status = loaded.kind === 'edit' ? loaded.job.status : 'draft';
  const canSubmit = status === 'draft' || status === 'rejected';
  const areaItems = areas.cityId === form.city ? areas.items : [];
  const opt = (items: MasterItem[]) => items.map((i) => ({ value: i.slug, label: localName(i.name, locale) }));
  const err = (key: string) => errors[key] && <span className={styles.fieldError}>{errors[key]}</span>;

  return (
    <>
      <header className={styles.panel}>
        <h1>{loaded.kind === 'edit' ? t.editTitle : t.newTitle}</h1>
        <p className="muted">{status === 'approved' ? t.liveEditNote : t.reviewNote}</p>
        {loaded.kind === 'edit' && loaded.job.rejectionReason && (
          <p className="alert">{loaded.job.rejectionReason}</p>
        )}
      </header>

      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <section className={styles.section}>
          <h2>{t.basics}</h2>
          <label className="field">
            {t.title}
            <input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={100} placeholder={t.titlePlaceholder} required aria-invalid={!!errors.title} />
            {err('title')}
          </label>
          <div className={styles.grid3}>
            <label className="field">
              {t.category}
              <select className="select" value={form.category} onChange={(e) => set('category', e.target.value)} required aria-invalid={!!errors.category}>
                <option value="">{t.chooseCategory}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{localName(c.name, locale)}</option>)}
              </select>
              {err('category')}
            </label>
            <label className="field">
              {t.jobType}
              <select className="select" value={form.jobType} onChange={(e) => set('jobType', e.target.value)}>
                {JOB_TYPES.map((j) => <option key={j} value={j}>{dict.enums.jobType[j]}</option>)}
              </select>
            </label>
            <label className="field">
              {t.vacancies}
              <input className="input" type="number" min={1} max={500} inputMode="numeric" value={form.vacancies} onChange={(e) => set('vacancies', e.target.value)} aria-invalid={!!errors.vacancies} />
              {err('vacancies')}
            </label>
          </div>
          <label className="check">
            <input type="checkbox" checked={form.workFromHome} onChange={(e) => set('workFromHome', e.target.checked)} />
            {t.workFromHome}
          </label>
        </section>

        <section className={styles.section}>
          <h2>{t.place}</h2>
          <div className={styles.grid2}>
            <label className="field">
              {t.city}
              <select className="select" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value, area: '' }))} required aria-invalid={!!errors.city}>
                <option value="">{dict.company.chooseCity}</option>
                {cities.map((c) => <option key={c.id} value={c.id}>{localName(c.name, locale)}</option>)}
              </select>
              {err('city')}
            </label>
            <label className="field">
              {t.area}
              <select className="select" value={form.area} onChange={(e) => set('area', e.target.value)} disabled={!form.city} aria-invalid={!!errors.area}>
                <option value="">{dict.company.anyArea}</option>
                {areaItems.map((a) => <option key={a.id} value={a.id}>{localName(a.name, locale)}</option>)}
              </select>
              {err('area')}
            </label>
          </div>
          <label className="field">
            {t.address}
            <input className="input" value={form.address} onChange={(e) => set('address', e.target.value)} maxLength={300} />
          </label>
        </section>

        <section className={styles.section}>
          <h2>{t.salary}</h2>
          <div className={styles.grid3}>
            <label className="field">
              {t.paymentType}
              <select className="select" value={form.paymentType} onChange={(e) => set('paymentType', e.target.value)}>
                {PAYMENT_TYPES.map((p) => <option key={p} value={p}>{dict.enums.paymentType[p]}</option>)}
              </select>
            </label>
            <label className="field">
              {t.salaryMin}
              <input className="input" type="number" min={0} inputMode="numeric" value={form.salaryMin} onChange={(e) => set('salaryMin', e.target.value)} aria-invalid={!!errors.salary} />
            </label>
            <label className="field">
              {t.salaryMax}
              <input className="input" type="number" min={0} inputMode="numeric" value={form.salaryMax} onChange={(e) => set('salaryMax', e.target.value)} aria-invalid={!!errors.salary} />
            </label>
          </div>
          {errors.salary && <p className={styles.fieldError}>{errors.salary}</p>}
          <label className="check">
            <input type="checkbox" checked={form.negotiable} onChange={(e) => set('negotiable', e.target.checked)} />
            {t.negotiable}
          </label>
        </section>

        <section className={styles.section}>
          <h2>{t.requirements}</h2>
          <div className={styles.grid3}>
            <label className="field">
              {t.expMin}
              <input className="input" type="number" min={0} max={60} inputMode="numeric" value={form.expMin} onChange={(e) => set('expMin', e.target.value)} aria-invalid={!!errors.experience} />
            </label>
            <label className="field">
              {t.expMax}
              <input className="input" type="number" min={0} max={60} inputMode="numeric" value={form.expMax} onChange={(e) => set('expMax', e.target.value)} aria-invalid={!!errors.experience} />
            </label>
            <label className="field">
              {t.education}
              <select className="select" value={form.education} onChange={(e) => set('education', e.target.value)}>
                <option value="">{t.anyEducation}</option>
                {education.map((ed) => <option key={ed.slug} value={ed.slug}>{localName(ed.name, locale)}</option>)}
              </select>
            </label>
          </div>
          {errors.experience && <p className={styles.fieldError}>{errors.experience}</p>}
          <label className="check">
            <input type="checkbox" checked={form.fresherAllowed} onChange={(e) => set('fresherAllowed', e.target.checked)} />
            {t.fresherAllowed}
          </label>
          <CheckGroup legend={t.skills} options={opt(skills)} values={form.skills} onChange={(v) => set('skills', v)} max={20} error={errors.skills} />
          <CheckGroup legend={t.products} options={opt(products)} values={form.products} onChange={(v) => set('products', v)} max={20} error={errors.products} />
          <label className="field">
            {t.description}
            <textarea className={`input ${styles.textarea}`} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={5000} required aria-invalid={!!errors.description} />
            <span className="subtle">{errors.description ? <span className={styles.fieldError}>{errors.description}</span> : t.descriptionHint}</span>
          </label>
        </section>

        <section className={styles.section}>
          <h2>{t.contact}</h2>
          <div className={styles.grid2}>
            <label className="field">
              {t.contactNumber}
              <input className="input" type="tel" inputMode="numeric" value={form.contactNumber} onChange={(e) => set('contactNumber', e.target.value.replace(/[^\d +]/g, ''))} maxLength={16} required aria-invalid={!!errors.contactNumber} />
              <span className="subtle">{errors.contactNumber ? <span className={styles.fieldError}>{errors.contactNumber}</span> : t.contactHint}</span>
            </label>
            <label className="field">
              {t.whatsappNumber}
              <input className="input" type="tel" inputMode="numeric" value={form.whatsappNumber} onChange={(e) => set('whatsappNumber', e.target.value.replace(/[^\d +]/g, ''))} maxLength={16} aria-invalid={!!errors.whatsappNumber} />
              <span className="subtle">{errors.whatsappNumber ? <span className={styles.fieldError}>{errors.whatsappNumber}</span> : t.whatsappHint}</span>
            </label>
          </div>
          <label className="field">
            {t.deadline}
            <input className="input" type="date" value={form.deadline} onChange={(e) => set('deadline', e.target.value)} aria-invalid={!!errors.deadline} />
            <span className="subtle">{errors.deadline ? <span className={styles.fieldError}>{errors.deadline}</span> : t.deadlineHint}</span>
          </label>
        </section>

        <div className={styles.actions}>
          {canSubmit ? (
            <>
              <button type="submit" className="btn btn-primary btn-lg" disabled={busy !== null}>{busy === 'submit' ? t.saving : t.submit}</button>
              <button type="button" className="btn btn-outline btn-lg" onClick={() => save('draft')} disabled={busy !== null}>{busy === 'draft' ? t.saving : t.saveDraft}</button>
            </>
          ) : (
            <button type="submit" className="btn btn-primary btn-lg" disabled={busy !== null}>{busy ? t.saving : t.saveChanges}</button>
          )}
          {message && <p className={message.ok ? styles.success : 'alert'} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
          {duplicateOf && <Link href={`/${locale}/account/jobs/${duplicateOf}/edit`} className="btn-link">{t.openDuplicate}</Link>}
        </div>
      </form>
    </>
  );
}
