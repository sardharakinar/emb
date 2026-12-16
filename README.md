# Embroidery Jobs

A job portal for the embroidery industry in India: workers and designers find work, workshops post jobs and hire, and an admin team checks every job before it goes live. English, Hindi and Gujarati.

| Folder | What it is | Stack | Hosted on |
|---|---|---|---|
| `web/` | Public website plus worker and employer accounts | Next.js 16, TypeScript, SCSS | Vercel |
| `admin/` | Admin panel | Angular 21, Angular Material | Vercel |
| `backend/` | REST API at `/api/v1` | Node.js 22, Express 5, Mongoose 9, Zod 4 | Render |
| `e2e/` | Browser tests across all three | Playwright | GitHub Actions |
| — | Database | MongoDB | MongoDB Atlas |
| — | Photos | Cloudflare R2 | Cloudflare |

Each folder has its own `package.json`, `.env.example` and README with setup, environment variables, folder structure and how to test it.

## Run it on your computer

Needs Node.js 22. MongoDB is optional: without it, use the in-memory database that the E2E stack starts.

```bash
cd backend && cp .env.example .env && npm install
cd ../web && cp .env.example .env.local && npm install
cd ../admin && npm install
```

Fill `MONGODB_URI`, `JWT_SECRET` and `OTP_SECRET` in `backend/.env` (see `backend/README.md`), then in three terminals:

```bash
cd backend && npm run seed && npm run seed:demo && npm run dev
cd web && npm run dev
cd admin && npm start
```

Website http://localhost:3000, admin http://localhost:4200, API http://localhost:4000/api/v1. Create an admin with `npm run admin:create -- --email you@example.com --name "You"` in `backend`. In development the OTP is shown on the login form.

Without a MongoDB: `cd e2e && npm install && npm run stack` starts an in-memory database with demo data and the API on port 4000 (admins `owner@example.com` / `Owner2026pass` and `support@example.com` / `Support2026pass`).

## Tests

| Where | Command | What it covers |
|---|---|---|
| `backend` | `npm test` | Unit and API tests (in-memory MongoDB): auth, every route against every role, job posting rules, search, admin approval, notifications, sitemap, private data, security headers |
| `web` | `npm test` | Component tests (OTP login, contact buttons, job card, pagination) and SEO, sitemap and format helpers |
| `admin` | `npm test` | Component tests (login, job approval, role-based menu, route guards) and auth refresh |
| `e2e` | `npx playwright test` | Full hiring flow in a real browser, and layout on phone, tablet and desktop |

Other checks: `npm run lint`, `npm run typecheck`, `npm run check:i18n` and `npm run check:brand` in `web`; `npm run typecheck` in `admin`; `npm run db:explain` in `backend`.

GitHub Actions runs all of it on every push (`.github/workflows/ci.yml`).

## Deploying

See [DEPLOY-CHECKLIST.md](DEPLOY-CHECKLIST.md) for a tick-box list of every step and what to check, and [DEPLOYMENT.md](DEPLOYMENT.md) for the details: Atlas, R2, MSG91, Render (`render.yaml`), two Vercel projects, domains, the smoke test (`scripts/smoke.mjs`), search engines, releases and rollback.
