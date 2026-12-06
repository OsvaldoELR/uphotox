-- CRM: email campaigns (docs/plan-crm.md). The studio turns its email
-- channel on (Ajustes → Canales, with the postal address CAN-SPAM asks
-- for), then sends one-off campaigns to a filtered list or leaves automatic
-- ones running (baby milestones and birthdays, due dates, days after a
-- stage). Sending is done by the server with the service role: members only
-- write the campaigns.

-- ---------------------------------------------------------------------------
-- Module «campaigns» (the platform can switch it off) and its permission
-- ---------------------------------------------------------------------------

alter table public.studios drop constraint studios_modules_check;
alter table public.studios add constraint studios_modules_check
check (modules <@ array['galleries', 'editor', 'campaigns']::text[]);
alter table public.studios alter column modules set default array['galleries', 'editor', 'campaigns']::text[];
update public.studios
set modules = array_append(modules, 'campaigns')
where not ('campaigns' = any (modules));

comment on column public.studios.modules is 'Modules the platform left on for this studio (galleries, editor, campaigns). Set by the platform panel only.';

alter table public.studio_members drop constraint studio_members_permissions_check;
alter table public.studio_members add constraint studio_members_permissions_check
check (
  permissions <@ array[
    'boards.view', 'boards.manage',
    'cards.create', 'cards.edit', 'cards.move', 'cards.delete',
    'clients.view', 'clients.manage',
    'tasks.manage',
    'campaigns.manage',
    'galleries.view', 'galleries.manage',
    'editor.access',
    'team.manage',
    'settings.manage'
  ]::text[]
);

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
      and (m.role = 'owner' or permission = any (m.permissions))
      and (
        split_part(permission, '.', 1) not in ('galleries', 'editor', 'campaigns')
        or split_part(permission, '.', 1) = any (s.modules)
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- studios: the email channel
-- ---------------------------------------------------------------------------

alter table public.studios
  add column email_campaigns_enabled boolean not null default false,
  add column postal_address text check (char_length(postal_address) <= 300);

comment on column public.studios.email_campaigns_enabled is 'Email channel on (Ajustes → Canales): campaigns and automatic emails are sent. Needs postal_address.';
comment on column public.studios.postal_address is 'Postal address printed at the foot of every campaign email (CAN-SPAM).';

alter table public.studios add constraint studios_email_campaigns_address_check
check (not email_campaigns_enabled or char_length(btrim(coalesce(postal_address, ''))) > 0);

grant update (email_campaigns_enabled, postal_address) on table public.studios to authenticated;

-- ---------------------------------------------------------------------------
-- clients: opt-out and the secret of their unsubscribe link
-- ---------------------------------------------------------------------------

alter table public.clients
  add column unsubscribed_at timestamptz,
  add column email_token uuid not null default gen_random_uuid();

create unique index clients_email_token_idx on public.clients (email_token);

comment on column public.clients.unsubscribed_at is 'The client asked not to get campaigns (link at the foot of every campaign). Service emails (stages, gallery) still go. Set only by the server.';
comment on column public.clients.email_token is 'Secret part of the client''s unsubscribe link.';

-- ---------------------------------------------------------------------------
-- client_people: «expected» = a baby on the way; birth_date is the due date
-- ---------------------------------------------------------------------------

alter table public.client_people drop constraint client_people_relation_check;
alter table public.client_people add constraint client_people_relation_check
check (relation in ('child', 'expected', 'partner', 'other'));

comment on column public.client_people.birth_date is 'Birth date, or the due date when relation = expected.';

-- ---------------------------------------------------------------------------
-- email_campaigns
-- ---------------------------------------------------------------------------

create table public.email_campaigns (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  -- broadcast: sent once to a filtered list. automation: sent every day to
  -- whoever its trigger picks (lib/campaigns.ts).
  kind text not null check (kind in ('broadcast', 'automation')),
  name text not null check (char_length(name) between 1 and 120),
  subject text not null check (char_length(subject) between 1 and 200),
  heading text check (char_length(heading) <= 120),
  body text not null check (char_length(body) between 1 and 5000),
  button_label text check (char_length(button_label) <= 40),
  button_url text check (char_length(button_url) <= 500 and button_url ~ '^https?://'),
  -- broadcast filters: {stageIds, tags, statuses, sessionTypeIds, family}
  audience jsonb not null default '{}'::jsonb,
  -- automation trigger: {type: milestone | due | stage, ...}
  trigger jsonb,
  enabled boolean not null default false,
  -- broadcast only; written by the server.
  status text not null default 'draft' check (status in ('draft', 'sending', 'sent')),
  sent_at timestamptz,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, studio_id),
  check (kind = 'broadcast' or trigger is not null)
);

comment on table public.email_campaigns is 'Email campaigns of a studio: one-off (broadcast) or automatic (automation). Sent by the server (lib/campaign-send.ts).';

create index email_campaigns_studio_id_idx on public.email_campaigns (studio_id, kind);
create index email_campaigns_created_by_idx on public.email_campaigns (created_by);
create index email_campaigns_enabled_idx on public.email_campaigns (studio_id) where enabled and kind = 'automation';

alter table public.email_campaigns enable row level security;

revoke all on table public.email_campaigns from anon, authenticated;
grant select, delete on table public.email_campaigns to authenticated;
grant insert (studio_id, kind, name, subject, heading, body, button_label, button_url, audience, trigger, enabled) on table public.email_campaigns to authenticated;
grant update (name, subject, heading, body, button_label, button_url, audience, trigger, enabled) on table public.email_campaigns to authenticated;
grant select, insert, update, delete on table public.email_campaigns to service_role;

create policy "Campaign managers can view campaigns"
on public.email_campaigns for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('campaigns.manage'))
);

create policy "Campaign managers can create campaigns"
on public.email_campaigns for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('campaigns.manage'))
);

-- A one-off campaign is frozen once it starts sending.
create policy "Campaign managers can edit campaigns"
on public.email_campaigns for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('campaigns.manage'))
  and status = 'draft'
)
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('campaigns.manage'))
);

create policy "Campaign managers can delete campaigns"
on public.email_campaigns for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('campaigns.manage'))
  and status <> 'sending'
);

create trigger email_campaigns_set_updated_at
before update on public.email_campaigns
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- email_campaign_sends: one row per email (queued, sent, failed or skipped)
-- ---------------------------------------------------------------------------

create table public.email_campaign_sends (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  campaign_id bigint not null,
  -- Null once the client is deleted: the count stays.
  client_id bigint,
  email text not null check (char_length(email) <= 320),
  -- What an automation sent it for («m:12:2027-01-10» = person 12's
  -- milestone on that day), so each one goes once. Empty for a broadcast.
  occurrence text not null default '' check (char_length(occurrence) <= 120),
  -- Merge values fixed when queued (child's name, age…).
  vars jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  error text check (char_length(error) <= 500),
  resend_id text check (char_length(resend_id) <= 100),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  foreign key (campaign_id, studio_id) references public.email_campaigns (id, studio_id) on delete cascade,
  foreign key (client_id, studio_id) references public.clients (id, studio_id) on delete set null (client_id)
);

comment on table public.email_campaign_sends is 'Each email of a campaign. Written only by the server (service role).';

create unique index email_campaign_sends_once_idx on public.email_campaign_sends (campaign_id, client_id, occurrence);
create index email_campaign_sends_campaign_fkey_idx on public.email_campaign_sends (campaign_id, studio_id);
create index email_campaign_sends_client_fkey_idx on public.email_campaign_sends (client_id, studio_id);
create index email_campaign_sends_pending_idx on public.email_campaign_sends (studio_id, id) where status = 'pending';

alter table public.email_campaign_sends enable row level security;

revoke all on table public.email_campaign_sends from anon, authenticated;
grant select on table public.email_campaign_sends to authenticated;
grant select, insert, update, delete on table public.email_campaign_sends to service_role;

-- Campaign managers see every send; whoever sees a client sees what was
-- sent to them (on the client's timeline).
create policy "Members can view sends of campaigns or of clients they see"
on public.email_campaign_sends for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    (select private.has_permission('campaigns.manage'))
    or exists (select 1 from public.clients c where c.id = email_campaign_sends.client_id)
  )
);
