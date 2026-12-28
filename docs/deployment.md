# Deploying to Railway

Up Skills Hub runs on Railway as three services built from this repository (web, api and file storage), plus Railway's PostgreSQL and an outside email provider (NFR-10).

| Service | What it runs | Reachable from |
|---|---|---|
| **web** | Next.js (`apps/web`), config in `apps/web/railway.json` | The internet: your domain, e.g. `upskillshub.rw` |
| **api** | NestJS (`apps/api`), config in `apps/api/railway.json` | Only the web service, over Railway's private network |
| **Postgres** | Railway's PostgreSQL | Only the api service |
| **storage** | SeaweedFS with its S3 API (`docker/seaweedfs`), files on a Railway volume | Only the api service; files are private |
| **Email** | Resend or Brevo, through their HTTPS APIs (Railway blocks outgoing SMTP on lower plans) | n/a |

Browsers only talk to the web service. It forwards `/api/*` to the api service, so login cookies stay first-party and no CORS is needed. Live messages use the same route (Socket.IO at `/api/socket.io`, WebSocket upgrades included), so the api needs no public domain for them; keep the api at one instance until the Socket.IO Redis adapter is added. The api service needs its own public domain only later, when payment providers have to call its webhooks.

## What happens on each deploy

Railway rebuilds a service when files under its `watchPatterns` change (a change in `packages/` rebuilds both).

**api:**
1. Build: `pnpm turbo run build --filter=api`.
2. Start: `pnpm --filter api start`. Before it listens, the API prepares the database (`apps/api/src/database/prepare-database.ts`, on by default in production; `PREPARE_DATABASE_ON_START=false` turns it off):
   1. applies pending migrations. If one fails, the API exits, its health check never passes, and the previous version keeps running.
   2. adds any program from `apps/api/src/database/seed-data/programs.json` that is not in the database yet. Programs already there are never changed, because admins edit them.
   3. creates the first admin if `BOOTSTRAP_ADMIN_EMAIL` is set and that admin does not exist yet (see below). If its email cannot be sent, the API logs `Admin: NOT created, because …` and starts anyway; the next start tries again.

   The deploy logs show each step as `[PrepareDatabase] …` lines before `API listening`. This happens inside the API rather than as a Railway pre-deploy step, so it does not depend on Railway reading `railway.json`, and a Postgres lock keeps two instances from migrating at once.
3. Railway switches traffic once `/api/health` answers 200.

**web:**
1. Build: `pnpm turbo run build --filter=web`. **`API_URL` must already be set**: Next.js writes the `/api/*` forwarding rule into the build, and the build fails without it.
2. Start: `next start`. Health check: `/`.

## First-time setup

1. **Create the project** in Railway and add a PostgreSQL database.
2. **Add the api service** from this GitHub repo. Settings → Config-as-code path: `/apps/api/railway.json` (with the leading `/`: Railway does not look for config files inside a service's folders, so without this path it guesses its own commands and fails to build because `packages/shared` is never built). The build log should then show `pnpm turbo run build --filter=api`. Leave the root directory empty, because the build needs the whole monorepo. Name the service `api`, so its private address is `api.railway.internal`. Don't generate a public domain.
3. **Add the web service** from the same repo, with config path `/apps/web/railway.json`. Generate a domain, or add your own (`upskillshub.rw`) and set the DNS records Railway shows.
4. **Add the storage service** from the same repo (see "File storage" below): root directory `docker/seaweedfs`, config path `/docker/seaweedfs/railway.json`, name it `storage`, attach a volume at `/data`, set its variables. Don't generate a public domain.
5. **Set up email in Resend:** add and verify your domain (Resend → Domains; add the DNS records it shows), so `MAIL_FROM` can use it and mail does not land in spam. Create an API key with "Sending access" for the api service. Until the domain is verified, Resend refuses to send from it and the API logs `Resend refused the email (403)`. No domain yet? Use Brevo ("Sending through Brevo" below), or as a last resort see "Without working email".
6. **Set the variables** below, then deploy both services.
7. **Log in as the first admin:** the email from `BOOTSTRAP_ADMIN_EMAIL` receives a temporary password. Log in at `/admin/login`, enter the 6-digit code that is emailed next, and choose a new password. You can then clear `BOOTSTRAP_ADMIN_EMAIL`. Leaving it set is harmless; later deploys see that the admin exists and change nothing.

## Variables

The API checks every variable when it starts (`apps/api/src/config/env.ts`) and refuses to start in production with development values: `http://` site address, insecure cookies, `localhost` email or storage, or the `dev` storage keys.

**api service**

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | `4000` (fixed, so the web service's `API_URL` stays valid) |
| `WEB_ORIGIN` | The public site address, e.g. `https://upskillshub.rw` |
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (Railway reference to the database) |
| `JWT_ACCESS_SECRET` | A new random value: `openssl rand -base64 48` |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY` | `1` (the web service is the one hop in front of the API) |
| `RESEND_API_KEY` | Your Resend API key. Production sends through Resend's HTTPS API by default; leave the `SMTP_*` variables unset |
| `MAIL_FROM` | e.g. `Up Skills Hub <no-reply@upskillshub.rw>`, on the domain you verified |
| `MAIL_TRANSPORT` | Leave unset (Resend). `BREVO` to send through Brevo: see "Sending through Brevo". `LOG` only while email cannot be delivered: see "Without working email" |
| `BREVO_API_KEY` | Only with `MAIL_TRANSPORT=BREVO`: Brevo's **API key** (not its SMTP key) |
| `ADMIN_LOGIN_CODE` | Leave unset (`ON`). `OFF` only while email cannot reach admins: see "Without working email" |
| `S3_ENDPOINT` | `http://storage.railway.internal:8333` |
| `S3_BUCKET` | `${{storage.S3_BUCKET}}` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | `${{storage.S3_ACCESS_KEY_ID}}`, `${{storage.S3_SECRET_ACCESS_KEY}}` (the same pair as the storage service) |
| `S3_REGION`, `S3_FORCE_PATH_STYLE` | Leave the defaults (`us-east-1`, `true`) |
| `BOOTSTRAP_ADMIN_EMAIL` | The first admin's email (only needed until that admin exists) |
| `RAILPACK_DEPLOY_APT_PACKAGES` | `chromium`: installs the browser that prints certificate PDFs (see "Certificate PDFs") |
| `CHROMIUM_PATH` | `/usr/bin/chromium` (where that package puts it) |

Don't set `SEED_PASSWORD` or `SEED_ADMIN_EMAIL`: the development seed refuses to run in production. The storage service creates the bucket itself on first start.

**storage service**

| Variable | Value |
|---|---|
| `PORT` | `8333` (the S3 port; Railway's health check uses it too) |
| `S3_BUCKET` | `up-skills-hub` |
| `S3_ACCESS_KEY_ID` | A new random value of at least 16 characters: `openssl rand -hex 12` |
| `S3_SECRET_ACCESS_KEY` | A new random value of at least 32 characters: `openssl rand -hex 24` |

The storage service refuses to start with shorter keys or without them.

**web service**

| Variable | Value |
|---|---|
| `API_URL` | `http://api.railway.internal:4000` (needed at build time and at runtime) |

## Sending through Brevo

Brevo's free plan (300 emails a day) delivers to any recipient without a domain of our own, through its HTTPS API, so Railway's SMTP block does not matter.

1. Create a free account at brevo.com. New accounts may need Brevo's approval before they can send.
2. **Senders, Domains & Dedicated IPs → Senders:** add the address emails should come from (a Gmail address works) and confirm it from the email Brevo sends.
3. **SMTP & API → API keys:** create an API key. Use the API key, not the SMTP key: the SMTP key needs outgoing SMTP, which Railway blocks.
4. **Security → Authorised IPs:** turn the IP restriction off. Brevo blocks API calls from unknown IP addresses by default (the API logs `Brevo refused the email (401): We have detected you are using an unrecognised IP address`), and Railway's outgoing addresses are not fixed.
5. On the api service set `MAIL_TRANSPORT=BREVO`, `BREVO_API_KEY`, and `MAIL_FROM=Up Skills Hub <the address from step 2>`. If `ADMIN_LOGIN_CODE` is `OFF`, set it to `ON` (or delete it: `ON` is the default) once a test email has arrived, then redeploy.

Brevo cannot vouch for a Gmail address, so it sends from one of its own addresses (on `brevosend.com`) with our name. Mail still arrives, but more of it can land in spam; tell people to check their spam folder. Verifying a domain of our own (in Brevo or Resend) removes this.

## Without working email

Prefer Brevo (above). If no provider can deliver at all (until a domain is verified in Resend, Resend delivers only to the address of the Resend account itself, and Railway's Hobby plan blocks SMTP, so Gmail or another SMTP server is no way out either), two switches on the **production** api service keep the platform usable meanwhile. They are for production only: in development Mailpit catches every email, codes included, so leave both out of your local `.env`. Both are stopgaps with a real security cost; remove them as soon as email works (set up Brevo or verify a domain, then delete both variables and redeploy).

- **`MAIL_TRANSPORT=LOG`**: no email is sent. Each one is written to the api service's logs instead, as a warning starting with `NOT SENT (MAIL_TRANSPORT=LOG)`, with its full text: temporary passwords, Trainee and Intern IDs, password-reset links. Staff copy what a person needs from Railway's logs (search for `NOT SENT`) and pass it on by phone or in person. Everyone who can open the project's logs can read these, and Railway keeps logs for a while, so limit who has access to the project and ask people to change their password at first login (the platform requires it anyway).
- **`ADMIN_LOGIN_CODE=OFF`**: staff sign in at `/admin/login` with email and password only, without the emailed 6-digit code (FR-AUTH-09). The password check, lockout after 5 failures and rate limits still apply, and each login is still written to the audit log, marked `withoutCode`. With `MAIL_TRANSPORT=LOG` the code would only be in the logs anyway.

The api logs a warning at every start while either switch is on.

## Certificate PDFs

The api prints certificates (FR-CRT-20..24) from an HTML template with headless Chromium, through `playwright-core`, which brings no browser of its own. On Railway, Railpack installs Debian's `chromium` package into the runtime image when `RAILPACK_DEPLOY_APT_PACKAGES=chromium` is set, and `CHROMIUM_PATH=/usr/bin/chromium` tells the api where it is. That adds roughly 300 MB to the image. In development `CHROMIUM_PATH` stays empty and the Chromium that Playwright installed for the web tests is used.

To check after a deploy: Admin → Certificates → Generate certificate, pick someone, and the live preview should appear; issuing one stores its PDF. If Chromium is missing, issuing fails with "The certificate PDF could not be created" (503, `PDF_FAILED`) and the api logs why. Fonts (Figtree, Libre Baskerville) are embedded from npm packages, so no system fonts are needed.

The signatures and seal are the drawn stand-ins from the Stitch design until Up Skills Hub supplies the real files (CQ7); they live in `apps/api/src/modules/certificates/certificate-template.ts`.

## File storage

Uploads (payment screenshots, recommendation letters; later photos and CVs) are kept by the **storage** service: SeaweedFS, built from `docker/seaweedfs`. Development runs the same image through `docker-compose.yml`.

- **Only the API can reach it.** The S3 API is the only port it listens on outside the container, and it accepts only the key pair the API holds. SeaweedFS's other servers, including its file browser, listen on the container's localhost. The service has no public domain. Staff will get files through the admin screens, which check that the user is an admin and record each download in the audit log.
- **Its data is a Railway volume** mounted at `/data`: the files and SeaweedFS's index of them. Without the volume, every upload is lost on the next deploy.
- **Railway settings:** root directory `docker/seaweedfs`, config-as-code path `/docker/seaweedfs/railway.json` (Dockerfile build, health check `/healthz`). The config path is needed even with the root directory set. Volume at `/data`, sized for a few GB to start; Railway can grow it later.
- **Volume slots:** SeaweedFS keeps files in volume files of `VOLUME_SIZE_LIMIT_MB` (default 128), and each bucket needs its own. The disk holds about free space ÷ that size, so keep the default on a small Railway volume: 1024 MB gave a 5 GB volume only 4 slots, the default collection took them all, and every upload failed with `No writable volumes and no free volumes left for collection:up-skills-hub`. If you see that error, check this variable before anything else.

### Backups

All files sit on one volume, so backups are your safety net:

1. **Turn on Railway's volume backups** for the storage service (in the volume's settings) and check how often they run and how long they are kept on your plan.
2. **Back up the database at the same time.** Registrations point to files by name; restoring one without the other leaves broken links.
3. **Optionally, keep an off-site copy** now and then, e.g. by syncing the bucket to another provider with `rclone`. Not set up yet.

### Upgrading SeaweedFS

The image is pinned (`FROM chrislusf/seaweedfs:4.52` in `docker/seaweedfs/Dockerfile`):

1. Read the release notes of the new version.
2. Change the version, then run `docker compose up -d --build storage` locally and the registration Playwright tests (they upload a file), and check old files are still there.
3. Take a volume backup in Railway, then deploy.

Uploads fail for a moment while the storage service redeploys, because Railway moves the volume from the old container to the new one. Do it at a quiet time.

### Looking at files

- **Development:** the file browser at http://localhost:8888/buckets/up-skills-hub/ lists, opens and deletes files (this machine only).
- **Production:** through the admin screens (to build). For an emergency, `railway ssh` into the storage service and use `weed shell` (e.g. `echo "fs.ls /buckets/up-skills-hub/registrations" | weed shell -master=127.0.0.1:9333`).

## More admins and other one-off commands

Run a command inside the api service with `railway ssh` (Railway CLI, linked to the project and the api service):

```bash
pnpm --filter api exec node dist/database/create-admin.js new.admin@upskillshub.rw
```

The new admin gets a temporary password by email, the same way as the first one. Once the admin screens exist, admins will add other admins from the dashboard.

Locally, the same command is `pnpm --filter api db:create-admin <email>` (it builds first).

To prepare a database without starting the API (migrations, missing programs, the bootstrap admin), run `pnpm --filter api exec node dist/database/release.js` there, or `pnpm --filter api release` locally.

## Not covered yet

- **Database backups:** turn on Railway's Postgres backups and decide how long to keep them (and storage backups; see "File storage").
- **Retention of uploads:** how long to keep payment screenshots and letters is a decision for you or your Data Protection Office (Law N° 058/2021); the cleanup job comes after.
- **Payment webhooks** (later phase): the api service will need a public domain for MTN MoMo, Airtel Money and the card aggregator.
- **Preview environments:** Railway can create a temporary environment for each pull request. Give them their own database and bucket, and Mailpit as the SMTP server so no real emails go out.
