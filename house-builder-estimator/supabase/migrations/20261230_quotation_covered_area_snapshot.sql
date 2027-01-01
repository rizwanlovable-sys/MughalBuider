-- Preserve the covered-area value used by each saved quick-estimate quotation.
-- Run after 20261229_house_size_covered_area_settings.sql.
ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS covered_area_sqft_snapshot NUMERIC(12,2) NULL
    CHECK (covered_area_sqft_snapshot IS NULL OR covered_area_sqft_snapshot > 0),
  ADD COLUMN IF NOT EXISTS cost_per_sqft_snapshot NUMERIC(14,2) NULL
    CHECK (cost_per_sqft_snapshot IS NULL OR cost_per_sqft_snapshot >= 0);
NOTIFY pgrst, 'reload schema';
