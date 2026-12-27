-- Pagos (docs/plan-pagos.md), phase 5a: each studio connects its own Stripe
-- account (Connect, Accounts v2, no Stripe Dashboard: onboarding, balance,
-- payouts, payments and disputes are Stripe's embedded components inside
-- Uphotox; Stripe collects the fees and owns the losses). Charging clients
-- comes in 5b.
--
-- The account id and its status are written only by the server (admin
-- client, after checking the member is the owner): members can read them
-- (table-level select on studios) but have no update grant on them.

-- ---------------------------------------------------------------------------
-- studios.modules: payments, OFF for everyone (the platform panel turns it on
-- per studio until the live Connect setup is confirmed). The default does not
-- change. The list keeps every module the database already has.
-- ---------------------------------------------------------------------------

alter table public.studios drop constraint studios_modules_check;
alter table public.studios add constraint studios_modules_check
check (
  modules <@ array['galleries', 'editor', 'campaigns', 'crm', 'catalog', 'booking', 'calendar', 'assistant', 'deliveries', 'payments']::text[]
);

comment on column public.studios.modules is 'Modules the platform left on for this studio (galleries, editor, campaigns, crm, catalog, booking, calendar, assistant, deliveries, payments). Set by the platform panel only.';

alter table public.studios
  add column stripe_account_id text unique
    check (stripe_account_id ~ '^acct_[A-Za-z0-9]{8,64}$'),
  -- none: no account yet. incomplete: Stripe waits for the studio (the
  -- onboarding is not finished, or it asks for something new). review:
  -- Stripe is checking what the studio sent. active: card payments on.
  add column payments_status text not null default 'none'
    check (payments_status in ('none', 'incomplete', 'review', 'active')),
  add column payments_checked_at timestamptz;

comment on column public.studios.stripe_account_id is 'The studio''s Stripe connected account (v2, acct_…). Server only.';
comment on column public.studios.payments_status is 'Card payments state read from Stripe (lib/payments.ts, paymentsStatus). Server only.';

-- ---------------------------------------------------------------------------
-- Permissions: payments.view (see the payments list) and payments.manage
-- (refunds, disputes; ask for payments in 5b). Connecting the account, the
-- balance, payouts and bank details are the owner's only.
-- ---------------------------------------------------------------------------

alter table public.studio_members drop constraint studio_members_permissions_check;
alter table public.studio_members add constraint studio_members_permissions_check
check (
  permissions <@ array[
    'boards.view', 'boards.manage',
    'cards.create', 'cards.edit', 'cards.move', 'cards.delete',
    'clients.view', 'clients.manage',
    'calendar.view', 'calendar.manage',
    'tasks.manage',
    'campaigns.manage',
    'galleries.view', 'galleries.manage',
    'deliveries.view', 'deliveries.manage',
    'payments.view', 'payments.manage',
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
      and private.billing_open(s.billing_status, s.trial_ends_at, s.current_period_end)
      and (m.role = 'owner' or permission = any (m.permissions))
      and (
        case split_part(permission, '.', 1)
          when 'galleries' then 'galleries' = any (s.modules)
          when 'deliveries' then 'deliveries' = any (s.modules)
          when 'payments' then 'payments' = any (s.modules)
          when 'editor' then 'editor' = any (s.modules)
          when 'campaigns' then 'campaigns' = any (s.modules)
          when 'tasks' then 'campaigns' = any (s.modules)
          when 'calendar' then 'calendar' = any (s.modules)
          else true
        end
      )
  );
$$;
