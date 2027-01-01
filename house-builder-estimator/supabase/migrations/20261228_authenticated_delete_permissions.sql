-- BuildCost Pakistan: make record deletion work for every signed-in app user.
-- This migration intentionally does not change profiles/authentication policies.
-- It also covers dependent record tables so parent/child cleanup can complete.

DO $$
DECLARE
  target_table text;
  policy_row record;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'projects',
    'rate_cards',
    'boq_templates',
    'boq_template_items',
    'project_boq_items',
    'project_expenses',
    'quotations',
    'quotation_items',
    'quotation_revisions',
    'company_settings'
  ] LOOP
    IF to_regclass(format('public.%I', target_table)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', target_table);
      FOR policy_row IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = target_table
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', policy_row.policyname, target_table);
      END LOOP;
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)',
        target_table || '_authenticated_full_access', target_table
      );
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', target_table);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', target_table);
    END IF;
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
