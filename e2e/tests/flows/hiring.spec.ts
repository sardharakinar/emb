import { expect, test, type Page } from '@playwright/test';
import { ADMIN, API, OWNER, SUPPORT, WEB, adminLogin, collectErrors, uniqueMobile, visible, webLogin } from '../support';

test.describe.configure({ mode: 'serial' });

const suffix = String(Date.now()).slice(-5);
const TITLE = `Aari Work Karigar ${suffix}`;
const COMPANY = `Shree Ganesh Embroidery ${suffix}`;
const EMPLOYER = uniqueMobile('8');
const WORKER = uniqueMobile('9');

let employer: Page;
let worker: Page;
let jobPath = '';
const errors: string[] = [];

test.beforeAll(async ({ browser }) => {
  employer = await browser.newPage();
  worker = await browser.newPage();
  errors.push(...collectErrors(employer), ...collectErrors(worker));
});

test.afterAll(async () => {
  await employer.close();
  await worker.close();
});

test('an employer registers, fills the company profile and submits a job', async () => {
  const page = employer;
  await webLogin(page, EMPLOYER, '/en/register/employer');
  await expect(page).toHaveURL(`${WEB}/en/account/company`);
  await visible(page, 'input[autocomplete=organization]').fill(COMPANY);
  await visible(page, 'input[autocomplete=name]').fill('Mahesh Desai');
  await visible(page, 'label:has-text("City") select').selectOption({ label: 'Surat' });
  await expect(visible(page, 'label:has-text("Area") select').locator('option')).not.toHaveCount(1);
  await visible(page, 'label:has-text("Area") select').selectOption({ label: 'Katargam' });
  await visible(page, 'label.check:has-text("Saree")').click();
  await visible(page, 'button:has-text("Save company profile")').click();
  await expect(visible(page, 'text=Company profile saved')).toBeVisible();

  await visible(page, 'header >> text=Post a Job').click();
  await expect(page).toHaveURL(`${WEB}/en/account/jobs/new`);
  await visible(page, 'input[placeholder*="Multi-head"]').fill(TITLE);
  await visible(page, 'label:has-text("Type of work") select').selectOption({ label: 'Aari Work' });
  await visible(page, 'textarea').fill('Aari work on bridal blouses. Own frame provided. Day shift.');
  await visible(page, 'button:has-text("Submit job")').click();
  await expect(visible(page, 'text=Enter a salary or tick')).toBeVisible();
  await visible(page, 'label:has-text("From (₹)") input').fill('16000');
  await visible(page, 'label:has-text("To (₹)") input').fill('22000');
  await visible(page, 'button:has-text("Submit job")').click();

  await expect(page).toHaveURL(`${WEB}/en/account/jobs`);
  await expect(visible(page, 'text=Job sent for review')).toBeVisible();
  await expect(visible(page, 'article').filter({ hasText: TITLE }).locator('.chip')).toHaveText('Waiting for review');
});

test('the job is not public before approval', async ({ request }) => {
  const res = await request.get(`${API}/jobs?q=${encodeURIComponent(TITLE)}`);
  expect(res.ok()).toBe(true);
  expect((await res.json()).data).toEqual([]);
});

test('support staff cannot approve jobs or open settings', async ({ page }) => {
  await adminLogin(page, SUPPORT);
  await page.goto(`${ADMIN}/jobs?status=pending`);
  await page.getByRole('link', { name: TITLE }).click();
  await expect(page.getByRole('heading', { name: TITLE })).toBeVisible();
  await expect(page.getByRole('button', { name: /Approve/ })).toHaveCount(0);
  await page.goto(`${ADMIN}/settings`);
  await expect(page).toHaveURL(/no-access/);
});

test('the owner approves the job in the admin panel', async ({ page }) => {
  await adminLogin(page, OWNER);
  await page.goto(`${ADMIN}/jobs?status=pending`);
  await page.getByRole('link', { name: TITLE }).click();
  await expect(page.getByText('This job is waiting for approval.')).toBeVisible();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByText('Job approved. The employer was told.')).toBeVisible();
  const live = page.getByRole('link', { name: 'View on website' });
  jobPath = new URL((await live.getAttribute('href'))!).pathname;
  expect(jobPath).toMatch(/^\/job\/aari-work-karigar-/);
});

test('visitors find the job, see JobPosting data and no phone number', async ({ page }) => {
  await page.goto(`${WEB}/en/jobs?q=${encodeURIComponent(TITLE)}`);
  await visible(page, `a:has-text("${TITLE}")`).first().click();
  await expect(page).toHaveURL(`${WEB}/en${jobPath}`);
  await expect(visible(page, 'h1')).toHaveText(TITLE);

  const data = await page.locator('script[type="application/ld+json"]').allTextContents();
  const posting = data.map((d) => JSON.parse(d)).find((d) => d['@type'] === 'JobPosting');
  expect(posting).toMatchObject({ title: TITLE, hiringOrganization: { name: COMPANY } });
  expect(await page.content()).not.toMatch(/\+91\s?\d{5}\s?\d{5}/);
  await expect(visible(page, 'a:has-text("Log in to call or WhatsApp")')).toBeVisible();
});

test('a worker registers, creates a profile and applies', async () => {
  const page = worker;
  await webLogin(page, WORKER, '/en/register/worker');
  await expect(page).toHaveURL(`${WEB}/en/account/profile`);
  await visible(page, 'input[autocomplete=name]').fill('Kishan Rathod');
  await visible(page, 'label:has-text("City") select').selectOption({ label: 'Surat' });
  await expect(visible(page, 'label:has-text("Area") select').locator('option')).not.toHaveCount(1);
  await visible(page, 'label:has-text("Area") select').selectOption({ label: 'Varachha' });
  await visible(page, 'label.check:has-text("Aari Work")').first().click();
  await visible(page, 'label.check:has-text("Full-time")').first().click();
  await visible(page, 'button:has-text("Save profile")').click();
  await expect(visible(page, 'text=Profile saved')).toBeVisible();

  await page.goto(`${WEB}/en${jobPath}`);
  await visible(page, 'button:has-text("Apply for this job")').click();
  await visible(page, 'textarea').fill('I can start from Monday.');
  await visible(page, 'button:has-text("Send application")').click();
  await expect(visible(page, 'text=Application sent')).toBeVisible();
});

test('the employer sees the applicant, reveals the number and shortlists', async () => {
  const page = employer;
  await page.goto(`${WEB}/en/account/jobs`);
  await visible(page, 'article').filter({ hasText: TITLE }).locator('a[href$="/applications"]').click();
  const card = visible(page, 'article').filter({ hasText: 'Kishan Rathod' });
  await expect(card).toBeVisible();
  expect(await page.content()).not.toContain(WORKER);
  await card.locator('button:has-text("Call")').click();
  await expect(card).toContainText(WORKER.slice(-4));
  await card.locator('button:has-text("Shortlist")').click();
  await expect(card.locator('.chip')).toHaveText('Shortlisted');
});

test('the worker sees the new status and a notification', async () => {
  const page = worker;
  await page.goto(`${WEB}/en/account/applications`);
  const row = visible(page, `main div:has(> article:has-text("${TITLE}"))`);
  await expect(row.locator(':scope > div > .chip')).toHaveText('Shortlisted');
  await page.goto(`${WEB}/en/account/notifications`);
  await expect(visible(page, 'main')).toContainText(TITLE);
});

test('no page errors happened during the flow', () => {
  expect(errors).toEqual([]);
});
