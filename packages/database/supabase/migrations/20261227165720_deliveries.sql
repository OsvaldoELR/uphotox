-- Entregas (docs/plan-entrega.md), phase 1: the studio uploads the final,
-- full-size photos of a card. Sending them to the client is phase 2.
--
-- Files live in the galleries' R2 bucket:
--   entregas/<studio_id>/<delivery_id>/<photo_id>.jpg    original, untouched
--   entregas/<studio_id>/<delivery_id>/<photo_id>_p.jpg  for the screen
--   entregas/<studio_id>/<delivery_id>/<photo_id>_t.jpg  thumbnail
--
-- Photo rows are written only by the server (service role, after checking
-- deliveries.manage): their size counts against the studio's storage, so a
-- member must not be able to write it.

-- ---------------------------------------------------------------------------
-- studios.modules: deliveries, OFF for everyone until phases 1–3 are done
-- (the platform panel turns it on per studio). The default does not change.
-- ---------------------------------------------------------------------------

alter table public.studios drop constraint studios_modules_check;
alter table public.studios add constraint studios_modules_check
check (
  modules <@ array['galleries', 'editor', 'campaigns', 'crm', 'catalog', 'booking', 'calendar', 'assistant', 'deliveries']::text[]
);

comment on column public.studios.modules is 'Modules the platform left on for this studio (galleries, editor, campaigns, crm, catalog, booking, calendar, assistant, deliveries). Set by the platform panel only.';

alter table public.studios
  add column delivery_days integer not null default 90
    check (delivery_days in (30, 90, 365)),
  add column storage_extra_gb integer not null default 0
    check (storage_extra_gb between 0 and 100000);

comment on column public.studios.delivery_days is 'Days a delivery stays open to the client after it is sent (Ajustes → Entregas).';
comment on column public.studios.storage_extra_gb is 'Storage for deliveries on top of the plan (GB). Written by the server only.';

grant update (delivery_days) on table public.studios to authenticated;

-- ---------------------------------------------------------------------------
-- Permissions: deliveries.view / deliveries.manage. Members who handle the
-- galleries get the matching one.
-- ---------------------------------------------------------------------------

alter table public.studio_members drop constraint studio_members_permissions_check;
alter table public.studio_members add constraint studio_members_permissions_check
check (
  permissions <@ array[
    'boards.view', 'boards.manage',
    'cards.create', 'cards.edit', 'cards.move', 'cards.delete',
    'clients.view', 'clients.manage',
    'calendar.view', 'calendar.manage',
    'tasks.manage',
    'campaigns.manage',
    'galleries.view', 'galleries.manage',
    'deliveries.view', 'deliveries.manage',
    'editor.access',
    'team.manage',
    'settings.manage'
  ]::text[]
);

update public.studio_members
set permissions = permissions || array['deliveries.view']
where 'galleries.view' = any (permissions)
  and not ('deliveries.view' = any (permissions));

update public.studio_members
set permissions = permissions || array['deliveries.manage']
where 'galleries.manage' = any (permissions)
  and not ('deliveries.manage' = any (permissions));

create or replace function private.has_permission(permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.studio_members m
    join public.studios s on s.id = m.studio_id
    where m.user_id = (select auth.uid())
      and s.suspended_at is null
      and private.billing_open(s.billing_status, s.trial_ends_at, s.current_period_end)
      and (m.role = 'owner' or permission = any (m.permissions))
      and (
        case split_part(permission, '.', 1)
          when 'galleries' then 'galleries' = any (s.modules)
          when 'deliveries' then 'deliveries' = any (s.modules)
          when 'editor' then 'editor' = any (s.modules)
          when 'campaigns' then 'campaigns' = any (s.modules)
          when 'tasks' then 'campaigns' = any (s.modules)
          when 'calendar' then 'calendar' = any (s.modules)
          else true
        end
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- deliveries: one per card
-- ---------------------------------------------------------------------------

create table public.deliveries (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  card_id bigint not null,
  -- Secret part of the client link.
  token text not null unique check (char_length(token) between 32 and 64),
  -- draft: uploading, link closed. sent: the client can download until
  -- expires_at.
  status text not null default 'draft' check (status in ('draft', 'sent')),
  sent_at timestamptz,
  expires_at timestamptz,
  first_viewed_at timestamptz,
  downloaded_at timestamptz,
  -- Files removed from R2 after the link expired; the rows stay as history.
  purged_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'draft' or (sent_at is not null and expires_at is not null)),
  unique (card_id, studio_id),
  unique (id, studio_id),
  foreign key (card_id, studio_id) references public.cards (id, studio_id) on delete cascade
);

comment on table public.deliveries is 'Final photos of a card, to download in full size through a secret link.';

create index deliveries_studio_id_status_idx on public.deliveries (studio_id, status);
create index deliveries_created_by_idx on public.deliveries (created_by);

alter table public.deliveries enable row level security;

revoke all on table public.deliveries from anon, authenticated;
grant select, delete on table public.deliveries to authenticated;
grant insert (studio_id, card_id, token) on table public.deliveries to authenticated;
grant select, insert, update, delete on table public.deliveries to service_role;

-- Visible when its card is (cards RLS applies inside the subquery).
create policy "Members can view deliveries"
on public.deliveries for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    (select private.has_permission('deliveries.view'))
    or (select private.has_permission('deliveries.manage'))
  )
  and card_id in (select c.id from public.cards c)
);

create policy "Delivery managers can create deliveries"
on public.deliveries for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('deliveries.manage'))
  and card_id in (select c.id from public.cards c)
);

create policy "Delivery managers can delete deliveries"
on public.deliveries for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('deliveries.manage'))
  and card_id in (select c.id from public.cards c)
);

create trigger deliveries_set_updated_at
before update on public.deliveries
for each row execute function private.set_updated_at();

create trigger deliveries_require_module before insert on public.deliveries
for each row execute function private.require_module('deliveries');

-- ---------------------------------------------------------------------------
-- delivery_photos
-- ---------------------------------------------------------------------------

create table public.delivery_photos (
  id bigint generated always as identity primary key,
  studio_id bigint not null,
  delivery_id bigint not null,
  file_name text not null check (char_length(file_name) between 1 and 255),
  -- The original, and its two screen copies: all count as storage.
  bytes bigint not null check (bytes > 0),
  preview_bytes bigint not null check (preview_bytes > 0),
  thumbnail_bytes bigint not null check (thumbnail_bytes > 0),
  -- CRC-32 of the original, made in the browser: the ZIP needs it.
  crc32 bigint not null check (crc32 between 0 and 4294967295),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  -- Set once the three files are in R2 with the registered size.
  uploaded_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (delivery_id, studio_id) references public.deliveries (id, studio_id) on delete cascade
);

comment on table public.delivery_photos is 'Photos of a delivery. Objects in R2: entregas/<studio_id>/<delivery_id>/<id>.jpg, _p.jpg and _t.jpg. Written by the server only.';

create index delivery_photos_delivery_id_studio_id_idx on public.delivery_photos (delivery_id, studio_id);
create index delivery_photos_studio_storage_idx on public.delivery_photos (studio_id)
include (bytes, preview_bytes, thumbnail_bytes);
create index delivery_photos_unfinished_idx on public.delivery_photos (created_at)
where uploaded_at is null;
-- A new version of a photo uploads next to the old one and replaces it when
-- it is complete (confirm_delivery_photos).
create unique index delivery_photos_name_idx on public.delivery_photos (delivery_id, file_name)
where uploaded_at is not null;

alter table public.delivery_photos enable row level security;

revoke all on table public.delivery_photos from anon, authenticated;
grant select, delete on table public.delivery_photos to authenticated;
grant select, insert, update, delete on table public.delivery_photos to service_role;

create policy "Members can view delivery photos"
on public.delivery_photos for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and delivery_id in (select d.id from public.deliveries d)
);

create policy "Delivery managers can delete photos"
on public.delivery_photos for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('deliveries.manage'))
  and delivery_id in (select d.id from public.deliveries d)
);

-- Same key layout as deliveryPhotoKeys (packages/storage/delivery.ts).
create function private.delivery_photos_queue_deletion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.storage_deletions (object_key)
  select format('entregas/%s/%s/%s%s', d.studio_id, d.delivery_id, d.id, suffix.value)
  from deleted_photos d
  cross join (values ('.jpg'), ('_p.jpg'), ('_t.jpg')) as suffix (value);

  return null;
end;
$$;

revoke execute on function private.delivery_photos_queue_deletion() from public, anon, authenticated;

create trigger delivery_photos_queue_deletion
after delete on public.delivery_photos
referencing old table as deleted_photos
for each statement execute function private.delivery_photos_queue_deletion();

-- ---------------------------------------------------------------------------
-- Storage: used bytes, registering a batch within the limit, confirming it
-- ---------------------------------------------------------------------------

-- Unfinished uploads count too: their space is already promised.
create function public.delivery_storage_used(target_studio bigint)
returns bigint
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(p.bytes + p.preview_bytes + p.thumbnail_bytes), 0)::bigint
  from public.delivery_photos p
  where p.studio_id = target_studio;
$$;

comment on function public.delivery_storage_used(bigint) is 'Bytes a studio keeps in deliveries. Service role only: a member limited to assigned cards would see a part.';

-- Registers a batch if it fits. One batch per studio at a time, so two
-- uploads together cannot pass the limit. Errors: P0002 no such delivery (or
-- its photos were purged), P0004 over the limit, P0005 too many photos.
create function public.register_delivery_photos(
  target_delivery bigint,
  target_studio bigint,
  files jsonb,
  limit_bytes bigint,
  max_photos integer
)
returns table (photo_id bigint, photo_name text)
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('delivery-storage', target_studio));

  perform 1
  from public.deliveries d
  where d.id = target_delivery
    and d.studio_id = target_studio
    and d.purged_at is null
  for update;

  if not found then
    raise exception 'delivery not found' using errcode = 'P0002';
  end if;

  -- An earlier try of the same files that never finished.
  delete from public.delivery_photos p
  where p.delivery_id = target_delivery
    and p.uploaded_at is null
    and p.file_name in (select f ->> 'name' from jsonb_array_elements(files) f);

  if (
    select count(distinct names.file_name)
    from (
      select p.file_name from public.delivery_photos p where p.delivery_id = target_delivery
      union all
      select f ->> 'name' from jsonb_array_elements(files) f
    ) names
  ) > max_photos then
    raise exception 'too many photos' using errcode = 'P0005';
  end if;

  if public.delivery_storage_used(target_studio) + (
    select coalesce(sum(
      (f ->> 'bytes')::bigint
      + (f ->> 'previewBytes')::bigint
      + (f ->> 'thumbnailBytes')::bigint
    ), 0)
    from jsonb_array_elements(files) f
  ) > limit_bytes then
    raise exception 'storage is full' using errcode = 'P0004';
  end if;

  return query
  insert into public.delivery_photos as p (
    studio_id, delivery_id, file_name, bytes, preview_bytes, thumbnail_bytes,
    crc32, width, height
  )
  select
    target_studio,
    target_delivery,
    f ->> 'name',
    (f ->> 'bytes')::bigint,
    (f ->> 'previewBytes')::bigint,
    (f ->> 'thumbnailBytes')::bigint,
    (f ->> 'crc32')::bigint,
    (f ->> 'width')::integer,
    (f ->> 'height')::integer
  from jsonb_array_elements(files) f
  returning p.id, p.file_name;
end;
$$;

comment on function public.register_delivery_photos(bigint, bigint, jsonb, bigint, integer) is 'Registers photos about to be uploaded to a delivery, within the studio''s storage. Service role only.';

-- Marks photos as uploaded; an older version with the same name goes.
create function public.confirm_delivery_photos(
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

comment on function public.confirm_delivery_photos(bigint, bigint, bigint[]) is 'Marks a delivery''s photos as uploaded, replacing older ones with the same name. Service role only.';

revoke execute on function public.delivery_storage_used(bigint) from public, anon, authenticated;
revoke execute on function public.register_delivery_photos(bigint, bigint, jsonb, bigint, integer) from public, anon, authenticated;
revoke execute on function public.confirm_delivery_photos(bigint, bigint, bigint[]) from public, anon, authenticated;
grant execute on function public.delivery_storage_used(bigint) to service_role;
grant execute on function public.register_delivery_photos(bigint, bigint, jsonb, bigint, integer) to service_role;
grant execute on function public.confirm_delivery_photos(bigint, bigint, bigint[]) to service_role;
