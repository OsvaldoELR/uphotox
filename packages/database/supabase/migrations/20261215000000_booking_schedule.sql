-- Step 4 of docs/plan-lanzamiento.md: date and time in the booking form.
-- A form can let the client pick a free time (direct booking) or propose
-- one the studio confirms (request); the card carries the date, pending
-- while unconfirmed. Session types can be mini sessions: bookable only on
-- given days and hours, back to back. submit_booking holds the time with a
-- lock so two clients cannot take the same hour.

alter table public.booking_forms
  add column schedule_mode text not null default 'off'
    check (schedule_mode in ('off', 'direct', 'request'));

comment on column public.booking_forms.schedule_mode is 'off = no date in the form; direct = the client books a free time; request = the client proposes a free time and the studio confirms it (cards.session_pending).';

grant insert (schedule_mode) on table public.booking_forms to authenticated;
grant update (schedule_mode) on table public.booking_forms to authenticated;

alter table public.cards
  add column session_pending boolean not null default false;

comment on column public.cards.session_pending is 'session_at was proposed by the client in the booking form (request mode) and the studio has not confirmed it yet.';

grant update (session_pending) on table public.cards to authenticated;

alter table public.session_types
  add column booking_dates jsonb
    check (
      booking_dates is null
      or (jsonb_typeof(booking_dates) = 'array' and jsonb_array_length(booking_dates) between 1 and 60)
    );

comment on column public.session_types.booking_dates is 'Mini sessions: the only days and hours this type is offered, [{"day": "YYYY-MM-DD", "from": "HH:MM", "to": "HH:MM"}] in the studio zone, back to back (no buffer). Null = the studio hours.';

grant insert (booking_dates) on table public.session_types to authenticated;
grant update (booking_dates) on table public.session_types to authenticated;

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
  slot_start timestamptz;
  slot_end timestamptz;
  taken integer;
  capacity integer;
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

  -- A date picked in the form: hold it, then check nothing took it
  -- meanwhile (two clients on the same hour). Same rules as freeSlots in
  -- lib/calendar.ts: a studio block closes it; sessions (with their buffer,
  -- none for mini sessions; day-only cards aside) up to the capacity.
  slot_start := nullif(entry ->> 'session_at', '')::timestamptz;
  slot_end := nullif(entry ->> 'session_end', '')::timestamptz;

  if slot_start is not null then
    if slot_end is null or slot_end <= slot_start then
      raise exception 'session_end must follow session_at' using errcode = '22023';
    end if;

    perform pg_advisory_xact_lock(2026121500, form.studio_id::integer);

    if exists (
      select 1
      from public.calendar_events e
      where e.studio_id = form.studio_id
        and e.kind = 'block'
        and e.member_id is null
        and e.starts_at < slot_end
        and e.ends_at > slot_start
    ) then
      raise exception 'That time is no longer free' using errcode = 'P0003';
    end if;

    select count(*) into taken
    from public.cards c
    join public.studios s on s.id = c.studio_id
    left join public.session_types t
      on t.id = c.session_type_id and t.studio_id = c.studio_id
    where c.studio_id = form.studio_id
      and c.session_at is not null
      and (c.session_at at time zone s.timezone)::time <> time '00:00'
      and c.session_at < slot_end
      and c.session_at + make_interval(
        mins => coalesce(t.duration_minutes, s.calendar_session_minutes)
          + case when t.booking_dates is null then s.calendar_buffer_minutes else 0 end
      ) > slot_start;

    select s.calendar_capacity into capacity
    from public.studios s
    where s.id = form.studio_id;

    if taken >= capacity then
      raise exception 'That time is no longer free' using errcode = 'P0003';
    end if;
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
    source, external_id, session_type_id, package_id, session_at, session_pending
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
    (entry ->> 'package_id')::bigint,
    slot_start,
    slot_start is not null and coalesce((entry ->> 'session_pending')::boolean, false)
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
