import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Auth } from '../../core/auth';
import { HumanPipe } from '../../shared/format';
import { applyServerErrors } from '../../shared/forms';
import { Notify } from '../../shared/notify';

function strongPassword(control: AbstractControl): ValidationErrors | null {
  const value = String(control.value ?? '');
  if (value.length < 10 || !/[A-Za-z]/.test(value) || !/\d/.test(value)) return { weak: true };
  return null;
}

@Component({
  selector: 'app-account',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, HumanPipe],
  template: `
    <header class="page-head">
      <div>
        <h1>My account</h1>
        <p>Signed in as {{ auth.admin()?.email }} · {{ auth.admin()?.role | human }}</p>
      </div>
    </header>
    <section class="panel account">
      <h2>Change password</h2>
      <p class="muted">Other devices are signed out after the change. This device stays signed in.</p>
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <mat-form-field class="full">
          <mat-label>Current password</mat-label>
          <input matInput type="password" formControlName="currentPassword" autocomplete="current-password" />
          <mat-error>{{ form.controls.currentPassword.getError('server') || 'Enter your current password' }}</mat-error>
        </mat-form-field>
        <mat-form-field class="full">
          <mat-label>New password</mat-label>
          <input matInput type="password" formControlName="newPassword" autocomplete="new-password" />
          <mat-hint>At least 10 characters with a letter and a number</mat-hint>
          <mat-error>{{ form.controls.newPassword.getError('server') || 'At least 10 characters with a letter and a number' }}</mat-error>
        </mat-form-field>
        <mat-form-field class="full">
          <mat-label>Repeat new password</mat-label>
          <input matInput type="password" formControlName="repeat" autocomplete="new-password" />
          <mat-error>The passwords do not match</mat-error>
        </mat-form-field>
        <div class="form-actions">
          <button mat-flat-button type="submit" [disabled]="busy()">Change password</button>
        </div>
      </form>
    </section>
  `,
  styles: `
    .account { max-width: 520px; }
    form { display: grid; gap: var(--space-3); margin-top: var(--space-4); }
  `,
})
export class AccountPage {
  protected readonly auth = inject(Auth);
  private readonly notify = inject(Notify);
  protected readonly busy = signal(false);
  protected readonly form = new FormGroup({
    currentPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    newPassword: new FormControl('', { nonNullable: true, validators: [Validators.required, strongPassword] }),
    repeat: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });

  async save(): Promise<void> {
    const { currentPassword, newPassword, repeat } = this.form.getRawValue();
    if (newPassword !== repeat) this.form.controls.repeat.setErrors({ mismatch: true });
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    try {
      await this.auth.changePassword(currentPassword, newPassword);
      this.form.reset();
      this.notify.done('Password changed');
    } catch (err) {
      if (!applyServerErrors(this.form, err)) this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
