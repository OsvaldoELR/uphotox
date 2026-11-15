-- Galleries: who asked for the full unedited gallery, and whether it was
-- delivered.
--
-- The client asks with «La quiero» after confirming (service role, from the
-- client page) or tells the studio on WhatsApp, and the studio marks it by
-- hand. The studio marks it delivered once sent. Both show in the card
-- history and in the Galerías filters.

alter table public.galleries
add column full_gallery_requested_at timestamptz,
add column full_gallery_delivered_at timestamptz,
add constraint galleries_full_gallery_delivered_check
  check (full_gallery_delivered_at is null or full_gallery_requested_at is not null);

comment on column public.galleries.full_gallery_requested_at is 'When the client asked for the full unedited gallery (from the client page or marked by the studio). Null = not asked.';
comment on column public.galleries.full_gallery_delivered_at is 'When the studio marked the full unedited gallery as delivered.';

-- The studio marks it through the galleries update policy (galleries.manage).
grant update (full_gallery_requested_at, full_gallery_delivered_at) on table public.galleries to authenticated;

-- «Galería completa pedida» lists in the Galerías page.
create index galleries_studio_id_full_gallery_idx
on public.galleries (studio_id, full_gallery_requested_at)
where full_gallery_requested_at is not null;

alter table public.card_events drop constraint card_events_kind_check;
alter table public.card_events add constraint card_events_kind_check
check (
  kind in (
    'created', 'moved', 'email_sent', 'email_failed',
    'gallery_sent', 'gallery_submitted', 'gallery_reopened',
    'full_gallery_requested', 'full_gallery_delivered'
  )
);
