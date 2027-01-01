-- Required by Project BOQ > Add template items to project.
-- Keeps a trace to the source template line while preserving existing project BOQ rows.
ALTER TABLE public.project_boq_items
  ADD COLUMN IF NOT EXISTS template_item_id uuid NULL
  REFERENCES public.boq_template_items(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS project_boq_items_template_item_id_idx
  ON public.project_boq_items(template_item_id);
