import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { ManagedAdmin } from '../../core/models';
import { confirm } from '../../shared/confirm-dialog';
import { FORMAT_PIPES } from '../../shared/format';
import { Notify } from '../../shared/notify';
import { StatusChip } from '../../shared/status-chip';
import { AdminDialog, ROLE_INFO } from './admin-dialog';
import { PasswordDialog } from './password-dialog';

@Component({
  selector: 'app-admins',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatTableModule, MatButtonModule, MatIconModule, MatMenuModule, MatProgressBarModule, StatusChip, ...FORMAT_PIPES],
  templateUrl: './admins.html',
})
export class AdminsPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  protected readonly auth = inject(Auth);
  protected readonly items = signal<ManagedAdmin[]>([]);
  protected readonly loading = signal(true);
  protected readonly roleInfo = ROLE_INFO;
  protected readonly columns = ['admin', 'role', 'status', 'login', 'actions'];

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.items.set(await this.api.get<ManagedAdmin[]>('/admin/admins'));
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.loading.set(false);
    }
  }

  private put(admin: ManagedAdmin): void {
    this.items.update((list) => (list.some((a) => a.id === admin.id) ? list.map((a) => (a.id === admin.id ? admin : a)) : [...list, admin]));
  }

  async edit(admin?: ManagedAdmin): Promise<void> {
    const saved = await firstValueFrom(this.dialog.open(AdminDialog, { data: admin ?? null, width: '760px', maxWidth: '95vw' }).afterClosed());
    if (!saved) return;
    this.put(saved);
    this.notify.done(admin ? 'Admin saved. New permissions apply at their next sign-in.' : 'Admin created');
  }

  async setStatus(admin: ManagedAdmin, status: 'active' | 'blocked'): Promise<void> {
    const answer = await confirm(this.dialog, {
      title: status === 'blocked' ? `Disable ${admin.name}?` : `Enable ${admin.name}?`,
      message: status === 'blocked' ? 'They are signed out at once and cannot sign in.' : 'They can sign in again. A lock from wrong passwords is also cleared.',
      confirmText: status === 'blocked' ? 'Disable' : 'Enable',
      danger: status === 'blocked',
    });
    if (!answer) return;
    try {
      this.put(await this.api.patch<ManagedAdmin>(`/admin/admins/${admin.id}`, { status }));
      this.notify.done(status === 'blocked' ? 'Admin disabled' : 'Admin enabled');
    } catch (err) {
      this.notify.error(err);
    }
  }

  async resetPassword(admin: ManagedAdmin): Promise<void> {
    const done = await firstValueFrom(this.dialog.open(PasswordDialog, { data: admin, width: '460px' }).afterClosed());
    if (done) this.notify.done('Password changed. They were signed out everywhere.');
  }
}
