import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OtpForm } from '@/components/forms/OtpForm';
import { router } from '../setup';
import { anonymous, fail, mockApi, ok, renderWithProviders, signedIn } from '../helpers';

const sent = ok({ mobile: '+9198•••••345', expiresInSec: 300, resendInSec: 60, devOtp: '482913' });
const session = (role: 'worker' | 'employer', isNewUser: boolean) =>
  ok({ accessToken: 'new-token', isNewUser, user: { id: 'u9', mobile: '+919825012345', role, status: 'active', preferredLanguage: 'en' } });

function form(presetRole?: 'worker' | 'employer') {
  return renderWithProviders(<OtpForm title="Log in" text="Use your mobile number" presetRole={presetRole} />);
}

describe('OtpForm', () => {
  it('only enables Send OTP for a 10-digit number and strips letters', async () => {
    mockApi(anonymous);
    const user = userEvent.setup();
    form();
    const input = await screen.findByRole('textbox', { name: /mobile/i });
    const send = screen.getByRole('button', { name: 'Send OTP' });
    await user.type(input, '98ab250');
    expect(input).toHaveProperty('value', '98250');
    expect(send).toHaveProperty('disabled', true);
    await user.type(input, '12345');
    expect(send).toHaveProperty('disabled', false);
  });

  it('logs in a new number after asking for the role', async () => {
    const { calls } = mockApi({
      ...anonymous,
      'POST /auth/otp/request': sent,
      'POST /auth/otp/verify': (body) => ((body as { role?: string }).role ? session('worker', true) : fail(400, 'ROLE_REQUIRED')),
    });
    const user = userEvent.setup();
    form();
    await user.type(await screen.findByRole('textbox', { name: /mobile/i }), '9825012345');
    await user.click(screen.getByRole('button', { name: 'Send OTP' }));

    expect(await screen.findByText('Development OTP: 482913')).toBeTruthy();
    expect(screen.getByText(/\+9198•••••345/)).toBeTruthy();
    await user.type(screen.getByRole('textbox', { name: /6-digit OTP/ }), '482913');
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));

    await user.click(await screen.findByRole('radio', { name: /I want work/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/en/account/profile'));
    const verifies = calls.filter((c) => c.path === '/auth/otp/verify');
    expect(verifies).toHaveLength(2);
    expect(verifies[0].body).toMatchObject({ mobile: '9825012345', otp: '482913', preferredLanguage: 'en' });
    expect(verifies[1].body).toMatchObject({ role: 'worker' });
  });

  it('sends an existing employer back to the page they came from', async () => {
    mockApi({ ...anonymous, 'POST /auth/otp/request': sent, 'POST /auth/otp/verify': session('employer', false) });
    const user = userEvent.setup();
    renderWithProviders(<OtpForm title="Log in" text="" next="/en/job/zari-karigar-1a2b3c" />);
    await user.type(await screen.findByRole('textbox', { name: /mobile/i }), '9825012345');
    await user.click(screen.getByRole('button', { name: 'Send OTP' }));
    await user.type(await screen.findByRole('textbox', { name: /6-digit OTP/ }), '482913');
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/en/job/zari-karigar-1a2b3c'));
  });

  it('ignores a next link to another site', async () => {
    mockApi({ ...anonymous, 'POST /auth/otp/request': sent, 'POST /auth/otp/verify': session('worker', false) });
    const user = userEvent.setup();
    renderWithProviders(<OtpForm title="Log in" text="" next="//evil.example.com/en/" />);
    await user.type(await screen.findByRole('textbox', { name: /mobile/i }), '9825012345');
    await user.click(screen.getByRole('button', { name: 'Send OTP' }));
    await user.type(await screen.findByRole('textbox', { name: /6-digit OTP/ }), '482913');
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/en'));
  });

  it('shows how many tries are left after a wrong code', async () => {
    mockApi({ ...anonymous, 'POST /auth/otp/request': sent, 'POST /auth/otp/verify': fail(400, 'OTP_INVALID', { attemptsLeft: 3 }) });
    const user = userEvent.setup();
    form('worker');
    await user.type(await screen.findByRole('textbox', { name: /mobile/i }), '9825012345');
    await user.click(screen.getByRole('button', { name: 'Send OTP' }));
    await user.type(await screen.findByRole('textbox', { name: /6-digit OTP/ }), '111111');
    await user.click(screen.getByRole('button', { name: 'Verify and continue' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Wrong code. 3 tries left.');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('tells a logged-in user they are already in, with a masked number', async () => {
    mockApi(signedIn('worker'));
    form();
    const note = await screen.findByText(/You are logged in as/);
    expect(note.textContent).not.toContain('9825012345');
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
