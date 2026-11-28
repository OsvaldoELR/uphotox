-- A photo and a text for each session type, shown to the client when they
-- choose a session in the booking form (what Typeform did with a picture per
-- option and a statement such as the Christmas mini-session promo).
--
-- The photo lives in the public studio-brand bucket at <studio_id>/<file>,
-- like the logo and the form cover (the public form needs links that never
-- expire); its storage policies already let settings.manage members upload
-- and remove files in their own folder.
--
-- Also: a question's help text grows from 300 to 1000 characters, so a
-- consent box can carry the studio's full conditions (deposit, delivery,
-- cancellation) above its «Acepto».

alter table public.session_types
add column description text check (char_length(description) <= 1000),
add column photo_path text check (
  char_length(photo_path) <= 200
  and photo_path like (studio_id::text || '/%')
);

comment on column public.session_types.description is 'What the client reads on choosing this session (what it includes, a promo…).';
comment on column public.session_types.photo_path is 'Photo in the studio-brand bucket (<studio_id>/<file>), shown in the booking form.';

grant insert (description) on table public.session_types to authenticated;
grant update (description, photo_path) on table public.session_types to authenticated;

alter table public.booking_questions
drop constraint booking_questions_help_check,
add constraint booking_questions_help_check check (char_length(help) <= 1000);
