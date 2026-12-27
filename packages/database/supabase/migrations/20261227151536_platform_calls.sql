-- «Acompañamiento», part two: a 15-minute set-up call with Osvaldo that a new
-- studio's owner books from /llamada (offered by the onboarding tips when a
-- studio stalls), and the short opinion form (/opinion) Uphotox asks for
-- during the trial. Read and written by the server with the service role, so
-- the tables are invisible to anon and authenticated.

-- ---------------------------------------------------------------------------
-- When calls can be booked: one row (id = true), edited in the platform panel.
-- ---------------------------------------------------------------------------

create table public.platform_call_settings (
  id boolean primary key default true check (id),
  -- Seven days, Sunday first, of {from, to} ranges (lib/calendar.ts
  -- toWeekHours), in time_zone.
  hours jsonb not null default '[[], [{"from": "10:00", "to": "17:00"}], [{"from": "10:00", "to": "17:00"}], [{"from": "10:00", "to": "17:00"}], [{"from": "10:00", "to": "17:00"}], [{"from": "10:00", "to": "17:00"}], []]'::jsonb
    check (jsonb_typeof(hours) = 'array' and jsonb_array_length(hours) = 7),
  time_zone text not null default 'America/New_York',
  minutes smallint not null default 15 check (minutes between 10 and 60),
  min_notice_hours smallint not null default 12 check (min_notice_hours between 0 and 168),
  max_days smallint not null default 14 check (max_days between 1 and 60),
  -- A fixed video room (Google Meet, Zoom); null = Osvaldo calls by WhatsApp.
  meeting_url text check (meeting_url ~ '^https://[^\s]+$' and char_length(meeting_url) <= 300),
  -- Who gets «Llamada agendada» (the first one in To, the rest in Cc).
  notify_emails text[] not null default '{}'::text[] check (cardinality(notify_emails) <= 5),
  -- Off: /llamada says calls are not available right now.
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

comment on table public.platform_call_settings is 'Hours, length and notice emails of the set-up calls new studios book with Uphotox. One row. Service role only.';

create trigger platform_call_settings_set_updated_at
before update on public.platform_call_settings
for each row execute function private.set_updated_at();

alter table public.platform_call_settings enable row level security;
revoke all on table public.platform_call_settings from anon, authenticated;
grant select, insert, update on table public.platform_call_settings to service_role;

insert into public.platform_call_settings default values;

-- ---------------------------------------------------------------------------
-- Booked calls. One booked call per start time (partial unique index), so two
-- owners can never take the same slot.
-- ---------------------------------------------------------------------------

create table public.platform_calls (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  booked_by uuid references public.profiles (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  -- Digits with country code, to call by WhatsApp.
  phone text check (phone ~ '^\d{8,15}$'),
  note text check (char_length(note) <= 1000),
  status text not null default 'booked' check (status in ('booked', 'canceled', 'done')),
  created_at timestamptz not null default now(),
  canceled_at timestamptz,
  check (ends_at > starts_at)
);

comment on table public.platform_calls is 'Set-up calls new studios book with Uphotox from /llamada. Service role only.';

create unique index platform_calls_slot_key on public.platform_calls (starts_at) where status = 'booked';
create index platform_calls_studio_id_idx on public.platform_calls (studio_id);
create index platform_calls_booked_by_idx on public.platform_calls (booked_by);

alter table public.platform_calls enable row level security;
revoke all on table public.platform_calls from anon, authenticated;
grant select, insert, update, delete on table public.platform_calls to service_role;

-- ---------------------------------------------------------------------------
-- Opinions from /opinion: a score from 1 to 5 and what to improve.
-- ---------------------------------------------------------------------------

create table public.platform_feedback (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  score smallint not null check (score between 1 and 5),
  liked text check (char_length(liked) <= 2000),
  missing text check (char_length(missing) <= 2000),
  -- Where they came from: a tip, the extended-trial email, the Panel.
  source text check (char_length(source) <= 40),
  created_at timestamptz not null default now()
);

comment on table public.platform_feedback is 'What studio owners say about Uphotox in /opinion. Service role only.';

create index platform_feedback_studio_id_idx on public.platform_feedback (studio_id);
create index platform_feedback_user_id_idx on public.platform_feedback (user_id);

alter table public.platform_feedback enable row level security;
revoke all on table public.platform_feedback from anon, authenticated;
grant select, insert, update, delete on table public.platform_feedback to service_role;

-- ---------------------------------------------------------------------------
-- New tip conditions: «stalled» (no activity for two days, or «Primeros
-- pasos» still to do, and no call booked; offered from its day on, not only
-- that day) and the call tip and the opinion tip that use it.
-- ---------------------------------------------------------------------------

alter table public.platform_tips drop constraint platform_tips_condition_check;
alter table public.platform_tips add constraint platform_tips_condition_check check (
  condition in (
    'always', 'stalled', 'no_whatsapp', 'no_logo', 'no_offers', 'no_form',
    'no_cards', 'no_gallery', 'not_paying'
  )
);

insert into public.platform_tips (day, condition, subject, heading, body, button_label, button_path) values
(2, 'stalled',
 '{nombre}, ¿lo dejamos listo juntos?',
 '15 minutos y tu estudio queda montado',
 $t$Hola {nombre}:

Sé lo confuso que puede ser empezar con un programa nuevo cuando además tienes sesiones, clientes y WhatsApp sonando todo el día. Por eso te propongo algo sencillo.

Agenda una llamada de 15 minutos conmigo y lo dejamos configurado juntos: tus ofertas, tu formulario de reserva y tu tablero, con lo que ya usas hoy. Tú me cuentas cómo trabajas y yo te lo monto mientras hablamos.

No es una llamada de ventas. Es para que no pierdas tus días de prueba peleándote con la configuración.

Elige el día y la hora que te vengan bien.

Osvaldo$t$,
 'Agendar mi llamada', '/llamada'),

(4, 'always',
 '¿Cómo vas con Uphotox, {nombre}?',
 'Tu opinión, en un minuto',
 $t$Hola {nombre}:

Llevas unos días con Uphotox y me encantaría saber cómo vas. ¿Qué te ha gustado? ¿Qué te ha costado o no se entiende?

Son dos preguntas y una nota del 1 al 5. Lo leo todo yo, y muchas de las mejoras salen de lo que nos cuentan estudios como el tuyo.

Gracias por ayudarnos a hacerlo mejor.

Osvaldo$t$,
 'Dar mi opinión', '/opinion');
