-- The subject as it was sent (with the client's name filled in), so the
-- client's timeline shows it to members who cannot read the campaigns.

alter table public.email_campaign_sends
  add column subject text check (char_length(subject) <= 300);

comment on column public.email_campaign_sends.subject is 'Subject as sent to this client. Written by the server when the email goes out.';
