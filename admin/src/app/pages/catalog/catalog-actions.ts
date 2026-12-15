import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { Api } from '../../core/api';
import { confirm } from '../../shared/confirm-dialog';
import { Notify } from '../../shared/notify';
import { CatalogDialog, CatalogDialogData, CatalogItem } from './catalog-dialog';

export function openCatalogDialog<T extends CatalogItem>(dialog: MatDialog, data: CatalogDialogData): Promise<T | undefined> {
  return firstValueFrom(dialog.open(CatalogDialog, { data, width: '680px', maxWidth: '95vw' }).afterClosed()) as Promise<T | undefined>;
}

export async function deleteCatalogItem(dialog: MatDialog, api: Api, notify: Notify, path: string, item: CatalogItem): Promise<boolean> {
  const answer = await confirm(dialog, {
    title: `Delete “${item.name.en}”?`,
    message: 'Items that are already used by jobs or profiles cannot be deleted. Turn them off instead.',
    confirmText: 'Delete',
    danger: true,
  });
  if (!answer) return false;
  try {
    await api.delete(`${path}/${item.id}`);
    notify.done('Deleted');
    return true;
  } catch (err) {
    notify.error(err);
    return false;
  }
}

export async function toggleCatalogItem<T extends CatalogItem>(api: Api, notify: Notify, path: string, item: T, extra: Record<string, unknown> = {}): Promise<T | null> {
  try {
    const updated = await api.put<T>(`${path}/${item.id}`, {
      ...extra,
      name: item.name,
      slug: item.slug,
      sortOrder: item.sortOrder,
      isActive: !item.isActive,
      ...(item.icon !== undefined ? { icon: item.icon } : {}),
    });
    notify.done(updated.isActive ? 'Turned on' : 'Turned off');
    return updated;
  } catch (err) {
    notify.error(err);
    return null;
  }
}
