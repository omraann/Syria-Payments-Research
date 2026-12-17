-- F1: the first-time owner bootstrap must belong to the project owner, not to whoever
-- signs up first. Require the caller to be the earliest-created account in auth.users,
-- in addition to the existing "no admins yet" lock.
create or replace function public.claim_first_owner() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare
  v_first uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  lock table public.admin_users in exclusive mode;
  if exists (select 1 from public.admin_users) then
    raise exception 'already_initialized' using errcode = '42501';
  end if;
  select id into v_first from auth.users order by created_at asc, id asc limit 1;
  if v_first is null or v_first is distinct from auth.uid() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.admin_users (user_id, email, role)
  values (auth.uid(), lower(coalesce(auth.jwt() ->> 'email', '')), 'owner');
  return jsonb_build_object('ok', true, 'role', 'owner');
end $$;

grant execute on function public.claim_first_owner() to authenticated;
