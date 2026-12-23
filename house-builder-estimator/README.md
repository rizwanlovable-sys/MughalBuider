# BuildCost Pakistan

Responsive construction estimation workspace for a single construction company in Lahore, Pakistan.

## Stack
- Next.js 15 / React 19 / TypeScript
- Supabase Auth and PostgreSQL
- Supabase Row Level Security (RLS)

## Configure Supabase

1. In Supabase, open **Project Settings → API**.
2. Copy the Project URL and the `anon` / publishable client key.
3. Create `.env.local` in this project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

4. Restart the Next.js development server after changing environment variables.
5. The database migration must be run in the Supabase SQL Editor before using the application. This project ZIP intentionally does not replace the migration already executed in your Supabase project; do not run the legacy starter schema over the migrated database.

## Authentication and first administrator

- Open `/login` to sign in or create an account.
- New accounts are assigned the `staff` role by the database trigger.
- Promote the first trusted administrator in the Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin', is_active = true
where email = 'YOUR_ADMIN_EMAIL';
```

- The app reads the signed-in user's profile and role. Database access is additionally controlled by the RLS policies from the migration.
- Never put the Supabase `service_role` key in a `NEXT_PUBLIC_` variable or browser code.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Current implementation status

Included in this iteration:
- Supabase browser client configuration.
- Email/password sign-in and signup.
- Session check and sign-out.
- Profile and active-account check before opening the workspace.
- Role display for Admin, Estimator and Staff.
- Dashboard counts and recent project/quotation lists, subject to RLS.
- BOQ quotation save flow using the current projects / quotations / quotation_items schema.

Still to implement and test:
- Server-side session middleware and password reset flow.
- Admin user-management screen and role assignment workflow.
- Complete project CRUD and project assignment screens.
- Full BOQ template editor and Lahore rate-card management.
- Distinct material + labour quotation line calculation and all 12 quotation combinations.
- PDF generation, expense entry screens, and estimated-vs-actual profitability reports.
- Automated tests and deployment verification.

## Important

The BOQ rates currently shown in the estimator are sample values, not verified live Lahore market prices. Confirm and manage actual rates in the rate-card module before issuing customer quotations.
