import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Api } from '../../core/api';
import { LocalizedName } from '../../core/models';
import { applyServerErrors, nameGroup, nameValue, SLUG_PATTERN, slugify } from '../../shared/forms';
import { NameFields } from '../../shared/name-fields';
import { Notify } from '../../shared/notify';

export interface CatalogItem {
  id: string;
  slug: string;
  name: LocalizedName;
  sortOrder: number;
  isActive: boolean;
  icon?: string | null;
  lat?: number | null;
  lng?: number | null;
}

export interface CatalogDialogData {
  title: string;
  path: string;
  item?: CatalogItem;
  extra?: Record<string, unknown>;
  withIcon?: boolean;
  slugHint?: string;
  withPoint?: boolean;
}

function coordinate(min: number, max: number) {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const raw = String(control.value ?? '').trim();
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= min && n <= max ? null : { range: true };
  };
}

function bothOrNeither(group: AbstractControl): ValidationErrors | null {
  const lat = String(group.get('lat')?.value ?? '').trim();
  const lng = String(group.get('lng')?.value ?? '').trim();
  return Boolean(lat) === Boolean(lng) ? null : { pair: true };
}

@Component({
  selector: 'app-catalog-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSlideToggleModule, NameFields],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <app-name-fields [group]="form.controls.name" />
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Slug (used in web addresses)</mat-label>
            <input matInput formControlName="slug" maxlength="80" />
            <mat-hint>{{ data.item ? 'Cannot be changed after creation' : (data.slugHint ?? 'Small letters, numbers and dashes') }}</mat-hint>
            <mat-error>{{ form.controls.slug.getError('server') || 'Small letters, numbers and dashes only' }}</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Sort order</mat-label>
            <input matInput type="number" min="0" max="10000" formControlName="sortOrder" />
            <mat-hint>Smaller numbers come first</mat-hint>
          </mat-form-field>
          @if (data.withIcon) {
            <mat-form-field>
              <mat-label>Icon name</mat-label>
              <input matInput formControlName="icon" maxlength="60" />
              <mat-hint>Optional</mat-hint>
            </mat-form-field>
          }
        </div>
        @if (data.withPoint) {
          <fieldset class="point-fields" [formGroup]="form.controls.point">
            <legend>Map point (for “nearby” search)</legend>
            <div class="form-grid">
              <mat-form-field>
                <mat-label>Latitude</mat-label>
                <input matInput formControlName="lat" inputmode="decimal" placeholder="21.2093" />
                <mat-error>Between -90 and 90</mat-error>
              </mat-form-field>
              <mat-form-field>
                <mat-label>Longitude</mat-label>
                <input matInput formControlName="lng" inputmode="decimal" placeholder="72.8580" />
                <mat-error>Between -180 and 180</mat-error>
              </mat-form-field>
            </div>
            @if (form.controls.point.hasError('pair')) {
              <p class="field-error">Enter both latitude and longitude, or leave both empty.</p>
            } @else {
              <p class="hint">Optional. Copy the numbers from a map pin, e.g. Google Maps. Leave empty if you are not sure.</p>
            }
          </fieldset>
        }
        <mat-slide-toggle formControlName="isActive">Turned on (shown on the website)</mat-slide-toggle>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit" [disabled]="busy()">{{ data.item ? 'Save' : 'Add' }}</button>
      </mat-dialog-actions>
    </form>
  `,
})
export class CatalogDialog {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  private readonly ref = inject(MatDialogRef<CatalogDialog, CatalogItem>);
  protected readonly data = inject<CatalogDialogData>(MAT_DIALOG_DATA);
  protected readonly busy = signal(false);
  protected readonly form = new FormGroup({
    name: nameGroup(this.data.item?.name),
    slug: new FormControl({ value: this.data.item?.slug ?? '', disabled: Boolean(this.data.item) }, { nonNullable: true, validators: [Validators.required, Validators.pattern(SLUG_PATTERN)] }),
    sortOrder: new FormControl<number>(this.data.item?.sortOrder ?? 0, { nonNullable: true, validators: [Validators.min(0), Validators.max(10000)] }),
    icon: new FormControl(this.data.item?.icon ?? '', { nonNullable: true }),
    isActive: new FormControl(this.data.item?.isActive ?? true, { nonNullable: true }),
    point: new FormGroup(
      {
        lat: new FormControl(this.data.item?.lat != null ? String(this.data.item.lat) : '', { nonNullable: true, validators: [coordinate(-90, 90)] }),
        lng: new FormControl(this.data.item?.lng != null ? String(this.data.item.lng) : '', { nonNullable: true, validators: [coordinate(-180, 180)] }),
      },
      { validators: bothOrNeither },
    ),
  });

  constructor() {
    if (!this.data.item) {
      this.form.controls.name.controls.en.valueChanges.subscribe((en) => {
        if (!this.form.controls.slug.dirty) this.form.controls.slug.setValue(slugify(en));
      });
    }
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const body: Record<string, unknown> = {
      ...this.data.extra,
      name: nameValue(v.name),
      slug: v.slug,
      sortOrder: Number(v.sortOrder) || 0,
      isActive: v.isActive,
    };
    if (this.data.withIcon) body['icon'] = v.icon.trim() || null;
    if (this.data.withPoint) {
      const lat = v.point.lat.trim();
      const lng = v.point.lng.trim();
      body['lat'] = lat ? Number(lat) : null;
      body['lng'] = lng ? Number(lng) : null;
    }
    this.busy.set(true);
    try {
      const item = this.data.item
        ? await this.api.put<CatalogItem>(`${this.data.path}/${this.data.item.id}`, body)
        : await this.api.post<CatalogItem>(this.data.path, body);
      this.ref.close(item);
    } catch (err) {
      applyServerErrors(this.form, err);
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
