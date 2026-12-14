-- Agenda (step 3 of docs/plan-lanzamiento.md): module «calendar».
-- Sessions are the cards with session_at; this adds blocks (closed days, a
-- person busy) and events without a card (a meeting, a delivery), the
-- studio's weekly hours and booking rules (free slots, used now by «Buscar
-- hueco» and later by the booking form), a duration per session type and a
-- private iCal link per member for Google Calendar, Apple or Outlook.

-- ---------------------------------------------------------------------------
-- studios.modules: calendar, on for every studio
-- ---------------------------------------------------------------------------

alter table public.studios drop constraint studios_modules_check;
alter table public.studios add constraint studios_modules_check
check (
  modules <@ array['galleries', 'editor', 'campaigns', 'crm', 'catalog', 'booking', 'calendar']::text[]
);
alter table public.studios alter column modules
set default array['galleries', 'campaigns', 'crm', 'catalog', 'booking', 'calendar']::text[];

update public.studios
set modules = modules || array['calendar']
where not ('calendar' = any (modules));

comment on column public.studios.modules is 'Modules the platform left on for this studio (galleries, editor, campaigns, crm, catalog, booking, calendar). Set by the platform panel only.';

-- ---------------------------------------------------------------------------
-- Permissions: calendar.view (see the agenda), calendar.manage (blocks,
-- events and the studio hours). Members who see the boards get the view.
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
    'editor.access',
    'team.manage',
    'settings.manage'
  ]::text[]
);

update public.studio_members
set permissions = permissions || array['calendar.view']
where 'boards.view' = any (permissions)
  and not ('calendar.view' = any (permissions));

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
-- Studio hours and booking rules
-- ---------------------------------------------------------------------------

alter table public.studios
  add column calendar_hours jsonb not null default
    '[[], [{"from": "09:00", "to": "18:00"}], [{"from": "09:00", "to": "18:00"}], [{"from": "09:00", "to": "18:00"}], [{"from": "09:00", "to": "18:00"}], [{"from": "09:00", "to": "18:00"}], [{"from": "10:00", "to": "15:00"}]]'::jsonb
    check (jsonb_typeof(calendar_hours) = 'array' and jsonb_array_length(calendar_hours) = 7),
  add column calendar_session_minutes integer not null default 60
    check (calendar_session_minutes between 15 and 600),
  add column calendar_buffer_minutes integer not null default 15
    check (calendar_buffer_minutes between 0 and 240),
  add column calendar_capacity integer not null default 1
    check (calendar_capacity between 1 and 10),
  add column calendar_min_notice_hours integer not null default 24
    check (calendar_min_notice_hours between 0 and 720),
  add column calendar_max_days integer not null default 90
    check (calendar_max_days between 1 and 365);

comment on column public.studios.calendar_hours is 'Opening hours per weekday, Sunday first: 7 arrays of {"from": "HH:MM", "to": "HH:MM"} in the studio zone. An empty array = closed.';
comment on column public.studios.calendar_session_minutes is 'Length of a session when its type has none (minutes).';
comment on column public.studios.calendar_buffer_minutes is 'Free time kept after each session (minutes).';
comment on column public.studios.calendar_capacity is 'Sessions that can happen at the same time (rooms, teams).';
comment on column public.studios.calendar_min_notice_hours is 'Free slots start this many hours from now.';
comment on column public.studios.calendar_max_days is 'Free slots are offered up to this many days ahead.';

grant update (
  calendar_hours, calendar_session_minutes, calendar_buffer_minutes,
  calendar_capacity, calendar_min_notice_hours, calendar_max_days
) on table public.studios to authenticated;

alter table public.session_types
  add column duration_minutes integer check (duration_minutes between 15 and 600);

comment on column public.session_types.duration_minutes is 'How long this kind of session takes (minutes). Null = the studio default (studios.calendar_session_minutes).';

grant insert (duration_minutes) on table public.session_types to authenticated;
grant update (duration_minutes) on table public.session_types to authenticated;

-- ---------------------------------------------------------------------------
-- calendar_events: blocks and events that are not sessions
-- ---------------------------------------------------------------------------

create table public.calendar_events (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  kind text not null check (kind in ('block', 'event')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  all_day boolean not null default false,
  member_id uuid,
  notes text check (char_length(notes) <= 1000),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, studio_id),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '366 days'),
  foreign key (member_id, studio_id) references public.studio_members (user_id, studio_id) on delete cascade
);

comment on table public.calendar_events is 'Agenda entries that are not sessions: blocks (closed, busy) and events (a meeting, a delivery). Sessions are the cards with session_at.';
comment on column public.calendar_events.kind is 'block = time nobody can book (whole studio, or one person when member_id is set); event = something on the agenda that is not a session.';
comment on column public.calendar_events.all_day is 'Whole days: starts_at is 00:00 of the first day and ends_at 00:00 of the day after the last one, in the studio zone.';
comment on column public.calendar_events.member_id is 'The person it belongs to; null = the whole studio.';

create index calendar_events_studio_starts_idx on public.calendar_events (studio_id, starts_at);
create index calendar_events_member_idx on public.calendar_events (member_id, studio_id);

alter table public.calendar_events enable row level security;

revoke all on table public.calendar_events from anon, authenticated;
grant select, delete on table public.calendar_events to authenticated;
grant insert (studio_id, kind, title, starts_at, ends_at, all_day, member_id, notes)
on table public.calendar_events to authenticated;
grant update (kind, title, starts_at, ends_at, all_day, member_id, notes)
on table public.calendar_events to authenticated;

create policy "Members can view the agenda"
on public.calendar_events for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('calendar.view'))
);

-- calendar.manage writes anything; anyone who sees the agenda writes their
-- own entries (a photographer marking herself busy).
create policy "Agenda managers and owners of an entry can add it"
on public.calendar_events for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (
    (select private.has_permission('calendar.manage'))
    or (member_id = (select auth.uid()) and (select private.has_permission('calendar.view')))
  )
);

create policy "Agenda managers and owners of an entry can change it"
on public.calendar_events for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    (select private.has_permission('calendar.manage'))
    or (member_id = (select auth.uid()) and (select private.has_permission('calendar.view')))
  )
)
with check (
  studio_id = (select private.current_studio_id())
  and (
    (select private.has_permission('calendar.manage'))
    or (member_id = (select auth.uid()) and (select private.has_permission('calendar.view')))
  )
);

create policy "Agenda managers and owners of an entry can remove it"
on public.calendar_events for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    (select private.has_permission('calendar.manage'))
    or (member_id = (select auth.uid()) and (select private.has_permission('calendar.view')))
  )
);

create trigger calendar_events_set_updated_at
before update on public.calendar_events
for each row execute function private.set_updated_at();

create trigger calendar_events_require_module before insert or update on public.calendar_events
for each row execute function private.require_module('calendar');

-- ---------------------------------------------------------------------------
-- calendar_feeds: each member's private iCal link
-- ---------------------------------------------------------------------------

create table public.calendar_feeds (
  user_id uuid primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  scope text not null default 'mine' check (scope in ('mine', 'all')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, studio_id) references public.studio_members (user_id, studio_id) on delete cascade
);

comment on table public.calendar_feeds is 'Private iCal link of a member (GET /api/agenda/<token>.ics, read with the service role). Only its owner sees the token; changing it cuts the old link.';
comment on column public.calendar_feeds.scope is 'mine = sessions assigned to the member, their blocks and the studio''s; all = every session the member can see.';

create index calendar_feeds_studio_idx on public.calendar_feeds (user_id, studio_id);

alter table public.calendar_feeds enable row level security;

revoke all on table public.calendar_feeds from anon, authenticated;
grant select, delete on table public.calendar_feeds to authenticated;
grant insert (user_id, studio_id, scope) on table public.calendar_feeds to authenticated;
grant update (token, scope) on table public.calendar_feeds to authenticated;

create policy "Members see their own calendar link"
on public.calendar_feeds for select
to authenticated
using (
  user_id = (select auth.uid())
  and studio_id = (select private.current_studio_id())
);

create policy "Members create their own calendar link"
on public.calendar_feeds for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and studio_id = (select private.current_studio_id())
  and (select private.has_permission('calendar.view'))
);

create policy "Members change their own calendar link"
on public.calendar_feeds for update
to authenticated
using (
  user_id = (select auth.uid())
  and studio_id = (select private.current_studio_id())
)
with check (
  user_id = (select auth.uid())
  and studio_id = (select private.current_studio_id())
  and (select private.has_permission('calendar.view'))
);

create policy "Members remove their own calendar link"
on public.calendar_feeds for delete
to authenticated
using (
  user_id = (select auth.uid())
  and studio_id = (select private.current_studio_id())
);

create trigger calendar_feeds_set_updated_at
before update on public.calendar_feeds
for each row execute function private.set_updated_at();

create trigger calendar_feeds_require_module before insert or update on public.calendar_feeds
for each row execute function private.require_module('calendar');

-- Cards are read by session date on the agenda.
create index if not exists cards_studio_session_at_idx on public.cards (studio_id, session_at)
where session_at is not null;
