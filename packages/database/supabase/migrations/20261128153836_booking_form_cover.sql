-- The cover photo belongs to the booking form, not to the studio: it is only
-- shown on the form (header and link preview), and each form will be able to
-- have its own once a studio has several. The logo and the colour stay on
-- the studio (form, gallery and emails use them).
--
-- The file stays in the studio-brand bucket (<studio_id>/<file>); only the
-- column that points to it moves.

alter table public.booking_forms
add column cover_path text check (
  char_length(cover_path) <= 200
  and cover_path like (studio_id::text || '/%')
);

comment on column public.booking_forms.cover_path is 'Cover photo in the studio-brand bucket (<studio_id>/<file>), shown at the top of the form and as its link preview.';

grant update (cover_path) on table public.booking_forms to authenticated;

-- Covers already chosen go to the studio's form.
update public.booking_forms as form
set cover_path = studio.brand_cover_path
from public.studios as studio
where studio.id = form.studio_id
  and studio.brand_cover_path is not null;

alter table public.studios drop column brand_cover_path;
