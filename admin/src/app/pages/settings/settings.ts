import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Api } from '../../core/api';
import { Lang, Settings } from '../../core/models';
import { DayPipe } from '../../shared/format';
import { applyServerErrors } from '../../shared/forms';
import { Notify } from '../../shared/notify';

const HEX = /^#[0-9a-fA-F]{6}$/;
const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'gu', label: 'ગુજરાતી (Gujarati)' },
];

function defaultEnabled(group: AbstractControl): ValidationErrors | null {
  const enabled = group.get('enabled')?.value as Lang[];
  const def = group.get('default')?.value as Lang;
  if (!enabled?.length) return { none: true };
  return enabled.includes(def) ? null : { defaultOff: true };
}

const text = (max: number, validators = [Validators.maxLength(max)]) => new FormControl('', { nonNullable: true, validators });

@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatCheckboxModule, MatSlideToggleModule, MatButtonModule, MatProgressSpinnerModule, DayPipe],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class SettingsPage {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  protected readonly langs = LANGS;
  protected readonly loaded = signal<Settings | null>(null);
  protected readonly busy = signal(false);
  protected readonly form = new FormGroup({
    siteName: text(80, [Validators.required, Validators.minLength(2), Validators.maxLength(80)]),
    logoUrl: text(500, [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/)]),
    theme: new FormGroup({
      primary: text(7, [Validators.required, Validators.pattern(HEX)]),
      secondary: text(7, [Validators.required, Validators.pattern(HEX)]),
      accent: text(7, [Validators.required, Validators.pattern(HEX)]),
    }),
    contact: new FormGroup({
      phone: text(20),
      email: text(254, [Validators.email, Validators.maxLength(254)]),
      whatsapp: text(20),
      address: text(300),
    }),
    seo: new FormGroup({
      title: text(70),
      description: text(170),
      ogImageUrl: text(500, [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/)]),
    }),
    languages: new FormGroup(
      {
        enabled: new FormControl<Lang[]>(['en'], { nonNullable: true }),
        default: new FormControl<Lang>('en', { nonNullable: true }),
      },
      { validators: defaultEnabled },
    ),
    jobExpiryDays: new FormControl(30, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(365)] }),
    autoApproveVerifiedEmployers: new FormControl(false, { nonNullable: true }),
  });

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    try {
      this.fill(await this.api.get<Settings>('/admin/settings'));
    } catch (err) {
      this.notify.error(err);
    }
  }

  private fill(s: Settings): void {
    this.loaded.set(s);
    this.form.reset({
      siteName: s.siteName,
      logoUrl: s.logoUrl ?? '',
      theme: s.theme,
      contact: { phone: s.contact.phone ?? '', email: s.contact.email ?? '', whatsapp: s.contact.whatsapp ?? '', address: s.contact.address ?? '' },
      seo: { title: s.seo.title ?? '', description: s.seo.description ?? '', ogImageUrl: s.seo.ogImageUrl ?? '' },
      languages: s.languages,
      jobExpiryDays: s.jobExpiryDays,
      autoApproveVerifiedEmployers: s.autoApproveVerifiedEmployers,
    });
  }

  toggleLang(code: Lang, on: boolean): void {
    const control = this.form.controls.languages.controls.enabled;
    const next = on ? [...new Set([...control.value, code])] : control.value.filter((c) => c !== code);
    control.setValue(LANGS.map((l) => l.code).filter((c) => next.includes(c)));
    control.markAsDirty();
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const blank = (s: string) => s.trim() || null;
    const body = {
      ...v,
      siteName: v.siteName.trim(),
      logoUrl: blank(v.logoUrl),
      theme: { primary: v.theme.primary.toUpperCase(), secondary: v.theme.secondary.toUpperCase(), accent: v.theme.accent.toUpperCase() },
      contact: { phone: blank(v.contact.phone), email: blank(v.contact.email), whatsapp: blank(v.contact.whatsapp), address: blank(v.contact.address) },
      seo: { title: blank(v.seo.title), description: blank(v.seo.description), ogImageUrl: blank(v.seo.ogImageUrl) },
      jobExpiryDays: Number(v.jobExpiryDays),
    };
    this.busy.set(true);
    try {
      this.fill(await this.api.put<Settings>('/admin/settings', body));
      this.notify.done('Settings saved. The website shows them within a few hours.');
    } catch (err) {
      applyServerErrors(this.form, err);
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
