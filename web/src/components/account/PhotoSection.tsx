'use client';

import { useState, type ChangeEvent } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { interpolate } from '@/lib/i18n/format';
import { errorText } from '@/lib/errors';
import { uploadImage } from '@/lib/upload';
import { Icon } from '@/components/ui/Icon';
import type { StoredFile, WorkerProfile } from '@/types/api';
import styles from './Account.module.scss';

function ReviewBadge({ file }: { file: StoredFile }) {
  const { dict } = useI18n();
  if (file.moderation === 'pending') return <span className="chip chip-featured">{dict.profile.pendingReview}</span>;
  if (file.moderation === 'removed') return <span className="chip chip-closed">{dict.profile.removedByAdmin}</span>;
  return null;
}

export function PhotoSection({ profile, onChange }: { profile: WorkerProfile; onChange: (p: WorkerProfile) => void }) {
  const { dict } = useI18n();
  const { authRequest } = useAuth();
  const t = dict.profile;
  const [busy, setBusy] = useState<'photo' | 'portfolio' | string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [caption, setCaption] = useState('');

  async function onFile(e: ChangeEvent<HTMLInputElement>, kind: 'profile-photo' | 'portfolio') {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(kind === 'portfolio' ? 'portfolio' : 'photo');
    setError(null);
    try {
      const result = await uploadImage<WorkerProfile>(authRequest, file, kind, kind === 'portfolio' ? caption.trim() : undefined);
      onChange(result.profile);
      setCaption('');
    } catch (err) {
      setError(errorText(err, dict));
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    if (!window.confirm(t.removeConfirm)) return;
    setBusy(id);
    setError(null);
    try {
      onChange(await authRequest<WorkerProfile>(`/me/portfolio/${id}`, { method: 'DELETE' }));
    } catch (err) {
      setError(errorText(err, dict));
    } finally {
      setBusy(null);
    }
  }

  const full = profile.portfolio.length >= profile.portfolioLimit;

  return (
    <>
      <section className={styles.section}>
        <h2>{t.photo}</h2>
        <div className={styles.photoRow}>
          {profile.photo ? (
            <img src={profile.photo.url} alt="" className={styles.avatar} width={96} height={96} decoding="async" />
          ) : (
            <span className={styles.avatar} aria-hidden="true"><Icon name="user" size={36} /></span>
          )}
          <div className={styles.form}>
            <p className="subtle">{t.photoHint}</p>
            {profile.photo && <ReviewBadge file={profile.photo} />}
            <label className={`btn btn-outline ${styles.fileLabel}`} aria-disabled={busy !== null}>
              {busy === 'photo' ? t.uploading : profile.photo ? t.changePhoto : t.addPhoto}
              <input className={styles.fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onFile(e, 'profile-photo')} disabled={busy !== null} />
            </label>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <h2>{t.portfolio}</h2>
        <p className="subtle">{interpolate(t.portfolioHint, { max: profile.portfolioLimit })}</p>
        {profile.portfolio.length > 0 && (
          <div className={styles.gallery}>
            {profile.portfolio.map((f) => (
              <figure key={f.id}>
                <img src={f.url} alt={f.caption || ''} width={f.width ?? undefined} height={f.height ?? undefined} loading="lazy" decoding="async" />
                <figcaption>
                  {f.caption && <span>{f.caption}</span>}
                  <ReviewBadge file={f} />
                  <button type="button" className="btn-link" onClick={() => remove(f.id)} disabled={busy !== null}>{t.remove}</button>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
        {!full && (
          <div className={styles.grid2}>
            <label className="field">
              {t.caption}
              <input className="input" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={140} />
            </label>
            <label className={`btn btn-primary ${styles.fileLabel} ${styles.alignEnd}`} aria-disabled={busy !== null}>
              {busy === 'portfolio' ? t.uploading : t.addPortfolio}
              <input className={styles.fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onFile(e, 'portfolio')} disabled={busy !== null} />
            </label>
          </div>
        )}
        {error && <p className="alert" role="alert">{error}</p>}
      </section>
    </>
  );
}
