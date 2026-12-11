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
3. Run `supabase/schema.sql` in your Supabase SQL Editor.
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
