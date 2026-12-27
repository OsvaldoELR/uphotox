-- Entregas (docs/plan-entrega.md), phase 2: the client opens /e/<token>,
-- sees the photos and downloads them one by one until the link expires.
-- Additive: the deployed code keeps working.

-- ---------------------------------------------------------------------------
-- The reminder «Tienes hasta el…», sent once per sending or extension.
-- ---------------------------------------------------------------------------

alter table public.deliveries add column reminded_at timestamptz;

comment on column public.deliveries.reminded_at is 'When the client was reminded that the link is about to expire. Cleared when it is sent again or extended.';

-- The daily jobs: links about to expire, and expired ones to purge.
create index deliveries_open_expires_at_idx on public.deliveries (expires_at)
where status = 'sent' and purged_at is null;

-- ---------------------------------------------------------------------------
-- Sending a delivery moves its card to the stage marked «delivered».
-- ---------------------------------------------------------------------------

alter table public.board_stages drop constraint board_stages_gallery_role_check;
alter table public.board_stages add constraint board_stages_gallery_role_check
check (gallery_role in ('sent', 'submitted', 'delivered'));

comment on column public.board_stages.gallery_role is 'sent: the card moves here when its gallery is sent; submitted: when the client confirms; delivered: when its delivery (final photos) is sent.';

-- Boards made from the default template work without setup (first stage with
-- that name per board).
update public.board_stages
set gallery_role = 'delivered'
where id in (
  select distinct on (board_id) id
  from public.board_stages
  where name = 'Entregadas'
  order by board_id, position
)
and gallery_role is null;

alter table public.card_events drop constraint card_events_kind_check;
alter table public.card_events add constraint card_events_kind_check
check (
  kind in (
    'created', 'moved', 'email_sent', 'email_failed',
    'gallery_sent', 'gallery_submitted', 'gallery_reopened',
    'full_gallery_requested', 'full_gallery_delivered',
    'delivery_sent', 'delivery_extended', 'delivery_downloaded'
  )
);

-- ---------------------------------------------------------------------------
-- Purged deliveries keep their rows as history, but no longer use space.
-- ---------------------------------------------------------------------------

create or replace function public.delivery_storage_used(target_studio bigint)
returns bigint
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(p.bytes + p.preview_bytes + p.thumbnail_bytes), 0)::bigint
  from public.delivery_photos p
  join public.deliveries d on d.id = p.delivery_id and d.studio_id = p.studio_id
  where p.studio_id = target_studio
    and d.purged_at is null;
$$;

-- Marks a delivery whose link expired keep_days ago as purged and queues its
-- files, in one transaction. The date is checked again under the row lock:
-- one sent again or extended meanwhile is left alone.
create function public.purge_delivery_photos(target bigint, keep_days integer)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  purged public.deliveries;
  queued integer;
begin
  update public.deliveries d
  set purged_at = now()
  where d.id = target
    and d.purged_at is null
    and d.status = 'sent'
    and d.expires_at <= now() - make_interval(days => keep_days)
  returning d.* into purged;

  if purged.id is null then
    return null;
  end if;

  -- Same key layout as private.delivery_photos_queue_deletion().
  insert into public.storage_deletions (object_key)
  select format('entregas/%s/%s/%s%s', p.studio_id, p.delivery_id, p.id, suffix.value)
  from public.delivery_photos p
  cross join (values ('.jpg'), ('_p.jpg'), ('_t.jpg')) as suffix (value)
  where p.delivery_id = purged.id
    and p.studio_id = purged.studio_id;

  get diagnostics queued = row_count;
  return queued;
end;
$$;

comment on function public.purge_delivery_photos(bigint, integer) is 'Marks a delivery whose link expired keep_days ago as purged and queues its R2 files in storage_deletions, in one transaction. Null when it is not due. Service role only.';

revoke execute on function public.purge_delivery_photos(bigint, integer) from public, anon, authenticated;
grant execute on function public.purge_delivery_photos(bigint, integer) to service_role;
