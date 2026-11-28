-- Booking form (phase 2 of docs/plan-formularios.md).
--
-- Each studio gets one public booking form at /reservar/<slug>, built on its
-- catalog: the client picks a session type, then one of that type's packages
-- and its extras, answers that type's questions and the common ones, and
-- leaves name, WhatsApp and email. Sending it creates (or reuses) the client
-- and a card in the chosen stage with the session type, package and extras
-- already set, the answers in the notes, and a copy of the answers in
-- booking_submissions. Nobody is emailed but the studio.
--
-- The public page and its action have no session: they read and write with
-- the service role, scoped to the form found by its slug. Members configure
-- the form in Ajustes with settings.manage.

-- ---------------------------------------------------------------------------
-- booking_forms
-- ---------------------------------------------------------------------------

create table public.booking_forms (
  id bigint generated always as identity primary key,
  -- One form per studio for now (several forms come with the free editor).
  studio_id bigint not null unique references public.studios (id) on delete cascade,
  -- The public address: /reservar/<slug>. 3–40 lowercase letters, digits
  -- and single hyphens, not at either end.
  slug text not null unique check (
    slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' and slug !~ '--'
  ),
  enabled boolean not null default false,
  -- Where bookings land. Null stage → first stage of the board.
  board_id bigint,
  stage_id bigint,
  title text not null default 'Reserva tu sesión'
    check (char_length(btrim(title)) between 1 and 80),
  intro text check (char_length(intro) <= 1000),
  thanks text check (char_length(thanks) <= 1000),
  email_required boolean not null default true,
  last_received_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, studio_id),
  foreign key (board_id, studio_id) references public.boards (id, studio_id) on delete set null (board_id),
  foreign key (stage_id, board_id) references public.board_stages (id, board_id) on delete set null (stage_id)
);

comment on table public.booking_forms is 'The studio''s public booking form (/reservar/<slug>), built on its catalog.';
comment on column public.booking_forms.slug is 'Public address: /reservar/<slug>. Unique across studios.';
comment on column public.booking_forms.stage_id is 'Stage new bookings land in; null = the board''s first stage.';
comment on column public.booking_forms.intro is 'Text under the title on the public page.';
comment on column public.booking_forms.thanks is 'Message shown once the booking is sent.';

create index booking_forms_board_id_studio_id_idx on public.booking_forms (board_id, studio_id);
create index booking_forms_stage_id_board_id_idx on public.booking_forms (stage_id, board_id);

-- ---------------------------------------------------------------------------
-- booking_questions
-- ---------------------------------------------------------------------------

create table public.booking_questions (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  form_id bigint not null,
  -- Null = asked with every session type.
  session_type_id bigint,
  label text not null check (char_length(btrim(label)) between 1 and 200),
  help text check (char_length(help) <= 300),
  kind text not null check (
    kind in ('text', 'long_text', 'number', 'date', 'choice', 'multi', 'yes_no', 'consent')
  ),
  -- Answers to pick from (choice, multi); null for every other kind.
  options text[],
  required boolean not null default false,
  -- 'title': its answer names the card («Mateo · Smash Cake»).
  role text check (role in ('title')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (kind in ('choice', 'multi') and cardinality(options) between 1 and 20
      and char_length(array_to_string(options, '|')) <= 2000)
    or (kind not in ('choice', 'multi') and options is null)
  ),
  check (role is null or kind = 'text'),
  constraint booking_questions_form_fkey foreign key (form_id, studio_id)
    references public.booking_forms (id, studio_id) on delete cascade,
  constraint booking_questions_session_type_fkey foreign key (session_type_id, studio_id)
    references public.session_types (id, studio_id) on delete cascade
);

comment on table public.booking_questions is 'Questions of a booking form: common (session_type_id null) or of one session type.';
comment on column public.booking_questions.role is '''title'': the answer names the card. At most one per session type (and one common).';

create index booking_questions_studio_id_idx on public.booking_questions (studio_id);
create index booking_questions_form_fkey_idx on public.booking_questions (form_id, studio_id);
create index booking_questions_session_type_fkey_idx on public.booking_questions (session_type_id, studio_id)
where session_type_id is not null;
create unique index booking_questions_one_title_idx
on public.booking_questions (form_id, coalesce(session_type_id, 0))
where role = 'title';

-- ---------------------------------------------------------------------------
-- booking_submissions: the answers as sent (for later use: birthdays, AI…)
-- ---------------------------------------------------------------------------

create table public.booking_submissions (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  form_id bigint,
  card_id bigint not null,
  -- [{ question_id, label, answer }] with the label as the client read it.
  answers jsonb not null default '[]'::jsonb check (jsonb_typeof(answers) = 'array'),
  created_at timestamptz not null default now(),
  constraint booking_submissions_form_fkey foreign key (form_id, studio_id)
    references public.booking_forms (id, studio_id) on delete set null (form_id),
  constraint booking_submissions_card_fkey foreign key (card_id, studio_id)
    references public.cards (id, studio_id) on delete cascade
);

comment on table public.booking_submissions is 'Each booking form response, with the answers as the client sent them.';

create index booking_submissions_studio_id_idx on public.booking_submissions (studio_id);
create index booking_submissions_form_fkey_idx on public.booking_submissions (form_id, studio_id, created_at);
create index booking_submissions_card_fkey_idx on public.booking_submissions (card_id, studio_id);

-- ---------------------------------------------------------------------------
-- cards: new origin
-- ---------------------------------------------------------------------------

alter table public.cards drop constraint cards_source_check;
alter table public.cards add constraint cards_source_check
check (source in ('manual', 'webhook', 'import', 'form'));

-- ---------------------------------------------------------------------------
-- Grants and policies
-- ---------------------------------------------------------------------------

alter table public.booking_forms enable row level security;
alter table public.booking_questions enable row level security;
alter table public.booking_submissions enable row level security;

revoke all on table public.booking_forms, public.booking_questions, public.booking_submissions from anon, authenticated;

grant select on table public.booking_forms to authenticated;
grant insert (studio_id, slug, enabled, board_id, stage_id, title, intro, thanks, email_required)
on table public.booking_forms to authenticated;
grant update (slug, enabled, board_id, stage_id, title, intro, thanks, email_required)
on table public.booking_forms to authenticated;

grant select, delete on table public.booking_questions to authenticated;
grant insert (studio_id, form_id, session_type_id, label, help, kind, options, required, role, position)
on table public.booking_questions to authenticated;
grant update (label, help, kind, options, required, role, position)
on table public.booking_questions to authenticated;

grant select on table public.booking_submissions to authenticated;

grant select, insert, update, delete on table public.booking_forms, public.booking_questions, public.booking_submissions to service_role;

create policy "Members can view the booking form"
on public.booking_forms for select
to authenticated
using (studio_id = (select private.current_studio_id()));

create policy "Settings managers can create the booking form"
on public.booking_forms for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can update the booking form"
on public.booking_forms for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
)
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Members can view booking questions"
on public.booking_questions for select
to authenticated
using (studio_id = (select private.current_studio_id()));

create policy "Settings managers can add booking questions"
on public.booking_questions for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can update booking questions"
on public.booking_questions for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
)
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can remove booking questions"
on public.booking_questions for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

-- Visible with its card (cards RLS: boards.view and only_assigned).
create policy "Members can view booking answers"
on public.booking_submissions for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and card_id in (select c.id from public.cards c)
);

create trigger booking_forms_set_updated_at
before update on public.booking_forms
for each row execute function private.set_updated_at();

create trigger booking_questions_set_updated_at
before update on public.booking_questions
for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- submit_booking: one response, in one transaction (service role only)
-- ---------------------------------------------------------------------------

-- The app checks the response against the form and the catalog first
-- (lib/booking.ts); this writes it. entry: { submission_id, client_name,
-- email, phone, title, notes, session_type_id, package_id, extra_ids[],
-- answers[] }. Returns { card_id, board_id, duplicate }.
--
-- 1. The same submission_id twice (a double tap, a retry) creates nothing.
-- 2. Reuses a client with the same email (or else the same phone digits)
--    and fills in what it was missing, like the CSV import.
-- 3. Creates the card at the end of the stage, marked source = 'form', with
--    its session type, package and extras (the foreign keys check they are
--    the studio's and that the package is of that type).
create or replace function public.submit_booking(target_form_id bigint, entry jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  form record;
  target_stage bigint;
  ext_id text;
  existing bigint;
  row_email text;
  row_phone text;
  email_key text;
  phone_key text;
  client bigint;
  new_card bigint;
  next_position double precision;
begin
  select f.id, f.studio_id, f.enabled, f.board_id, f.stage_id, s.suspended_at
  into form
  from public.booking_forms f
  join public.studios s on s.id = f.studio_id
  where f.id = target_form_id;

  if form.id is null or not form.enabled or form.suspended_at is not null then
    raise exception 'The booking form is not open' using errcode = 'P0002';
  end if;

  if form.board_id is null then
    raise exception 'The booking form has no destination board' using errcode = 'P0002';
  end if;

  target_stage := form.stage_id;

  if target_stage is null then
    select st.id into target_stage
    from public.board_stages st
    where st.board_id = form.board_id
    order by st.position, st.id
    limit 1;
  end if;

  if target_stage is null then
    raise exception 'The destination board has no stages' using errcode = 'P0002';
  end if;

  if nullif(btrim(entry ->> 'submission_id'), '') is null then
    raise exception 'submission_id is required' using errcode = '22023';
  end if;

  ext_id := 'form:' || btrim(entry ->> 'submission_id');

  select c.id into existing
  from public.cards c
  where c.studio_id = form.studio_id and c.external_id = ext_id;

  if existing is not null then
    return jsonb_build_object('card_id', existing, 'board_id', form.board_id, 'duplicate', true);
  end if;

  row_email := nullif(btrim(entry ->> 'email'), '');
  row_phone := nullif(btrim(entry ->> 'phone'), '');
  email_key := lower(row_email);
  phone_key := nullif(regexp_replace(coalesce(row_phone, ''), '\D', '', 'g'), '');

  if char_length(phone_key) < 7 then
    phone_key := null;
  end if;

  if email_key is not null then
    select cl.id into client
    from public.clients cl
    where cl.studio_id = form.studio_id and lower(cl.email) = email_key
    order by cl.id
    limit 1;
  end if;

  if client is null and phone_key is not null then
    select cl.id into client
    from public.clients cl
    where cl.studio_id = form.studio_id
      and regexp_replace(cl.phone, '\D', '', 'g') = phone_key
    order by cl.id
    limit 1;
  end if;

  if client is null then
    insert into public.clients (studio_id, full_name, email, phone)
    values (form.studio_id, btrim(entry ->> 'client_name'), row_email, row_phone)
    returning id into client;
  else
    -- Fill in what the studio did not have yet; never overwrite.
    update public.clients cl
    set
      email = coalesce(cl.email, row_email),
      phone = coalesce(cl.phone, row_phone)
    where cl.id = client
      and (
        (cl.email is null and row_email is not null)
        or (cl.phone is null and row_phone is not null)
      );
  end if;

  select coalesce(max(c.position), 0) + 1024 into next_position
  from public.cards c
  where c.stage_id = target_stage;

  insert into public.cards (
    studio_id, board_id, stage_id, client_id, title, notes, position,
    source, external_id, session_type_id, package_id
  )
  values (
    form.studio_id,
    form.board_id,
    target_stage,
    client,
    btrim(entry ->> 'title'),
    nullif(btrim(entry ->> 'notes'), ''),
    next_position,
    'form',
    ext_id,
    (entry ->> 'session_type_id')::bigint,
    (entry ->> 'package_id')::bigint
  )
  returning id into new_card;

  insert into public.card_extras (card_id, extra_id, studio_id)
  select new_card, extra.value::bigint, form.studio_id
  from jsonb_array_elements_text(coalesce(entry -> 'extra_ids', '[]'::jsonb)) as extra (value)
  on conflict do nothing;

  insert into public.booking_submissions (studio_id, form_id, card_id, answers)
  values (form.studio_id, form.id, new_card, coalesce(entry -> 'answers', '[]'::jsonb));

  update public.booking_forms f
  set last_received_at = now()
  where f.id = form.id;

  return jsonb_build_object('card_id', new_card, 'board_id', form.board_id, 'duplicate', false);
end;
$$;

revoke execute on function public.submit_booking(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.submit_booking(bigint, jsonb) to service_role;
