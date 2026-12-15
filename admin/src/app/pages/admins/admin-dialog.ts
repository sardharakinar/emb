import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Api } from '../../core/api';
import { ADMIN_ROLES, AdminRole, ManagedAdmin, PERMISSIONS, Permission, ROLE_PERMISSIONS } from '../../core/models';
import { HumanPipe } from '../../shared/format';
import { applyServerErrors } from '../../shared/forms';
import { Notify } from '../../shared/notify';

const GROUPS = [...new Set(PERMISSIONS.map((p) => p.split('.')[0]))].map((area) => ({
  area,
  permissions: PERMISSIONS.filter((p) => p.startsWith(area + '.')),
}));

export const ROLE_INFO: Record<AdminRole, string> = {
  'super-admin': 'Everything, including settings, admins and the audit log.',
  moderator: 'Daily work: approve jobs, review images, handle reports, manage lists.',
  support: 'Read only. Can look at users, jobs, designers and reports.',
};

@Component({
  selector: 'app-admin-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatCheckboxModule, HumanPipe],
  template: `
    <h2 mat-dialog-title>{{ data ? 'Edit ' + data.name : 'New admin' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()" novalidate>
      <mat-dialog-content>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Name</mat-label>
            <input matInput formControlName="name" maxlength="80" />
            <mat-error>2 to 80 characters</mat-error>
          </mat-form-field>
          @if (!data) {
            <mat-form-field>
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" autocomplete="off" />
              <mat-error>{{ form.controls.email.getError('server') || 'Enter a valid email' }}</mat-error>
            </mat-form-field>
          }
          <mat-form-field>
            <mat-label>Role</mat-label>
            <mat-select formControlName="role">
              @for (r of roles; track r) {
                <mat-option [value]="r">{{ r | human }}</mat-option>
              }
            </mat-select>
            <mat-hint>{{ roleInfo[role()] }}</mat-hint>
          </mat-form-field>
          @if (!data) {
            <mat-form-field>
              <mat-label>First password</mat-label>
              <input matInput type="text" formControlName="password" autocomplete="new-password" />
              <mat-hint>At least 10 characters with a letter and a number. Share it privately.</mat-hint>
              <mat-error>{{ form.controls.password.getError('server') || 'At least 10 characters with a letter and a number' }}</mat-error>
            </mat-form-field>
          }
        </div>
        @if (role() !== 'super-admin') {
          <h3 class="sub">Extra permissions</h3>
          <p class="muted">Ticked and greyed boxes come with the role. Tick more to give extra access.</p>
          <div class="perm-grid">
            @for (g of groups; track g.area) {
              <fieldset>
                <legend>{{ g.area | human }}</legend>
                @for (p of g.permissions; track p) {
                  <mat-checkbox [checked]="fromRole().has(p) || extra().has(p)" [disabled]="fromRole().has(p)" (change)="toggle(p, $event.checked)">
                    {{ p.split('.')[1] | human }}
                  </mat-checkbox>
                }
              </fieldset>
            }
          </div>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit" [disabled]="busy()">{{ data ? 'Save' : 'Create admin' }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .perm-grid { display: grid; gap: var(--space-3); grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); margin-top: var(--space-3); }
    fieldset { border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: var(--space-2) var(--space-3); margin: 0; display: grid; }
    legend { padding: 0 var(--space-1); color: var(--color-text-muted); font-size: var(--font-size-sm); font-weight: var(--font-weight-semibold); }
  `,
})
export class AdminDialog {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  private readonly ref = inject(MatDialogRef<AdminDialog, ManagedAdmin>);
  protected readonly data = inject<ManagedAdmin | null>(MAT_DIALOG_DATA);
  protected readonly roles = ADMIN_ROLES;
  protected readonly roleInfo = ROLE_INFO;
  protected readonly groups = GROUPS;
  protected readonly busy = signal(false);
  protected readonly extra = signal(new Set<Permission>(this.data?.extraPermissions ?? []));
  protected readonly form = new FormGroup({
    name: new FormControl(this.data?.name ?? '', { nonNullable: true, validators: [Validators.required, Validators.minLength(2), Validators.maxLength(80)] }),
    email: new FormControl('', { nonNullable: true, validators: this.data ? [] : [Validators.required, Validators.email] }),
    role: new FormControl<AdminRole>(this.data?.role ?? 'moderator', { nonNullable: true }),
    password: new FormControl('', {
      nonNullable: true,
      validators: this.data ? [] : [Validators.required, Validators.minLength(10), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)],
    }),
  });
  protected readonly role = toSignal(this.form.controls.role.valueChanges, { initialValue: this.form.controls.role.value });
  protected readonly fromRole = computed(() => new Set<Permission>(ROLE_PERMISSIONS[this.role()]));

  toggle(p: Permission, on: boolean): void {
    this.extra.update((s) => {
      const next = new Set(s);
      if (on) next.add(p);
      else next.delete(p);
      return next;
    });
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const permissions = v.role === 'super-admin' ? [] : [...this.extra()].filter((p) => !this.fromRole().has(p));
    this.busy.set(true);
    try {
      const saved = this.data
        ? await this.api.patch<ManagedAdmin>(`/admin/admins/${this.data.id}`, { name: v.name.trim(), role: v.role, permissions })
        : await this.api.post<ManagedAdmin>('/admin/admins', { name: v.name.trim(), email: v.email.trim(), role: v.role, permissions, password: v.password });
      this.ref.close(saved);
    } catch (err) {
      applyServerErrors(this.form, err);
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
