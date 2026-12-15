import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { UserRow } from '../../core/models';
import { FORMAT_PIPES } from '../../shared/format';
import { ListLoader, debounce, toPage } from '../../shared/list';
import { StatusChip } from '../../shared/status-chip';

@Component({
  selector: 'app-users',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatTableModule, MatPaginatorModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatIconModule, MatProgressBarModule, StatusChip, ...FORMAT_PIPES],
  templateUrl: './users.html',
})
export class UsersPage {
  readonly q = input<string>();
  readonly role = input<string>();
  readonly status = input<string>();
  readonly page = input<string>();
  readonly limit = input<string>();

  protected readonly columns = ['user', 'role', 'profile', 'status', 'joined'];
  protected readonly list = new ListLoader<UserRow>(
    '/admin/users',
    computed(() => ({ q: this.q(), role: this.role(), status: this.status(), page: toPage(this.page()), limit: this.limit() ?? 20 })),
  );
  protected readonly search = debounce((q: string) => this.list.setQuery({ q: q.trim() }));
}
