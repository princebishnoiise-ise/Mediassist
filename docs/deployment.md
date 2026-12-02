# MediAssist deployment: Vercel + Supabase

This setup is intended for a public school-project demonstration with synthetic data. It is not a production medical service: use fake patient data only, and the payment integration is restricted to Razorpay test mode.

## 1. Create a Supabase database

Create a Supabase project and copy its connection strings from **Project Settings → Database → Connect**:

- Set `DATABASE_URL` to the transaction-pooler connection string for app requests. The pooler username is usually `postgres.<project-ref>`; include `?pgbouncer=true` if the copied URL does not already include it.
- Set `DIRECT_URL` to the direct database connection string, or the session-pooler connection string if the direct endpoint is unreachable from your network. Prisma uses this for schema migrations.

The Prisma schema now targets PostgreSQL. The existing ignored `prisma/dev.db` SQLite file is not migrated or used. The initial migration creates an empty database schema; `npm run db:seed` adds the sample doctor directory and appointment slots.

## 2. Configure local development

Set the Supabase development database URLs in the ignored root `.env` file, using `.env.example` as a reference. Prisma CLI reads `.env` for `db:migrate:deploy` and `db:seed`. Keep the local app URL values in `.env` or `.env.local`:

```text
DATABASE_URL="your Supabase transaction-pooler URL"
DIRECT_URL="your Supabase direct or session-pooler URL"
AUTH_URL=http://localhost:3000
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Next.js loads `.env.local` before `.env`; remove any old SQLite `DATABASE_URL` or `DIRECT_URL` entries from `.env.local`, or replace them with the same PostgreSQL URLs, so the app does not override the database settings.

Use the development database connection strings locally; use a separate Supabase project for production when possible. If your local network cannot reach the direct endpoint or transaction-pooler port, use the session-pooler URL (port `5432`) for both local `DATABASE_URL` and `DIRECT_URL`. For Vercel, use the transaction pooler for `DATABASE_URL` and the direct or session pooler for `DIRECT_URL`. Then run:

```powershell
npm run db:migrate:deploy
npm run db:seed
npm run dev
```

Do not run the seed against a database containing real user data.

## 3. Deploy to Vercel

1. Push the project to a GitHub repository. The workspace must first be initialized as a Git repository; never commit `.env` files or `prisma/dev.db`.
2. Import the repository in Vercel. It detects Next.js and uses `npm run build`.
3. Add the environment variables below in Vercel project settings. Use the production Supabase URLs for `DATABASE_URL` and `DIRECT_URL`.
4. Before the first deployment, run `npm run db:migrate:deploy` against the production Supabase database, then run `npm run db:seed` once to add sample listings.
5. Add the Vercel site origin to Google OAuth as an authorized JavaScript origin and add `https://<your-domain>/api/auth/callback/google` as an authorized redirect URI.

### Required environment variables

- `DATABASE_URL`, `DIRECT_URL`
- `AUTH_SECRET`, `AUTH_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `NEXT_PUBLIC_APP_URL`
- `HEALTH_RECORDS_ENCRYPTION_KEY`

Generate secrets locally without sharing them:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use the first output for `AUTH_SECRET` and the second for `HEALTH_RECORDS_ENCRYPTION_KEY`. Keep the encryption key stable; existing encrypted records cannot be read with a different key.

### Optional integrations

- `GEMINI_API_KEY` enables the AI chat and report/article assistance.
- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` enable video consultations.
- Set `NEXT_PUBLIC_DEMO_PAYMENT_MODE=true` to enable simulated card/UPI bookings for a presentation demo. No payment gateway is contacted and no money is charged; signed-in visitors can create simulated bookings and reserve sample slots. Leave it unset or `false` outside a demo.
- `DEMO_DOCTOR_EMAIL` is an optional server-side setting for the fictional demo directory. If set, all seeded demo doctor profiles use this email for display and clinician sign-in; that account can access video appointments for every linked profile. Do not set it when using real clinician records.
- `RAZORPAY_TEST_MODE=true`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `NEXT_PUBLIC_RAZORPAY_KEY_ID` enable test payments. The application rejects live Razorpay keys.
- `CRON_SECRET` plus the email/SMS provider variables in `.env.example` enable scheduled reminders. Configure a trusted scheduler to `POST` to `/api/cron/reminders` with `Authorization: Bearer <CRON_SECRET>`; see [medication reminders](./medication-reminders.md).

## 4. Verify the deployment

- Confirm the home page and doctor directory load.
- Test Google sign-in using a test account.
- Create a demo booking and verify it is stored in Supabase.
- Test video, AI, and payment integrations only when their credentials are configured.
- Confirm reminders with a test schedule and the secured cron endpoint.

Do not publish real health information, treat sample doctor listings as verified providers, or enable real payments from this demo configuration.
