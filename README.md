# µLearn CHN Admin & Documentation Portal

Separate Next.js repository for the **Admin** and **Documentation** teams of **µLearn CHN (College of Engineering Chengannur)**.

## Features
- **Role-based Team Access (Supabase Auth + Postgres RLS):** `admin` and `documentation` roles via `portal_members`.
- **Events & Archive Manager:** Upload event posters directly through Cloudinary API (`/api/upload`) so only `https://res.cloudinary.com/...` links are stored in Postgres.
- **Public Events Feed (`/api/public/events`):** Shared JSON feed (or direct Postgres query) that `mulearn-chn-next` can consume.
- **RSVP Form Builder + Custom Subdomains:** Each form gets its own `subdomain_slug` (served at `https://<slug>.<root-domain>` via `src/middleware.ts`, plus `/f/<slug>` fallback).
- **CSV & Google Sheets Export:** Download `.csv` anytime (`/api/forms/[id]/export`) or copy the tokenized `=IMPORTDATA(...)` formula for live Google Sheets sync.

## Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `NEXT_PUBLIC_ROOT_DOMAIN` (e.g. `forms.mulearnchn.org` in production, `localhost:3001` locally)
3. For a fresh database, run `supabase/schema.sql` and then all SQL files in `supabase/migrations` once in filename order. Confirm the first admin's email before login.
4. Create your first Admin user in **Supabase → Authentication → Users**, then insert them into `portal_members`:
   ```sql
   insert into public.portal_members (email, full_name, role)
   values ('your-admin@example.com', 'Campus Lead', 'admin');
   ```
5. Start the dev server:
   ```bash
   npm run dev
   ```
   Portal opens on `http://localhost:3001`. Test local subdomains via `http://<slug>.localhost:3001`.

## Deploying to Vercel with Wildcard Subdomains
1. Push `mulearn-chn-portal/` to its own GitHub repository and import it in Vercel.
2. Set all environment variables from `.env.example` in Vercel Project Settings.
3. In **Project Settings → Domains**, add:
   - `portal.yourdomain.com` (or `forms.yourdomain.com`)
   - `*.yourdomain.com` (or `*.forms.yourdomain.com`)
4. Point the wildcard DNS `CNAME` (`*` or `*.forms`) to `cname.vercel-dns.com`.
5. Set `NEXT_PUBLIC_ROOT_DOMAIN=yourdomain.com` (or `forms.yourdomain.com`).

## Registration reliability

For an existing project, apply `supabase/migrations/20261224_registration_reliability.sql`
once before deploying the updated API. Test on staging first. The transaction
adds nullable response columns, partial unique indexes and an insert trigger.
Existing records are left in place, including duplicates. Allow for a table
lock during index creation. Verify the Supabase REST schema cache sees the
new columns before switching traffic. The new API requires this migration.

Schedule a quiet window. A five-second lock acquisition timeout bounds waits,
but index builds can still block writes while they run. The migration assumes
the Supabase roles in schema.sql. It leaves RLS policies intact and restricts
its helper functions to the service role and owner. Avoid reapplying blanket
routine grants after installation.

If migration fails before commit, roll back the failed transaction and correct
the cause before retrying. After commit, roll back the application first and
retain the additive schema and trigger. The previous API can still insert
responses but shows generic errors for database rejections. Do not drop the
new columns during rollback. Disabling the trigger removes capacity and
identity enforcement, so pause registration before any database repair.

The trigger locks a single form row at PostgreSQL's default READ COMMITTED
isolation. It checks availability, existing submissions and capacity in the
same transaction. Registration is per event-linked form. Use a required
Email field or a text field labelled muID (Greek mu and micro sign are also
recognized). The first populated email and first recognized muID are matched
independently after trimming and lowercasing. Keep field IDs stable so
historical answers can be matched. If neither identifier is supplied, only
request retries are deduplicated. Standalone surveys accept intentional
repeat responses. Existing duplicates still count toward capacity.

The public feed keeps its existing response shape and disables caching.
If form lookup fails, events remain visible with registration disabled.
Verify the embedded response count on staging before opening registrations.
For date changes send event_sort_date in YYYY-MM-DD. The server derives
the abbreviated month and DD/MM display label. Omit date fields on unrelated
edits. Review legacy labels with supabase/audit_event_dates.sql before
making manual corrections. Custom ranges may be intentional.

### Local checks

Use Node 24, a clean build without production settings and Microsoft Edge.
The tests use a temporary PostgreSQL cluster and a local PostgREST substitute.
Windows PowerShell example from the repository root:

```powershell
npm ci
node --test tests/event-date.test.mjs
npx tsc --noEmit
npm run lint
npm run build
npm install --prefix build/check --ignore-scripts --no-save --no-package-lock @embedded-postgres/windows-x64@16.16.0-beta.19 pg@8 playwright-core@1.56.1
$env:NODE_PATH=(Resolve-Path build/check/node_modules).Path
$env:TEST_PG_BIN=(Resolve-Path build/check/node_modules/@embedded-postgres/windows-x64/native/bin).Path
node tests/registration-flow.cjs
```

The browser suite includes tests/registration-db.cjs, which can also be run
independently. On other platforms use a local PostgreSQL 16 bin directory
with initdb and pg_ctl available. No hosted database URL is needed.

## Event insights

Open **Events → Manage event → Insights**. Members with event access can
inspect the private report. Only the portal admin role can save settings,
publish a link or enable tracking. The preview includes unsaved choices.
Public URL: `/events/<event-slug>/insights`. Publishing is opt-in per event.
Drafts are always private. Archived events can retain their public reports.
Uncheck sharing and save to revoke access. An already open page rechecks when
visible and every 60 seconds. Previously downloaded summaries cannot be recalled.

### Rollout

1. Apply `supabase/migrations/20270102_event_insights.sql` once after the
   registration reliability migration. It adds two RLS-protected tables
   and two server-only RPCs. Existing registrations stay unchanged.
2. Deploy the dashboard with its existing Supabase settings. Verify a private
   link from a signed-out browser before enabling any sharing. Check that
   publishing, revoking and hiding draft events work in the hosted environment.
3. Review question and option labels before publishing. Never approve identifying
   or sensitive categories. Set rate limits for the public visit endpoint and
   agree on a session-data retention schedule before enabling analytics.
4. For rollback, disable sharing and tracking, then revert the dashboard release.
   Leave the additive migration in place to preserve collected analytics.

### Definitions

- All linked forms contribute submissions, including repeat submissions across
  forms. Capacity appears only if every linked form has a limit. Weeks start
  Monday in Asia/Kolkata. Registration totals do not indicate attendance.
- Charts use configured choice labels or whole-number groups. Team size needs
  an actual team-size question. Free text, uploads and participant identities
  are excluded. Public breakdowns containing nonzero groups below five are
  suppressed. The overall registration total is visible even below five.
- Tracking starts when enabled for published events. It uses an event-scoped
  tab session identifier, respects browser privacy signals and ignores repeat
  views within 30 seconds on the same IST day. No session is joined to an RSVP.
  Conversion is submissions divided by recorded page views for the tracking
  period, not an attributed visitor journey. It can exceed 100%. Disabling
  tracking stops collection. Re-enabling starts a fresh period without purging
  old visit records.
- After building, run `node tests/insights-db.cjs`, `node tests/dashboard-performance.cjs`
  and `node tests/registration-flow.cjs` using the existing isolated PostgreSQL
  and Playwright test setup.

## Event photo galleries

Apply `supabase/migrations/20270102_event_gallery.sql` before deploying this
version. It adds an ordered `gallery_urls` array to each event with an empty
default. Existing event permissions, registration data and posters are unchanged.
Use the existing Cloudinary configuration. Verify a staging upload returns an
HTTPS URL under the configured cloud's `mulearn-chn/gallery/<event-id>/`
folder before enabling production use.

After creating an event, open **Details → Event gallery** or edit the saved event.
Select or drop up to 24 JPG, PNG, WebP or AVIF files (10 MB per source file).
Use the arrows to change order and the trash icon to remove a photo.
Saving processes photos one at a time, resizing to a maximum 2048 px edge
before upload. Keep the page open to retry failed uploads without re-uploading
successful files. The event update runs only after all photos upload.

Cloudinary assets have public URLs, including for drafts. Upload only photos
approved for publication. Removing a photo unlinks it from the event. It
does not delete the original Cloudinary asset. Review abandoned uploads and
handle takedowns separately in Cloudinary.

For the chapter website, request `GET /api/public/events/<event-slug>/gallery`
using the slug from the public events feed. Published and archived events return
`{ "gallery_urls": [] }` with the saved URLs in display order. Hide the gallery
when empty. A draft or missing event returns 404. On 503 keep the rest of the
event page usable. The existing public schedule response remains unchanged.

Local checks: run `node tests/gallery-db.cjs` with the isolated PostgreSQL
fixture, then `node tests/dashboard-performance.cjs` against a production build
with the loopback database and mocked Cloudinary transport.

## Access controls and API limits

For an existing installation, confirm the prior migrations are present and review
direct Supabase clients before applying
`supabase/migrations/20270102_portal_access_limits.sql` once before rollout.
The migration revokes browser access to private portal tables and keeps read
access to published and archived events. Use the portal APIs for private data.
Keep the service role key server-only. Do not rerun the base schema on a live
project. Review legacy default grants for future tables separately.
Roll back the application first if needed. Leave the counters and restrictive
grants in place unless a reviewed client requires a specific permission.

The portal verifies confirmed Supabase users and checks membership on the server.
Password sign-in goes directly to Supabase. Review Auth rate limits separately.
Treat Sheets export URLs as secrets since the token grants read access.

On Vercel, API requests use a local counter followed by a shared Supabase RPC
per allowed request. The key groups requests by operation and platform-provided
client address, hashed daily for storage. Local development uses one bucket
per operation per instance. Set PORTAL_SHARED_LIMITS=1 to test the shared RPC
outside Vercel (all clients share that bucket). A timeout after 1.5 seconds or
store failure logs a warning and leaves per-instance limits active for 30 seconds.
Distributed enforcement is weaker during fallback.

See src/lib/api-limit.ts for the one-minute budgets. A 429 includes Retry-After
in seconds. In preview, verify cookies, origins, direct table permissions, shared
counter writes and throttling with synthetic data. Measure API latency and watch
429s on shared campus networks and the website server before tuning budgets.
