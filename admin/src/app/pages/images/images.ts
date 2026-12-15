import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api';
import { Auth } from '../../core/auth';
import { ModerationFile, PageMeta } from '../../core/models';
import { confirm } from '../../shared/confirm-dialog';
import { FORMAT_PIPES } from '../../shared/format';
import { ListLoader, toPage } from '../../shared/list';
import { Notify } from '../../shared/notify';

type FilesMeta = PageMeta & { pendingByKind: Record<string, number> };

const KINDS = [
  { value: '', label: 'All' },
  { value: 'portfolio', label: 'Portfolio' },
  { value: 'profile-photo', label: 'Profile photos' },
  { value: 'logo', label: 'Logos' },
];

@Component({
  selector: 'app-images',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatButtonModule, MatButtonToggleModule, MatIconModule, MatPaginatorModule, MatProgressBarModule, ...FORMAT_PIPES],
  templateUrl: './images.html',
  styleUrl: './images.scss',
})
export class ImagesPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  protected readonly auth = inject(Auth);
  readonly moderation = input<string>();
  readonly kind = input<string>();
  readonly page = input<string>();

  protected readonly kinds = KINDS;
  protected readonly state = computed(() => this.moderation() ?? 'pending');
  protected readonly busy = signal<Set<string>>(new Set());
  protected readonly list = new ListLoader<ModerationFile, FilesMeta>(
    '/admin/files',
    computed(() => ({ moderation: this.state(), kind: this.kind(), page: toPage(this.page()), limit: 24 })),
  );
  protected readonly pendingTotal = computed(() => Object.values(this.list.meta()?.pendingByKind ?? {}).reduce((a, b) => a + b, 0));

  private mark(id: string, on: boolean): void {
    this.busy.update((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async decide(file: ModerationFile, moderation: 'approved' | 'removed'): Promise<void> {
    if (moderation === 'removed') {
      const answer = await confirm(this.dialog, {
        title: 'Remove this image?',
        message: 'The image is deleted from storage and taken off the profile. This cannot be undone.',
        confirmText: 'Remove image',
        danger: true,
      });
      if (!answer) return;
    }
    this.mark(file.id, true);
    try {
      await this.api.patch(`/admin/files/${file.id}`, { moderation });
      this.list.items.update((items) => items.filter((f) => f.id !== file.id));
      this.list.meta.update((m) => (m ? { ...m, total: m.total - 1, pendingByKind: { ...m.pendingByKind, [file.kind]: Math.max(0, (m.pendingByKind[file.kind] ?? 1) - 1) } } : m));
      this.notify.done(moderation === 'approved' ? 'Image approved' : 'Image removed');
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.mark(file.id, false);
    }
  }

  async approveAll(): Promise<void> {
    const files = this.list.items();
    const answer = await confirm(this.dialog, { title: `Approve all ${files.length} images on this page?`, message: 'Look at every image first.', confirmText: 'Approve all' });
    if (!answer) return;
    for (const f of files) await this.decide(f, 'approved');
    if (!this.list.items().length) await this.list.reload();
  }
}
