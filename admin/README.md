# Embroidery Jobs – admin panel

The control panel for the team that runs the website. Built with Angular 21 (standalone components, signals, zoneless) and Angular Material. It talks only to the backend API in `../backend`.

> **Angular version.** The plan said "latest Angular". Angular 22 needs Node.js 22.22.3 or newer, and this machine has 22.21.1, so the panel uses Angular 21.2 (the latest release that runs on it). Moving to 22 later is `ng update @angular/core@22 @angular/cli@22 @angular/material@22` after upgrading Node.

## What it does

| Page | Permission | What you can do |
|---|---|---|
| Dashboard | dashboard.view | Work queues (jobs to approve, images to review, companies asking for verification, open reports), totals and a 14 day sign-up chart |
| Users | users.view | Search by mobile, name or company. Open a user to see their profile, then verify (users.verify) or block and unblock (users.block) |
| Jobs | jobs.view | Tabs per status. Approve or reject with a reason, feature for a number of days, edit, close, delete |
| Designers | designers.view | Verify, hide or show, feature for 7 or 30 days |
| Image review | portfolio.moderate | Approve or remove new photos, portfolio images and logos |
| Reports | reports.view | Read a report, then mark it checked, actioned or dismissed, take the content down and block the owner (reports.action) |
| Job categories, Locations, Skills and lists | categories / locations / master-data.manage | Add, rename (English, Hindi, Gujarati), reorder, turn on or off, delete when unused. Cities and areas also take a latitude and longitude for the website's nearby search |
| Website settings | settings.manage | Name, contacts, search engine text, languages, job expiry, auto-approval |
| Admins and roles | admins.manage | Create admins, change role and extra permissions, disable, set a new password |
| Audit log | audit.view | Every admin change with the values before and after |
| My account | any admin | Change your own password |

The menu and buttons follow the signed-in admin's permissions, but **the API checks every permission again**. Hiding a button is only for convenience.

## Requirements

- Node.js 22.21 or newer
- The backend API running with `http://localhost:4200` in `CORS_ORIGINS` (it is in the default)
- An admin account: in `../backend` run `npm run admin:create -- --email you@example.com --name "Your Name"` (default role super-admin)

## Setup

```bash
cd admin
npm install
npm start
```

Open http://localhost:4200 and sign in with the admin email and password. If another app already uses port 4200, run `npx ng serve --port 4300` and add `http://localhost:4300` to the backend's `CORS_ORIGINS`.

`.npmrc` sets `legacy-peer-deps=true` because npm 10 crashes on the Vitest peer dependency tree (`Cannot read properties of null (reading 'edgesOut')`). No peer dependency is missing; `npm ls` is clean.

## Environment

Angular builds a static site, so the API address is baked in at build time.

| File / variable | Used for |
|---|---|
| `src/environments/environment.development.ts` | `npm start`: API `http://localhost:4000/api/v1`, website `http://localhost:3000` |
| `src/environments/environment.ts` | `npm run build` |
| `ADMIN_API_URL` | When set, `npm run build` writes it into `environment.ts` first (`scripts/set-env.mjs`). Must end with `/api/v1`. Required on Vercel and CI |
| `ADMIN_WEB_URL` | Public website address, used for "View on website" links. Defaults to the API host |

Example: `ADMIN_API_URL=https://api.example.com/api/v1 ADMIN_WEB_URL=https://www.example.com npm run build`

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Dev server on port 4200 |
| `npm run build` | Production build into `dist/admin/browser` |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` | TypeScript check of the app and the tests |

## Folder structure

```
admin/
├── scripts/set-env.mjs          writes the API URL into environment.ts before a build
├── public/robots.txt            Disallow: /
├── vercel.json                  SPA fallback and noindex / security headers
└── src/
    ├── index.html               noindex meta, fonts
    ├── styles.scss              global styles: design system + Material theme + shared page classes
    ├── styles/design-system/    tokens (colours, type, spacing…), mixins, Material adapter
    ├── environments/
    └── app/
        ├── app.config.ts        router, HTTP + auth interceptor, zoneless, Material defaults
        ├── app.routes.ts        lazy pages, each with a permission guard
        ├── core/                api client, auth (session + refresh), interceptor, guards, menu, models, lookups
        ├── shared/              status chip, confirm dialog, name fields (en/hi/gu), list loader, pipes, toasts
        ├── layout/shell.*       side menu (filtered by permission) and top bar
        └── pages/               one folder per screen
```

Colours, fonts, spacing and radii come only from the design system (`@use 'design-system' as ds;` in component styles, `var(--color-…)` in CSS). Components never contain hex colours.

## How sign-in works

1. `POST /admin/auth/login` returns a short-lived **access token** (kept in memory only, never in localStorage) and sets the `ej_art` **refresh cookie** (HttpOnly, path `/api/v1/admin/auth`).
2. Every API call gets `Authorization: Bearer <token>` from the interceptor.
3. When a call returns 401, the interceptor calls `/admin/auth/refresh` once (cookie sent with `withCredentials`), stores the new token and repeats the call. If refresh fails, you go to the sign-in page with `?next=` so you return to the same page.
4. On page load the app tries a refresh, so a reload keeps you signed in.
5. Sign out calls `/admin/auth/logout`, which ends the session on the server and clears the cookie.

## Testing

`npm test` runs the component and unit tests (Vitest through the Angular test builder):

| File | Covers |
|---|---|
| `core/auth.spec.ts` | Session restore, permission checks, token refresh and retry |
| `core/guards.spec.ts` | Signed-out redirect keeps the wanted page, pages without permission go to "no access", home opens the first allowed page |
| `pages/login/login.spec.ts` | Empty form does not call the API, sign-in follows `next` but never to another site, API errors are shown |
| `pages/jobs/job-detail.spec.ts` | A moderator approves a pending job; support staff see no moderation buttons |
| `layout/shell.spec.ts` | The menu shows only the sections each role may open |
| `shared/format.spec.ts` | Date, money and label helpers |

`src/testing/session.ts` has the shared helpers (sign in as a role, HTTP test setup). The full browser tests live in `../e2e`.

By hand, with the backend seeded (`npm run seed && npm run seed:demo` in `../backend`):

1. Sign in with a wrong password → error message. Correct password → dashboard with "1 Jobs waiting for approval".
2. Reload → still signed in.
3. Jobs → "Waiting for approval: Helper" → Reject without a reason (blocked), then with a reason → Approve anyway → Feature 5 days → Edit vacancies → each shows a message and the audit log has an entry.
4. Users → search part of a mobile number → open a company → Verify company → Block (sign-in as that employer now fails) → Unblock.
5. Job categories → add "Sequins Work" with a Hindi name → slug fills itself → turn off → try deleting a used category (refused) → delete the new one.
6. Locations → India → Gujarat → Surat → New area → delete it.
7. Website settings → turn Gujarati off while it is the default → warning → fix → save → reload.
8. Admins and roles → New admin (moderator) with "Audit · View" → sign in as a support admin: Settings and Image review are missing from the menu and `/settings` shows "no access".
9. Narrow the window to phone size → the menu opens from the ☰ button.

## Deploying to Vercel

1. New project → root directory `admin` → framework "Other" (settings come from `vercel.json`).
2. Environment variables: `ADMIN_API_URL`, `ADMIN_WEB_URL`.
3. On the API (Render): add the admin domain to `CORS_ORIGINS`. If the admin and API are on different sites (for example `*.vercel.app` and `*.onrender.com`), set `COOKIE_SAMESITE=none` so the refresh cookie is sent. With your own domain (`admin.example.com` + `api.example.com`) keep `lax`.
4. The panel is never indexed: `noindex` meta, `X-Robots-Tag` header and `robots.txt`.
5. `vercel.json` also sends a Content Security Policy: scripts only from the panel itself, styles and fonts from Google Fonts, no frames. Because of it, the production build turns off Angular's critical-CSS inlining (`inlineCritical: false` in `angular.json`), which would otherwise add an inline `onload` script. After the API domain is known, replace `https:` in `connect-src` and `img-src` with the API and R2 domains.
