-- Studio brand: logo, colour and cover photo that the studio's clients see
-- (booking form, selection gallery, client emails).
--
-- Files live in the public `studio-brand` bucket at <studio_id>/<file>:
-- they are shown on public pages and in emails, which need stable URLs that
-- never expire. Only images, compressed in the browser first; no SVG (it
-- could carry scripts).

alter table public.studios
add column brand_color text check (brand_color ~ '^#[0-9a-f]{6}$'),
add column brand_logo_path text check (
  char_length(brand_logo_path) <= 200
  and brand_logo_path like (id::text || '/%')
),
add column brand_cover_path text check (
  char_length(brand_cover_path) <= 200
  and brand_cover_path like (id::text || '/%')
);

comment on column public.studios.brand_color is 'Brand colour as #rrggbb (lowercase); null = Uphotox cyan.';
comment on column public.studios.brand_logo_path is 'Logo in the studio-brand bucket (<studio_id>/<file>).';
comment on column public.studios.brand_cover_path is 'Cover photo of the booking form in the studio-brand bucket (<studio_id>/<file>).';

grant update (brand_color, brand_logo_path, brand_cover_path) on table public.studios to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: studio-brand (public read; writes only into the studio's folder)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studio-brand', 'studio-brand', true, 1048576, array['image/webp', 'image/jpeg', 'image/png']);

-- Public URLs skip RLS; this lets the studio list and remove its own files
-- (removing needs select as well as delete).
create policy "Members can view their studio's brand files"
on storage.objects for select
to authenticated
using (
  bucket_id = 'studio-brand'
  and (storage.foldername(name))[1] = (select private.current_studio_id())::text
);

create policy "Settings managers can upload brand files"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'studio-brand'
  and (storage.foldername(name))[1] = (select private.current_studio_id())::text
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can delete brand files"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'studio-brand'
  and (storage.foldername(name))[1] = (select private.current_studio_id())::text
  and (select private.has_permission('settings.manage'))
);
