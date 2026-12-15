-- Agenda: entries brought in from another calendar (an .ics file exported
-- from Google Calendar, Apple or Outlook). Each keeps the event's UID (plus
-- the start of the occurrence for repeating ones), so importing the same
-- file again adds only what is new.

alter table public.calendar_events
  add column import_uid text check (char_length(import_uid) between 1 and 300);

comment on column public.calendar_events.import_uid is 'The UID of the event it was imported from (an .ics file), «uid#start» for one occurrence of a repeating event; null = created in Uphotox. Unique per studio, so a second import skips it.';

alter table public.calendar_events
  add constraint calendar_events_import_uid_key unique (studio_id, import_uid);

-- Written once, when importing; never changed afterwards.
grant insert (import_uid) on table public.calendar_events to authenticated;
