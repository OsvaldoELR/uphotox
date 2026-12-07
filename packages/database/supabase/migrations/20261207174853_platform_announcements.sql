-- Platform announcements: a thin scrolling bar that Uphotox (not the studio)
-- puts at the top of the client pages every studio sends out: the selection
-- gallery (/g/<token>) and the booking form (/reservar/<slug>). Written from
-- the platform panel and read by those public pages, both with the service
-- role, so the table is invisible to anon and authenticated.

create table public.platform_announcements (
  id bigint generated always as identity primary key,
  message text not null check (char_length(btrim(message)) between 1 and 160),
  -- Only https links; the bar sends clicks through /a/<id>, which counts
  -- them and redirects here (never to a URL taken from the request).
  link_url text check (link_url ~ '^https://[^\s]+$' and char_length(link_url) <= 500),
  link_label text check (char_length(btrim(link_label)) between 1 and 40),
  -- Where it shows: 'gallery', 'booking' or both.
  placements text[] not null default array['gallery', 'booking']::text[]
    check (placements <@ array['gallery', 'booking']::text[] and cardinality(placements) > 0),
  -- Only these studios' pages (null = every studio). Handy to try an
  -- announcement on one studio before showing it everywhere.
  studio_ids bigint[] check (studio_ids is null or cardinality(studio_ids) > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  enabled boolean not null default true,
  clicks bigint not null default 0 check (clicks >= 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at)
);

comment on table public.platform_announcements is 'Announcements Uphotox shows at the top of client galleries and booking forms of every studio (or only some). Service role only.';

create index platform_announcements_created_by_idx on public.platform_announcements (created_by);

create trigger platform_announcements_set_updated_at
before update on public.platform_announcements
for each row execute function private.set_updated_at();

alter table public.platform_announcements enable row level security;

-- No policies: the platform panel and the public pages use the service role.
revoke all on table public.platform_announcements from anon, authenticated;
grant select, insert, update, delete on table public.platform_announcements to service_role;

-- ---------------------------------------------------------------------------
-- A click on the bar: count it and hand back where to send the visitor.
-- Only while the announcement is on; null otherwise (or without a link).
-- ---------------------------------------------------------------------------

create or replace function public.platform_announcement_click(target bigint)
returns text
language sql
set search_path = ''
as $$
  update public.platform_announcements a
  set clicks = a.clicks + 1
  where a.id = target
    and a.enabled
    and a.link_url is not null
  returning a.link_url;
$$;

comment on function public.platform_announcement_click(bigint) is 'Counts a click on a platform announcement and returns its link (null when it is off or has none). Service role only.';

revoke execute on function public.platform_announcement_click(bigint) from public, anon, authenticated;
grant execute on function public.platform_announcement_click(bigint) to service_role;
