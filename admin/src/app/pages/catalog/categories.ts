import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { Api } from '../../core/api';
import { Lookups } from '../../core/lookups';
import { Category } from '../../core/models';
import { Notify } from '../../shared/notify';
import { deleteCatalogItem, openCatalogDialog, toggleCatalogItem } from './catalog-actions';

const PATH = '/admin/categories';

@Component({
  selector: 'app-categories',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatTableModule, MatButtonModule, MatIconModule, MatSlideToggleModule, MatProgressBarModule],
  templateUrl: './categories.html',
})
export class CategoriesPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  private readonly lookups = inject(Lookups);
  protected readonly items = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly columns = ['name', 'slug', 'jobs', 'order', 'active', 'actions'];

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.items.set(await this.api.get<Category[]>(PATH));
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.loading.set(false);
    }
  }

  async edit(item?: Category): Promise<void> {
    const saved = await openCatalogDialog<Category>(this.dialog, { title: item ? 'Edit category' : 'New job category', path: PATH, item, withIcon: true, slugHint: 'Example: hand-embroidery' });
    if (!saved) return;
    this.notify.done(item ? 'Category saved' : 'Category added');
    this.lookups.forget();
    await this.load();
  }

  async toggle(item: Category): Promise<void> {
    const updated = await toggleCatalogItem(this.api, this.notify, PATH, item);
    if (updated) this.items.update((list) => list.map((c) => (c.id === item.id ? updated : c)));
    this.lookups.forget();
  }

  async remove(item: Category): Promise<void> {
    if (await deleteCatalogItem(this.dialog, this.api, this.notify, PATH, item)) {
      this.items.update((list) => list.filter((c) => c.id !== item.id));
      this.lookups.forget();
    }
  }
}
