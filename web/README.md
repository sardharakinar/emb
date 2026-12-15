# Embroidery Jobs – website

Public website built with Next.js 16 (App Router, TypeScript, SCSS). It shows jobs and designers from the API, handles mobile OTP login, and works in English, Hindi and Gujarati.

## Requirements

- Node.js 22
- The backend API running (see `../backend/README.md`). `npm run build` prerenders pages from the API, so the API must be reachable during the build.

## Setup

```bash
cd web
npm install
cp .env.example .env.local
npm run dev
```

For local data, in `../backend` run `npm run seed` and then `npm run seed:demo` before starting the API.

Open http://localhost:3000. You are redirected to `/en`, `/hi` or `/gu` based on the `NEXT_LOCALE` cookie or your browser language.

## Environment variables

| Name | Example | Used for |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Canonical URLs, hreflang, Open Graph, JSON-LD |
| `NEXT_PUBLIC_SITE_NAME` | `Embroidery Jobs` | Titles and brand text |
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000/api/v1` | Browser calls (login, contact numbers, areas). Its origin is added to the Content Security Policy |
| `NEXT_PUBLIC_MEDIA_URL` | `https://media.example.com` | Optional. The R2 public URL for photos. When set, the CSP only allows images from it; when empty, any `https:` image is allowed |
| `API_URL` | `http://localhost:4000/api/v1` | Server-side data fetching. Can be a private URL in production |
| `INTERNAL_API_KEY` | same value as the API's `INTERNAL_API_KEY` | Server only (no `NEXT_PUBLIC_`). Stops the API's per-IP limiter from counting page renders. Leave empty if the API has none |

The backend `CORS_ORIGINS` must include the website origin, because login uses httpOnly cookies with `credentials: 'include'`. In production the R2 bucket CORS must also allow `PUT` from the website origin (see the backend README).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build (needs the API) |
| `npm start` | Runs the production build |
| `npm run lint` | ESLint |
| `npm run check:i18n` | Checks that `en`, `hi` and `gu` messages have exactly the same keys |
| `npm test` | Component and unit tests (Vitest + Testing Library, in `tests/`) |
| `npm run typecheck` | TypeScript check, including the tests |
| `npm run check:brand` | Checks that `src/lib/brand.ts` (used by Open Graph images, the manifest and the theme colour) has the same colours as the SCSS tokens |

## Folder structure

```
src/
  app/
    [locale]/            every page lives under the language segment
      page.tsx           home
      jobs/              /jobs, /jobs/[city], /jobs/[city]/[category]
      job/[slug]/        job detail with JobPosting JSON-LD
      designers/         designer search
      designer/[id]/     designer profile
      login/ register/   OTP login and registration (noindex)
      account/           logged-in area (noindex)
                         workers: overview, profile, designer, applications, saved, alerts
                         employers: overview, company, jobs, jobs/new, jobs/[id]/edit, jobs/[id]/applications
                         both: notifications, settings (WhatsApp/SMS choice, delete account)
      about/ contact/ faq/ privacy/ terms/
    robots.ts
  components/            layout, jobs, designers, forms, contact, home, seo, ui, pages, account,
                         notifications (header bell, message text), report (report dialog)
  lib/
    api/                 server.ts (cached fetches), client.ts (browser), errors.ts
    auth/AuthProvider    session state, OTP login, silent refresh
    i18n/                locales, dictionaries, formatting
    format.ts            salary, experience, rate and place text
    upload.ts            shrinks an image, then presign → PUT → confirm
    errors.ts            turns API error codes into translated messages
    seo.ts               canonical, hreflang, robots metadata
  messages/              en.json, hi.json, gu.json (same keys in all three)
  styles/                design system (tokens, functions, mixins) and globals.scss
  proxy.ts               redirects paths without a language to the right one
```

## How it works

- **Rendering.** Cache Components is on. Static pages (home, about, FAQ, privacy, terms, contact) are prerendered. Search and detail pages prerender a skeleton and stream the results. API data is cached with `'use cache'`: master data for hours, jobs and designers for minutes.
- **Languages.** Every URL starts with `/en`, `/hi` or `/gu`. Texts come from `src/messages/*.json`. Category, city and area names come from the API in all three languages. The language menu saves the choice in a cookie and in the user's profile when logged in.
- **Login.** Mobile number → 6-digit OTP → role (only for new numbers). The access token stays in memory, and the refresh token is an httpOnly cookie set by the API. When `SMS_PROVIDER=console` on the API, the OTP is shown on the form for development.
- **Worker account.** `/account` pages render in the browser after login and are `noindex`. A new worker is sent to the profile form after login. The job page shows **Apply** and **Save** for workers, a profile link when the profile is missing, and the application status after applying. Employers do not see these buttons.
- **Employer account.** A new employer is sent to the company form after login, and **Post a Job** in the header opens the job form. Jobs are saved as drafts or submitted for review; the list shows status, views, applications and actions (edit, submit, close, renew, delete). On the applications page the employer sees each candidate, calls or WhatsApps them (the number is fetched only on click), and marks them shortlisted, hired or not selected. Each account area shows a short note if the wrong role opens it.
- **Page state.** Next keeps recently visited pages mounted but hidden, so account components re-fetch their data in effects and the job form clears itself after a successful save.
- **Notifications.** The bell in the header shows the unread count. It checks every 2 minutes, when the tab gets focus and after each page change. The API sends a message key and values, and `notificationText` turns them into text in the current language, so old notifications switch language too.
- **Job alerts.** Workers keep up to 5 alerts under **Job alerts**, or press **Get alerts for this search** on a job list that has a category or a city.
- **Nearby.** After an area is chosen, the job filters offer **Within 2 / 5 / 10 km**. The list then says which areas were included.
- **Reports.** A **Report** link sits on job pages (in the safety box), designer pages and each candidate card. It opens a dialog with the reasons and a reminder never to pay for a job. Logged-out users are sent to login first.
- **Delete account.** Settings → type `DELETE` → the account is removed and the browser goes to the login page with a message.
- **Phone numbers.** Pages never contain phone numbers. After login, Call and WhatsApp ask the API for the number, and the API logs each reveal.
- **SEO.** Each page has a canonical URL, hreflang links for all three languages, Open Graph and Twitter tags. Page 2 and later keep `?page=N` in the canonical and add "Page N" to the title. Filtered search URLs are `noindex`. City and city + category pages show the number of open jobs in the description and are `noindex` while they have no jobs. Job pages carry `JobPosting` JSON-LD while the job is open, the home page carries `Organization` and `WebSite` (with search), and breadcrumbs carry `BreadcrumbList`.
- **Sitemap.** `/sitemap.xml` is an index of `/sitemaps/pages.xml` (static pages plus city and category pages that have jobs), `/sitemaps/jobs-N.xml` and `/sitemaps/designers-N.xml`. Every URL is listed in all three languages with hreflang links. They are built on request from the API's `/sitemap` endpoints and cached for 10 minutes; if the API is down they answer 503 so search engines retry. `robots.txt` points to the index and blocks account, login and register pages.
- **Images for sharing.** `/{locale}/opengraph-image` is the default 1200×630 card; each job has its own card with title, company, place and salary. `/logo.png` is the square logo used by `Organization` JSON-LD and the web manifest.
- **Security headers.** `next.config.ts` sends a Content Security Policy (scripts only from this site, no frames, no plugins, images and API calls only from the API and R2), `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and `Permissions-Policy`. HSTS and `upgrade-insecure-requests` are added when `NEXT_PUBLIC_SITE_URL` is `https`. Account, login and register pages also send `X-Robots-Tag: noindex`.
- **Speed.** Fonts are self-hosted by `next/font`. Images have width and height (no layout shift) and load lazily below the fold. The footer links to the cities with the most jobs.
- **Styling.** Colours, spacing, fonts and radii come only from the design system (`@use 'design-system' as ds;`). Components use `ds.color()`, `ds.space()` and the other helpers, never raw values.

## Tests

`npm test` runs in a few seconds without the API: `fetch` is replaced by a small fake in `tests/helpers.tsx`, and `next/link` and `next/navigation` are replaced in `tests/setup.tsx`.

| File | Covers |
|---|---|
| `components/OtpForm.test.tsx` | Mobile number input, the full OTP login with role choice, return to the page the user came from, blocked links to other sites, wrong-code message, already logged in |
| `components/ContactButtons.test.tsx` | Visitors are asked to log in and the number is never fetched; logged-in users get it only on click, with their token; daily limit message |
| `components/JobCard.test.tsx` | Job card facts and links in English and Gujarati, no phone number, pagination links |
| `lib/seo-sitemap.test.ts` | Canonical, hreflang, page numbers, noindex, sitemap XML escaping |
| `lib/format.test.ts` | Indian number format, experience text, place names, the same `{placeholders}` in all three languages |

The full browser tests (login, posting, approval, applying, responsive layout) are in `../e2e`.

## Manual test

1. `/` redirects to your language. Switch to ગુજરાતી: the URL changes to `/gu/...` and city and category names change.
2. `/en/jobs`: tick filters, then press **Show jobs**. Change **Sort**. Pick Surat: the area list loads.
3. `/en/jobs/surat` and `/en/jobs/surat/zardosi-work` show titles with the city and category. `/en/jobs/unknown-city` shows *Page not found*.
4. Open a job. **Log in to call or WhatsApp** → enter any 10-digit number → use the development OTP → choose a role. You return to the job, and **Call** shows the number.
5. Reload: you stay logged in. **Log out** from the header.
6. `/en/designers` and a designer profile work the same way.
7. Log in with a new number as a worker: you land on **My profile**. Set salary *From* above *To* and save: an error shows. Fix it and save.
8. Add a profile photo and a work photo. Both show *Waiting for review*.
9. **Designer listing**: pick a design type, tick *Show me in the designer directory*, save. The overview shows *Listed*.
10. Open a job: **Save job**, then **Apply for this job**, add a note and **Send application**. The box changes to the application status. **My applications** lists it; **Withdraw** moves it to the Withdrawn tab. **Saved jobs** lists the job; **Remove** clears it.
11. Log in as an employer and open a job: no Apply button. `/en/account` shows a note that this area is for workers.
12. Register a new number as an employer: you land on **Company profile**. Enter a wrong GST number and save: an error shows. Clear it, pick Surat and an area, save. Add a logo: it shows *Waiting for review*. **Ask for verification** without a GST number asks you to enter one.
13. **Post a Job** in the header opens the form with your city, area and phone filled in. Leave salary empty and press **Submit job**: an error shows. Add a salary and submit: **My jobs** shows *Job sent for review* and the job as *Waiting for review*. Post another job with **Save as draft**: it shows under *Drafts*.
14. Approve the first job in the admin panel (Jobs → Waiting for review). Log in as a worker in another browser and apply. As the employer, **My jobs** shows *1 application* and *1 new*. Open it: the candidate shows without a number. **Call** reveals it and the status becomes *Seen*. **Shortlist**: the worker's **My applications** shows *Shortlisted*.
15. Edit the live job and change the salary: it goes back to *Waiting for review*. Approve it again, then **Close job** and **Renew**. **Delete** the draft.
16. As the employer open `/en/account/profile`, and as the worker open `/en/account/company`: each shows a note that the page is for the other role.
17. With the API running, open `/en/jobs?city=surat&area=varachha`, choose **Within 5 km** and press **Show jobs**: more jobs show and a note lists the nearby areas.
18. As a worker on `/en/jobs?city=surat&category=zardosi-work`, press **Get alerts for this search**, then **See my alerts**. Add another alert, then **Pause** it.
19. On a job page press **Report**, choose *Asked me for money*, send. Sending again says you already reported it. In the admin panel close the report: the worker's bell shows 1 and **Notifications** explains the result.
20. **Settings**: turn on WhatsApp messages (shown only when the API has `WHATSAPP_PROVIDER` set). With `console`, the next notification also appears in the API log.
21. **Settings** → type `DELETE` → **Delete my account**: you land on login with a message, and the same number can register again.
