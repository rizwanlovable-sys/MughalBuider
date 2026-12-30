-- Central BOQ catalogue and standalone quotation workflow
CREATE TABLE IF NOT EXISTS public.boq_item_catalogue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_code TEXT UNIQUE,
  description TEXT NOT NULL,
  default_section TEXT,
  unit TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT boq_item_catalogue_description_unit_unique UNIQUE (description, unit)
);
ALTER TABLE public.boq_item_catalogue ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS boq_item_catalogue_authenticated_all ON public.boq_item_catalogue;
CREATE POLICY boq_item_catalogue_authenticated_all ON public.boq_item_catalogue
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.boq_item_catalogue TO authenticated;

-- Migrate existing template and rate item names into the catalogue without deleting source records.
INSERT INTO public.boq_item_catalogue (description, unit, default_section)
SELECT DISTINCT ON (lower(trim(x.description)), lower(trim(x.unit))) trim(x.description), trim(x.unit), NULLIF(trim(x.section_name),'')
FROM public.boq_template_items x
WHERE trim(COALESCE(x.description,'')) <> '' AND trim(COALESCE(x.unit,'')) <> ''
ORDER BY lower(trim(x.description)), lower(trim(x.unit))
ON CONFLICT (description, unit) DO NOTHING;
INSERT INTO public.boq_item_catalogue (description, unit)
SELECT DISTINCT ON (lower(trim(r.item_name)), lower(trim(r.unit))) trim(r.item_name), trim(r.unit)
FROM public.rate_cards r
WHERE trim(COALESCE(r.item_name,'')) <> '' AND trim(COALESCE(r.unit,'')) <> ''
ORDER BY lower(trim(r.item_name)), lower(trim(r.unit))
ON CONFLICT (description, unit) DO NOTHING;

ALTER TABLE public.boq_template_items ADD COLUMN IF NOT EXISTS boq_item_id UUID REFERENCES public.boq_item_catalogue(id) ON DELETE SET NULL;
ALTER TABLE public.rate_cards ADD COLUMN IF NOT EXISTS boq_item_id UUID REFERENCES public.boq_item_catalogue(id) ON DELETE SET NULL;
UPDATE public.boq_template_items t SET boq_item_id=c.id FROM public.boq_item_catalogue c
WHERE t.boq_item_id IS NULL AND lower(trim(t.description))=lower(trim(c.description)) AND lower(trim(t.unit))=lower(trim(c.unit));
UPDATE public.rate_cards r SET boq_item_id=c.id FROM public.boq_item_catalogue c
WHERE r.boq_item_id IS NULL AND lower(trim(r.item_name))=lower(trim(c.description)) AND lower(trim(r.unit))=lower(trim(c.unit));
CREATE INDEX IF NOT EXISTS idx_boq_template_items_catalogue ON public.boq_template_items(boq_item_id);
CREATE INDEX IF NOT EXISTS idx_rate_cards_catalogue ON public.rate_cards(boq_item_id, city, category, rate_type, effective_from DESC);

-- Keep denormalized display fields aligned with the master catalogue after an item edit.
CREATE OR REPLACE FUNCTION public.sync_boq_catalogue_item_labels() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.boq_template_items
    SET description=NEW.description, unit=NEW.unit
    WHERE boq_item_id=NEW.id;
  UPDATE public.rate_cards
    SET item_name=NEW.description, unit=NEW.unit
    WHERE boq_item_id=NEW.id;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_sync_boq_catalogue_item_labels ON public.boq_item_catalogue;
CREATE TRIGGER trg_sync_boq_catalogue_item_labels
AFTER UPDATE OF description, unit ON public.boq_item_catalogue
FOR EACH ROW EXECUTE FUNCTION public.sync_boq_catalogue_item_labels();
ALTER TABLE public.project_boq_items ADD COLUMN IF NOT EXISTS boq_item_id UUID REFERENCES public.boq_item_catalogue(id) ON DELETE SET NULL;

-- Standalone quotations are allowed before a project is approved/created.
ALTER TABLE public.quotations ALTER COLUMN project_id DROP NOT NULL;
ALTER TABLE public.quotations ADD COLUMN IF NOT EXISTS client_name_snapshot TEXT;
ALTER TABLE public.quotations ADD COLUMN IF NOT EXISTS site_address_snapshot TEXT;
ALTER TABLE public.quotations ADD COLUMN IF NOT EXISTS house_size_snapshot TEXT;
ALTER TABLE public.quotations ADD COLUMN IF NOT EXISTS city_snapshot TEXT DEFAULT 'Lahore';
ALTER TABLE public.quotations ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'project';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='quotations_source_type_check') THEN
    ALTER TABLE public.quotations ADD CONSTRAINT quotations_source_type_check CHECK (source_type IN ('project','standalone'));
  END IF;
END $$;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS quotations_authenticated_full_access ON public.quotations;
CREATE POLICY quotations_authenticated_full_access ON public.quotations FOR ALL TO authenticated USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotations TO authenticated;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS quotation_items_authenticated_full_access ON public.quotation_items;
CREATE POLICY quotation_items_authenticated_full_access ON public.quotation_items FOR ALL TO authenticated USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotation_items TO authenticated;
NOTIFY pgrst, 'reload schema';
