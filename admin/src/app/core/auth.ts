import { HttpBackend, HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { toApiError } from './api';
import { Admin, Permission, Session } from './models';

interface Envelope<T> {
  data: T;
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly raw = new HttpClient(inject(HttpBackend));
  private readonly router = inject(Router);
  private readonly url = environment.apiUrl + '/admin/auth';
  private token: string | null = null;
  private refreshing: Promise<boolean> | null = null;
  private started: Promise<boolean> | null = null;

  readonly admin = signal<Admin | null>(null);
  readonly signedIn = computed(() => this.admin() !== null);
  private readonly permissionSet = computed(() => new Set(this.admin()?.permissions ?? []));

  accessToken(): string | null {
    return this.token;
  }

  can(...permissions: Permission[]): boolean {
    const set = this.permissionSet();
    return permissions.every((p) => set.has(p));
  }

  canAny(permissions: Permission[]): boolean {
    const set = this.permissionSet();
    return permissions.some((p) => set.has(p));
  }

  start(): Promise<boolean> {
    this.started ??= this.refresh();
    return this.started;
  }

  private apply(session: Session): void {
    this.token = session.accessToken;
    this.admin.set(session.admin);
  }

  clear(): void {
    this.token = null;
    this.admin.set(null);
  }

  async login(email: string, password: string): Promise<Admin> {
    try {
      const res = await firstValueFrom(
        this.raw.post<Envelope<Session>>(`${this.url}/login`, { email, password }, { withCredentials: true }),
      );
      this.apply(res.data);
      this.started = Promise.resolve(true);
      return res.data.admin;
    } catch (err) {
      throw toApiError(err);
    }
  }

  refresh(): Promise<boolean> {
    this.refreshing ??= firstValueFrom(
      this.raw.post<Envelope<Session>>(`${this.url}/refresh`, {}, { withCredentials: true }),
    )
      .then((res) => {
        this.apply(res.data);
        return true;
      })
      .catch(() => {
        this.clear();
        return false;
      })
      .finally(() => {
        this.refreshing = null;
      });
    return this.refreshing;
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.raw.post(`${this.url}/logout`, {}, { withCredentials: true }));
    } catch {
      this.clear();
    }
    this.clear();
    this.started = Promise.resolve(false);
    await this.router.navigateByUrl('/login');
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.raw.post<Envelope<{ accessToken: string }>>(
          `${this.url}/change-password`,
          { currentPassword, newPassword },
          { headers: { Authorization: `Bearer ${this.token}` }, withCredentials: true },
        ),
      );
      if (res.data.accessToken) this.token = res.data.accessToken;
    } catch (err) {
      throw toApiError(err);
    }
  }

  async sessionExpired(): Promise<void> {
    this.clear();
    this.started = Promise.resolve(false);
    await this.router.navigate(['/login'], { queryParams: { next: this.router.url, expired: 1 } });
  }
}
