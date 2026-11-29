-- A session type's question can depend on the package the client picks:
-- «¿Estudio o exterior?» only with the 12-photo packages (the bigger ones
-- include both). Lente Libre's Typeform did this with its logic jumps.
--
-- package_ids lists the packages that ask it; null = every package of the
-- type. Only questions of one session type can have it (common questions are
-- asked whatever the type). The app checks that the ids are packages of the
-- question's type; an id that later disappears simply never matches.

alter table public.booking_questions
add column package_ids bigint[],
add constraint booking_questions_package_ids_check check (
  package_ids is null
  or (session_type_id is not null and cardinality(package_ids) between 1 and 50)
);

comment on column public.booking_questions.package_ids is 'Asked only when the client picks one of these packages of the question''s session type; null = with any package.';

grant insert (package_ids) on table public.booking_questions to authenticated;
grant update (package_ids) on table public.booking_questions to authenticated;
