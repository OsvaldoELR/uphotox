-- Each studio's time zone.
--
-- Vercel renders in UTC and the browser in local time, so a session at 20:00
-- in Miami showed as «28 nov, 01:00» on the board (and dates in galleries,
-- lists and emails could be a day off). The app now formats every date in
-- the studio's zone, the same on the server, in the browser and in emails.
-- Every studio so far works from Miami: the default is America/New_York;
-- onboarding takes the owner's browser zone and Ajustes can change it.

alter table public.studios
add column timezone text not null default 'America/New_York'
  check (char_length(timezone) between 1 and 64);

comment on column public.studios.timezone is 'IANA time zone (e.g. America/New_York) in which the app and the emails show dates and times.';

grant update (timezone) on table public.studios to authenticated;

-- Only names Postgres knows (the same IANA database the browser uses).
create or replace function private.studios_check_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Unknown time zone: %', new.timezone using errcode = '22023';
  end if;

  return new;
end;
$$;

revoke execute on function private.studios_check_timezone() from public, anon, authenticated;

create trigger studios_check_timezone
before insert or update of timezone on public.studios
for each row execute function private.studios_check_timezone();
