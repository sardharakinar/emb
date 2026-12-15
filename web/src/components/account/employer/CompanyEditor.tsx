'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { apiRequest } from '@/lib/api/client';
import { localName } from '@/lib/i18n/format';
import { errorText, fieldErrors } from '@/lib/errors';
import { uploadImage } from '@/lib/upload';
import { CheckGroup } from '@/components/forms/CheckGroup';
import { Icon } from '@/components/ui/Icon';
import type { EmployerProfile, Location, MasterItem } from '@/types/api';
import styles from '../Account.module.scss';

type Form = {
  companyName: string;
  ownerName: string;
  gstNumber: string;
  address: string;
  city: string;
  area: string;
  machineCount: string;
  products: string[];
  about: string;
};

const EMPTY: Form = { companyName: '', ownerName: '', gstNumber: '', address: '', city: '', area: '', machineCount: '', products: [], about: '' };

function toForm(p: EmployerProfile): Form {
  return {
    companyName: p.companyName,
    ownerName: p.ownerName ?? '',
    gstNumber: p.gstNumber ?? '',
    address: p.address ?? '',
    city: p.city?.id ?? '',
    area: p.area?.id ?? '',
    machineCount: p.machineCount != null ? String(p.machineCount) : '',
    products: p.products,
    about: p.about ?? '',
  };
}

export function CompanyEditor({ cities, products }: { cities: Location[]; products: MasterItem[] }) {
  const { locale, dict } = useI18n();
  const { authRequest } = useAuth();
  const router = useRouter();
  const t = dict.company;
  const [profile, setProfile] = useState<EmployerProfile | null | undefined>(undefined);
  const [form, setForm] = useState<Form>(EMPTY);
  const [areas, setAreas] = useState<{ cityId: string; items: Location[] }>({ cityId: '', items: [] });
  const [busy, setBusy] = useState<'save' | 'logo' | 'verify' | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sideMessage, setSideMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    authRequest<EmployerProfile | null>('/me/employer-profile')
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
    if (form.companyName.trim().length < 2) local.companyName = t.required;
    if (!form.city) local.city = t.required;
    setErrors(local);
    if (Object.keys(local).length) {
      setMessage({ ok: false, text: dict.errors.VALIDATION_ERROR });
      return;
    }
    setBusy('save');
    setMessage(null);
    try {
      const saved = await authRequest<EmployerProfile>('/me/employer-profile', {
        method: 'PUT',
        body: {
          companyName: form.companyName.trim(),
          ownerName: form.ownerName.trim() || null,
          gstNumber: form.gstNumber.trim() || null,
          address: form.address.trim() || null,
          city: form.city,
          area: form.area || null,
          machineCount: form.machineCount.trim() === '' ? null : Number(form.machineCount),
          products: form.products,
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
      setBusy(null);
    }
  }

  async function onLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('logo');
    setSideMessage(null);
    try {
      const result = await uploadImage<EmployerProfile>(authRequest, file, 'logo');
      setProfile(result.profile);
    } catch (err) {
      setSideMessage({ ok: false, text: errorText(err, dict) });
    } finally {
      setBusy(null);
    }
  }

  async function removeLogo() {
    if (!window.confirm(t.removeLogoConfirm)) return;
    setBusy('logo');
    setSideMessage(null);
    try {
      setProfile(await authRequest<EmployerProfile>('/me/employer-profile/logo', { method: 'DELETE' }));
    } catch (err) {
      setSideMessage({ ok: false, text: errorText(err, dict) });
    } finally {
      setBusy(null);
    }
  }

  async function requestVerification() {
    setBusy('verify');
    setSideMessage(null);
    try {
      const updated = await authRequest<EmployerProfile>('/me/verification', { method: 'POST', body: { gstNumber: form.gstNumber.trim() || null } });
      setProfile(updated);
      setForm(toForm(updated));
      setSideMessage({ ok: true, text: t.verification.requested });
    } catch (err) {
      const fields = fieldErrors(err);
      setSideMessage({ ok: false, text: fields.gstNumber ? t.verification.needGst : errorText(err, dict) });
    } finally {
      setBusy(null);
    }
  }

  if (profile === undefined) return <div className={`skeleton ${styles.bodySkeleton}`} />;

  const areaItems = areas.cityId === form.city ? areas.items : [];
  const verification = profile?.verification.status ?? 'none';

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
              {t.companyName}
              <input className="input" value={form.companyName} onChange={(e) => set('companyName', e.target.value)} maxLength={120} autoComplete="organization" required aria-invalid={!!errors.companyName} />
              {errors.companyName && <span className={styles.fieldError}>{errors.companyName}</span>}
            </label>
            <label className="field">
              {t.ownerName}
              <input className="input" value={form.ownerName} onChange={(e) => set('ownerName', e.target.value)} maxLength={80} autoComplete="name" />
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
              <select className="select" value={form.area} onChange={(e) => set('area', e.target.value)} disabled={!form.city} aria-invalid={!!errors.area}>
                <option value="">{t.anyArea}</option>
                {areaItems.map((a) => <option key={a.id} value={a.id}>{localName(a.name, locale)}</option>)}
                {form.area && !areaItems.some((a) => a.id === form.area) && profile?.area && <option value={profile.area.id}>{localName(profile.area.name, locale)}</option>}
              </select>
              {errors.area && <span className={styles.fieldError}>{errors.area}</span>}
            </label>
          </div>
          <label className="field">
            {t.address}
            <input className="input" value={form.address} onChange={(e) => set('address', e.target.value)} maxLength={300} autoComplete="street-address" />
          </label>
          <div className={styles.grid2}>
            <label className="field">
              {t.machineCount}
              <input className="input" type="number" min={0} max={10000} inputMode="numeric" value={form.machineCount} onChange={(e) => set('machineCount', e.target.value)} aria-invalid={!!errors.machineCount} />
            </label>
            <label className="field">
              {t.gstNumber}
              <input className="input" value={form.gstNumber} onChange={(e) => set('gstNumber', e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''))} maxLength={15} aria-invalid={!!errors.gstNumber} />
              <span className="subtle">{errors.gstNumber ? <span className={styles.fieldError}>{errors.gstNumber}</span> : t.gstHint}</span>
            </label>
          </div>
          <CheckGroup legend={t.products} options={products.map((p) => ({ value: p.slug, label: localName(p.name, locale) }))} values={form.products} onChange={(v) => set('products', v)} error={errors.products} />
          <label className="field">
            {t.about}
            <textarea className={`input ${styles.textarea}`} value={form.about} onChange={(e) => set('about', e.target.value)} maxLength={1000} />
            <span className="subtle">{t.aboutHint}</span>
          </label>
        </section>

        <div className={styles.actions}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy !== null}>{busy === 'save' ? t.saving : t.save}</button>
          {message && <p className={message.ok ? styles.success : 'alert'} role={message.ok ? 'status' : 'alert'}>{message.text}</p>}
        </div>
      </form>

      {!profile ? (
        <p className="alert alert-info">{t.saveFirst}</p>
      ) : (
        <>
          <section className={styles.section}>
            <h2>{t.logo}</h2>
            <div className={styles.photoRow}>
              {profile.logo ? (
                <img src={profile.logo.url} alt="" className={styles.avatar} width={96} height={96} decoding="async" />
              ) : (
                <span className={styles.avatar} aria-hidden="true"><Icon name="briefcase" size={36} /></span>
              )}
              <div className={styles.form}>
                <p className="subtle">{t.logoHint}</p>
                {profile.logo?.moderation === 'pending' && <span className="chip chip-featured">{dict.profile.pendingReview}</span>}
                {profile.logo?.moderation === 'removed' && <span className="chip chip-closed">{dict.profile.removedByAdmin}</span>}
                <div className={styles.inlineActions}>
                  <label className={`btn btn-outline ${styles.fileLabel}`} aria-disabled={busy !== null}>
                    {busy === 'logo' ? t.uploading : profile.logo ? t.changeLogo : t.addLogo}
                    <input className={styles.fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={onLogo} disabled={busy !== null} />
                  </label>
                  {profile.logo && <button type="button" className="btn-link" onClick={removeLogo} disabled={busy !== null}>{t.removeLogo}</button>}
                </div>
              </div>
            </div>
          </section>

          <section className={styles.section} id="verification">
            <h2>{t.verification.title}</h2>
            <p>
              <span className={`chip ${verification === 'verified' ? 'chip-approved' : verification === 'pending' ? 'chip-featured' : verification === 'rejected' ? 'chip-closed' : 'chip-soft'}`}>
                {dict.employer.verification[verification]}
              </span>
            </p>
            <p className="muted">{t.verification[`${verification}Text`]}</p>
            {profile.verification.note && <p className="alert alert-info">{profile.verification.note}</p>}
            {(verification === 'none' || verification === 'rejected') && (
              <button type="button" className="btn btn-primary" onClick={requestVerification} disabled={busy !== null}>
                {busy === 'verify' ? t.verification.requesting : t.verification.request}
              </button>
            )}
          </section>
          {sideMessage && <p className={sideMessage.ok ? styles.success : 'alert'} role={sideMessage.ok ? 'status' : 'alert'}>{sideMessage.text}</p>}
        </>
      )}
    </>
  );
}
