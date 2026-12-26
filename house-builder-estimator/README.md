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


## BOQ template-driven estimate workflow

Before using the updated BOQ estimator, run `supabase/migrations/20261226_boq_estimate_template_snapshot.sql` in the Supabase SQL Editor. This adds the template material-mode field and quotation snapshot columns.

The estimator now starts with an empty BOQ. Select house size, category, construction stage and material mode, press **Load Rate**, then **Apply**. The application selects the newest exact matching template, loads current Lahore rate cards, matches rates by item name and unit (preferring the selected category, then generic/Standard rates), and retains template rates for unmatched lines. Manually edited rates are preserved if rates are loaded/applied again during the same estimate. Saving a quotation stores the applied template and rate snapshots; quotation line unit rates remain separately snapshotted in `quotation_items`.


## Authenticated-user CRUD permissions (26 Dec 2026)

After deploying this version, run `supabase/migrations/20261226_authenticated_crud_permissions.sql` in the Supabase SQL Editor. It enables RLS and grants full SELECT/INSERT/UPDATE/DELETE access to the `authenticated` role for `projects`, `rate_cards`, `boq_templates`, `boq_template_items`, and `project_boq_items`. It removes the prior policies on those five tables and creates one authenticated-only policy per table. Anonymous users remain excluded.

This is a shared-company workspace policy: any signed-in account can manage these records. Do not run it if you need per-user or per-project data isolation.

## Dashboard estimate summary cards and covered-area configuration

The four BOQ workspace summary cards are calculated from the applied BOQ line items:

- **Grey Structure** = sum of Grey Structure line quantities multiplied by the selected rate basis.
- **Finishing** = sum of Finishing line quantities multiplied by the selected rate basis.
- **Total Cost** = Grey Structure total + Finishing total. This card intentionally displays **Incomplete** until both stage templates have been loaded and applied, so it never presents a partial amount as the full house estimate.
- **Per Sq Ft** = Total Cost / actual covered construction area in square feet. It remains blank until both stages are applied and a valid covered area is configured or entered.
- **With Material** uses material rate + labour rate. **Without Material** uses labour rate only.

The estimator's **Load Rate** action now loads matching templates for both Grey Structure and Finishing for the selected house size, category, and material option. **Apply** populates both stages; switching between the stage tabs no longer clears the other stage. Editing any quantity or rate recalculates the cards immediately.

### Required Supabase migration

Run `supabase/migrations/20261226_house_size_covered_area_settings.sql` once in the Supabase SQL Editor. It creates `house_size_settings`, enables authenticated-user CRUD, adds `projects.covered_area_sqft`, and inserts the five supported house sizes with blank area values. No assumed covered areas are seeded.

After running the migration, open **Dashboard → Covered Area Settings** and enter the company's default covered construction area for each house size. These are defaults only; the BOQ workspace lets the estimator override the covered area for an individual estimate. The selected area is also saved on the project and included in the quotation's BOQ snapshot.
