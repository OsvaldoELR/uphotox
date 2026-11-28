-- Hotfix: the code running in production (v0.18.0) still selects
-- studios.brand_cover_path, so dropping it broke its pages until the next
-- release. Restored (empty, unused: the cover now lives on booking_forms);
-- a later migration drops it once the new code is live.

alter table public.studios
add column if not exists brand_cover_path text;

comment on column public.studios.brand_cover_path is 'Deprecated, unused: the cover moved to booking_forms.cover_path. Dropped after the release that stops reading it.';
