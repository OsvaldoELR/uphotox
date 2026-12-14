-- Uphotox's own subscription (docs/plan-lanzamiento.md, step 1): every new
-- studio starts a 7-day free trial without a card; then it pays $19/month or
-- $190/year through Stripe (Upgradix's account) or the app closes until it
-- does (nothing is deleted). The platform can extend a trial or make a
-- studio a courtesy one (free). Also: the AI editor is off by default for
-- new studios.

-- ---------------------------------------------------------------------------
-- Editor off by default (the platform turns it on per studio)
-- ---------------------------------------------------------------------------

alter table public.studios alter column modules
set default array['galleries', 'campaigns', 'crm', 'catalog', 'booking']::text[];

-- ---------------------------------------------------------------------------
-- studios: subscription state, written only by the server (Stripe webhook,
-- platform panel). Members can read it (table-level select) and never write
-- it: their update grants on studios are per column and none of these is
-- granted.
-- ---------------------------------------------------------------------------

alter table public.studios
  add column billing_status text not null default 'trialing'
    check (billing_status in ('trialing', 'active', 'past_due', 'canceled', 'comp')),
  add column trial_ends_at timestamptz default (now() + interval '7 days'),
  add column billing_interval text check (billing_interval in ('month', 'year')),
  add column current_period_end timestamptz,
  add column cancel_at_period_end boolean not null default false,
  add column stripe_customer_id text unique,
  add column stripe_subscription_id text unique,
  add column billing_promo text check (char_length(billing_promo) <= 100),
  add column billing_notice text check (billing_notice in ('ending', 'ended')),
  add column billing_updated_at timestamptz;

alter table public.studios add constraint studios_trial_check
check (billing_status <> 'trialing' or trial_ends_at is not null);

comment on column public.studios.billing_status is 'Uphotox subscription: trialing (free trial until trial_ends_at), active, past_due (Stripe retrying a failed payment; still open), canceled (closed after current_period_end), comp (courtesy, free). Server only.';
comment on column public.studios.trial_ends_at is 'End of the free trial (7 days from creation by default; the platform can extend it).';
comment on column public.studios.billing_interval is 'month or year, from the Stripe subscription.';
comment on column public.studios.current_period_end is 'End of the paid period (Stripe). A canceled studio stays open until then.';
comment on column public.studios.stripe_customer_id is 'Stripe Customer of the studio in Upgradix''s account (created on the first «Elegir plan»).';
comment on column public.studios.stripe_subscription_id is 'Current Stripe subscription.';
comment on column public.studios.billing_promo is 'Promotion code used when subscribing (e.g. the launch promo).';
comment on column public.studios.billing_notice is 'Last trial email sent to the owner: ending (2 days left) or ended.';

-- The studios that exist today keep working: courtesy (the platform can
-- move them to a trial or they can subscribe).
update public.studios set billing_status = 'comp';

create index studios_billing_status_idx on public.studios (billing_status);

-- ---------------------------------------------------------------------------
-- Open or closed: the same rule as lib/billing.ts (billingState)
-- ---------------------------------------------------------------------------

create function private.billing_open(
  status text,
  trial_ends timestamptz,
  period_end timestamptz
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case status
    when 'active' then true
    when 'past_due' then true
    when 'comp' then true
    when 'trialing' then coalesce(trial_ends > now(), false)
    when 'canceled' then coalesce(period_end > now(), false)
    else false
  end;
$$;

revoke execute on function private.billing_open(text, timestamptz, timestamptz) from public, anon;

-- has_permission: also needs the subscription open (RLS closes the studio's
-- data like a pause; nothing is deleted).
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
          when 'editor' then 'editor' = any (s.modules)
          when 'campaigns' then 'campaigns' = any (s.modules)
          when 'tasks' then 'campaigns' = any (s.modules)
          else true
        end
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- Platform panel: extend a trial or make a studio a courtesy one
-- ---------------------------------------------------------------------------

create function public.platform_set_studio_billing(
  target_studio bigint,
  actor uuid,
  new_status text,
  new_trial_ends_at timestamptz
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  previous_billing jsonb;
  new_billing jsonb;
begin
  if new_status not in ('trialing', 'comp') then
    raise exception 'new_status must be trialing or comp' using errcode = '22023';
  end if;

  if new_status = 'trialing' and new_trial_ends_at is null then
    raise exception 'a trial needs its end' using errcode = '22023';
  end if;

  select jsonb_build_object(
    'billing_status', s.billing_status,
    'trial_ends_at', s.trial_ends_at
  )
  into previous_billing
  from public.studios s
  where s.id = target_studio
  for update;

  if previous_billing is null then
    return null;
  end if;

  -- A studio paying through Stripe is managed in Stripe, not here.
  if previous_billing ->> 'billing_status' in ('active', 'past_due') then
    raise exception 'the studio has a live subscription' using errcode = '55000';
  end if;

  update public.studios s
  set billing_status = new_status,
      trial_ends_at = coalesce(new_trial_ends_at, s.trial_ends_at),
      billing_notice = null,
      billing_updated_at = now()
  where s.id = target_studio
  returning jsonb_build_object(
    'billing_status', s.billing_status,
    'trial_ends_at', s.trial_ends_at
  )
  into new_billing;

  if new_billing is distinct from previous_billing then
    insert into public.platform_audit (actor_id, studio_id, action, detail)
    values (
      actor,
      target_studio,
      'billing',
      jsonb_build_object('before', previous_billing, 'after', new_billing)
    );
  end if;

  return jsonb_build_object('before', previous_billing, 'after', new_billing);
end;
$$;

comment on function public.platform_set_studio_billing(bigint, uuid, text, timestamptz) is 'Platform panel: puts a studio on a trial until a date, or makes it a courtesy (free) one, and logs it in platform_audit. Refuses while it pays through Stripe. Service role only.';

revoke execute on function public.platform_set_studio_billing(bigint, uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.platform_set_studio_billing(bigint, uuid, text, timestamptz) to service_role;
