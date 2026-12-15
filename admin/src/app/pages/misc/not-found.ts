import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, MatButtonModule, RouterLink],
  template: `
    <section class="panel empty">
      <mat-icon>search_off</mat-icon>
      <h1>Page not found</h1>
      <p>The address may be wrong or the item was deleted.</p>
      <p><a mat-button routerLink="/">Go to the start page</a></p>
    </section>
  `,
})
export class NotFoundPage {}
