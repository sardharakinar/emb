'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { localName } from '@/lib/i18n/format';
import { errorText, fieldErrors } from '@/lib/errors';
import { CheckGroup } from '@/components/forms/CheckGroup';
import type { MasterItem, WorkerProfile } from '@/types/api';
import styles from './Account.module.scss';

const DESIGN_CATEGORIES = ['punching', 'digitizing', 'sketching', 'hand-work-design', 'print-design'] as const;
const RATE_PER = ['design', 'piece', 'day', 'month'] as const;
const AVAILABILITY = ['available', 'open-to-freelance', 'not-available'] as const;

type Form = { designCategories: string[]; software: string[]; products: string[]; headline: string; ratePer: string; amount: string; maxAmount: string; availability: string; isListed: boolean };

const num = (v: string) => (v.trim() === '' ? null : Number(v));

function toForm(p: WorkerProfile): Form {
  const d = p.designer;
  return {
    designCategories: d?.designCategories ?? [],
    software: d?.software ?? p.software,
    products: d?.products ?? [],
    headline: d?.headline ?? '',
    ratePer: d?.rate?.per ?? '',
    amount: d?.rate?.amount != null ? String(d.rate.amount) : '',
    maxAmount: d?.rate?.maxAmount != null ? String(d.rate.maxAmount) : '',
    availability: d?.availability ?? p.availability,
    isListed: d?.isListed ?? true,
  };
}

export function DesignerEditor({ software, products }: { software: MasterItem[]; products: MasterItem[] }) {
  const { locale, dict } = useI18n();
  const { authRequest } = useAuth();
  const t = dict.designerListing;
  const [profile, setProfile] = useState<WorkerProfile | null | undefined>(undefined);
  const [form, setForm] = useState<Form | null>(null);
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

  if (profile === undefined) return <div className={`skeleton ${styles.bodySkeleton}`} />;

  if (!profile || !form) {
    return (
      <div className={styles.panel}>
        <h1>{t.title}</h1>
        <p>{t.needProfile}</p>
        <Link href={`/${locale}/account/profile`} className="btn btn-primary">{dict.account.createProfile}</Link>
        {message && <p className="alert">{message.text}</p>}
      </div>
    );
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));
  const opt = (items: MasterItem[]) => items.map((i) => ({ value: i.slug, label: localName(i.name, locale) }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    if (!form.designCategories.length) {
      setErrors({ designCategories: dict.profile.required });
      setMessage({ ok: false, text: dict.errors.VALIDATION_ERROR });
      return;
    }
    setBusy(true);
    setMessage(null);
    setErrors({});
    try {
      const saved = await authRequest<WorkerProfile>('/me/designer-listing', {
        method: 'PUT',
        body: {
          designCategories: form.designCategories,
          software: form.software,
          products: form.products,
          headline: form.headline.trim() || null,
          rate: form.ratePer ? { amount: num(form.amount), maxAmount: num(form.maxAmount), per: form.ratePer } : null,
          availability: form.availability,
          isListed: form.isListed,
        },
      });
      setProfile(saved);
      setForm(toForm(saved));
      setMessage({ ok: true, text: t.saved });
    } catch (err) {
      setErrors(fieldErrors(err));
      setMessage({ ok: false, text: errorText(err, dict) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className={styles.panel}>
        <h1>{t.title}</h1>
        <p className="muted">{t.intro}</p>
        {profile.designer?.isListed && <Link href={`/${locale}/designer/${profile.designer.id}`}>{t.viewPublic} →</Link>}
      </header>
      <form className={styles.form} onSubmit={submit} noValidate>
        <section className={styles.section}>
          <label className="check">
            <input type="checkbox" checked={form.isListed} onChange={(e) => set('isListed', e.target.checked)} />
            <strong>{t.listed}</strong>
          </label>
          <CheckGroup
            legend={t.designCategories}
            options={DESIGN_CATEGORIES.map((c) => ({ value: c, label: dict.enums.designCategory[c] }))}
            values={form.designCategories}
            onChange={(v) => set('designCategories', v)}
            error={errors.designCategories}
          />
          <label className="field">
            {t.headline}
            <input className="input" value={form.headline} onChange={(e) => set('headline', e.target.value)} maxLength={120} placeholder={t.headlinePlaceholder} />
          </label>
          <CheckGroup legend={t.software} options={opt(software)} values={form.software} onChange={(v) => set('software', v)} error={errors.software} />
          <CheckGroup legend={t.products} options={opt(products)} values={form.products} onChange={(v) => set('products', v)} error={errors.products} />
          <div className={styles.grid3}>
            <label className="field">
              {t.ratePer}
              <select className="select" value={form.ratePer} onChange={(e) => set('ratePer', e.target.value)}>
                <option value="">{t.noRate}</option>
                {RATE_PER.map((r) => <option key={r} value={r}>{dict.enums.ratePer[r]}</option>)}
              </select>
            </label>
            <label className="field">
              {t.rateAmount}
              <input className="input" type="number" min={0} value={form.amount} onChange={(e) => set('amount', e.target.value)} disabled={!form.ratePer} />
            </label>
            <label className="field">
              {t.rateMax}
              <input className="input" type="number" min={0} value={form.maxAmount} onChange={(e) => set('maxAmount', e.target.value)} disabled={!form.ratePer} aria-invalid={!!errors.rate} />
            </label>
          </div>
          {errors.rate && <p className={styles.fieldError}>{errors.rate}</p>}
          <label className="field">
            {t.availability}
            <select className="select" value={form.availability} onChange={(e) => set('availability', e.target.value)}>
              {AVAILABILITY.map((a) => <option key={a} value={a}>{dict.enums.availability[a]}</option>)}
            </select>
          </label>
          <p className="subtle">{t.portfolioNote}</p>
        </section>
        <div className={styles.actions}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? dict.profile.saving : t.save}</button>
          {message && <p className={message.ok ? styles.success : 'alert'} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
        </div>
      </form>
    </>
  );
}
