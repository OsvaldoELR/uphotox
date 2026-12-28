-- Pagos (docs/plan-pagos.md), phase 5c: a deposit when booking, as a second
-- step. The form always saves the client and the card first (a
-- «prereserva»): the time is held for some hours while the client pays the
-- deposit (there and then, or later from the link in their email). Paid =
-- confirmed. Not paid in time = the time is free again and the card stays,
-- to follow up. Off by default. Additive: the deployed code keeps working
-- (it never sends entry.deposit, so nothing is held).

-- ---------------------------------------------------------------------------
-- cards.hold_until: null = a firm session (every card until now)
-- ---------------------------------------------------------------------------

alter table public.cards add column hold_until timestamptz;

comment on column public.cards.hold_until is 'A booking waiting for its deposit: its time is held until then, and free afterwards. Null = a firm session.';

grant update (hold_until) on table public.cards to authenticated;

create index cards_hold_until_idx on public.cards (hold_until)
where hold_until is not null;

-- ---------------------------------------------------------------------------
-- booking_forms: the deposit step (Ajustes → Formulario de reserva)
-- ---------------------------------------------------------------------------

alter table public.booking_forms
  add column deposit_enabled boolean not null default false,
  add column deposit_hold_hours integer not null default 24
    check (deposit_hold_hours in (2, 24, 48, 72)),
  add column deposit_reminder boolean not null default true,
  add column deposit_policy text check (char_length(deposit_policy) <= 1000);

comment on column public.booking_forms.deposit_enabled is 'After booking, ask for the deposit (amount: studios/session_types.deposit_*) and hold the time meanwhile.';
comment on column public.booking_forms.deposit_policy is 'Cancellation policy the client reads next to the deposit.';

grant update (deposit_enabled, deposit_hold_hours, deposit_reminder, deposit_policy)
on table public.booking_forms to authenticated;

alter table public.payments add column reminded_at timestamptz;

comment on column public.payments.reminded_at is 'When the client was reminded of an unpaid booking deposit (once).';

-- ---------------------------------------------------------------------------
-- Whether a time is free: a studio block closes it; sessions (with their
-- buffer, none for mini sessions; day-only cards and bookings whose hold ran
-- out aside) up to the capacity. Same rules as freeSlots (lib/calendar.ts).
-- The caller holds the studio's lock.
-- ---------------------------------------------------------------------------

create function public.booking_slot_free(
  target_studio bigint,
  slot_start timestamptz,
  slot_end timestamptz,
  except_card bigint default null
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select not exists (
      select 1
      from public.calendar_events e
      where e.studio_id = target_studio
        and e.kind = 'block'
        and e.member_id is null
        and e.starts_at < slot_end
        and e.ends_at > slot_start
    )
    and (
      select count(*)
      from public.cards c
      join public.studios s on s.id = c.studio_id
      left join public.session_types t
        on t.id = c.session_type_id and t.studio_id = c.studio_id
      where c.studio_id = target_studio
        and (except_card is null or c.id <> except_card)
        and c.session_at is not null
        and (c.hold_until is null or c.hold_until > now())
        and (c.session_at at time zone s.timezone)::time <> time '00:00'
        and c.session_at < slot_end
        and c.session_at + make_interval(
          mins => coalesce(t.duration_minutes, s.calendar_session_minutes)
            + case when t.booking_dates is null then s.calendar_buffer_minutes else 0 end
        ) > slot_start
    ) < (select s.calendar_capacity from public.studios s where s.id = target_studio);
$$;

revoke execute on function public.booking_slot_free(bigint, timestamptz, timestamptz, bigint) from public, anon, authenticated;
grant execute on function public.booking_slot_free(bigint, timestamptz, timestamptz, bigint) to service_role;

-- ---------------------------------------------------------------------------
-- hold_booking: keeps a waiting booking's time for some more minutes (the
-- client opens the payment, or the studio gives more time), or moves it to
-- another time. False when that time is taken or past.
-- ---------------------------------------------------------------------------

create function public.hold_booking(
  target_card bigint,
  hold_minutes integer,
  new_start timestamptz default null,
  new_end timestamptz default null
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  card record;
  target_studio bigint;
  slot_start timestamptz;
  slot_end timestamptz;
begin
  select c.studio_id into target_studio from public.cards c where c.id = target_card;

  if target_studio is null then
    return false;
  end if;

  -- The same lock as submit_booking, before reading the card.
  perform pg_advisory_xact_lock(2026121500, target_studio::integer);

  select c.session_at, c.hold_until, t.duration_minutes, t.booking_dates,
    s.calendar_session_minutes, s.calendar_buffer_minutes
  into card
  from public.cards c
  join public.studios s on s.id = c.studio_id
  left join public.session_types t
    on t.id = c.session_type_id and t.studio_id = c.studio_id
  where c.id = target_card
  for update of c;

  -- Already firm: nothing to hold.
  if card.hold_until is null then
    return new_start is null;
  end if;

  slot_start := coalesce(new_start, card.session_at);

  if slot_start is not null then
    if slot_start <= now() then
      return false;
    end if;

    slot_end := coalesce(
      new_end,
      slot_start + make_interval(
        mins => coalesce(card.duration_minutes, card.calendar_session_minutes)
          + case when card.booking_dates is null then card.calendar_buffer_minutes else 0 end
      )
    );

    -- Its own hold still runs and the time is the same: it is theirs.
    if (new_start is not null or card.hold_until <= now())
      and not public.booking_slot_free(target_studio, slot_start, slot_end, target_card)
    then
      return false;
    end if;
  end if;

  update public.cards c
  set session_at = slot_start,
      hold_until = greatest(c.hold_until, now() + make_interval(mins => hold_minutes))
  where c.id = target_card;

  return true;
end;
$$;

comment on function public.hold_booking(bigint, integer, timestamptz, timestamptz) is 'Keeps (or moves) the time of a booking that waits for its deposit. False when the time is taken or past. Service role only.';

revoke execute on function public.hold_booking(bigint, integer, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.hold_booking(bigint, integer, timestamptz, timestamptz) to service_role;

-- ---------------------------------------------------------------------------
-- submit_booking: with entry.deposit, the card is held and its deposit
-- request is created in the same transaction.
-- ---------------------------------------------------------------------------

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
  held_until timestamptz;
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
  -- meanwhile (two clients on the same hour; booking_slot_free).
  slot_start := nullif(entry ->> 'session_at', '')::timestamptz;
  slot_end := nullif(entry ->> 'session_end', '')::timestamptz;

  if slot_start is not null then
    if slot_end is null or slot_end <= slot_start then
      raise exception 'session_end must follow session_at' using errcode = '22023';
    end if;

    perform pg_advisory_xact_lock(2026121500, form.studio_id::integer);

    if not public.booking_slot_free(form.studio_id, slot_start, slot_end) then
      raise exception 'That time is no longer free' using errcode = 'P0003';
    end if;
  end if;

  -- entry.deposit: the booking waits for it. Its time is held some hours,
  -- never past the session itself.
  if jsonb_typeof(entry -> 'deposit') = 'object' then
    held_until := least(
      now() + make_interval(hours => (entry -> 'deposit' ->> 'hold_hours')::integer),
      slot_start
    );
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
    source, external_id, session_type_id, package_id, session_at, session_pending, hold_until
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
    slot_start is not null and coalesce((entry ->> 'session_pending')::boolean, false),
    held_until
  )
  returning id into new_card;

  insert into public.card_extras (card_id, extra_id, studio_id)
  select new_card, extra.value::bigint, form.studio_id
  from jsonb_array_elements_text(coalesce(entry -> 'extra_ids', '[]'::jsonb)) as extra (value)
  on conflict do nothing;

  if held_until is not null then
    insert into public.payments (
      studio_id, card_id, client_id, kind, description, amount_cents, method, token
    )
    values (
      form.studio_id,
      new_card,
      client,
      'deposit',
      entry -> 'deposit' ->> 'description',
      (entry -> 'deposit' ->> 'amount_cents')::integer,
      'stripe',
      entry -> 'deposit' ->> 'token'
    );
  end if;

  insert into public.booking_submissions (studio_id, form_id, card_id, answers)
  values (form.studio_id, form.id, new_card, coalesce(entry -> 'answers', '[]'::jsonb));

  update public.booking_forms f
  set last_received_at = now()
  where f.id = form.id;

  return jsonb_build_object('card_id', new_card, 'board_id', form.board_id, 'duplicate', false);
end;
$$;
