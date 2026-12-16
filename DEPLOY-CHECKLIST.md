# Deployment checklist

Tick each box as you go. Full details for every step are in [DEPLOYMENT.md](DEPLOYMENT.md). Replace `yourdomain.in` with your real domain.

## Before you start

| Have ready | Why |
|---|---|
| A domain (for example from GoDaddy, Hostinger or Cloudflare) | For the website, admin, API and photo addresses |
| MSG91 account with **DLT registration started** | OTP SMS is not delivered without it, and approval can take days |
| Accounts: MongoDB Atlas, Cloudflare, Render, Vercel (log in with GitHub) | Hosting |
| A private notepad file (not in the project) | To save the passwords and keys you collect below |

---

## Step 1 – GitHub

Repository: https://github.com/sardharakinar/emb

**Check:**
- [ ] The repository is **Private** (Settings → General).
- [ ] Actions tab → the **CI** run is green.

## Step 2 – MongoDB Atlas (database)

1. Create an **M0 free** cluster in region **AWS Singapore (ap-southeast-1)**.
2. Database Access → add a user with a generated password.
3. Network Access → add `0.0.0.0/0`.
4. Connect → Drivers → copy the connection string. That is your `MONGODB_URI`.
5. On your PC, put that string in `backend/.env` as `MONGODB_URI`, then run:

```bash
cd backend
npm run seed
npm run db:indexes
npm run admin:create -- --email you@yourdomain.in --name "Your Name"
npm run db:explain
```

**Check:**
- [ ] `seed` finishes without errors.
- [ ] `db:explain` shows only `ok` lines.
- [ ] Atlas → Browse Collections shows `jobcategories` with 13 items and `admins` with 1.

## Step 3 – Cloudflare R2 (photos)

1. R2 → create bucket `embroidery-jobs`.
2. Bucket → Settings → connect custom domain `files.yourdomain.in`.
3. R2 → Manage API tokens → **Object Read & Write**, this bucket only.
4. Bucket → CORS policy: allow `PUT` from `https://www.yourdomain.in` (the JSON is in `backend/README.md`).

**Save:** account id, access key id, secret key, bucket name, `https://files.yourdomain.in`.

**Check:**
- [ ] `https://files.yourdomain.in` opens without a certificate error (a 404 page is fine; the bucket is empty).

## Step 4 – MSG91 (OTP SMS)

1. Finish DLT: entity, sender id and an OTP template containing `##OTP##`.
2. Create the OTP template in MSG91, linked to the DLT template.

**Save:** auth key, template id.

**Check:**
- [ ] MSG91's own "send test OTP" delivers to your phone.

## Step 5 – Render (API)

1. Render → New → **Blueprint** → choose repository `emb`. It reads `render.yaml`.
2. Fill in:

| Variable | Value |
|---|---|
| `MONGODB_URI` | From step 2 |
| `CORS_ORIGINS` | `https://www.yourdomain.in,https://admin.yourdomain.in` |
| `PUBLIC_API_URL` | `https://api.yourdomain.in` |
| `PUBLIC_WEB_URL` | `https://www.yourdomain.in` |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` | From step 4 |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` | From step 3 |

3. Deploy.
4. Settings → Custom Domain → `api.yourdomain.in`, then add the CNAME record at your domain provider.

**Save:** from Render → Environment, copy `INTERNAL_API_KEY` and `CRON_SECRET`.

**Check:**
- [ ] The deploy log has no `Invalid environment variables`. If it does, the log names the wrong variable.
- [ ] `https://api.yourdomain.in/api/v1/health` shows `"status":"ok","db":"connected"`.
- [ ] `https://api.yourdomain.in/api/v1/categories` shows the categories.

## Step 6 – Vercel (website)

1. Add New → Project → repository `emb` → **Root Directory: `web`**.
2. Environment variables:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://www.yourdomain.in` |
| `NEXT_PUBLIC_SITE_NAME` | Your brand name |
| `NEXT_PUBLIC_API_URL` | `https://api.yourdomain.in/api/v1` |
| `API_URL` | `https://api.yourdomain.in/api/v1` |
| `NEXT_PUBLIC_MEDIA_URL` | `https://files.yourdomain.in` |
| `INTERNAL_API_KEY` | From Render |

3. Deploy. The API must already be live, because the build reads data from it.
4. Domains → add `www.yourdomain.in`, and `yourdomain.in` redirecting to `www`.

**Check:**
- [ ] `https://www.yourdomain.in` redirects to `/en` and shows categories and cities.
- [ ] Switching the language to ગુજરાતી changes the text.
- [ ] Logging in with your own number delivers the OTP by **SMS** (the code is not shown on screen).

## Step 7 – Vercel (admin panel)

1. Add another project from the same repository → **Root Directory: `admin`**.
2. Environment variables:

| Variable | Value |
|---|---|
| `ADMIN_API_URL` | `https://api.yourdomain.in/api/v1` |
| `ADMIN_WEB_URL` | `https://www.yourdomain.in` |

3. Deploy, then add the domain `admin.yourdomain.in`.
4. In `admin/vercel.json` make two edits, then commit and push:
   - change `connect-src 'self' https:` to `connect-src 'self' https://api.yourdomain.in`
   - change `img-src 'self' data: blob: https:` to `img-src 'self' data: blob: https://files.yourdomain.in`

**Check:**
- [ ] You can sign in with the admin from step 2, and the dashboard loads.
- [ ] Reloading the page keeps you signed in.
- [ ] Website settings → fill in the contact phone and email, then save.

## Step 8 – Automatic check (smoke test)

On your PC, inside `embroidery-jobs`:

```bash
node scripts/smoke.mjs --api=https://api.yourdomain.in/api/v1 --web=https://www.yourdomain.in --admin=https://admin.yourdomain.in
```

**Check:**
- [ ] All **17 lines say PASS**. Each FAIL line says what to fix (usually a wrong address or `CORS_ORIGINS`).

## Step 9 – Real test by hand (about 15 minutes)

- [ ] Register as an **employer** with your number → fill the company → post a job → it shows "Waiting for review".
- [ ] In the **admin** panel: Jobs → Waiting → open the job → **Approve**.
- [ ] On the **website**, the job appears in search within 1–2 minutes.
- [ ] From a **second phone number**, register as a **worker** → fill the profile → upload a photo → apply to the job.
- [ ] As the **employer**: open the applications, press Call (the number appears), then Shortlist.
- [ ] As the **worker**: My applications shows **Shortlisted**, and the bell shows a notification.
- [ ] In the **admin** panel: Image review shows the photo, and you can approve it.
- [ ] Open the website on your **mobile phone**: the menu works and nothing is cut off.

## Step 10 – Google

1. Google Search Console → add domain → verify with a DNS record.
2. Sitemaps → submit `https://www.yourdomain.in/sitemap.xml`.

**Check:**
- [ ] The sitemap status is **Success**.
- [ ] Rich Results Test on one job page shows a valid **Job posting**.

## Step 11 – Safety net

- [ ] Add a free uptime monitor (UptimeRobot) on `https://api.yourdomain.in/api/v1/health`.
- [ ] Atlas M0 has no automatic backup, so take a weekly `mongodump` until you upgrade.
- [ ] GitHub → Settings → Branches → protect `main` and require CI.
- [ ] Only if you use **Render's free plan**: add GitHub secrets `API_URL` and `CRON_SECRET`, so job expiry and alerts keep running.

---

## Each time you update the site later

1. Push to GitHub. CI runs, and Render and Vercel update by themselves.
2. If database indexes changed, run `npm run db:indexes` once.
3. Run the smoke test (step 8).
4. If something breaks: Render → roll back to the last good deploy; Vercel → Deployments → **Promote** the last good one.
