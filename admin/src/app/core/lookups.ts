import { Injectable, inject } from '@angular/core';
import { Api } from './api';
import { Category, LocationItem, MasterDataType, MasterItem } from './models';

@Injectable({ providedIn: 'root' })
export class Lookups {
  private readonly api = inject(Api);
  private categoriesP: Promise<Category[]> | null = null;
  private citiesP: Promise<LocationItem[]> | null = null;
  private readonly areas = new Map<string, Promise<LocationItem[]>>();
  private readonly master = new Map<MasterDataType, Promise<MasterItem[]>>();

  categories(): Promise<Category[]> {
    this.categoriesP ??= this.api.get<Category[]>('/admin/categories').catch((err) => {
      this.categoriesP = null;
      throw err;
    });
    return this.categoriesP;
  }

  cities(): Promise<LocationItem[]> {
    this.citiesP ??= this.api
      .page<LocationItem>('/admin/locations', { type: 'city', limit: 500 })
      .then((r) => r.items)
      .catch((err) => {
        this.citiesP = null;
        throw err;
      });
    return this.citiesP;
  }

  areasOf(cityId: string): Promise<LocationItem[]> {
    if (!this.areas.has(cityId)) {
      this.areas.set(
        cityId,
        this.api.page<LocationItem>('/admin/locations', { type: 'area', parent: cityId, limit: 500 }).then((r) => r.items),
      );
    }
    return this.areas.get(cityId)!;
  }

  list(type: MasterDataType): Promise<MasterItem[]> {
    if (!this.master.has(type)) this.master.set(type, this.api.get<MasterItem[]>('/admin/master-data', { type }));
    return this.master.get(type)!;
  }

  forget(): void {
    this.categoriesP = null;
    this.citiesP = null;
    this.areas.clear();
    this.master.clear();
  }
}
