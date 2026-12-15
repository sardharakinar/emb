import { DestroyRef, Signal, effect, inject, signal, untracked } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { ActivatedRoute, Router } from '@angular/router';
import { Api, Query } from '../core/api';
import { PageMeta } from '../core/models';
import { Notify } from './notify';

export class ListLoader<T, M extends PageMeta = PageMeta> {
  private readonly api = inject(Api);
  private readonly notify = inject(Notify);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private version = 0;
  private last: Query = {};

  readonly items = signal<T[]>([]);
  readonly meta = signal<M | null>(null);
  readonly loading = signal(true);

  constructor(
    private readonly path: string,
    query: Signal<Query>,
  ) {
    effect(() => {
      const q = query();
      untracked(() => void this.load(q));
    });
  }

  async load(query: Query): Promise<void> {
    this.last = query;
    const version = ++this.version;
    this.loading.set(true);
    try {
      const res = await this.api.page<T, M>(this.path, query);
      if (version !== this.version) return;
      this.items.set(res.items);
      this.meta.set(res.meta);
    } catch (err) {
      if (version === this.version) this.notify.error(err);
    } finally {
      if (version === this.version) this.loading.set(false);
    }
  }

  reload(): Promise<void> {
    return this.load(this.last);
  }

  setQuery(changes: Query, resetPage = true): void {
    const queryParams: Query = { ...changes };
    if (resetPage) queryParams['page'] = null;
    for (const key of Object.keys(queryParams)) if (queryParams[key] === '' || queryParams[key] === undefined) queryParams[key] = null;
    void this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  pageChange(event: PageEvent): void {
    this.setQuery({ page: event.pageIndex + 1, limit: event.pageSize }, false);
  }

  replace(id: string, item: T, key: (t: T) => string): void {
    this.items.update((list) => list.map((t) => (key(t) === id ? item : t)));
  }
}

export function debounce<A extends unknown[]>(fn: (...args: A) => void, ms = 350): (...args: A) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  return (...args: A) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export function toPage(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
