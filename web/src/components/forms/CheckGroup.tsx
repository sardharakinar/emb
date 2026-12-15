'use client';

import styles from '@/components/account/Account.module.scss';

type Option = { value: string; label: string };

export function CheckGroup({ legend, options, values, onChange, max, error }: { legend: string; options: Option[]; values: string[]; onChange: (next: string[]) => void; max?: number; error?: string }) {
  const full = max != null && values.length >= max;
  return (
    <fieldset className={styles.checkGrid}>
      <legend>{legend}</legend>
      {options.map((o) => {
        const checked = values.includes(o.value);
        return (
          <label key={o.value} className="check">
            <input
              type="checkbox"
              checked={checked}
              disabled={!checked && full}
              onChange={() => onChange(checked ? values.filter((v) => v !== o.value) : [...values, o.value])}
            />
            {o.label}
          </label>
        );
      })}
      {error && <p className={styles.fieldError}>{error}</p>}
    </fieldset>
  );
}
