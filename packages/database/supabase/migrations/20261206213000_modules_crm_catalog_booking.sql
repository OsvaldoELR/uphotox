-- Modules the platform can switch per studio (docs/plan-crm.md, 6 dic 2026):
-- besides galleries, editor and campaigns, now crm (client record: tags,
-- important dates, timeline), catalog (Ofertas) and booking (booking form).
-- Follow-up tasks join the campaigns module («Marketing»: automations,
-- broadcasts and tasks); an automation can now create a task as well as (or
-- instead of) sending an email. Booking questions can fill the client's
-- important dates (child's name, birth date, due date).

-- ---------------------------------------------------------------------------
-- studios.modules: three new modules, on for every studio that exists
-- ---------------------------------------------------------------------------

alter table public.studios drop constraint studios_modules_check;
alter table public.studios add constraint studios_modules_check
check (
  modules <@ array['galleries', 'editor', 'campaigns', 'crm', 'catalog', 'booking']::text[]
);
alter table public.studios alter column modules
set default array['galleries', 'editor', 'campaigns', 'crm', 'catalog', 'booking']::text[];

update public.studios
set modules = modules || array(
  select m
  from unnest(array['crm', 'catalog', 'booking']) as m
  where not (m = any (modules))
);

comment on column public.studios.modules is 'Modules the platform left on for this studio (galleries, editor, campaigns, crm, catalog, booking). Set by the platform panel only.';

-- ---------------------------------------------------------------------------
-- has_permission: tasks.manage belongs to the campaigns module («Marketing»)
-- ---------------------------------------------------------------------------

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
        case split_part(permission, '.', 1)
          when 'galleries' then 'galleries' = any (s.modules)
          when 'editor' then 'editor' = any (s.modules)
          when 'campaigns' then 'campaigns' = any (s.modules)
          when 'tasks' then 'campaigns' = any (s.modules)
          else true
        end
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- Writes of a module's tables need the module on. Members write through RLS
-- (authenticated); the server's service role and cascades from other tables
-- are not stopped. Reads stay open: the data is the studio's own and comes
-- back when the module is turned on again.
-- ---------------------------------------------------------------------------

create function private.require_module()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 or coalesce((select auth.role()), '') <> 'authenticated' then
    return new;
  end if;

  if not exists (
    select 1
    from public.studios s
    where s.id = new.studio_id
      and tg_argv[0] = any (s.modules)
  ) then
    raise exception 'module % is off for this studio', tg_argv[0]
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke execute on function private.require_module() from public, anon, authenticated;

create trigger client_tags_require_module before insert on public.client_tags
for each row execute function private.require_module('crm');
create trigger client_people_require_module before insert or update on public.client_people
for each row execute function private.require_module('crm');
create trigger client_activities_require_module before insert or update on public.client_activities
for each row execute function private.require_module('crm');

create trigger tasks_require_module before insert or update on public.tasks
for each row execute function private.require_module('campaigns');

create trigger session_types_require_module before insert or update on public.session_types
for each row execute function private.require_module('catalog');
create trigger packages_require_module before insert or update on public.packages
for each row execute function private.require_module('catalog');
create trigger package_products_require_module before insert or update on public.package_products
for each row execute function private.require_module('catalog');
create trigger extras_require_module before insert or update on public.extras
for each row execute function private.require_module('catalog');
create trigger card_extras_require_module before insert on public.card_extras
for each row execute function private.require_module('catalog');

create trigger booking_forms_require_module before insert or update on public.booking_forms
for each row execute function private.require_module('booking');
create trigger booking_questions_require_module before insert or update on public.booking_questions
for each row execute function private.require_module('booking');

-- ---------------------------------------------------------------------------
-- booking_questions.fills: the answer goes to the client's important dates
-- ---------------------------------------------------------------------------

alter table public.booking_questions
  add column fills text check (fills in ('person_name', 'birth_date', 'due_date'));

alter table public.booking_questions add constraint booking_questions_fills_kind_check
check (
  fills is null
  or (fills = 'person_name' and kind = 'text')
  or (fills in ('birth_date', 'due_date') and kind = 'date')
);

comment on column public.booking_questions.fills is 'Where the answer goes in the client record (client_people): person_name (text), birth_date or due_date (date). Null = only on the card.';

grant insert (fills) on table public.booking_questions to authenticated;
grant update (fills) on table public.booking_questions to authenticated;

-- ---------------------------------------------------------------------------
-- email_campaigns: an automation sends an email, creates a task, or both
-- ---------------------------------------------------------------------------

alter table public.email_campaigns
  add column send_email boolean not null default true,
  add column task_title text check (char_length(btrim(task_title)) between 1 and 200),
  add column task_assignee uuid;

alter table public.email_campaigns
  alter column subject drop not null,
  alter column body drop not null;

alter table public.email_campaigns add constraint email_campaigns_task_assignee_fkey
foreign key (task_assignee, studio_id) references public.studio_members (user_id, studio_id)
on delete set null (task_assignee);

create index email_campaigns_task_assignee_idx on public.email_campaigns (task_assignee, studio_id);

alter table public.email_campaigns add constraint email_campaigns_action_check
check (
  (send_email or task_title is not null)
  and (not send_email or (subject is not null and body is not null))
  and (kind = 'automation' or (send_email and task_title is null))
);

comment on column public.email_campaigns.send_email is 'Automation: sends its email (subject, body…). False = it only creates tasks.';
comment on column public.email_campaigns.task_title is 'Automation: also creates a follow-up task with this title (merge fields allowed) for each client it picks. Null = no task.';
comment on column public.email_campaigns.task_assignee is 'Who gets the tasks; null = the studio owner.';

grant insert (send_email, task_title, task_assignee) on table public.email_campaigns to authenticated;
grant update (send_email, task_title, task_assignee) on table public.email_campaigns to authenticated;

-- ---------------------------------------------------------------------------
-- tasks made by an automation: once per client and occurrence
-- ---------------------------------------------------------------------------

alter table public.tasks
  add column campaign_id bigint,
  add column occurrence text check (char_length(occurrence) <= 200);

alter table public.tasks add constraint tasks_campaign_id_fkey
foreign key (campaign_id, studio_id) references public.email_campaigns (id, studio_id)
on delete set null (campaign_id);

alter table public.tasks add constraint tasks_campaign_occurrence_key
unique (campaign_id, client_id, occurrence);

create index tasks_campaign_id_idx on public.tasks (campaign_id, studio_id);

comment on column public.tasks.campaign_id is 'The automation that created this task (written by the server). Null = created by a member.';
comment on column public.tasks.occurrence is 'Which occurrence of the automation made it (same keys as email_campaign_sends).';
