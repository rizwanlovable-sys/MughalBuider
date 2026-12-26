-- Configurable covered construction area used by the BOQ estimate summary cards.
-- No assumed areas are seeded: an authenticated user must configure each default.

CREATE TABLE IF NOT EXISTS public.house_size_settings (
  house_size TEXT PRIMARY KEY CHECK (house_size IN ('3 Marla', '5 Marla', '7 Marla', '10 Marla', '1 Kanal')),
  covered_area_sqft NUMERIC(12, 2) NULL CHECK (covered_area_sqft IS NULL OR covered_area_sqft > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.house_size_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS house_size_settings_authenticated_full_access ON public.house_size_settings;
CREATE POLICY house_size_settings_authenticated_full_access
  ON public.house_size_settings FOR ALL TO authenticated
  USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.house_size_settings TO authenticated;
REVOKE ALL ON TABLE public.house_size_settings FROM anon;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS covered_area_sqft NUMERIC(12, 2) NULL
  CHECK (covered_area_sqft IS NULL OR covered_area_sqft > 0);

INSERT INTO public.house_size_settings (house_size, covered_area_sqft)
VALUES ('3 Marla', NULL), ('5 Marla', NULL), ('7 Marla', NULL), ('10 Marla', NULL), ('1 Kanal', NULL)
ON CONFLICT (house_size) DO NOTHING;

NOTIFY pgrst, 'reload schema';
