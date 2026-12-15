import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { DesignerRow } from '../../core/models';
import { FORMAT_PIPES } from '../../shared/format';
import { ListLoader, debounce, toPage } from '../../shared/list';
import { Notify } from '../../shared/notify';
import { StatusChip } from '../../shared/status-chip';

@Component({
  selector: 'app-designers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatButtonModule, MatMenuModule, MatProgressBarModule, StatusChip, ...FORMAT_PIPES],
  templateUrl: './designers.html',
})
export class DesignersPage {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  protected readonly auth = inject(Auth);
  readonly q = input<string>();
  readonly listed = input<string>();
  readonly verified = input<string>();
  readonly featured = input<string>();
  readonly page = input<string>();
  readonly limit = input<string>();

  protected readonly busyId = signal<string | null>(null);
  protected readonly columns = ['designer', 'work', 'portfolio', 'status', 'actions'];
  protected readonly list = new ListLoader<DesignerRow>(
    '/admin/designers',
    computed(() => ({ q: this.q(), listed: this.listed(), verified: this.verified(), featured: this.featured(), page: toPage(this.page()), limit: this.limit() ?? 20 })),
  );
  protected readonly search = debounce((q: string) => this.list.setQuery({ q: q.trim() }));
  protected readonly canEdit = computed(() => this.auth.canAny(['designers.verify']));

  async update(d: DesignerRow, change: { isVerified?: boolean; isListed?: boolean; featured?: boolean; featuredDays?: number }, done: string): Promise<void> {
    this.busyId.set(d.id);
    try {
      const updated = await this.api.patch<DesignerRow>(`/admin/designers/${d.id}`, change);
      this.list.replace(d.id, { ...updated, pendingFiles: d.pendingFiles }, (x) => x.id);
      this.notify.done(done);
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busyId.set(null);
    }
  }
}
