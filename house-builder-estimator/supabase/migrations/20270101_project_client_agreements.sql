-- Mughal Builder: editable client agreements attached to a construction project.
CREATE TABLE IF NOT EXISTS public.project_agreements (
  project_id uuid PRIMARY KEY REFERENCES public.projects(id) ON DELETE CASCADE,
  contract_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (contract_amount >= 0),
  payment_schedule jsonb NOT NULL DEFAULT '[]'::jsonb,
  terms_conditions text NOT NULL DEFAULT '',
  client_signatory text NOT NULL DEFAULT '',
  contractor_signatory text NOT NULL DEFAULT '',
  witness_name text NOT NULL DEFAULT '',
  agreement_date date NOT NULL DEFAULT CURRENT_DATE,
  client_signature_text text NOT NULL DEFAULT '',
  contractor_signature_text text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.project_agreements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS project_agreements_authenticated_full_access ON public.project_agreements;
CREATE POLICY project_agreements_authenticated_full_access
  ON public.project_agreements FOR ALL TO authenticated
  USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_agreements TO authenticated;
REVOKE ALL ON public.project_agreements FROM anon;
NOTIFY pgrst, 'reload schema';
