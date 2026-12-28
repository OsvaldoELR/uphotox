-- Entregas: the client's page has a theme and a cover photo
-- (docs/plan-entrega.md). Additive: the deployed code keeps working.

-- ---------------------------------------------------------------------------
-- Themes (apps/app/lib/delivery-themes.ts): the studio's, and one delivery's
-- own when it is set. Members write the studio's in Ajustes → Entregas (RLS
-- on studios); a delivery's is written by the server, like its dates.
-- ---------------------------------------------------------------------------

alter table public.studios
  add column delivery_theme text not null default 'marfil'
    check (delivery_theme in ('marfil', 'rosa', 'salvia', 'cielo', 'noche'));

comment on column public.studios.delivery_theme is 'Look of the client''s delivery page (Ajustes → Entregas).';

grant update (delivery_theme) on table public.studios to authenticated;

-- cover_photo_id has no foreign key on purpose: a second relationship between
-- the two tables would make every `delivery_photos(...)` embed of the Data API
-- ambiguous. The server checks that the photo is of this delivery, and an id
-- that is gone (photo removed) means the first photo.
alter table public.deliveries
  add column theme text
    check (theme in ('marfil', 'rosa', 'salvia', 'cielo', 'noche')),
  add column cover_photo_id bigint,
  add column cover_x smallint check (cover_x between 0 and 100),
  add column cover_y smallint check (cover_y between 0 and 100);

comment on column public.deliveries.theme is 'Theme of this delivery; null = the studio''s (studios.delivery_theme).';
comment on column public.deliveries.cover_photo_id is 'delivery_photos.id of the cover; null or gone = the first photo.';
comment on column public.deliveries.cover_x is 'Point of the cover that is always in view, % from the left; null = the default.';
comment on column public.deliveries.cover_y is 'Point of the cover that is always in view, % from the top; null = the default.';

-- A corrected version of the cover photo (same name) stays the cover.
create or replace function public.confirm_delivery_photos(
  target_delivery bigint,
  target_studio bigint,
  photo_ids bigint[]
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  confirmed integer;
begin
  perform 1
  from public.deliveries d
  where d.id = target_delivery
    and d.studio_id = target_studio
  for update;

  update public.deliveries d
  set cover_photo_id = fresh.id
  from public.delivery_photos old
  join public.delivery_photos fresh
    on fresh.delivery_id = old.delivery_id
    and fresh.file_name = old.file_name
  where d.id = target_delivery
    and d.studio_id = target_studio
    and old.id = d.cover_photo_id
    and old.delivery_id = d.id
    and old.uploaded_at is not null
    and fresh.id = any (photo_ids)
    and fresh.uploaded_at is null;

  delete from public.delivery_photos old
  using public.delivery_photos fresh
  where fresh.delivery_id = target_delivery
    and fresh.studio_id = target_studio
    and fresh.id = any (photo_ids)
    and fresh.uploaded_at is null
    and old.delivery_id = fresh.delivery_id
    and old.file_name = fresh.file_name
    and old.uploaded_at is not null;

  update public.delivery_photos p
  set uploaded_at = now()
  where p.delivery_id = target_delivery
    and p.studio_id = target_studio
    and p.id = any (photo_ids)
    and p.uploaded_at is null;

  get diagnostics confirmed = row_count;
  return confirmed;
end;
$$;
