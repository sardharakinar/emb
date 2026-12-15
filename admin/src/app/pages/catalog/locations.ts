import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { Api } from '../../core/api';
import { Lookups } from '../../core/lookups';
import { LOCATION_TYPES, LocationItem, LocationType } from '../../core/models';
import { HumanPipe } from '../../shared/format';
import { debounce } from '../../shared/list';
import { Notify } from '../../shared/notify';
import { deleteCatalogItem, openCatalogDialog, toggleCatalogItem } from './catalog-actions';

const PATH = '/admin/locations';

@Component({
  selector: 'app-locations',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatTableModule, MatButtonModule, MatIconModule, MatSlideToggleModule, MatProgressBarModule, MatFormFieldModule, MatInputModule, HumanPipe],
  templateUrl: './locations.html',
})
export class LocationsPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(Notify);
  private readonly lookups = inject(Lookups);

  protected readonly trail = signal<LocationItem[]>([]);
  protected readonly q = signal('');
  protected readonly items = signal<LocationItem[]>([]);
  protected readonly loading = signal(true);
  protected readonly parent = computed(() => this.trail().at(-1) ?? null);
  protected readonly level = computed<LocationType>(() => {
    const p = this.parent();
    return p ? LOCATION_TYPES[Math.min(LOCATION_TYPES.indexOf(p.type) + 1, LOCATION_TYPES.length - 1)] : 'country';
  });
  protected readonly canOpen = computed(() => this.level() !== 'area');
  protected readonly columns = ['name', 'slug', 'children', 'order', 'active', 'actions'];
  protected readonly search = debounce((q: string) => this.q.set(q.trim()));
  private version = 0;

  constructor() {
    effect(() => {
      const query = { parent: this.parent()?.id, type: this.level(), q: this.q() };
      untracked(() => void this.load(query));
    });
  }

  private async load(query: { parent?: string; type: LocationType; q: string }): Promise<void> {
    const version = ++this.version;
    this.loading.set(true);
    try {
      const res = await this.api.page<LocationItem>(PATH, { ...query, limit: 500 });
      if (version === this.version) this.items.set(res.items);
    } catch (err) {
      this.notify.error(err);
    } finally {
      if (version === this.version) this.loading.set(false);
    }
  }

  private refresh(): void {
    this.lookups.forget();
    void this.load({ parent: this.parent()?.id, type: this.level(), q: this.q() });
  }

  open(item: LocationItem): void {
    if (item.type === 'area') return;
    this.q.set('');
    this.trail.update((t) => [...t, item]);
  }

  goTo(index: number): void {
    this.q.set('');
    this.trail.update((t) => t.slice(0, index));
  }

  async edit(item?: LocationItem): Promise<void> {
    const type = item?.type ?? this.level();
    const parent = item ? item.parent : (this.parent()?.id ?? null);
    const saved = await openCatalogDialog<LocationItem>(this.dialog, {
      title: item ? `Edit ${type}` : `New ${type}${this.parent() ? ' in ' + this.parent()!.name.en : ''}`,
      path: PATH,
      item,
      extra: { type, parent },
      slugHint: type === 'area' ? 'Example: varachha' : 'Example: surat',
      withPoint: type === 'area' || type === 'city',
    });
    if (!saved) return;
    this.notify.done('Saved');
    this.refresh();
  }

  async toggle(item: LocationItem): Promise<void> {
    const updated = await toggleCatalogItem(this.api, this.notify, PATH, item, { type: item.type, parent: item.parent });
    if (updated) this.items.update((list) => list.map((l) => (l.id === item.id ? { ...updated, children: item.children } : l)));
    this.lookups.forget();
  }

  async remove(item: LocationItem): Promise<void> {
    if (await deleteCatalogItem(this.dialog, this.api, this.notify, PATH, item)) this.refresh();
  }
}
