-- Catalog (phase 1 of booking forms, docs/plan-formularios.md).
--
-- Each studio lists what it sells: session types (Niños y familia, Smash
-- Cake, Embarazadas…), the packages of each type (price, photos included,
-- book / canvas, what the session includes) and extras with a price
-- (makeup, decoration…), for every session type or only one. A card then
-- says its session type, package and extras; the gallery takes the photos
-- included, book and canvas from the package instead of reading the notes.
--
-- Nothing in use is deleted: a type, package or extra that cards use can
-- only be archived (it stops being offered; the cards keep it). Foreign keys
-- are "no action", so a delete of something in use fails and the app
-- archives it instead.

-- ---------------------------------------------------------------------------
-- session_types
-- ---------------------------------------------------------------------------

create table public.session_types (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, studio_id)
);

comment on table public.session_types is 'Kinds of session a studio sells (Niños y familia, Smash Cake…). Each has its own packages.';
comment on column public.session_types.archived_at is 'No longer offered; cards that use it keep it.';

create index session_types_studio_id_idx on public.session_types (studio_id);

-- ---------------------------------------------------------------------------
-- packages
-- ---------------------------------------------------------------------------

create table public.packages (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  session_type_id bigint not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  price numeric(10, 2) not null check (price between 0 and 99999),
  -- Photos the client picks in the gallery without paying extras. Null = no limit.
  photo_count integer check (photo_count between 1 and 2000),
  description text check (char_length(description) <= 1000),
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, studio_id),
  -- Lets cards check that their package belongs to their session type.
  unique (id, session_type_id, studio_id),
  constraint packages_session_type_fkey foreign key (session_type_id, studio_id)
    references public.session_types (id, studio_id)
);

comment on table public.packages is 'What a session type is sold as: price, photos included, book / canvas (package_products) and what it includes.';
comment on column public.packages.photo_count is 'Photos included in the gallery selection; extras above it cost the studio''s extra photo price. Null = no limit.';
comment on column public.packages.description is 'What the session includes (time, sets, outfits…), as the client will read it.';

create index packages_studio_id_idx on public.packages (studio_id);
create index packages_session_type_fkey_idx on public.packages (session_type_id, studio_id);

-- ---------------------------------------------------------------------------
-- package_products: books and canvases of a package
-- ---------------------------------------------------------------------------

create table public.package_products (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  package_id bigint not null,
  kind text not null check (kind in ('book', 'canvas')),
  -- Inches as sold, short side first (same as gallery_products).
  size_short numeric(3, 1) not null check (size_short between 1 and 99.5),
  size_long numeric(3, 1) not null check (size_long between 1 and 99.5),
  created_at timestamptz not null default now(),
  check (size_short <= size_long),
  constraint package_products_package_fkey foreign key (package_id, studio_id)
    references public.packages (id, studio_id) on delete cascade
);

comment on table public.package_products is 'Books and canvases included in a package; copied into gallery_products when the card''s gallery is created.';

create index package_products_studio_id_idx on public.package_products (studio_id);
create index package_products_package_fkey_idx on public.package_products (package_id, studio_id);

-- ---------------------------------------------------------------------------
-- extras
-- ---------------------------------------------------------------------------

create table public.extras (
  id bigint generated always as identity primary key,
  studio_id bigint not null references public.studios (id) on delete cascade,
  -- Null = offered with every session type.
  session_type_id bigint,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  price numeric(10, 2) not null check (price between 0 and 99999),
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, studio_id),
  constraint extras_session_type_fkey foreign key (session_type_id, studio_id)
    references public.session_types (id, studio_id)
);

comment on table public.extras is 'Add-ons with a price (makeup, decoration…), for every session type or only one.';

create index extras_studio_id_idx on public.extras (studio_id);
create index extras_session_type_fkey_idx on public.extras (session_type_id, studio_id);

-- ---------------------------------------------------------------------------
-- cards: session type and package
-- ---------------------------------------------------------------------------

alter table public.cards
add column session_type_id bigint,
add column package_id bigint,
add constraint cards_session_type_fkey foreign key (session_type_id, studio_id)
  references public.session_types (id, studio_id),
-- The package must belong to the card's session type (checked only when
-- package_id is set: MATCH SIMPLE skips rows with a null column).
add constraint cards_package_fkey foreign key (package_id, session_type_id, studio_id)
  references public.packages (id, session_type_id, studio_id),
add constraint cards_package_needs_session_type_check
  check (package_id is null or session_type_id is not null);

comment on column public.cards.session_type_id is 'Kind of session from the studio''s catalog.';
comment on column public.cards.package_id is 'Package sold (from the session type''s packages). The gallery takes photos included, book and canvas from it.';

create index cards_session_type_fkey_idx on public.cards (session_type_id, studio_id)
where session_type_id is not null;
create index cards_package_fkey_idx on public.cards (package_id, session_type_id, studio_id)
where package_id is not null;

grant insert (session_type_id, package_id) on table public.cards to authenticated;
grant update (session_type_id, package_id) on table public.cards to authenticated;

-- Changing them is editing the card's details (cards.edit), like the notes.
create or replace function private.cards_check_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    if (new.stage_id, new.position) is distinct from (old.stage_id, old.position)
       and not private.has_permission('cards.move') then
      raise exception 'Missing permission: cards.move' using errcode = '42501';
    end if;

    if (new.client_id, new.title, new.session_at, new.gallery_url, new.notes, new.assigned_to, new.cover_path, new.session_type_id, new.package_id)
       is distinct from
       (old.client_id, old.title, old.session_at, old.gallery_url, old.notes, old.assigned_to, old.cover_path, old.session_type_id, old.package_id)
       and not private.has_permission('cards.edit') then
      raise exception 'Missing permission: cards.edit' using errcode = '42501';
    end if;
  end if;

  if new.stage_id is distinct from old.stage_id then
    new.stage_entered_at := now();
  end if;

  return new;
end;
$$;

revoke execute on function private.cards_check_update() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- card_extras: extras sold with a card
-- ---------------------------------------------------------------------------

create table public.card_extras (
  card_id bigint not null,
  extra_id bigint not null,
  studio_id bigint not null references public.studios (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (card_id, extra_id),
  constraint card_extras_card_fkey foreign key (card_id, studio_id)
    references public.cards (id, studio_id) on delete cascade,
  constraint card_extras_extra_fkey foreign key (extra_id, studio_id)
    references public.extras (id, studio_id)
);

comment on table public.card_extras is 'Extras sold with a card''s session.';

create index card_extras_studio_id_idx on public.card_extras (studio_id);
create index card_extras_card_fkey_idx on public.card_extras (card_id, studio_id);
create index card_extras_extra_fkey_idx on public.card_extras (extra_id, studio_id);

-- ---------------------------------------------------------------------------
-- Grants and policies
-- ---------------------------------------------------------------------------

alter table public.session_types enable row level security;
alter table public.packages enable row level security;
alter table public.package_products enable row level security;
alter table public.extras enable row level security;
alter table public.card_extras enable row level security;

revoke all on table public.session_types, public.packages, public.package_products, public.extras, public.card_extras from anon, authenticated;

grant select, delete on table public.session_types to authenticated;
grant insert (studio_id, name, position) on table public.session_types to authenticated;
grant update (name, position, archived_at) on table public.session_types to authenticated;

grant select, delete on table public.packages to authenticated;
grant insert (studio_id, session_type_id, name, price, photo_count, description, position) on table public.packages to authenticated;
grant update (name, price, photo_count, description, position, archived_at) on table public.packages to authenticated;

grant select, delete on table public.package_products to authenticated;
grant insert (studio_id, package_id, kind, size_short, size_long) on table public.package_products to authenticated;

grant select, delete on table public.extras to authenticated;
grant insert (studio_id, session_type_id, name, price, position) on table public.extras to authenticated;
grant update (session_type_id, name, price, position, archived_at) on table public.extras to authenticated;

grant select, delete on table public.card_extras to authenticated;
grant insert (card_id, extra_id, studio_id) on table public.card_extras to authenticated;

grant select, insert, update, delete on table public.session_types, public.packages, public.package_products, public.extras, public.card_extras to service_role;

-- Catalog: every member reads it (cards and galleries use it); settings
-- managers change it.
create policy "Members can view session types"
on public.session_types for select
to authenticated
using (studio_id = (select private.current_studio_id()));

create policy "Settings managers can add session types"
on public.session_types for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can update session types"
on public.session_types for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
)
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can remove session types"
on public.session_types for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Members can view packages"
on public.packages for select
to authenticated
using (studio_id = (select private.current_studio_id()));

create policy "Settings managers can add packages"
on public.packages for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can update packages"
on public.packages for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
)
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can remove packages"
on public.packages for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Members can view package products"
on public.package_products for select
to authenticated
using (studio_id = (select private.current_studio_id()));

create policy "Settings managers can add package products"
on public.package_products for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can remove package products"
on public.package_products for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Members can view extras"
on public.extras for select
to authenticated
using (studio_id = (select private.current_studio_id()));

create policy "Settings managers can add extras"
on public.extras for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can update extras"
on public.extras for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
)
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

create policy "Settings managers can remove extras"
on public.extras for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('settings.manage'))
);

-- A card's extras: visible with the card (cards RLS: boards.view and
-- only_assigned), changed by whoever can edit it.
create policy "Members can view card extras"
on public.card_extras for select
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and card_id in (select c.id from public.cards c)
);

create policy "Card editors can add card extras"
on public.card_extras for insert
to authenticated
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('cards.edit'))
  and card_id in (select c.id from public.cards c)
);

create policy "Card editors can remove card extras"
on public.card_extras for delete
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('cards.edit'))
  and card_id in (select c.id from public.cards c)
);

create trigger session_types_set_updated_at
before update on public.session_types
for each row execute function private.set_updated_at();

create trigger packages_set_updated_at
before update on public.packages
for each row execute function private.set_updated_at();

create trigger extras_set_updated_at
before update on public.extras
for each row execute function private.set_updated_at();
