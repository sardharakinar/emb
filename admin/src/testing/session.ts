import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EnvironmentProviders, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Routes } from '@angular/router';
import { environment } from '../environments/environment';
import { Auth } from '../app/core/auth';
import { authInterceptor } from '../app/core/auth.interceptor';
import { Admin, Permission, PERMISSIONS as ALL_PERMISSIONS } from '../app/core/models';

export const API = environment.apiUrl;

export const PERMISSIONS: Record<Admin['role'], Permission[]> = {
  'super-admin': [...ALL_PERMISSIONS],
  moderator: [
    'dashboard.view', 'users.view', 'users.block', 'users.verify', 'jobs.view', 'jobs.approve', 'jobs.edit', 'jobs.feature',
    'designers.view', 'designers.verify', 'designers.feature', 'portfolio.moderate', 'categories.manage', 'locations.manage',
    'master-data.manage', 'reports.view', 'reports.action',
  ],
  support: ['dashboard.view', 'users.view', 'jobs.view', 'designers.view', 'reports.view'],
};

export function adminWith(role: Admin['role']): Admin {
  return { id: `a-${role}`, name: `${role} admin`, email: `${role}@example.com`, role, permissions: PERMISSIONS[role], status: 'active', lastLoginAt: null };
}

export function setup(routes: Routes = [], providers: (Provider | EnvironmentProviders)[] = []): HttpTestingController {
  TestBed.configureTestingModule({
    providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), ...providers],
  });
  return TestBed.inject(HttpTestingController);
}

export async function signInAs(backend: HttpTestingController, role: Admin['role']): Promise<Admin> {
  const admin = adminWith(role);
  const pending = TestBed.inject(Auth).start();
  backend.expectOne(`${API}/admin/auth/refresh`).flush({ success: true, data: { accessToken: `token-${role}`, tokenType: 'Bearer', expiresIn: 900, admin } });
  await pending;
  return admin;
}

export const flushMicrotasks = () => new Promise((resolve) => setTimeout(resolve));
