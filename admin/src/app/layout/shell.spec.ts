import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Shell } from './shell';
import { NAV } from '../core/nav';
import { setup, signInAs } from '../../testing/session';

describe('Shell menu', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    backend = setup();
  });

  async function menuFor(role: 'super-admin' | 'moderator' | 'support') {
    await signInAs(backend, role);
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('nav a')].map((a) => a.textContent?.replace(/\s+/g, ' ').trim());
  }

  it('shows every section to a super admin', async () => {
    const items = await menuFor('super-admin');
    expect(items.join('|')).toContain('Admins and roles');
    expect(items.join('|')).toContain('Audit log');
    expect(items.length).toBe(NAV.flatMap((g) => g.items).length);
  });

  it('shows support staff only what they can open', async () => {
    const items = (await menuFor('support')).join('|');
    for (const label of ['Dashboard', 'Users', 'Jobs', 'Designers', 'Reports']) expect(items).toContain(label);
    for (const label of ['Image review', 'Job categories', 'Website settings', 'Admins and roles', 'Audit log']) expect(items).not.toContain(label);
  });
});
