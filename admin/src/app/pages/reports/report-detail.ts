import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { Report, ReportStatus } from '../../core/models';
import { FORMAT_PIPES } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { StatusChip } from '../../shared/status-chip';

@Component({
  selector: 'app-report-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ReactiveFormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatRadioModule, MatCheckboxModule, MatProgressSpinnerModule, StatusChip, ...FORMAT_PIPES],
  templateUrl: './report-detail.html',
})
export class ReportDetailPage {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  protected readonly auth = inject(Auth);
  protected readonly webUrl = environment.webUrl;
  readonly id = input.required<string>();
  protected readonly report = signal<Report | null>(null);
  protected readonly missing = signal(false);
  protected readonly busy = signal(false);
  protected readonly form = new FormGroup({
    status: new FormControl<ReportStatus>('investigating', { nonNullable: true }),
    action: new FormControl('', { nonNullable: true }),
    removeContent: new FormControl(false, { nonNullable: true }),
    blockUser: new FormControl(false, { nonNullable: true }),
  });
  protected readonly targetLink = computed(() => {
    const r = this.report();
    if (!r || !r.target.exists) return null;
    if (r.targetType === 'job') return { internal: ['/jobs', r.targetId], label: 'Open job' };
    if (r.targetType === 'user') return { internal: ['/users', r.targetId], label: 'Open user' };
    return r.target.ownerUserId ? { internal: ['/users', r.target.ownerUserId], label: 'Open designer account' } : null;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  async load(id: string): Promise<void> {
    try {
      this.set(await this.api.get<Report>(`/admin/reports/${id}`));
    } catch (err) {
      this.missing.set(true);
      this.notify.error(err);
    }
  }

  private set(report: Report): void {
    this.report.set(report);
    this.form.reset({ status: report.status === 'open' ? 'investigating' : report.status, action: '', removeContent: false, blockUser: false });
  }

  async save(): Promise<void> {
    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      this.set(await this.api.patch<Report>(`/admin/reports/${this.id()}`, { ...v, action: v.action.trim() || null }));
      this.notify.done('Report updated');
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
