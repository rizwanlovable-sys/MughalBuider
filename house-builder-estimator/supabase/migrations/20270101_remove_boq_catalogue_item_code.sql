-- Remove the optional code field from the central BOQ catalogue.
-- Catalogue items are identified by their UUID and descriptive fields.
ALTER TABLE public.boq_item_catalogue
  DROP COLUMN IF EXISTS item_code;
