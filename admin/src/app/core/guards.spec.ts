import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { homeGuard, permissionGuard, signedInGuard } from './guards';
import { API, setup, signInAs } from '../../testing/session';

const route = (permission: string[]) => ({ data: { permission } }) as unknown as ActivatedRouteSnapshot;
const state = (url: string) => ({ url }) as RouterStateSnapshot;
const run = <T>(fn: () => T) => TestBed.runInInjectionContext(fn);
const url = (result: unknown) => TestBed.inject(Router).serializeUrl(result as UrlTree);

describe('route guards', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    backend = setup();
  });

  afterEach(() => backend.verify());

  it('sends signed-out admins to login and keeps the page they wanted', async () => {
    const result = run(() => signedInGuard(route([]), state('/reports?status=open')));
    backend.expectOne(`${API}/admin/auth/refresh`).flush({ success: false, error: { code: 'UNAUTHENTICATED' } }, { status: 401, statusText: 'Unauthorized' });
    expect(url(await result)).toBe('/login?next=%2Freports%3Fstatus%3Dopen');
  });

  it('blocks pages the admin has no permission for', async () => {
    await signInAs(backend, 'support');
    expect(run(() => permissionGuard(route(['jobs.view']), state('/jobs')))).toBe(true);
    expect(url(run(() => permissionGuard(route(['settings.manage']), state('/settings'))))).toBe('/no-access');
  });

  it('opens the first page each role may see', async () => {
    await signInAs(backend, 'moderator');
    expect(url(run(() => homeGuard(route([]), state('/'))))).toBe('/dashboard');
  });
});
