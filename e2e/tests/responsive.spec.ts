import { expect, test, type Page } from '@playwright/test';
import { ADMIN, OWNER, WEB, adminLogin, collectErrors, visible } from './support';

const PAGES = ['/en', '/en/jobs', '/en/jobs/surat', '/gu/jobs/surat', '/en/designers', '/en/login', '/en/register/employer', '/en/faq', '/hi/about'];

async function overflow(page: Page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll('body *')]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return box.width > 0 && box.right > width + 1 && style.position !== 'fixed' && !el.closest('[aria-hidden="true"], .visually-hidden, .skip-link');
      })
      .slice(0, 3)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`);
    return { scroll: document.documentElement.scrollWidth - width, wide };
  });
}

for (const path of PAGES) {
  test(`website ${path} fits the screen`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto(WEB + path);
    await page.waitForLoadState('networkidle');
    await expect(visible(page, 'h1').first()).toBeVisible();
    const result = await overflow(page);
    expect(result, `elements wider than the screen: ${result.wide.join(', ')}`).toEqual({ scroll: 0, wide: [] });
    expect(errors).toEqual([]);
  });
}

test('website job page fits the screen and keeps the contact button reachable', async ({ page }) => {
  await page.goto(`${WEB}/en/jobs`);
  await visible(page, 'main article h3 a').first().click();
  await expect(page).toHaveURL(/\/en\/job\//);
  expect((await overflow(page)).scroll).toBe(0);
  const contact = visible(page, 'a:has-text("Log in to call or WhatsApp")').first();
  await contact.scrollIntoViewIfNeeded();
  const box = await contact.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(40);
});

test('website menu works at this size', async ({ page }) => {
  await page.goto(`${WEB}/en`);
  const findJobs = page.locator('header').getByRole('link', { name: 'Find Jobs' });
  if (!(await findJobs.isVisible())) {
    await page.locator('header').getByRole('button', { name: 'Menu' }).click();
  }
  await findJobs.click();
  await expect(page).toHaveURL(`${WEB}/en/jobs`);
});

test('admin panel fits the screen and the menu opens', async ({ page }) => {
  await adminLogin(page, OWNER);
  await page.goto(`${ADMIN}/jobs`);
  await expect(page.getByRole('heading', { name: 'Jobs', exact: true })).toBeVisible();
  const jobsLink = page.getByRole('link', { name: 'Users' });
  if (!(await jobsLink.isVisible())) {
    await page.getByRole('button', { name: /menu/i }).first().click();
  }
  await jobsLink.click();
  await expect(page).toHaveURL(`${ADMIN}/users`);
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(scroll).toBe(0);
});
