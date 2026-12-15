import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { LoginPage } from './login';
import { API, adminWith, flushMicrotasks, setup } from '../../../testing/session';

describe('LoginPage', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    backend = setup();
  });

  afterEach(() => backend.verify());

  async function render(next?: string) {
    const fixture = TestBed.createComponent(LoginPage);
    if (next) fixture.componentRef.setInput('next', next);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const type = async (selector: string, value: string) => {
      const input = el.querySelector(selector) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = async () => {
      (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    return { fixture, el, type, submit };
  }

  it('does not call the API when the form is empty', async () => {
    const { el, submit } = await render();
    await submit();
    backend.expectNone(`${API}/admin/auth/login`);
    expect(el.textContent).toContain('Enter your admin email');
  });

  it('signs in and opens the page from the next link', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const { type, submit } = await render('/jobs?status=pending');
    await type('input[type=email]', '  mod@example.com ');
    await type('input[type=password]', 'Secret2026pass');
    await submit();
    const req = backend.expectOne(`${API}/admin/auth/login`);
    expect(req.request.body).toEqual({ email: 'mod@example.com', password: 'Secret2026pass' });
    expect(req.request.withCredentials).toBe(true);
    req.flush({ success: true, data: { accessToken: 't', tokenType: 'Bearer', expiresIn: 900, admin: adminWith('moderator') } });
    await flushMicrotasks();
    expect(navigate).toHaveBeenCalledWith('/jobs?status=pending');
  });

  it('never follows a next link to another site', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const { type, submit } = await render('//evil.example.com');
    await type('input[type=email]', 'mod@example.com');
    await type('input[type=password]', 'Secret2026pass');
    await submit();
    backend.expectOne(`${API}/admin/auth/login`).flush({ success: true, data: { accessToken: 't', tokenType: 'Bearer', expiresIn: 900, admin: adminWith('moderator') } });
    await flushMicrotasks();
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('shows the error from the API', async () => {
    const { fixture, el, type, submit } = await render();
    await type('input[type=email]', 'mod@example.com');
    await type('input[type=password]', 'wrong');
    await submit();
    backend
      .expectOne(`${API}/admin/auth/login`)
      .flush({ success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is wrong' } }, { status: 401, statusText: 'Unauthorized' });
    await flushMicrotasks();
    await fixture.whenStable();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('Email or password is wrong');
  });
});
