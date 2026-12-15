# Embroidery Jobs — Backend API

Node.js 22 + Express 5 + MongoDB (Mongoose 9, MongoDB driver 7) + Zod 4. REST API at `/api/v1`, used by the Next.js website and the Angular admin panel.

## Requirements

- Node.js 22 or newer (uses `--watch` and `--env-file-if-exists`, so no dotenv or nodemon)
- A MongoDB database: MongoDB Atlas (free M0 is enough) or a local `mongod`

## Setup

```bash
cd backend
npm install
cp .env.example .env
npm run seed
npm run admin:create -- --email you@example.com --name "Your Name"
npm run dev
```

Open http://localhost:4000/api/v1/health. It should return `"db":"connected"`.

## Environment variables

| Name | Example | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `development`, `test` or `production` |
| `PORT` | `4000` | Render sets this automatically |
| `MONGODB_URI` | `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/?retryWrites=true&w=majority` | Required. Never commit the real value |
| `MONGODB_DB_NAME` | `embroidery_jobs` | Database name inside the cluster |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:4200` | Comma-separated allowlist (website, admin) |
| `LOG_LEVEL` | `info` | `fatal` `error` `warn` `info` `debug` `trace` `silent` |
| `RATE_LIMIT_WINDOW_MIN` | `15` | Window for the general API limiter |
| `RATE_LIMIT_MAX` | `300` | Requests per IP per window |
| `JWT_SECRET` | 48+ random characters | Required. Signs access tokens |
| `JWT_ACCESS_TTL_MIN` | `15` | Access token lifetime |
| `REFRESH_TTL_DAYS` | `30` | Worker/employer login lasts this long without use |
| `ADMIN_REFRESH_TTL_HOURS` | `12` | Admin login lifetime |
| `COOKIE_DOMAIN` | empty, or `.yourdomain.in` | Set in production so `www.` and `admin.` share the API cookie |
| `COOKIE_SAMESITE` | `lax` | Keep `lax` when the API is on a subdomain of the site. `none` only if they are on different domains |
| `OTP_SECRET` | 48+ random characters | Required, different from `JWT_SECRET`. Used to hash OTPs |
| `OTP_TTL_MIN` | `5` | OTP lifetime |
| `OTP_MAX_ATTEMPTS` | `5` | Wrong tries per OTP |
| `OTP_RESEND_SEC` | `60` | Wait before a new OTP |
| `OTP_MAX_PER_HOUR` | `5` | OTPs per number per hour |
| `OTP_MAX_PER_IP_HOUR` | `30` | OTPs per IP per hour |
| `SMS_PROVIDER` | `console` | `console` (development: OTP shown in logs and response) or `msg91`. Production refuses `console` |
| `MSG91_AUTH_KEY` | | Needed when `SMS_PROVIDER=msg91` |
| `MSG91_TEMPLATE_ID` | | DLT-approved OTP template id from MSG91 |
| `WHATSAPP_PROVIDER` | `off` | `off`, `console` (development: messages go to the log) or `meta` (WhatsApp Cloud API). Production refuses `console` |
| `WHATSAPP_TOKEN` | | Permanent access token of the WhatsApp Business app. Needed for `meta` |
| `WHATSAPP_PHONE_NUMBER_ID` | | Sender phone number id from Meta. Needed for `meta` |
| `WHATSAPP_TEMPLATE` | `job_update` | Approved template name. Body has two variables: `{{1}}` message, `{{2}}` link. Create it in English, Hindi and Gujarati |
| `WHATSAPP_API_VERSION` | `v21.0` | Graph API version |
| `NOTIFY_SMS_PROVIDER` | `off` | `off`, `console` or `msg91` (Flow API). Production refuses `console` |
| `MSG91_NOTIFY_TEMPLATE_ID` | | DLT-approved MSG91 flow with `##var1##` (message) and `##var2##` (link). Uses `MSG91_AUTH_KEY` |
| `PUBLIC_WEB_URL` | `http://localhost:3000` | Website address. Used to build links in WhatsApp and SMS messages |
| `INTERNAL_API_KEY` | 32+ random characters | Optional. The website server sends it as `X-Internal-Key` so its page renders are not counted by the per-IP limiter. Use the same value in the web `.env` |
| `CRON_SECRET` | 32+ random characters | Optional. Turns on `POST /api/v1/internal/tasks`, which an outside scheduler calls with `Authorization: Bearer <CRON_SECRET>`. Needed on Render's free plan, where the server sleeps and the built-in scheduler stops |
| `SCHEDULER` | `on` | `off` stops the built-in 15-minute scheduler (for example when you run more than one server and use the outside scheduler instead) |
| `TRUST_PROXY` | `1` | How many proxies sit in front of the API. Render needs `1`. Used for the real visitor IP in rate limits |
| `PUBLIC_API_URL` | `http://localhost:4000` | Public address of this API. Used for local upload links |
| `STORAGE_DRIVER` | `local` | `local` (files on disk, served at `/files`) or `r2`. Production refuses `local` |
| `LOCAL_UPLOAD_DIR` | `uploads` | Folder for the `local` driver (git-ignored) |
| `UPLOAD_SECRET` | 32+ random characters | Optional. Signs upload tokens. Falls back to a value derived from `JWT_SECRET` |
| `R2_ACCOUNT_ID` | | Cloudflare account id. Needed when `STORAGE_DRIVER=r2` |
| `R2_ACCESS_KEY_ID` | | R2 API token key id (Object Read & Write, this bucket only) |
| `R2_SECRET_ACCESS_KEY` | | R2 API token secret |
| `R2_BUCKET` | `embroidery-jobs` | Bucket name |
| `R2_PUBLIC_URL` | `https://files.yourdomain.in` | Public address of the bucket (custom domain or `r2.dev`) |

Make a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

The server checks these at startup and exits with a clear message if one is missing or invalid.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API with auto-restart and readable logs |
| `npm start` | Production start (JSON logs) |
| `npm run seed` | Builds indexes, then inserts categories, locations, master data and default settings. Safe to run again |
| `npm run seed:demo` | Development only (refuses when `NODE_ENV=production`). Replaces demo users (`+917000000xxx`) with 8 employers, 25 jobs and 6 designers so the website has data |
| `npm run db:indexes` | Syncs indexes with the schemas (production runs with `autoIndex` off). Run it after every deploy that changes indexes: it also drops old indexes that are no longer in the schemas |
| `npm run db:explain` | Runs `explain` on 25 real queries (job search, designer search, employer and admin lists) and prints `ok` or `FIX`. Exits with code 1 if any query scans the whole collection or sorts in memory |
| `npm run admin:create -- --email … --name … [--role …]` | Creates an admin. Asks for the password, or reads `ADMIN_PASSWORD`. Role defaults to `super-admin` |
| `npm test` | Unit and integration tests against an in-memory MongoDB |
| `npm run test:coverage` | Same, with a coverage report in `coverage/` |

## Folder structure

```
src/
  app.js              Express app: security, parsing, logging, routes, errors
  server.js           Connects to MongoDB, starts listening, graceful shutdown
  config/             env validation, logger, db connection, CORS
  constants/          enums, permissions, error codes
  models/             19 Mongoose models + plugins (toJSON, soft delete) + shared schemas
  middlewares/        validate, rate-limit, reject-unsafe-keys, not-found, error-handler
  validators/         Zod schemas for request input
  services/           business logic and database queries
  controllers/        HTTP handlers (thin)
  routes/             route registration
  seeds/              seed data and the idempotent seed runner
  scripts/            seed and index-sync entry points
  docs/openapi.yaml   API description
tests/
  helpers/            in-memory DB, test env, factories
  unit/               utils and model rules
  integration/        HTTP tests with supertest
```

## Response format

Success:

```json
{ "success": true, "data": {}, "meta": {} }
```

Error:

```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Some fields are invalid", "details": [] } }
```

## Public data endpoints

All are public and read-only. Data endpoints send `Cache-Control: public, max-age=300, stale-while-revalidate=600`; health sends `no-store`.

| Method | Path | Query |
|---|---|---|
| GET | `/api/v1/health` | — |
| GET | `/api/v1/categories` | — |
| GET | `/api/v1/locations` | `type` = country, state, city or area; `parent` = location id |
| GET | `/api/v1/master-data` | `type` = software, skill, product or education |
| GET | `/api/v1/sitemap` | — (open jobs, listed designers and city / city + category landing pages with job counts) |
| GET | `/api/v1/sitemap/jobs` | `page` (5000 slugs per page) |
| GET | `/api/v1/sitemap/designers` | `page` (5000 ids per page) |

The three sitemap endpoints send `Cache-Control: public, max-age=600, stale-while-revalidate=1800` and contain no contact details.
| GET | `/api/v1/settings/public` | — |
| GET | `/api/v1/docs/openapi.yaml` | — |

Example: `GET /api/v1/locations?type=country`

```json
{
  "success": true,
  "data": [
    { "id": "6b1d…452c", "type": "country", "name": { "en": "India", "hi": "भारत", "gu": "ભારત" }, "slug": "india", "parent": null }
  ]
}
```

Example: `GET /api/v1/master-data?type=bad`

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are invalid",
    "details": [ { "source": "query", "field": "type", "message": "Invalid enum value. Expected 'software' | 'skill' | 'product' | 'education', received 'bad'" } ]
  }
}
```

## Jobs and designers endpoints

Lists and details send `Cache-Control: public, max-age=60, stale-while-revalidate=120`. Contact endpoints send `no-store`. No list or detail response contains a phone number; numbers come only from the contact endpoints, for logged-in users, and each reveal is logged (max 60 per user per day, repeats within 24 hours are not counted twice).

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/jobs` | Open jobs only. Query: `q`, `category` (comma list), `city`, `area`, `jobType` (comma list), `experience`, `minSalary` (monthly jobs), `product`, `employer`, `verified`, `workFromHome`, `featured`, `sort` = newest or salary, `page` (max 50), `limit` (max 50) |
| GET | `/api/v1/jobs/:slug` | Open, expired or closed jobs. Includes employer summary and up to 3 similar jobs |
| GET | `/api/v1/jobs/:id/contact?channel=call\|whatsapp` | Bearer token. 410 `JOB_CLOSED`, 429 `CONTACT_LIMIT` |
| GET | `/api/v1/designers` | Listed designers, featured first. Query: `q`, `category`, `city`, `area`, `software`, `availability`, `minExperience`, `ratePer`, `featured`, `sort` = active or experience, `page`, `limit` |
| GET | `/api/v1/designers/:id` | Profile with approved portfolio images |
| GET | `/api/v1/designers/:id/contact?channel=call\|whatsapp` | Bearer token |

Example: `GET /api/v1/jobs?city=surat&category=zardosi-work&limit=1`

```json
{
  "success": true,
  "data": [ { "id": "6b1f…", "slug": "zardosi-karigar-for-bridal-orders-1a2b3c", "title": "Zardosi Karigar for Bridal Orders", "companyName": "Navrang Zari House", "verifiedEmployer": true, "salary": { "min": 18000, "max": 25000, "paymentType": "monthly" }, "isOpen": true } ],
  "meta": { "page": 1, "limit": 1, "total": 1, "totalPages": 1, "filters": { "city": { "slug": "surat" }, "area": null, "categories": [ { "slug": "zardosi-work" } ] } }
}
```

## Worker endpoints

All need a worker's Bearer token. Reads send `no-store`. Full examples are in `src/docs/openapi.yaml`.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/me/worker-profile` | Profile with photo, work photos and `completeness { percent, missing }`. `null` when not created |
| PUT | `/api/v1/me/worker-profile` | Create (201) or replace (200). Area must belong to the city; skills and software must be master-data slugs; salary `max` ≥ `min` |
| PUT | `/api/v1/me/designer-listing` | Public designer listing. 409 `PROFILE_REQUIRED` without a profile. City, area, experience and work photos are copied from the profile |
| POST | `/api/v1/uploads/presign` | `{ kind: profile-photo\|portfolio, contentType, size }` → upload URL (5 minutes) and token |
| POST | `/api/v1/uploads/confirm` | `{ uploadToken, caption?, width?, height? }` → 201. Checks size and real file type; bad files are deleted |
| DELETE | `/api/v1/me/portfolio/:id` | Removes a photo from the profile and storage |
| POST | `/api/v1/jobs/:id/apply` | `{ coverNote? }` → 201. 409 `ALREADY_APPLIED`, 410 `JOB_CLOSED`, 429 `APPLY_LIMIT` (30 a day). Notifies the employer |
| GET | `/api/v1/me/applications` | Query: `status`, `page`, `limit` |
| DELETE | `/api/v1/me/applications/:id` | Withdraw while applied, viewed or shortlisted. Applying again later reuses it |
| GET | `/api/v1/me/saved-jobs` | Saved jobs, newest first |
| PUT / DELETE | `/api/v1/me/saved-jobs/:jobId` | Save (max 200) or unsave |
| GET | `/api/v1/me/job-state/:jobId` | `{ hasProfile, saved, application }` for the job page |

New photos and work photos start with `moderation: pending`. They show on the public designer page only after an admin approves them (admin panel, Phase 8).

### Image uploads

1. The browser asks `/uploads/presign` for a URL. The API checks the type (JPG, PNG, WebP), the size (max 5 MB) and the 20-photo limit.
2. The browser sends the file with `PUT` straight to storage, with the same `Content-Type`. The file never passes through the API in production.
3. The browser calls `/uploads/confirm`. The API reads the first bytes of the stored file, checks that it is really an image of the declared size and saves it.

The website shrinks images to 1600 px JPEG before upload, which also removes camera location data.

### Cloudflare R2 setup

1. Create a bucket (for example `embroidery-jobs`).
2. Give it public access: connect a custom domain such as `files.yourdomain.in` (recommended) or turn on the `r2.dev` address. Put that address in `R2_PUBLIC_URL`.
3. Create an R2 API token with **Object Read & Write** for this bucket only. Put its key id and secret in `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`, and your account id in `R2_ACCOUNT_ID`.
4. Add a CORS policy on the bucket so the browser can upload:

```json
[
  {
    "AllowedOrigins": ["https://www.yourdomain.in"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 3600
  }
]
```

5. Set `STORAGE_DRIVER=r2` and restart.

In development `STORAGE_DRIVER=local` stores files in `uploads/`. The upload URL then points to `PUT /api/v1/uploads/local/:token` on this API, and files are served from `/files/...`.

## Employer endpoints

All need an employer's Bearer token. A job always belongs to the logged-in employer: another employer's job id returns 404.

| Method | Path | Notes |
|---|---|---|
| GET / PUT | `/api/v1/me/employer-profile` | Company profile. Changing the name or GST number resets verification. A new name is copied to every job of the company |
| DELETE | `/api/v1/me/employer-profile/logo` | Logo upload uses `/uploads/presign` with `kind: "logo"` |
| POST | `/api/v1/me/verification` | Asks for the verified badge. Needs a GST number |
| GET | `/api/v1/me/jobs` | Query: `status` (`active` = pending + live), `page`, `limit`. `meta.counts` has a count per status |
| POST | `/api/v1/me/jobs` | Creates a **draft**. Needs a company profile |
| GET / PUT / DELETE | `/api/v1/me/jobs/:id` | Edit works for draft, pending, rejected and live jobs |
| POST | `/api/v1/me/jobs/:id/submit` | Draft or rejected → pending, or straight to live for a verified employer when `autoApproveVerifiedEmployers` is on |
| POST | `/api/v1/me/jobs/:id/close` | Live or pending → closed |
| POST | `/api/v1/me/jobs/:id/renew` | Live, expired or closed job that was approved before → live again |
| GET | `/api/v1/me/jobs/:id/applications` | Candidates without phone numbers. Withdrawn applications are hidden |
| PATCH | `/api/v1/me/applications/:id/status` | `viewed`, `shortlisted`, `rejected` or `hired`. The worker gets a notification (not for `viewed`) |
| GET | `/api/v1/me/applications/:id/contact?channel=call\|whatsapp` | Reveals the candidate's number. Logged and counted in the daily contact limit. Marks a new application as viewed |

### Job rules

- **Expiry.** A job is live for `jobExpiryDays` (website setting, default 30), or until the end of its last date to apply if that comes first. Every 15 minutes the server warns employers about jobs ending within 3 days, marks ended jobs as `expired`, refreshes category job counts and sends job alerts. Lists also check the date, so an ended job never shows as live.
- **Editing a live job.** Changing the title, type of work, city, area, address, salary, description, phone numbers or job type sends it back to `pending`. Other changes, such as openings or skills, keep it live. Verified employers stay live when auto-approval is on.
- **Duplicates.** An employer cannot have two pending or live jobs with the same title (ignoring case and punctuation), type of work, city and area. The API returns 409 `DUPLICATE_JOB` with the id of the existing job.
- **Renew** keeps the original posting date, so renewing does not push a job to the top of the search results.
- Admins approve, reject, feature, edit, close and delete jobs in the admin panel (see Admin endpoints).

## Notifications, reports, alerts and account

All need a worker's or employer's Bearer token. Job alerts are for workers only.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/me/notifications` | Query: `unread=true`, `page`, `limit`. `meta.unread` is the unread count. Kept for 180 days |
| GET | `/api/v1/me/notifications/unread-count` | `{ unread }` for the header bell |
| PATCH | `/api/v1/me/notifications/read` | Body `{ "ids": [...] }` or `{ "all": true }` |
| PATCH | `/api/v1/auth/me` | Also takes `notifyBy: { whatsapp, sms }`. `GET /auth/me` returns `notifyChannels`, which says which channels the server can send |
| POST | `/api/v1/reports` | Body `{ targetType: job\|designer\|user, targetId, reason, details }`. Once per target per user (409 `ALREADY_REPORTED`). You cannot report yourself or your own job. 10 per hour |
| POST | `/api/v1/me/account/delete` | Body `{ "confirm": "DELETE" }`. See "Deleting an account" below |
| GET / POST | `/api/v1/me/job-alerts` | Up to 5 alerts. Each has a category and/or city, and optionally an area and job type (slugs) |
| PATCH / DELETE | `/api/v1/me/job-alerts/:id` | `{ "isActive": false }` pauses an alert |

### When notifications are sent

| Event | Who | Type |
|---|---|---|
| A worker applies | Employer | `application.new` |
| Shortlisted, hired or not selected | Worker | `application.status` |
| Job approved or rejected by an admin | Employer | `job.approved`, `job.rejected` |
| Job ends in 3 days or less (once per live period) | Employer | `job.expiring` |
| Job ended | Employer | `job.expired` (in-app only) |
| Company verified or not | Employer | `company.verified`, `company.verification-rejected` |
| A new job matches a job alert | Worker | `job.alert` (at most 10 a day per worker) |
| Admin closes a report as actioned or dismissed | Reporter | `report.resolved` (in-app only) |

Every notification is saved in the database and shown on the website. If the user turned on WhatsApp or SMS in Settings and the server has that channel set up, a short copy is also sent in the user's language with a link. Sending happens after the response, and a failed send is logged and never breaks the request.

The scheduler (every 15 minutes) also sends job alerts. It looks at jobs approved in the last 3 days that have not been processed (`alertsSentAt`), and only matches alerts created before the job went live.

### Nearby search

`GET /api/v1/jobs?city=surat&area=varachha&radiusKm=5` returns jobs in Varachha and in every area whose map point is within 5 km. `meta.nearby` lists the areas used. If the chosen area has no map point, the search uses only that area and `meta.nearby.available` is `false`.

The seed gives the 18 Surat areas **approximate** centre points, good enough for "nearby". Admins can correct them, or add points for other areas, in Catalog → Locations (latitude and longitude, e.g. copied from a map pin).

### Deleting an account

Soft-deletes the user and their worker, designer and company profiles. Withdraws their applications, closes their live jobs, removes their photos from storage, deletes saved jobs, job alerts and notifications, and ends every session. Reports they made stay for the moderation history. The same mobile number can register again as a new account.

## Admin endpoints

All need an admin Bearer token from `/api/v1/admin/auth/login`. Every route checks a permission on the server (`requirePermission`), so hiding a button in the panel is never the only protection. Every change writes an audit log entry with the admin, IP address and the values before and after. Responses are sent with `Cache-Control: no-store`.

| Method | Path | Permission | Notes |
|---|---|---|---|
| GET | `/api/v1/admin/dashboard` | dashboard.view | Totals, work queues, 14 day sign-up trend, latest users and jobs |
| GET | `/api/v1/admin/users` | users.view | `q` with 4+ digits searches mobile numbers, other text searches names and company names. `role`, `status`, `page`, `limit` |
| GET | `/api/v1/admin/users/:id` | users.view | Profile, designer profile or company, activity counts |
| PATCH | `/api/v1/admin/users/:id/status` | users.block | `{ status, reason }`. Blocking ends all sessions and closes the employer's live and pending jobs |
| PATCH | `/api/v1/admin/users/:id/verify` | users.verify | `{ verified, note }`. Worker: verified badge (also on the designer profile). Employer: company verified or rejected, with a notification |
| GET | `/api/v1/admin/jobs` | jobs.view | `status` (`approved` = live, `expired` includes live jobs past their date), `q`, `city`, `category`, `employer`, `featured`, `sort` |
| GET / PUT / DELETE | `/api/v1/admin/jobs/:id` | jobs.view / jobs.edit / jobs.delete | PUT takes the same body as the employer edit and keeps the status. DELETE is a soft delete |
| POST | `/api/v1/admin/jobs/:id/approve` | jobs.approve | Pending or rejected → live. Sets the expiry and notifies the employer |
| POST | `/api/v1/admin/jobs/:id/reject` | jobs.approve | `{ reason }` (3+ characters). The employer sees the reason |
| POST | `/api/v1/admin/jobs/:id/feature` | jobs.feature | `{ featured, days }` (1 to 90). Only live jobs |
| POST | `/api/v1/admin/jobs/:id/close` | jobs.edit | Pending or live → closed |
| GET | `/api/v1/admin/designers` | designers.view | `q`, `listed`, `verified`, `featured` |
| PATCH | `/api/v1/admin/designers/:id` | designers.verify | `{ isVerified?, isListed?, featured?, featuredDays? }` |
| GET | `/api/v1/admin/files` | portfolio.moderate | Image review queue. `moderation` (default `pending`), `kind`. `meta.pendingByKind` |
| PATCH | `/api/v1/admin/files/:id` | portfolio.moderate | `{ moderation: "approved" \| "removed" }`. Removing detaches the image, soft-deletes it and deletes the stored file |
| GET / POST / PUT / DELETE | `/api/v1/admin/categories[/:id]` | categories.manage | Names in en, hi, gu. The slug cannot change. Delete is refused (409) while jobs or workers use it |
| GET / POST / PUT / DELETE | `/api/v1/admin/locations[/:id]` | locations.manage | `type`, `parent`, `q` filters. Type, parent and slug cannot change. Optional `lat` and `lng` set the map point used by nearby search (send both, or `null` to clear; leave them out to keep the point). Delete is refused while it has children or is used |
| GET / POST / PUT / DELETE | `/api/v1/admin/master-data[/:id]` | master-data.manage | Skills, software, products and education. Delete is refused while used |
| GET | `/api/v1/admin/reports` | reports.view | `status`, `targetType`. `meta.counts` per status |
| GET / PATCH | `/api/v1/admin/reports/:id` | reports.view / reports.action | PATCH `{ status, action, removeContent, blockUser }`. `removeContent` rejects the job or hides the designer |
| GET / PUT | `/api/v1/admin/settings` | settings.manage | The default language must be one of the enabled languages |
| GET / POST | `/api/v1/admin/admins` | admins.manage | `permissions` are extra permissions on top of the role |
| PATCH | `/api/v1/admin/admins/:id` | admins.manage | You cannot change your own role or block yourself, and one active super admin must always remain. Blocking ends their sessions |
| POST | `/api/v1/admin/admins/:id/password` | admins.manage | Sets a new password for another admin and ends their sessions |
| GET | `/api/v1/admin/audit-logs` | audit.view | `actor`, `action`, `entity`, `entityId`, `from`, `to`. `meta.actions` lists every action name |

Roles: **super-admin** has every permission. **moderator** does the daily work (users, jobs, designers, images, reports, categories, locations, lists). **support** can only look (dashboard, users, jobs, designers, reports). A super admin can give any admin extra permissions.

Example:

```bash
curl -X POST http://localhost:4000/api/v1/admin/auth/login -H "Content-Type: application/json" -d '{"email":"owner@example.com","password":"<password>"}'
curl -H "Authorization: Bearer <accessToken>" "http://localhost:4000/api/v1/admin/jobs?status=pending&sort=oldest"
curl -X POST -H "Authorization: Bearer <accessToken>" http://localhost:4000/api/v1/admin/jobs/<id>/approve
```

The public website caches categories, locations, lists and settings for a few hours, so admin changes reach it with a delay.

## Authentication

### Workers and employers: mobile OTP

1. `POST /api/v1/auth/otp/request` with `{ "mobile": "9876543210" }`. 10-digit Indian numbers, `0…`, `91…` and `+91…` are all accepted and stored as `+919876543210`.
2. `POST /api/v1/auth/otp/verify` with `{ "mobile", "otp", "role" }`.
   - Existing number: logs in (200). `role` is ignored.
   - New number without `role`: `400 ROLE_REQUIRED`. The OTP stays valid, so the app shows "I want work / I want to hire" and sends the same OTP again with `role`.
   - New number with `role`: account created (201, `isNewUser: true`).
3. The response has `accessToken` (15 min). Send it as `Authorization: Bearer <token>`.
4. The refresh token is set as an httpOnly cookie `ej_rt` (path `/api/v1/auth`). JavaScript cannot read it.
5. When the access token expires (`401 TOKEN_EXPIRED`), call `POST /api/v1/auth/refresh` with `credentials: 'include'`. It returns a new access token and replaces the cookie.

OTP rules: 6 digits, valid 5 minutes, 5 wrong tries, 60 s before a resend, 5 per number per hour. Only an HMAC hash is stored.

### Admins: email and password

`POST /api/v1/admin/auth/login`. Same token pattern, with cookie `ej_art` (path `/api/v1/admin/auth`) and a 12-hour session. Five wrong passwords lock the account for 15 minutes. Logins, lockouts and password changes are written to `auditLogs`.

### Auth endpoints

| Method | Path | Auth |
|---|---|---|
| POST | `/api/v1/auth/otp/request` | — |
| POST | `/api/v1/auth/otp/verify` | — |
| POST | `/api/v1/auth/refresh` | `ej_rt` cookie |
| POST | `/api/v1/auth/logout` | `ej_rt` cookie |
| POST | `/api/v1/auth/logout-all` | Bearer (user) |
| GET / PATCH | `/api/v1/auth/me` | Bearer (user) |
| POST | `/api/v1/admin/auth/login` | — |
| POST | `/api/v1/admin/auth/refresh` | `ej_art` cookie |
| POST | `/api/v1/admin/auth/logout` | `ej_art` cookie |
| GET | `/api/v1/admin/auth/me` | Bearer (admin) |
| POST | `/api/v1/admin/auth/change-password` | Bearer (admin) |

Request and response examples are in `src/docs/openapi.yaml`.

Quick try with curl (development, `SMS_PROVIDER=console`):

```bash
curl -X POST localhost:4000/api/v1/auth/otp/request -H "Content-Type: application/json" -d "{\"mobile\":\"9876543210\"}"
curl -X POST localhost:4000/api/v1/auth/otp/verify -H "Content-Type: application/json" -c cookies.txt -d "{\"mobile\":\"9876543210\",\"otp\":\"<devOtp>\",\"role\":\"worker\"}"
curl localhost:4000/api/v1/auth/me -H "Authorization: Bearer <accessToken>"
curl -X POST localhost:4000/api/v1/auth/refresh -b cookies.txt -c cookies.txt
```

### Protecting routes (server side)

```js
const { authUser, requireRole, authAdmin, requirePermission } = require('../middlewares/auth');

router.post('/jobs', authUser, requireRole('employer'), controller.create);
router.patch('/admin/jobs/:id/approve', authAdmin, requirePermission('jobs.approve'), controller.approve);
```

- `authUser` loads the user from the database on every request, so a blocked user is stopped immediately.
- `authAdmin` also checks the session is still active, so an admin logout or password change takes effect at once.
- User tokens and admin tokens have different audiences and cannot be swapped.

### Errors to handle in the frontends

| Code | Status | Meaning |
|---|---|---|
| `OTP_INVALID` | 400 | Wrong code. `details.attemptsLeft` |
| `OTP_EXPIRED` | 400 | Expired or already used. Ask for a new one |
| `OTP_TOO_MANY_ATTEMPTS` | 429 | Ask for a new OTP |
| `OTP_COOLDOWN` | 429 | `details.retryAfterSec` until resend |
| `OTP_LIMIT` | 429 | Hourly limit reached |
| `ROLE_REQUIRED` | 400 | New number. Choose worker or employer |
| `TOKEN_EXPIRED` | 401 | Call refresh, then retry |
| `SESSION_EXPIRED` | 401 | Refresh failed. Go to login |
| `ACCOUNT_BLOCKED` | 403 | Blocked by admin |
| `INVALID_CREDENTIALS` | 401 | Admin email or password wrong |
| `ACCOUNT_LOCKED` | 423 | `details.retryAfterSec` |

## Testing

```bash
npm test
```

`npm test` runs Jest with `node --experimental-vm-modules`. The MongoDB driver 7 loads part of itself with a dynamic `import()`, and without this flag every database test fails with *Missing required sub-document 'driver' in the client metadata document*. Run Jest through `npm test`, not `npx jest`.

The tests download MongoDB 7.0.14 once (about 600 MB, cached in `~/.cache/mongodb-binaries`). The version is pinned in `package.json` because newer mongod builds need a newer Visual C++ runtime on Windows.

Manual check after `npm run seed` and `npm run dev`:

```bash
curl http://localhost:4000/api/v1/categories
curl "http://localhost:4000/api/v1/locations?type=city"
curl http://localhost:4000/api/v1/settings/public
```

Worker flow by hand (development, `SMS_PROVIDER=console` returns the OTP in the response):

```bash
curl -X POST http://localhost:4000/api/v1/auth/otp/request -H "Content-Type: application/json" -d '{"mobile":"9825012345"}'
curl -X POST http://localhost:4000/api/v1/auth/otp/verify -H "Content-Type: application/json" -d '{"mobile":"9825012345","otp":"<otp>","role":"worker"}'
curl -H "Authorization: Bearer <accessToken>" http://localhost:4000/api/v1/me/worker-profile
```

### What the tests cover

| File | Covers |
|---|---|
| `tests/unit/*` | Helpers, models, password and OTP hashing, R2 request signing |
| `auth-user`, `auth-admin` | OTP login, refresh token rotation and reuse, admin login and lockout |
| `authorization` | Reads every protected route from the route files and checks it against no login, a worker, an employer, an admin token on user routes, and the super-admin, moderator and support roles. A new route without a guard fails this test |
| `employer`, `worker` | Company profile, job posting rules, applying, saving, uploads |
| `jobs-designers`, `public-api` | Job and designer search and filters, master data, injection blocking |
| `admin` | Job approval and rejection, users, reports, settings, audit log |
| `phase9`, `phase10`, `internal` | Notifications, alerts, reports, nearby search, account deletion, sitemap data, private data never in public responses, security headers, the scheduled task endpoint |

In production the server refuses to start with console SMS, local file storage, `http` site addresses or a `localhost` CORS list, and prints which variable is wrong.

## Security notes

- Database credentials and secrets come only from environment variables. `.env` is git-ignored.
- Mongoose `strictQuery` is on. Keys starting with `$` or containing `.` are rejected in body, query and params, and every input is validated by a strict Zod schema.
- helmet, a CORS allowlist, a 100 kb JSON body limit and a per-IP rate limiter are on.
- Logs redact authorization headers, cookies, mobile numbers and OTPs.
- Role and permission checks always run on the server.
- OTPs are stored as HMAC hashes; refresh tokens as SHA-256 hashes; admin passwords with scrypt.
- Refresh tokens rotate on every use. Reusing an old one revokes that whole login chain.
- Refresh and logout reject requests from origins outside `CORS_ORIGINS`.
- Upload links expire in 5 minutes and are tied to one user, type and size. Uploaded files are checked by their first bytes, not by the file name.
- Employers see candidates without phone numbers; each number reveal is logged and limited per day.
- Uploaded files are served with `nosniff`. Production uses R2, never the API disk.
- JWTs are pinned to HS256 with issuer and audience checks.
- Public endpoints (job and designer lists and details, sitemap) never include phone numbers, WhatsApp numbers or emails. Tests check this on every run.
- `npm audit --omit=dev` reports 0 vulnerabilities (Mongoose 9 brings MongoDB driver 7; Zod 4).

## Performance notes

- Every list query has a matching compound index that ends in the sort fields (for example `status, city, approvedAt, _id`), so MongoDB reads results in order and stops at the page size. `npm run db:explain` proves it.
- Unused text indexes were removed (no query used `$text`). Keyword search (`q`) is an escaped, case-insensitive regex on title, company name and skills. MongoDB checks it while walking the status/city index in sort order, so it stays fast for tens of thousands of open jobs. If the site grows far beyond that, move keyword search to MongoDB Atlas Search.
- View, contact and application counters use `$inc` without touching `updatedAt`, so they do not change the job's `lastmod` in the sitemap.
- Public responses carry `Cache-Control`, so the website and any CDN can reuse them.
