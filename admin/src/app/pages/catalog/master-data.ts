import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { Router } from '@angular/router';
import { Api } from '../../core/api';
import { Lookups } from '../../core/lookups';
import { MASTER_DATA_TYPES, MasterDataType, MasterItem } from '../../core/models';
import { Notify } from '../../shared/notify';
import { deleteCatalogItem, openCatalogDialog, toggleCatalogItem } from './catalog-actions';

const PATH = '/admin/master-data';
const LABELS: Record<MasterDataType, { tab: string; one: string; hint: string }> = {
  skill: { tab: 'Skills', one: 'skill', hint: 'Example: multi-head-machine' },
  software: { tab: 'Design software', one: 'software', hint: 'Example: wilcom' },
  product: { tab: 'Products', one: 'product', hint: 'Example: saree' },
  education: { tab: 'Education', one: 'education level', hint: 'Example: 10th-pass' },
};

@Component({
  selector: 'app-master-data',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatTabsModule, MatTableModule, MatButtonModule, MatIconModule, MatSlideToggleModule, MatProgressBarModule],
  templateUrl: './master-data.html',
})
export class MasterDataPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private readonly lookups = inject(Lookups);
  readonly type = input<string>();

  protected readonly types = MASTER_DATA_TYPES;
  protected readonly labels = LABELS;
  protected readonly current = computed<MasterDataType>(() => (MASTER_DATA_TYPES.includes(this.type() as MasterDataType) ? (this.type() as MasterDataType) : 'skill'));
  protected readonly items = signal<MasterItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly columns = ['name', 'slug', 'order', 'active', 'actions'];

  constructor() {
    effect(() => {
      const type = this.current();
      untracked(() => void this.load(type));
    });
  }

  async load(type: MasterDataType): Promise<void> {
    this.loading.set(true);
    try {
      const items = await this.api.get<MasterItem[]>(PATH, { type });
      if (type === this.current()) this.items.set(items);
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.loading.set(false);
    }
  }

  selectTab(index: number): void {
    void this.router.navigate([], { queryParams: { type: MASTER_DATA_TYPES[index] }, replaceUrl: true });
  }

  async edit(item?: MasterItem): Promise<void> {
    const type = this.current();
    const label = LABELS[type];
    const saved = await openCatalogDialog<MasterItem>(this.dialog, {
      title: item ? `Edit ${label.one}` : `New ${label.one}`,
      path: PATH,
      item,
      extra: { type },
      slugHint: label.hint,
    });
    if (!saved) return;
    this.notify.done('Saved');
    this.lookups.forget();
    await this.load(type);
  }

  async toggle(item: MasterItem): Promise<void> {
    const updated = await toggleCatalogItem(this.api, this.notify, PATH, item, { type: item.type });
    if (updated) this.items.update((list) => list.map((m) => (m.id === item.id ? updated : m)));
    this.lookups.forget();
  }

  async remove(item: MasterItem): Promise<void> {
    if (await deleteCatalogItem(this.dialog, this.api, this.notify, PATH, item)) {
      this.items.update((list) => list.filter((m) => m.id !== item.id));
      this.lookups.forget();
    }
  }
}
