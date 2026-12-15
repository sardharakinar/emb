import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { Lookups } from '../../core/lookups';
import { Category, JobRow, LocationItem } from '../../core/models';
import { FORMAT_PIPES } from '../../shared/format';
import { ListLoader, debounce, toPage } from '../../shared/list';
import { StatusChip } from '../../shared/status-chip';

const TABS = [
  { value: 'pending', label: 'Waiting for approval' },
  { value: 'approved', label: 'Live' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'expired', label: 'Expired' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'All' },
];

@Component({
  selector: 'app-jobs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatTableModule, MatTabsModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressBarModule, StatusChip, ...FORMAT_PIPES],
  templateUrl: './jobs.html',
})
export class JobsPage {
  private readonly lookups = inject(Lookups);
  readonly q = input<string>();
  readonly status = input<string>();
  readonly city = input<string>();
  readonly category = input<string>();
  readonly employer = input<string>();
  readonly featured = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();
  readonly limit = input<string>();

  protected readonly tabs = TABS;
  protected readonly current = computed(() => this.status() ?? 'pending');
  protected readonly tabIndex = computed(() => Math.max(0, TABS.findIndex((t) => t.value === this.current())));
  protected readonly columns = ['job', 'place', 'status', 'counts', 'dates'];
  protected readonly cities = signal<LocationItem[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly list = new ListLoader<JobRow>(
    '/admin/jobs',
    computed(() => ({
      q: this.q(),
      status: this.current() === 'all' ? undefined : this.current(),
      city: this.city(),
      category: this.category(),
      employer: this.employer(),
      featured: this.featured(),
      sort: this.sort() ?? (this.current() === 'pending' ? 'oldest' : 'newest'),
      page: toPage(this.page()),
      limit: this.limit() ?? 20,
    })),
  );
  protected readonly search = debounce((q: string) => this.list.setQuery({ q: q.trim() }));

  constructor() {
    this.lookups.cities().then((c) => this.cities.set(c), () => undefined);
    this.lookups.categories().then((c) => this.categories.set(c), () => undefined);
  }

  selectTab(index: number): void {
    this.list.setQuery({ status: TABS[index].value === 'pending' ? null : TABS[index].value, sort: null });
  }
}
