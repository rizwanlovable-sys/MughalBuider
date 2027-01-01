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

## Central BOQ catalogue and quotation workflow (2026-12-31)

Run `supabase/migrations/20261231_boq_catalogue_standalone_quotations.sql` in the Supabase SQL Editor after the previous migrations. It creates the central `boq_item_catalogue`, links existing template/rate rows where description and unit match, adds catalogue references to template/rate/project BOQ rows, and allows a quotation to exist before a project is created.

Recommended operating sequence:
1. Create/maintain construction items once in **Dashboard → BOQ Item Catalogue**. Deactivate rather than delete items already used by templates or rates.
2. Build house-size/category/stage templates by selecting catalogue items and entering section and quantity. Description and unit are inherited from the catalogue.
3. Maintain current Lahore material and labour rates by selecting the same catalogue item, then choosing rate type, category, rate and effective dates.
4. In **New BOQ / Estimate**, load the exact template and current effective rate cards. Missing item rates are shown as zero and must be configured before issuing the proposal.
5. Save a standalone quotation without creating a project. The quotation stores customer, house-size, covered-area, template and rate snapshots.
6. Change the quotation status to **approved** in Quotation Management, then use **Convert to project**. The app creates the project and copies the saved BOQ snapshot into Project BOQ.
7. Record actual expenses against the project and review profitability.

Existing template/rate rows are retained. The migration attempts to associate them with catalogue items by case-insensitive description and unit matching. Review the catalogue after migration for duplicates or unmatched legacy records. Historical quotations remain snapshots.

## January 2027 additions

- BOQ estimate printing now uses an A4 print layout with a full-width table, wrapping columns and repeating table headers across pages. Use the browser Print / Save as PDF action from the estimate page.
- Client Agreement is available from Projects → Agreement. It stores the editable contract amount, milestone payment schedule, terms and conditions, and party/witness signature fields in Supabase.
- Before using Client Agreement, run `supabase/migrations/20270101_project_client_agreements.sql` in the Supabase SQL Editor. This creates the `project_agreements` table and authenticated-user RLS policy.
