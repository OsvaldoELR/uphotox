-- Security: a team manager could insert a studio_members row for ANY auth
-- user without a studio (someone who signed up but has not onboarded, or a
-- platform admin, who never has a studio), pulling them into their studio;
-- «Eliminar» then deletes that account with the admin client.
--
-- «Crear usuario» (createMember) creates the auth user with the admin client
-- and inserts the membership right after, so a manager may only add an
-- account that is brand new: created in the last 10 minutes, never signed
-- in, and not a platform admin. The owner bootstrap branch stays as it was.
--
-- Also: a manager can no longer change their own row (role, permissions,
-- only_assigned); the owner or another manager does it.

create function private.is_new_member_account(target uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = target
      and u.created_at > now() - interval '10 minutes'
      and u.last_sign_in_at is null
  )
  and not exists (
    select 1 from public.platform_admins p where p.user_id = target
  );
$$;

comment on function private.is_new_member_account(uuid) is 'True for an auth user created in the last 10 minutes that never signed in and is not a platform admin: the only kind a team manager may add to their studio.';

-- Called by the insert policy as the querying role (reads auth.users, which
-- authenticated cannot), so it is security definer and granted to it.
revoke execute on function private.is_new_member_account(uuid) from public, anon;
grant execute on function private.is_new_member_account(uuid) to authenticated;

drop policy "Team managers add members; owners bootstrap their studio" on public.studio_members;

create policy "Team managers add new accounts; owners bootstrap their studio"
on public.studio_members for insert
to authenticated
with check (
  (
    studio_id = (select private.current_studio_id())
    and (select private.has_permission('team.manage'))
    and role <> 'owner'
    and user_id <> (select auth.uid())
    and private.is_new_member_account(user_id)
  )
  or (
    role = 'owner'
    and user_id = (select auth.uid())
    and (select private.current_studio_id()) is null
    and exists (
      select 1 from public.studios s
      where s.id = studio_members.studio_id
        and s.owner_id = (select auth.uid())
    )
  )
);

drop policy "Team managers can update members" on public.studio_members;

create policy "Team managers can update other members"
on public.studio_members for update
to authenticated
using (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('team.manage'))
  and role <> 'owner'
  and user_id <> (select auth.uid())
)
with check (
  studio_id = (select private.current_studio_id())
  and (select private.has_permission('team.manage'))
  and role <> 'owner'
  and user_id <> (select auth.uid())
);
