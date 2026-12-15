'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { apiRequest } from '@/lib/api/client';
import { localName } from '@/lib/i18n/format';
import { errorText, fieldErrors } from '@/lib/errors';
import { CheckGroup } from '@/components/forms/CheckGroup';
import type { Category, Location, MasterItem, WorkerProfile } from '@/types/api';
import { PhotoSection } from './PhotoSection';
import styles from './Account.module.scss';

const JOB_TYPES = ['full-time', 'part-time', 'work-from-home', 'freelance', 'per-design', 'contract'] as const;
const PAYMENT_TYPES = ['monthly', 'weekly', 'daily', 'per-piece', 'per-design', 'contract'] as const;
const AVAILABILITY = ['available', 'open-to-freelance', 'not-available'] as const;

type Props = { categories: Category[]; cities: Location[]; skills: MasterItem[]; software: MasterItem[] };

type Form = {
  fullName: string;
  whatsapp: string;
  city: string;
  area: string;
  isFresher: boolean;
  experienceYears: string;
  categories: string[];
  skills: string[];
  software: string[];
  salaryMin: string;
  salaryMax: string;
  paymentType: string;
  jobTypes: string[];
  availability: string;
  about: string;
};

const EMPTY: Form = {
  fullName: '', whatsapp: '', city: '', area: '', isFresher: true, experienceYears: '0', categories: [], skills: [], software: [],
  salaryMin: '', salaryMax: '', paymentType: '', jobTypes: [], availability: 'available', about: '',
};

function toForm(p: WorkerProfile): Form {
  return {
    fullName: p.fullName,
    whatsapp: p.whatsapp ? p.whatsapp.replace(/^\+91/, '') : '',
    city: p.city?.id ?? '',
    area: p.area?.id ?? '',
    isFresher: p.isFresher,
    experienceYears: String(p.experienceYears ?? 0),
    categories: p.categories.map((c) => c.id),
    skills: p.skills,
    software: p.software,
    salaryMin: p.expectedSalary?.min != null ? String(p.expectedSalary.min) : '',
    salaryMax: p.expectedSalary?.max != null ? String(p.expectedSalary.max) : '',
    paymentType: p.expectedSalary?.paymentType ?? '',
    jobTypes: p.jobTypes,
    availability: p.availability,
    about: p.about ?? '',
  };
}

const num = (v: string) => (v.trim() === '' ? null : Number(v));

export function ProfileEditor({ categories, cities, skills, software }: Props) {
  const { locale, dict } = useI18n();
  const { authRequest } = useAuth();
  const router = useRouter();
  const t = dict.profile;
  const [profile, setProfile] = useState<WorkerProfile | null | undefined>(undefined);
  const [form, setForm] = useState<Form>(EMPTY);
  const [areas, setAreas] = useState<{ cityId: string; items: Location[] }>({ cityId: '', items: [] });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    authRequest<WorkerProfile | null>('/me/worker-profile')
      .then((p) => {
        setProfile(p);
        if (p) setForm(toForm(p));
      })
      .catch((err) => {
        setProfile(null);
        setMessage({ ok: false, text: errorText(err, dict) });
      });
  }, [authRequest, dict]);

  useEffect(() => {
    if (!form.city) return;
    const controller = new AbortController();
    apiRequest<Location[]>(`/locations?type=area&parent=${form.city}`, { signal: controller.signal })
      .then(({ data }) => setAreas({ cityId: form.city, items: data }))
      .catch(() => {});
    return () => controller.abort();
  }, [form.city]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (form.fullName.trim().length < 2) local.fullName = t.required;
    if (!form.city) local.city = t.required;
    setErrors(local);
    if (Object.keys(local).length) {
      setMessage({ ok: false, text: dict.errors.VALIDATION_ERROR });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const saved = await authRequest<WorkerProfile>('/me/worker-profile', {
        method: 'PUT',
        body: {
          fullName: form.fullName.trim(),
          whatsapp: form.whatsapp.trim() || null,
          city: form.city,
          area: form.area || null,
          isFresher: form.isFresher,
          experienceYears: form.isFresher ? 0 : Number(form.experienceYears || 0),
          categories: form.categories,
          skills: form.skills,
          software: form.software,
          expectedSalary: form.paymentType ? { min: num(form.salaryMin), max: num(form.salaryMax), paymentType: form.paymentType } : null,
          jobTypes: form.jobTypes,
          availability: form.availability,
          about: form.about.trim() || null,
        },
      });
      const wasNew = !profile;
      setProfile(saved);
      setForm(toForm(saved));
      setMessage({ ok: true, text: t.saved });
      const next = new URLSearchParams(window.location.search).get('next');
      if (wasNew && next && next.startsWith(`/${locale}/`) && !next.startsWith('//')) router.push(next);
    } catch (err) {
      setErrors(fieldErrors(err));
      setMessage({ ok: false, text: errorText(err, dict) });
    } finally {
      setBusy(false);
    }
  }

  if (profile === undefined) return <div className={`skeleton ${styles.bodySkeleton}`} />;

  const areaItems = areas.cityId === form.city ? areas.items : [];
  const opt = (items: MasterItem[] | Category[]) => items.map((i) => ({ value: 'type' in i ? i.slug : i.id, label: localName(i.name, locale) }));

  return (
    <>
      <header className={styles.panel}>
        <h1>{t.title}</h1>
        <p className="muted">{t.intro}</p>
      </header>

      <form className={styles.form} onSubmit={submit} noValidate>
        <section className={styles.section}>
          <h2>{t.basics}</h2>
          <div className={styles.grid2}>
            <label className="field">
              {t.fullName}
              <input className="input" value={form.fullName} onChange={(e) => set('fullName', e.target.value)} maxLength={80} autoComplete="name" required aria-invalid={!!errors.fullName} />
              {errors.fullName && <span className={styles.fieldError}>{errors.fullName}</span>}
            </label>
            <label className="field">
              {t.whatsapp}
              <input className="input" type="tel" inputMode="numeric" value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value.replace(/[^\d +]/g, ''))} maxLength={16} aria-invalid={!!errors.whatsapp} />
              <span className="subtle">{errors.whatsapp ? <span className={styles.fieldError}>{errors.whatsapp}</span> : t.whatsappHint}</span>
            </label>
            <label className="field">
              {t.city}
              <select className="select" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value, area: '' }))} required aria-invalid={!!errors.city}>
                <option value="">{t.chooseCity}</option>
                {cities.map((c) => <option key={c.id} value={c.id}>{localName(c.name, locale)}</option>)}
              </select>
              {errors.city && <span className={styles.fieldError}>{errors.city}</span>}
            </label>
            <label className="field">
              {t.area}
              <select className="select" value={form.area} onChange={(e) => set('area', e.target.value)} disabled={!form.city}>
                <option value="">{t.anyArea}</option>
                {areaItems.map((a) => <option key={a.id} value={a.id}>{localName(a.name, locale)}</option>)}
                {form.area && !areaItems.some((a) => a.id === form.area) && profile?.area && <option value={profile.area.id}>{localName(profile.area.name, locale)}</option>}
              </select>
              {errors.area && <span className={styles.fieldError}>{errors.area}</span>}
            </label>
          </div>

          <fieldset className={styles.checkGrid}>
            <legend>{t.experience}</legend>
            <label className="check">
              <input type="radio" name="exp" checked={form.isFresher} onChange={() => set('isFresher', true)} />
              {t.fresher}
            </label>
            <label className="check">
              <input type="radio" name="exp" checked={!form.isFresher} onChange={() => set('isFresher', false)} />
              {t.experienced}
            </label>
          </fieldset>
          {!form.isFresher && (
            <label className="field">
              {t.years}
              <input className="input" type="number" min={0} max={60} value={form.experienceYears} onChange={(e) => set('experienceYears', e.target.value)} />
            </label>
          )}
        </section>

        <section className={styles.section}>
          <h2>{t.work}</h2>
          <CheckGroup legend={t.categories} options={opt(categories)} values={form.categories} onChange={(v) => set('categories', v)} max={5} error={errors.categories} />
          <CheckGroup legend={t.skills} options={opt(skills)} values={form.skills} onChange={(v) => set('skills', v)} error={errors.skills} />
          <CheckGroup legend={t.software} options={opt(software)} values={form.software} onChange={(v) => set('software', v)} error={errors.software} />
          <CheckGroup legend={t.jobTypes} options={JOB_TYPES.map((j) => ({ value: j, label: dict.enums.jobType[j] }))} values={form.jobTypes} onChange={(v) => set('jobTypes', v)} />

          <div className={styles.grid3}>
            <label className="field">
              {t.expectedSalary}
              <select className="select" value={form.paymentType} onChange={(e) => set('paymentType', e.target.value)}>
                <option value="">{t.noSalary}</option>
                {PAYMENT_TYPES.map((p) => <option key={p} value={p}>{dict.enums.paymentType[p]}</option>)}
              </select>
            </label>
            <label className="field">
              {t.salaryMin}
              <input className="input" type="number" min={0} inputMode="numeric" value={form.salaryMin} onChange={(e) => set('salaryMin', e.target.value)} disabled={!form.paymentType} />
            </label>
            <label className="field">
              {t.salaryMax}
              <input className="input" type="number" min={0} inputMode="numeric" value={form.salaryMax} onChange={(e) => set('salaryMax', e.target.value)} disabled={!form.paymentType} aria-invalid={!!errors.expectedSalary} />
            </label>
          </div>
          {errors.expectedSalary && <p className={styles.fieldError}>{errors.expectedSalary}</p>}

          <label className="field">
            {t.availability}
            <select className="select" value={form.availability} onChange={(e) => set('availability', e.target.value)}>
              {AVAILABILITY.map((a) => <option key={a} value={a}>{dict.enums.availability[a]}</option>)}
            </select>
          </label>

          <label className="field">
            {t.about}
            <textarea className={`input ${styles.textarea}`} value={form.about} onChange={(e) => set('about', e.target.value)} maxLength={1000} />
            <span className="subtle">{t.aboutHint}</span>
          </label>
        </section>

        <div className={styles.actions}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? t.saving : t.save}</button>
          {message && <p className={message.ok ? styles.success : 'alert'} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
        </div>
      </form>

      {profile ? <PhotoSection profile={profile} onChange={setProfile} /> : <p className="alert alert-info">{t.saveFirst}</p>}
    </>
  );
}
