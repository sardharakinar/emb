import { AbstractControl, FormControl, FormGroup, Validators } from '@angular/forms';
import { ApiError } from '../core/api';
import { LocalizedName } from '../core/models';

export function nameGroup(name?: LocalizedName | null) {
  return new FormGroup({
    en: new FormControl(name?.en ?? '', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    hi: new FormControl(name?.hi ?? '', { nonNullable: true }),
    gu: new FormControl(name?.gu ?? '', { nonNullable: true }),
  });
}

export function nameValue(value: { en: string; hi: string; gu: string }): LocalizedName {
  return { en: value.en.trim(), hi: value.hi.trim() || null, gu: value.gu.trim() || null };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export const SLUG_PATTERN = /^[a-z0-9-]{1,80}$/;

export function applyServerErrors(form: AbstractControl, err: unknown): boolean {
  if (!(err instanceof ApiError) || !err.details.length) return false;
  let matched = false;
  for (const problem of err.details) {
    const control = problem.field ? form.get(problem.field) : null;
    if (control) {
      control.setErrors({ server: problem.message });
      control.markAsTouched();
      matched = true;
    }
  }
  return matched;
}
