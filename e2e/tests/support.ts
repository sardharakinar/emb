import { expect, type Page } from '@playwright/test';

export const WEB = 'http://localhost:3000';
export const ADMIN = 'http://localhost:4300';
export const API = 'http://localhost:4000/api/v1';

export const OWNER = { email: 'owner@example.com', password: 'Owner2026pass' };
export const SUPPORT = { email: 'support@example.com', password: 'Support2026pass' };

export function uniqueMobile(prefix = '9') {
  return prefix + String(Date.now()).slice(-6) + String(Math.floor(Math.random() * 900) + 100);
}

export const visible = (page: Page, selector: string) => page.locator(`${selector} >> visible=true`);

export async function webLogin(page: Page, mobile: string, path: string) {
  await page.goto(WEB + path);
  await visible(page, 'input[type=tel]').fill(mobile);
  await visible(page, 'button:has-text("Send OTP")').click();
  const note = visible(page, 'text=Development OTP');
  await expect(note).toBeVisible();
  const code = (await note.innerText()).match(/\d{6}/)![0];
  await visible(page, 'input[autocomplete=one-time-code]').fill(code);
  await visible(page, 'button:has-text("Verify and continue")').click();
}

export async function adminLogin(page: Page, who: { email: string; password: string }) {
  await page.goto(`${ADMIN}/login`);
  await page.getByLabel('Email').fill(who.email);
  await page.getByLabel('Password', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text())) errors.push(m.text());
  });
  return errors;
}
