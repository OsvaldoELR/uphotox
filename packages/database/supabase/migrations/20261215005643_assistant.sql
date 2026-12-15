-- «Ayuda»: the AI help assistant, phase 1 (docs/plan-asistente.md). It only
-- explains the app (the user manual in apps/app/content/manual) with the
-- studio's set-up as context; it reads no client data and changes nothing.
--
-- - Module «assistant», on for every studio (the platform can switch it off).
-- - studios.assistant_monthly_limit: questions per UTC month, set by the
--   platform (default 100).
-- - assistant_runs: one row per question, written only by the server with
--   the service role (monthly cap, per-minute cap, tokens and cost).
-- - Platform panel: usage per month and setting the cap, logged.

-- ---------------------------------------------------------------------------
-- studios.modules: assistant, on for every studio
-- ---------------------------------------------------------------------------

alter table public.studios drop constraint studios_modules_check;
alter table public.studios add constraint studios_modules_check
check (
  modules <@ array['galleries', 'editor', 'campaigns', 'crm', 'catalog', 'booking', 'calendar', 'assistant']::text[]
);
alter table public.studios alter column modules
set default array['galleries', 'campaigns', 'crm', 'catalog', 'booking', 'calendar', 'assistant']::text[];

update public.studios
set modules = modules || array['assistant']
where not ('assistant' = any (modules));

comment on column public.studios.modules is 'Modules the platform left on for this studio (galleries, editor, campaigns, crm, catalog, booking, calendar, assistant). Set by the platform panel only.';

-- ---------------------------------------------------------------------------
-- studios.assistant_monthly_limit: set by the platform only (members can
-- read it with the rest of the studio; there is no update grant on it)
-- ---------------------------------------------------------------------------

alter table public.studios
  add column assistant_monthly_limit integer not null default 100
    check (assistant_monthly_limit between 0 and 100000);

comment on column public.studios.assistant_monthly_limit is 'Questions to the help assistant per UTC month. Set by the platform panel only.';

-- ---------------------------------------------------------------------------
-- assistant_runs
-- ---------------------------------------------------------------------------

create table public.assistant_runs (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  model text not null check (char_length(model) <= 80),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  -- The part of the input read from Gemini's cache (cheaper).
  cached_tokens integer not null default 0 check (cached_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cost numeric(12, 6) not null default 0 check (cost >= 0),
  succeeded boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.assistant_runs is 'Each question to the help assistant («Ayuda»): monthly and per-minute caps, tokens and cost. Service role only.';

create index assistant_runs_studio_created_idx on public.assistant_runs (studio_id, created_at);
create index assistant_runs_user_created_idx on public.assistant_runs (user_id, created_at);

alter table public.assistant_runs enable row level security;

-- No policies: written and read by the server with the service role.
revoke all on table public.assistant_runs from anon, authenticated;
grant select, insert, update, delete on table public.assistant_runs to service_role;

-- ---------------------------------------------------------------------------
-- Platform panel
-- ---------------------------------------------------------------------------

create or replace function public.platform_assistant_usage(target_studio bigint, since timestamptz)
returns table (month timestamptz, questions bigint, failed bigint, input_tokens bigint, cached_tokens bigint, output_tokens bigint, cost numeric)
language sql
stable
set search_path = ''
as $$
  select
    date_trunc('month', r.created_at, 'UTC'),
    count(*) filter (where r.succeeded),
    count(*) filter (where not r.succeeded),
    coalesce(sum(r.input_tokens), 0),
    coalesce(sum(r.cached_tokens), 0),
    coalesce(sum(r.output_tokens), 0),
    coalesce(sum(r.cost), 0)
  from public.assistant_runs r
  where r.studio_id = target_studio
    and r.created_at >= since
  group by 1
  order by 1 desc;
$$;

comment on function public.platform_assistant_usage(bigint, timestamptz) is 'Platform panel: help assistant questions, tokens and cost of one studio per UTC month. Service role only.';

revoke execute on function public.platform_assistant_usage(bigint, timestamptz) from public, anon, authenticated;
grant execute on function public.platform_assistant_usage(bigint, timestamptz) to service_role;

-- Sets the monthly cap and logs it in platform_audit in one transaction.
-- Returns {before, after}, or null when the studio does not exist.
create or replace function public.platform_set_assistant_limit(
  target_studio bigint,
  actor uuid,
  new_limit integer
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  previous_limit integer;
begin
  select s.assistant_monthly_limit
  into previous_limit
  from public.studios s
  where s.id = target_studio
  for update;

  if not found then
    return null;
  end if;

  update public.studios s
  set assistant_monthly_limit = new_limit
  where s.id = target_studio;

  if new_limit is distinct from previous_limit then
    insert into public.platform_audit (actor_id, studio_id, action, detail)
    values (
      actor,
      target_studio,
      'assistant',
      jsonb_build_object(
        'before', jsonb_build_object('assistant_monthly_limit', previous_limit),
        'after', jsonb_build_object('assistant_monthly_limit', new_limit)
      )
    );
  end if;

  return jsonb_build_object(
    'before', jsonb_build_object('assistant_monthly_limit', previous_limit),
    'after', jsonb_build_object('assistant_monthly_limit', new_limit)
  );
end;
$$;

comment on function public.platform_set_assistant_limit(bigint, uuid, integer) is 'Platform panel: sets the help assistant''s monthly cap of a studio and logs it in platform_audit. Service role only.';

revoke execute on function public.platform_set_assistant_limit(bigint, uuid, integer) from public, anon, authenticated;
grant execute on function public.platform_set_assistant_limit(bigint, uuid, integer) to service_role;
