import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { Auth } from './auth';
import { authInterceptor } from './auth.interceptor';
import { Admin } from './models';

const API = environment.apiUrl;
const admin: Admin = {
  id: 'a1',
  name: 'Mod',
  email: 'mod@example.com',
  role: 'moderator',
  permissions: ['dashboard.view', 'jobs.view', 'jobs.approve'],
  status: 'active',
  lastLoginAt: null,
};
const session = (token: string) => ({ success: true, data: { accessToken: token, tokenType: 'Bearer', expiresIn: 900, admin } });

describe('Auth and interceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: Auth;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(Auth);
  });

  afterEach(() => backend.verify());

  async function signIn(token = 'first'): Promise<void> {
    const pending = auth.start();
    const req = backend.expectOne(`${API}/admin/auth/refresh`);
    expect(req.request.withCredentials).toBe(true);
    req.flush(session(token));
    expect(await pending).toBe(true);
  }

  it('restores the session from the refresh cookie and checks permissions', async () => {
    await signIn();
    expect(auth.admin()?.email).toBe('mod@example.com');
    expect(auth.can('jobs.approve')).toBe(true);
    expect(auth.can('jobs.approve', 'admins.manage')).toBe(false);
    expect(auth.canAny(['admins.manage', 'jobs.view'])).toBe(true);
  });

  it('stays signed out when the refresh cookie is missing', async () => {
    const pending = auth.start();
    backend.expectOne(`${API}/admin/auth/refresh`).flush({ success: false, error: { code: 'UNAUTHENTICATED' } }, { status: 401, statusText: 'Unauthorized' });
    expect(await pending).toBe(false);
    expect(auth.signedIn()).toBe(false);
  });

  it('adds the bearer token and retries once after refreshing an expired token', async () => {
    await signIn('old');
    const result = firstValueFrom(http.get<{ data: string }>(`${API}/admin/dashboard`));

    const first = backend.expectOne(`${API}/admin/dashboard`);
    expect(first.request.headers.get('Authorization')).toBe('Bearer old');
    first.flush({ success: false, error: { code: 'TOKEN_EXPIRED' } }, { status: 401, statusText: 'Unauthorized' });

    await Promise.resolve();
    backend.expectOne(`${API}/admin/auth/refresh`).flush(session('new'));
    await new Promise((r) => setTimeout(r));

    const retry = backend.expectOne(`${API}/admin/dashboard`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new');
    retry.flush({ data: 'ok' });
    expect((await result).data).toBe('ok');
  });

  it('does not touch requests to other hosts', () => {
    http.get('https://example.com/x').subscribe();
    const req = backend.expectOne('https://example.com/x');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });
});
