import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ContactButtons } from '@/components/contact/ContactButtons';
import { anonymous, fail, mockApi, ok, renderWithProviders, signedIn } from '../helpers';

const props = { endpoint: '/jobs/j1/contact', loginNext: '/en/job/zari-karigar-1a2b3c', whatsappText: 'Hello' };

describe('ContactButtons', () => {
  it('asks anonymous visitors to log in and never fetches the number', async () => {
    const { calls } = mockApi(anonymous);
    renderWithProviders(<ContactButtons {...props} />);
    const link = await screen.findByRole('link', { name: /Log in to call or WhatsApp/ });
    expect(link.getAttribute('href')).toBe('/en/login?next=%2Fen%2Fjob%2Fzari-karigar-1a2b3c');
    expect(screen.queryByRole('button', { name: /Call/ })).toBeNull();
    expect(calls.some((c) => c.path.includes('/contact'))).toBe(false);
  });

  it('fetches the number with the access token only when Call is pressed', async () => {
    const { calls } = mockApi({ ...signedIn(), 'GET /jobs/j1/contact?channel=call': ok({ phone: '+919825012345', whatsapp: null }) });
    const user = userEvent.setup();
    renderWithProviders(<ContactButtons {...props} />);
    const call = await screen.findByRole('button', { name: /Call/ });
    expect(calls.some((c) => c.path.includes('/contact'))).toBe(false);
    await user.click(call);
    expect(await screen.findByText('Phone: +919825012345')).toBeTruthy();
    const contact = calls.find((c) => c.path.includes('/contact'));
    expect(contact?.headers.Authorization).toBe('Bearer token-1');
  });

  it('explains the daily contact limit', async () => {
    mockApi({ ...signedIn(), 'GET /jobs/j1/contact?channel=call': fail(429, 'CONTACT_LIMIT') });
    const user = userEvent.setup();
    renderWithProviders(<ContactButtons {...props} showWhatsapp={false} />);
    await user.click(await screen.findByRole('button', { name: /Call/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/contact limit/);
    expect(screen.queryByRole('button', { name: /WhatsApp/ })).toBeNull();
  });
});
