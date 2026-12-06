# V0RIX9 STORE

Premium digital marketplace starter built with Vite + React + Supabase. Hosted on Cloudflare Pages.

## Local setup

1. Install Node.js 20+.
2. Copy `.env.example` to `.env`.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the Supabase **publishable** key).
4. Run `npm install` then `npm run dev`.

## Deploy to Cloudflare Pages

- Connect the GitHub repository `v0rix9store/v0rix9-store` to Cloudflare Pages.
- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Add environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Cloudflare Pages settings, for Production and Preview.

## Admin access (important)

Admin URL is `/control-panel`; it is not linked anywhere in the public website navigation or footer and the route sets `noindex,nofollow`. The database still enforces authorization using `app_metadata.role = 'admin'`, not the hidden URL.

1. In Supabase Authentication, create your own user using email + password (disable public signups after creating your owner user if you do not want customer accounts).
2. In Supabase SQL Editor, set the role for that exact user. Replace the email below with the email you registered:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'YOUR-ADMIN-EMAIL@example.com';
```

3. Sign out and sign back in so the refreshed session includes the admin role.

Do not put a Supabase `service_role` or secret key in `.env` or frontend code. The browser uses only the publishable key. RLS is enabled on all app tables.

## Before publishing

- Replace the placeholder WhatsApp number (`91XXXXXXXXXX`) and Instagram username in `src/main.jsx`.
- Set your real product categories and products in the Admin console.  
- Review Supabase Auth settings and disable public account signups if not needed.
- Add a privacy policy and terms/contact details before accepting customer information.

## Database

The initial schema and RLS policies are deployed in the linked Supabase project as migration `v0rix9_store_initial_schema`. 
