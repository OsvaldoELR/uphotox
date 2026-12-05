-- CRM, phase 1 (docs/plan-crm.md): tags on clients, each client's family
-- with birth dates, activities written on the client's timeline, and
-- follow-up tasks («Seguimientos»). Nothing here sends anything.

-- ---------------------------------------------------------------------------
-- Permissions: tasks.manage (see and organise the whole team's tasks)
-- ---------------------------------------------------------------------------

alter table public.studio_members drop constraint studio_members_permissions_check;
alter table public.studio_members add constraint studio_members_permissions_check
check (
  permissions <@ array[
    'boards.view', 'boards.manage',
    'cards.create', 'cards.edit', 'cards.move', 'cards.delete',
    'clients.view', 'clients.manage',
    'tasks.manage',
    'galleries.view', 'galleries.manage',
    'editor.access',
    'team.manage',
    'settings.manage'
  ]::text[]
);

-- ---------------------------------------------------------------------------
-- client_tags: free-text labels, as in GoHighLevel
-- ---------------------------------------------------------------------------

create table public.client_tags (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  client_id bigint not null,
  name text not null check (char_length(name) between 1 and 40 and name = btrim(name)),
  created_at timestamptz not null default now(),
  foreign key (client_id, studio_id) references public.clients (id, studio_id) on delete cascade
);

comment on table public.client_tags is 'Labels of a client (VIP, newborn 2026…). Free text; the studio''s list of tags is the distinct names.';

create unique index client_tags_client_id_name_idx on public.client_tags (client_id, lower(name));
create index client_tags_client_fkey_idx on public.client_tags (client_id, studio_id);
create index client_tags_studio_id_name_idx on public.client_tags (studio_id, lower(name));

alter table public.client_tags enable row level security;

revoke all on table public.client_tags from anon, authenticated;
grant select, delete on table public.client_tags to authenticated;
grant insert (studio_id, client_id, name) on table public.client_tags to authenticated;
grant select, insert, update, delete on table public.client_tags to service_role;

-- Visible together with the client (the clients policy applies inside).
create policy "Members can view the tags of clients they see"
on public.client_tags for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and exists (select 1 from public.clients c where c.id = client_tags.client_id)
);

create policy "Client managers can tag clients"
on public.client_tags for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('clients.manage'))
);

create policy "Client managers can untag clients"
on public.client_tags for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('clients.manage'))
);

-- ---------------------------------------------------------------------------
-- client_people: the client's family (children above all) and birth dates
-- ---------------------------------------------------------------------------

create table public.client_people (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  client_id bigint not null,
  name text not null check (char_length(name) between 1 and 80),
  relation text not null default 'child' check (relation in ('child', 'partner', 'other')),
  birth_date date check (birth_date between date '1900-01-01' and date '2100-12-31'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, studio_id) references public.clients (id, studio_id) on delete cascade
);

comment on table public.client_people is 'People of a client''s family. birth_date drives ages, birthdays and (later) milestone campaigns.';

create index client_people_client_fkey_idx on public.client_people (client_id, studio_id);
create index client_people_studio_id_idx on public.client_people (studio_id);

alter table public.client_people enable row level security;

revoke all on table public.client_people from anon, authenticated;
grant select, delete on table public.client_people to authenticated;
grant insert (studio_id, client_id, name, relation, birth_date) on table public.client_people to authenticated;
grant update (name, relation, birth_date) on table public.client_people to authenticated;
grant select, insert, update, delete on table public.client_people to service_role;

create policy "Members can view the family of clients they see"
on public.client_people for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and exists (select 1 from public.clients c where c.id = client_people.client_id)
);

create policy "Client managers can add family"
on public.client_people for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('clients.manage'))
);

create policy "Client managers can edit family"
on public.client_people for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('clients.manage'))
)
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('clients.manage'))
);

create policy "Client managers can remove family"
on public.client_people for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('clients.manage'))
);

create trigger client_people_set_updated_at
before update on public.client_people
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- client_activities: what the team writes on the client's timeline
-- ---------------------------------------------------------------------------

create table public.client_activities (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  client_id bigint not null,
  kind text not null default 'note' check (kind in ('note', 'call', 'whatsapp', 'email', 'meeting')),
  body text not null check (char_length(body) between 1 and 4000),
  occurred_at timestamptz not null default now(),
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, studio_id) references public.clients (id, studio_id) on delete cascade
);

comment on table public.client_activities is 'Notes, calls, WhatsApp chats… written by hand on a client''s timeline (the rest of the timeline comes from card_events).';

create index client_activities_client_fkey_idx on public.client_activities (client_id, studio_id, occurred_at);
create index client_activities_studio_id_idx on public.client_activities (studio_id);
create index client_activities_author_id_idx on public.client_activities (author_id);

alter table public.client_activities enable row level security;

revoke all on table public.client_activities from anon, authenticated;
grant select, delete on table public.client_activities to authenticated;
grant insert (studio_id, client_id, kind, body, occurred_at) on table public.client_activities to authenticated;
grant update (kind, body, occurred_at) on table public.client_activities to authenticated;
grant select, insert, update, delete on table public.client_activities to service_role;

create policy "Members can view the timeline of clients they see"
on public.client_activities for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and exists (select 1 from public.clients c where c.id = client_activities.client_id)
);

-- Anyone who sees the client can write on its timeline, as themselves.
create policy "Members can write on the timeline of clients they see"
on public.client_activities for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and author_id = (select auth.uid())
  and exists (select 1 from public.clients c where c.id = client_activities.client_id)
);

create policy "Authors and client managers can edit timeline entries"
on public.client_activities for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    author_id = (select auth.uid())
    or (select private.has_permission('clients.manage'))
  )
)
with check (
  studio_id = (select private.current_studio_id())
  and (
    author_id = (select auth.uid())
    or (select private.has_permission('clients.manage'))
  )
);

create policy "Authors and client managers can delete timeline entries"
on public.client_activities for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    author_id = (select auth.uid())
    or (select private.has_permission('clients.manage'))
  )
);

create trigger client_activities_set_updated_at
before update on public.client_activities
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- tasks: follow-ups («Seguimientos»)
-- ---------------------------------------------------------------------------

create table public.tasks (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  notes text check (char_length(notes) <= 2000),
  -- 00:00 in the studio's zone = only the day (same rule as cards.session_at).
  due_at timestamptz,
  client_id bigint,
  card_id bigint,
  -- Null once the member leaves the team: the task stays, unassigned.
  assigned_to uuid,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  done_at timestamptz,
  -- Written by the trigger when done_at is set.
  done_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (client_id, studio_id) references public.clients (id, studio_id) on delete cascade,
  foreign key (card_id, studio_id) references public.cards (id, studio_id) on delete cascade,
  foreign key (assigned_to, studio_id) references public.studio_members (user_id, studio_id) on delete set null (assigned_to)
);

comment on table public.tasks is 'Follow-ups: what someone has to do and when, optionally about a client or a card. Members see their own; tasks.manage sees the team''s.';

create index tasks_studio_id_open_due_idx on public.tasks (studio_id, due_at) where done_at is null;
create index tasks_assigned_to_fkey_idx on public.tasks (assigned_to, studio_id);
create index tasks_client_fkey_idx on public.tasks (client_id, studio_id);
create index tasks_card_fkey_idx on public.tasks (card_id, studio_id);
create index tasks_created_by_idx on public.tasks (created_by);
create index tasks_done_by_idx on public.tasks (done_by);

alter table public.tasks enable row level security;

revoke all on table public.tasks from anon, authenticated;
grant select, delete on table public.tasks to authenticated;
grant insert (studio_id, title, notes, due_at, client_id, card_id, assigned_to) on table public.tasks to authenticated;
grant update (title, notes, due_at, client_id, card_id, assigned_to, done_at) on table public.tasks to authenticated;
grant select, insert, update, delete on table public.tasks to service_role;

create policy "Members can view their tasks, managers the team's"
on public.tasks for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    assigned_to = (select auth.uid())
    or created_by = (select auth.uid())
    or (select private.has_permission('tasks.manage'))
  )
);

-- Anyone can hand a follow-up to a teammate; the client or card it is about
-- must be one they can see.
create policy "Members can create tasks"
on public.tasks for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (client_id is null or exists (select 1 from public.clients c where c.id = tasks.client_id))
  and (card_id is null or exists (select 1 from public.cards c where c.id = tasks.card_id))
);

create policy "Members can update their tasks, managers the team's"
on public.tasks for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    assigned_to = (select auth.uid())
    or created_by = (select auth.uid())
    or (select private.has_permission('tasks.manage'))
  )
)
with check (
  studio_id = (select private.current_studio_id())
  and (client_id is null or exists (select 1 from public.clients c where c.id = tasks.client_id))
  and (card_id is null or exists (select 1 from public.cards c where c.id = tasks.card_id))
);

create policy "Members can delete their tasks, managers the team's"
on public.tasks for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    assigned_to = (select auth.uid())
    or created_by = (select auth.uid())
    or (select private.has_permission('tasks.manage'))
  )
);

create trigger tasks_set_updated_at
before update on public.tasks
for each row execute function private.set_updated_at();

-- Who completed it: set on completion, cleared on reopening.
create function private.tasks_set_done_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.done_at is null then
    new.done_by := null;
  elsif tg_op = 'INSERT' or old.done_at is null then
    new.done_by := auth.uid();
  end if;

  return new;
end;
$$;

revoke execute on function private.tasks_set_done_by() from public, anon, authenticated;

create trigger tasks_set_done_by
before insert or update of done_at on public.tasks
for each row execute function private.tasks_set_done_by();
