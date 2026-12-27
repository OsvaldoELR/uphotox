-- Panel notices («Carteles»): a card Uphotox puts on the studios' Panel to
-- collect feedback: a poll («¿qué te gustaría que Uphotox hiciera?»), a free
-- idea box («¿echas de menos algo?») or a button to a screen. Written in the
-- platform panel (/admin/carteles); shown, answered and dismissed through
-- server code with the service role, so the tables are invisible to anon and
-- authenticated.

create table public.platform_notices (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('poll', 'idea', 'link')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text check (char_length(body) <= 1000),
  -- Poll: what can be ticked (2–8, up to 80 characters each).
  options text[] not null default '{}'::text[]
    check (cardinality(options) <= 8),
  -- Poll: more than one answer; and a field «Otra» to write one.
  multiple boolean not null default true,
  allow_other boolean not null default true,
  -- Link: one of the app's screens (lib/assistant.ts APP_LINKS).
  button_label text check (char_length(btrim(button_label)) between 1 and 40),
  button_path text check (button_path ~ '^/[a-z0-9/_-]*$' and char_length(button_path) <= 100),
  -- Who: all studios, those trying Uphotox or those paying; owners only or
  -- the whole team; only these studios (null = every one).
  audience text not null default 'all' check (audience in ('all', 'trialing', 'paying')),
  owners_only boolean not null default false,
  studio_ids bigint[] check (studio_ids is null or cardinality(studio_ids) > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  -- «Ahora no» hides it this many days (0 = for good); an idea box comes
  -- back that long after being answered too (a poll answered never does).
  repeat_days smallint not null default 14 check (repeat_days between 0 and 365),
  enabled boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at),
  check (kind <> 'poll' or cardinality(options) >= 2),
  check (kind <> 'link' or (button_label is not null and button_path is not null))
);

comment on table public.platform_notices is 'Cards Uphotox shows on the studios'' Panel to collect feedback (poll, idea box) or point to a screen. Service role only.';

create index platform_notices_created_by_idx on public.platform_notices (created_by);

create trigger platform_notices_set_updated_at
before update on public.platform_notices
for each row execute function private.set_updated_at();

alter table public.platform_notices enable row level security;
revoke all on table public.platform_notices from anon, authenticated;
grant select, insert, update, delete on table public.platform_notices to service_role;

-- One answer per person and notice (answering again replaces it).
create table public.platform_notice_answers (
  id bigint generated always as identity primary key,
  notice_id bigint not null references public.platform_notices (id) on delete cascade,
  studio_id bigint not null references public.studios (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  choices text[] not null default '{}'::text[] check (cardinality(choices) <= 8),
  text text check (char_length(text) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (notice_id, user_id)
);

comment on table public.platform_notice_answers is 'What each member answered to a Panel notice. Service role only.';

create index platform_notice_answers_studio_id_idx on public.platform_notice_answers (studio_id);
create index platform_notice_answers_user_id_idx on public.platform_notice_answers (user_id);

create trigger platform_notice_answers_set_updated_at
before update on public.platform_notice_answers
for each row execute function private.set_updated_at();

alter table public.platform_notice_answers enable row level security;
revoke all on table public.platform_notice_answers from anon, authenticated;
grant select, insert, update, delete on table public.platform_notice_answers to service_role;

-- «Ahora no»: when each person last hid it.
create table public.platform_notice_dismissals (
  notice_id bigint not null references public.platform_notices (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  dismissed_at timestamptz not null default now(),
  primary key (notice_id, user_id)
);

comment on table public.platform_notice_dismissals is 'When each member hid a Panel notice («Ahora no»). Service role only.';

create index platform_notice_dismissals_user_id_idx on public.platform_notice_dismissals (user_id);

alter table public.platform_notice_dismissals enable row level security;
revoke all on table public.platform_notice_dismissals from anon, authenticated;
grant select, insert, update, delete on table public.platform_notice_dismissals to service_role;

-- ---------------------------------------------------------------------------
-- The first two: a poll about what to build next and an idea box. Shown to
-- everyone, newest first, so the poll goes first; editable in the panel.
-- ---------------------------------------------------------------------------

insert into public.platform_notices (kind, title, body, options, multiple, allow_other, repeat_days) values
('idea',
 '¿Echas de menos algo en Uphotox?',
 'Si hay algo que te haría la vida más fácil en el estudio, o algo que harías distinto, escríbelo aquí. Lo leemos todo y muchas mejoras salen de lo que nos cuentan los estudios.',
 '{}', false, false, 21),
('poll',
 '¿Qué te gustaría que Uphotox hiciera por ti?',
 'Marca lo que más te ayudaría (puedes marcar varias). Con lo que elijan los estudios decidimos qué construimos primero.',
 array[
   'Cobrar depósitos y pagos de tus clientes',
   'Mensajes automáticos por WhatsApp',
   'Contratos con firma digital',
   'Galería de entrega de las fotos editadas',
   'Agenda conectada con Google Calendar (en los dos sentidos)',
   'Limpiar fondos y editar fotos con IA'
 ],
 true, true, 14);
