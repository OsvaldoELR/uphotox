-- ---------------------------------------------------------------------------
-- Gallery photos leave R2 after the retention period (60 days after the
-- client confirms or the link expires; GALLERY_RETENTION_DAYS and
-- isPurgeDue in apps/app/lib/gallery.ts). The daily job (/api/cron/purge,
-- lib/gallery-purge.ts) calls this per gallery: in one transaction it marks
-- the gallery purged_at and queues its files in storage_deletions, which the
-- job then empties (retry-safe). The rows are kept as history (file names,
-- picks, book/canvas choices).
--
-- The due check is repeated here under the row lock, so a gallery reopened
-- meanwhile (status open, a new expires_at) is never purged.
-- ---------------------------------------------------------------------------

create or replace function public.purge_gallery_photos(target bigint, keep_days integer)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  purged public.galleries;
  queued integer;
begin
  update public.galleries g
  set purged_at = now()
  where g.id = target
    and g.purged_at is null
    and (
      (g.status = 'submitted' and g.submitted_at <= now() - make_interval(days => keep_days))
      or (g.status = 'open' and g.expires_at <= now() - make_interval(days => keep_days))
    )
  returning g.* into purged;

  if purged.id is null then
    return null;
  end if;

  -- Same key layout as private.gallery_photos_queue_deletion().
  insert into public.storage_deletions (object_key)
  select format('%s/%s/%s%s', p.studio_id, p.gallery_id, p.id, suffix.value)
  from public.gallery_photos p
  cross join (values ('.jpg'), ('_t.jpg')) as suffix (value)
  where p.gallery_id = purged.id
    and p.studio_id = purged.studio_id;

  get diagnostics queued = row_count;
  return queued;
end;
$$;

comment on function public.purge_gallery_photos(bigint, integer) is 'Marks a gallery whose retention is over as purged and queues its R2 files in storage_deletions, in one transaction. Null when the gallery is not due. Service role only.';

revoke execute on function public.purge_gallery_photos(bigint, integer) from public, anon, authenticated;
grant execute on function public.purge_gallery_photos(bigint, integer) to service_role;
