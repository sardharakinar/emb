import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { errorMessage } from '../core/api';

@Injectable({ providedIn: 'root' })
export class Notify {
  private readonly bar = inject(MatSnackBar);

  done(message: string): void {
    this.bar.open(message, 'OK', { duration: 3500, panelClass: 'toast-ok' });
  }

  error(err: unknown): void {
    this.bar.open(errorMessage(err), 'Close', { duration: 7000, panelClass: 'toast-error' });
  }
}
