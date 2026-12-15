import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-no-access',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `
    <section class="panel empty">
      <mat-icon>lock</mat-icon>
      <h1>You do not have access to this page</h1>
      <p>Ask a super admin to give your account the right permission.</p>
    </section>
  `,
})
export class NoAccessPage {}
