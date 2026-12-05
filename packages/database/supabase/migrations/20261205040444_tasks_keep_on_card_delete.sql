-- A follow-up outlives the card it was about: deleting the card only clears
-- tasks.card_id (the task stays with its client, or on its own).

alter table public.tasks drop constraint tasks_card_id_studio_id_fkey;
alter table public.tasks add constraint tasks_card_id_studio_id_fkey
foreign key (card_id, studio_id) references public.cards (id, studio_id) on delete set null (card_id);
