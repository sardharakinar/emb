import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Api } from '../../core/api';
import { ManagedAdmin } from '../../core/models';
import { Notify } from '../../shared/notify';

@Component({
  selector: 'app-password-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title>New password for {{ data.name }}</h2>
    <mat-dialog-content>
      <p class="dialog-message">They are signed out everywhere. Share the new password privately.</p>
      <mat-form-field class="full">
        <mat-label>New password</mat-label>
        <input matInput type="text" [formControl]="password" autocomplete="new-password" />
        <mat-error>At least 10 characters with a letter and a number</mat-error>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [disabled]="busy()" (click)="save()">Set password</button>
    </mat-dialog-actions>
  `,
})
export class PasswordDialog {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  private readonly ref = inject(MatDialogRef<PasswordDialog, boolean>);
  protected readonly data = inject<ManagedAdmin>(MAT_DIALOG_DATA);
  protected readonly busy = signal(false);
  protected readonly password = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(10), Validators.pattern(/^(?=.*[A-Za-z])(?=.*\d).+$/)],
  });

  async save(): Promise<void> {
    if (this.password.invalid) {
      this.password.markAsTouched();
      return;
    }
    this.busy.set(true);
    try {
      await this.api.post(`/admin/admins/${this.data.id}/password`, { password: this.password.value });
      this.ref.close(true);
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
