-- First-visit guides of the app (driver.js, one per screen: Panel, Tableros,
-- the card, Clientes, Agenda…). Each person sees a guide once, whatever the
-- device: the guides they already saw are kept here per account. The «?»
-- button in each screen's header replays a guide without touching this.
--
-- Personal interface state, not studio data: a row belongs to its user only
-- (no studio_id); it goes with the account.

create table public.tours_seen (
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The guide's id from apps/app/lib/tours.ts (e.g. «panel», «tablero»).
  tour text not null check (tour ~ '^[a-z][a-z0-9-]{0,39}$'),
  seen_at timestamptz not null default now(),
  primary key (user_id, tour)
);

comment on table public.tours_seen is 'First-visit guides each person already saw (apps/app/lib/tours.ts). Own rows only.';

alter table public.tours_seen enable row level security;

revoke all on public.tours_seen from anon, authenticated;
grant select on public.tours_seen to authenticated;
grant insert (user_id, tour) on public.tours_seen to authenticated;

create policy "tours_seen: read own"
on public.tours_seen
for select
to authenticated
using (user_id = (select auth.uid()));

create policy "tours_seen: add own"
on public.tours_seen
for insert
to authenticated
with check (user_id = (select auth.uid()));
