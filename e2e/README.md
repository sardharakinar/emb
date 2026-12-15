# Embroidery Jobs – browser tests

Playwright tests that run the real API, website and admin panel together.

## What runs

`npx playwright test` starts three servers (or reuses them if they are already running on these ports):

| Server | Command | Address |
|---|---|---|
| API + in-memory MongoDB | `node stack.mjs` (seeds, demo data, two admins) | http://localhost:4000 |
| Website (production build) | `npm run build && npm run start` in `../web` | http://localhost:3000 |
| Admin panel | `ng serve` in `../admin` | http://localhost:4300 |

Admins created by `stack.mjs`: `owner@example.com` / `Owner2026pass` (super admin) and `support@example.com` / `Support2026pass` (support).

## Tests

| File | Project | Covers |
|---|---|---|
| `tests/flows/hiring.spec.ts` | `flows` (desktop) | Employer registers with OTP, fills the company, posts a job (salary rule checked) → job is not public → support staff cannot approve or open settings → owner approves in the admin panel → visitors find the job, the page has `JobPosting` data and no phone number → worker registers, makes a profile and applies → employer sees the applicant, reveals the number, shortlists → worker sees "Shortlisted" and a notification → no page errors |
| `tests/responsive.spec.ts` | `mobile` (Pixel 7), `tablet` (iPad Mini), `desktop` (1440 px) | Nine website pages and a job page have nothing wider than the screen and no console errors, the contact button is big enough to tap, the website menu and the admin menu work at each size |

## Setup and run

```bash
cd ../backend && npm install
cd ../web && npm install
cd ../admin && npm install
cd ../e2e && npm install
npx playwright install chromium
npx playwright test
```

The first run downloads MongoDB 7.0.14 (cached afterwards) and builds the website, so it takes a few minutes. Useful options:

```bash
npx playwright test --project=flows
npx playwright test --project=mobile
npx playwright test --headed
npx playwright show-report
```

Ports 3000, 4000 and 4300 must be free, or already serving this project. The database lives in `.mongo-data/` and is wiped at each start. The website's `.next/cache` is cleared before the build, because every run creates new database ids.
