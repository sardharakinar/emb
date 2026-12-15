import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { UserDetail } from '../../core/models';
import { confirm } from '../../shared/confirm-dialog';
import { FORMAT_PIPES } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { StatusChip } from '../../shared/status-chip';

@Component({
  selector: 'app-user-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, StatusChip, ...FORMAT_PIPES],
  templateUrl: './user-detail.html',
})
export class UserDetailPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  protected readonly auth = inject(Auth);
  readonly id = input.required<string>();
  protected readonly user = signal<UserDetail | null>(null);
  protected readonly missing = signal(false);
  protected readonly busy = signal(false);

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => void this.load(id));
    });
  }

  async load(id: string): Promise<void> {
    try {
      this.user.set(await this.api.get<UserDetail>(`/admin/users/${id}`));
    } catch (err) {
      this.missing.set(true);
      this.notify.error(err);
    }
  }

  private async run(action: () => Promise<UserDetail>, done: string): Promise<void> {
    this.busy.set(true);
    try {
      this.user.set(await action());
      this.notify.done(done);
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  async toggleBlock(): Promise<void> {
    const u = this.user();
    if (!u) return;
    if (u.status === 'active') {
      const answer = await confirm(this.dialog, {
        title: 'Block this user?',
        message: u.role === 'employer'
          ? 'They are signed out everywhere and cannot sign in. Their live and pending jobs are closed.'
          : 'They are signed out everywhere and cannot sign in or apply for jobs.',
        reasonLabel: 'Reason (kept in the audit log)',
        confirmText: 'Block user',
        danger: true,
      });
      if (!answer) return;
      await this.run(() => this.api.patch(`/admin/users/${u.id}/status`, { status: 'blocked', reason: answer.reason || null }), 'User blocked');
    } else {
      const answer = await confirm(this.dialog, { title: 'Unblock this user?', message: 'They can sign in again. Closed jobs stay closed.', confirmText: 'Unblock' });
      if (!answer) return;
      await this.run(() => this.api.patch(`/admin/users/${u.id}/status`, { status: 'active' }), 'User unblocked');
    }
  }

  async verify(verified: boolean): Promise<void> {
    const u = this.user();
    if (!u) return;
    const company = u.role === 'employer';
    const answer = await confirm(this.dialog, {
      title: verified ? (company ? 'Mark company as verified?' : 'Mark worker as verified?') : company ? 'Reject verification?' : 'Remove verified badge?',
      message: company
        ? verified ? 'The company gets a verified badge and is told by notification.' : 'The employer is told by notification and can ask again.'
        : 'This also updates the designer profile, if there is one.',
      reasonLabel: company ? (verified ? 'Note for the employer (optional)' : 'Why? The employer sees this') : undefined,
      reasonRequired: company && !verified,
      reasonMin: 3,
      confirmText: verified ? 'Verify' : company ? 'Reject' : 'Remove badge',
      danger: !verified,
    });
    if (!answer) return;
    await this.run(() => this.api.patch(`/admin/users/${u.id}/verify`, { verified, note: answer.reason || null }), verified ? 'Marked as verified' : 'Verification updated');
  }
}
