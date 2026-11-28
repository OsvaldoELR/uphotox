-- Contract step: v0.18.1 is live and no longer reads studios.brand_cover_path
-- (the cover lives on booking_forms.cover_path), so the empty column goes.

alter table public.studios drop column if exists brand_cover_path;
