-- «Crear con IA» (phase 4 of docs/plan-formularios.md): the studio pastes
-- its price list or uploads screenshots of it, and an AI model proposes the
-- catalog (session types, packages, extras) and the booking form's
-- questions. Each request is logged here: a daily cap per studio, and the
-- tokens it used (what the platform pays the AI provider).
--
-- Written only by the server (service role) after checking settings.manage;
-- the studio's settings managers can read their own runs.

create table public.catalog_ai_runs (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  model text not null check (char_length(model) <= 80),
  images integer not null default 0 check (images between 0 and 10),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  succeeded boolean not null,
  created_at timestamptz not null default now()
);

comment on table public.catalog_ai_runs is 'Each «Crear con IA» request of a studio (Ajustes → Catálogo): daily cap and tokens used.';

create index catalog_ai_runs_studio_created_idx on public.catalog_ai_runs (studio_id, created_at);

alter table public.catalog_ai_runs enable row level security;

revoke all on table public.catalog_ai_runs from anon, authenticated;
grant select on table public.catalog_ai_runs to authenticated;
grant select, insert, update, delete on table public.catalog_ai_runs to service_role;

create policy "Settings managers can view their AI runs"
on public.catalog_ai_runs for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);
