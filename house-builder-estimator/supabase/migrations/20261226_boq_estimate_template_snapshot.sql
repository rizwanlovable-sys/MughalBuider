-- BuildCost Pakistan: exact BOQ template matching and immutable quotation snapshots.
-- Run this once in Supabase SQL Editor before using the updated BOQ estimator.

ALTER TABLE public.boq_templates
  ADD COLUMN IF NOT EXISTS include_material BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS boq_template_id UUID NULL REFERENCES public.boq_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS boq_template_name_snapshot TEXT NULL,
  ADD COLUMN IF NOT EXISTS boq_template_snapshot JSONB NULL,
  ADD COLUMN IF NOT EXISTS rate_snapshot JSONB NULL;

COMMENT ON COLUMN public.quotations.boq_template_snapshot IS
  'Immutable JSON snapshot of the BOQ template header and item schedule used to create this quotation.';
COMMENT ON COLUMN public.quotations.rate_snapshot IS
  'Immutable JSON snapshot of the Lahore rate cards loaded when this quotation was created.';

NOTIFY pgrst, 'reload schema';
