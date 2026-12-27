-- Pagos (docs/plan-pagos.md), phase 5b: the studio asks for a payment from
-- the card (a /pagar/<token> link the client opens without an account and
-- pays on Stripe's page, on the studio's own account) and writes down what
-- it was paid outside Uphotox (cash, Zelle…). The card, the board and the
-- client page show what was paid and what is left. Additive only.

-- ---------------------------------------------------------------------------
-- Studio settings (Ajustes → Pagos, settings.manage, through RLS)
-- ---------------------------------------------------------------------------

-- Every label short and not blank (a check cannot hold a subquery).
create function private.valid_payment_methods(methods text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select cardinality(methods) <= 12
    and coalesce(bool_and(char_length(btrim(m)) between 1 and 40), true)
  from unnest(methods) as m;
$$;

revoke execute on function private.valid_payment_methods(text[]) from public, anon;
grant execute on function private.valid_payment_methods(text[]) to authenticated, service_role;

alter table public.studios
  -- «Apuntar un pago» on the card (cash, Zelle…). On by default.
  add column offline_payments boolean not null default true,
  add column payment_methods text[] not null
    default array['Efectivo', 'Zelle', 'Venmo', 'Cash App', 'Cheque']::text[]
    check (private.valid_payment_methods(payment_methods)),
  -- The deposit asked when booking or from the card: off, a fixed amount in
  -- dollars, or a percent of the package and its extras.
  add column deposit_mode text not null default 'off'
    check (deposit_mode in ('off', 'fixed', 'percent')),
  add column deposit_amount numeric(10, 2)
    check (deposit_amount is null or deposit_amount > 0),
  add constraint studios_deposit_check check (
    (deposit_mode = 'off' or deposit_amount is not null)
    and (deposit_mode <> 'fixed' or deposit_amount <= 99999)
    and (deposit_mode <> 'percent' or deposit_amount <= 100)
  );

comment on column public.studios.offline_payments is 'Whether the card offers «Apuntar un pago» (payments outside Uphotox).';
comment on column public.studios.payment_methods is 'The studio''s own ways of being paid outside Uphotox (Efectivo, Zelle…).';
comment on column public.studios.deposit_mode is 'off | fixed (deposit_amount dollars) | percent (deposit_amount % of package + extras). lib/payments.ts depositFor.';

grant update (offline_payments, payment_methods, deposit_mode, deposit_amount)
on table public.studios to authenticated;

-- Per session type: the studio's deposit, none, or its own.
alter table public.session_types
  add column deposit_mode text not null default 'studio'
    check (deposit_mode in ('studio', 'off', 'fixed', 'percent')),
  add column deposit_amount numeric(10, 2)
    check (deposit_amount is null or deposit_amount > 0),
  add constraint session_types_deposit_check check (
    (deposit_mode in ('studio', 'off') or deposit_amount is not null)
    and (deposit_mode <> 'fixed' or deposit_amount <= 99999)
    and (deposit_mode <> 'percent' or deposit_amount <= 100)
  );

comment on column public.session_types.deposit_mode is 'studio (the studio''s deposit) | off | fixed | percent, with deposit_amount.';

grant update (deposit_mode, deposit_amount) on table public.session_types to authenticated;

-- ---------------------------------------------------------------------------
-- payments: asked through Stripe or written down by the team
-- ---------------------------------------------------------------------------

create table public.payments (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  -- Money records stay when the card or the client goes.
  card_id bigint,
  client_id bigint,
  kind text not null default 'other'
    check (kind in ('deposit', 'balance', 'extras', 'full_gallery', 'installment', 'other')),
  -- What the client pays, as they read it («Depósito de tu sesión…»).
  description text not null check (char_length(btrim(description)) between 1 and 200),
  amount_cents integer not null check (amount_cents between 50 and 9999999),
  currency text not null default 'usd' check (currency = 'usd'),
  -- stripe: asked with a link, paid on Stripe. offline: written down by the
  -- team (method_label = how: Zelle, Efectivo…).
  method text not null check (method in ('stripe', 'offline')),
  method_label text check (char_length(btrim(method_label)) between 1 and 40),
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'canceled', 'refunded', 'partially_refunded', 'disputed')),
  -- Secret part of /pagar/<token> (Stripe requests only).
  token text unique check (char_length(token) between 32 and 64),
  -- The Checkout Session open now (one at a time; a new one only once it
  -- expired) and the PaymentIntent once paid. Server only.
  checkout_session_id text unique,
  checkout_expires_at timestamptz,
  payment_intent_id text unique,
  paid_at timestamptz,
  refunded_cents integer not null default 0 check (refunded_cents >= 0),
  emailed_at timestamptz,
  note text check (char_length(note) <= 500),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, studio_id),
  check (method = 'offline' or token is not null),
  check (method = 'stripe' or (method_label is not null and status = 'paid' and token is null)),
  check (status <> 'paid' or paid_at is not null),
  check (refunded_cents <= amount_cents),
  foreign key (card_id, studio_id) references public.cards (id, studio_id) on delete set null (card_id),
  foreign key (client_id, studio_id) references public.clients (id, studio_id) on delete set null (client_id)
);

comment on table public.payments is 'What a studio''s client pays: asked through a /pagar link (Stripe, written by the server only) or written down by the team (offline).';

create index payments_card_id_studio_id_idx on public.payments (card_id, studio_id);
create index payments_client_id_studio_id_idx on public.payments (client_id, studio_id);
create index payments_studio_id_created_at_idx on public.payments (studio_id, created_at desc);
create index payments_created_by_idx on public.payments (created_by);

alter table public.payments enable row level security;

revoke all on table public.payments from anon, authenticated;
grant select, delete on table public.payments to authenticated;
grant insert (studio_id, card_id, client_id, kind, description, amount_cents, method, method_label, status, paid_at, note)
on table public.payments to authenticated;
grant update (amount_cents, method_label, paid_at, note, description)
on table public.payments to authenticated;
grant select, insert, update, delete on table public.payments to service_role;

-- Visible with payments.view or .manage, when its card is (cards RLS applies
-- inside the subquery). Without a card (the card was deleted), only to
-- members who see every card.
create policy "Members can view payments"
on public.payments for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (
    (select private.has_permission('payments.view'))
    or (select private.has_permission('payments.manage'))
  )
  and (
    card_id in (select c.id from public.cards c)
    or (card_id is null and not (select private.only_assigned()))
  )
);

-- The team writes down only payments made outside Uphotox, on a card it
-- sees. Stripe requests are created by the server.
create policy "Payment managers can write down payments"
on public.payments for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('payments.manage'))
  and method = 'offline'
  and card_id in (select c.id from public.cards c)
);

create policy "Payment managers can fix written-down payments"
on public.payments for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('payments.manage'))
  and method = 'offline'
  and card_id in (select c.id from public.cards c)
)
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('payments.manage'))
  and method = 'offline'
);

create policy "Payment managers can remove written-down payments"
on public.payments for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('payments.manage'))
  and method = 'offline'
  and card_id in (select c.id from public.cards c)
);

create trigger payments_set_updated_at
before update on public.payments
for each row execute function private.set_updated_at();

create trigger payments_require_module before insert or update on public.payments
for each row execute function private.require_module('payments');

-- ---------------------------------------------------------------------------
-- Stripe events already applied (Connect webhook idempotency). Service role.
-- ---------------------------------------------------------------------------

create table public.stripe_events (
  id text primary key check (id ~ '^evt_[A-Za-z0-9_]{8,128}$'),
  type text not null,
  account text,
  received_at timestamptz not null default now()
);

comment on table public.stripe_events is 'Connect webhook events already applied, so a retry is skipped. Service role only.';

alter table public.stripe_events enable row level security;
revoke all on table public.stripe_events from anon, authenticated;
grant select, insert, delete on table public.stripe_events to service_role;

-- ---------------------------------------------------------------------------
-- Card history: payments asked, received and refunded.
-- ---------------------------------------------------------------------------

alter table public.card_events drop constraint card_events_kind_check;
alter table public.card_events add constraint card_events_kind_check
check (
  kind in (
    'created', 'moved', 'email_sent', 'email_failed',
    'gallery_sent', 'gallery_submitted', 'gallery_reopened',
    'full_gallery_requested', 'full_gallery_delivered',
    'delivery_sent', 'delivery_extended', 'delivery_downloaded',
    'payment_requested', 'payment_received', 'payment_refunded'
  )
);
