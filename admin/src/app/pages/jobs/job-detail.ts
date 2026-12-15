import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { JobDetail } from '../../core/models';
import { confirm } from '../../shared/confirm-dialog';
import { FORMAT_PIPES } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { StatusChip } from '../../shared/status-chip';
import { JobForm } from './job-form';

@Component({
  selector: 'app-job-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, FormsModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule, StatusChip, JobForm, ...FORMAT_PIPES],
  templateUrl: './job-detail.html',
})
export class JobDetailPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  protected readonly auth = inject(Auth);
  readonly id = input.required<string>();
  protected readonly job = signal<JobDetail | null>(null);
  protected readonly missing = signal(false);
  protected readonly busy = signal(false);
  protected readonly editing = signal(false);
  protected featureDays = 7;
  protected readonly webUrl = environment.webUrl;

  protected readonly canApprove = computed(() => ['pending', 'rejected'].includes(this.job()?.status ?? ''));
  protected readonly canReject = computed(() => ['pending', 'approved'].includes(this.job()?.status ?? ''));
  protected readonly canClose = computed(() => ['pending', 'approved'].includes(this.job()?.status ?? ''));
  protected readonly isLive = computed(() => this.job()?.status === 'approved');

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  async load(id: string): Promise<void> {
    try {
      this.job.set(await this.api.get<JobDetail>(`/admin/jobs/${id}`));
    } catch (err) {
      this.missing.set(true);
      this.notify.error(err);
    }
  }

  private async run(path: string, body: unknown, done: string): Promise<void> {
    this.busy.set(true);
    try {
      this.job.set(await this.api.post<JobDetail>(`/admin/jobs/${this.id()}/${path}`, body));
      this.notify.done(done);
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  async approve(): Promise<void> {
    await this.run('approve', {}, 'Job approved. The employer was told.');
  }

  async reject(): Promise<void> {
    const answer = await confirm(this.dialog, {
      title: 'Reject this job?',
      message: 'The job is hidden from the website. The employer sees your reason and can fix the job and send it again.',
      reasonLabel: 'Reason for the employer',
      reasonHint: 'Example: Salary is missing. Please add the monthly salary.',
      reasonRequired: true,
      reasonMin: 3,
      confirmText: 'Reject job',
      danger: true,
    });
    if (answer) await this.run('reject', { reason: answer.reason }, 'Job rejected');
  }

  async feature(featured: boolean): Promise<void> {
    await this.run('feature', { featured, days: this.featureDays }, featured ? `Featured for ${this.featureDays} days` : 'No longer featured');
  }

  async close(): Promise<void> {
    const answer = await confirm(this.dialog, { title: 'Close this job?', message: 'The job leaves the website. People who applied can still see it in their list.', confirmText: 'Close job' });
    if (answer) await this.run('close', {}, 'Job closed');
  }

  async remove(): Promise<void> {
    const answer = await confirm(this.dialog, {
      title: 'Delete this job?',
      message: 'Use this only for spam or illegal posts. The job is removed for everyone, including the employer. This is recorded in the audit log.',
      confirmText: 'Delete job',
      danger: true,
    });
    if (!answer) return;
    this.busy.set(true);
    try {
      await this.api.delete(`/admin/jobs/${this.id()}`);
      this.notify.done('Job deleted');
      await this.router.navigateByUrl('/jobs');
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  saved(job: JobDetail): void {
    this.job.set(job);
    this.editing.set(false);
  }
}
