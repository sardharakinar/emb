import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'app-name-fields',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule],
  template: `
    <div class="name-fields" [formGroup]="group()">
      <mat-form-field>
        <mat-label>Name in English</mat-label>
        <input matInput formControlName="en" maxlength="120" required />
        <mat-error>English name is required</mat-error>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Name in Hindi</mat-label>
        <input matInput formControlName="hi" maxlength="120" lang="hi" />
        <mat-hint>Optional. English is shown when empty</mat-hint>
      </mat-form-field>
      <mat-form-field>
        <mat-label>Name in Gujarati</mat-label>
        <input matInput formControlName="gu" maxlength="120" lang="gu" />
        <mat-hint>Optional. English is shown when empty</mat-hint>
      </mat-form-field>
    </div>
  `,
})
export class NameFields {
  readonly group = input.required<FormGroup>();
}
