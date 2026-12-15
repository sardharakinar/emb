import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmText?: string;
  danger?: boolean;
  reasonLabel?: string;
  reasonHint?: string;
  reasonRequired?: boolean;
  reasonMin?: number;
}

export interface ConfirmResult {
  reason: string;
}

@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      @if (data.message) {
        <p class="dialog-message">{{ data.message }}</p>
      }
      @if (data.reasonLabel) {
        <mat-form-field class="full">
          <mat-label>{{ data.reasonLabel }}</mat-label>
          <textarea matInput rows="3" [formControl]="reason" cdkFocusInitial maxlength="500"></textarea>
          @if (data.reasonHint) {
            <mat-hint>{{ data.reasonHint }}</mat-hint>
          }
          @if (reason.hasError('required') || reason.hasError('minlength')) {
            <mat-error>Write at least {{ data.reasonMin ?? 1 }} characters</mat-error>
          }
        </mat-form-field>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-flat-button [class.danger]="data.danger" (click)="confirm()">{{ data.confirmText ?? 'Confirm' }}</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmOptions>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ConfirmDialog, ConfirmResult>);
  protected readonly reason = new FormControl('', {
    nonNullable: true,
    validators: this.data.reasonRequired ? [Validators.required, Validators.minLength(this.data.reasonMin ?? 1)] : [],
  });

  confirm(): void {
    if (this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }
    this.ref.close({ reason: this.reason.value.trim() });
  }
}

export function confirm(dialog: MatDialog, options: ConfirmOptions): Promise<ConfirmResult | undefined> {
  return firstValueFrom(dialog.open(ConfirmDialog, { data: options, width: '460px', autoFocus: options.reasonLabel ? 'first-tabbable' : 'dialog' }).afterClosed());
}
