import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { PageMeta, REPORT_STATUSES, Report, ReportStatus } from '../../core/models';
import { FORMAT_PIPES } from '../../shared/format';
import { ListLoader, toPage } from '../../shared/list';
import { StatusChip } from '../../shared/status-chip';

type ReportsMeta = PageMeta & { counts: Record<ReportStatus, number> };

@Component({
  selector: 'app-reports',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatTableModule, MatPaginatorModule, MatButtonToggleModule, MatFormFieldModule, MatSelectModule, MatIconModule, MatProgressBarModule, StatusChip, ...FORMAT_PIPES],
  templateUrl: './reports.html',
})
export class ReportsPage {
  readonly status = input<string>();
  readonly targetType = input<string>();
  readonly page = input<string>();
  readonly limit = input<string>();

  protected readonly statuses = REPORT_STATUSES;
  protected readonly columns = ['target', 'reason', 'reporter', 'status', 'date'];
  protected readonly list = new ListLoader<Report, ReportsMeta>(
    '/admin/reports',
    computed(() => ({ status: this.status(), targetType: this.targetType(), page: toPage(this.page()), limit: this.limit() ?? 20 })),
  );
}
